'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import Icon from '@/components/Icon'
import { useT } from '@/components/Lang'
import { useMe } from '@/lib/me'
import { allItems, ref, onSnapshot } from '@/lib/db'
import { VisBadge } from '@/components/Files'
import { organise } from '@/lib/lectures'
import { firebaseReady } from '@/lib/firebase'

function AdminHome() {
  const t = useT()
  const [items, setItems] = useState(null), [live, setLive] = useState(null), [open, setOpen] = useState(() => new Set())
  useEffect(() => {
    allItems(true).then(setItems).catch(() => setItems([]))
    return onSnapshot(ref('config', 'live'), s => setLive(s.exists() && s.data().gameId ? s.data() : null), () => {})
  }, [])
  const o = organise(items || [])
  useEffect(() => { try { setOpen(new Set(JSON.parse(localStorage.getItem('ja_home_open') || '[]'))) } catch {} }, [])
  const tog = id => setOpen(x => { const n = new Set(x); n.has(id) ? n.delete(id) : n.add(id); try { localStorage.setItem('ja_home_open', JSON.stringify([...n])) } catch {} return n })
  return (<>
    <div className="pghead"><h1>{t('Welcome back', 'สวัสดีครับ อาจารย์')}</h1></div>
    {live && <div className="hostc"><div style={{ flex: 1 }}><small><span className="live" />{t('Live quiz now', 'quiz ที่เปิดอยู่')}</small><b style={{ fontSize: '1.2rem' }}>{live.title}</b></div><Link className="btn solid" href="/live">{t('Open', 'ไปที่ห้อง')}</Link></div>}
    <div className="totals">
      <div><b>{items ? o.groups.length : '–'}</b><span>{t('Groups', 'กลุ่ม')}</span></div>
      <div><b>{items ? o.lectures.length : '–'}</b><span>Lecture</span></div>
      <div><b>{items ? o.lectures.reduce((a, l) => a + o.filesOf(l.id).length, 0) : '–'}</b><span>{t('Files', 'ไฟล์')}</span></div>
    </div>
    <div className="sec"><b>{t('Shortcuts', 'ทางลัด')}</b></div>
    <div className="grid2">
      <Link className="tile" href="/files?new=1"><span className="ti"><Icon name="upload" /></span><b>{t('Upload files', 'อัปโหลดไฟล์')}</b><small>{t('Into Google Drive', 'เข้า Google Drive')}</small></Link>
      <Link className="tile" href="/live"><span className="ti"><Icon name="cast" /></span><b>{t('Start lecture', 'เริ่มสอน')}</b><small>{t('Full screen with quiz', 'นำเสนอเต็มจอ พร้อม quiz')}</small></Link>
      <Link className="tile" href="/quiz/new"><span className="ti"><Icon name="plus" /></span><b>{t('New quiz', 'สร้าง quiz')}</b><small>{t('Linked or standalone', 'ผูกกับ lecture หรือแยกเดี่ยว')}</small></Link>
      <Link className="tile" href="/videos?add=1"><span className="ti"><Icon name="video" /></span><b>{t('Add video', 'เพิ่มวิดีโอ')}</b><small>YouTube / Google Drive</small></Link>
    </div>
    <div className="sec"><b>{t('Lectures by group', 'Lecture ตามกลุ่ม')}</b><Link href="/files" className="hint">{t('Manage in File manager', 'จัดการในคลังไฟล์')}</Link></div>
    {items === null ? <div className="empty"><span className="spin" /></div>
      : !o.groups.length ? <div className="card empty">{t('No lectures yet. Start with New lecture in the File manager.', 'ยังไม่มี lecture เริ่มที่ "สร้าง lecture" ในหน้าคลังไฟล์ได้เลย')}</div>
      : o.groups.map(g => { const ls = o.lecturesOf(g.id), op = open.has(g.id); return (
        <div className="gcard" key={g.id}>
          <button className="gh" onClick={() => tog(g.id)} aria-expanded={op}><span className="fi folder"><Icon name="folder" /></span>
            <span className="fn"><b>{g.name}</b><small>{ls.length} lecture · {ls.filter(l => l.zone === 'public').length} Public</small></span><span className="cv"><Icon name="chevron" /></span></button>
          {op && <div className="gbody">{ls.length ? ls.map(l => (
            <div className="fr" key={l.id}><span className="fi lec"><Icon name="book" /></span>
              <Link className="fn" href={`/files?l=${l.id}`}><b>{l.name}</b><small>{o.filesOf(l.id).length} {t('files', 'ไฟล์')} <VisBadge z={l.zone} /></small></Link>
              <Icon name="chevron" /></div>)) : <div className="hint" style={{ padding: '8px 0' }}>{t('No lectures yet', 'ยังไม่มี lecture')}</div>}</div>}
        </div>) })}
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
