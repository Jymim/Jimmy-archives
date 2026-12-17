'use client'
// File manager, lecture page: the lecture's worksheets (admin only). Students never see them in the app;
// they open a worksheet only through the QR while it is open in Live.
import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import Sheet from './Sheet'
import { Spin } from './Spin'
import { useT } from './Lang'
import { fmtSize } from '@/lib/db'
import { listChildren, folderUrl, viewUrl } from '@/lib/drive'
import { watchWsFiles, wsDirIfAny, addWsFile, renameWsFile, deleteWsFile, baseOf } from '@/lib/worksheet'
import { toast } from '@/lib/toast'

export default function WorksheetSection({ lec, grp, driveOk }) {
  const t = useT()
  const [list, setList] = useState(null), [dir, setDir] = useState(undefined), [sent, setSent] = useState({}), [sheet, setSheet] = useState(null)
  useEffect(() => watchWsFiles(lec.id, setList, () => setList([])), [lec.id])
  // existing folders (and the one-time move of copies sent before this layout)
  useEffect(() => {
    if (!driveOk) return
    let live = true
    wsDirIfAny(lec, grp).then(d => {
      if (!live) return
      setDir(d)
      if (d?.moved) toast(t(`Moved ${d.moved} earlier worksheet copies into this lecture's worksheet folder`, `ย้ายงานที่น้องส่งก่อนหน้านี้ ${d.moved} ไฟล์ เข้ามาไว้ในโฟลเดอร์ใบงานของ lecture นี้แล้ว`), 5000)
    }).catch(e => { if (live) { setDir(null); toast(e.message) } })
    return () => { live = false }
  }, [lec.id, driveOk]) // eslint-disable-line
  // how many copies were sent for each worksheet (by file name: "<worksheet>-(<name>)-<time>.pdf")
  useEffect(() => {
    if (!dir?.sub || !list) return
    let live = true
    listChildren(dir.sub).then(fs => {
      if (!live) return
      const n = {}
      for (const w of list) { const b = baseOf(w.name) + '-('; n[w.id] = fs.filter(f => f.name.startsWith(b)).length }
      setSent(n)
    }).catch(() => {})
    return () => { live = false }
  }, [dir?.sub, list])
  const close = () => setSheet(null)
  const name = [grp?.name, lec.name].filter(Boolean).join(' - ')

  return (<>
    <div className="sec"><b>{t('Worksheets', 'ใบงาน')}</b><span>{t('Admin only · students open them by QR while open', 'เห็นเฉพาะ admin · น้องเข้าได้ทาง QR ตอนเปิดรับเท่านั้น')}</span></div>
    <div className="card wssec">
      <div className="wssec-h">
        <div style={{ flex: '1 1 220px', minWidth: 0 }}><b>{t('Worksheets of this lecture', 'ใบงานของ lecture นี้')}</b><div className="hint">{t('Choose from these when opening a worksheet in Live', 'ใช้เลือกตอนเปิดรับใบงานในหน้า Live')}</div></div>
        <button className="btn primary" onClick={() => setSheet({ kind: 'add' })} disabled={!driveOk}><Icon name="plus" />{t('Add worksheet', 'เพิ่มใบงาน')}</button>
      </div>
      <div className="wspath"><Icon name="lock" /><span>{t('Kept in Drive', 'เก็บใน Drive')}: Jimmy-archives / private / worksheets / {name}<br />{t('Copies students send are in its _interactive folder', 'งานที่น้องส่งอยู่ในโฟลเดอร์ _interactive ข้างใน')}</span></div>
      {list === null ? <div className="empty"><span className="spin" /></div>
        : !list.length ? <div className="empty">{t('No worksheets yet. Tap Add worksheet to upload a PDF.', 'ยังไม่มีใบงาน กด "เพิ่มใบงาน" เพื่ออัปโหลด PDF')}</div>
        : <div className="fm">{list.map(w => <div className="fr" key={w.id}>
          <span className="fi pdf"><Icon name="sheet" /></span>
          <button className="fn" onClick={() => window.open(viewUrl(w.driveId), '_blank', 'noopener')}><b>{w.name}</b>
            <small>{fmtSize(w.size)}{dir?.sub && <> · {sent[w.id] ? t(`${sent[w.id]} copies sent`, `งานที่น้องส่ง ${sent[w.id]} ไฟล์`) : t('none sent yet', 'ยังไม่มีงานส่ง')}</>}</small></button>
          <button className="icb" onClick={() => setSheet({ kind: 'more', w })} aria-label={t('Options for ', 'ตัวเลือกของ ') + w.name}><Icon name="dots" /></button></div>)}</div>}
    </div>
    {sheet?.kind === 'add' && <AddSheet lec={lec} grp={grp} onClose={close} onDir={setDir} />}
    {sheet?.kind === 'more' && <Sheet title={sheet.w.name} onClose={close}>
      {dir?.sub && <a className="opt" href={folderUrl(dir.sub)} target="_blank" rel="noreferrer" onClick={close}><span className="oi"><Icon name="drive" /></span><span><b>{t('Copies students sent (Drive)', 'ดูงานที่น้องส่ง (Drive)')}</b><small>_interactive</small></span></a>}
      <a className="opt" href={viewUrl(sheet.w.driveId)} target="_blank" rel="noreferrer" onClick={close}><span className="oi"><Icon name="eye" /></span><span><b>{t('Open the worksheet', 'เปิดดูใบงาน')}</b></span></a>
      <button className="opt" onClick={() => setSheet({ kind: 'rename', w: sheet.w })}><span className="oi"><Icon name="edit" /></span><span><b>{t('Rename', 'เปลี่ยนชื่อ')}</b><small>{t('Copies sent later use the new name', 'งานที่ส่งหลังจากนี้จะใช้ชื่อใหม่')}</small></span></button>
      <button className="opt red" onClick={() => setSheet({ kind: 'del', w: sheet.w })}><span className="oi"><Icon name="trash" /></span><span><b>{t('Delete worksheet', 'ลบใบงาน')}</b></span></button>
    </Sheet>}
    {sheet?.kind === 'rename' && <RenameSheet w={sheet.w} onClose={close} />}
    {sheet?.kind === 'del' && <DelSheet w={sheet.w} onClose={close} />}
  </>)
}

function AddSheet({ lec, grp, onClose, onDir }) {
  const t = useT(), input = useRef(null)
  const [files, setFiles] = useState([]), [prog, setProg] = useState({}), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  async function go() {
    if (!files.length) return setErr(t('Choose PDF files first', 'เลือกไฟล์ PDF ก่อน'))
    setBusy(true); setErr('')
    try {
      for (const [i, f] of files.entries()) await addWsFile(lec, grp, f, p => setProg(x => ({ ...x, [i]: p })))
      onDir(await wsDirIfAny(lec, grp))
      toast(t('Worksheet added', 'เพิ่มใบงานแล้ว')); onClose()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const pick = e => { const fs = [...e.target.files]; const pdf = fs.filter(f => /\.pdf$/i.test(f.name) || f.type === 'application/pdf'); setFiles(pdf); setErr(pdf.length < fs.length ? t('Only PDF files can be worksheets; the others were left out.', 'ใบงานต้องเป็น PDF ไฟล์อื่นถูกตัดออก') : '') }
  return (
    <Sheet title={t('Add worksheet', 'เพิ่มใบงาน')} onClose={() => !busy && onClose()}>
      <div className="hint" style={{ marginBottom: 10 }}>{t('Into', 'เข้า')}: <b>{lec.name}</b> · {t('students do not see it in the app', 'น้องไม่เห็นในแอป')}</div>
      <input ref={input} type="file" accept="application/pdf,.pdf" multiple hidden onChange={pick} />
      <button className="dz" onClick={() => input.current?.click()} disabled={busy}><Icon name="upload" /><span>{files.length ? t(`${files.length} PDF chosen`, `เลือกแล้ว ${files.length} ไฟล์`) : t('Tap to choose PDF files', 'แตะเพื่อเลือกไฟล์ PDF')}</span><small className="hint">{t('PDF only · up to about 3.5 MB each works best', 'PDF เท่านั้น · ไม่ควรเกินไฟล์ละ ~3.5 MB')}</small></button>
      {files.map((f, i) => <div key={i} style={{ marginTop: 10 }}><div className="hint wsprog"><span>{f.name}</span><span>{Math.round((prog[i] || 0) * 100)}%</span></div><div className="prog"><i style={{ width: `${(prog[i] || 0) * 100}%` }} /></div></div>)}
      {err && <div className="err">{err}</div>}
      <button className="btn primary block" style={{ marginTop: 12 }} onClick={go} disabled={busy || !files.length}>{busy ? <Spin /> : <Icon name="upload" />}{t('Upload', 'อัปโหลด')}</button>
    </Sheet>
  )
}
function RenameSheet({ w, onClose }) {
  const t = useT()
  const [name, setName] = useState(w.name), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  async function go() {
    let n = name.trim(); if (!n) return setErr(t('Enter a name', 'ใส่ชื่อ'))
    if (!/\.pdf$/i.test(n)) n += '.pdf'
    setBusy(true); setErr('')
    try { await renameWsFile(w, n); toast(t('Renamed', 'เปลี่ยนชื่อแล้ว')); onClose() } catch (e) { setErr(e.message); setBusy(false) }
  }
  return <Sheet title={t('Rename', 'เปลี่ยนชื่อ')} onClose={onClose}>
    <div className="field"><label htmlFor="wsrn">{t('New name', 'ชื่อใหม่')}</label><input id="wsrn" autoFocus value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && go()} /></div>
    {err && <div className="err">{err}</div>}
    <button className="btn primary block" onClick={go} disabled={busy}>{busy ? <Spin /> : <Icon name="check" />}{t('Save', 'บันทึก')}</button>
  </Sheet>
}
function DelSheet({ w, onClose }) {
  const t = useT()
  const [busy, setBusy] = useState(false), [err, setErr] = useState('')
  async function go() { setBusy(true); setErr(''); try { await deleteWsFile(w); toast(t('Deleted', 'ลบแล้ว')); onClose() } catch (e) { setErr(e.message); setBusy(false) } }
  return <Sheet title={t('Delete ', 'ลบ ') + w.name + '?'} onClose={onClose}>
    <div className="warn">{t('The worksheet goes to the Google Drive trash (restorable for 30 days). Copies students already sent are kept.', 'ใบงานจะไปอยู่ในถังขยะของ Google Drive กู้คืนได้ภายใน 30 วัน งานที่น้องส่งมาแล้วยังเก็บอยู่')}</div>
    {err && <div className="err">{err}</div>}
    <div style={{ display: 'flex', gap: 8 }}><button className="btn" style={{ flex: 1 }} onClick={onClose} disabled={busy}>{t('Cancel', 'ยกเลิก')}</button><button className="btn dangerf" style={{ flex: 1 }} onClick={go} disabled={busy}>{busy ? <Spin /> : <Icon name="trash" />}{t('Delete', 'ลบ')}</button></div>
  </Sheet>
}
