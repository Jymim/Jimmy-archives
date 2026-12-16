import Link from 'next/link'
import { notFound } from 'next/navigation'
import Icon from '@/components/Icon'
import { requireAdmin } from '@/lib/auth'
import { adminClient } from '@/lib/supabase/admin'
import { serverT } from '@/lib/lang-server'
import { addQuestion, deleteQuestion, startSession, deleteQuiz, setQuizLecture } from '../../quiz-actions'
export const dynamic = 'force-dynamic'

export default async function Quiz({ params }) {
  await requireAdmin(); const t = await serverT(); const { id } = await params; const db = adminClient()
  const { data: quiz } = await db.from('ja_quizzes').select('*').eq('id', id).maybeSingle(); if (!quiz) notFound()
  const [{ data: qs }, { data: sess }, { data: lectures }] = await Promise.all([
    db.from('ja_questions').select('*').eq('quiz_id', id).order('sort').order('id'),
    db.from('ja_sessions').select('id, pin, created_at, state').eq('quiz_id', id).order('created_at', { ascending: false }).limit(10),
    db.from('ja_lectures').select('id, title').order('title'),
  ])
  return (<>
    <div className="crumbs"><Link href="/admin">{t('Manage', 'จัดการ')}</Link><Icon name="chevron" /><span>{quiz.title}</span></div>
    <div className="ph"><h1>{quiz.title}</h1>
      <form action={startSession}><input type="hidden" name="quiz_id" value={id} /><button className="btn" disabled={!(qs || []).length}>{t('Start a live game', 'เริ่มเกมสด')}</button></form></div>
    <div className="cols2">
      <div>
        <div className="panelc"><h2>{t('Questions', 'คำถาม')} ({(qs || []).length})</h2>
          {(qs || []).map((q, i) => (
            <form key={q.id} action={deleteQuestion} className="row card" style={{ margin: '6px 0', boxShadow: 'none', flexWrap: 'nowrap' }}>
              <input type="hidden" name="id" value={q.id} />
              <span style={{ flex: 5 }}><b>{i + 1}. {q.text}</b><br /><span className="mute" style={{ fontSize: '.8rem' }}>{q.choices.map((c, k) => (k === q.correct ? `[${c}]` : c)).join(' · ')} · {q.seconds}s</span></span>
              <button className="btn red sm">{t('Remove', 'ลบ')}</button>
            </form>))}
          <form action={addQuestion} className="box" style={{ margin: '10px 0 0' }}>
            <input type="hidden" name="quiz_id" value={id} />
            <textarea name="text" rows={2} placeholder={t('Question', 'คำถาม')} required />
            <label className="mute" style={{ fontSize: '.85rem' }}>{t('Picture (optional)', 'รูปประกอบ (ไม่บังคับ)')}<input type="file" name="image" accept="image/*" /></label>
            {[0, 1, 2, 3].map(i => (<div className="row" key={i}><input name={'c' + i} placeholder={t('Choice ', 'ตัวเลือก ') + (i + 1)} required /><label style={{ flex: '0 0 auto' }}><input type="radio" name="correct" value={i} defaultChecked={i === 0} style={{ width: 'auto' }} /> {t('correct', 'ถูก')}</label></div>))}
            <div className="row"><label style={{ flex: '0 0 auto' }}>{t('Seconds', 'วินาที')}</label><input name="seconds" type="number" defaultValue={20} min={5} max={120} style={{ maxWidth: 100 }} /><button className="btn">{t('Add question', 'เพิ่มคำถาม')}</button></div>
          </form></div>
      </div>
      <aside>
        <div className="panelc"><h2>{t('Linked lecture', 'บทเรียนที่ผูกไว้')}</h2>
          <form action={setQuizLecture} className="row"><input type="hidden" name="id" value={id} />
            <select name="lecture_id" defaultValue={quiz.lecture_id || ''}><option value="">{t('None', 'ไม่ผูก')}</option>{(lectures || []).map(l => <option key={l.id} value={l.id}>{l.title}</option>)}</select>
            <button className="btn">{t('Save', 'บันทึก')}</button></form>
          <p className="mute" style={{ fontSize: '.8rem' }}>{t('A live game shows its QR code on that lecture page.', 'เกมสดจะแสดง QR ที่หน้าบทเรียนนั้น')}</p></div>
        <div className="panelc"><h2>{t('Past games', 'เกมที่ผ่านมา')}</h2>
          {(sess || []).map(x => (<div key={x.id} className="row" style={{ margin: '4px 0' }}><span>PIN {x.pin} · {new Date(x.created_at).toLocaleString('en-GB')}</span>
            {x.state !== 'ended' && <Link href={'/admin/host/' + x.id} className="btn ghost sm">{t('Open', 'เปิด')}</Link>}
            <a href={'/admin/export/' + x.id} className="btn ghost sm">Excel</a></div>))}</div>
        <form action={deleteQuiz}><input type="hidden" name="id" value={id} /><button className="btn red">{t('Delete this quiz', 'ลบควิซนี้')}</button></form>
      </aside>
    </div></>)
}
