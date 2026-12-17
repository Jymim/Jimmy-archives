'use client'
// Student's phone: the worksheet PDF with a writing layer on top (pen, highlighter, text, picture, eraser, undo).
// "Save and send" puts the writing onto a copy of the PDF (pdf-lib) and sends it; the teacher's file is never changed.
// Each page keeps a list of drawing steps, so undo just draws the page again without the last step.
// Pictures live on their own layer under the writing: in picture mode they can be moved, resized, rotated, cropped
// and deleted, and the writing stays where it is.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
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
const MAXB = 4_300_000 // bigger files go straight into Drive (api/worksheet/upload)
const BIGB = 50_000_000
const MINP = 40 // smallest picture side, writing-layer pixels
const ZMAX = 2.5
const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})` }
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const ang = (a, b) => Math.atan2(b.y - a.y, b.x - a.x)
const mid = P => ({ x: (P[0].x + P[1].x) / 2, y: (P[0].y + P[1].y) / 2 })
let uid = 0

// the cropped part of a picture, ready to show and to draw
function cut(orig, c, type) {
  const cv = document.createElement('canvas')
  cv.width = Math.max(1, Math.round(c.w * orig.width)); cv.height = Math.max(1, Math.round(c.h * orig.height))
  cv.getContext('2d').drawImage(orig, c.x * orig.width, c.y * orig.height, c.w * orig.width, c.h * orig.height, 0, 0, cv.width, cv.height)
  return { el: cv, url: cv.toDataURL(type, 0.9) }
}
function drawImgs(x, list) {
  for (const o of list) {
    x.save(); x.translate(o.cx, o.cy); x.rotate(o.rot * Math.PI / 180)
    x.drawImage(o.el, -o.w / 2, -o.h / 2, o.w, o.h); x.restore()
  }
}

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
  }
  x.globalCompositeOperation = 'source-over'
}

export default function SheetEditor({ ws, fi = 0, base, onSent }) {
  const t = useT()
  const [pdf, setPdf] = useState(null), [err, setErr] = useState(''), [tool, setTool] = useState('pen'), [col, setCol] = useState(COLORS[0]), [zoom, setZoom] = useState(1)
  const [width, setWidth] = useState(0), [dims, setDims] = useState([]), [count, setCount] = useState(0), [send, setSend] = useState(null), [txt, setTxt] = useState(null)
  const [sel, setSel] = useState(null), [crop, setCrop] = useState(null), [, bump] = useState(0), [upFile, setUpFile] = useState(null)
  const src = useRef(null), ops = useRef([]), imgs = useRef([]), hist = useRef([]), inks = useRef([]), bases = useRef([]), pages = useRef([]), wrap = useRef(null), scroller = useRef(null), imgIn = useRef(null), pdfIn = useRef(null), txIn = useRef(null), g = useRef(null)
  const st = useRef({}); st.current = { tool, col }
  const zr = useRef(1); zr.current = zoom
  const pz = useRef(null) // two-finger pinch / scroll in progress: the point of the page under the fingers stays under them
  function align() {
    const p = pz.current, el = pages.current[p?.i]; if (!el) return
    const r = el.getBoundingClientRect()
    const dx = r.left + p.fx * r.width - p.cx, dy = r.top + p.fy * r.height - p.cy
    if (scroller.current && dx) scroller.current.scrollLeft += dx
    if (dy) window.scrollBy(0, dy)
    const r2 = el.getBoundingClientRect(); p.fx = (p.cx - r2.left) / r2.width; p.fy = (p.cy - r2.top) / r2.height
  }
  const alignRef = useRef(align); alignRef.current = align
  useLayoutEffect(() => { if (pz.current) align() }, [zoom]) // eslint-disable-line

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
      ops.current = d.map(() => []); imgs.current = d.map(() => []); setDims(d); setPdf(p)
    }).catch(e => live && setErr(e.message))
    return () => { live = false }
  }, [ws.id, fi]) // eslint-disable-line
  useEffect(() => {
    const m = () => wrap.current && setWidth(wrap.current.clientWidth - 16) // minus the paper padding
    m(); addEventListener('resize', m)
    const ro = typeof ResizeObserver !== 'undefined' && wrap.current ? new ResizeObserver(m) : null // the side menu folding changes the width too
    ro?.observe(wrap.current)
    return () => { removeEventListener('resize', m); ro?.disconnect() }
  }, [pdf])
  // draw the PDF pages at the current width
  useEffect(() => {
    if (!pdf || !width) return
    const h = setTimeout(() => dims.forEach((_, i) => bases.current[i] && drawPage(pdf, i + 1, bases.current[i], Math.round(width * zoom)).catch(() => {})), 60)
    return () => clearTimeout(h)
  }, [pdf, width, zoom, dims])
  // warn before leaving with unsent writing
  useEffect(() => { const b = e => { if (count) { e.preventDefault(); e.returnValue = '' } }; addEventListener('beforeunload', b); return () => removeEventListener('beforeunload', b) }, [count])
  useEffect(() => { if (tool !== 'img') setSel(null) }, [tool])

  const add = (i, o) => { ops.current[i].push(o); hist.current.push({ i }); setCount(c => c + 1); paint(inks.current[i], ops.current[i]) }
  function undo() {
    const e = hist.current.pop(); if (!e) return
    if (e.imgs) { imgs.current[e.i] = e.imgs; setSel(null); bump(n => n + 1) }
    else { ops.current[e.i].pop(); paint(inks.current[e.i], ops.current[e.i]) }
    setCount(c => c - 1)
  }
  function clearAll() { ops.current = ops.current.map(() => []); imgs.current = imgs.current.map(() => []); hist.current = []; inks.current.forEach(c => c && paint(c, [])); setSel(null); setCount(0) }

  // ---- pictures ----
  const findImg = (i, id) => imgs.current[i]?.find(o => o.id === id)
  function setImg(i, id, patch) { imgs.current[i] = imgs.current[i].map(o => o.id === id ? { ...o, ...patch } : o); bump(n => n + 1) }
  function imgStep(i, before) { hist.current.push({ i, imgs: before }); setCount(c => c + 1) }
  function rotateSel() { if (!sel) return; const o = findImg(sel.i, sel.id); if (!o) return; const b = imgs.current[sel.i].slice(); setImg(sel.i, sel.id, { rot: (Math.round(o.rot / 90) * 90 + 90) % 360 }); imgStep(sel.i, b) }
  function deleteSel() { if (!sel) return; const b = imgs.current[sel.i].slice(); imgs.current[sel.i] = b.filter(o => o.id !== sel.id); imgStep(sel.i, b); setSel(null); bump(n => n + 1) }
  function applyCrop(c) {
    const { i, id } = crop, o = findImg(i, id); setCrop(null)
    if (!o) return
    const b = imgs.current[i].slice(), { el, url } = cut(o.orig, c, o.type)
    setImg(i, id, { crop: c, el, url, w: Math.max(MINP, o.w * c.w / o.crop.w), h: Math.max(MINP, o.h * c.h / o.crop.h) })
    imgStep(i, b)
  }
  // a new picture goes in the middle of the page on screen, ready to move
  function place(orig, type) {
    let i = 0, best = Infinity
    pages.current.forEach((p, k) => { if (!p) return; const r = p.getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - innerHeight / 2) - (r.top < innerHeight / 2 && r.bottom > innerHeight / 2 ? 1e6 : 0); if (d < best) { best = d; i = k } })
    const pr = pages.current[i]?.getBoundingClientRect(), H = INK * dims[i]
    const k = pr ? INK / pr.width : 1
    let cy = pr ? (innerHeight / 2 - pr.top) * k : H / 2
    let w = INK * 0.45, h = w * orig.height / orig.width
    if (h > H * 0.5) { h = H * 0.5; w = h * orig.width / orig.height }
    cy = Math.min(Math.max(cy, h / 2), H - h / 2)
    const c = { x: 0, y: 0, w: 1, h: 1 }, o = { id: ++uid, orig, type, crop: c, ...cut(orig, c, type), cx: INK / 2, cy, w, h, rot: 0 }
    const b = imgs.current[i].slice(); imgs.current[i] = [...b, o]; imgStep(i, b)
    setTool('img'); setSel({ i, id: o.id }); bump(n => n + 1)
    toast(t('Drag to move, pull a corner to resize, two fingers to rotate', 'ลากเพื่อย้าย ลากมุมเพื่อย่อ/ขยาย ใช้สองนิ้วหมุนได้'))
  }
  // dragging a picture: one finger moves, a corner resizes, two fingers resize and rotate
  function gDown(e, i, id, corner) {
    if (st.current.tool !== 'img') return
    e.stopPropagation(); e.preventDefault()
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch {}
    if (!sel || sel.id !== id) setSel({ i, id })
    let s = g.current
    if (!s || s.id !== id) s = g.current = { i, id, before: imgs.current[i].slice(), pts: new Map(), moved: false }
    s.pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    s.corner = !!corner && s.pts.size === 1
    s.o = { ...findImg(i, id) }; s.start = new Map(s.pts)
  }
  function gMove(e) {
    const s = g.current; if (!s || !s.pts.has(e.pointerId)) return
    e.preventDefault()
    s.pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const r = pages.current[s.i].getBoundingClientRect(), k = INK / r.width, o = s.o
    const P = [...s.pts.values()], S = [...s.start.values()]
    const fit = f => Math.min(Math.max(f, MINP / Math.min(o.w, o.h)), INK * 1.5 / Math.max(o.w, o.h))
    let p
    if (P.length >= 2) {
      const f = fit(dist(P[0], P[1]) / Math.max(1, dist(S[0], S[1]))), m0 = mid(S), m1 = mid(P)
      p = { w: o.w * f, h: o.h * f, rot: o.rot + (ang(P[0], P[1]) - ang(S[0], S[1])) * 180 / Math.PI, cx: o.cx + (m1.x - m0.x) * k, cy: o.cy + (m1.y - m0.y) * k }
    } else if (s.corner) {
      const c = { x: r.left + o.cx / k, y: r.top + o.cy / k }, f = fit(dist(c, P[0]) / Math.max(1, dist(c, S[0])))
      p = { w: o.w * f, h: o.h * f }
    } else p = { cx: o.cx + (P[0].x - S[0].x) * k, cy: o.cy + (P[0].y - S[0].y) * k }
    if (p.cx != null) { p.cx = Math.min(Math.max(p.cx, 0), INK); p.cy = Math.min(Math.max(p.cy, 0), INK * dims[s.i]) }
    s.moved = true; setImg(s.i, s.id, p)
  }
  function gUp(e) {
    const s = g.current; if (!s || !s.pts.has(e.pointerId)) return
    s.pts.delete(e.pointerId)
    if (s.pts.size) { s.o = { ...findImg(s.i, s.id) }; s.start = new Map(s.pts); s.corner = false; return }
    g.current = null
    if (s.moved) imgStep(s.i, s.before)
  }

  // pointer handling for one page: one finger writes, two fingers scroll and pinch to zoom (hand tool: one finger scrolls)
  const bind = useCallback((i, c) => {
    if (!c || c._bound) return
    c._bound = true
    const pts = new Map(); let cur = null, pan = null, tap = null
    const at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height] }
    const avg = () => { let x = 0, y = 0; pts.forEach(p => { x += p.x; y += p.y }); return { x: x / pts.size, y: y / pts.size } }
    const spread = () => { const [a, b] = [...pts.values()]; return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0 }
    const startPan = () => {
      const a = avg(), r = c.getBoundingClientRect()
      pan = true
      pz.current = { i, cx: a.x, cy: a.y, fx: (a.x - r.left) / r.width, fy: (a.y - r.top) / r.height, z0: zr.current, d0: spread() }
    }
    c.addEventListener('pointerdown', e => {
      const { tool, col } = st.current
      if (tool === 'img') return
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      try { c.setPointerCapture(e.pointerId) } catch {}
      e.preventDefault()
      if (pts.size >= 2 || tool === 'hand') { if (cur) { cur = null; paint(c, ops.current[i]) } tap = null; startPan(); return }
      tap = { x: e.clientX, y: e.clientY }
      if (tool === 'pen' || tool === 'hl' || tool === 'er') {
        const [x, y] = at(e)
        cur = { k: 's', m: tool, c: col, w: tool === 'pen' ? 5 : tool === 'hl' ? 26 : 34, p: [x, y] }
        paint(c, ops.current[i], cur)
      }
    })
    c.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pan) {
        const p = pz.current; if (!p) return
        const a = avg(); p.cx = a.x; p.cy = a.y
        if (p.d0 && pts.size >= 2) {
          const z = Math.min(ZMAX, Math.max(1, Math.round(p.z0 * spread() / p.d0 * 20) / 20))
          if (z !== zr.current) { zr.current = z; setZoom(z); return } // the page lines up again after it is redrawn bigger
        }
        alignRef.current(); return
      }
      if (cur) { const [x, y] = at(e); cur.p.push(x, y); paint(c, ops.current[i], cur) }
    })
    const end = e => {
      if (!pts.has(e.pointerId)) return
      pts.delete(e.pointerId)
      if (pts.size) { if (pan) startPan(); return }
      if (pan) { pan = null; pz.current = null; return }
      const { tool, col } = st.current
      if (cur) { const o = cur; cur = null; add(i, o); return }
      if (!tap || Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 10) return
      const r = c.getBoundingClientRect(), k = c.width / r.width
      if (tool === 'text') {
        const el = txIn.current
        if (el) { el.value = ''; el.style.left = e.clientX + 'px'; el.style.top = (e.clientY - 16) + 'px'; el.focus() } // focus now, inside the tap (iPhone keyboard)
        setTxt({ i, x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k, col })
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
      place(cv, f.type === 'image/png' || f.type === 'image/gif' || f.type === 'image/webp' ? 'image/png' : 'image/jpeg')
    }
    im.onerror = () => toast(t('This picture cannot be opened', 'เปิดรูปนี้ไม่ได้'))
    im.src = URL.createObjectURL(f)
  }

  // a PDF written in another app (GoodNotes, Notability…) to send instead
  async function pickPdf(e) {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    const head = new Uint8Array(await f.slice(0, 5).arrayBuffer())
    if (String.fromCharCode(...head) !== '%PDF-') return toast(t('Please choose a PDF file', 'กรุณาเลือกไฟล์ PDF'))
    if (f.size > BIGB) return toast(t('The file is over 50 MB. Export it smaller and try again.', 'ไฟล์ใหญ่เกิน 50 MB ลอง export ให้เล็กลงแล้วส่งใหม่'))
    setUpFile(f); setSend({ step: 'form' })
  }

  // pictures, then the writing on top → onto a copy of the PDF
  async function build() {
    const { PDFDocument, degrees } = await import('pdf-lib')
    const doc = await PDFDocument.load(src.current.slice(0), { ignoreEncryption: true })
    const pgs = doc.getPages()
    for (let i = 0; i < pgs.length; i++) {
      const pics = imgs.current[i] || []
      if (!ops.current[i]?.length && !pics.length) continue
      let cv = inks.current[i]
      if (pics.length) {
        const m = document.createElement('canvas'); m.width = cv.width; m.height = cv.height
        const x = m.getContext('2d'); drawImgs(x, pics); x.drawImage(cv, 0, 0); cv = m
      }
      const blob = await new Promise(r => cv.toBlob(r, 'image/png'))
      const img = await doc.embedPng(await blob.arrayBuffer())
      const pg = pgs[i], b = pg.getCropBox(), rot = ((pg.getRotation().angle % 360) + 360) % 360
      const side = rot === 90 || rot === 270
      const W = side ? b.height : b.width, H = side ? b.width : b.height
      const at = { 0: [b.x, b.y], 90: [b.x + b.width, b.y], 180: [b.x + b.width, b.y + b.height], 270: [b.x, b.y + b.height] }[rot] || [b.x, b.y]
      pg.drawImage(img, { x: at[0], y: at[1], width: W, height: H, rotate: degrees(rot) })
    }
    return new Blob([await doc.save()], { type: 'application/pdf' })
  }

  if (err) return <div className="card wait"><h3>{err}</h3></div>
  if (!pdf) return <div className="card wait"><Spin /> {t('Opening the worksheet…', 'กำลังเปิดใบงาน…')}</div>
  const picMode = tool === 'img', hasPics = imgs.current.some(a => a.length)
  const written = ops.current.some(a => a.length) || hasPics
  const tools = [['pen', 'pen', t('Pen', 'ปากกา')], ['hl', 'hl', t('Highlighter', 'ไฮไลต์')], ['text', 'text', t('Type text', 'พิมพ์ข้อความ')], ['img', 'image', t('Pictures', 'รูปภาพ')], ['er', 'eraser', t('Eraser', 'ยางลบ')], ['hand', 'hand', t('Scroll', 'เลื่อนหน้า')]]
  const sc = Math.round((width || 1) * zoom) / INK
  return (<>
    <div className="wsalt">
      <span>{t('Rather write in GoodNotes or another app?', 'อยากเขียนในแอปอื่น เช่น GoodNotes?')}</span>
      <a className="btn sm" href={`/api/worksheet/source?ws=${ws.id}&f=${fi}&dl=1`} download><Icon name="download" />{t('Download PDF', 'ดาวน์โหลด PDF')}</a>
      <button className="btn sm" onClick={() => pdfIn.current.click()}><Icon name="upload" />{t('Upload written PDF', 'อัปโหลดไฟล์ที่เขียนแล้ว')}</button>
      <input ref={pdfIn} type="file" accept="application/pdf,.pdf" hidden onChange={pickPdf} />
    </div>
    <div className="wstools">
      {tools.map(([k, ic, l]) => <button key={k} className={tool === k ? 'on' : ''} aria-label={l} title={l} aria-pressed={tool === k}
        onClick={() => { if (k === 'img' && !hasPics) return imgIn.current.click(); setTool(k); if (k === 'hl' && col === COLORS[0]) setCol(COLORS[3]); if (k === 'text') toast(t('Tap on the worksheet to type', 'แตะบนใบงานเพื่อพิมพ์')) }}><Icon name={ic} /></button>)}
      <button onClick={undo} disabled={!count} aria-label={t('Undo', 'ย้อนกลับ')}><Icon name="undo" /></button>
      <i className="sep" />
      {COLORS.map(c => <button key={c} className={col === c ? 'on' : ''} onClick={() => setCol(c)} aria-label={c} aria-pressed={col === c}><span className="dot" style={{ background: c }} /></button>)}
      <i className="sep" />
      <button onClick={() => setZoom(z => Math.max(1, z - 0.5))} disabled={zoom <= 1} aria-label={t('Zoom out', 'ย่อ')}><Icon name="zout" /></button>
      <button onClick={() => setZoom(z => Math.min(ZMAX, z + 0.5))} disabled={zoom >= ZMAX} aria-label={t('Zoom in', 'ขยาย')}><Icon name="zin" /></button>
    </div>
    <input ref={imgIn} type="file" accept="image/*" hidden onChange={pickImage} />
    <div className="hint" style={{ margin: '0 2px 8px' }}>{picMode
      ? t('Tap a picture to choose it. Drag to move, pull a corner to resize, two fingers to rotate.', 'แตะรูปเพื่อเลือก ลากเพื่อย้าย ลากมุมเพื่อย่อ/ขยาย ใช้สองนิ้วหมุนหรือย่อขยาย')
      : t('One finger writes. Two fingers scroll, pinch to zoom (or use the hand).', 'นิ้วเดียวเขียน สองนิ้วเลื่อนหน้า ถ่างสองนิ้วเพื่อขยาย (หรือกดรูปมือ)')}</div>
    <div ref={wrap} style={{ width: '100%' }}>
      <div ref={scroller} className="wspaper">
        {dims.map((r, i) => <div key={i} ref={el => { pages.current[i] = el }} className="wspage" style={{ width: Math.round((width || 1) * zoom), height: Math.round((width || 1) * zoom * r) }}
          onPointerDown={() => picMode && !g.current && setSel(null)}>
          <canvas ref={el => { bases.current[i] = el }} />
          <div className={'wsimgs' + (picMode ? ' on' : '')}>
            {(imgs.current[i] || []).map(o => {
              const on = sel && sel.i === i && sel.id === o.id
              return <div key={o.id} className={'wsimg' + (on ? ' sel' : '')}
                style={{ left: (o.cx - o.w / 2) * sc, top: (o.cy - o.h / 2) * sc, width: o.w * sc, height: o.h * sc, transform: `rotate(${o.rot}deg)` }}
                onPointerDown={e => gDown(e, i, o.id)} onPointerMove={gMove} onPointerUp={gUp} onPointerCancel={gUp}>
                <img src={o.url} alt="" draggable={false} />
                {on && ['tl', 'tr', 'bl', 'br'].map(q => <span key={q} className={'wsh ' + q} onPointerDown={e => gDown(e, i, o.id, true)} />)}
              </div>
            })}
          </div>
          <canvas ref={el => { inks.current[i] = el; bind(i, el) }} className="ink" width={INK} height={Math.round(INK * r)} style={{ pointerEvents: picMode ? 'none' : 'auto', touchAction: 'none', cursor: tool === 'hand' ? 'grab' : 'crosshair' }} />
        </div>)}
      </div>
    </div>
    <input ref={txIn} className={'wstx' + (txt ? ' on' : '')} style={{ color: txt?.col }} placeholder={t('Type here', 'พิมพ์ข้อความ')} aria-label={t('Text', 'ข้อความ')}
      onBlur={commitText} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} />
    <div className="wsbot">
      {picMode && <div className="wsimgbar">
        <button onClick={() => imgIn.current.click()}><Icon name="plus" /><span>{t('Add', 'เพิ่มรูป')}</span></button>
        <button onClick={() => setCrop(sel)} disabled={!sel}><Icon name="crop" /><span>{t('Crop', 'ตัดขอบ')}</span></button>
        <button onClick={rotateSel} disabled={!sel}><Icon name="rotate" /><span>{t('Rotate', 'หมุน')}</span></button>
        <button onClick={deleteSel} disabled={!sel} className="del"><Icon name="trash" /><span>{t('Delete', 'ลบ')}</span></button>
        <button onClick={() => setTool('pen')}><Icon name="check" /><span>{t('Done', 'เสร็จ')}</span></button>
      </div>}
      <button className="btn primary block" onClick={() => { setSel(null); setUpFile(null); setSend({ step: 'form' }) }}><Icon name="send" />{t('Save and send', 'บันทึกและส่ง')}</button>
    </div>
    {crop && findImg(crop.i, crop.id) && <CropSheet o={findImg(crop.i, crop.id)} onApply={applyCrop} onClose={() => setCrop(null)} />}
    {send && <SendSheet ws={ws} fi={fi} base={base} build={build} file={upFile} count={written ? 1 : 0} onClose={() => { setSend(null); setUpFile(null) }} onFresh={() => { clearAll(); setSend(null); setUpFile(null) }} onSent={onSent} />}
  </>)
}

// crop: the whole picture with a frame; drag the frame or its corners
function CropSheet({ o, onApply, onClose }) {
  const t = useT()
  const [c, setC] = useState(o.crop), box = useRef(null), d = useRef(null)
  const [full] = useState(() => o.orig.toDataURL(o.type, 0.85))
  function down(e, q) {
    e.stopPropagation(); e.preventDefault()
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch {}
    d.current = { q, x: e.clientX, y: e.clientY, c: { ...c }, id: e.pointerId }
  }
  function move(e) {
    const s = d.current; if (!s || s.id !== e.pointerId) return
    const r = box.current.getBoundingClientRect(), dx = (e.clientX - s.x) / r.width, dy = (e.clientY - s.y) / r.height, m = 0.08, o0 = s.c
    let { x, y, w, h } = o0
    if (s.q === 'mv') { x = Math.min(Math.max(o0.x + dx, 0), 1 - w); y = Math.min(Math.max(o0.y + dy, 0), 1 - h) }
    else {
      if (s.q.includes('l')) { x = Math.min(Math.max(o0.x + dx, 0), o0.x + o0.w - m); w = o0.x + o0.w - x }
      if (s.q.includes('r')) w = Math.min(Math.max(o0.w + dx, m), 1 - o0.x)
      if (s.q.includes('t')) { y = Math.min(Math.max(o0.y + dy, 0), o0.y + o0.h - m); h = o0.y + o0.h - y }
      if (s.q.includes('b')) h = Math.min(Math.max(o0.h + dy, m), 1 - o0.y)
    }
    setC({ x, y, w, h })
  }
  const up = e => { if (d.current?.id === e.pointerId) d.current = null }
  const pc = v => (v * 100) + '%'
  return <Sheet title={t('Crop picture', 'ตัดขอบรูป')} onClose={onClose}>
    <div className="wscrop">
      <div ref={box} className="wscropbox">
        <img src={full} alt="" draggable={false} />
        <div className="wscropf" style={{ left: pc(c.x), top: pc(c.y), width: pc(c.w), height: pc(c.h) }}
          onPointerDown={e => down(e, 'mv')} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          {['tl', 'tr', 'bl', 'br'].map(q => <span key={q} className={'wsh ' + q} onPointerDown={e => down(e, q)} />)}
        </div>
      </div>
    </div>
    <div className="row2" style={{ marginTop: 12 }}>
      <button className="btn" onClick={() => setC({ x: 0, y: 0, w: 1, h: 1 })}>{t('Reset', 'คืนรูปเต็ม')}</button>
      <button className="btn primary" onClick={() => onApply(c)}><Icon name="check" />{t('Use this crop', 'ใช้ขนาดนี้')}</button>
    </div>
  </Sheet>
}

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

function SendSheet({ ws, fi, base, build, file, count, onClose, onFresh, onSent }) {
  const t = useT()
  const [kind, setKind] = useState(ws.mode === 'person' ? 'person' : 'group'), [name, setName] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [done, setDone] = useState(null), [pct, setPct] = useState(null)
  useEffect(() => { try { const s = JSON.parse(localStorage.getItem(NAME) || 'null'); if (s?.name) { setName(s.name); if (ws.mode === 'both' && s.kind) setKind(s.kind) } } catch {} }, []) // eslint-disable-line
  async function go() {
    if (!name.trim()) return setErr(kind === 'group' ? t('Type the group name', 'กรอกชื่อกลุ่มก่อน') : t('Type your name', 'กรอกชื่อก่อน'))
    setBusy(true); setErr(''); setPct(null)
    try {
      const blob = file || await build()
      const sent = await sendBlob({ ws, fi, name: name.trim(), kind, blob, onPct: setPct, t })
      try { localStorage.setItem(NAME, JSON.stringify({ name: name.trim(), kind })) } catch {}
      setDone(sent); onSent && onSent()
    } catch (e) { setErr(e.message) } finally { setBusy(false); setPct(null) }
  }
  if (done) return <Sheet title={t('Sent', 'ส่งแล้ว')} onClose={onClose}>
    <div className="wsdone"><span className="ok"><Icon name="check" size={30} /></span><div className="wsfn">{done}</div>
      <div className="hint">{t('You can send again. Each send is kept as a new file.', 'ส่งซ้ำได้ ระบบจะเก็บเป็นไฟล์ใหม่ ไม่ทับของเดิม')}</div></div>
    <div className="row2" style={{ marginTop: 12 }}><button className="btn" onClick={onClose}>{t('Keep editing', 'แก้ต่อแล้วส่งอีก')}</button><button className="btn primary" onClick={onFresh}>{t('Start a fresh sheet', 'เริ่มใบใหม่')}</button></div>
  </Sheet>
  return <Sheet title={t('Send worksheet', 'ส่งใบงาน')} onClose={() => !busy && onClose()}>
    {file && <div className="wsup"><Icon name="file" /><div><b>{file.name}</b><small>{(file.size / 1048576).toFixed(1)} MB · {t('written in another app', 'ไฟล์ที่เขียนจากแอปอื่น')}</small></div></div>}
    {!file && !count && <div className="warn" style={{ marginBottom: 10 }}>{t('Nothing written yet. Send anyway?', 'ยังไม่ได้เขียนอะไรเลย จะส่งเลยไหม')}</div>}
    {ws.mode === 'both' && <div className="field"><label>{t('Sending as', 'ส่งในนาม')}</label>
      <div className="seg">{[['group', t('Group', 'กลุ่ม')], ['person', t('Individual', 'รายคน')]].map(([k, l]) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{l}</button>)}</div></div>}
    <div className="field"><label htmlFor="wsname">{kind === 'group' ? t('Group name', 'ชื่อกลุ่ม') : t('Your name', 'ชื่อของคุณ')}</label>
      <input id="wsname" maxLength={40} value={name} onChange={e => setName(e.target.value)} placeholder={kind === 'group' ? t('e.g. Group 3', 'เช่น กลุ่ม 3') : t('e.g. Fern', 'เช่น สมหญิง')} onKeyDown={e => e.key === 'Enter' && go()} /></div>
    <div className="field"><label>{t('File name', 'ชื่อไฟล์ที่จะบันทึก')}</label><div className="wsfn">{fileNameFor(base, name)}</div></div>
    {err && <div className="err">{err}</div>}
    <button className="btn primary block" onClick={go} disabled={busy}>{busy ? <Spin /> : <Icon name="send" />}{busy ? t('Sending…', 'กำลังส่ง…') + (pct != null ? ` ${pct}%` : '') : t('Send', 'ส่ง')}</button>
  </Sheet>
}
