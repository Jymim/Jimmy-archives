'use client'
// Admin, Live page: worksheet card under the slides. Tick one or more PDFs of this lecture → open → QR for students →
// copies arrive in a gallery → tap one to show it full screen and write on it (the writing is only on screen, never saved).
import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Icon from '../Icon'
import { Spin } from '../Spin'
import { useT } from '../Lang'
import QR from '../QR'
import { useDocLive } from '@/lib/game'
import { openWorksheet, closeWorksheet, sessionsOf, srcsOf, watchWsFiles, ensureWsDir } from '@/lib/worksheet'
import { listWorksheet, fileBlob, trashFile, folderUrl } from '@/lib/drive'
import { openPdfData, drawPage } from '@/lib/pdf'
import { toast } from '@/lib/toast'

const BIG = 3_500_000 // a worksheet bigger than this may not reach phones (Vercel limit 4.5 MB)
const blobs = new Map()
const pdfOf = id => { if (!blobs.has(id)) blobs.set(id, fileBlob(id).then(b => b.arrayBuffer()).then(d => openPdfData(d)).catch(e => { blobs.delete(id); throw e })); return blobs.get(id) }
const hm = iso => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }
const whoOf = f => f.appProperties?.who || f.name

function Thumb({ f }) {
  const c = useRef(null), [err, setErr] = useState(false)
  useEffect(() => { let live = true; pdfOf(f.id).then(p => live && c.current && drawPage(p, 1, c.current, 180)).catch(() => live && setErr(true)); return () => { live = false } }, [f.id])
  return <div className="wsth-img">{err ? <Icon name="file" /> : <canvas ref={c} />}</div>
}

export default function WorksheetCard({ lec, items }) {
  const t = useT()
  const home = items.find(x => x.id === lec.parent) || null
  const group = home ? items.find(x => x.id === home.parent) : null
  const lecId = home?.id || lec.parent || lec.id
  // only the worksheets added in the lecture's "Worksheets" section (File manager)
  const [pdfs, setPdfs] = useState(null)
  useEffect(() => home ? watchWsFiles(home.id, setPdfs, () => setPdfs([])) : setPdfs([]), [home?.id]) // eslint-disable-line
  const [pick, setPick] = useState([]), [mode, setMode] = useState('both'), [busy, setBusy] = useState(''), [big, setBig] = useState(false)
  const [past, setPast] = useState(null), [files, setFiles] = useState(null), [view, setView] = useState(-1), [loading, setLoading] = useState(false), [only, setOnly] = useState('all')
  const liveCfg = useDocLive(['config', 'worksheet'])
  const active = useDocLive(liveCfg?.wsId ? ['worksheets', liveCfg.wsId] : null)
  const loadPast = useCallback(() => sessionsOf(lecId).then(setPast).catch(() => setPast([])), [lecId])
  useEffect(() => { loadPast() }, [loadPast, active?.id, active?.open])
  // the session open now for this lecture, else the latest one (past is read again after open/close, so the card never waits on a stale listener)
  const ws = (active && active.open && active.lec === lecId ? active : null) || past?.[0] || null
  useEffect(() => { if (pdfs?.length === 1) setPick([pdfs[0].id]) }, [pdfs?.length]) // eslint-disable-line
  const chosen = (pdfs || []).filter(x => pick.includes(x.id))
  const srcs = srcsOf(ws)
  const label = f => srcs[Number(f.appProperties?.f || 0)]?.title || ''
  const toggle = id => setPick(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id])

  const refresh = useCallback(async quiet => {
    if (!ws) return
    if (!quiet) setLoading(true)
    try { setFiles(await listWorksheet(ws.folder, ws.id)) } catch (e) { if (!quiet) toast(e.message) } finally { setLoading(false) }
  }, [ws?.id, ws?.folder]) // eslint-disable-line
  useEffect(() => { setFiles(null); if (ws) refresh() }, [ws?.id]) // eslint-disable-line
  // while open, check Drive for new copies every 5 seconds (only when this tab is in view)
  useEffect(() => {
    if (!ws?.open) return
    const h = setInterval(() => { if (document.visibilityState === 'visible') refresh(true) }, 5000)
    return () => clearInterval(h)
  }, [ws?.id, ws?.open, refresh])

  async function start() {
    if (!chosen.length) return
    setBusy('open')
    try {
      const dir = await ensureWsDir(home, group?.role === 'group' ? group : null)
      await openWorksheet({ files: chosen, lecId, folderName: dir.name, folder: dir.sub, mode })
      await loadPast()
      setOnly('all')
      toast(t('Worksheet is open. Students can scan the QR.', 'เปิดรับใบงานแล้ว ให้น้องสแกน QR ได้เลย'))
      if (chosen.some(x => x.size > BIG)) toast(t('A worksheet PDF is large; some phones may not be able to send it. A smaller PDF works better.', 'มีไฟล์ใบงานที่ใหญ่ น้องบางคนอาจส่งไม่ได้ ลองบีบอัด PDF ให้เล็กลง'), 5000)
    } catch (e) { toast(e.message) } finally { setBusy('') }
  }
  async function stop() {
    setBusy('close')
    try { await closeWorksheet(ws.id); await loadPast(); toast(t('Worksheet closed. The copies stay in Drive.', 'ปิดรับใบงานแล้ว ไฟล์ที่ส่งมายังเก็บอยู่ใน Drive')) } catch (e) { toast(e.message) } finally { setBusy('') }
  }
  async function remove(f) {
    await trashFile(f.id)
    blobs.delete(f.id)
    setFiles(fs => (fs || []).filter(x => x.id !== f.id))
    toast(t('Moved to the Drive trash (restorable for 30 days)', 'ย้ายไปถังขยะใน Drive แล้ว (กู้คืนได้ 30 วัน)'))
  }
  const shown = (files || []).filter(f => only === 'all' || (f.appProperties?.f || '0') === only)
  const url = ws?.open && typeof location !== 'undefined' ? `${location.origin}/sheet?ws=${ws.id}` : ''
  const modeLabel = m => m === 'group' ? t('Groups only', 'รายกลุ่ม') : m === 'person' ? t('Individuals only', 'รายคน') : t('Group or individual', 'ได้ทั้งกลุ่มและรายคน')

  return (<>
    <div className="sec"><b>{t('Worksheet', 'ใบงาน')}</b><span>{t('Students write on a copy; the original is not changed', 'น้องเขียนบนสำเนา ไฟล์ต้นฉบับไม่ถูกแก้')}</span></div>
    <div className="card">
      {!ws?.open && pdfs === null ? <div className="empty"><span className="spin" /></div>
        : !ws?.open && !pdfs.length ? <div className="mutbox" style={{ margin: 0 }}><Icon name="sheet" /><span>{t('No worksheets in this lecture yet. Add them on the lecture page in File manager (Worksheets).', 'ยังไม่มีใบงานใน lecture นี้ เพิ่มได้ที่หน้า lecture ในคลังไฟล์ (ส่วน "ใบงาน")')}{home && <> <Link href={`/files?l=${home.id}`}>{t('Open', 'ไปที่หน้า lecture')}</Link></>}</span></div>
        : ws?.open ? <div className="wsopen">
          <button className="wsqr" onClick={() => setBig(true)} aria-label={t('Enlarge QR', 'ขยาย QR')}><QR text={url} size={150} /></button>
          <div style={{ flex: 1, minWidth: 180 }}>
            <span className="badge ok"><span className="live" style={{ marginRight: 2 }} />{t('Receiving', 'กำลังรับใบงาน')}</span>
            <div style={{ marginTop: 6 }}>{srcs.map((x, k) => <div key={k} style={{ fontWeight: 700, wordBreak: 'break-word' }}>{x.title}</div>)}</div>
            <div className="hint">{modeLabel(ws.mode)}</div>
            <div className="wscount"><b>{files ? files.length : '–'}</b> {t('sent', 'ฉบับ')}</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
              <button className="btn sm" onClick={() => setBig(true)}><Icon name="full" />{t('Show QR big', 'QR เต็มจอ')}</button>
              <button className="btn sm danger" onClick={stop} disabled={!!busy}>{busy === 'close' ? <Spin /> : <Icon name="stop" />}{t('Stop receiving', 'ปิดรับ')}</button>
            </div>
          </div>
        </div>
        : <>
          <div className="field"><label>{t('Worksheets of this lecture (tick one or more)', 'เลือกใบงานจากส่วน "ใบงาน" ของ lecture นี้ (เลือกได้หลายใบ)')}</label>
            <div className="wspick">{pdfs.map(p => <label key={p.id} className={pick.includes(p.id) ? 'on' : ''}>
              <input type="checkbox" checked={pick.includes(p.id)} onChange={() => toggle(p.id)} /><span className="box"><Icon name="check" size={16} /></span><span className="nm">{p.name}</span></label>)}</div></div>
          <div className="field"><label>{t('Sent as', 'ส่งแบบ')}</label>
            <div className="seg">{['both', 'group', 'person'].map(m => <button key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>{modeLabel(m)}</button>)}</div></div>
          <button className="btn primary block" onClick={start} disabled={!!busy || !chosen.length}>{busy === 'open' ? <Spin /> : <Icon name="play" />}{chosen.length > 1 ? t(`Open ${chosen.length} worksheets for students`, `เปิดรับใบงาน ${chosen.length} ใบ`) : t('Open for students', 'เปิดรับใบงาน')}</button>
        </>}
      {ws && <>
        <div className="wsgh"><b>{ws.open ? t('Copies sent in', 'ใบงานที่ส่งเข้ามา') : t('Last session', 'รอบล่าสุด')}{!ws.open && <small> · {srcs.map(x => x.title).join(', ')}</small>}</b>
          <button className="icb" onClick={() => refresh()} disabled={loading} aria-label={t('Refresh', 'รีเฟรช')}>{loading ? <Spin /> : <Icon name="sync" />}</button>
          <a className="icb" href={folderUrl(ws.folder)} target="_blank" rel="noreferrer" aria-label={t('Open the folder in Drive', 'เปิดโฟลเดอร์ใน Drive')}><Icon name="drive" /></a></div>
        {files === null ? <div className="empty"><span className="spin" /></div>
          : !files.length ? <div className="empty">{ws.open ? t('Waiting for the first worksheet…', 'รอใบงานฉบับแรก…') : t('No worksheets were sent', 'ไม่มีใบงานส่งเข้ามา')}</div>
          : <>{srcs.length > 1 && <div className="chips wsflt">{[['all', t('All', 'ทั้งหมด')], ...srcs.map((x, k) => [String(k), x.title.replace(/\.pdf$/i, '')])].map(([k, l]) =>
            <button key={k} className={only === k ? 'on' : ''} onClick={() => setOnly(k)}>{l} ({k === 'all' ? files.length : files.filter(f => (f.appProperties?.f || '0') === k).length})</button>)}</div>}
          <div className="wsgal">{shown.slice().reverse().map(f => <button key={f.id} className="wsth" onClick={() => setView(shown.indexOf(f))}>
            <Thumb f={f} /><b>{whoOf(f)}</b>{srcs.length > 1 && <small className="wsof">{label(f)}</small>}<small>{f.appProperties?.kind === 'person' ? t('Individual', 'รายคน') : t('Group', 'กลุ่ม')} · {hm(f.createdTime)}</small></button>)}</div></>}
      </>}
    </div>
    {big && url && <div className="qrbig" role="dialog" onClick={() => setBig(false)}><QR text={url} size={480} /><h3>{t('Scan to open the worksheet', 'สแกนเพื่อเปิดใบงาน')}</h3><p>{srcs.map(x => x.title).join(' · ')}</p><p>{t('Tap anywhere to close', 'แตะที่ไหนก็ได้เพื่อย่อกลับ')}</p></div>}
    {view >= 0 && shown[view] && <SheetViewer files={shown} label={srcs.length > 1 ? label : null} i={view} setI={setView} onClose={() => setView(-1)} onDelete={remove} />}
  </>)
}

// one copy at a time, full screen, pages one under another; pen / highlighter drawn only on the screen
function Page({ pdf, n, fit, tool }) {
  const base = useRef(null), ink = useRef(null), box = useRef(null)
  useEffect(() => {
    let live = true
    const draw = async () => {
      const el = box.current; if (!el) return
      const pg = await pdf.getPage(n), v = pg.getViewport({ scale: 1 })
      const w = Math.min(fit.w, fit.h * v.width / v.height)
      await drawPage(pdf, n, base.current, w)
      if (!live) return
      const c = ink.current, dpr = Math.min(window.devicePixelRatio || 1, 2)
      c.width = Math.round(w * dpr); c.height = Math.round(w * v.height / v.width * dpr)
      el.style.width = w + 'px'
    }
    draw().catch(() => {})
    return () => { live = false }
  }, [pdf, n, fit.w, fit.h])
  useEffect(() => {
    const c = ink.current; if (!c) return
    let d = null
    const pt = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height] }
    const down = e => { d = pt(e); c.setPointerCapture(e.pointerId) }
    const move = e => {
      if (!d) return
      const x = c.getContext('2d'), p = pt(e), k = c.width / 600
      x.lineCap = x.lineJoin = 'round'
      if (tool.current === 'hl') { x.strokeStyle = 'rgba(255,214,0,.35)'; x.lineWidth = 16 * k } else { x.strokeStyle = tool.current; x.lineWidth = 3 * k }
      x.beginPath(); x.moveTo(...d); x.lineTo(...p); x.stroke(); d = p
    }
    const up = () => { d = null }
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up)
    c.clearInk = () => c.getContext('2d').clearRect(0, 0, c.width, c.height)
    return () => { c.removeEventListener('pointerdown', down); c.removeEventListener('pointermove', move); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up) }
  }, [tool])
  return <div className="wsvpage" ref={box}><canvas ref={base} /><canvas ref={ink} className="ink" /></div>
}

function SheetViewer({ files, label, i, setI, onClose, onDelete }) {
  const t = useT(), f = files[i]
  const [pdf, setPdf] = useState(null), [err, setErr] = useState(''), [col, setCol] = useState('#ff3b30'), [fit, setFit] = useState({ w: 800, h: 600 }), [del, setDel] = useState(0), [gen, setGen] = useState(0)
  const tool = useRef(col), stage = useRef(null)
  tool.current = col
  useEffect(() => { setPdf(null); setErr(''); setDel(0); let live = true; pdfOf(f.id).then(p => live && setPdf(p)).catch(e => live && setErr(e.message)); return () => { live = false } }, [f.id])
  useEffect(() => {
    const m = () => { const el = stage.current; if (el) setFit({ w: el.clientWidth - 16, h: el.clientHeight - 16 }) }
    m(); addEventListener('resize', m); return () => removeEventListener('resize', m)
  }, [])
  useEffect(() => { document.documentElement.requestFullscreen?.().catch(() => {}); return () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}) } }, [])
  const go = d => setI((i + d + files.length) % files.length)
  useEffect(() => {
    const k = e => { if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'Escape') onClose() }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }) // eslint-disable-line
  async function delNow() {
    if (del !== 1) return setDel(1)
    setDel(2)
    try { await onDelete(f); if (files.length <= 1) onClose(); else setI(Math.max(0, Math.min(i, files.length - 2))) } catch (e) { toast(e.message); setDel(0) }
  }
  const pens = [['#ff3b30', t('Red pen', 'ปากกาแดง')], ['#2f7bff', t('Blue pen', 'ปากกาน้ำเงิน')], ['hl', t('Highlighter', 'ไฮไลต์')]]
  return (
    <div className="wsv" role="dialog" aria-label={t('Worksheet', 'ใบงาน')}>
      <div className="wsvbar">
        <button onClick={() => go(-1)} aria-label={t('Previous', 'ก่อนหน้า')} disabled={files.length < 2}><Icon name="back" /></button>
        <div className="wsvt"><b>{whoOf(f)}</b><small>{label ? label(f) + ' · ' : ''}{hm(f.createdTime)} · {i + 1} / {files.length}</small></div>
        <button onClick={() => go(1)} aria-label={t('Next', 'ถัดไป')} disabled={files.length < 2}><Icon name="chevron" /></button>
        <span className="sp" />
        {pens.map(([c, l]) => <button key={c} className={col === c ? 'on' : ''} onClick={() => setCol(c)} aria-label={l} aria-pressed={col === c}>{c === 'hl' ? <Icon name="hl" /> : <span className="dot" style={{ background: c }} />}</button>)}
        <button onClick={() => setGen(g => g + 1)} aria-label={t('Clear the writing', 'ล้างที่เขียน')}><Icon name="eraser" /></button>
        <button className={del ? 'warn' : ''} onClick={delNow} disabled={del === 2} aria-label={t('Delete this copy', 'ลบไฟล์นี้')}>{del === 2 ? <Spin /> : <Icon name="trash" />}{del === 1 && t('Confirm delete', 'ยืนยันลบ')}</button>
        <button onClick={onClose} aria-label={t('Close', 'ปิด')}><Icon name="x" /></button>
      </div>
      <div className="wsvstage" ref={stage}>
        {err ? <div className="empty" style={{ color: '#ddd' }}>{err}</div> : !pdf ? <div className="empty"><span className="spin" /></div>
          : Array.from({ length: pdf.numPages }, (_, k) => <Page key={`${f.id}-${k}-${gen}`} pdf={pdf} n={k + 1} fit={fit} tool={tool} />)}
      </div>
    </div>
  )
}
