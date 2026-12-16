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
const mult = fd => { const n = Number(s(fd, 'points_mult')); return [0, 1, 2].includes(n) ? n : 1 }
export async function setQuizSeconds(fd) {
  await requireAdmin()
  const n = Math.min(120, Math.max(5, Number(s(fd, 'default_seconds')) || 20))
  await adminClient().from('ja_quizzes').update({ default_seconds: n }).eq('id', s(fd, 'id')); revalidatePath('/admin/quiz/' + s(fd, 'id'))
}
export async function updateQuestion(fd) {
  await requireAdmin()
  const db = adminClient(); const id = s(fd, 'id')
  const choices = [0, 1, 2, 3].map(i => s(fd, 'c' + i))
  if (!s(fd, 'text') || choices.some(c => !c)) return
  const { data: old } = await db.from('ja_questions').select('quiz_id, image_path').eq('id', id).maybeSingle(); if (!old) return
  let image_path = old.image_path
  const f = fd.get('image')
  if (f && f.size > 0 && f.type.startsWith('image/')) {
    const np = `${old.quiz_id}/${Date.now()}.${(f.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')}`
    const { error } = await db.storage.from('ja-quiz').upload(np, f, { contentType: f.type })
    if (!error) { if (old.image_path) await db.storage.from('ja-quiz').remove([old.image_path]); image_path = np }
  } else if (fd.get('remove_image') === 'on' && old.image_path) { await db.storage.from('ja-quiz').remove([old.image_path]); image_path = null }
  await db.from('ja_questions').update({ text: s(fd, 'text'), image_path, choices, correct: Number(s(fd, 'correct')) || 0, seconds: Math.min(120, Math.max(5, Number(s(fd, 'seconds')) || 20)), points_mult: mult(fd) }).eq('id', id)
  revalidatePath('/admin/quiz/' + old.quiz_id)
}
export async function duplicateQuestion(fd) {
  await requireAdmin(); const db = adminClient()
  const { data: q } = await db.from('ja_questions').select('*').eq('id', s(fd, 'id')).maybeSingle(); if (!q) return
  const { count } = await db.from('ja_questions').select('*', { count: 'exact', head: true }).eq('quiz_id', q.quiz_id)
  await db.from('ja_questions').insert({ quiz_id: q.quiz_id, text: q.text, image_path: null, choices: q.choices, correct: q.correct, seconds: q.seconds, points_mult: q.points_mult, sort: count || 0 })
  revalidatePath('/admin/quiz/' + q.quiz_id)
}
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
  await db.from('ja_questions').insert({ quiz_id, text: s(fd, 'text'), image_path, choices, correct: Number(s(fd, 'correct')) || 0, seconds: Math.min(120, Math.max(5, Number(s(fd, 'seconds')) || 20)), points_mult: mult(fd), sort: count || 0 })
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
export async function hostAct(sid, act0) {
  let act = act0
  await requireAdmin(); const db = adminClient()
  const { data: se } = await db.from('ja_sessions').select('*').eq('id', sid).single()
  if (act === 'skip') {
    // Skip the running question: take back any points already given for it, then go straight to the next one.
    if (se.state !== 'question') return
    const { data: ans } = await db.from('ja_answers').select('player_id, points').eq('session_id', sid).eq('q_index', se.q_index)
    for (const a of ans || []) {
      if (!a.points) continue
      const { data: p } = await db.from('ja_players').select('score').eq('id', a.player_id).maybeSingle()
      if (p) await db.from('ja_players').update({ score: Math.max(0, p.score - a.points) }).eq('id', a.player_id)
    }
    await db.from('ja_answers').delete().eq('session_id', sid).eq('q_index', se.q_index)
    act = 'next'
  }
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
