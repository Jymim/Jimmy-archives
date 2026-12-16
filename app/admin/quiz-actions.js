'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { adminClient } from '@/lib/supabase/admin'
const s = (fd, k) => String(fd.get(k) ?? '').trim()

export async function addQuiz(fd) {
  await requireAdmin(); if (!s(fd, 'title')) return
  const { data } = await adminClient().from('ja_quizzes').insert({ title: s(fd, 'title'), lecture_id: s(fd, 'lecture_id') || null }).select('id').single()
  redirect('/admin/quiz/' + data.id)
}
export async function setQuizLecture(fd) { await requireAdmin(); await adminClient().from('ja_quizzes').update({ lecture_id: s(fd, 'lecture_id') || null }).eq('id', s(fd, 'id')); revalidatePath('/admin/quiz/' + s(fd, 'id')) }
export async function deleteQuiz(fd) { await requireAdmin(); await adminClient().from('ja_quizzes').delete().eq('id', s(fd, 'id')); revalidatePath('/admin'); redirect('/admin') }
export async function addQuestion(fd) {
  await requireAdmin()
  const db = adminClient(); const quiz_id = s(fd, 'quiz_id')
  const choices = [0, 1, 2, 3].map(i => s(fd, 'c' + i))
  if (!s(fd, 'text') || choices.some(c => !c)) return
  let image_path = null; const f = fd.get('image')
  if (f && f.size > 0 && f.type.startsWith('image/')) {
    image_path = `${quiz_id}/${Date.now()}.${(f.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')}`
    const { error } = await db.storage.from('ja-quiz').upload(image_path, f, { contentType: f.type }); if (error) image_path = null
  }
  const { count } = await db.from('ja_questions').select('*', { count: 'exact', head: true }).eq('quiz_id', quiz_id)
  await db.from('ja_questions').insert({ quiz_id, text: s(fd, 'text'), image_path, choices, correct: Number(s(fd, 'correct')) || 0, seconds: Number(s(fd, 'seconds')) || 20, sort: count || 0 })
  revalidatePath('/admin/quiz/' + quiz_id)
}
export async function deleteQuestion(fd) {
  await requireAdmin(); const db = adminClient()
  const { data: q } = await db.from('ja_questions').select('image_path, quiz_id').eq('id', s(fd, 'id')).maybeSingle()
  if (q?.image_path) await db.storage.from('ja-quiz').remove([q.image_path])
  await db.from('ja_questions').delete().eq('id', s(fd, 'id'))
  if (q) revalidatePath('/admin/quiz/' + q.quiz_id)
}

export async function startSession(fd) {
  await requireAdmin(); const db = adminClient(); const quiz_id = s(fd, 'quiz_id')
  const { count } = await db.from('ja_questions').select('*', { count: 'exact', head: true }).eq('quiz_id', quiz_id)
  if (!count) return
  const { data: qz } = await db.from('ja_quizzes').select('lecture_id').eq('id', quiz_id).maybeSingle()
  for (let i = 0; i < 8; i++) {
    const pin = String(Math.floor(100000 + Math.random() * 900000))
    const { data, error } = await db.from('ja_sessions').insert({ quiz_id, pin, q_total: count, lecture_id: qz?.lecture_id || null }).select('id').single()
    if (!error) redirect('/admin/host/' + data.id)
  }
}
// Host controls: next question, show answer, end game.
export async function hostAct(sid, act) {
  await requireAdmin(); const db = adminClient()
  const { data: se } = await db.from('ja_sessions').select('*').eq('id', sid).single()
  if (act === 'next') {
    const i = se.q_index + 1
    const { data: qs } = await db.from('ja_questions').select('*').eq('quiz_id', se.quiz_id).order('sort').order('id').range(i, i)
    const q = qs?.[0]
    if (!q) { await db.from('ja_sessions').update({ state: 'ended', current: null, reveal: null }).eq('id', sid); return }
    await db.from('ja_sessions').update({ state: 'question', q_index: i, q_started_at: new Date().toISOString(), reveal: null,
      current: { text: q.text, image: q.image_path, choices: q.choices, seconds: q.seconds } }).eq('id', sid)
  } else if (act === 'reveal') {
    if (se.state !== 'question') return
    const { data: qs } = await db.from('ja_questions').select('correct').eq('quiz_id', se.quiz_id).order('sort').order('id').range(se.q_index, se.q_index)
    await db.from('ja_sessions').update({ state: 'reveal', reveal: { correct: qs?.[0]?.correct } }).eq('id', sid)
  } else if (act === 'end') await db.from('ja_sessions').update({ state: 'ended' }).eq('id', sid)
}
// Polled by the host screen every 2 seconds.
export async function hostState(sid) {
  await requireAdmin(); const db = adminClient()
  const [{ data: se }, { data: players }] = await Promise.all([
    db.from('ja_sessions').select('*').eq('id', sid).single(),
    db.from('ja_players').select('id, nickname, icon, score').eq('session_id', sid).order('score', { ascending: false }),
  ])
  let answered = 0, dist = [0, 0, 0, 0]
  if (se.q_index >= 0) {
    const { data: a } = await db.from('ja_answers').select('choice').eq('session_id', sid).eq('q_index', se.q_index)
    answered = a?.length || 0; (a || []).forEach(x => { dist[x.choice]++ })
  }
  return { session: se, players: players || [], answered, dist }
}
