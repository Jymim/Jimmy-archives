import Link from 'next/link'
import { notFound } from 'next/navigation'
import Icon from '@/components/Icon'
import { requireAdmin } from '@/lib/auth'
import { adminClient } from '@/lib/supabase/admin'
import { serverT } from '@/lib/lang-server'
import { addQuestion, deleteQuestion, startSession, deleteQuiz, setQuizLecture, updateQuestion, duplicateQuestion, setQuizSeconds } from '../../quiz-actions'
import { Submit, BtnLink } from '@/components/Spin'
export const dynamic = 'force-dynamic'

export default async function Quiz({ params }) {
  await requireAdmin(); const t = await serverT(); const { id } = await params; const db = adminClient()
  const { data: quiz } = await db.from('ja_quizzes').select('*').eq('id', id).maybeSingle(); if (!quiz) notFound()
  const [{ data: qs }, { data: sess }, { data: lectures }] = await Promise.all([
    db.from('ja_questions').select('*').eq('quiz_id', id).order('sort').order('id'),
    db.from('ja_sessions').select('id, pin, created_at, state').eq('quiz_id', id).order('created_at', { ascending: false }).limit(10),
    db.from('ja_lectures').select('id, title').order('title'),
  ])
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  return (<>
    <div className="crumbs"><Link href="/admin">{t('Manage', 'จัดการ')}</Link><Icon name="chevron" /><span>{quiz.title}</span></div>
    <div className="ph"><h1>{quiz.title}</h1>
      <form action={startSession}><input type="hidden" name="quiz_id" value={id} /><Submit className="btn" disabled={!(qs || []).length}>{t('Start a live game', 'เริ่มเกมสด')}</Submit></form></div>
    <div className="cols2">
      <div>
        <div className="panelc"><h2>{t('Questions', 'คำถาม')} ({(qs || []).length})</h2>
          {(qs || []).map((q, i) => (
            <details key={q.id} className="qdet" style={{ borderTop: i ? '1px solid var(--line)' : 0, padding: '4px 0' }}>
              <summary><span style={{ flex: 1, color: 'var(--ink)' }}>{i + 1}. {q.text}</span>
                <span className="vis"><Icon name="clock" />{q.seconds}s</span>
                {q.points_mult !== 1 && <span className="vis years">{q.points_mult === 0 ? t('no score', 'ไม่นับ') : 'x2'}</span>}</summary>
              <form action={updateQuestion} className="box" style={{ boxShadow: 'none', border: '1px solid var(--line)' }}>
                <input type="hidden" name="id" value={q.id} />
                <textarea name="text" rows={2} defaultValue={q.text} required />
                {q.image_path && <img src={`${base}/storage/v1/object/public/ja-quiz/${q.image_path}`} alt="" style={{ maxHeight: 140, borderRadius: 10, justifySelf: 'start' }} />}
                <label className="mute" style={{ fontSize: '.85rem' }}>{q.image_path ? t('Replace picture', 'เปลี่ยนรูป') : t('Picture (optional)', 'รูปประกอบ (ไม่บังคับ)')}<input type="file" name="image" accept="image/*" /></label>
                {q.image_path && <label style={{ fontSize: '.88rem' }}><input type="checkbox" name="remove_image" style={{ width: 'auto' }} /> {t('Remove picture', 'ลบรูป')}</label>}
                {q.choices.map((c, k) => (<div className="row" key={k}><input name={'c' + k} defaultValue={c} required aria-label={t('Choice ', 'ตัวเลือก ') + (k + 1)} /><label style={{ flex: '0 0 auto' }}><input type="radio" name="correct" value={k} defaultChecked={k === q.correct} style={{ width: 'auto' }} /> {t('correct', 'ถูก')}</label></div>))}
                <div className="row">
                  <label style={{ flex: '0 0 auto' }}>{t('Seconds', 'วินาที')}</label><input name="seconds" type="number" defaultValue={q.seconds} min={5} max={120} style={{ maxWidth: 100 }} />
                  <select name="points_mult" defaultValue={String(q.points_mult)} aria-label={t('Points', 'คะแนน')}><option value="1">{t('Normal points', 'คะแนนปกติ')}</option><option value="2">{t('Double points', 'คะแนน x2')}</option><option value="0">{t('Not scored', 'ไม่นับคะแนน')}</option></select>
                  <Submit className="btn">{t('Save question', 'บันทึกข้อนี้')}</Submit></div>
              </form>
              <div className="row" style={{ margin: '0 0 8px' }}>
                <form action={duplicateQuestion} style={{ flex: '0 0 auto' }}><input type="hidden" name="id" value={q.id} /><Submit className="btn ghost sm"><Icon name="copy" />{t('Duplicate', 'ทำสำเนา')}</Submit></form>
                <form action={deleteQuestion} style={{ flex: '0 0 auto' }}><input type="hidden" name="id" value={q.id} /><Submit className="btn red sm"><Icon name="trash" />{t('Remove', 'ลบ')}</Submit></form>
              </div>
            </details>))}
          <form action={addQuestion} className="box" style={{ margin: '10px 0 0' }}>
            <b>{t('Add a question', 'เพิ่มคำถาม')}</b>
            <input type="hidden" name="quiz_id" value={id} />
            <textarea name="text" rows={2} placeholder={t('Question', 'คำถาม')} required />
            <label className="mute" style={{ fontSize: '.85rem' }}>{t('Picture (optional)', 'รูปประกอบ (ไม่บังคับ)')}<input type="file" name="image" accept="image/*" /></label>
            {[0, 1, 2, 3].map(i => (<div className="row" key={i}><input name={'c' + i} placeholder={t('Choice ', 'ตัวเลือก ') + (i + 1)} required /><label style={{ flex: '0 0 auto' }}><input type="radio" name="correct" value={i} defaultChecked={i === 0} style={{ width: 'auto' }} /> {t('correct', 'ถูก')}</label></div>))}
            <div className="row"><label style={{ flex: '0 0 auto' }}>{t('Seconds', 'วินาที')}</label><input name="seconds" type="number" defaultValue={quiz.default_seconds || 20} min={5} max={120} style={{ maxWidth: 100 }} />
              <select name="points_mult" defaultValue="1" aria-label={t('Points', 'คะแนน')}><option value="1">{t('Normal points', 'คะแนนปกติ')}</option><option value="2">{t('Double points', 'คะแนน x2')}</option><option value="0">{t('Not scored', 'ไม่นับคะแนน')}</option></select>
              <Submit className="btn">{t('Add question', 'เพิ่มคำถาม')}</Submit></div>
          </form></div>
      </div>
      <aside>
        <div className="panelc"><h2>{t('Time per question', 'เวลาต่อข้อ (ค่าเริ่มต้น)')}</h2>
          <form action={setQuizSeconds} className="row"><input type="hidden" name="id" value={id} />
            <input name="default_seconds" type="number" min={5} max={120} defaultValue={quiz.default_seconds || 20} aria-label={t('Seconds', 'วินาที')} /><Submit className="btn">{t('Save', 'บันทึก')}</Submit></form>
          <p className="mute" style={{ fontSize: '.8rem' }}>{t('Used when you add a question. Each question can have its own time. Points go by speed.', 'ใช้ตอนเพิ่มคำถามใหม่ แต่ละข้อตั้งเวลาเองได้ คะแนนตามความเร็ว')}</p></div>
        <div className="panelc"><h2>{t('Linked lecture', 'บทเรียนที่ผูกไว้')}</h2>
          <form action={setQuizLecture} className="row"><input type="hidden" name="id" value={id} />
            <select name="lecture_id" defaultValue={quiz.lecture_id || ''}><option value="">{t('None', 'ไม่ผูก')}</option>{(lectures || []).map(l => <option key={l.id} value={l.id}>{l.title}</option>)}</select>
            <Submit className="btn">{t('Save', 'บันทึก')}</Submit></form>
          <p className="mute" style={{ fontSize: '.8rem' }}>{t('A live game shows its QR code on that lecture page.', 'เกมสดจะแสดง QR ที่หน้าบทเรียนนั้น')}</p></div>
        <div className="panelc"><h2>{t('Past games', 'เกมที่ผ่านมา')}</h2>
          {(sess || []).map(x => (<div key={x.id} className="row" style={{ margin: '4px 0' }}><span>PIN {x.pin} · {new Date(x.created_at).toLocaleString('en-GB')}</span>
            {x.state !== 'ended' && <BtnLink href={'/admin/host/' + x.id} className="btn ghost sm">{t('Open', 'เปิด')}</BtnLink>}
            <a href={'/admin/export/' + x.id} className="btn ghost sm">Excel</a></div>))}</div>
        <form action={deleteQuiz}><input type="hidden" name="id" value={id} /><Submit className="btn red">{t('Delete this quiz', 'ลบควิซนี้')}</Submit></form>
      </aside>
    </div></>)
}
