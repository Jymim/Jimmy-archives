'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import QRCode from 'qrcode'
import { createBrowserClient } from '@supabase/ssr'
import Icon from '@/components/Icon'
import { useT } from '@/components/Lang'
import { startSession } from '../../admin/quiz-actions'
import { Submit, BtnLink } from '@/components/Spin'

// Shows the live quiz of this lecture (if one is running) so students can scan and join from the lecture page.
export default function LivePanel({ lectureId, admin, quizzes }) {
  const t = useT(); const [s, setS] = useState(null), [qr, setQr] = useState('')
  useEffect(() => {
    const sb = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
    let on = true
    const tick = async () => { const { data } = await sb.from('ja_sessions').select('id, pin, state').eq('lecture_id', lectureId).neq('state', 'ended').order('created_at', { ascending: false }).limit(1); if (on) setS(data?.[0] || null) }
    tick(); const i = setInterval(tick, 5000); return () => { on = false; clearInterval(i) }
  }, [lectureId])
  useEffect(() => { if (s) QRCode.toDataURL(`${location.origin}/join?pin=${s.pin}`, { margin: 1, width: 360 }).then(setQr); else setQr('') }, [s?.pin])
  return (
    <div className="panelc">
      <h2><Icon name="users" />{t('Live classroom', 'ห้องเรียนสด')}</h2>
      {s ? (
        <div className="livebox">
          <span className="badge">{t('Live quiz is open', 'ควิซสดเปิดอยู่')}</span>
          {qr && <img src={qr} alt="QR" />}
          <div className="mute">{t('Scan, or enter this PIN', 'สแกน หรือใส่ PIN นี้')}</div>
          <div className="pinbig">{s.pin}</div>
          <BtnLink className="btn" href={`/join?pin=${s.pin}`}>{t('Join now', 'เข้าร่วมเลย')}</BtnLink>
          {admin && <BtnLink className="btn ghost sm" href={`/admin/host/${s.id}`}>{t('Open host screen', 'เปิดจอผู้สอน')}</BtnLink>}
        </div>
      ) : <p className="mute" style={{ margin: 0 }}>{t('No live quiz right now. When the teacher starts one, a QR code appears here.', 'ตอนนี้ยังไม่มีควิซสด เมื่ออาจารย์เริ่ม จะมี QR ขึ้นที่นี่')}</p>}
      {admin && (
        <div style={{ marginTop: 14, display: 'grid', gap: 8 }}>
          {quizzes.map(q => (
            <form key={q.id} action={startSession}><input type="hidden" name="quiz_id" value={q.id} /><Submit className="btn" style={{ width: '100%' }}>{t('Launch live quiz', 'เริ่มควิซสด')}: {q.title}</Submit></form>))}
          {quizzes.length === 0 && <BtnLink className="btn ghost sm" href="/admin">{t('Link a quiz to this lecture in Manage', 'ผูกควิซกับบทเรียนนี้ที่หน้าจัดการ')}</BtnLink>}
        </div>)}
    </div>
  )
}
