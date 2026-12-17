'use client'
// Worksheets (ใบงาน): the admin opens a PDF from the lecture, students scan the QR, write on it on their phones and send a copy back.
// worksheets/{id}  public read, admin write: { open, base, title, src (Drive id of the worksheet PDF), srcItem, lec, lecName, mode: 'both'|'group'|'person',
//                  folder (Drive folder for the copies), ticket (sealed by the server, removed when closed), at, closedAt }
// config/worksheet { wsId }: the worksheet open now.
// Copies go to Drive: Jimmy-archives/private/_interactive/<group - lecture>/<worksheet>-(<name>)-<HHMM>.pdf
// (not inside the lecture folder, because a Public lecture folder can be opened by anyone with its link).
import { collection, doc, setDoc, updateDoc, deleteDoc, getDoc, getDocs, deleteField, query, where } from 'firebase/firestore'
import { fb } from './firebase'
import { ensureRoots, folderIn, worksheetTicket } from './drive'

const D = () => fb().db
export const WS_DIR = '_interactive'
export const wsLiveRef = () => doc(D(), 'config', 'worksheet')
export const baseOf = name => String(name || '').replace(/\.pdf$/i, '')

export async function openWorksheet({ file, lecId, folderName, mode }) {
  const cur = await getDoc(wsLiveRef())
  if (cur.exists() && cur.data().wsId) await closeWorksheet(cur.data().wsId)
  const roots = await ensureRoots()
  const top = await folderIn(roots.private, WS_DIR)
  const folder = await folderIn(top, folderName)
  const ref = doc(collection(D(), 'worksheets'))
  const ticket = await worksheetTicket(ref.id, folder, file.driveId)
  await setDoc(ref, { open: true, base: baseOf(file.name), title: file.name, src: file.driveId, srcItem: file.id, lec: lecId, lecName: folderName, mode, folder, ticket, at: Date.now() })
  await setDoc(wsLiveRef(), { wsId: ref.id, at: Date.now() })
  return ref.id
}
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
