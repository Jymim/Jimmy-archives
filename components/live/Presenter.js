'use client'
// Presenting a lecture: PDF drawn page by page (laser pointer, page buttons, thumbnails, timer, offline copy),
// Google Slides / Canva shown inside (their own buttons move the slides; laser on top).
import { useCallback, useEffect, useRef, useState } from 'react'
import Icon from '../Icon'
import { Spin } from '../Spin'
import { useT } from '../Lang'
import { openPdf, drawPage, savedOffline, saveOffline } from '@/lib/pdf'
import { embedFor } from '@/lib/db'
import { toast } from '@/lib/toast'
import QR from '../QR'

const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

function Laser({ on, children, className }) {
  const box = useRef(null), [p, setP] = useState(null)
  const move = e => { if (!on) return; const r = box.current.getBoundingClientRect(); setP({ x: e.clientX - r.left, y: e.clientY - r.top }) }
  return (
    <div ref={box} className={className} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setP(null)} style={on ? { cursor: 'none', touchAction: 'none' } : undefined}>
      {children}
      {on && <div style={{ position: 'absolute', inset: 0, zIndex: 2 }} />}
      {on && p && <i className="laser" style={{ left: p.x, top: p.y }} />}
    </div>
  )
}

function Thumb({ pdf, n, on, onClick }) {
  const c = useRef(null)
  useEffect(() => { let live = true; const h = setTimeout(() => { if (live && c.current) drawPage(pdf, n, c.current, 100).catch(() => {}) }, n * 60); return () => { live = false; clearTimeout(h) } }, [pdf, n])
  return <button className={on ? 'on' : ''} onClick={onClick} aria-label={`${n}`}><canvas ref={c} /><span>{n}</span></button>
}

// QR in the top-right corner: audience scans it to open this lecture's folder and download the files
function QrFloat({ url, onBig }) {
  const t = useT()
  return <button className="qrfloat" onClick={onBig} aria-label={t('Enlarge QR', 'ขยาย QR')}><QR text={url} size={170} /><b>{t('Scan to download', 'สแกนโหลดเอกสาร')}</b></button>
}
function QrBig({ url, onClose }) {
  const t = useT()
  return <div className="qrbig" role="dialog" onClick={onClose}><QR text={url} size={480} /><h3>{t('Scan to download this lecture\'s files', 'สแกนเพื่อโหลดเอกสาร lecture นี้')}</h3><p>{url.replace(/^https?:\/\//, '')}</p><p>{t('Tap anywhere to close', 'แตะที่ไหนก็ได้เพื่อย่อกลับ')}</p></div>
}

export default function Presenter({ item, lecZone, onQuiz }) {
  const t = useT()
  // QR opens the lecture page, so it follows the lecture (a hidden slide file can still show it)
  const canQr = (lecZone || item.zone) !== 'private'
  const [qr, setQr] = useState(false), [qrBig, setQrBig] = useState(false), [qrUrl, setQrUrl] = useState('')
  useEffect(() => {
    const p = item.parent && !['top', 'public', 'private'].includes(item.parent) ? `?f=${item.parent}` : ''
    setQrUrl(`${location.origin}/lectures${p}`)
  }, [item.parent])
  useEffect(() => { if (!canQr) { setQr(false); setQrBig(false) } }, [canQr])
  const toggleQr = () => { setQr(v => !v); setQrBig(false) }
  const isPdf = item.type === 'pdf' && item.driveId
  const [pdf, setPdf] = useState(null), [err, setErr] = useState(''), [page, setPage] = useState(1)
  const [laser, setLaser] = useState(false), [fs, setFs] = useState(false), [idle, setIdle] = useState(false)
  const [sec, setSec] = useState(0), [run, setRun] = useState(false), [saved, setSaved] = useState(false), [saving, setSaving] = useState(false)
  const small = useRef(null), big = useRef(null), stageBox = useRef(null), fsBox = useRef(null)
  const n = pdf?.numPages || 0

  useEffect(() => {
    setPdf(null); setErr(''); setPage(1)
    if (!isPdf) return
    let live = true
    savedOffline(item.driveId).then(v => live && setSaved(v))
    openPdf(item.driveId).then(p => live && setPdf(p)).catch(e => live && setErr(e.message || 'PDF'))
    return () => { live = false }
  }, [item.id, item.driveId, isPdf])
  useEffect(() => { if (!run) return; const h = setInterval(() => setSec(s => s + 1), 1000); return () => clearInterval(h) }, [run])
  // draw the current page (inline, and full screen when open)
  useEffect(() => {
    if (!pdf) return
    if (small.current && stageBox.current) drawPage(pdf, page, small.current, stageBox.current.clientWidth).catch(() => {})
    if (fs && big.current && fsBox.current) drawPage(pdf, page, big.current, fsBox.current.clientWidth, fsBox.current.clientHeight).catch(() => {})
    if (pdf && page < pdf.numPages) pdf.getPage(page + 1).catch(() => {}) // warm the next page
  }, [pdf, page, fs])
  useEffect(() => { if (!pdf) return; const r = () => setPage(p => p); addEventListener('resize', r); return () => removeEventListener('resize', r) }, [pdf])

  const go = useCallback(d => setPage(p => Math.max(1, Math.min(n || 1, p + d))), [n])
  useEffect(() => {
    if (!fs) return
    const k = e => {
      if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); go(1) }
      else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); go(-1) }
      else if (e.key === 'l' || e.key === 'L') setLaser(v => !v)
      else if (e.key === 'Escape') { if (qrBig) setQrBig(false); else exitFs() }
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [fs, go, qrBig]) // eslint-disable-line
  // hide the buttons after 2.5 s without moving
  useEffect(() => {
    if (!fs) return
    let h; const wake = () => { setIdle(false); clearTimeout(h); h = setTimeout(() => setIdle(true), 2500) }
    wake(); addEventListener('pointermove', wake); addEventListener('pointerdown', wake)
    return () => { clearTimeout(h); removeEventListener('pointermove', wake); removeEventListener('pointerdown', wake) }
  }, [fs])
  function enterFs() { setFs(true); if (!run && sec === 0) setRun(true); setTimeout(() => fsBox.current?.parentElement?.requestFullscreen?.().catch(() => {}), 0) }
  function exitFs() { setFs(false); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}) }
  useEffect(() => { const h = () => { if (!document.fullscreenElement) setFs(false) }; document.addEventListener('fullscreenchange', h); return () => document.removeEventListener('fullscreenchange', h) }, [])
  async function keep() {
    setSaving(true)
    try { await saveOffline(item.driveId); setSaved(true); toast(t('Saved on this device. It opens without internet.', 'เก็บสไลด์ไว้ในเครื่องแล้ว เปิดได้แม้ไม่มีเน็ต')) } catch (e) { toast(e.message) } finally { setSaving(false) }
  }
  const embed = !isPdf ? embedFor(item) : null
  const stageInner = isPdf
    ? (err ? <div className="empty">{err}</div> : !pdf ? <div className="empty"><span className="spin" /></div> : <canvas ref={small} />)
    : <iframe src={embed} title={item.name} allow="fullscreen" allowFullScreen />
  return (<>
    <div ref={stageBox} style={{ position: 'relative' }}><Laser on={laser && !fs} className="stage">{stageInner}</Laser>{qr && !fs && qrUrl && <QrFloat url={qrUrl} onBig={() => setQrBig(true)} />}</div>
    <div className="slidebar">
      {isPdf && <><button className="icb" onClick={() => go(-1)} disabled={page <= 1} aria-label={t('Previous slide', 'สไลด์ก่อน')}><Icon name="back" /></button>
        <span className="n">{page} / {n || '–'}</span>
        <button className="icb" onClick={() => go(1)} disabled={page >= n} aria-label={t('Next slide', 'สไลด์ถัดไป')}><Icon name="chevron" /></button></>}
      <button className={'icb' + (laser ? ' on' : '')} onClick={() => setLaser(v => !v)} aria-label="Laser pointer" aria-pressed={laser}><Icon name="laser" /></button>
      {canQr && <button className={'icb' + (qr ? ' on' : '')} onClick={toggleQr} aria-label={t('QR to download files', 'QR โหลดเอกสาร')} aria-pressed={qr}><Icon name="qr" /></button>}
      <button className="btn sm" onClick={() => setRun(r => !r)}><Icon name={run ? 'pause' : 'clock'} />{fmt(sec)}</button>
      <span style={{ flex: 1 }} />
      {isPdf && <button className="btn sm" onClick={keep} disabled={saving || saved}>{saving ? <Spin /> : <Icon name={saved ? 'check' : 'offline'} />}{saved ? t('Saved offline', 'เก็บไว้ในเครื่องแล้ว') : t('Save offline', 'เก็บไว้ใช้ offline')}</button>}
      <button className="btn sm primary" onClick={enterFs} disabled={isPdf && !pdf}><Icon name="full" />{t('Full screen', 'เต็มจอ')}</button>
    </div>
    {pdf && n > 1 && <div className="thumbs">{Array.from({ length: n }, (_, k) => <Thumb key={k} pdf={pdf} n={k + 1} on={page === k + 1} onClick={() => setPage(k + 1)} />)}</div>}
    {fs && <div className={'fs' + (idle ? ' idle' : '')} role="dialog" aria-label={t('Presenting', 'นำเสนอเต็มจอ')}>
      <div className="fstage" ref={fsBox}>
        <Laser on={laser} className="fstage-in" >{isPdf ? <canvas ref={big} /> : <iframe src={embed} title={item.name} allow="fullscreen" />}</Laser>
        {qr && qrUrl && <QrFloat url={qrUrl} onBig={() => setQrBig(true)} />}
        {isPdf && !laser && <><button className="tap l" aria-label={t('Previous', 'ก่อนหน้า')} onClick={() => go(-1)} /><button className="tap r" aria-label={t('Next', 'ถัดไป')} onClick={() => go(1)} /></>}
      </div>
      <div className="ctl">
        {isPdf && <><button onClick={() => go(-1)} aria-label={t('Previous slide', 'สไลด์ก่อน')}><Icon name="back" /></button><span className="n">{page} / {n}</span><button onClick={() => go(1)} aria-label={t('Next slide', 'สไลด์ถัดไป')}><Icon name="chevron" /></button></>}
        <button className={laser ? 'on' : ''} onClick={() => setLaser(v => !v)}><Icon name="laser" />Laser</button>
        {canQr && <button className={qr ? 'on' : ''} onClick={toggleQr} aria-pressed={qr}><Icon name="qr" />QR</button>}
        <button onClick={() => setRun(r => !r)} aria-label={t('Timer', 'จับเวลา')}><Icon name={run ? 'pause' : 'play'} /></button><span className="tm">{fmt(sec)}</span>
        {onQuiz && <button onClick={() => { exitFs(); onQuiz() }}><Icon name="quiz" />Quiz</button>}
        <button onClick={exitFs}><Icon name="x" />{t('Exit', 'ออก')}</button>
      </div>
      {qrBig && <QrBig url={qrUrl} onClose={() => setQrBig(false)} />}
    </div>}
    {qrBig && !fs && <QrBig url={qrUrl} onClose={() => setQrBig(false)} />}
  </>)
}
