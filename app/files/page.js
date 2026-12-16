'use client'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import Icon from '@/components/Icon'
import Sheet from '@/components/Sheet'
import { Spin } from '@/components/Spin'
import { useT } from '@/components/Lang'
import { FileRow, Crumbs, Viewer, StoreBadge, typeName } from '@/components/Files'
import { useMe } from '@/lib/me'
import { useDrive, makeFolder, uploadFile, updateFile, trashFile, ensureRoots } from '@/lib/drive'
import { watchFolder, getItem, addItem, patchItem, deleteItems, descendants, moveItems, allItems, fileType, linkKind, PRESENTABLE } from '@/lib/db'
import { toast } from '@/lib/toast'

const isZone = f => f === 'public' || f === 'private'

function Manager() {
  const t = useT(), me = useMe(), drive = useDrive(), sp = useSearchParams(), router = useRouter()
  const f = sp.get('f') || 'public'
  const [folder, setFolder] = useState(null), [trail, setTrail] = useState([]), [kids, setKids] = useState(null)
  const [sheet, setSheet] = useState(null) // {kind, item}
  const zone = isZone(f) ? f : folder?.zone || 'public'
  useEffect(() => {
    if (!me.admin) return
    setKids(null)
    let live = true
    if (isZone(f)) { setFolder(null); setTrail([]) }
    else getItem(f).then(async it => {
      if (!live) return
      if (!it) return router.replace('/files?f=public')
      setFolder(it)
      const up = await Promise.all((it.anc || []).map(getItem))
      if (live) setTrail([...up.filter(Boolean), it])
    })
    const off = watchFolder(f, true, setKids)
    return () => { live = false; off() }
  }, [f, me.admin, router])

  // Drive folder that new files go into
  async function driveFolder() {
    if (!isZone(f)) return folder?.driveId
    const r = await ensureRoots(); return r[f]
  }
  const target = () => (isZone(f) ? { id: f, zone: f, anc: [] } : folder)

  if (!me.ready) return <div className="pageload"><span className="spin" /></div>
  if (!me.admin) return <div className="card empty">{t('Admin only. Sign in from Settings.', 'สำหรับ admin เท่านั้น เข้าสู่ระบบได้ที่หน้าตั้งค่า')} <Link href="/settings">{t('Settings', 'ตั้งค่า')}</Link></div>
  const close = () => setSheet(null)
  return (<>
    <div className="pghead"><h1>{t('File manager', 'คลังไฟล์')}</h1></div>
    <div className="seg" style={{ marginBottom: 10 }}>
      {[['public', 'globe', 'Public'], ['private', 'lock', 'Private']].map(([z, i, n]) => <button key={z} className={zone === z ? 'on' : ''} onClick={() => router.push(`/files?f=${z}`)}><Icon name={i} />{n}</button>)}
    </div>
    <div className="okbox"><Icon name={zone === 'public' ? 'globe' : 'lock'} /><span>{zone === 'public'
      ? t('Everything in public can be read by visitors without signing in.', 'ทุกอย่างในโฟลเดอร์ public ผู้เยี่ยมชมเปิดอ่านได้ ไม่ต้อง log in')
      : t('Private is for the admin only. Move a file to public when you want to publish it.', 'โฟลเดอร์ private เห็นเฉพาะ admin ย้ายไฟล์ไป public เมื่อต้องการเผยแพร่')}</span></div>
    {!drive.ready && <div className="warn">{t('Google Drive is not linked yet. Uploading, renaming and moving files need it.', 'ยังไม่ได้เชื่อม Google Drive การอัปโหลด เปลี่ยนชื่อ และย้ายไฟล์ต้องเชื่อมก่อน')} <Link href="/settings">{t('Link in Settings', 'เชื่อมที่หน้าตั้งค่า')}</Link></div>}
    <Crumbs zone={zone} trail={trail} base="/files" />
    <div className="toolbar">
      <button className="btn primary" onClick={() => setSheet({ kind: 'upload' })}><Icon name="upload" />{t('Upload', 'อัปโหลด')}</button>
      <button className="btn" onClick={() => setSheet({ kind: 'link' })}><Icon name="link" />{t('Add link', 'เพิ่มลิงก์')}</button>
      <button className="btn" onClick={() => setSheet({ kind: 'folder' })}><Icon name="folder" />{t('New folder', 'โฟลเดอร์ใหม่')}</button>
    </div>
    {kids === null ? <div className="empty"><span className="spin" /></div>
      : <div className="fm">{kids.length ? kids.map(k => <FileRow key={k.id} f={k} admin href={k.type === 'folder' ? `/files?f=${k.id}` : undefined} onOpen={() => setSheet({ kind: 'view', item: k })} onMore={() => setSheet({ kind: 'more', item: k })} />)
        : <div className="empty">{t('This folder is empty', 'โฟลเดอร์นี้ยังว่าง')}</div>}</div>}
    <div className="hint" style={{ margin: '8px 4px' }}>{t(`Files are kept in Google Drive under Jimmy-archives/${zone}, in the same folders as here.`, `ไฟล์เก็บใน Google Drive ที่ Jimmy-archives/${zone} ตามโครงสร้างโฟลเดอร์เดียวกับในหน้านี้`)}</div>

    {sheet?.kind === 'upload' && <UploadSheet where={[zone, ...trail.map(x => x.name)].join(' / ')} onClose={close} driveFolder={driveFolder} target={target()} />}
    {sheet?.kind === 'link' && <LinkSheet onClose={close} target={target()} />}
    {sheet?.kind === 'folder' && <FolderSheet onClose={close} target={target()} driveFolder={driveFolder} />}
    {sheet?.kind === 'view' && <Viewer f={sheet.item} admin onClose={close} />}
    {sheet?.kind === 'more' && <MoreSheet it={sheet.item} onClose={close} go={k => setSheet({ kind: k, item: sheet.item })} />}
    {sheet?.kind === 'rename' && <RenameSheet it={sheet.item} onClose={close} />}
    {sheet?.kind === 'move' && <MoveSheet it={sheet.item} onClose={close} />}
    {sheet?.kind === 'delete' && <DeleteSheet it={sheet.item} onClose={close} />}
  </>)
}

function UploadSheet({ where, onClose, driveFolder, target }) {
  const t = useT(), input = useRef(null)
  const [files, setFiles] = useState([]), [prog, setProg] = useState({}), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  async function go() {
    if (!files.length) return setErr(t('Choose files first', 'เลือกไฟล์ก่อน'))
    setBusy(true); setErr('')
    try {
      const fid = await driveFolder()
      if (!fid) throw new Error(t('This folder has no Google Drive folder', 'โฟลเดอร์นี้ไม่มีโฟลเดอร์ใน Google Drive'))
      for (const [i, file] of files.entries()) {
        const r = await uploadFile(file, fid, p => setProg(x => ({ ...x, [i]: p })))
        await addItem({ name: file.name, type: fileType(file.name, file.type), mime: file.type || '', size: file.size, driveId: r.id, parent: target.id, zone: target.zone, anc: target.id === target.zone ? [] : [...(target.anc || []), target.id] })
      }
      toast(t('Uploaded to Google Drive', 'อัปโหลดขึ้น Google Drive แล้ว')); onClose()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <Sheet title={t('Upload files', 'อัปโหลดไฟล์')} onClose={() => !busy && onClose()}>
      <div className="hint" style={{ marginBottom: 10 }}>{t('To', 'ไปที่')}: <b>Jimmy-archives / {where}</b></div>
      <input ref={input} type="file" multiple hidden onChange={e => setFiles([...e.target.files])} />
      <button className="dz" onClick={() => input.current?.click()} disabled={busy}><Icon name="upload" /><span>{files.length ? t(`${files.length} file(s) chosen`, `เลือกแล้ว ${files.length} ไฟล์`) : t('Tap to choose files', 'แตะเพื่อเลือกไฟล์')}</span><small className="hint">PDF, PPTX, {t('images, documents', 'รูป เอกสาร')}</small></button>
      {files.map((f, i) => <div key={i} style={{ marginTop: 10 }}><div className="hint" style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span><span>{Math.round((prog[i] || 0) * 100)}%</span></div><div className="prog"><i style={{ width: `${(prog[i] || 0) * 100}%` }} /></div></div>)}
      {err && <div className="err">{err}</div>}
      <div className="okbox" style={{ marginTop: 12 }}><Icon name="slides" /><span>{t('To present slides with the laser pointer, upload them as PDF.', 'ถ้าจะนำเสนอสไลด์พร้อม laser ให้อัปโหลดเป็น PDF')}</span></div>
      <button className="btn primary block" onClick={go} disabled={busy}>{busy ? <Spin /> : <Icon name="upload" />}{t('Upload', 'อัปโหลด')}</button>
    </Sheet>
  )
}
function LinkSheet({ onClose, target }) {
  const t = useT()
  const [name, setName] = useState(''), [url, setUrl] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const kind = linkKind(url)
  async function go() {
    if (!/^https?:\/\//.test(url.trim())) return setErr(t('Paste the full link (starts with https://)', 'วางลิงก์ให้ครบ (ขึ้นต้นด้วย https://)'))
    setBusy(true); setErr('')
    try {
      await addItem({ name: name.trim() || typeName(kind, t), type: kind, url: url.trim(), parent: target.id, zone: target.zone, anc: target.id === target.zone ? [] : [...(target.anc || []), target.id] })
      toast(t('Link added', 'เพิ่มลิงก์แล้ว')); onClose()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <Sheet title={t('Add link', 'เพิ่มลิงก์')} onClose={onClose}>
      <div className="field"><label htmlFor="lu">{t('Link', 'ลิงก์')} (Google Slides, Canva, Google Docs)</label><input id="lu" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://docs.google.com/presentation/..." inputMode="url" /></div>
      {url && <div className="hint" style={{ margin: '-6px 0 10px' }}>{t('Type', 'ประเภท')}: <b>{typeName(kind, t)}</b></div>}
      <div className="field"><label htmlFor="ln">{t('Display name', 'ชื่อที่แสดง')}</label><input id="ln" value={name} onChange={e => setName(e.target.value)} placeholder={t('e.g. Whipple steps', 'เช่น Whipple steps')} /></div>
      {target.zone === 'public' && <div className="warn">{t('Visitors can only open it if the original is shared as "Anyone with the link".', 'ผู้เยี่ยมชมจะเปิดได้ก็ต่อเมื่อไฟล์ต้นฉบับแชร์แบบ "ทุกคนที่มีลิงก์"')}</div>}
      {err && <div className="err">{err}</div>}
      <button className="btn primary block" onClick={go} disabled={busy}>{busy ? <Spin /> : <Icon name="link" />}{t('Add link', 'เพิ่มลิงก์')}</button>
    </Sheet>
  )
}
function FolderSheet({ onClose, target, driveFolder }) {
  const t = useT()
  const [name, setName] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  async function go() {
    if (!name.trim()) return setErr(t('Enter a folder name', 'ใส่ชื่อโฟลเดอร์'))
    setBusy(true); setErr('')
    try {
      const parent = await driveFolder()
      const id = await makeFolder(name.trim(), parent)
      await addItem({ name: name.trim(), type: 'folder', driveId: id, parent: target.id, zone: target.zone, anc: target.id === target.zone ? [] : [...(target.anc || []), target.id] })
      onClose()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <Sheet title={t('New folder', 'โฟลเดอร์ใหม่')} onClose={onClose}>
      <div className="field"><label htmlFor="fnm">{t('Folder name', 'ชื่อโฟลเดอร์')}</label><input id="fnm" autoFocus value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && go()} placeholder={t('e.g. Colorectal', 'เช่น Colorectal')} /></div>
      {err && <div className="err">{err}</div>}
      <button className="btn primary block" onClick={go} disabled={busy}>{busy ? <Spin /> : <Icon name="folder" />}{t('Create', 'สร้าง')}</button>
    </Sheet>
  )
}
function MoreSheet({ it, onClose, go }) {
  const t = useT(), router = useRouter()
  return (
    <Sheet title={it.name} onClose={onClose}>
      <div className="hint" style={{ margin: '-6px 0 10px', display: 'flex', gap: 6, alignItems: 'center' }}>{typeName(it.type, t)} <StoreBadge f={it} /></div>
      {it.type !== 'folder' && <button className="opt" onClick={() => go('view')}><span className="oi"><Icon name="eye" /></span><span><b>{t('Open', 'เปิดดู')}</b></span></button>}
      {PRESENTABLE.includes(it.type) && <button className="opt" onClick={() => router.push(`/live?lec=${it.id}`)}><span className="oi"><Icon name="cast" /></span><span><b>{t('Present full screen', 'นำเสนอเต็มจอ')}</b></span></button>}
      <button className="opt" onClick={() => go('rename')}><span className="oi"><Icon name="edit" /></span><span><b>{t('Rename', 'เปลี่ยนชื่อ')}</b></span></button>
      <button className="opt" onClick={() => go('move')}><span className="oi"><Icon name="move" /></span><span><b>{t('Move', 'ย้ายไปโฟลเดอร์อื่น')}</b><small>{t('Between public and private too', 'ย้ายระหว่าง public / private ได้')}</small></span></button>
      <button className="opt red" onClick={() => go('delete')}><span className="oi"><Icon name="trash" /></span><span><b>{t('Delete', 'ลบ')}</b></span></button>
    </Sheet>
  )
}
function RenameSheet({ it, onClose }) {
  const t = useT()
  const [name, setName] = useState(it.name), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  async function go() {
    const n = name.trim(); if (!n) return setErr(t('Enter a name', 'ใส่ชื่อ'))
    setBusy(true); setErr('')
    try { if (it.driveId) await updateFile(it.driveId, { name: n }); await patchItem(it.id, { name: n }); toast(t('Renamed', 'เปลี่ยนชื่อแล้ว')); onClose() } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <Sheet title={t('Rename', 'เปลี่ยนชื่อ')} onClose={onClose}>
      <div className="field"><label htmlFor="rn">{t('New name', 'ชื่อใหม่')}</label><input id="rn" autoFocus value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && go()} /></div>
      {err && <div className="err">{err}</div>}
      <button className="btn primary block" onClick={go} disabled={busy}>{busy ? <Spin /> : <Icon name="check" />}{t('Save', 'บันทึก')}</button>
    </Sheet>
  )
}
function MoveSheet({ it, onClose }) {
  const t = useT()
  const [all, setAll] = useState(null), [to, setTo] = useState(it.parent), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  useEffect(() => { allItems(true).then(a => setAll(a.filter(x => x.type === 'folder'))) }, [])
  // folder tree: public, private and their folders (not the item itself or anything inside it)
  const tree = useMemo(() => {
    if (!all) return []
    const out = []
    const walk = (parent, depth) => all.filter(x => x.parent === parent && x.id !== it.id && !(x.anc || []).includes(it.id)).sort((a, b) => a.name.localeCompare(b.name, 'th')).forEach(x => { out.push([x, depth]); walk(x.id, depth + 1) })
    for (const z of ['public', 'private']) { out.push([{ id: z, name: z, zone: z, anc: [], root: true }, 0]); walk(z, 1) }
    return out
  }, [all, it.id])
  async function go() {
    if (to === it.parent) return onClose()
    setBusy(true); setErr('')
    try {
      const dest = tree.find(([x]) => x.id === to)[0]
      if (it.driveId) {
        const { ensureRoots } = await import('@/lib/drive')
        const roots = await ensureRoots()
        const from = it.parent === 'public' || it.parent === 'private' ? roots[it.parent] : (await getItem(it.parent))?.driveId
        const into = dest.root ? roots[dest.id] : dest.driveId
        await updateFile(it.driveId, { addParent: into, removeParent: from })
      }
      await moveItems(it, dest)
      toast(t('Moved', 'ย้ายแล้ว') + (dest.zone !== it.zone ? (dest.zone === 'public' ? t(' · now Public', ' · ตอนนี้เป็น Public') : t(' · now Private', ' · ตอนนี้เป็น Private')) : ''))
      onClose()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <Sheet title={t('Move ', 'ย้าย ') + it.name} onClose={onClose}>
      {!all ? <div className="empty"><span className="spin" /></div> : tree.map(([x, d]) => (
        <button key={x.id} className={'opt' + (to === x.id ? ' on' : '')} style={{ marginLeft: d * 18, width: `calc(100% - ${d * 18}px)` }} onClick={() => setTo(x.id)}>
          <span className="oi"><Icon name={x.root ? (x.id === 'public' ? 'globe' : 'lock') : 'folder'} /></span><span><b>{x.name}</b></span></button>))}
      {err && <div className="err">{err}</div>}
      <button className="btn primary block" onClick={go} disabled={busy || !all}>{busy ? <Spin /> : <Icon name="move" />}{t('Move here', 'ย้ายมาที่นี่')}</button>
    </Sheet>
  )
}
function DeleteSheet({ it, onClose }) {
  const t = useT()
  const [busy, setBusy] = useState(false), [err, setErr] = useState('')
  async function go() {
    setBusy(true); setErr('')
    try {
      if (it.driveId) await trashFile(it.driveId)
      const sub = it.type === 'folder' ? await descendants(it.id) : []
      await deleteItems([it.id, ...sub.map(s => s.id)])
      toast(t('Deleted', 'ลบแล้ว')); onClose()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <Sheet title={t('Delete ', 'ลบ ') + it.name + '?'} onClose={onClose}>
      <div className="warn">{it.type === 'folder' ? t('Everything inside this folder is deleted too. Drive files go to the Drive trash (restorable for 30 days).', 'ทุกอย่างในโฟลเดอร์นี้จะถูกลบด้วย ไฟล์ใน Drive จะไปอยู่ในถังขยะของ Drive กู้คืนได้ภายใน 30 วัน')
        : it.driveId ? t('The file goes to the Google Drive trash and can be restored for 30 days.', 'ไฟล์จะไปอยู่ในถังขยะของ Google Drive กู้คืนได้ภายใน 30 วัน') : t('Only the link is removed from the app.', 'ลบเฉพาะลิงก์ออกจากแอป ต้นฉบับยังอยู่')}</div>
      {err && <div className="err">{err}</div>}
      <div style={{ display: 'flex', gap: 8 }}><button className="btn" style={{ flex: 1 }} onClick={onClose} disabled={busy}>{t('Cancel', 'ยกเลิก')}</button><button className="btn dangerf" style={{ flex: 1 }} onClick={go} disabled={busy}>{busy ? <Spin /> : <Icon name="trash" />}{t('Delete', 'ลบ')}</button></div>
    </Sheet>
  )
}
export default function Page() { return <Suspense fallback={<div className="pageload"><span className="spin" /></div>}><Manager /></Suspense> }
