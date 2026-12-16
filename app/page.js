'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import Icon from '@/components/Icon'
import { useT } from '@/components/Lang'
import { useMe } from '@/lib/me'
import { allItems, col, ref, getDocs, onSnapshot } from '@/lib/db'
import { FileRow, Viewer } from '@/components/Files'
import { firebaseReady } from '@/lib/firebase'

function AdminHome() {
  const t = useT()
  const [items, setItems] = useState(null), [nq, setNq] = useState(0), [live, setLive] = useState(null), [view, setView] = useState(null)
  useEffect(() => {
    allItems(true).then(setItems).catch(() => setItems([]))
    getDocs(col('quizzes')).then(s => setNq(s.size)).catch(() => {})
    return onSnapshot(ref('config', 'live'), s => setLive(s.exists() && s.data().gameId ? s.data() : null), () => {})
  }, [])
  const files = (items || []).filter(i => i.type !== 'folder')
  const recent = [...files].sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 5)
  return (<>
    <div className="pghead"><h1>{t('Welcome back', 'สวัสดีครับ อาจารย์')}</h1></div>
    {live && <div className="hostc"><div style={{ flex: 1 }}><small><span className="live" />{t('Live quiz now', 'quiz ที่เปิดอยู่')}</small><b style={{ fontSize: '1.2rem' }}>{live.title}</b></div><Link className="btn solid" href="/live">{t('Open', 'ไปที่ห้อง')}</Link></div>}
    <div className="totals">
      <div><b>{items ? files.filter(i => i.zone === 'public').length : '–'}</b><span>{t('Public files', 'ไฟล์ Public')}</span></div>
      <div><b>{items ? files.filter(i => i.zone === 'private').length : '–'}</b><span>{t('Private files', 'ไฟล์ Private')}</span></div>
      <div><b>{nq}</b><span>Quiz</span></div>
    </div>
    <div className="sec"><b>{t('Shortcuts', 'ทางลัด')}</b></div>
    <div className="grid2">
      <Link className="tile" href="/files"><span className="ti"><Icon name="upload" /></span><b>{t('Upload files', 'อัปโหลดไฟล์')}</b><small>{t('Into Google Drive', 'เข้า Google Drive')}</small></Link>
      <Link className="tile" href="/live"><span className="ti"><Icon name="cast" /></span><b>{t('Start lecture', 'เริ่มสอน')}</b><small>{t('Full screen with quiz', 'นำเสนอเต็มจอ พร้อม quiz')}</small></Link>
      <Link className="tile" href="/quiz/new"><span className="ti"><Icon name="plus" /></span><b>{t('New quiz', 'สร้าง quiz')}</b><small>{t('Linked or standalone', 'ผูกกับ lecture หรือแยกเดี่ยว')}</small></Link>
      <Link className="tile" href="/videos?add=1"><span className="ti"><Icon name="video" /></span><b>{t('Add video', 'เพิ่มวิดีโอ')}</b><small>YouTube / Google Drive</small></Link>
    </div>
    <div className="sec"><b>{t('Recent files', 'ไฟล์ล่าสุด')}</b><Link href="/files" className="hint">{t('See all', 'ดูทั้งหมด')}</Link></div>
    {items === null ? <div className="empty"><span className="spin" /></div>
      : recent.length ? <div className="fm">{recent.map(f => <FileRow key={f.id} f={f} admin onOpen={() => setView(f)} />)}</div>
      : <div className="card empty">{t('No files yet. Start in the File manager.', 'ยังไม่มีไฟล์ เริ่มที่หน้าคลังไฟล์ได้เลย')}</div>}
    {view && <Viewer f={view} admin onClose={() => setView(null)} />}
  </>)
}

function VisitorHome() {
  const t = useT()
  const steps = [
    [t('Pick a topic', 'เลือกเรื่องที่สนใจ'), t('Open Lecture materials and browse by folder', 'เปิดเมนู Lecture materials แล้วเลือกโฟลเดอร์ตามหมวด')],
    [t('Read slides and files', 'อ่านสไลด์และเอกสาร'), t('Read right in the browser, no download and no login', 'เปิดอ่านบนเว็บได้ทันที ไม่ต้องดาวน์โหลด ไม่ต้อง log in')],
    [t('Watch the videos', 'ดูวิดีโอประกอบ'), t('Surgical clips and talks are in Videos', 'คลิปผ่าตัดและคำอธิบายอยู่ในเมนูวิดีโอ')],
    [t('Join the live quiz in class', 'ร่วม Live quiz ในห้องเรียน'), t('Scan the QR on the screen, type a nickname and take a selfie', 'สแกน QR บนจอ ตั้งชื่อเล่นและถ่ายรูปตัวเอง')],
  ]
  return (<>
    <div className="hero"><div className="k"><Icon name="book" />Surgery Learning Hub</div><h2>Jimmy Archives</h2><div style={{ height: 10 }} />
      <div className="acts"><Link className="btn solid" href="/lectures">{t('Start reading', 'เริ่มอ่าน')}</Link><Link className="btn" href="/live">Live quiz</Link></div></div>
    <div className="sec"><b>{t('How to use', 'วิธีใช้งาน')}</b></div>
    <div className="card">{steps.map((s, i) => <div className="step" key={i}><span className="n">{i + 1}</span><div><b>{s[0]}</b><span>{s[1]}</span></div></div>)}</div>
    <div className="mascot"><img src="/logo-full.png" alt="Jimmy Archives" /></div>
  </>)
}

export default function Home() {
  const me = useMe(), t = useT()
  if (!firebaseReady()) return <div className="card warn">{t('Firebase is not set up yet. Add the NEXT_PUBLIC_FIREBASE_* values in Vercel (see README).', 'ยังไม่ได้ตั้งค่า Firebase ใส่ค่า NEXT_PUBLIC_FIREBASE_* ใน Vercel ก่อน (ดู README)')}</div>
  if (!me.ready && me.hint) return <div className="pageload"><span className="spin" /></div>
  return me.admin ? <AdminHome /> : <VisitorHome />
}
