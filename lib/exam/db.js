'use client'
// Exam bank in Firestore
// examrounds/{id}  one exam round: name, topics [{ id, name, cells }], ex (export settings), key (secret link), open,
//                  ended, left (unused questions per topic, once ended). Exam managers only.
// examlinks/{key}  what the teachers' page may see: round, open, topic names. Readable only by someone who has the key.
// examqs/{id}      one question. Teachers can only add (with an open key); managers read and edit.
// examfiles/{id}   a Word file as it was sent, in parts/{n}. Managers only.
// examused/{round} wording of the questions used in a round, to warn about repeats in later rounds.
// config/examAdmins { emails } = Google accounts the owner lets in. They reach only the exam pages.
import { collection, doc, query, where, onSnapshot, getDoc, getDocs, setDoc, updateDoc, writeBatch, runTransaction, Bytes, arrayUnion, arrayRemove, increment, deleteField } from 'firebase/firestore'
import { fb } from '../firebase'
import { playerSignIn } from '../me'
import { newId, plain, matchTopic } from './spec'

export const db = () => fb().db, col = (...p) => collection(db(), ...p), ref = (...p) => doc(db(), ...p)
export const list = s => s.docs.map(d => ({ id: d.id, ...d.data() }))
const linkOf = r => ({ round: r.id, open: !!r.open, topics: r.topics.map(t => ({ id: t.id, name: t.name })) })

// ---------- managers ----------
export const watchRounds = (cb, err) => onSnapshot(col('examrounds'), s => cb(list(s).sort((a, b) => b.at - a.at)), err)
export const watchQs = (round, cb, err) => onSnapshot(query(col('examqs'), where('round', '==', round)), s => cb(list(s).sort((a, b) => b.at - a.at || a.n - b.n)), err)
export const watchFiles = (round, cb, err) => onSnapshot(query(col('examfiles'), where('round', '==', round)), s => cb(list(s).sort((a, b) => b.at - a.at)), err)
export const watchPeople = cb => onSnapshot(ref('config', 'examAdmins'), s => cb(s.data()?.emails || []), () => cb([]))
export const addPerson = e => setDoc(ref('config', 'examAdmins'), { emails: arrayUnion(e) }, { merge: true })
export const dropPerson = e => updateDoc(ref('config', 'examAdmins'), { emails: arrayRemove(e) })

export async function createRound(name, from) {
  const id = newId(), key = newId(16), r = { name, at: Date.now(), key, open: true, topics: from ? from.topics : [], ex: { title: from?.ex.title || 'ข้อสอบ MCQ ศัลยศาสตร์', sub: from?.ex.sub || '', n: 2, sq: true, so: true, seed: 1 + Math.floor(Math.random() * 1e6) }, ...(from?.mx ? { mx: from.mx } : {}) }
  const b = writeBatch(db()); b.set(ref('examrounds', id), r); b.set(ref('examlinks', key), linkOf({ id, ...r })); await b.commit(); return id
}
// change a round; its public link always follows
export const editRound = (id, fn) => runTransaction(db(), async tx => {
  const s = await tx.get(ref('examrounds', id)), old = { id, ...s.data() }, r = { ...old, ...fn(old) }
  if (r.key !== old.key) tx.delete(ref('examlinks', old.key))
  tx.set(ref('examlinks', r.key), linkOf(r))
  const { id: _, ...data } = r; tx.set(ref('examrounds', id), data)
})
export const saveExport = (id, ex) => updateDoc(ref('examrounds', id), { ex })
export const newKey = id => editRound(id, () => ({ key: newId(16) }))
export async function commit(ops) { for (let i = 0; i < ops.length; i += 200) { const b = writeBatch(db()); ops.slice(i, i + 200).forEach(f => f(b)); await b.commit() } }
export const patchQ = (id, d) => updateDoc(ref('examqs', id), d)
export const patchMany = m => commit(Object.entries(m).map(([id, d]) => b => b.update(ref('examqs', id), d)))
export const deleteQ = id => commit([b => b.delete(ref('examqs', id))])
export const addQ = d => setDoc(ref('examqs', newId(20)), { at: Date.now(), n: 0, use: false, how: '', warn: [], imgs: [], caseId: null, caseStem: '', caseImgs: [], file: 'เพิ่มเอง', fileId: null, topicRaw: '', key: '', ...d })
export async function dropTopic(round, tid, qs) {
  const name = round.topics.find(t => t.id === tid)?.name || ''
  for (const q of qs) if (q.topic === tid && q.from) await giveBack(q)
  await patchMany(Object.fromEntries(qs.filter(q => q.topic === tid && !q.from).map(q => [q.id, { topic: null, topicRaw: name, use: false }])))
  await editRound(round.id, r => ({ topics: r.topics.filter(t => t.id !== tid) }))
}
// ---------- old questions: never used, from rounds that have ended ----------
// They stay in their own round until another round uses one. That question then belongs to the round using it and keeps
// `from` { round, name, topic }, so it can go back. Each ended round carries `left` { topicId: how many are unused }.
export const countLeft = qs => qs.reduce((m, q) => { if (!q.use && q.topic) m[q.topic] = (m[q.topic] || 0) + 1; return m }, {})
export const endRound = (id, qs) => editRound(id, () => ({ ended: true, open: false, left: countLeft(qs) }))
export const reopenRound = id => editRound(id, () => ({ ended: false, left: {} }))
export const saveLeft = (id, left) => updateDoc(ref('examrounds', id), { left })
// src: [{ round, name, topic }] = where this topic is found in the ended rounds
export function watchOld(src, cb, err) {
  const got = {}, stops = src.map((o, i) => onSnapshot(query(col('examqs'), where('round', '==', o.round), where('topic', '==', o.topic), where('use', '==', false)), s => {
    got[i] = list(s).map(q => ({ ...q, src: o })); if (Object.keys(got).length === src.length) cb(Object.values(got).flat())
  }, err))
  if (!src.length) cb([])
  return () => stops.forEach(f => f())
}
export const borrow = (q, round) => runTransaction(db(), async tx => {
  const at = ref('examqs', q.id), home = ref('examrounds', q.src.round), [s, h] = [await tx.get(at), await tx.get(home)], d = s.data()
  if (!d || d.use || d.round !== q.src.round || !h.data()?.ended) throw fail('ข้อนี้ถูกรอบอื่นใช้ไปแล้ว หรือรอบเดิมถูกเปิดใหม่')
  tx.update(at, { round: round.id, topic: q.topic, use: true, from: q.src })
  tx.update(home, { [`left.${q.src.topic}`]: increment(-1) })
})
export const giveBack = (q, d = {}) => runTransaction(db(), async tx => {
  const at = ref('examqs', q.id), home = ref('examrounds', q.from.round), [s, h] = [await tx.get(at), await tx.get(home)]
  if (!s.data()?.from) return
  tx.update(at, { ...d, round: q.from.round, topic: q.from.topic, use: false, from: deleteField() })
  if (h.data()?.ended) tx.update(home, { [`left.${q.from.topic}`]: increment(1) })
})
// stop using a question; an old one goes back to its own round
export const unuse = (q, d = {}) => q.from ? giveBack(q, d) : patchQ(q.id, { ...d, use: false })
export async function getFile(f) {
  const p = (await getDocs(col('examfiles', f.id, 'parts'))).docs.sort((a, b) => a.id - b.id).map(d => d.data().d.toUint8Array())
  return new Blob(p, { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })
}
export const deleteFile = f => commit([...Array.from({ length: f.parts }, (_, i) => b => b.delete(ref('examfiles', f.id, 'parts', String(i)))), b => b.delete(ref('examfiles', f.id))])
export const watchUsed = cb => onSnapshot(col('examused'), s => cb(list(s)), () => cb([]))
export const usedItems = qs => qs.filter(q => q.use).map(q => ({ id: q.id, t: plain(q) })).sort((a, b) => (a.id < b.id ? -1 : 1))
export const saveUsed = (round, items) => setDoc(ref('examused', round.id), { name: round.name, items })

// ---------- teachers ----------
export async function getLink(key) { if (!/^[a-z0-9]{10,40}$/.test(key)) return null; const s = await getDoc(ref('examlinks', key)); return s.exists() ? s.data() : null }

// picture -> JPEG on white, small enough to live in the question's document
export async function smallImage(from, max) {
  const [src, how] = from.split('#'), im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
  // turned (quarter turns) and cropped as it was in the Word file
  const [rot, l, t, r, b] = how ? how.split(',').map(Number) : [0, 0, 0, 0, 0], sw = Math.max(1, im.naturalWidth * (1 - l - r)), sh = Math.max(1, im.naturalHeight * (1 - t - b))
  for (let side = 1200, q = .82; ; side *= .8, q = Math.max(.6, q - .06)) {
    const k = Math.min(1, side / Math.max(sw, sh)), c = document.createElement('canvas'), w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k))
    c.width = rot % 2 ? h : w; c.height = rot % 2 ? w : h
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.translate(c.width / 2, c.height / 2); g.rotate(rot * Math.PI / 2)
    g.drawImage(im, im.naturalWidth * l, im.naturalHeight * t, sw, sh, -w / 2, -h / 2, w, h)
    const u = c.toDataURL('image/jpeg', q); if (u.length < max || side < 300) return u
  }
}
export const MAX_IMGS = 4
export const PART = 700_000, MAX_FILE = 14_000_000
export const fail = m => Object.assign(new Error(m), { shown: true })

// Reads the files on the teacher's own device and lists what to save. Nothing is sent yet.
export async function readFiles(files, topicRaw, key, link) {
  const { parse } = await import('./doc'), jobs = []; let total = 0
  const at = Date.now(), topic = matchTopic(topicRaw, link.topics)
  for (const f of files) {
    if (/\.doc$/i.test(f.name)) throw fail(`${f.name} เป็น Word รุ่นเก่า เปิดใน Word แล้วบันทึกเป็น .docx ก่อน`)
    if (f.size > MAX_FILE) throw fail(`${f.name} ใหญ่เกิน 14 MB`)
    const buf = new Uint8Array(await f.arrayBuffer()), fileId = newId(20), name = f.name.slice(0, 150)
    if (buf[0] !== 0x50 || buf[1] !== 0x4b) throw fail(`${f.name} ไม่ใช่ไฟล์ .docx`)
    let qs = []; try { qs = await parse(buf.slice().buffer) } catch (e) { console.warn('read', f.name, e) }
    const cases = {}, docs = []
    const shrink = async (a, room, warn) => { const out = []; for (const x of a.slice(0, MAX_IMGS)) { try { out.push(await smallImage(x, room / Math.min(a.length, MAX_IMGS))) } catch { warn.push('มีรูปที่เปิดไม่ได้') } } if (a.length > MAX_IMGS) warn.push(`มีรูป ${a.length} รูป เก็บได้ ${MAX_IMGS} รูป`); return out }
    for (const [n, q] of qs.entries()) {
      const warn = [...q.warn]; let c = null
      if (q.grp) c = cases[q.grp.id] ||= { id: newId(), stem: q.grp.stem.slice(0, 7000), imgs: await shrink(q.grp.imgs, 330_000, warn) }
      if (q.opts.length > 8) warn.push('ตัวเลือกเกิน 8 ข้อ')
      docs.push({ round: link.round, key, topic, topicRaw: topicRaw.slice(0, 200), cell: q.cell, stem: q.stem.slice(0, 7000), opts: q.opts.slice(0, 8).map(o => o.slice(0, 1500)), ans: q.ans != null && q.ans < 8 ? q.ans : null, how: q.how, warn: warn.slice(0, 10).map(x => x.slice(0, 200)), imgs: await shrink(q.imgs, 450_000, warn), caseId: c?.id || null, caseStem: c?.stem || '', caseImgs: c?.imgs || [], use: false, file: name, fileId, at, n })
    }
    const parts = Math.ceil(buf.length / PART)
    for (let i = 0; i < parts; i++) jobs.push(b => b.set(ref('examfiles', fileId, 'parts', String(i)), { key, d: Bytes.fromUint8Array(buf.slice(i * PART, (i + 1) * PART)) }))
    for (let i = 0; i < docs.length; i += 5) { const g = docs.slice(i, i + 5).map(d => [newId(20), d]); jobs.push(b => g.forEach(([id, d]) => b.set(ref('examqs', id), d))) }
    jobs.push(b => b.set(ref('examfiles', fileId), { round: link.round, key, name, topicRaw: topicRaw.slice(0, 200), n: docs.length, size: buf.length, parts, at }))
    total += docs.length
  }
  return { jobs, total }
}
// Saves step by step; if the connection drops, calling it again goes on from where it stopped.
export async function sendJobs(work, step) {
  await playerSignIn(); const all = work.all ||= work.jobs.length
  while (work.jobs.length) { const b = writeBatch(db()); work.jobs[0](b); await b.commit(); work.jobs.shift(); step?.((all - work.jobs.length) / all) }
}
