import writeXlsxFile from 'write-excel-file/node'
import { requireAdmin } from '@/lib/auth'
import { adminClient } from '@/lib/supabase/admin'
export const dynamic = 'force-dynamic'

export async function GET(_req, { params }) {
  await requireAdmin(); const { sid } = await params; const db = adminClient()
  const { data: se } = await db.from('ja_sessions').select('*, ja_quizzes(title)').eq('id', sid).single()
  const [{ data: players }, { data: qs }, { data: ans }] = await Promise.all([
    db.from('ja_players').select('*').eq('session_id', sid).order('score', { ascending: false }),
    db.from('ja_questions').select('correct').eq('quiz_id', se.quiz_id).order('sort').order('id'),
    db.from('ja_answers').select('*').eq('session_id', sid),
  ])
  const H = t => ({ value: t, fontWeight: 'bold' })
  const head = [H('Rank'), H('Nickname'), H('Score'), H('Correct answers'), ...(qs || []).map((_, i) => H('Q' + (i + 1) + ' points'))]
  const rows = (players || []).map((p, i) => {
    const mine = (ans || []).filter(a => a.player_id === p.id)
    return [{ value: i + 1 }, { value: p.nickname }, { value: p.score }, { value: mine.filter(a => a.points > 0).length },
      ...(qs || []).map((_, q) => ({ value: mine.find(a => a.q_index === q)?.points ?? 0 }))]
  })
  const buf = await writeXlsxFile([head, ...rows], { buffer: true })
  return new Response(buf, { headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'content-disposition': `attachment; filename="quiz-${se.pin}.xlsx"` } })
}
