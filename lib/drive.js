'use client'
// Google Drive straight from the browser (same method as WitOp). Scope drive (full): needed so "Sync from Drive" can see files
// the admin put into Jimmy-archives by hand. Links made before this (drive.file) only see files the app made: `full` tells them apart.
// Folders: Jimmy-archives/public (anyone with the link can view; everything inside inherits it) and Jimmy-archives/private.
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore'

const SCOPE = 'https://www.googleapis.com/auth/drive'
const API = 'https://www.googleapis.com/drive/v3'
const UP = 'https://www.googleapis.com/upload/drive/v3'
const FOLDER = 'application/vnd.google-apps.folder'
const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID
let lang = 'th'
export const setDriveLang = l => { lang = l }
const L = (en, th) => (lang === 'en' ? en : th)

let tok = null, client = null, gisPromise = null, waiting = []
const listeners = new Set()
let user = null, linked = null, roots = null, serverOk = null, refreshing = null, full = false

export const driveConfigured = () => !!CLIENT_ID
export const hasToken = () => !!tok && tok.exp > Date.now() + 60_000
export const isLinked = () => !!linked
export const canLink = () => serverOk === true
export const driveReady = () => hasToken() || !!linked
export const driveFull = () => full
export function onDriveChange(fn) { listeners.add(fn); return () => listeners.delete(fn) }
const emit = () => listeners.forEach(f => f(driveReady()))

try { const s = JSON.parse(sessionStorage.getItem('ja-drive') || 'null'); if (s && s.exp > Date.now() + 60_000) tok = s } catch {}
function setTok(value, secs) { tok = { value, exp: Date.now() + (Number(secs) || 3600) * 1000 }; try { sessionStorage.setItem('ja-drive', JSON.stringify(tok)) } catch {} }
const linkRef = () => import('./firebase').then(({ fb }) => doc(fb().db, 'config', 'drive'))

export async function startDrive(u) {
  user = u || null; linked = null; roots = null
  if (!u) return emit()
  try { const r = await fetch('/api/drive/connect'); serverOk = r.ok && !!(await r.json()).ready } catch { serverOk = false }
  try { const d = await getDoc(await linkRef()); if (d.exists()) { linked = d.data().blob || null; roots = d.data().roots || null; full = !!d.data().full && !!linked } } catch (e) { console.warn('drive link', e) }
  emit()
}

async function refreshFromServer() {
  if (!refreshing) {
    refreshing = (async () => {
      const r = await fetch('/api/drive/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ blob: linked, idToken: await user.getIdToken() }) })
      const j = await r.json().catch(() => ({}))
      if (r.status === 410) { await unlinkDrive(true); throw Object.assign(new Error(L('The Drive link was cancelled. Link it again once in Settings.', 'การเชื่อม Drive ถูกยกเลิก ต้องเชื่อมใหม่ 1 ครั้งที่หน้าตั้งค่า')), { needToken: true }) }
      if (!r.ok || !j.access_token) throw new Error(L('Could not renew the Drive link, try again', 'ต่ออายุการเชื่อม Drive ไม่สำเร็จ ลองใหม่อีกครั้ง'))
      setTok(j.access_token, j.expires_in); emit(); return tok.value
    })().finally(() => { refreshing = null })
  }
  return refreshing
}
async function fresh() {
  if (hasToken()) return tok.value
  if (linked && user) return refreshFromServer()
  return getToken()
}

function loadGis() {
  if (!gisPromise) gisPromise = new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) return resolve()
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true
    s.onload = () => resolve(); s.onerror = () => { gisPromise = null; reject(new Error(L('Could not load the Google connector', 'โหลดตัวเชื่อม Google ไม่ได้'))) }
    document.head.appendChild(s)
  })
  return gisPromise
}
export function warmDrive() { if (CLIENT_ID) loadGis().then(initClient).catch(() => {}) }

// Link once: Google asks for permission one time, then the server renews it by itself. Call straight from a tap.
export function linkDrive() {
  if (!CLIENT_ID) return Promise.reject(new Error(L('NEXT_PUBLIC_GOOGLE_CLIENT_ID is not set in Vercel', 'ยังไม่ได้ใส่ NEXT_PUBLIC_GOOGLE_CLIENT_ID ใน Vercel')))
  if (!user) return Promise.reject(new Error(L('Sign in first', 'ต้องเข้าสู่ระบบก่อน')))
  return new Promise((resolve, reject) => {
    const go = () => {
      const cc = window.google.accounts.oauth2.initCodeClient({
        client_id: CLIENT_ID, scope: SCOPE, ux_mode: 'popup', select_account: false, ...(user.email ? { login_hint: user.email } : {}),
        callback: async r => {
          if (!r?.code) return reject(new Error(L('Google Drive access was not allowed', 'ไม่ได้รับอนุญาตให้ใช้ Google Drive')))
          try {
            const res = await fetch('/api/drive/connect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: r.code, idToken: await user.getIdToken() }) })
            const j = await res.json().catch(() => ({}))
            if (!res.ok) throw new Error(j.error === 'no_refresh_token' ? L('Google did not send a lasting permission, tap Link again', 'Google ไม่ได้ส่งสิทธิ์ถาวรมา ลองกดเชื่อมอีกครั้ง')
              : j.error === 'not_configured' ? L('GOOGLE_CLIENT_SECRET is not set in Vercel', 'ยังไม่ได้ใส่ GOOGLE_CLIENT_SECRET ใน Vercel')
              : L(`Could not link Drive (${j.error || res.status})`, `เชื่อม Drive ไม่สำเร็จ (${j.error || res.status})`))
            full = / https:\/\/www\.googleapis\.com\/auth\/drive( |$)/.test(' ' + (j.scope || '') + ' ')
            await setDoc(await linkRef(), { blob: j.blob, at: Date.now(), full }, { merge: true })
            linked = j.blob; setTok(j.access_token, j.expires_in); emit()
            await ensureRoots()
            resolve(true)
          } catch (e) { reject(e) }
        },
        error_callback: e => reject(new Error(e?.type === 'popup_closed' ? L('The Google window was closed before linking finished', 'ปิดหน้าต่าง Google ก่อนเชื่อมเสร็จ') : L('Could not link Google Drive', 'เชื่อม Google Drive ไม่สำเร็จ'))),
      })
      cc.requestCode()
    }
    if (window.google?.accounts?.oauth2) go(); else loadGis().then(go).catch(reject)
  })
}
export async function unlinkDrive(silent) {
  const had = linked; linked = null; tok = null; full = false
  try { sessionStorage.removeItem('ja-drive') } catch {}
  emit()
  if (user && had) { try { await updateDoc(await linkRef(), { blob: null }) } catch (e) { if (!silent) throw e } }
}
// Fallback when the server link is not set up: a 1-hour pass by tapping.
function initClient() {
  if (client || !window.google?.accounts?.oauth2) return
  client = window.google.accounts.oauth2.initTokenClient({
    client_id: CLIENT_ID, scope: SCOPE,
    callback: r => { const w = waiting; waiting = []; if (r?.access_token) { setTok(r.access_token, r.expires_in); w.forEach(x => x.resolve(tok.value)) } else w.forEach(x => x.reject(new Error(L('Google Drive access was not allowed', 'ไม่ได้รับอนุญาตให้ใช้ Google Drive')))); emit() },
    error_callback: () => { const w = waiting; waiting = []; w.forEach(x => x.reject(new Error(L('Could not link Google Drive', 'เชื่อม Google Drive ไม่สำเร็จ')))); emit() },
  })
}
export function getToken() {
  if (hasToken()) return Promise.resolve(tok.value)
  if (linked && user) return refreshFromServer()
  if (!CLIENT_ID) return Promise.reject(new Error(L('NEXT_PUBLIC_GOOGLE_CLIENT_ID is not set in Vercel', 'ยังไม่ได้ใส่ NEXT_PUBLIC_GOOGLE_CLIENT_ID ใน Vercel')))
  return new Promise((resolve, reject) => {
    waiting.push({ resolve, reject }); if (waiting.length > 1) return
    const go = () => { initClient(); client.requestAccessToken({ prompt: '', ...(user?.email ? { login_hint: user.email } : {}) }) }
    if (client) go(); else loadGis().then(go).catch(e => { const w = waiting; waiting = []; w.forEach(x => x.reject(e)) })
  })
}
function dropToken() { tok = null; try { sessionStorage.removeItem('ja-drive') } catch {} emit() }

async function call(url, opt = {}, retried) {
  const v = await fresh()
  const r = await fetch(url, { ...opt, headers: { Authorization: `Bearer ${v}`, ...(opt.headers || {}) } })
  if (r.status === 401) { dropToken(); if (linked && !retried) return call(url, opt, true); throw Object.assign(new Error(L('Link Google Drive again', 'ต้องเชื่อม Google Drive ใหม่')), { needToken: true }) }
  if (!r.ok) {
    let msg = L(`Drive answered ${r.status}`, `Drive ตอบกลับ ${r.status}`)
    try { const j = await r.json(); if (j?.error?.message) msg += `: ${j.error.message}` } catch {}
    throw Object.assign(new Error(msg), { status: r.status })
  }
  return r
}

// ---------- folders ----------
export async function makeFolder(name, parent) {
  const r = await call(`${API}/files?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: FOLDER, parents: [parent] }) })
  return (await r.json()).id
}
// Jimmy-archives, Jimmy-archives/public (anyone with the link: viewer) and Jimmy-archives/private. Made once, kept in config/drive.
export async function ensureRoots() {
  if (roots?.public && roots?.private) return roots
  const top = await makeFolder('Jimmy-archives', 'root')
  const pub = await makeFolder('public', top)
  const priv = await makeFolder('private', top)
  await call(`${API}/files/${pub}/permissions?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'reader', type: 'anyone' }) })
  roots = { top, public: pub, private: priv }
  await setDoc(await linkRef(), { roots }, { merge: true })
  return roots
}
export const getRoots = () => roots

// everything directly inside a Drive folder (not trashed)
export async function listChildren(folderId) {
  const out = []; let page = ''
  do {
    const ps = new URLSearchParams({ q: `'${folderId}' in parents and trashed = false`, fields: 'nextPageToken,files(id,name,mimeType,size)', pageSize: '1000', ...(page ? { pageToken: page } : {}) })
    const j = await (await call(`${API}/files?${ps}`)).json()
    out.push(...(j.files || [])); page = j.nextPageToken || ''
  } while (page)
  return out
}
export const IS_FOLDER = m => m === FOLDER

// a folder by name inside parent, or null
export async function findFolder(parent, name) {
  const ps = new URLSearchParams({ q: `'${parent}' in parents and trashed = false and mimeType = '${FOLDER}' and name = '${name.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`, fields: 'files(id)', pageSize: '1' })
  const j = await (await call(`${API}/files?${ps}`)).json()
  return j.files?.[0]?.id || null
}
// a folder by name inside parent (made if missing)
export async function folderIn(parent, name) {
  const ps = new URLSearchParams({ q: `'${parent}' in parents and trashed = false and mimeType = '${FOLDER}' and name = '${name.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`, fields: 'files(id)', pageSize: '1' })
  const j = await (await call(`${API}/files?${ps}`)).json()
  return j.files?.[0]?.id || makeFolder(name, parent)
}
// worksheet copies sent for one worksheet session (newest last)
export async function listWorksheet(folder, ws) {
  const ps = new URLSearchParams({ q: `'${folder}' in parents and trashed = false and appProperties has { key='ws' and value='${ws}' }`, fields: 'files(id,name,createdTime,size,appProperties)', orderBy: 'createdTime', pageSize: '500' })
  return ((await (await call(`${API}/files?${ps}`)).json()).files || [])
}
// sealed pass for students to fetch the worksheet and send copies back (server keeps the Drive permission hidden)
export async function worksheetTicket(ws, folder, srcs) {
  if (!linked || !user) throw new Error(L('Link Google Drive in Settings first (the lasting link is needed for worksheets)', 'ต้องเชื่อม Google Drive แบบถาวรที่หน้าตั้งค่าก่อน จึงจะเปิดรับใบงานได้'))
  const r = await fetch('/api/worksheet/open', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: await user.getIdToken(), blob: linked, ws, folder, srcs }) })
  const j = await r.json().catch(() => ({}))
  if (r.status === 410) throw new Error(L('The Drive link was cancelled. Link it again in Settings.', 'การเชื่อม Drive ถูกยกเลิก ต้องเชื่อมใหม่ที่หน้าตั้งค่า'))
  if (!r.ok || !j.ticket) throw new Error(L(`Could not open the worksheet (${j.error || r.status})`, `เปิดรับใบงานไม่สำเร็จ (${j.error || r.status})`))
  return j.ticket
}

// ---------- files ----------
const CHUNK = 8 * 1024 * 1024
const xhrPut = (uri, body, range, onUp) => new Promise((resolve, reject) => {
  const x = new XMLHttpRequest(); x.open('PUT', uri); x.setRequestHeader('Content-Range', range)
  x.upload.onprogress = e => { if (e.lengthComputable && onUp) onUp(e.loaded) }
  x.onload = () => resolve({ status: x.status, range: x.getResponseHeader('Range'), text: x.responseText })
  x.onerror = () => reject(Object.assign(new Error(L('The connection dropped', 'สัญญาณอินเทอร์เน็ตหลุด')), { net: true })); x.ontimeout = x.onerror
  x.send(body)
})
const nextFrom = rg => (rg ? parseInt(rg.split('-')[1], 10) + 1 : 0)
// Goes up in 8 MB pieces straight from the browser to Drive (not through Vercel) and carries on if the signal drops.
export async function uploadFile(file, folderId, onProgress) {
  const mime = file.type || 'application/octet-stream', size = file.size
  const r = await call(`${UP}/files?uploadType=resumable&fields=id,name,size,mimeType`, {
    method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(size) },
    body: JSON.stringify({ name: file.name, parents: [folderId] }),
  })
  const uri = r.headers.get('Location')
  if (!uri) throw new Error(L('Drive did not give an upload address, try again', 'Drive ไม่ให้ที่อยู่อัปโหลด ลองใหม่อีกครั้ง'))
  if (size === 0) { const z = await xhrPut(uri, '', 'bytes */0'); return JSON.parse(z.text || '{}') }
  const probe = async () => { const p = await xhrPut(uri, null, `bytes */${size}`); if (p.status === 200 || p.status === 201) return { done: JSON.parse(p.text || '{}') }; if (p.status === 308) return { off: nextFrom(p.range) }; throw new Error(`Drive ${p.status}`) }
  let off = 0, fails = 0
  while (off < size) {
    const end = Math.min(off + CHUNK, size)
    try {
      const p = await xhrPut(uri, file.slice(off, end), `bytes ${off}-${end - 1}/${size}`, n => onProgress && onProgress((off + n) / size))
      if (p.status === 200 || p.status === 201) { onProgress && onProgress(1); return JSON.parse(p.text || '{}') }
      if (p.status === 308) { off = nextFrom(p.range); fails = 0; continue }
      if (p.status >= 500 || p.status === 429) throw Object.assign(new Error(`Drive ${p.status}`), { net: true })
      throw new Error(L(`Drive answered ${p.status}`, `Drive ตอบกลับ ${p.status}`))
    } catch (e) {
      if (!e.net || ++fails > 6) throw e
      await new Promise(res => setTimeout(res, Math.min(8000, 1000 * fails)))
      try { const p = await probe(); if (p.done) return p.done; off = p.off } catch {}
    }
  }
  const p = await probe(); if (p.done) return p.done
  throw new Error(L('The file did not finish uploading, try again', 'อัปโหลดไฟล์ไม่ครบ ลองอีกครั้ง'))
}
export async function updateFile(id, { name, addParent, removeParent }) {
  const ps = new URLSearchParams({ fields: 'id' })
  if (addParent) ps.set('addParents', addParent)
  if (removeParent && removeParent !== addParent) ps.set('removeParents', removeParent)
  await call(`${API}/files/${id}?${ps}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(name != null ? { name } : {}) })
}
// Drive trash: can be restored for 30 days. A file already gone counts as deleted.
export async function trashFile(id) {
  try { await call(`${API}/files/${id}?fields=id`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) }) } catch (e) { if (e.status !== 404) throw e }
}
// Anyone with the link can view (files inside a shared folder follow it). on=false removes it again.
export async function setAnyone(id, on) {
  if (on) await call(`${API}/files/${id}/permissions?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'reader', type: 'anyone' }) })
  else { try { await call(`${API}/files/${id}/permissions/anyoneWithLink`, { method: 'DELETE' }) } catch (e) { if (e.status !== 404) throw e } }
}
export async function fileBlob(id) { return (await call(`${API}/files/${id}?alt=media`)).blob() }
export const previewUrl = id => `https://drive.google.com/file/d/${id}/preview`
export const downloadUrl = id => `https://drive.google.com/uc?export=download&id=${id}`
export const folderUrl = id => `https://drive.google.com/drive/folders/${id}`
export const viewUrl = id => `https://drive.google.com/file/d/${id}/view`

// React: re-render when the Drive link changes
import { useEffect, useState } from 'react'
export function useDrive() {
  const [, bump] = useState(0)
  useEffect(() => onDriveChange(() => bump(x => x + 1)), [])
  return { ready: driveReady(), linked: isLinked(), roots, canLink: canLink(), configured: driveConfigured() }
}
