'use client'
// MEQ cases and OSCE stations in Firestore (MCQ questions are in db.js)
// examitems/{id}  one case or station: round, key, kind 'meq' | 'osce', name, d (see cases.js), warn, use, ord (place in the exam),
//                 file, fileId, at, n, from { round, name } while it is used by another round than its own.
// examrounds/{id}.mx { meq: { n: how many are wanted, title }, osce: { ... } }
import { query, where, onSnapshot, setDoc, updateDoc, runTransaction, Bytes, deleteField, getCountFromServer } from 'firebase/firestore'
import { col, ref, db, list, commit, fail, smallImage, PART, MAX_FILE } from './db'
import { newId } from './spec'

export const KINDS = { mcq: 'MCQ', meq: 'MEQ', osce: 'OSCE' }, UNIT = { mcq: 'ข้อ', meq: 'ข้อ', osce: 'สถานี' }
const TITLE = { meq: 'ข้อสอบรายวิชาการดูแลผู้ป่วยผ่าตัด 1 และ 2 (MEQ)', osce: 'ข้อสอบ OSCE' }
export const setOf = (round, k) => ({ n: 0, title: TITLE[k], ...round.mx?.[k] })
export const rowsOf = (k, d) => k === 'meq' ? d.parts.flatMap(p => p.qs) : d.sec.flatMap(s => s.ck)
export const total = (k, d) => rowsOf(k, d).reduce((a, r) => a + (+r.s || 0), 0)
export const lacks = (k, d) => rowsOf(k, d).filter(r => !(+r.s > 0)).length
export const minutes = (k, d) => k === 'meq' ? d.parts.reduce((a, p) => a + (+p.min || 0), 0) : +d.min || 0
export const noTime = (k, d) => k === 'meq' ? d.parts.some(p => !(+p.min > 0)) : !(+d.min > 0)
export const inUse = (items, k) => items.filter(x => x.kind === k && x.use).sort((a, b) => (a.ord || 0) - (b.ord || 0) || a.at - b.at || (a.id < b.id ? -1 : 1))
// wording used to notice a case that comes back in another round; the words every station shares are left out
export const wording = x => ({ id: x.id, stem: x.kind === 'meq' ? x.d.parts.map(p => [p.s, ...p.qs.map(q => q.t)].join(' ')).join(' ') : [x.d.ins, ...x.d.sec.flatMap(s => s.ck.map(c => c.sp))].join(' '), opts: [] })
const BLANK = { meq: { parts: [{ s: '', min: null, imgs: [], qs: [{ t: '', a: '', s: null }] }] }, osce: { ins: '', min: null, pass: null, imgs: [], note: '', sec: [{ t: '', ck: [{ t: '', s: null, h: null, hn: '', sp: '' }] }] } }

// ---------- managers ----------
export const watchItems = (round, cb, err) => onSnapshot(query(col('examitems'), where('round', '==', round)), s => cb(list(s).sort((a, b) => b.at - a.at || a.n - b.n)), err)
export const patchItem = (id, d) => updateDoc(ref('examitems', id), d)
export const deleteItem = id => commit([b => b.delete(ref('examitems', id))])
export async function addItem(round, kind) { const id = newId(20); await setDoc(ref('examitems', id), { round, key: '', kind, name: '', d: BLANK[kind], warn: [], use: false, file: 'เพิ่มเอง', fileId: null, at: Date.now(), n: 0 }); return id }
export const saveSet = (round, k, d) => updateDoc(ref('examrounds', round), { [`mx.${k}`]: d })
export const reorder = l => commit(l.map((x, i) => x.ord === i + 1 ? null : b => b.update(ref('examitems', x.id), { ord: i + 1 })).filter(Boolean))
// old ones: never used, still in a round that has ended
const few = (ids, n = 30) => Array.from({ length: Math.ceil(ids.length / n) }, (_, i) => ids.slice(i * n, i * n + n))
const oldQ = (k, ids) => query(col('examitems'), where('round', 'in', ids), where('kind', '==', k), where('use', '==', false))
export const countOld = async (k, ids) => (await Promise.all(few(ids).map(g => getCountFromServer(oldQ(k, g))))).reduce((a, s) => a + s.data().count, 0)
export function watchOldItems(k, ids, cb, err) {
  const g = few(ids), got = {}; if (!g.length) { cb([]); return () => {} }
  const stops = g.map((x, i) => onSnapshot(oldQ(k, x), s => { got[i] = list(s); if (Object.keys(got).length === g.length) cb(Object.values(got).flat().sort((a, b) => b.at - a.at)) }, err))
  return () => stops.forEach(f => f())
}
export const borrowItem = (x, round, name, ord) => runTransaction(db(), async tx => {
  const at = ref('examitems', x.id), home = ref('examrounds', x.round), s = (await tx.get(at)).data(), h = (await tx.get(home)).data()
  if (!s || s.use || s.round !== x.round || !h?.ended) throw fail('ข้อนี้ถูกรอบอื่นใช้ไปแล้ว หรือรอบเดิมถูกเปิดใหม่')
  tx.update(at, { round, use: true, ord, from: { round: x.round, name } })
})
// stop using it; an old one goes back to its own round
export const unuseItem = (x, d = {}) => patchItem(x.id, x.from ? { ...d, use: false, round: x.from.round, from: deleteField() } : { ...d, use: false })

export const saveUsedItems = (round, kind, items) => setDoc(ref('examused', `${round.id}-${kind}`), { name: round.name, kind, round: round.id, items })

// ---------- teachers ----------
const cutS = (s, n) => String(s || '').slice(0, n)
export async function readItems(files, kind, key, link) {
  const { parseMeq, parseOsce } = await import('./cases'), jobs = [], at = Date.now(); let n = 0, rows = 0
  for (const f of files) {
    if (/\.doc$/i.test(f.name)) throw fail(`${f.name} เป็น Word รุ่นเก่า เปิดใน Word แล้วบันทึกเป็น .docx ก่อน`)
    if (f.size > MAX_FILE) throw fail(`${f.name} ใหญ่เกิน 14 MB`)
    const buf = new Uint8Array(await f.arrayBuffer()), fileId = newId(20), name = f.name.slice(0, 150)
    if (buf[0] !== 0x50 || buf[1] !== 0x4b) throw fail(`${f.name} ไม่ใช่ไฟล์ .docx`)
    let got = []; try { got = await (kind === 'meq' ? parseMeq : parseOsce)(buf.slice().buffer, f.name) } catch (e) { console.warn('read', f.name, e) }
    const docs = []
    for (const [i, x] of got.entries()) {
      const warn = [...x.warn], all = kind === 'meq' ? x.d.parts.flatMap(p => p.imgs) : x.d.imgs, room = Math.min(260_000, 620_000 / Math.max(1, all.length))
      const shrink = async a => { const o = []; for (const s of a) try { o.push(await smallImage(s, room)) } catch { warn.push('มีรูปที่เปิดไม่ได้') } return o }
      const d = kind === 'meq' ? { parts: [] } : { ...x.d, ins: cutS(x.d.ins, 7000), note: cutS(x.d.note, 7000), imgs: await shrink(x.d.imgs), sec: x.d.sec.slice(0, 20).map(s => ({ t: cutS(s.t, 300), ck: s.ck.slice(0, 60).map(c => ({ ...c, t: cutS(c.t, 600), hn: cutS(c.hn, 200), sp: cutS(c.sp, 1500) })) })) }
      if (kind === 'meq') for (const p of x.d.parts.slice(0, 20)) d.parts.push({ s: cutS(p.s, 7000), min: p.min, imgs: await shrink(p.imgs), qs: p.qs.slice(0, 20).map(q => ({ t: cutS(q.t, 2000), a: cutS(q.a, 5000), s: q.s })) })
      docs.push({ round: link.round, key, kind, name: cutS(x.name, 200), d, warn: [...new Set(warn)].slice(0, 20).map(w => w.slice(0, 300)), use: false, file: name, fileId, at, n: i }); rows += kind === 'meq' ? d.parts.length : rowsOf(kind, d).length
    }
    const parts = Math.ceil(buf.length / PART)
    for (let i = 0; i < parts; i++) jobs.push(b => b.set(ref('examfiles', fileId, 'parts', String(i)), { key, d: Bytes.fromUint8Array(buf.slice(i * PART, (i + 1) * PART)) }))
    for (const d of docs) { const id = newId(20); jobs.push(b => b.set(ref('examitems', id), d)) }
    jobs.push(b => b.set(ref('examfiles', fileId), { round: link.round, key, name, topicRaw: KINDS[kind], n: docs.length, size: buf.length, parts, at })); n += docs.length
  }
  return { jobs, total: n, rows }
}
