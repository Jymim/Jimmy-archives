import Link from 'next/link'
import { notFound } from 'next/navigation'
import Top from '@/components/Top'
import Icon from '@/components/Icon'
import { requireAdmin } from '@/lib/auth'
import { adminClient } from '@/lib/supabase/admin'
import { addQuestion, deleteQuestion, startSession, deleteQuiz } from '../../quiz-actions'
export const dynamic = 'force-dynamic'

export default async function Quiz({ params }) {
  await requireAdmin(); const { id } = await params; const db = adminClient()
  const { data: quiz } = await db.from('ja_quizzes').select('*').eq('id', id).maybeSingle(); if (!quiz) notFound()
  const [{ data: qs }, { data: sess }] = await Promise.all([
    db.from('ja_questions').select('*').eq('quiz_id', id).order('sort').order('id'),
    db.from('ja_sessions').select('id, pin, created_at, state').eq('quiz_id', id).order('created_at', { ascending: false }).limit(10),
  ])
  return (<><Top admin /><div className="wrap">
    <Link href="/admin"><Icon name="back" /> Back</Link>
    <h2>{quiz.title}</h2>
    <form action={startSession}><input type="hidden" name="quiz_id" value={id} /><button className="btn" disabled={!(qs || []).length}>Start a live game</button></form>
    <h3>Questions ({(qs || []).length})</h3>
    {(qs || []).map((q, i) => (
      <form key={q.id} action={deleteQuestion} className="card row" style={{ margin: '6px 0' }}>
        <input type="hidden" name="id" value={q.id} />
        <span style={{ flex: 5 }}><b>{i + 1}. {q.text}</b><br /><span className="mute" style={{ fontSize: 13 }}>{q.choices.map((c, k) => (k === q.correct ? `[${c}]` : c)).join(' · ')} · {q.seconds}s</span></span>
        <button className="btn red">Remove</button>
      </form>))}
    <form action={addQuestion} className="box">
      <input type="hidden" name="quiz_id" value={id} />
      <textarea name="text" rows={2} placeholder="Question" required />
      <label className="mute" style={{ fontSize: 13 }}>Picture (optional)<input type="file" name="image" accept="image/*" /></label>
      {[0, 1, 2, 3].map(i => (<div className="row" key={i}><input name={'c' + i} placeholder={'Choice ' + (i + 1)} required /><label style={{ flex: '0 0 auto' }}><input type="radio" name="correct" value={i} defaultChecked={i === 0} style={{ width: 'auto' }} /> correct</label></div>))}
      <div className="row"><label style={{ flex: '0 0 auto' }}>Seconds</label><input name="seconds" type="number" defaultValue={20} min={5} max={120} style={{ maxWidth: 100 }} /><button className="btn">Add question</button></div>
    </form>
    <h3>Past games</h3>
    {(sess || []).map(x => (<div key={x.id} className="row" style={{ margin: '4px 0' }}><span>PIN {x.pin} · {new Date(x.created_at).toLocaleString('en-GB')} · {x.state}</span>
      {x.state !== 'ended' && <Link href={'/admin/host/' + x.id} className="btn ghost" style={{ flex: '0 0 auto' }}>Open</Link>}
      <a href={'/admin/export/' + x.id} className="btn ghost" style={{ flex: '0 0 auto' }}>Excel</a></div>))}
    <form action={deleteQuiz} style={{ marginTop: 30 }}><input type="hidden" name="id" value={id} /><button className="btn red">Delete this quiz</button></form>
  </div></>)
}
