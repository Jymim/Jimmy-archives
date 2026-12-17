'use client'
// Groups and lectures.
// group   = items doc { type:'folder', role:'group', parent:'top', zone:'public', anc:[] }      Drive: Jimmy-archives/<group>
// lecture = items doc { type:'folder', role:'lecture', parent:groupId, zone:'public'|'private', anc:[groupId] }   Drive: <group>/<lecture>
// file    = items doc { parent:lectureId, zone, pub, anc:[groupId, lectureId] }
//   pub  = the file's own Public switch (missing = true). It is remembered while the lecture is Private.
//   zone = what visitors get: 'public' only when the lecture is Public and pub is not false.
// Drive sharing is per file: each visible file is shared "anyone with the link"; lecture folders are not shared
// (older lectures had the folder shared; perFile() switches them over the first time they are touched).
// Items from before groups (parent 'public' / 'private' and folders under them) are "old files" until moved into a lecture.
import { addItem, patchItem, writeBatch, ref, db, descendants, fileType } from './db'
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
  const data = { name, type: 'folder', role: 'lecture', driveId, parent: group.id, zone: vis, share: 'file', anc: [group.id] }
  const d = await addItem(data)
  return { id: d.id, ...data }
}
// what visitors get for a file inside a lecture
export const zoneIn = (lecZone, f) => lecZone === 'public' && f?.pub !== false ? 'public' : 'private'
export const isPub = f => f?.pub !== false
const inLec = (lec, f) => ({ parent: lec.id, zone: zoneIn(lec.zone, f), anc: [...(lec.anc || []), lec.id] })
export async function uploadTo(lec, file, onProgress) {
  const r = await uploadFile(file, lec.driveId, onProgress)
  if (lec.zone === 'public') await setAnyone(r.id, true)
  await addItem({ name: file.name, type: fileType(file.name, file.type), mime: file.type || '', size: file.size, driveId: r.id, pub: true, ...inLec(lec) })
}
export const linkTo = (lec, data) => addItem({ ...data, pub: true, ...inLec(lec) })

// older lectures: stop sharing the folder and share each visible file instead. Returns the lecture's files.
async function perFile(lec, sub) {
  sub ||= await descendants(lec.id)
  if (lec.share === 'file' || !lec.driveId) return sub
  await setAnyone(lec.driveId, false)
  for (const s of sub) if (s.driveId) await setAnyone(s.driveId, zoneIn(lec.zone, s) === 'public')
  await patchItem(lec.id, { share: 'file' }); lec.share = 'file'
  return sub
}
// Public / Private for a whole lecture. Each file keeps its own switch and comes back to it when the lecture is Public again.
export async function setVis(lec, vis) {
  const sub = await perFile(lec)
  for (const s of sub) if (s.driveId && zoneIn(vis, s) !== s.zone) await setAnyone(s.driveId, zoneIn(vis, s) === 'public')
  const b = writeBatch(db())
  b.update(ref('items', lec.id), { zone: vis })
  sub.forEach(s => b.update(ref('items', s.id), { zone: zoneIn(vis, s) }))
  await b.commit()
}
// Public / Private for one file (only inside a Public lecture)
export async function setFileVis(f, lec, pub) {
  if (lec.zone !== 'public') throw new Error('Lecture นี้เป็น Private')
  await perFile(lec)
  if (f.driveId) await setAnyone(f.driveId, pub)
  await patchItem(f.id, { pub, zone: pub ? 'public' : 'private' })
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
  if (f.driveId) { await perFile(lec); await setAnyone(f.driveId, zoneIn(lec.zone, f) === 'public') }
  const b = writeBatch(db())
  b.update(ref('items', f.id), inLec(lec, f))
  await b.commit()
}
export async function driveFolderOf(item, all) {
  if (item.parent === 'public' || item.parent === 'private') return (await ensureRoots())[item.parent]
  return all.find(x => x.id === item.parent)?.driveId
}
