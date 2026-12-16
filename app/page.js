import Link from 'next/link'
import { redirect } from 'next/navigation'
import Icon from '@/components/Icon'
import Cat from '@/components/Cats'
import { getViewer } from '@/lib/viewer'
import { serverT } from '@/lib/lang-server'
export const dynamic = 'force-dynamic'

// Home: the admin goes straight to the manage page; everyone else sees how to learn on their own.
export default async function Home() {
  const v = await getViewer()
  if (v.admin) redirect('/admin')
  const t = await serverT()
  const steps = [
    ['grey', t('Pick a lecture', 'เลือก lecture ที่สนใจ'), t('Lecture materials lists everything open to you.', 'เมนู Lecture materials รวมเรื่องที่เปิดให้คุณอ่านได้')],
    ['calico', t('Read the slides and files', 'อ่านสไลด์และไฟล์ประกอบ'), t('Open them right here on the web. No download needed.', 'เปิดดูบนเว็บได้เลย ไม่ต้องโหลดไฟล์')],
    ['orange', t('Watch the videos', 'ดูวิดีโอเสริม'), t('Operation and explanation clips are in Video repository.', 'รวมคลิปผ่าตัดและอธิบายไว้ใน Video repository')],
    ['grey', t('Test yourself', 'ทำ quiz ทดสอบตัวเอง'), t('Open Live quiz in class, or scan the QR code on the teacher screen.', 'เข้า Live quiz ในห้องเรียน หรือสแกน QR จากหน้าจออาจารย์')],
  ]
  return (<>
    <div className="hero">
      <img src="/logo-full.png" alt="Jimmy Archives" />
      <p><b>{t('Surgery learning hub', 'เรียนศัลยศาสตร์ด้วยตัวเอง')}</b><br /><span className="mute">{t('Slides, videos and files from the Department of Surgery, Lamphun Hospital.', 'สไลด์ วิดีโอ และเอกสารจากกลุ่มงานศัลยกรรม โรงพยาบาลลำพูน')}</span></p>
      <div className="row" style={{ flex: '0 0 auto' }}><Link className="btn" href="/lectures"><Icon name="book" />{t('Start learning', 'เริ่มเรียน')}</Link><Link className="btn ghost" href="/live"><Icon name="cast" />Live quiz</Link></div>
    </div>
    <h3 style={{ margin: '4px 4px 8px' }}>{t('How to learn on your own', 'วิธีเรียนรู้ด้วยตัวเอง')}</h3>
    <div className="steps">
      {steps.map((s, i) => (
        <div className="card step" key={i}><Cat kind={s[0]} size={64} /><div className="bub"><b><span className="n">{i + 1}</span>{s[1]}</b><span>{s[2]}</span></div></div>))}
    </div>
    {v.user
      ? <div className="okmsg">{t('Signed in: lectures opened for your year show up in Lecture materials too.', 'เข้าสู่ระบบแล้ว: บทเรียนที่เปิดให้ชั้นปีของคุณจะแสดงใน Lecture materials ด้วย')}</div>
      : <div className="panelc"><h3 style={{ margin: '0 0 4px' }}>{t('Have a Logbook account?', 'มีบัญชี Logbook อยู่แล้ว?')}</h3><p className="mute" style={{ margin: '0 0 10px' }}>{t('Sign in to see lectures opened only for your year.', 'เข้าสู่ระบบเพื่อดู lecture ที่เปิดเฉพาะชั้นปีของคุณ')}</p><Link href="/login" className="btn">{t('Sign in', 'เข้าสู่ระบบ')}</Link></div>}
  </>)
}
