'use client'
import { useSyncExternalStore } from 'react'
import { themeFor } from '@/lib/season'
// Display settings live on this device (localStorage) so the public page needs no login.
const KEY = 'ja_settings'
export const DEFAULTS = { mode: 'auto', accent: '', size: 'm', seasonal: true }
let cache = null
const subs = new Set()
function read() { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return { ...DEFAULTS } } }
export function getSettings() { return (cache ||= read()) }
export function setSettings(patch) {
  cache = { ...getSettings(), ...patch }
  try { localStorage.setItem(KEY, JSON.stringify(cache)) } catch {}
  apply(cache); subs.forEach(f => f())
}
export function apply(s = getSettings()) {
  const r = document.documentElement
  if (s.mode === 'auto') delete r.dataset.theme; else r.dataset.theme = s.mode
  r.style.setProperty('--th', s.accent || '#1d9a5b')
  r.dataset.size = s.size
}
export function liveAccent(x) { document.documentElement.style.setProperty('--th', x || '#1d9a5b') }
export function useSettings() {
  return useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, getSettings, () => DEFAULTS)
}
export const currentSeason = () => themeFor(new Date())
