'use client'
// Worksheets (ใบงาน): the admin opens a PDF from the lecture, students scan the QR, download it, write on it in their own app and upload the copy back.
// worksheets/{id}  public read, admin write: { open, srcs: [{ id (Drive id), item, title, base }] (one or more worksheets), lec, lecName, mode: 'both'|'group'|'person',
//                  folder (Drive folder for the copies), ticket (sealed by the server, removed when closed), at, closedAt }
// config/worksheet { wsId }: the worksheet open now.
// Worksheet files belong to a lecture but are kept apart from its files (students never see them; only the QR opens them):
//   wsfiles/{id}  admin only: { lec (lecture item id), name, driveId, size, at }
//   wsdirs/{lecId} admin only: { folder, sub, name }
// Drive: Jimmy-archives/private/worksheets/<group - lecture>/  (originals)  and  …/_interactive/  (copies students send)
// Not inside the lecture folder, because a Public lecture folder can be opened by anyone with its link.
import { collection, doc, setDoc, updateDoc, deleteDoc, getDoc, getDocs, addDoc, deleteField, query, where, onSnapshot } from 'firebase/firestore'
import { fb } from './firebase'
import { ensureRoots, folderIn, findFolder, worksheetTicket, uploadFile, updateFile, trashFile, listChildren, IS_FOLDER } from './drive'

const D = () => fb().db
export const WS_DIR = '_interactive'
export const wsLiveRef = () => doc(D(), 'config', 'worksheet')
export const baseOf = name => String(name || '').replace(/\.pdf$/i, '')

export const WS_TOP = 'worksheets'
export const wsDirName = (lec, grp) => [grp?.name, lec?.name].filter(Boolean).join(' - ') || 'อื่นๆ'

// the lecture's worksheet folders (made on first use). The first time, copies sent before this layout
// (private/_interactive/<group - lecture>) are moved into the new _interactive folder.
export async function ensureWsDir(lec, grp) {
  const r = doc(D(), 'wsdirs', lec.id), have = await getDoc(r)
  if (have.exists()) return have.data()
  const name = wsDirName(lec, grp), roots = await ensureRoots()
  const folder = await folderIn(await folderIn(roots.private, WS_TOP), name)
  const sub = await folderIn(folder, WS_DIR)
  let moved = 0
  const oldTop = await findFolder(roots.private, WS_DIR)
  const old = oldTop && await findFolder(oldTop, name)
  if (old) {
    for (const f of await listChildren(old)) if (!IS_FOLDER(f.mimeType)) { await updateFile(f.id, { addParent: sub, removeParent: old }); moved++ }
    if (!(await listChildren(old)).length) await trashFile(old).catch(() => {})
  }
  for (const s of await sessionsOf(lec.id)) if (s.folder !== sub) await updateDoc(doc(D(), 'worksheets', s.id), { folder: sub }).catch(() => {})
  const d = { folder, sub, name, at: Date.now() }
  await setDoc(r, d)
  return { ...d, moved }
}
// worksheet folders only if they exist already, or if old copies are waiting to be moved in
export async function wsDirIfAny(lec, grp) {
  const have = await getDoc(doc(D(), 'wsdirs', lec.id))
  if (have.exists()) return have.data()
  const roots = await ensureRoots(), oldTop = await findFolder(roots.private, WS_DIR)
  if (oldTop && await findFolder(oldTop, wsDirName(lec, grp))) return ensureWsDir(lec, grp)
  return null
}
export function watchWsFiles(lecId, cb, onErr) {
  return onSnapshot(query(collection(D(), 'wsfiles'), where('lec', '==', lecId)),
    s => cb(s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.name.localeCompare(b.name, 'th', { numeric: true }))), onErr)
}
export async function addWsFile(lec, grp, file, onProgress) {
  const dir = await ensureWsDir(lec, grp)
  const f = await uploadFile(file, dir.folder, onProgress)
  await addDoc(collection(D(), 'wsfiles'), { lec: lec.id, name: f.name || file.name, driveId: f.id, size: Number(f.size || file.size) || 0, at: Date.now() })
}
export async function renameWsFile(w, name) { await updateFile(w.driveId, { name }); await updateDoc(doc(D(), 'wsfiles', w.id), { name }) }
export async function deleteWsFile(w) { await trashFile(w.driveId); await deleteDoc(doc(D(), 'wsfiles', w.id)) }

export async function openWorksheet({ files, lecId, folderName, folder, mode }) {
  const cur = await getDoc(wsLiveRef())
  if (cur.exists() && cur.data().wsId) await closeWorksheet(cur.data().wsId)
  const ref = doc(collection(D(), 'worksheets'))
  const ticket = await worksheetTicket(ref.id, folder, files.map(f => f.driveId))
  const srcs = files.map(f => ({ id: f.driveId, item: f.id, title: f.name, base: baseOf(f.name) }))
  await setDoc(ref, { open: true, srcs, title: srcs.map(x => x.title).join(', '), lec: lecId, lecName: folderName, mode, folder, ticket, at: Date.now() })
  await setDoc(wsLiveRef(), { wsId: ref.id, at: Date.now() })
  return ref.id
}
// worksheet files of a session (older sessions had one file in src/base)
export const srcsOf = ws => ws ? (Array.isArray(ws.srcs) && ws.srcs.length ? ws.srcs : [{ id: ws.src, item: ws.srcItem, title: ws.title, base: ws.base }]) : []
export async function closeWorksheet(id) {
  await updateDoc(doc(D(), 'worksheets', id), { open: false, ticket: deleteField(), closedAt: Date.now() }).catch(() => {})
  const cur = await getDoc(wsLiveRef()).catch(() => null)
  if (cur?.exists() && cur.data().wsId === id) await deleteDoc(wsLiveRef())
}
// earlier worksheet sessions of a lecture, newest first
export async function sessionsOf(lecId) {
  const s = await getDocs(query(collection(D(), 'worksheets'), where('lec', '==', lecId)))
  return s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => b.at - a.at)
}
// same pattern the server uses, for showing the name before sending
export const cleanName = s => String(s || '').replace(/[\u0000-\u001f\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40)
export function fileNameFor(base, name) {
  const d = new Date()
  return `${base}-(${cleanName(name) || '…'})-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}.pdf`
}
