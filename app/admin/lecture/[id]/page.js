import Link from 'next/link'
import { notFound } from 'next/navigation'
import Top from '@/components/Top'
import Icon from '@/components/Icon'
import { requireAdmin } from '@/lib/auth'
import { adminClient } from '@/lib/supabase/admin'
import { saveLecture, deleteLecture, addItem, deleteItem } from '../../actions'
export const dynamic = 'force-dynamic'

export default async function EditLecture({ params }) {
  await requireAdmin()
  const { id } = await params
  const db = adminClient()
  const { data: l } = await db.from('ja_lectures').select('*').eq('id', id).maybeSingle()
  if (!l) notFound()
  const [{ data: topics }, { data: items }] = await Promise.all([
    db.from('ja_topics').select('*').order('sort').order('title'),
    db.from('ja_items').select('*').eq('lecture_id', id).order('sort'),
  ])
  return (
    <>
      <Top admin />
      <div className="wrap">
        <Link href="/admin"><Icon name="back" /> Back</Link>
        <form action={saveLecture} className="box">
          <input type="hidden" name="id" value={l.id} />
          <input name="title" defaultValue={l.title} required />
          <textarea name="description" rows={2} defaultValue={l.description} />
          <div className="row">
            <select name="topic_id" defaultValue={l.topic_id || ''}><option value="">No topic</option>{(topics || []).map(t => <option key={t.id} value={t.id}>{t.title}</option>)}</select>
            <input name="sort" type="number" defaultValue={l.sort} title="Order" style={{ maxWidth: 90 }} />
            <label style={{ flex: '0 0 auto' }}><input type="checkbox" name="published" defaultChecked={l.published} style={{ width: 'auto' }} /> Published</label>
            <button className="btn">Save</button>
          </div>
        </form>

        <h3>Content</h3>
        {(items || []).map(it => (
          <form key={it.id} action={deleteItem} className="row card" style={{ margin: '6px 0', alignItems: 'center' }}>
            <input type="hidden" name="id" value={it.id} />
            <span style={{ flex: 4 }}><Icon name={it.kind} /> {it.title}<br /><span className="mute" style={{ fontSize: 12 }}>{it.path ? 'Uploaded PDF' : it.url}</span></span>
            <button className="btn red">Remove</button>
          </form>
        ))}
        <form action={addItem} className="box">
          <input type="hidden" name="lecture_id" value={l.id} />
          <div className="row">
            <select name="kind"><option value="slides">Slides (Google Slides, Canva or PDF)</option><option value="video">Video (YouTube link)</option><option value="file">File (Google Drive link)</option></select>
            <input name="title" placeholder="Title" required />
          </div>
          <input name="url" placeholder="Paste link" />
          <label className="mute" style={{ fontSize: 13 }}>or upload slides as PDF (slides only)<input type="file" name="pdf" accept="application/pdf" /></label>
          <button className="btn" style={{ justifySelf: 'start' }}>Add</button>
        </form>

        <form action={deleteLecture} style={{ marginTop: 30 }}><input type="hidden" name="id" value={l.id} /><button className="btn red">Delete this lecture</button></form>
      </div>
    </>
  )
}
