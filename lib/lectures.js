'use client'
// Groups and lectures.
// group   = items doc { type:'folder', role:'group', parent:'top', zone:'public', anc:[] }      Drive: Jimmy-archives/<group>
// lecture = items doc { type:'folder', role:'lecture', parent:groupId, zone:'public'|'private', anc:[groupId] }   Drive: <group>/<lecture>
// file    = items doc { parent:lectureId, zone: same as its lecture, anc:[groupId, lectureId] }
// A Public lecture's Drive folder is shared "anyone with the link"; its files follow the folder.
// Items from before groups (parent 'public' / 'private' and folders under them) are "old files" until moved into a lecture.
import { addItem, writeBatch, ref, db, descendants, fileType } from './db'
import { ensureRoots, makeFolder, uploadFile, updateFile, setAnyone } from './drive'

export const TOP = 'top'
export const isGroup = x => x?.role === 'group'
export const isLecture = x => x?.role === 'lecture'

// split all items into groups, lectures, files per lecture, and old files
export function organise(items) {
  const groups = [], lectures = [], byParent = {}, old = []
  const gids = new Set(items.filter(isGroup).map(x => x.id))
  for (const x of items) {
    ;(byParent[x.parent] ||= []).push(x)
    if (isGroup(x)) groups.push(x)
    else if (isLecture(x)) lectures.push(x)
    else if (x.parent !== TOP && !(x.anc || []).some(a => gids.has(a))) old.push(x)
  }
  const by = (a, b) => a.name.localeCompare(b.name, 'th', { numeric: true })
  groups.sort(by); lectures.sort(by)
  return { groups, lectures, byParent, old: old.sort(by), lecturesOf: g => lectures.filter(l => l.parent === g), filesOf: l => (byParent[l] || []).slice().sort(by) }
}

export async function createGroup(name) {
  const roots = await ensureRoots()
  const driveId = await makeFolder(name, roots.top)
  const d = await addItem({ name, type: 'folder', role: 'group', driveId, parent: TOP, zone: 'public', anc: [] })
  return { id: d.id, name, type: 'folder', role: 'group', driveId, parent: TOP, zone: 'public', anc: [] }
}
export async function createLecture(name, group, vis) {
  const driveId = await makeFolder(name, group.driveId)
  if (vis === 'public') await setAnyone(driveId, true)
  const data = { name, type: 'folder', role: 'lecture', driveId, parent: group.id, zone: vis, anc: [group.id] }
  const d = await addItem(data)
  return { id: d.id, ...data }
}
const inLec = lec => ({ parent: lec.id, zone: lec.zone, anc: [...(lec.anc || []), lec.id] })
export async function uploadTo(lec, file, onProgress) {
  const r = await uploadFile(file, lec.driveId, onProgress)
  await addItem({ name: file.name, type: fileType(file.name, file.type), mime: file.type || '', size: file.size, driveId: r.id, ...inLec(lec) })
}
export const linkTo = (lec, data) => addItem({ ...data, ...inLec(lec) })

// Public / Private for a lecture and everything in it
export async function setVis(lec, vis) {
  if (lec.driveId) await setAnyone(lec.driveId, vis === 'public')
  const sub = await descendants(lec.id)
  const b = writeBatch(db())
  b.update(ref('items', lec.id), { zone: vis })
  sub.forEach(s => b.update(ref('items', s.id), { zone: vis }))
  await b.commit()
}
// lecture → another group
export async function moveLecture(lec, from, to) {
  if (lec.driveId && to.driveId) await updateFile(lec.driveId, { addParent: to.driveId, removeParent: from?.driveId })
  const sub = await descendants(lec.id)
  const b = writeBatch(db())
  b.update(ref('items', lec.id), { parent: to.id, anc: [to.id] })
  sub.forEach(s => { const cut = s.anc.indexOf(lec.id); b.update(ref('items', s.id), { anc: [to.id, ...s.anc.slice(cut)] }) })
  await b.commit()
}
// file → a lecture (also for old files). fromDrive = Drive folder it is in now.
export async function moveFile(f, fromDrive, lec) {
  if (f.driveId) await updateFile(f.driveId, { addParent: lec.driveId, removeParent: fromDrive })
  const b = writeBatch(db())
  b.update(ref('items', f.id), inLec(lec))
  await b.commit()
}
export async function driveFolderOf(item, all) {
  if (item.parent === 'public' || item.parent === 'private') return (await ensureRoots())[item.parent]
  return all.find(x => x.id === item.parent)?.driveId
}
