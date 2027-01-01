'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import Icon from '@/components/Icon'
import PageHead from '@/components/PageHead'
import { Cat } from '@/components/exam/ui'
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
  const n = x => (items ? x : '–')
  return (<>
    <PageHead title={t('Welcome back', 'สวัสดีครับ อาจารย์')} cat="books" w={176} />
    <div className="cols">
      <div>
        {live && <div className="hostc"><div style={{ flex: 1 }}><small><span className="live" />{t('Live quiz now', 'quiz ที่เปิดอยู่')}</small><b style={{ fontSize: '1.15rem' }}>{live.title}</b></div><Link className="btn solid" href="/live">{t('Open', 'ไปที่ห้อง')}</Link></div>}
        <div className="sec first"><b>{t('Lectures by group', 'Lecture ตามกลุ่ม')}</b><Link href="/files">{t('Manage in File manager', 'จัดการในคลังไฟล์')}</Link></div>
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
      </div>
      <div>
        <div className="card stats"><div><b>{n(o.groups.length)}</b><span>{t('Groups', 'กลุ่ม')}</span></div><div><b>{n(o.lectures.length)}</b><span>Lecture</span></div><div><b>{n(o.lectures.reduce((a, l) => a + o.filesOf(l.id).length, 0))}</b><span>{t('Files', 'ไฟล์')}</span></div></div>
        <div className="card"><h3>{t('Shortcuts', 'ทางลัด')}</h3>
          {[['/files?new=1', 'upload', t('Upload files', 'อัปโหลดไฟล์'), t('Into Google Drive', 'เข้า Google Drive')],
            ['/live', 'cast', t('Start lecture', 'เริ่มสอน'), t('Full screen with quiz', 'นำเสนอเต็มจอ พร้อม quiz')],
            ['/quiz/new', 'plus', t('New quiz', 'สร้าง quiz'), t('Linked or standalone', 'ผูกกับ lecture หรือแยกเดี่ยว')],
            ['/videos?add=1', 'video', t('Add video', 'เพิ่มวิดีโอ'), 'YouTube / Google Drive']].map(([h, i, a, b]) =>
            <Link className="sc" href={h} key={h}><span className="fi"><Icon name={i} /></span><span><b>{a}</b><small>{b}</small></span></Link>)}
        </div>
      </div>
    </div>
  </>)
}

const SPINES = ['#2f6f5e', '#a3412f', '#4b4f9c', '#a07a1f', '#7a3e6e', '#2d6a8f', '#5f6b2e', '#8c4a2f']
const SIT = [['orange', 158], ['grey', 142], ['calico', 166]] // the cat on each shelf
const NEW_DAYS = 14
// Long English words stay whole on the book cover: smaller letters, and very long ones
// (Pancreaticoduodenectomy) may break once, with a hyphen, after the "o" nearest the middle.
const coverName = name => name.replace(/[A-Za-z]{18,}/g, w => {
  const at = [...w.matchAll(/o/g)].map(m => m.index + 1).filter(k => k > 5 && k < w.length - 4).sort((a, b) => Math.abs(a - w.length / 2) - Math.abs(b - w.length / 2))[0]
  return at ? w.slice(0, at) + '\u00ad' + w.slice(at) : w
})
const coverSize = name => { const n = Math.max(0, ...(name.match(/[A-Za-z]+/g) || []).map(w => w.length)); return n > 11 ? { fontSize: `min(.95rem, ${Math.max(10, 167 / n).toFixed(1)}px)` } : undefined }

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
    <div className="lib"><img className="cat" src="/exam/cats/logo.webp" width="420" height="249" alt="" /><h1>Jimmy Archives</h1><p>{t('Surgery slides and handouts', 'คลังเอกสารและสไลด์ศัลยศาสตร์')}</p></div>
    {live && <Link className="livecard" href="/live"><span className="ldot" /><span className="lt"><small>{t('Live quiz is on now', 'Live quiz กำลังเปิดอยู่')}</small><b>{live.title || 'Live quiz'}</b></span><span className="lgo">{t('Join', 'เข้าร่วม')}</span></Link>}
    <label className="libsearch"><Icon name="search" /><input value={q} onChange={e => setQ(e.target.value)} placeholder={t('Search lectures', 'ค้นหา lecture')} aria-label={t('Search lectures', 'ค้นหา lecture')} /></label>
    {items === null ? <div className="empty"><span className="spin" /></div>
      : !shelves.length ? <div className="card empty">{f ? t('No lecture matches', 'ไม่พบ lecture ที่ค้นหา') : t('No public lectures yet', 'ยังไม่มี lecture ที่เปิดให้อ่าน')}</div>
      : shelves.map(({ g, all, ls, c }, i) => (
        <div className="shelf sit" key={g.id}>
          <div className="shh"><b>{g.name}</b><span>{all.length} {t(all.length === 1 ? 'lecture' : 'lectures', 'lecture')}</span><Link href={`/lectures?f=${g.id}`}>{t('See all', 'ดูทั้งหมด')}</Link></div>
          <div className="shrow">{ls.map(l => { const n = o.filesOf(l.id).length; return (
            <Link className="book" key={l.id} href={`/lectures?f=${l.id}`} style={{ background: c }}>
              <b style={coverSize(coverName(l.name))}>{coverName(l.name)}</b><small><Icon name="file" />{n} {t(n === 1 ? 'file' : 'files', 'ไฟล์')}{fresh(l) && <span className="bnew">{t('New', 'ใหม่')}</span>}</small></Link>) })}</div>
          <Cat n={SIT[i % 3][0]} w={SIT[i % 3][1]} />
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
