'use client'
// File manager built around lectures: groups (folders) → lectures (sub-folders, Public or Private each) → files.
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import Icon from '@/components/Icon'
import Sheet from '@/components/Sheet'
import PageHead from '@/components/PageHead'
import WorksheetSection from '@/components/WorksheetSection'
import { Spin } from '@/components/Spin'
import { useT } from '@/components/Lang'
import { FileRow, Viewer, StoreBadge, typeName, VisBadge } from '@/components/Files'
import { useMe } from '@/lib/me'
import { useDrive, updateFile, trashFile, driveFull } from '@/lib/drive'
import { syncFromDrive } from '@/lib/sync'
import { col, onSnapshot, patchItem, deleteItems, descendants, linkKind, PRESENTABLE } from '@/lib/db'
import { organise, createGroup, createLecture, uploadTo, linkTo, setVis, setFileVis, isPub, moveLecture, moveFile, driveFolderOf, isGroup, isLecture } from '@/lib/lectures'
import { toast } from '@/lib/toast'


function Manager() {
  const t = useT(), me = useMe(), drive = useDrive(), sp = useSearchParams(), router = useRouter()
  const [items, setItems] = useState(null), [sheet, setSheet] = useState(null), [vbusy, setVbusy] = useState(''), [fbusy, setFbusy] = useState({})
  useEffect(() => { if (me.admin) return onSnapshot(col('items'), s => setItems(s.docs.map(d => ({ id: d.id, ...d.data() }))), () => setItems([])) }, [me.admin])
  const [open, setOpen] = useState(() => new Set())
  useEffect(() => { try { setOpen(new Set(JSON.parse(localStorage.getItem('ja_files_open') || '[]'))) } catch {} }, [])
  const o = useMemo(() => organise(items || []), [items])
  const gId = sp.get('g'), lId = sp.get('l')
  const lec = lId && items ? items.find(x => x.id === lId && isLecture(x)) : null
  const grp = items ? items.find(x => x.id === (lec ? lec.parent : gId) && isGroup(x)) : null
  useEffect(() => { if (sp.get('new') && items) { setSheet({ kind: 'new', group: gId }); router.replace('/files', { scroll: false }) } }, [sp, items]) // eslint-disable-line
  useEffect(() => { if (items && ((lId && !lec) || (gId && !grp))) router.replace('/files') }, [items, lId, gId, lec, grp, router])

  if (!me.ready) return <div className="pageload"><span className="spin" /></div>
  if (!me.admin) return <div className="card empty">{t('Admin only. Sign in from Settings.', 'สำหรับ admin เท่านั้น เข้าสู่ระบบได้ที่หน้าตั้งค่า')} <Link href="/settings">{t('Settings', 'ตั้งค่า')}</Link></div>
  const close = () => setSheet(null)
  const tog = id => setOpen(x => { const n = new Set(x); n.has(id) ? n.delete(id) : n.add(id); try { localStorage.setItem('ja_files_open', JSON.stringify([...n])) } catch {} return n })
  const crumbs = <div className="crumbs"><Link href="/files">{t('File manager', 'คลังไฟล์')}</Link>
    {grp && <><Icon name="chevron" /><Link href={`/files?g=${grp.id}`} className={lec ? '' : 'cur'}>{grp.name}</Link></>}
    {lec && <><Icon name="chevron" /><span className="cur">{lec.name}</span></>}</div>
  const lecRow = l => { const n = o.filesOf(l.id).length; return (
    <div className="fr" key={l.id}><span className="fi lec"><Icon name="book" /></span>
      <Link className="fn" href={`/files?l=${l.id}`}><b>{l.name}</b><small>{n} {t('files', 'ไฟล์')} <VisBadge z={l.zone} /></small></Link>
      <button className="icb" onClick={() => setSheet({ kind: 'lmore', item: l })} aria-label={t('Options for ', 'ตัวเลือกของ ') + l.name}><Icon name="dots" /></button></div>) }

  async function vis(v) {
    if (lec.zone === v) return
    setVbusy(v)
    try { await setVis(lec, v); toast(v === 'public' ? t('Now public · files keep their own switch', 'เปิดให้ทุกคนเห็นแล้ว · ไฟล์กลับเป็นค่าเดิม') : t('Hidden as Private', 'ซ่อนเป็น Private แล้ว')) } catch (e) { toast(e.message) } finally { setVbusy('') }
  }
  async function fileVis(f) {
    if (fbusy[f.id] || vbusy) return
    const pub = !isPub(f)
    setFbusy(b => ({ ...b, [f.id]: 1 }))
    try { await setFileVis(f, lec, pub); toast(pub ? t('Visitors can see this file', 'เปิดไฟล์นี้ให้ทุกคนเห็นแล้ว') : t('File hidden from visitors', 'ซ่อนไฟล์นี้แล้ว')) } catch (e) { toast(e.message) } finally { setFbusy(b => { const n = { ...b }; delete n[f.id]; return n }) }
  }
  const visSw = f => lec.zone === 'public'
    ? <div className={'vis' + (isPub(f) ? ' on' : '')}><button className={'tg' + (isPub(f) ? ' on' : '')} role="switch" aria-checked={isPub(f)} aria-label={'Public · ' + f.name} onClick={() => fileVis(f)} disabled={!!fbusy[f.id] || !!vbusy}>{fbusy[f.id] ? <Spin /> : null}</button><small>{isPub(f) ? 'Public' : 'Private'}</small></div>
    : <div className="vis"><span className="tg locked" title={t('The lecture is Private', 'Lecture เป็น Private')}><Icon name="lock" /></span><small>Private</small></div>
  let body
  if (!items) body = <div className="empty"><span className="spin" /></div>
  else if (lec) {
    const files = o.filesOf(lec.id), show = files.filter(f => PRESENTABLE.includes(f.type))
    const first = show.find(f => f.type === 'pdf') || show[0]
    body = <>
      {crumbs}
      <PageHead title={<>{lec.name}<button className="icb" onClick={() => setSheet({ kind: 'lmore', item: lec })} aria-label={t('Lecture options', 'ตัวเลือกของ lecture')}><Icon name="dots" /></button></>} sub={`${files.length} ${t('files', 'ไฟล์')}`} cat="orange" w={150} />
      <div className="cols"><div>
      <div className="fm">{files.length ? files.map(f => <FileRow key={f.id} f={f} admin hid={f.zone !== 'public'} side={visSw(f)} onOpen={() => setSheet({ kind: 'view', item: f })} onMore={() => setSheet({ kind: 'fmore', item: f })} />) : <div className="empty">{t('No files yet', 'ยังไม่มีไฟล์')}</div>}</div>
      <div className="toolbar" style={{ margin: '14px 0 18px' }}>
        <button className="btn" onClick={() => setSheet({ kind: 'upload' })}><Icon name="upload" />{t('Upload files', 'อัปโหลดไฟล์')}</button>
        <button className="btn" onClick={() => setSheet({ kind: 'link' })}><Icon name="link" />{t('Add Slides / Canva link', 'เพิ่มลิงก์ Slides / Canva')}</button></div>
      </div><div>
      <div className="card"><h3>{t('Who can see it', 'ใครเห็นได้')}</h3>
        <div className="seg">{[['public', 'globe', 'Public'], ['private', 'lock', 'Private']].map(([v, i, n]) => <button key={v} className={lec.zone === v ? 'on' : ''} onClick={() => vis(v)} disabled={!!vbusy}>{vbusy === v ? <Spin /> : <Icon name={i} />}{n}</button>)}</div>
        <div className="hint" style={{ marginTop: 8 }}>{lec.zone === 'public' ? t('Everyone can see this lecture. Choose which files with the switch on each file.', 'ทุกคนเห็น lecture นี้ เลือกได้ว่าจะเปิดไฟล์ไหนด้วยสวิตช์ท้ายแต่ละไฟล์') : t('Only you (admin) can see this lecture.', 'เห็นเฉพาะ admin ไฟล์ทั้งหมดถูกซ่อน')}</div>
        {files.length > 0 && (lec.zone === 'public'
          ? <div className="okbox" style={{ margin: '10px 0 0' }}><Icon name="globe" /><span>{t(`Visitors see ${files.filter(isPub).length} of ${files.length} files`, `เปิดให้ผู้เยี่ยมชมเห็น ${files.filter(isPub).length} จาก ${files.length} ไฟล์`)}</span></div>
          : <div className="mutbox"><Icon name="lock" /><span>{t('File switches are locked. When the lecture is Public again, each file goes back to its own setting. Worksheets still work in Live.', 'สวิตช์ของแต่ละไฟล์ถูกล็อกไว้ เมื่อเปลี่ยนกลับเป็น Public แต่ละไฟล์จะกลับเป็นค่าเดิม · ใบงานยังเปิดใช้ใน Live ได้เหมือนเดิม')}</span></div>)}
      {first ? <Link className="btn primary block" style={{ marginTop: 14 }} href={`/live?lec=${first.id}`}><Icon name="cast" />{t('Present', 'ไปนำเสนอ')}</Link>
        : <div className="hint" style={{ marginTop: 14 }}>{t('Add a PDF, Google Slides or Canva to present this lecture.', 'เพิ่ม PDF, Google Slides หรือ Canva เพื่อใช้นำเสนอ')}</div>}
      </div>
      <WorksheetSection key={lec.id} lec={lec} grp={grp} driveOk={drive.ready} />
      </div></div>
    </>
  } else if (grp) {
    const ls = o.lecturesOf(grp.id)
    body = <>
      {crumbs}
      <PageHead title={<>{grp.name}<button className="icb" onClick={() => setSheet({ kind: 'gmore', item: grp })} aria-label={t('Group options', 'ตัวเลือกของกลุ่ม')}><Icon name="dots" /></button></>} sub={`${ls.length} lecture`} cat="folder" w={142} />
      <div className="card"><button className="btn primary block" onClick={() => setSheet({ kind: 'new', group: grp.id })}><Icon name="plus" />{t('New lecture in this group', 'สร้าง lecture ในกลุ่มนี้')}</button></div>
      <div className="fm">{ls.length ? ls.map(lecRow) : <div className="empty">{t('No lectures in this group yet', 'ยังไม่มี lecture ในกลุ่มนี้')}</div>}</div>
    </>
  } else body = <>
    <PageHead title={t('File manager', 'คลังไฟล์')} sub={t('Kept in Google Drive', 'เก็บใน Google Drive')} cat="folder" w={142} />
    <div className="card"><div className="toolbar" style={{ margin: 0 }}>
      <button className="btn primary" onClick={() => setSheet({ kind: 'new' })}><Icon name="plus" />{t('New lecture', 'สร้าง lecture')}</button>
      <button className="btn" onClick={() => setSheet({ kind: 'newg' })}><Icon name="folder" />{t('New group', 'สร้างกลุ่มใหม่')}</button>
      <button className="btn" onClick={() => setSheet({ kind: 'sync' })}><Icon name="sync" />{t('Sync from Drive', 'Sync จาก Drive')}</button></div></div>
    {o.groups.length ? o.groups.map(g => { const ls = o.lecturesOf(g.id), op = open.has(g.id); return (
      <div className="gcard" key={g.id}>
        <div className="ghr"><button className="gh" onClick={() => tog(g.id)} aria-expanded={op}><span className="fi folder"><Icon name="folder" /></span>
          <span className="fn"><b>{g.name}</b><small>{ls.length} lecture</small></span><span className="cv"><Icon name="chevron" /></span></button>
          <button className="icb" onClick={() => setSheet({ kind: 'gmore', item: g })} aria-label={t('Options for ', 'ตัวเลือกของ ') + g.name}><Icon name="dots" /></button></div>
        {op && <div className="gbody">{ls.map(lecRow)}<button className="addl" onClick={() => setSheet({ kind: 'new', group: g.id })}><Icon name="plus" />{t('New lecture in this group', 'สร้าง lecture ในกลุ่มนี้')}</button></div>}
      </div>) })
      : <div className="card empty">{t('No groups yet. Tap New lecture to start.', 'ยังไม่มีกลุ่ม กด "สร้าง lecture" เพื่อเริ่ม')}</div>}
    {o.old.length > 0 && <>
      <div className="sec"><b>{t('Older files (not in a lecture yet)', 'ไฟล์เดิม (ยังไม่อยู่ใน lecture)')}</b><span>{o.old.length}</span></div>
      <div className="hint" style={{ margin: '-4px 4px 8px' }}>{t('Move each file into a lecture with ⋯, or delete it.', 'กด ⋯ เพื่อย้ายแต่ละไฟล์เข้า lecture หรือลบทิ้ง')}</div>
      <div className="fm">{o.old.map(f => <FileRow key={f.id} f={f} admin onOpen={f.type === 'folder' ? () => setSheet({ kind: 'fmore', item: f }) : () => setSheet({ kind: 'view', item: f })} onMore={() => setSheet({ kind: 'fmore', item: f })} />)}</div>
    </>}
    <div className="hint" style={{ margin: '10px 4px' }}>{t('Files are kept in Google Drive under Jimmy-archives / group / lecture.', 'ไฟล์เก็บใน Google Drive ที่ Jimmy-archives / กลุ่ม / lecture')}</div>
  </>

  return (<>
    {!drive.ready && <div className="warn">{t('Google Drive is not linked yet. Creating, uploading and moving need it.', 'ยังไม่ได้เชื่อม Google Drive การสร้าง อัปโหลด และย้ายไฟล์ต้องเชื่อมก่อน')} <Link href="/settings">{t('Link in Settings', 'เชื่อมที่หน้าตั้งค่า')}</Link></div>}
    {body}
    {sheet?.kind === 'new' && <NewLecture o={o} group={sheet.group} onClose={close} onDone={id => { close(); router.push(`/files?l=${id}`) }} />}
    {sheet?.kind === 'newg' && <NameSheet title={t('New group', 'สร้างกลุ่มใหม่')} label={t('Group name', 'ชื่อกลุ่ม')} ph={t('e.g. Colorectal', 'เช่น Colorectal')} onClose={close} save={async n => { await createGroup(n); toast(t('Group created', 'สร้างกลุ่มแล้ว')) }} />}
    {sheet?.kind === 'sync' && <SyncSheet onClose={close} />}
    {sheet?.kind === 'upload' && <UploadSheet lec={lec} onClose={close} />}
    {sheet?.kind === 'link' && <LinkSheet lec={lec} onClose={close} />}
    {sheet?.kind === 'view' && <Viewer f={sheet.item} admin onClose={close} />}
    {sheet?.kind === 'gmore' && <Menu it={sheet.item} onClose={close} go={k => setSheet({ kind: k, item: sheet.item })} items={[['rename', 'edit', t('Rename group', 'เปลี่ยนชื่อกลุ่ม')], ['delete', 'trash', t('Delete group', 'ลบกลุ่ม'), 1]]} />}
    {sheet?.kind === 'lmore' && <Menu it={sheet.item} onClose={close} go={k => setSheet({ kind: k, item: sheet.item })} items={[['rename', 'edit', t('Rename lecture', 'เปลี่ยนชื่อ lecture')], ['lmove', 'move', t('Move to another group', 'ย้ายไปกลุ่มอื่น')], ['delete', 'trash', t('Delete lecture', 'ลบ lecture'), 1]]} />}
    {sheet?.kind === 'fmore' && <FileMenu it={sheet.item} onClose={close} go={k => setSheet({ kind: k, item: sheet.item })} />}
    {sheet?.kind === 'rename' && <RenameSheet it={sheet.item} onClose={close} />}
    {sheet?.kind === 'lmove' && <PickSheet title={t('Move to group', 'ย้ายไปกลุ่ม')} icon="folder" options={o.groups.filter(g => g.id !== sheet.item.parent).map(g => [g, g.name])} onClose={close}
      go={async g => { await moveLecture(sheet.item, o.groups.find(x => x.id === sheet.item.parent), g); toast(t('Moved', 'ย้ายแล้ว')) }} />}
    {sheet?.kind === 'fmove' && <PickSheet title={t('Move into lecture', 'ย้ายเข้า lecture')} icon="book" onClose={close}
      options={o.lectures.filter(l => l.id !== sheet.item.parent).map(l => [l, `${o.groups.find(g => g.id === l.parent)?.name || ''} / ${l.name}`]).sort((a, b) => a[1].localeCompare(b[1], 'th'))}
      go={async l => { await moveFile(sheet.item, await driveFolderOf(sheet.item, items), l); toast(t('Moved', 'ย้ายแล้ว') + (l.zone !== sheet.item.zone ? ' · ' + (l.zone === 'public' ? 'Public' : 'Private') : '')) }} />}
    {sheet?.kind === 'delete' && (isGroup(sheet.item) && o.lecturesOf(sheet.item.id).length
      ? <Sheet title={t('Delete ', 'ลบ ') + sheet.item.name} onClose={close}><div className="warn">{t('Move or delete the lectures in this group first.', 'ย้ายหรือลบ lecture ในกลุ่มนี้ก่อน จึงจะลบกลุ่มได้')}</div><button className="btn block" onClick={close}>{t('OK', 'ตกลง')}</button></Sheet>
      : <DeleteSheet it={sheet.item} onClose={close} onDone={() => { if (sheet.item.id === lId || sheet.item.id === gId) router.replace(isLecture(sheet.item) ? `/files?g=${sheet.item.parent}` : '/files') }} />)}
  </>)
}

function NewLecture({ o, group, onClose, onDone }) {
  const t = useT(), input = useRef(null)
  const [name, setName] = useState(''), [g, setG] = useState(group || o.groups[0]?.id || 'new'), [gn, setGn] = useState(''), [vis, setV] = useState('public')
  const [files, setFiles] = useState([]), [url, setUrl] = useState(''), [busy, setBusy] = useState(''), [err, setErr] = useState('')
  async function go() {
    if (!name.trim()) return setErr(t('Enter the lecture name', 'ใส่ชื่อ lecture'))
    if (g === 'new' && !gn.trim()) return setErr(t('Enter the new group name', 'ใส่ชื่อกลุ่มใหม่'))
    if (url.trim() && !/^https?:\/\//.test(url.trim())) return setErr(t('Paste the full link (starts with https://)', 'วางลิงก์ให้ครบ (ขึ้นต้นด้วย https://)'))
    setErr('')
    try {
      setBusy(t('Creating…', 'กำลังสร้าง…'))
      const grp = g === 'new' ? await createGroup(gn.trim()) : o.groups.find(x => x.id === g)
      const lec = await createLecture(name.trim(), grp, vis)
      for (const [i, f] of files.entries()) await uploadTo(lec, f, p => setBusy(t(`Uploading ${i + 1}/${files.length} · ${Math.round(p * 100)}%`, `กำลังอัปโหลด ${i + 1}/${files.length} · ${Math.round(p * 100)}%`)))
      if (url.trim()) { const k = linkKind(url.trim()); await linkTo(lec, { name: typeName(k, t), type: k, url: url.trim() }) }
      toast(t('Lecture created', 'สร้าง lecture แล้ว')); onDone(lec.id)
    } catch (e) { setErr(e.message); setBusy('') }
  }
  return (
    <Sheet title={t('New lecture', 'สร้าง lecture')} onClose={() => !busy && onClose()}>
      <div className="card">
        <div className="field"><label htmlFor="nln">{t('Lecture name', 'ชื่อ lecture')}</label><input id="nln" autoFocus value={name} onChange={e => setName(e.target.value)} placeholder={t('e.g. Acute cholecystitis', 'เช่น Acute cholecystitis')} /></div>
        <div className="field"><label htmlFor="nlg">{t('Group', 'กลุ่ม')}</label>
          <select id="nlg" value={g} onChange={e => setG(e.target.value)}>{o.groups.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}<option value="new">+ {t('New group', 'สร้างกลุ่มใหม่')}</option></select></div>
        {g === 'new' && <div className="field"><label htmlFor="nlgn">{t('New group name', 'ชื่อกลุ่มใหม่')}</label><input id="nlgn" value={gn} onChange={e => setGn(e.target.value)} placeholder={t('e.g. Colorectal', 'เช่น Colorectal')} /></div>}
        <label className="flabel">{t('Who can see it', 'ใครเห็นได้')}</label>
        <div className="seg">{[['public', 'globe', 'Public'], ['private', 'lock', 'Private']].map(([v, i, n]) => <button key={v} className={vis === v ? 'on' : ''} onClick={() => setV(v)}><Icon name={i} />{n}</button>)}</div>
      </div>
      <div className="card"><b>{t('Lecture files', 'ไฟล์ของ lecture')}</b><div className="hint" style={{ marginBottom: 8 }}>{t('Choose several at once, or add more later in the lecture page.', 'เลือกได้หลายไฟล์ เพิ่มทีหลังในหน้า lecture ก็ได้')}</div>
        <input ref={input} type="file" multiple hidden onChange={e => { setFiles(x => [...x, ...e.target.files]); e.target.value = '' }} />
        <button className="dz" onClick={() => input.current?.click()} disabled={!!busy}><Icon name="upload" /><span>{t('Tap to choose files', 'แตะเพื่อเลือกไฟล์')}</span><small className="hint">{t('PDF, PowerPoint, Word · kept in Google Drive', 'PDF, PowerPoint, Word · เก็บใน Google Drive')}</small></button>
        {files.map((f, i) => <div className="pick" key={i}><span>{f.name}</span><button className="icb" style={{ width: 34, height: 34 }} onClick={() => setFiles(x => x.filter((_, k) => k !== i))} disabled={!!busy} aria-label={t('Remove', 'เอาออก')}><Icon name="x" /></button></div>)}
        <div className="field" style={{ marginTop: 10, marginBottom: 0 }}><label htmlFor="nll">{t('Or paste a Google Slides / Canva link', 'หรือวางลิงก์ Google Slides / Canva')}</label><input id="nll" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://" inputMode="url" /></div>
      </div>
      {err && <div className="err">{err}</div>}
      <button className="btn primary block" onClick={go} disabled={!!busy}>{busy ? <><Spin />{busy}</> : <><Icon name="check" />{t('Create lecture', 'สร้าง lecture')}</>}</button>
      <div className="okbox" style={{ marginTop: 10 }}><Icon name="folder" /><span>{t('A folder with the lecture name is made in the chosen group, and the files go into it.', 'จะสร้างโฟลเดอร์ชื่อ lecture ไว้ในกลุ่มที่เลือก แล้วอัปโหลดไฟล์เข้าโฟลเดอร์นั้น')}</span></div>
    </Sheet>
  )
}

function NameSheet({ title, label, ph, onClose, save }) {
  const t = useT()
  const [name, setName] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  async function go() { if (!name.trim()) return setErr(t('Enter a name', 'ใส่ชื่อ')); setBusy(true); setErr(''); try { await save(name.trim()); onClose() } catch (e) { setErr(e.message); setBusy(false) } }
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="field"><label htmlFor="nm">{label}</label><input id="nm" autoFocus value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && go()} placeholder={ph} /></div>
      {err && <div className="err">{err}</div>}
      <button className="btn primary block" onClick={go} disabled={busy}>{busy ? <Spin /> : <Icon name="check" />}{t('Create', 'สร้าง')}</button>
    </Sheet>
  )
}
function UploadSheet({ lec, onClose }) {
  const t = useT(), input = useRef(null)
  const [files, setFiles] = useState([]), [prog, setProg] = useState({}), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  async function go() {
    if (!files.length) return setErr(t('Choose files first', 'เลือกไฟล์ก่อน'))
    setBusy(true); setErr('')
    try { for (const [i, f] of files.entries()) await uploadTo(lec, f, p => setProg(x => ({ ...x, [i]: p }))); toast(t('Uploaded to Google Drive', 'อัปโหลดขึ้น Google Drive แล้ว')); onClose() }
    catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  return (
    <Sheet title={t('Upload files', 'อัปโหลดไฟล์')} onClose={() => !busy && onClose()}>
      <div className="hint" style={{ marginBottom: 10 }}>{t('Into', 'เข้า')}: <b>{lec.name}</b></div>
      <input ref={input} type="file" multiple hidden onChange={e => setFiles([...e.target.files])} />
      <button className="dz" onClick={() => input.current?.click()} disabled={busy}><Icon name="upload" /><span>{files.length ? t(`${files.length} file(s) chosen`, `เลือกแล้ว ${files.length} ไฟล์`) : t('Tap to choose files', 'แตะเพื่อเลือกไฟล์')}</span><small className="hint">PDF, PPTX, {t('images, documents', 'รูป เอกสาร')}</small></button>
      {files.map((f, i) => <div key={i} style={{ marginTop: 10 }}><div className="hint" style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span><span>{Math.round((prog[i] || 0) * 100)}%</span></div><div className="prog"><i style={{ width: `${(prog[i] || 0) * 100}%` }} /></div></div>)}
      {err && <div className="err">{err}</div>}
      <div className="okbox" style={{ marginTop: 12 }}><Icon name="slides" /><span>{t('To present slides with the laser pointer, upload them as PDF.', 'ถ้าจะนำเสนอสไลด์พร้อม laser ให้อัปโหลดเป็น PDF')}</span></div>
      <button className="btn primary block" onClick={go} disabled={busy}>{busy ? <Spin /> : <Icon name="upload" />}{t('Upload', 'อัปโหลด')}</button>
    </Sheet>
  )
}
function LinkSheet({ lec, onClose }) {
  const t = useT()
  const [name, setName] = useState(''), [url, setUrl] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const kind = linkKind(url)
  async function go() {
    if (!/^https?:\/\//.test(url.trim())) return setErr(t('Paste the full link (starts with https://)', 'วางลิงก์ให้ครบ (ขึ้นต้นด้วย https://)'))
    setBusy(true); setErr('')
    try { await linkTo(lec, { name: name.trim() || typeName(kind, t), type: kind, url: url.trim() }); toast(t('Link added', 'เพิ่มลิงก์แล้ว')); onClose() } catch (e) { setErr(e.message); setBusy(false) }
  }
  return (
    <Sheet title={t('Add link', 'เพิ่มลิงก์')} onClose={onClose}>
      <div className="field"><label htmlFor="lu">{t('Link', 'ลิงก์')} (Google Slides, Canva, Google Docs)</label><input id="lu" value={url} onChange={e => setUrl(e.target.value)} placeholder="https://docs.google.com/presentation/..." inputMode="url" /></div>
      {url && <div className="hint" style={{ margin: '-6px 0 10px' }}>{t('Type', 'ประเภท')}: <b>{typeName(kind, t)}</b></div>}
      <div className="field"><label htmlFor="ln">{t('Display name', 'ชื่อที่แสดง')}</label><input id="ln" value={name} onChange={e => setName(e.target.value)} placeholder={t('e.g. Whipple steps', 'เช่น Whipple steps')} /></div>
      {lec.zone === 'public' && <div className="warn">{t('Visitors can only open it if the original is shared as "Anyone with the link".', 'ผู้เยี่ยมชมจะเปิดได้ก็ต่อเมื่อไฟล์ต้นฉบับแชร์แบบ "ทุกคนที่มีลิงก์"')}</div>}
      {err && <div className="err">{err}</div>}
      <button className="btn primary block" onClick={go} disabled={busy}>{busy ? <Spin /> : <Icon name="link" />}{t('Add link', 'เพิ่มลิงก์')}</button>
    </Sheet>
  )
}
function Menu({ it, items, onClose, go }) {
  return <Sheet title={it.name} onClose={onClose}>{items.map(([k, i, l, red]) => <button key={k} className={'opt' + (red ? ' red' : '')} onClick={() => go(k)}><span className="oi"><Icon name={i} /></span><span><b>{l}</b></span></button>)}</Sheet>
}
function FileMenu({ it, onClose, go }) {
  const t = useT(), router = useRouter(), folder = it.type === 'folder'
  return (
    <Sheet title={it.name} onClose={onClose}>
      {!folder && <div className="hint" style={{ margin: '-6px 0 10px', display: 'flex', gap: 6, alignItems: 'center' }}>{typeName(it.type, t)} <StoreBadge f={it} /></div>}
      {folder && <div className="hint" style={{ margin: '-6px 0 10px' }}>{t('Old folder. Move the files inside it one by one from the list, then delete the folder.', 'โฟลเดอร์เดิม ย้ายไฟล์ข้างในออกทีละไฟล์จากรายการ แล้วค่อยลบโฟลเดอร์')}</div>}
      {!folder && <button className="opt" onClick={() => go('view')}><span className="oi"><Icon name="eye" /></span><span><b>{t('Open', 'เปิดดู')}</b></span></button>}
      {PRESENTABLE.includes(it.type) && <button className="opt" onClick={() => router.push(`/live?lec=${it.id}`)}><span className="oi"><Icon name="cast" /></span><span><b>{t('Present full screen', 'นำเสนอเต็มจอ')}</b></span></button>}
      <button className="opt" onClick={() => go('rename')}><span className="oi"><Icon name="edit" /></span><span><b>{t('Rename', 'เปลี่ยนชื่อ')}</b></span></button>
      {!folder && <button className="opt" onClick={() => go('fmove')}><span className="oi"><Icon name="move" /></span><span><b>{t('Move to another lecture', 'ย้ายไป lecture อื่น')}</b><small>{t('Public / Private follows that lecture', 'Public / Private จะเป็นตาม lecture ปลายทาง')}</small></span></button>}
      <button className="opt red" onClick={() => go('delete')}><span className="oi"><Icon name="trash" /></span><span><b>{t('Delete', 'ลบ')}</b></span></button>
    </Sheet>
  )
}
function PickSheet({ title, icon, options, onClose, go }) {
  const t = useT()
  const [to, setTo] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  async function ok() { if (!to) return; setBusy(true); setErr(''); try { await go(to); onClose() } catch (e) { setErr(e.message); setBusy(false) } }
  return (
    <Sheet title={title} onClose={onClose}>
      {options.length ? options.map(([x, label]) => <button key={x.id} className={'opt' + (to?.id === x.id ? ' on' : '')} onClick={() => setTo(x)}><span className="oi"><Icon name={icon} /></span><span><b>{label}</b></span></button>)
        : <div className="empty">{t('Nowhere to move to yet', 'ยังไม่มีที่ให้ย้ายไป')}</div>}
      {err && <div className="err">{err}</div>}
      <button className="btn primary block" onClick={ok} disabled={busy || !to}>{busy ? <Spin /> : <Icon name="move" />}{t('Move here', 'ย้ายไปที่นี่')}</button>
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
function DeleteSheet({ it, onClose, onDone }) {
  const t = useT()
  const [busy, setBusy] = useState(false), [err, setErr] = useState('')
  async function go() {
    setBusy(true); setErr('')
    try {
      if (it.driveId) await trashFile(it.driveId)
      const sub = it.type === 'folder' ? await descendants(it.id) : []
      await deleteItems([it.id, ...sub.map(s => s.id)])
      toast(t("Deleted", "ลบแล้ว")); onClose(); onDone?.()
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

// Sync from Drive: runs as soon as the sheet opens, then shows what changed
function SyncSheet({ onClose }) {
  const t = useT()
  const [step, setStep] = useState(''), [res, setRes] = useState(null), [err, setErr] = useState('')
  const full = driveFull()
  const go = () => { setErr(''); setRes(null); setStep('…'); syncFromDrive(setStep).then(setRes).catch(e => setErr(e.message || 'Error')).finally(() => setStep('')) }
  useEffect(() => { if (full) go() }, []) // eslint-disable-line
  const Tag = ({ c, children }) => <span className={'stag ' + c}>{children}</span>
  return (
    <Sheet title={t('Sync from Drive', 'Sync จาก Drive')} onClose={step ? () => {} : onClose}>
      {!full ? <>
        <div className="warn">{t('Sync needs one more Google permission so the app can see files you put into Drive yourself.', 'Sync ต้องได้สิทธิ์ Google เพิ่มอีก 1 อย่าง แอปถึงจะเห็นไฟล์ที่อาจารย์ใส่ใน Drive เอง')}</div>
        <ol className="syncsteps">
          <li>{t('Google Cloud console > Google Auth Platform > Data access: add the scope .../auth/drive and save', 'Google Cloud console > Google Auth Platform > Data access: เพิ่ม scope .../auth/drive แล้วกด Save')}</li>
          <li>{t('In Settings: Unlink Drive, then Link Drive again and allow', 'ที่หน้าตั้งค่า: กด "ยกเลิก" การเชื่อม Drive แล้วกด "เชื่อม Drive" ใหม่ และกดอนุญาต')}</li>
          <li>{t('Come back and tap Sync from Drive', 'กลับมากด Sync จาก Drive อีกครั้ง')}</li>
        </ol>
        <Link className="btn primary block" href="/settings"><Icon name="gear" />{t('Go to Settings', 'ไปหน้าตั้งค่า')}</Link>
      </> : step ? <div className="empty"><span className="spin" /><div style={{ marginTop: 10 }}>{t('Comparing with Drive…', 'กำลังเทียบกับ Drive…')} {step !== '…' && <b>{step}</b>}</div></div>
      : err ? <><div className="warn">{err}</div><button className="btn primary block" onClick={go}><Icon name="sync" />{t('Try again', 'ลองอีกครั้ง')}</button></>
      : res && <>
        <div className="totals"><div><b>{res.added.length}</b><span>{t('Added', 'เพิ่มใหม่')}</span></div><div><b>{res.renamed.length + res.moved.length}</b><span>{t('Renamed / moved', 'เปลี่ยนชื่อ / ย้าย')}</span></div><div><b>{res.removed.length}</b><span>{t('Removed', 'เอาออก')}</span></div></div>
        {!res.added.length && !res.renamed.length && !res.moved.length && !res.removed.length && <div className="hint" style={{ margin: '8px 0' }}>{t('Already the same as Drive.', 'ตรงกับ Drive อยู่แล้ว ไม่มีอะไรเปลี่ยน')}</div>}
        <ul className="synclist">
          {res.added.map((x, i) => <li key={'a' + i}><Tag c="add">{t('New', 'ใหม่')}</Tag><span>{x.role === 'lecture' ? 'Lecture ' : x.role === 'group' ? t('Group ', 'กลุ่ม ') : ''}{x.name}<small>{x.auto ? t('Made for files sitting in the group folder', 'สร้างให้อัตโนมัติ เก็บไฟล์ที่วางในโฟลเดอร์กลุ่มตรงๆ') : x.where}{x.role === 'lecture' ? ' · ' + t('Private until you open it', 'ตั้งเป็น Private ไว้ก่อน') : ''}</small></span></li>)}
          {res.renamed.map((x, i) => <li key={'r' + i}><Tag c="ren">{t('Renamed', 'ชื่อใหม่')}</Tag><span>{x.name}<small>{t('was ', 'เดิม: ')}{x.was}</small></span></li>)}
          {res.moved.map((x, i) => <li key={'m' + i}><Tag c="ren">{t('Moved', 'ย้าย')}</Tag><span>{x.name}<small>{t('now in ', 'ตอนนี้อยู่ใน ')}{x.where}</small></span></li>)}
          {res.removed.map((x, i) => <li key={'d' + i}><Tag c="del">{t('Removed', 'เอาออก')}</Tag><span>{x.name}<small>{t('Deleted in Drive', 'ถูกลบใน Drive แล้ว')}</small></span></li>)}
          {res.skipped.map((x, i) => <li key={'s' + i}><Tag c="mut">{t('Skipped', 'ข้าม')}</Tag><span>{x.name}<small>{t('Folders inside a lecture are not used', 'โฟลเดอร์ย่อยใน lecture ไม่ได้ใช้')} · {x.where}</small></span></li>)}
        </ul>
        <button className="btn primary block" style={{ marginTop: 12 }} onClick={onClose}>{t('OK', 'ตกลง')}</button>
      </>}
    </Sheet>
  )
}
