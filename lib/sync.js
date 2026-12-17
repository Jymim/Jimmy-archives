'use client'
// "Sync from Drive": make the app match the Jimmy-archives folder in Google Drive.
// Drive: Jimmy-archives/<group>/<lecture>/<files>. Adds what is new, follows renames and moves, removes what was deleted in Drive.
// New lectures start Private. Files put straight into a group folder are moved into that group's "อื่นๆ" lecture.
// Old items from before groups (parent 'public' / 'private') are left alone, and so is a lecture's link items (no driveId).
import { allItems, addItem, patchItem, deleteItems, fileType } from './db'
import { ensureRoots, listChildren, IS_FOLDER, makeFolder, updateFile, setAnyone } from './drive'
import { TOP, zoneIn } from './lectures'

const OTHER = 'อื่นๆ'
const GAPPS = 'application/vnd.google-apps.'
function typeOf(f) {
  if (f.mimeType === GAPPS + 'presentation') return 'gslides'
  if (f.mimeType === GAPPS + 'document' || f.mimeType === GAPPS + 'spreadsheet') return 'gdoc'
  return fileType(f.name, f.mimeType)
}
const SKIP = m => m.startsWith(GAPPS) && ![GAPPS + 'presentation', GAPPS + 'document', GAPPS + 'spreadsheet'].includes(m)

export async function syncFromDrive(onStep) {
  const roots = await ensureRoots()
  const items = await allItems(true)
  const byDrive = new Map(items.filter(x => x.driveId).map(x => [x.driveId, x]))
  const seen = new Set()
  const r = { added: [], renamed: [], moved: [], removed: [], skipped: [] }

  // keep one item in step with its Drive entry; returns the item
  async function keep(f, data, where) {
    seen.add(f.id)
    const it = byDrive.get(f.id)
    if (!it) {
      if (data.zone === 'public' && !data.role) await setAnyone(f.id, true).catch(() => {})
      const { lecZone, ...rest } = data; data = rest
      const d = await addItem({ name: f.name, driveId: f.id, ...data })
      const n = { id: d.id, name: f.name, driveId: f.id, ...data }
      byDrive.set(f.id, n); r.added.push({ name: f.name, role: data.role || 'file', where, zone: data.zone })
      return n
    }
    const patch = {}
    if (it.name !== f.name) { patch.name = f.name; r.renamed.push({ name: f.name, was: it.name }) }
    // a file keeps its own Public switch (pub) wherever it goes
    const z = data.role ? data.zone : zoneIn(data.lecZone, it)
    if (it.parent !== data.parent) { patch.parent = data.parent; patch.anc = data.anc; patch.zone = z; r.moved.push({ name: f.name, where }) }
    else if (data.role !== 'lecture' && it.zone !== z) patch.zone = z
    if (!data.role && patch.zone && it.driveId) await setAnyone(it.driveId, patch.zone === 'public').catch(() => {})
    delete data.lecZone
    if (Object.keys(patch).length) { await patchItem(it.id, patch); Object.assign(it, patch) }
    return it
  }
  const fileData = (f, lec) => ({ type: typeOf(f), mime: f.mimeType || '', size: Number(f.size) || 0, parent: lec.id, zone: lec.zone, lecZone: lec.zone, pub: true, anc: [lec.parent, lec.id],
    ...(f.mimeType === GAPPS + 'presentation' ? { url: `https://docs.google.com/presentation/d/${f.id}/edit` } : {}) })

  const groups = (await listChildren(roots.top)).filter(f => IS_FOLDER(f.mimeType) && f.id !== roots.public && f.id !== roots.private)
  for (const gf of groups) {
    onStep && onStep(gf.name)
    const g = await keep(gf, { type: 'folder', role: 'group', parent: TOP, zone: 'public', anc: [] }, '')
    const kids = await listChildren(gf.id)
    const lecture = async lf => {
      const old = byDrive.get(lf.id)
      const lec = await keep(lf, { type: 'folder', role: 'lecture', parent: g.id, zone: old?.zone || 'private', anc: [g.id] }, g.name)
      for (const f of await listChildren(lf.id)) {
        if (IS_FOLDER(f.mimeType) || SKIP(f.mimeType)) { r.skipped.push({ name: f.name, where: lec.name }); continue }
        await keep(f, fileData(f, lec), lec.name)
      }
      return lec
    }
    for (const lf of kids.filter(f => IS_FOLDER(f.mimeType))) await lecture(lf)
    // loose files in the group folder → the group's "อื่นๆ" lecture
    const loose = kids.filter(f => !IS_FOLDER(f.mimeType) && !SKIP(f.mimeType))
    if (loose.length) {
      let other = [...byDrive.values()].find(x => x.role === 'lecture' && x.parent === g.id && x.name === OTHER)
      if (!other) {
        const id = await makeFolder(OTHER, gf.id)
        seen.add(id)
        const d = await addItem({ name: OTHER, type: 'folder', role: 'lecture', driveId: id, parent: g.id, zone: 'private', anc: [g.id] })
        other = { id: d.id, name: OTHER, type: 'folder', role: 'lecture', driveId: id, parent: g.id, zone: 'private', anc: [g.id] }
        byDrive.set(id, other); r.added.push({ name: OTHER, role: 'lecture', where: g.name, zone: 'private', auto: true })
      } else seen.add(other.driveId)
      for (const f of loose) {
        await updateFile(f.id, { addParent: other.driveId, removeParent: gf.id })
        await keep(f, fileData(f, other), other.name)
      }
    }
  }

  // gone from Drive: groups, lectures and their files that Sync looks after, but were not found
  const inScope = x => x.driveId && (x.parent === TOP || (x.anc || []).length > 0 && items.some(g => g.id === x.anc[0] && g.parent === TOP))
  const gone = items.filter(x => inScope(x) && !seen.has(x.driveId))
  const goneIds = new Set(gone.map(x => x.id))
  // also drop what was inside a removed folder (links included)
  const under = items.filter(x => !goneIds.has(x.id) && (x.anc || []).some(a => goneIds.has(a)))
  gone.forEach(x => r.removed.push({ name: x.name, role: x.role || 'file' }))
  if (gone.length || under.length) await deleteItems([...gone, ...under].map(x => x.id))
  return r
}
