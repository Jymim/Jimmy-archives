'use server'
// Everything students can do in a live quiz. No login: the server checks the PIN, the state and the clock itself.
import { adminClient } from '@/lib/supabase/admin'
import { serverT } from '@/lib/lang-server'

export async function joinSession(pin, nickname, icon) {
  const db = adminClient(); const tt = await serverT()
  const name = String(nickname || '').trim().slice(0, 20)
  if (!name) return { error: tt('Please enter a nickname.', 'กรุณาใส่ชื่อเล่น') }
  const { data: s } = await db.from('ja_sessions').select('id, state').eq('pin', String(pin).replace(/\D/g, '')).maybeSingle()
  if (!s || s.state === 'ended') return { error: tt('This game was not found or has ended.', 'ไม่พบเกมนี้ หรือเกมจบแล้ว') }
  const { data: dup } = await db.from('ja_players').select('id').eq('session_id', s.id).ilike('nickname', name).maybeSingle()
  if (dup) return { error: tt('That nickname is taken. Please choose another.', 'ชื่อเล่นนี้มีคนใช้แล้ว กรุณาเลือกชื่ออื่น') }
  const { data: p, error } = await db.from('ja_players').insert({ session_id: s.id, nickname: name, icon: String(icon || 'star').slice(0, 12) }).select('id').single()
  if (error) return { error: tt('Could not join. Please try again.', 'เข้าร่วมไม่สำเร็จ กรุณาลองใหม่') }
  return { sessionId: s.id, playerId: p.id }
}

export async function submitAnswer(sessionId, playerId, qIndex, choice) {
  const db = adminClient()
  const { data: s } = await db.from('ja_sessions').select('*').eq('id', sessionId).maybeSingle()
  if (!s || s.state !== 'question' || s.q_index !== qIndex) return { late: true }
  const secs = s.current?.seconds || 20
  const ms = Date.now() - new Date(s.q_started_at).getTime()
  if (ms > secs * 1000 + 1500) return { late: true }
  const { data: p } = await db.from('ja_players').select('id, score').eq('id', playerId).eq('session_id', sessionId).maybeSingle()
  if (!p) return { error: 'Player not found.' }
  const { data: qs } = await db.from('ja_questions').select('correct, points_mult').eq('quiz_id', s.quiz_id).order('sort').order('id').range(qIndex, qIndex)
  const correct = qs?.[0]?.correct
  const m = qs?.[0]?.points_mult ?? 1 // 0 = not scored, 2 = double
  const points = choice === correct ? Math.round(1000 * (1 - Math.min(1, ms / (secs * 1000)) / 2)) * m : 0
  const { error } = await db.from('ja_answers').insert({ player_id: playerId, session_id: sessionId, q_index: qIndex, choice, ms: Math.min(ms, secs * 1000), points })
  if (error) return { done: true } // already answered
  if (points) await db.from('ja_players').update({ score: p.score + points }).eq('id', playerId)
  return { done: true }
}

// What a player sees about themselves: own score, rank, and whether the last answer was right.
export async function myStatus(sessionId, playerId, qIndex) {
  const db = adminClient()
  const { data: all } = await db.from('ja_players').select('id, score').eq('session_id', sessionId).order('score', { ascending: false })
  const i = (all || []).findIndex(x => x.id === playerId)
  let last = null
  if (qIndex >= 0) { const { data } = await db.from('ja_answers').select('choice, points').eq('player_id', playerId).eq('q_index', qIndex).maybeSingle(); last = data }
  return { score: all?.[i]?.score ?? 0, rank: i + 1, total: all?.length || 0, last }
}
