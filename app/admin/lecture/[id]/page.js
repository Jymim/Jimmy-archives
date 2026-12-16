import Link from 'next/link'
import { notFound } from 'next/navigation'
import Icon from '@/components/Icon'
import { requireAdmin } from '@/lib/auth'
import { adminClient } from '@/lib/supabase/admin'
import { serverT } from '@/lib/lang-server'
import { saveLecture, deleteLecture, addItem, deleteItem, moveItem } from '../../actions'
import { Submit } from '@/components/Spin'
export const dynamic = 'force-dynamic'

export default async function EditLecture({ params }) {
  await requireAdmin(); const t = await serverT(); const { id } = await params; const db = adminClient()
  const { data: l } = await db.from('ja_lectures').select('*').eq('id', id).maybeSingle(); if (!l) notFound()
  const [{ data: topics }, { data: items }, { data: others }] = await Promise.all([
    db.from('ja_topics').select('*').order('sort').order('title'),
    db.from('ja_items').select('*').eq('lecture_id', id).order('sort'),
    db.from('ja_lectures').select('id, title').neq('id', id).order('title'),
  ])
  const vis = l.visibility || (l.published ? 'public' : 'private')
  return (<>
    <div className="crumbs"><Link href="/admin">{t('Manage', 'จัดการ')}</Link><Icon name="chevron" /><span>{l.title}</span></div>
    <div className="cols2">
      <div>
        <div className="panelc"><h2>{t('Lecture details', 'รายละเอียดบทเรียน')}</h2>
          <form action={saveLecture} className="box" style={{ margin: 0, border: 0, padding: 0 }}>
            <input type="hidden" name="id" value={l.id} />
            <input name="title" defaultValue={l.title} required />
            <textarea name="description" rows={2} defaultValue={l.description} />
            <div className="row">
              <select name="topic_id" defaultValue={l.topic_id || ''}><option value="">{t('No topic', 'ไม่มีหมวด')}</option>{(topics || []).map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select>
              <input name="sort" type="number" defaultValue={l.sort} title={t('Order', 'ลำดับ')} style={{ maxWidth: 90 }} />
            </div>
            <fieldset style={{ border: '1px solid var(--line)', borderRadius: 12, padding: '10px 12px', margin: 0 }}>
              <legend className="mute">{t('Who can open this lecture', 'ใครเปิดดูได้')}</legend>
              {[['private', 'Private', t('Only you (admin).', 'เฉพาะ admin')], ['public', t('Public for all', 'Public ทุกคน'), t('Anyone, no sign-in.', 'ทุกคน ไม่ต้องเข้าสู่ระบบ')], ['years', t('Chosen years', 'เลือกชั้นปี'), t('Signed-in students of the years below (year from the Logbook profile).', 'นักศึกษาที่เข้าสู่ระบบและอยู่ชั้นปีด้านล่าง (ชั้นปีจากโปรไฟล์ Logbook)')]].map(([k, n, d]) => (
                <label key={k} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '4px 0' }}><input type="radio" name="visibility" value={k} defaultChecked={vis === k} style={{ width: 'auto', marginTop: 5 }} /><span><b>{n}</b><br /><span className="mute" style={{ fontSize: '.8rem' }}>{d}</span></span></label>))}
              <div className="row" style={{ gap: 14, marginTop: 6 }}>{[4, 5, 6, 7].map(y => (<label key={y} style={{ flex: '0 0 auto' }}><input type="checkbox" name="years" value={y} defaultChecked={(l.years || []).includes(y)} style={{ width: 'auto' }} /> {y === 7 ? 'Intern' : `${t('Year', 'ปี')} ${y}`}</label>))}</div>
            </fieldset>
            <Submit className="btn" style={{ justifySelf: 'start' }}>{t('Save', 'บันทึก')}</Submit>
          </form>
          <p><Link href={`/lecture/${l.id}`}>{t('View the student page', 'ดูหน้าที่นักศึกษาเห็น')}</Link></p></div>
        <div className="panelc"><h2>{t('Content', 'เนื้อหา')}</h2>
          {(items || []).map(it => (
            <form key={it.id} action={deleteItem} className="row card" style={{ margin: '6px 0', boxShadow: 'none', flexWrap: 'nowrap' }}>
              <input type="hidden" name="id" value={it.id} />
              <span style={{ flex: 4 }}><Icon name={it.kind} /> {it.title}<br /><span className="mute" style={{ fontSize: '.75rem', wordBreak: 'break-all' }}>{it.path ? t('Uploaded PDF', 'PDF ที่อัปโหลด') : it.url}</span></span>
              <Submit className="btn red sm">{t('Remove', 'ลบ')}</Submit>
            </form>))}
          {(items || []).length > 0 && (others || []).length > 0 && (
            <form action={moveItem} className="row" style={{ margin: '10px 0 0' }}>
              <select name="id" aria-label={t('File to move', 'ไฟล์ที่จะย้าย')}>{(items || []).map(it => <option key={it.id} value={it.id}>{it.title}</option>)}</select>
              <select name="to" defaultValue="" aria-label={t('Move to lecture', 'ย้ายไปบทเรียน')}><option value="" disabled>{t('Move to…', 'ย้ายไป…')}</option>{(others || []).map(o => <option key={o.id} value={o.id}>{o.title}</option>)}</select>
              <Submit className="btn ghost"><Icon name="move" />{t('Move', 'ย้าย')}</Submit>
            </form>)}
          <form action={addItem} className="box" style={{ margin: '10px 0 0' }}>
            <input type="hidden" name="lecture_id" value={l.id} />
            <div className="row">
              <select name="kind"><option value="slides">{t('Slides (Google Slides, Canva or PDF)', 'สไลด์ (Google Slides, Canva หรือ PDF)')}</option><option value="video">{t('Video (YouTube link)', 'วิดีโอ (ลิงก์ YouTube)')}</option><option value="file">{t('File (Google Drive link)', 'ไฟล์ (ลิงก์ Google Drive)')}</option></select>
              <input name="title" placeholder={t('Title', 'ชื่อ')} required />
            </div>
            <input name="url" placeholder={t('Paste link', 'วางลิงก์')} />
            <label className="mute" style={{ fontSize: '.85rem' }}>{t('or upload slides as PDF (slides only)', 'หรืออัปโหลดสไลด์เป็น PDF (เฉพาะสไลด์)')}<input type="file" name="pdf" accept="application/pdf" /></label>
            <Submit className="btn" style={{ justifySelf: 'start' }}>{t('Add', 'เพิ่ม')}</Submit>
          </form>
        </div>
      </div>
      <aside><div className="panelc"><h2>{t('Danger zone', 'โซนอันตราย')}</h2>
        <form action={deleteLecture}><input type="hidden" name="id" value={l.id} /><Submit className="btn red">{t('Delete this lecture', 'ลบบทเรียนนี้')}</Submit></form></div></aside>
    </div></>)
}
