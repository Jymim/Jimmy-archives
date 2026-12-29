'use client'
import { useState } from 'react'
import Sheet from '../Sheet'
import Icon from '../Icon'
import { Spin } from '../Spin'
import { toast } from '@/lib/toast'
export const Brand = () => <div className="ebrand"><img src="/exam/cats/logo.webp" alt="" width="420" height="249" /><span>Jimmy Archives</span></div>
export const Cat = ({ n, w, className = '' }) => <img className={'cat ' + className} src={`/exam/cats/${n}.webp`} width={w} alt="" />
// Button that spins and locks until its work is done. Errors show at the bottom of the screen.
export function Act({ onClick, icon, children, className = 'btn', ...rest }) {
  const [busy, setBusy] = useState(false)
  const go = async e => { setBusy(true); try { await onClick(e) } catch (x) { console.warn(x); toast(x.shown ? x.message : 'ทำไม่สำเร็จ ลองใหม่อีกครั้ง', 4000) } finally { setBusy(false) } }
  return <button className={className} aria-busy={busy} {...rest} disabled={busy || rest.disabled} onClick={go}>{busy ? <Spin /> : icon && <Icon name={icon} />}{children}</button>
}
// wait: spin until onClick's work is done
export function Tg({ on, label, onClick, wait }) {
  const [busy, setBusy] = useState(false)
  const go = async e => { if (!wait) return onClick(e); setBusy(true); try { await onClick(e) } finally { setBusy(false) } }
  return <button className={'tg' + (on ? ' on' : '') + (busy ? ' busy' : '')} role="switch" aria-checked={!!on} aria-busy={busy} aria-label={label} disabled={busy} onClick={go} />
}
export const Step = ({ v, set, min = 0, max = 20 }) => <span className="stp"><button aria-label="ลด" disabled={v <= min} onClick={() => set(v - 1)}><Icon name="minus" /></button><b>{v}</b><button aria-label="เพิ่ม" disabled={v >= max} onClick={() => set(v + 1)}><Icon name="plus" /></button></span>
export const Box = ({ children, ...p }) => <Sheet {...p}><div className="exam">{children}</div></Sheet>
export function saveBlob(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
export const safeName = s => s.replace(/[^\wก-๙ .()-]+/g, ' ').replace(/\s+/g, ' ').trim()
