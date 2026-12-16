'use client'
// Firestore layout
// items/{id}    files and folders. parent: 'public' | 'private' | folder id. zone: 'public' | 'private'. anc: ids of folders above it.
//               driveId for files kept in Google Drive, url for links (Google Slides, Canva, Google Docs).
// videos/{id}   YouTube or Google Drive video links. vis: 'public' | 'private'.
// quizzes/{id}  admin only. lec: item id of the lecture it belongs to (or null = standalone). qs: questions.
// games/{id}    one live quiz game; players/{uid} and answers/{uid_qi} inside. config/live { gameId } = the game shown on /live.
import { collection, doc, query, where, onSnapshot, getDoc, getDocs, addDoc, updateDoc, deleteDoc, writeBatch, setDoc } from 'firebase/firestore'
import { fb } from './firebase'

export const db = () => fb().db
export const col = (...p) => collection(db(), ...p)
export const ref = (...p) => doc(db(), ...p)

export function fileType(name = '', mime = '') {
  const ext = name.toLowerCase().split('.').pop()
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf'
  if (['ppt', 'pptx', 'key', 'odp'].includes(ext)) return 'pptx'
  if (['doc', 'docx', 'odt', 'rtf', 'txt'].includes(ext)) return 'doc'
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'sheet'
  if (mime.startsWith('image/')) return 'img'
  if (mime.startsWith('video/')) return 'video'
  return 'file'
}
export const PRESENTABLE = ['pdf', 'gslides', 'canva']
export function fmtSize(n) { if (!n && n !== 0) return ''; n = Number(n); return n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB' }
export function linkKind(url = '') {
  if (/docs\.google\.com\/presentation/.test(url)) return 'gslides'
  if (/canva\.(com|link)/.test(url)) return 'canva'
  if (/docs\.google\.com\/(document|spreadsheets)/.test(url)) return 'gdoc'
  return 'link'
}
// what to show inside the page for an item (visitors and admin)
export function embedFor(it) {
  if (it.driveId) return `https://drive.google.com/file/d/${it.driveId}/preview`
  const u = it.url || ''
  if (it.type === 'gslides') { const m = u.match(/presentation\/d\/([^/?#]+)/); return m ? `https://docs.google.com/presentation/d/${m[1]}/embed?start=false&loop=false` : u }
  if (it.type === 'canva') { const m = u.match(/design\/([^/?#]+)\/([^/?#]+)/); return m ? `https://www.canva.com/design/${m[1]}/${m[2]}/view?embed` : u }
  if (it.type === 'gdoc') return u.replace(/\/(edit|view)[^/]*$/, '/preview')
  return u
}
export function ytId(url = '') { const m = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/); return m ? m[1] : null }
export function driveId(url = '') { const m = url.match(/\/d\/([\w-]{20,})/) || url.match(/[?&]id=([\w-]{20,})/); return m ? m[1] : null }
export function videoEmbed(v) { return v.src === 'yt' ? `https://www.youtube-nocookie.com/embed/${v.vid}?rel=0` : `https://drive.google.com/file/d/${v.vid}/preview` }

// live list of what is inside a folder ('public' / 'private' = the top of each side)
export function watchFolder(parent, admin, cb, onErr) {
  const q = admin ? query(col('items'), where('parent', '==', parent)) : query(col('items'), where('zone', '==', 'public'), where('parent', '==', parent))
  return onSnapshot(q, s => cb(sortItems(s.docs.map(d => ({ id: d.id, ...d.data() })))), e => { console.warn(e); onErr && onErr(e) })
}
export const sortItems = a => a.sort((x, y) => (x.type === 'folder' ? 0 : 1) - (y.type === 'folder' ? 0 : 1) || x.name.localeCompare(y.name, 'th', { numeric: true }))
export async function getItem(id) { const s = await getDoc(ref('items', id)); return s.exists() ? { id: s.id, ...s.data() } : null }
export async function descendants(id, admin = true) {
  const q = admin ? query(col('items'), where('anc', 'array-contains', id)) : query(col('items'), where('zone', '==', 'public'), where('anc', 'array-contains', id))
  return (await getDocs(q)).docs.map(d => ({ id: d.id, ...d.data() }))
}
export async function allItems(admin = true) {
  const q = admin ? col('items') : query(col('items'), where('zone', '==', 'public'))
  return (await getDocs(q)).docs.map(d => ({ id: d.id, ...d.data() }))
}
export const addItem = data => addDoc(col('items'), { at: Date.now(), ...data })
export const patchItem = (id, data) => updateDoc(ref('items', id), data)
export async function deleteItems(ids) {
  for (let i = 0; i < ids.length; i += 400) { const b = writeBatch(db()); ids.slice(i, i + 400).forEach(id => b.delete(ref('items', id))); await b.commit() }
}
// move an item (and everything inside it) under a new parent; zone follows the new place
export async function moveItems(it, target) {
  const tz = target.zone, tAnc = target.id === tz ? [] : [...(target.anc || []), target.id]
  const sub = it.type === 'folder' ? await descendants(it.id) : []
  const b = writeBatch(db())
  b.update(ref('items', it.id), { parent: target.id, zone: tz, anc: tAnc })
  sub.forEach(s => { const cut = s.anc.indexOf(it.id); b.update(ref('items', s.id), { zone: tz, anc: [...tAnc, ...s.anc.slice(cut)] }) })
  await b.commit()
}
export { onSnapshot, query, where, getDoc, getDocs, addDoc, updateDoc, deleteDoc, setDoc, writeBatch }
