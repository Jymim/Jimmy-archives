import Link from 'next/link'
import Icon from '@/components/Icon'
import Cat from '@/components/Cats'
import AutoRefresh from '@/components/AutoRefresh'
import JoinForm from '../join/JoinForm'
import { adminClient } from '@/lib/supabase/admin'
import { getViewer } from '@/lib/viewer'
import { serverT } from '@/lib/lang-server'
import { startSession } from '../admin/quiz-actions'
import { Submit, BtnLink } from '@/components/Spin'
export const dynamic = 'force-dynamic'

// Admin: presenter + start/stop live quizzes. Everyone else: the quiz the admin has started (or a waiting page).
export default async function Live() {
  const t = await serverT(), db = adminClient()
  const since = new Date(Date.now() - 12 * 3600e3).toISOString()
  const [v, { data: open }] = await Promise.all([
    getViewer(),
    db.from('ja_sessions').select('id, pin, state, quiz_id, lecture_id, q_total, created_at').neq('state', 'ended').gte('created_at', since).order('created_at', { ascending: false }),
  ])
  const quizIds = [...new Set((open || []).map(s => s.quiz_id))]
  const { data: qz } = quizIds.length ? await db.from('ja_quizzes').select('id, title').in('id', quizIds) : { data: [] }
  const title = Object.fromEntries((qz || []).map(q => [q.id, q.title]))

  if (!v.admin) {
    const s = (open || [])[0]
    if (!s) return (<>
      <div className="ph"><h1>Live quiz</h1></div>
      <AutoRefresh />
      <div className="panelc waitbox"><Cat kind="orange" size={150} /><h2 style={{ justifyContent: 'center', marginTop: 8 }}>{t('No quiz is open right now', 'ยังไม่มี quiz ที่เปิดอยู่')}</h2>
        <p className="mute">{t('This page updates by itself when the teacher opens one. You can also scan the QR code on the teacher screen.', 'หน้านี้จะอัปเดตเองเมื่ออาจารย์เปิด quiz หรือสแกน QR จากหน้าจออาจารย์ได้เลย')}</p>
        <p style={{ margin: '14px 0 0' }}><BtnLink href="/join" className="btn ghost sm">{t('I have a PIN', 'มี PIN อยู่แล้ว')}</BtnLink></p></div></>)
    return (<>
      <div className="ph"><h1>Live quiz</h1></div>
      <AutoRefresh every={8000} />
      <div className="panelc" style={{ maxWidth: 480, margin: '0 auto' }}>
        <span className="badge">{t('Open now', 'กำลังเปิดอยู่')}</span>
        <h2 style={{ margin: '8px 0 4px' }}>{title[s.quiz_id] || 'Quiz'}</h2>
        <p className="mute" style={{ margin: '0 0 6px' }}>{s.q_total} {t('questions', 'ข้อ')} · {t('No sign-in needed. Pick a nickname and an icon.', 'ไม่ต้องเข้าสู่ระบบ ตั้งชื่อเล่นและเลือกไอคอน')}</p>
        <JoinForm pin={s.pin} fixedPin />
      </div></>)
  }

  // admin
  const [{ data: quizzes }, { data: lectures }, { data: slides }] = await Promise.all([
    db.from('ja_quizzes').select('id, title, lecture_id').order('created_at', { ascending: false }),
    db.from('ja_lectures').select('id, title').order('title'),
    db.from('ja_items').select('id, lecture_id, title').eq('kind', 'slides').order('sort'),
  ])
  const first = {}; (slides || []).forEach(s => { first[s.lecture_id] ||= s.id })
  const withSlides = (lectures || []).filter(l => first[l.id])
  return (<>
    <div className="ph"><h1>Live presenter and quiz</h1></div>
    <div className="cols2">
      <div>
        {(open || []).map(s => (
          <div className="panelc" key={s.id} style={{ marginBottom: 12 }}>
            <div className="row" style={{ flexWrap: 'nowrap' }}><span className="badge" style={{ flex: '0 0 auto' }}>{t('Open', 'กำลังเปิด')}</span><b style={{ flex: 3 }}>{title[s.quiz_id]}</b><span className="pinbig" style={{ fontSize: '1.3rem', flex: '0 0 auto' }}>{s.pin}</span></div>
            <p className="mute" style={{ margin: '6px 0 10px' }}>{t('Visitors who open Live quiz land on this game.', 'คนที่เปิดหน้า Live quiz จะเข้าเกมนี้')}</p>
            <BtnLink href={`/admin/host/${s.id}`} className="btn">{t('Open host screen', 'เปิดจอผู้สอน')}</BtnLink>
          </div>))}
        {(open || []).length === 0 && <div className="okmsg">{t('No quiz is open. Visitors see the waiting page.', 'ยังไม่ได้เปิด quiz ผู้เข้าชมจะเห็นหน้ารอ')}</div>}
        <div className="panelc"><h2>{t('Quizzes', 'ควิซทั้งหมด')}</h2>
          {(quizzes || []).map(q => (
            <div className="qrow2" key={q.id}><span style={{ flex: 1 }}><b>{q.title}</b></span>
              <BtnLink href={`/admin/quiz/${q.id}`} className="btn ghost sm"><Icon name="edit" />{t('Edit', 'แก้ไข')}</BtnLink>
              <form action={startSession}><input type="hidden" name="quiz_id" value={q.id} /><Submit className="btn sm"><Icon name="play" />{t('Open quiz', 'เปิด quiz')}</Submit></form></div>))}
          {(quizzes || []).length === 0 && <p className="mute">{t('No quizzes yet. Create one from Home.', 'ยังไม่มี quiz สร้างได้ที่หน้า Home')}</p>}</div>
      </div>
      <aside>
        <div className="panelc"><h2><Icon name="slides" />Presenter</h2>
          <p className="mute" style={{ margin: '0 0 10px' }}>{t('Show slides full screen from the web when you have no laptop or the connection fails.', 'เปิดสไลด์เต็มจอจากเว็บ เมื่อไม่มีโน้ตบุ๊กหรือเน็ตมีปัญหา')}</p>
          {withSlides.length === 0 && <p className="mute">{t('No lecture has slides yet.', 'ยังไม่มี lecture ที่มีสไลด์')}</p>}
          {withSlides.map(l => <Link key={l.id} href={`/present/${first[l.id]}`} className="card" style={{ marginBottom: 8, boxShadow: 'none', border: '1px solid var(--line)' }}><b>{l.title}</b></Link>)}
        </div>
      </aside>
    </div></>)
}
