import Link from 'next/link'
import { redirect } from 'next/navigation'
import Icon from '@/components/Icon'
import { getViewer } from '@/lib/viewer'
import { serverT } from '@/lib/lang-server'
import { BtnLink } from '@/components/Spin'
export const dynamic = 'force-dynamic'

// Home: the admin goes straight to the manage page; everyone else sees how to learn on their own.
export default async function Home() {
  const v = await getViewer()
  if (v.admin) redirect('/admin')
  const t = await serverT()
  const steps = [
    [t('Pick a lecture', 'เลือก lecture ที่สนใจ'), t('Lecture materials lists everything open to you.', 'เมนู Lecture materials รวมเรื่องที่เปิดให้คุณอ่านได้')],
    [t('Learn along with the teacher', 'เรียนไปพร้อมกับอาจารย์'), t('The teacher leads the slides in class and you follow along. Your part is Live quiz: open it in class or scan the QR code on the teacher screen.', 'อาจารย์เป็นผู้นำสไลด์ในห้องเรียน คุณเรียนไปพร้อมกัน และร่วมสนุกผ่าน Live quiz ได้โดยเข้าเมนู Live quiz หรือสแกน QR จากหน้าจออาจารย์')],
    [t('Watch the videos', 'ดูวิดีโอ'), t('Video repository holds lecture clips and general knowledge worth learning.', 'Video repository รวมคลิป lecture และความรู้ทั่วไปที่น่าเรียนรู้ ดูทบทวนได้ทุกเมื่อ')],
  ]
  return (<>
    <div className="hero">
      <p><b>{t('Surgery learning hub', 'เรียนศัลยศาสตร์ด้วยตัวเอง')}</b><br /><span className="mute">{t('Slides, videos and files from the Department of Surgery, Lamphun Hospital.', 'สไลด์ วิดีโอ และเอกสารจากกลุ่มงานศัลยกรรม โรงพยาบาลลำพูน')}</span></p>
      <div className="row" style={{ flex: '0 0 auto' }}><BtnLink className="btn" href="/lectures"><Icon name="book" />{t('Start learning', 'เริ่มเรียน')}</BtnLink><BtnLink className="btn ghost" href="/live"><Icon name="cast" />Live quiz</BtnLink></div>
    </div>
    <h3 style={{ margin: '4px 4px 8px' }}>{t('How to learn on your own', 'วิธีเรียนรู้ด้วยตัวเอง')}</h3>
    <div className="steps">
      {steps.map((s, i) => (
        <div className="card step" key={i}><div className="bub"><b><span className="n">{i + 1}</span>{s[0]}</b><span>{s[1]}</span></div></div>))}
    </div>
    {v.user
      ? <div className="okmsg">{t('Signed in: lectures opened for your year show up in Lecture materials too.', 'เข้าสู่ระบบแล้ว: บทเรียนที่เปิดให้ชั้นปีของคุณจะแสดงใน Lecture materials ด้วย')}</div>
      : <div className="panelc"><h3 style={{ margin: '0 0 4px' }}>{t('Have a Logbook account?', 'มีบัญชี Logbook อยู่แล้ว?')}</h3><p className="mute" style={{ margin: '0 0 10px' }}>{t('Sign in to see lectures opened only for your year.', 'เข้าสู่ระบบเพื่อดู lecture ที่เปิดเฉพาะชั้นปีของคุณ')}</p><BtnLink href="/login" className="btn">{t('Sign in', 'เข้าสู่ระบบ')}</BtnLink></div>}
    <div className="mascot"><img src="/logo-full.png" alt="Jimmy Archives" width="720" height="518" /></div>
  </>)
}
