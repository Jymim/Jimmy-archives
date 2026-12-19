'use client'
// Student's phone: download the worksheet PDF, write on it in any app (GoodNotes, Notability, Files…), upload it back.
// Every send is kept as a new file in Drive; the teacher's file is never changed.
import { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import { Spin } from './Spin'
import { useT } from './Lang'
import { fileNameFor } from '@/lib/worksheet'
import { toast } from '@/lib/toast'

const NAME = 'ja_ws_name'
const MAXB = 4_300_000 // bigger files go straight into Drive (api/worksheet/upload)
const BIGB = 50_000_000

// small files: through this app's server. Big ones: the server gets a one-time Drive address and the phone sends straight there.
function putToDrive(url, blob, onPct) {
  return new Promise(res => {
    const x = new XMLHttpRequest(); let all = false
    x.open('PUT', url); x.setRequestHeader('Content-Type', 'application/pdf')
    x.upload.onprogress = e => { if (e.lengthComputable) { onPct(Math.round(e.loaded / e.total * 100)); if (e.loaded >= e.total) all = true } }
    x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText) } catch {} res({ ok: x.status >= 200 && x.status < 300, status: x.status, j, all: true }) }
    x.onerror = () => res({ ok: false, status: 0, all })
    x.send(blob)
  })
}
async function sendBlob({ ws, fi, name, kind, blob, onPct, t }) {
  const fail = r => new Error(r.status === 410 ? t('The teacher has closed this worksheet.', 'อาจารย์ปิดรับใบงานนี้แล้ว') : r.status === 413 ? t('The file is too big to send (over 50 MB).', 'ไฟล์ใหญ่เกินจะส่งได้ (เกิน 50 MB)') : t('Could not send. Try again.', 'ส่งไม่สำเร็จ ลองใหม่อีกครั้ง'))
  if (blob.size <= MAXB) {
    const fd = new FormData(); fd.append('ws', ws.id); fd.append('f', String(fi)); fd.append('name', name); fd.append('kind', kind); fd.append('file', blob, 'sheet.pdf')
    const r = await fetch('/api/worksheet/submit', { method: 'POST', body: fd })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) throw fail(r)
    return j.name
  }
  if (blob.size > BIGB) throw fail({ status: 413 })
  const r = await fetch('/api/worksheet/upload', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ws: ws.id, f: fi, name, kind, size: blob.size }) })
  const s = await r.json().catch(() => ({}))
  if (!r.ok || !s.url) throw fail(r)
  onPct(0)
  const u = await putToDrive(s.url, blob, onPct)
  if (u.ok) return u.j.name || s.name
  // the phone may not be allowed to read Drive's reply even when the file arrived: ask this server
  if (u.all) for (let k = 0; k < 3; k++) {
    await new Promise(z => setTimeout(z, 1500))
    const c = await fetch(`/api/worksheet/upload?ws=${encodeURIComponent(ws.id)}&name=${encodeURIComponent(s.name)}`)
    if (c.ok) return (await c.json()).name
  }
  throw fail({ status: 0 })
}

export default function SheetSend({ ws, fi = 0, base }) {
  const t = useT(), pdfIn = useRef(null)
  const [file, setFile] = useState(null), [kind, setKind] = useState(ws.mode === 'person' ? 'person' : 'group'), [name, setName] = useState('')
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [done, setDone] = useState(null), [pct, setPct] = useState(null)
  useEffect(() => { try { const s = JSON.parse(localStorage.getItem(NAME) || 'null'); if (s?.name) { setName(s.name); if (ws.mode === 'both' && s.kind) setKind(s.kind) } } catch {} }, []) // eslint-disable-line
  async function pick(e) {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    let head = ''
    try { head = String.fromCharCode(...new Uint8Array(await f.slice(0, 5).arrayBuffer())) } catch {}
    if (head !== '%PDF-') return toast(t('Please choose a PDF file', 'กรุณาเลือกไฟล์ PDF'))
    if (f.size > BIGB) return toast(t('The file is over 50 MB. Export it smaller and try again.', 'ไฟล์ใหญ่เกิน 50 MB ลอง export ให้เล็กลงแล้วส่งใหม่'))
    setFile(f); setErr('')
  }
  async function go() {
    if (busy || !file) return
    if (!name.trim()) return setErr(kind === 'group' ? t('Type the group name', 'กรอกชื่อกลุ่มก่อน') : t('Type your name', 'กรอกชื่อก่อน'))
    setBusy(true); setErr(''); setPct(null)
    try {
      const sent = await sendBlob({ ws, fi, name: name.trim(), kind, blob: file, onPct: setPct, t })
      try { localStorage.setItem(NAME, JSON.stringify({ name: name.trim(), kind })) } catch {}
      setDone(sent); setFile(null)
    } catch (e) { setErr(e.name === 'TypeError' ? t('Could not send. Check the internet and try again.', 'ส่งไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่') : e.message) } finally { setBusy(false); setPct(null) }
  }
  if (done) return <div className="card"><div className="wsdone"><span className="ok"><Icon name="check" size={30} /></span><h3 style={{ justifyContent: "center" }}>{t("Sent", "ส่งแล้ว")}</h3><div className="wsfn">{done}</div>
    <div className="hint">{t('You can send again. Each send is kept as a new file.', 'ส่งซ้ำได้ ระบบจะเก็บเป็นไฟล์ใหม่ ไม่ทับของเดิม')}</div></div>
    <button className="btn block" style={{ marginTop: 12 }} onClick={() => setDone(null)}><Icon name="upload" />{t('Send another file', 'ส่งไฟล์อีกครั้ง')}</button></div>
  return (<>
    <div className="card">
      <h3>1. {t('Download the worksheet', 'ดาวน์โหลดใบงาน')}</h3>
      <div className="hint" style={{ marginBottom: 10 }}>{t('Then write on it in any app, e.g. GoodNotes, and export it as a PDF.', 'แล้วเปิดเขียนในแอปที่ถนัด เช่น GoodNotes เสร็จแล้ว export เป็น PDF')}</div>
      <a className="btn primary block" href={`/api/worksheet/source?ws=${ws.id}&f=${fi}&dl=1`} download><Icon name="download" />{t('Download PDF', 'ดาวน์โหลด PDF')}</a>
    </div>
    <div className="card">
      <h3>2. {t('Upload the finished file', 'อัปโหลดไฟล์ที่เขียนแล้ว')}</h3>
      <input ref={pdfIn} type="file" accept="application/pdf,.pdf" hidden onChange={pick} />
      {!file ? <button className="btn block" onClick={() => pdfIn.current.click()}><Icon name="upload" />{t('Choose PDF', 'เลือกไฟล์ PDF')}</button> : <>
        <div className="wsup"><Icon name="file" /><div style={{ flex: 1, minWidth: 0 }}><b>{file.name}</b><small>{(file.size / 1048576).toFixed(1)} MB</small></div>
          <button className="btn sm" disabled={busy} onClick={() => pdfIn.current.click()}>{t('Change', 'เปลี่ยนไฟล์')}</button></div>
        {ws.mode === 'both' && <div className="field"><label>{t('Sending as', 'ส่งในนาม')}</label>
          <div className="seg">{[['group', t('Group', 'กลุ่ม')], ['person', t('Individual', 'รายคน')]].map(([k, l]) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{l}</button>)}</div></div>}
        <div className="field"><label htmlFor="wsname">{kind === 'group' ? t('Group name', 'ชื่อกลุ่ม') : t('Your name', 'ชื่อของคุณ')}</label>
          <input id="wsname" maxLength={40} value={name} onChange={e => setName(e.target.value)} placeholder={kind === 'group' ? t('e.g. Group 3', 'เช่น กลุ่ม 3') : t('e.g. Fern', 'เช่น สมหญิง')} onKeyDown={e => e.key === 'Enter' && go()} /></div>
        <div className="field"><label>{t('File name', 'ชื่อไฟล์ที่จะบันทึก')}</label><div className="wsfn">{fileNameFor(base, name)}</div></div>
        {err && <div className="err">{err}</div>}
        <button className="btn primary block" onClick={go} disabled={busy}>{busy ? <Spin /> : <Icon name="send" />}{busy ? t('Sending…', 'กำลังส่ง…') + (pct != null ? ` ${pct}%` : '') : t('Send', 'ส่ง')}</button>
      </>}
    </div>
  </>)
}
