'use client'
// Student's phone: the worksheet PDF with a writing layer on top (pen, highlighter, text, picture, eraser, undo).
// "Save and send" puts the writing onto a copy of the PDF (pdf-lib) and sends it; the teacher's file is never changed.
// Each page keeps a list of drawing steps, so undo just draws the page again without the last step.
import { useCallback, useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import Sheet from './Sheet'
import { Spin } from './Spin'
import { useT } from './Lang'
import { openPdfData, drawPage } from '@/lib/pdf'
import { fileNameFor } from '@/lib/worksheet'
import { toast } from '@/lib/toast'

const INK = 1000 // writing layer width in pixels, every page
const FONT = '"Sarabun", system-ui, sans-serif'
const COLORS = ['#1f2937', '#2563eb', '#dc2626', '#eab308']
const NAME = 'ja_ws_name'
const MAXB = 4_300_000
const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})` }

function paint(c, ops, extra) {
  const x = c.getContext('2d')
  x.clearRect(0, 0, c.width, c.height)
  for (const o of extra ? [...ops, extra] : ops) {
    x.globalCompositeOperation = o.k === 's' && o.m === 'er' ? 'destination-out' : 'source-over'
    if (o.k === 's') {
      const p = o.p
      x.strokeStyle = o.m === 'hl' ? rgba(o.c, 0.35) : o.m === 'er' ? '#000' : o.c
      x.lineWidth = o.w; x.lineCap = o.m === 'hl' ? 'butt' : 'round'; x.lineJoin = 'round'
      x.beginPath(); x.moveTo(p[0], p[1])
      if (p.length === 2) x.lineTo(p[0] + 0.1, p[1] + 0.1)
      for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1])
      x.stroke()
    } else if (o.k === 't') { x.fillStyle = o.c; x.font = `500 ${o.s}px ${FONT}`; x.fillText(o.v, o.x, o.y) }
    else if (o.k === 'i') x.drawImage(o.el, o.x, o.y, o.w, o.h)
  }
  x.globalCompositeOperation = 'source-over'
}

export default function SheetEditor({ ws, fi = 0, base, onSent }) {
  const t = useT()
  const [pdf, setPdf] = useState(null), [err, setErr] = useState(''), [tool, setTool] = useState('pen'), [col, setCol] = useState(COLORS[0]), [zoom, setZoom] = useState(1)
  const [width, setWidth] = useState(0), [dims, setDims] = useState([]), [count, setCount] = useState(0), [send, setSend] = useState(null), [txt, setTxt] = useState(null)
  const src = useRef(null), ops = useRef([]), hist = useRef([]), inks = useRef([]), bases = useRef([]), wrap = useRef(null), scroller = useRef(null), pending = useRef(null), imgIn = useRef(null), txIn = useRef(null)
  const st = useRef({}); st.current = { tool, col }

  // the worksheet from the server (only while it is open)
  useEffect(() => {
    let live = true
    fetch(`/api/worksheet/source?ws=${ws.id}&f=${fi}`).then(async r => {
      if (!r.ok) throw new Error(r.status === 410 ? t('This worksheet is closed.', 'ใบงานนี้ปิดรับแล้ว') : t('Could not load the worksheet. Try again.', 'โหลดใบงานไม่สำเร็จ ลองใหม่อีกครั้ง'))
      const data = await r.arrayBuffer()
      src.current = data.slice(0)
      const p = await openPdfData(data)
      const d = []
      for (let i = 1; i <= p.numPages; i++) { const v = (await p.getPage(i)).getViewport({ scale: 1 }); d.push(v.height / v.width) }
      if (!live) return
      ops.current = d.map(() => []); setDims(d); setPdf(p)
    }).catch(e => live && setErr(e.message))
    return () => { live = false }
  }, [ws.id, fi]) // eslint-disable-line
  useEffect(() => {
    const m = () => wrap.current && setWidth(wrap.current.clientWidth - 16) // minus the paper padding
    m(); addEventListener('resize', m); return () => removeEventListener('resize', m)
  }, [pdf])
  // draw the PDF pages at the current width
  useEffect(() => {
    if (!pdf || !width) return
    const h = setTimeout(() => dims.forEach((_, i) => bases.current[i] && drawPage(pdf, i + 1, bases.current[i], Math.round(width * zoom)).catch(() => {})), 60)
    return () => clearTimeout(h)
  }, [pdf, width, zoom, dims])
  // warn before leaving with unsent writing
  useEffect(() => { const b = e => { if (count) { e.preventDefault(); e.returnValue = '' } }; addEventListener('beforeunload', b); return () => removeEventListener('beforeunload', b) }, [count])

  const add = (i, o) => { ops.current[i].push(o); hist.current.push(i); setCount(c => c + 1); paint(inks.current[i], ops.current[i]) }
  function undo() { const i = hist.current.pop(); if (i == null) return; ops.current[i].pop(); paint(inks.current[i], ops.current[i]); setCount(c => c - 1) }
  function clearAll() { ops.current = ops.current.map(() => []); hist.current = []; inks.current.forEach(c => c && paint(c, [])); setCount(0) }

  // pointer handling for one page: one finger writes, two fingers scroll
  const bind = useCallback((i, c) => {
    if (!c || c._bound) return
    c._bound = true
    const pts = new Map(); let cur = null, pan = null, tap = null
    const at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height] }
    const avg = () => { let x = 0, y = 0; pts.forEach(p => { x += p.x; y += p.y }); return { x: x / pts.size, y: y / pts.size } }
    c.addEventListener('pointerdown', e => {
      const { tool, col } = st.current
      if (tool === 'hand') return
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      try { c.setPointerCapture(e.pointerId) } catch {}
      if (pts.size >= 2) { cur = null; paint(c, ops.current[i]); pan = avg(); return }
      tap = { x: e.clientX, y: e.clientY }
      if (tool === 'pen' || tool === 'hl' || tool === 'er') {
        const [x, y] = at(e)
        cur = { k: 's', m: tool, c: col, w: tool === 'pen' ? 5 : tool === 'hl' ? 26 : 34, p: [x, y] }
        paint(c, ops.current[i], cur)
      }
      e.preventDefault()
    })
    c.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pan && pts.size >= 2) {
        const a = avg(), dx = a.x - pan.x, dy = a.y - pan.y; pan = a
        scroller.current && (scroller.current.scrollLeft -= dx); window.scrollBy(0, -dy); return
      }
      if (cur) { const [x, y] = at(e); cur.p.push(x, y); paint(c, ops.current[i], cur) }
    })
    const end = e => {
      if (!pts.has(e.pointerId)) return
      pts.delete(e.pointerId)
      if (pts.size) return
      if (pan) { pan = null; return }
      const { tool, col } = st.current
      if (cur) { const o = cur; cur = null; add(i, o); return }
      if (!tap || Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 10) return
      const r = c.getBoundingClientRect(), k = c.width / r.width
      if (tool === 'text') {
        const el = txIn.current
        if (el) { el.value = ''; el.style.left = e.clientX + 'px'; el.style.top = (e.clientY - 16) + 'px'; el.focus() } // focus now, inside the tap (iPhone keyboard)
        setTxt({ i, x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k, col })
      }
      else if (tool === 'img' && pending.current) {
        const el = pending.current, w = INK * 0.45, h = w * el.height / el.width, [x, y] = at(e)
        add(i, { k: 'i', el, x: x - w / 2, y: y - h / 2, w, h }); pending.current = null; setTool('pen')
      }
    }
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', e => { cur = null; paint(c, ops.current[i]); end(e) })
  }, []) // eslint-disable-line

  function commitText() {
    if (!txt) return
    const v = (txIn.current?.value || '').trim()
    if (v) add(txt.i, { k: 't', c: txt.col, s: 32, v, x: txt.x + 4, y: txt.y + 9 })
    if (txIn.current) { txIn.current.value = ''; txIn.current.style.left = '-9999px' }
    setTxt(null)
  }
  function pickImage(e) {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    const im = new Image()
    im.onload = () => {
      const s = Math.min(1, 1200 / Math.max(im.width, im.height)), cv = document.createElement('canvas')
      cv.width = Math.round(im.width * s); cv.height = Math.round(im.height * s); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height)
      URL.revokeObjectURL(im.src)
      pending.current = cv; setTool('img'); toast(t('Tap where the picture should go', 'แตะตรงที่จะวางรูป'))
    }
    im.onerror = () => toast(t('This picture cannot be opened', 'เปิดรูปนี้ไม่ได้'))
    im.src = URL.createObjectURL(f)
  }

  // writing → onto a copy of the PDF
  async function build() {
    const { PDFDocument, degrees } = await import('pdf-lib')
    const doc = await PDFDocument.load(src.current.slice(0), { ignoreEncryption: true })
    const pages = doc.getPages()
    for (let i = 0; i < pages.length; i++) {
      if (!ops.current[i]?.length) continue
      const blob = await new Promise(r => inks.current[i].toBlob(r, 'image/png'))
      const img = await doc.embedPng(await blob.arrayBuffer())
      const pg = pages[i], b = pg.getCropBox(), rot = ((pg.getRotation().angle % 360) + 360) % 360
      const side = rot === 90 || rot === 270
      const W = side ? b.height : b.width, H = side ? b.width : b.height
      const at = { 0: [b.x, b.y], 90: [b.x + b.width, b.y], 180: [b.x + b.width, b.y + b.height], 270: [b.x, b.y + b.height] }[rot] || [b.x, b.y]
      pg.drawImage(img, { x: at[0], y: at[1], width: W, height: H, rotate: degrees(rot) })
    }
    return new Blob([await doc.save()], { type: 'application/pdf' })
  }

  if (err) return <div className="card wait"><h3>{err}</h3></div>
  if (!pdf) return <div className="card wait"><Spin /> {t('Opening the worksheet…', 'กำลังเปิดใบงาน…')}</div>
  const tools = [['pen', 'pen', t('Pen', 'ปากกา')], ['hl', 'hl', t('Highlighter', 'ไฮไลต์')], ['text', 'text', t('Type text', 'พิมพ์ข้อความ')], ['img', 'image', t('Add a picture', 'ใส่รูป')], ['er', 'eraser', t('Eraser', 'ยางลบ')], ['hand', 'hand', t('Scroll', 'เลื่อนหน้า')]]
  return (<>
    <div className="wstools">
      {tools.map(([k, ic, l]) => <button key={k} className={tool === k ? 'on' : ''} aria-label={l} title={l} aria-pressed={tool === k}
        onClick={() => { if (k === 'img') return imgIn.current.click(); setTool(k); if (k === 'hl' && col === COLORS[0]) setCol(COLORS[3]); if (k === 'text') toast(t('Tap on the worksheet to type', 'แตะบนใบงานเพื่อพิมพ์')) }}><Icon name={ic} /></button>)}
      <button onClick={undo} disabled={!count} aria-label={t('Undo', 'ย้อนกลับ')}><Icon name="undo" /></button>
      <i className="sep" />
      {COLORS.map(c => <button key={c} className={col === c ? 'on' : ''} onClick={() => setCol(c)} aria-label={c} aria-pressed={col === c}><span className="dot" style={{ background: c }} /></button>)}
      <i className="sep" />
      <button onClick={() => setZoom(z => Math.max(1, z - 0.5))} disabled={zoom <= 1} aria-label={t('Zoom out', 'ย่อ')}><Icon name="zout" /></button>
      <button onClick={() => setZoom(z => Math.min(2.5, z + 0.5))} disabled={zoom >= 2.5} aria-label={t('Zoom in', 'ขยาย')}><Icon name="zin" /></button>
    </div>
    <input ref={imgIn} type="file" accept="image/*" hidden onChange={pickImage} />
    <div className="hint" style={{ margin: '0 2px 8px' }}>{t('One finger writes, two fingers scroll (or use the hand).', 'นิ้วเดียวเขียน สองนิ้วเลื่อนหน้า (หรือกดรูปมือ)')}</div>
    <div ref={wrap} style={{ width: '100%' }}>
      <div ref={scroller} className="wspaper">
        {dims.map((r, i) => <div key={i} className="wspage" style={{ width: Math.round((width || 1) * zoom), height: Math.round((width || 1) * zoom * r) }}>
          <canvas ref={el => { bases.current[i] = el }} />
          <canvas ref={el => { inks.current[i] = el; bind(i, el) }} className="ink" width={INK} height={Math.round(INK * r)} style={{ touchAction: tool === 'hand' ? 'pan-x pan-y' : 'none', cursor: tool === 'hand' ? 'grab' : 'crosshair' }} />
        </div>)}
      </div>
    </div>
    <input ref={txIn} className={'wstx' + (txt ? ' on' : '')} style={{ color: txt?.col }} placeholder={t('Type here', 'พิมพ์ข้อความ')} aria-label={t('Text', 'ข้อความ')}
      onBlur={commitText} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} />
    <div className="wsbot">
      <button className="btn primary block" onClick={() => setSend({ step: 'form' })}><Icon name="send" />{t('Save and send', 'บันทึกและส่ง')}</button>
    </div>
    {send && <SendSheet ws={ws} fi={fi} base={base} build={build} count={count} onClose={() => setSend(null)} onFresh={() => { clearAll(); setSend(null) }} onSent={onSent} />}
  </>)
}

function SendSheet({ ws, fi, base, build, count, onClose, onFresh, onSent }) {
  const t = useT()
  const [kind, setKind] = useState(ws.mode === 'person' ? 'person' : 'group'), [name, setName] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [done, setDone] = useState(null)
  useEffect(() => { try { const s = JSON.parse(localStorage.getItem(NAME) || 'null'); if (s?.name) { setName(s.name); if (ws.mode === 'both' && s.kind) setKind(s.kind) } } catch {} }, []) // eslint-disable-line
  async function go() {
    if (!name.trim()) return setErr(kind === 'group' ? t('Type the group name', 'กรอกชื่อกลุ่มก่อน') : t('Type your name', 'กรอกชื่อก่อน'))
    setBusy(true); setErr('')
    try {
      const blob = await build()
      if (blob.size > MAXB) throw new Error(t('The file is too big to send. Remove some pictures and try again.', 'ไฟล์ใหญ่เกินจะส่งได้ ลองลบรูปที่ใส่ออกบ้างแล้วส่งใหม่'))
      const fd = new FormData(); fd.append('ws', ws.id); fd.append('f', String(fi)); fd.append('name', name.trim()); fd.append('kind', kind); fd.append('file', blob, 'sheet.pdf')
      const r = await fetch('/api/worksheet/submit', { method: 'POST', body: fd })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(r.status === 410 ? t('The teacher has closed this worksheet.', 'อาจารย์ปิดรับใบงานนี้แล้ว') : r.status === 413 ? t('The file is too big to send.', 'ไฟล์ใหญ่เกินจะส่งได้') : t('Could not send. Try again.', 'ส่งไม่สำเร็จ ลองใหม่อีกครั้ง'))
      try { localStorage.setItem(NAME, JSON.stringify({ name: name.trim(), kind })) } catch {}
      setDone(j.name); onSent && onSent()
    } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  if (done) return <Sheet title={t('Sent', 'ส่งแล้ว')} onClose={onClose}>
    <div className="wsdone"><span className="ok"><Icon name="check" size={30} /></span><div className="wsfn">{done}</div>
      <div className="hint">{t('You can send again. Each send is kept as a new file.', 'ส่งซ้ำได้ ระบบจะเก็บเป็นไฟล์ใหม่ ไม่ทับของเดิม')}</div></div>
    <div className="row2" style={{ marginTop: 12 }}><button className="btn" onClick={onClose}>{t('Keep editing', 'แก้ต่อแล้วส่งอีก')}</button><button className="btn primary" onClick={onFresh}>{t('Start a fresh sheet', 'เริ่มใบใหม่')}</button></div>
  </Sheet>
  return <Sheet title={t('Send worksheet', 'ส่งใบงาน')} onClose={() => !busy && onClose()}>
    {!count && <div className="warn" style={{ marginBottom: 10 }}>{t('Nothing written yet. Send anyway?', 'ยังไม่ได้เขียนอะไรเลย จะส่งเลยไหม')}</div>}
    {ws.mode === 'both' && <div className="field"><label>{t('Sending as', 'ส่งในนาม')}</label>
      <div className="seg">{[['group', t('Group', 'กลุ่ม')], ['person', t('Individual', 'รายคน')]].map(([k, l]) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{l}</button>)}</div></div>}
    <div className="field"><label htmlFor="wsname">{kind === 'group' ? t('Group name', 'ชื่อกลุ่ม') : t('Your name', 'ชื่อของคุณ')}</label>
      <input id="wsname" maxLength={40} value={name} onChange={e => setName(e.target.value)} placeholder={kind === 'group' ? t('e.g. Group 3', 'เช่น กลุ่ม 3') : t('e.g. Fern', 'เช่น สมหญิง')} onKeyDown={e => e.key === 'Enter' && go()} /></div>
    <div className="field"><label>{t('File name', 'ชื่อไฟล์ที่จะบันทึก')}</label><div className="wsfn">{fileNameFor(base, name)}</div></div>
    {err && <div className="err">{err}</div>}
    <button className="btn primary block" onClick={go} disabled={busy}>{busy ? <Spin /> : <Icon name="send" />}{busy ? t('Sending…', 'กำลังส่ง…') : t('Send', 'ส่ง')}</button>
  </Sheet>
}
