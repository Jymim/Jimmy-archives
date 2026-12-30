'use client'
import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useT } from '@/components/Lang'
import { FileRow, Crumbs, Viewer } from '@/components/Files'
import { watchFolder, getItem, sortItems, allItems } from '@/lib/db'
import { downloadUrl, folderUrl } from '@/lib/drive'
import Icon from '@/components/Icon'
import PageHead from '@/components/PageHead'
import { organise } from '@/lib/lectures'
import Link from 'next/link'

// Visitors, top level: every group with its public lectures (and any older public files from before groups).
function Top() {
  const t = useT(), [items, setItems] = useState(null), [view, setView] = useState(null), [err, setErr] = useState(false)
  useEffect(() => { allItems(false).then(setItems).catch(() => setErr(true)) }, [])
  const o = organise(items || []), gs = o.groups.map(g => [g, o.lecturesOf(g.id)]).filter(x => x[1].length), old = o.old.filter(x => x.parent === 'public')
  return (<>
    <PageHead title="Lecture materials" sub={t('Read slides and files right here, no login needed.', 'อ่านเอกสารและสไลด์บนเว็บได้เลย ไม่ต้อง log in')} cat="books" w={176} />
    {err ? <div className="card empty">{t('Could not load. Check the internet and try again.', 'โหลดไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่')}</div>
      : items === null ? <div className="empty"><span className="spin" /></div>
      : !gs.length && !old.length ? <div className="card empty">{t('Nothing here yet', 'ยังไม่มีเนื้อหา')}</div>
      : gs.map(([g, ls]) => <div className="fm" key={g.id}>
        <div className="fr"><span className="fi folder"><Icon name="folder" /></span><Link className="fn" href={`/lectures?f=${g.id}`}><b>{g.name}</b><small>{ls.length} lecture</small></Link></div>
        {ls.map(l => <div className="fr" key={l.id}><span className="fi lec"><Icon name="book" /></span><Link className="fn" href={`/lectures?f=${l.id}`}><b>{l.name}</b><small>{o.filesOf(l.id).length} {t('files', 'ไฟล์')}</small></Link><Icon name="chevron" /></div>)}</div>)}
    {old.length > 0 && <div className="fm">{sortItems(old).map(k => <FileRow key={k.id} f={k} href={k.type === 'folder' ? `/lectures?f=${k.id}` : undefined} onOpen={() => setView(k)} dl={k.type !== 'folder' && k.driveId ? downloadUrl(k.driveId) : undefined} />)}</div>}
    {view && <Viewer f={view} onClose={() => setView(null)} />}
  </>)
}
// One group, lecture or folder: read-only view of the public side.
function Browse({ f }) {
  const t = useT()
  const [trail, setTrail] = useState([]), [kids, setKids] = useState(null), [view, setView] = useState(null), [err, setErr] = useState(false)
  const here = trail.length ? trail[trail.length - 1] : null
  useEffect(() => {
    setKids(null); setErr(false)
    let live = true
    getItem(f).then(async it => { if (!live || !it || it.zone !== 'public') return; const up = await Promise.all((it.anc || []).map(id => getItem(id).catch(() => null))); if (live) setTrail([...up.filter(Boolean), it]) }).catch(() => setErr(true))
    const off = watchFolder(f, false, x => setKids(sortItems([...x])), () => setErr(true))
    return () => { live = false; off() }
  }, [f])
  return (<>
    <Crumbs zone="top" trail={trail} base="/lectures" rootLabel={t('All', 'ทั้งหมด')} />
    <PageHead title={here?.name || 'Lecture materials'} sub={kids ? `${kids.length} ${kids.some(k => k.type === 'folder') ? t('items', 'รายการ') : t('files', 'ไฟล์')}` : ''} cat="orange" w={150} />
    {err ? <div className="card empty">{t('This folder is not available.', 'โฟลเดอร์นี้เปิดไม่ได้')}</div>
      : kids === null ? <div className="empty"><span className="spin" /></div>
      : <div className="fm">{kids.length ? kids.map(k => <FileRow key={k.id} f={k} href={k.type === 'folder' ? `/lectures?f=${k.id}` : undefined} onOpen={() => setView(k)} dl={k.type !== 'folder' && k.driveId ? downloadUrl(k.driveId) : undefined} />) : <div className="empty">{t('Nothing here yet', 'ยังไม่มีเนื้อหา')}</div>}</div>}
    {here?.role === 'lecture' && here.driveId && kids?.some(k => k.driveId) && <a className="btn block primary" style={{ marginTop: 12 }} href={folderUrl(here.driveId)} target="_blank" rel="noreferrer"><Icon name="download" />{t('Download all (opens the folder in Google Drive)', 'โหลดทั้งหมด (เปิดโฟลเดอร์ใน Google Drive)')}</a>}
    {view && <Viewer f={view} onClose={() => setView(null)} />}
  </>)
}
function View() { const f = useSearchParams().get('f'); return !f || ['top', 'public', 'private'].includes(f) ? <Top /> : <Browse key={f} f={f} /> }
export default function Page() { return <Suspense fallback={<div className="pageload"><span className="spin" /></div>}><View /></Suspense> }
