'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useT } from '@/components/Lang'
import { Spin } from '@/components/Spin'

const fmt = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
export default function Presenter({ title, src, openUrl, isPdf, back }) {
  const t = useT()
  const box = useRef(null)
  const [sec, setSec] = useState(0), [run, setRun] = useState(false), [laser, setLaser] = useState(false), [pos, setPos] = useState({ x: -50, y: -50 })
  const [saved, setSaved] = useState(false), [saving, setSaving] = useState(false), [msg, setMsg] = useState('')
  useEffect(() => { if (!run) return; const t = setInterval(() => setSec(s => s + 1), 1000); return () => clearInterval(t) }, [run])
  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
    if (isPdf && 'caches' in window) caches.open('ja-slides-v1').then(c => c.match(src)).then(r => setSaved(!!r))
  }, [src, isPdf])
  async function save() {
    setSaving(true)
    try { const c = await caches.open('ja-slides-v1'); await c.add(src); setSaved(true); setMsg(t('Saved on this device. It will open without internet.', 'บันทึกในเครื่องแล้ว เปิดได้โดยไม่ต้องใช้อินเทอร์เน็ต')) } catch { setMsg(t('Could not save this file.', 'บันทึกไฟล์ไม่สำเร็จ')) } finally { setSaving(false) }
  }
  const full = () => (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen())
  const move = e => { const p = e.touches ? e.touches[0] : e; setPos({ x: p.clientX, y: p.clientY }) }
  if (!src) return <div className="wrap"><div className="empty">{t('This link cannot be shown here.', 'ลิงก์นี้แสดงที่นี่ไม่ได้')} <a href={openUrl} target="_blank" rel="noreferrer">{t('Open it directly', 'เปิดโดยตรง')}</a></div></div>
  return (
    <div ref={box} style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#000' }}>
      <div className="row" style={{ background: '#14161b', color: '#fff', padding: '6px 12px', flexWrap: 'nowrap', gap: 10 }}>
        <Link href={back} style={{ color: '#fff', flex: '0 0 auto' }}>{t('Back', 'กลับ')}</Link>
        <span style={{ flex: 3, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{title}</span>
        {msg && <span style={{ flex: 3, fontSize: 12 }}>{msg}</span>}
        <b style={{ flex: '0 0 auto', fontVariantNumeric: 'tabular-nums' }}>{fmt(sec)}</b>
        <button className="btn ghost" onClick={() => setRun(r => !r)}>{run ? t('Pause', 'หยุด') : t('Timer', 'จับเวลา')}</button>
        {sec > 0 && <button className="btn ghost" onClick={() => { setSec(0); setRun(false) }}>{t('Reset', 'รีเซ็ต')}</button>}
        <button className="btn ghost" onClick={() => setLaser(l => !l)}>{laser ? t('Pointer on', 'ปิดตัวชี้') : t('Pointer', 'ตัวชี้')}</button>
        {isPdf && <button className="btn ghost" onClick={save} disabled={saved || saving}>{saving && <Spin />}{saved ? t('Saved offline', 'บันทึกออฟไลน์แล้ว') : t('Save offline', 'บันทึกออฟไลน์')}</button>}
        <button className="btn" onClick={full}>{t('Full screen', 'เต็มจอ')}</button>
      </div>
      <div style={{ position: 'relative', flex: 1 }}>
        <iframe src={src} title={title} allowFullScreen style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }} />
        {laser && <div onMouseMove={move} onTouchMove={move} onTouchStart={move} style={{ position: 'absolute', inset: 0, cursor: 'none', touchAction: 'none' }}>
          <div style={{ position: 'fixed', left: pos.x - 10, top: pos.y - 10, width: 20, height: 20, borderRadius: 99, background: 'rgba(230,30,30,.85)', boxShadow: '0 0 14px 6px rgba(230,30,30,.5)', pointerEvents: 'none' }} />
        </div>}
      </div>
    </div>
  )
}
