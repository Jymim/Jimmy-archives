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
import { useLive } from '@/lib/game'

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

const SPINES = ['#2f6f5e', '#a3412f', '#4b4f9c', '#a07a1f', '#7a3e6e', '#2d6a8f', '#5f6b2e', '#8c4a2f']
const NEW_DAYS = 14

// Visitors: a library. One shelf per group, each public lecture is a book cover.
function VisitorHome() {
  const t = useT(), live = useLive()
  const [items, setItems] = useState(null), [q, setQ] = useState('')
  useEffect(() => { allItems(false).then(setItems).catch(() => setItems([])) }, [])
  const o = organise(items || [])
  const f = q.trim().toLowerCase()
  const shelves = o.groups.map((g, i) => {
    const all = o.lecturesOf(g.id).filter(l => l.zone === 'public')
    const ls = all.filter(l => !f || l.name.toLowerCase().includes(f) || g.name.toLowerCase().includes(f))
    return { g, all, ls, c: SPINES[i % SPINES.length] }
  }).filter(s => s.ls.length)
  const fresh = l => l.at && Date.now() - l.at < NEW_DAYS * 864e5
  return (<>
    <div className="libtop"><img src="/logo-full.png" alt="" /><div><h1>Jimmy Archives</h1><small>{t('Surgery slides and handouts', 'คลังเอกสารและสไลด์ศัลยศาสตร์')}</small></div></div>
    {live && <Link className="livecard" href="/live"><span className="ldot" /><span className="lt"><small>{t('Live quiz is on now', 'Live quiz กำลังเปิดอยู่')}</small><b>{live.title || 'Live quiz'}</b></span><span className="lgo">{t('Join', 'เข้าร่วม')}</span></Link>}
    <label className="libsearch"><Icon name="search" /><input value={q} onChange={e => setQ(e.target.value)} placeholder={t('Search lectures', 'ค้นหา lecture')} aria-label={t('Search lectures', 'ค้นหา lecture')} /></label>
    {items === null ? <div className="empty"><span className="spin" /></div>
      : !shelves.length ? <div className="card empty">{f ? t('No lecture matches', 'ไม่พบ lecture ที่ค้นหา') : t('No public lectures yet', 'ยังไม่มี lecture ที่เปิดให้อ่าน')}</div>
      : shelves.map(({ g, all, ls, c }) => (
        <div className="shelf" key={g.id}>
          <div className="shh"><b>{g.name}</b><span>{all.length} lecture</span><Link href={`/lectures?f=${g.id}`}>{t('See all', 'ดูทั้งหมด')}</Link></div>
          <div className="shrow">{ls.map(l => { const n = o.filesOf(l.id).length; return (
            <Link className="book" key={l.id} href={`/lectures?f=${l.id}`} style={{ background: c }}>
              {fresh(l) && <span className="bnew">{t('New', 'ใหม่')}</span>}
              <b>{l.name}</b><small><Icon name="file" />{n} {t('files', 'ไฟล์')}</small></Link>) })}</div>
        </div>))}
    <div className="hint" style={{ textAlign: 'center', marginTop: 6 }}>{t('Tap a book to read and download its files', 'แตะที่ปกเล่มเพื่อเปิดอ่านและดาวน์โหลดไฟล์')}</div>
  </>)
}

export default function Home() {
  const me = useMe(), t = useT()
  if (!firebaseReady()) return <div className="card warn">{t('Firebase is not set up yet. Add the NEXT_PUBLIC_FIREBASE_* values in Vercel (see README).', 'ยังไม่ได้ตั้งค่า Firebase ใส่ค่า NEXT_PUBLIC_FIREBASE_* ใน Vercel ก่อน (ดู README)')}</div>
  if (!me.ready && me.hint) return <div className="pageload"><span className="spin" /></div>
  return me.admin ? <AdminHome /> : <VisitorHome />
}
