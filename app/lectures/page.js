'use client'
import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useT } from '@/components/Lang'
import { FileRow, Crumbs, Viewer } from '@/components/Files'
import { watchFolder, getItem, sortItems } from '@/lib/db'

// Visitors: read-only view of the public side.
function Browse() {
  const t = useT(), sp = useSearchParams()
  const f = sp.get('f') && sp.get('f') !== 'private' ? sp.get('f') : 'top'
  const root = f === 'top' || f === 'public'
  const [trail, setTrail] = useState([]), [kids, setKids] = useState(null), [view, setView] = useState(null), [err, setErr] = useState(false)
  useEffect(() => {
    setKids(null); setErr(false)
    let live = true
    if (root) setTrail([])
    else getItem(f).then(async it => { if (!live || !it || it.zone !== 'public') return; const up = await Promise.all((it.anc || []).map(id => getItem(id).catch(() => null))); if (live) setTrail([...up.filter(Boolean), it]) }).catch(() => setErr(true))
    // the top shows the groups, plus any older public files from before groups
    let a = null, b = root ? null : []
    const put = () => a && b && setKids(sortItems([...a, ...b]))
    const offA = watchFolder(root ? 'top' : f, false, x => { a = x; put() }, () => setErr(true))
    const offB = root ? watchFolder('public', false, x => { b = x; put() }, () => { b = []; put() }) : () => {}
    return () => { live = false; offA(); offB() }
  }, [f])
  return (<>
    <div className="pghead"><h1>Lecture materials</h1></div>
    <div className="hint" style={{ margin: '-4px 2px 10px' }}>{t('Read slides and files right here, no login needed.', 'อ่านเอกสารและสไลด์บนเว็บได้เลย ไม่ต้อง log in')}</div>
    <Crumbs zone="top" trail={trail} base="/lectures" rootLabel={t('All', 'ทั้งหมด')} />
    {err ? <div className="card empty">{t('This folder is not available.', 'โฟลเดอร์นี้เปิดไม่ได้')}</div>
      : kids === null ? <div className="empty"><span className="spin" /></div>
      : <div className="fm">{kids.length ? kids.map(k => <FileRow key={k.id} f={k} href={k.type === 'folder' ? `/lectures?f=${k.id}` : undefined} onOpen={() => setView(k)} />) : <div className="empty">{t('Nothing here yet', 'ยังไม่มีเนื้อหา')}</div>}</div>}
    {view && <Viewer f={view} onClose={() => setView(null)} />}
  </>)
}
export default function Page() { return <Suspense fallback={<div className="pageload"><span className="spin" /></div>}><Browse /></Suspense> }
