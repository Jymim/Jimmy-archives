import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { adminClient } from '@/lib/supabase/admin'
import { serverT } from '@/lib/lang-server'
import VisBadge from '@/components/VisBadge'
import { visOf } from '@/lib/viewer'
import { addQuiz } from './quiz-actions'
import { addTopic, deleteTopic, addLecture, signOut } from './actions'
import { Submit } from '@/components/Spin'
export const dynamic = 'force-dynamic'

export default async function Admin({ searchParams }) {
  const { v: fv = 'all' } = await searchParams; const t = await serverT(); const db = adminClient()
  const [, { data: topics }, { data: lectures }, { data: quizzes }] = await Promise.all([
    requireAdmin(),
    db.from('ja_topics').select('*').order('sort').order('title'),
    db.from('ja_lectures').select('*').order('created_at', { ascending: false }),
    db.from('ja_quizzes').select('*').order('created_at', { ascending: false }),
  ])
  return (<>
    <div className="ph"><h1>{t('Manage lectures', 'จัดการ Lecture')}</h1>
      <form action={signOut}><Submit className="btn ghost">{t('Sign out', 'ออกจากระบบ')}</Submit></form></div>
    <div className="totals3">{[['public', t('Public for all', 'Public ทุกคน')], ['years', t('Chosen years', 'เฉพาะชั้นปี')], ['private', 'Private']].map(([k, n]) => <div key={k}><b>{(lectures || []).filter(l => visOf(l) === k).length}</b><span>{n}</span></div>)}</div>
    <div className="chips" style={{ marginBottom: 10 }}>{[['all', t('All', 'ทั้งหมด')], ['public', 'Public'], ['years', t('Chosen years', 'เฉพาะชั้นปี')], ['private', 'Private']].map(([k, n]) => <Link key={k} href={k === 'all' ? '/admin' : `/admin?v=${k}`} className={'chipf' + (fv === k ? ' on' : '')}>{n}</Link>)}</div>
    <div className="cols2">
      <div>
        <div className="panelc"><h2>{t('New lecture', 'บทเรียนใหม่')}</h2>
          <form action={addLecture} className="box" style={{ margin: 0, border: 0, padding: 0 }}>
            <input name="title" placeholder={t('Lecture title', 'ชื่อบทเรียน')} required />
            <textarea name="description" rows={2} placeholder={t('Short description (optional)', 'คำอธิบายสั้นๆ (ไม่บังคับ)')} />
            <div className="row">
              <select name="topic_id" defaultValue=""><option value="">{t('No topic', 'ไม่มีหมวด')}</option>{(topics || []).map(x => <option key={x.id} value={x.id}>{x.title}</option>)}</select>
              <Submit className="btn">{t('Create and add content', 'สร้างและเพิ่มเนื้อหา')}</Submit>
            </div>
          </form></div>
        <div className="panelc"><h2>{t('Lectures', 'บทเรียน')}</h2>
          {(lectures || []).length === 0 && <div className="mute">{t('None yet.', 'ยังไม่มี')}</div>}
          {(lectures || []).filter(l => fv === 'all' || visOf(l) === fv).map(l => (
            <Link key={l.id} href={`/admin/lecture/${l.id}`} className="card" style={{ marginBottom: 8, boxShadow: 'none' }}>
              <div className="row"><b style={{ flex: 3 }}>{l.title}</b><span style={{ flex: '0 0 auto' }}><VisBadge l={l} t={t} /></span></div>
            </Link>))}
        </div>
      </div>
      <aside>
        <div className="panelc"><h2>{t('Live quizzes', 'ควิซสด')}</h2>
          <form action={addQuiz} className="box" style={{ margin: 0, border: 0, padding: 0 }}>
            <input name="title" placeholder={t('New quiz title', 'ชื่อควิซใหม่')} required />
            <select name="lecture_id" defaultValue=""><option value="">{t('Not linked to a lecture', 'ไม่ผูกกับบทเรียน')}</option>{(lectures || []).map(l => <option key={l.id} value={l.id}>{l.title}</option>)}</select>
            <Submit className="btn">{t('Create quiz', 'สร้างควิซ')}</Submit>
          </form>
          <div style={{ marginTop: 10 }}>{(quizzes || []).map(q => <Link key={q.id} href={`/admin/quiz/${q.id}`} className="card" style={{ marginBottom: 8, boxShadow: 'none' }}><b>{q.title}</b></Link>)}</div>
        </div>
        <div className="panelc"><h2>{t('Topics', 'หมวดหมู่')}</h2>
          <form action={addTopic} className="row" style={{ marginBottom: 8 }}><input name="title" placeholder={t('Topic name', 'ชื่อหมวด')} required /><input name="sort" type="number" placeholder={t('Order', 'ลำดับ')} style={{ maxWidth: 80 }} /><Submit className="btn">{t('Add', 'เพิ่ม')}</Submit></form>
          {(topics || []).map(x => (
            <form key={x.id} action={deleteTopic} className="row" style={{ margin: '6px 0', flexWrap: 'nowrap' }}>
              <input type="hidden" name="id" value={x.id} /><span>{x.title}</span><Submit className="btn red sm">{t('Delete', 'ลบ')}</Submit></form>))}
          <p className="mute" style={{ fontSize: '.8rem' }}>{t('Deleting a topic keeps its lectures; they move to "Other".', 'ลบหมวดแล้วบทเรียนยังอยู่ จะย้ายไปหมวด "อื่นๆ"')}</p>
        </div>
      </aside>
    </div></>)
}
