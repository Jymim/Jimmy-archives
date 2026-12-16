import Link from 'next/link'
import Top from '@/components/Top'
import { requireAdmin } from '@/lib/auth'
import { adminClient } from '@/lib/supabase/admin'
import { addQuiz } from './quiz-actions'
import { addTopic, deleteTopic, addLecture, signOut } from './actions'
export const dynamic = 'force-dynamic'

export default async function Admin() {
  await requireAdmin()
  const db = adminClient()
  const [{ data: topics }, { data: lectures }, { data: quizzes }] = await Promise.all([
    db.from('ja_topics').select('*').order('sort').order('title'),
    db.from('ja_lectures').select('*').order('created_at', { ascending: false }),
    db.from('ja_quizzes').select('*').order('created_at', { ascending: false }),
  ])
  return (
    <>
      <Top admin />
      <div className="wrap">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0 }}>Manage lectures</h2>
          <form action={signOut} style={{ flex: '0 0 auto' }}><button className="btn ghost">Sign out</button></form>
        </div>

        <h3>New lecture</h3>
        <form action={addLecture} className="box">
          <input name="title" placeholder="Lecture title" required />
          <textarea name="description" rows={2} placeholder="Short description (optional)" />
          <div className="row">
            <select name="topic_id" defaultValue=""><option value="">No topic</option>{(topics || []).map(t => <option key={t.id} value={t.id}>{t.title}</option>)}</select>
            <button className="btn">Create and add content</button>
          </div>
        </form>

        <h3>Lectures</h3>
        {(lectures || []).length === 0 && <div className="mute">None yet.</div>}
        {(lectures || []).map(l => (
          <Link key={l.id} href={`/admin/lecture/${l.id}`} className="card" style={{ marginBottom: 8 }}>
            <div className="row"><b style={{ flex: 3 }}>{l.title}</b><span className={'pill' + (l.published ? ' on' : '')} style={{ flex: '0 0 auto' }}>{l.published ? 'Published' : 'Draft'}</span></div>
          </Link>
        ))}

        <h3>Live quizzes</h3>
        <form action={addQuiz} className="box"><div className="row"><input name="title" placeholder="New quiz title" required /><button className="btn">Create quiz</button></div></form>
        {(quizzes || []).map(q => <Link key={q.id} href={`/admin/quiz/${q.id}`} className="card" style={{ marginBottom: 8 }}><b>{q.title}</b></Link>)}

        <h3>Topics</h3>
        <form action={addTopic} className="box"><div className="row"><input name="title" placeholder="Topic name, e.g. Hepatobiliary" required /><input name="sort" type="number" placeholder="Order" style={{ maxWidth: 90 }} /><button className="btn">Add topic</button></div></form>
        {(topics || []).map(t => (
          <form key={t.id} action={deleteTopic} className="row" style={{ margin: '6px 0' }}>
            <input type="hidden" name="id" value={t.id} /><span>{t.title}</span><button className="btn red">Delete</button>
          </form>
        ))}
        <p className="mute" style={{ fontSize: 13 }}>Deleting a topic keeps its lectures; they move to "Other".</p>
      </div>
    </>
  )
}
