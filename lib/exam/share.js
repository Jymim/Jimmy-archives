// Questions that share one case ("โจทย์ร่วม"). Every question of a group carries the same caseId, caseStem and caseImgs;
// caseN is its place in the group once the group was arranged in the app (before that: its place in the Word file).
import { deleteField } from 'firebase/firestore'
import { patchMany, smallImage, fail, MAX_IMGS } from './db'
import { newId, caseOrder } from './spec'

const rx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const ASK = /(ใด|อะไร|อย่างไร|เท่าใด|เท่าไร|ไหน|ไร|[?？])\s*$/
// case + question typed together -> [case, question]. Only a first guess; the user checks it.
export function splitStem(s) {
  s = s.trim()
  const nl = s.lastIndexOf('\n'); if (nl > 0) return [s.slice(0, nl).trim(), s.slice(nl + 1).trim()]
  const end = [...s.matchAll(/[.!?。]\s+(?=\S)/g)].pop(); if (end) return [s.slice(0, end.index + 1).trim(), s.slice(end.index + end[0].length).trim()]
  const sp = s.search(/\s\S*$/); if (sp > 0 && /[ก-๙]/.test(s) && ASK.test(s) && s.length - sp > 8) return [s.slice(0, sp).trim(), s.slice(sp).trim()]
  return ['', s]
}
// takes the case off the front of a question, only when every word is the same
export function cutCase(stem, share) {
  const w = share.trim().split(/\s+/).filter(Boolean), m = w.length && stem.match(new RegExp('^\\s*' + w.map(rx).join('\\s+') + '\\s+(?=\\S)'))
  return m ? { text: stem.slice(m[0].length).trim(), cut: true } : { text: stem.trim(), cut: false }
}
export const whole = q => [q.caseId ? q.caseStem : '', q.stem].filter(Boolean).join('\n')
export const allImgs = q => [...(q.caseId ? q.caseImgs || [] : []), ...(q.imgs || [])]
export const matesOf = (q, qs) => q.caseId ? caseOrder(qs.filter(x => x.caseId === q.caseId)) : [q]

const LIM = 980_000 // a Firestore document holds 1 MiB
const fits = q => new Blob([JSON.stringify(q)]).size < LIM
// rows: [{ q, text, imgs }] in order. share: { id?, stem, imgs }
export async function mergeCase(rows, share) {
  if (share.imgs.length > MAX_IMGS) throw fail(`โจทย์ร่วมมีรูปได้ไม่เกิน ${MAX_IMGS} รูป`)
  const room = 330_000 / Math.max(1, share.imgs.length), caseImgs = await Promise.all(share.imgs.map(s => s.length > room ? smallImage(s, room) : s))
  const on = rows.filter(r => r.q.use).length, off = on > 0 && on < rows.length, caseId = share.id || newId(), m = {}
  rows.forEach((r, i) => {
    m[r.q.id] = { caseId, caseStem: share.stem, caseImgs, caseN: i, stem: r.text.trim(), imgs: r.imgs, ...(off ? { use: false } : {}) }
    if (!fits({ ...r.q, ...m[r.q.id] })) throw fail(`รูปของข้อย่อย ${i + 1} ใหญ่เกินไป ลบรูปบางส่วนก่อน`)
  })
  await patchMany(m); return off
}
// the questions get the whole case back, so that each still reads on its own. A group of one is no group.
export async function splitCase(mates, ids) {
  const out = mates.length - ids.length < 2 ? mates : mates.filter(q => ids.includes(q.id)), m = {}
  for (const q of out) m[q.id] = { caseId: null, caseStem: '', caseImgs: [], caseN: deleteField(), stem: whole(q), imgs: allImgs(q), use: false }
  await patchMany(m); return { all: out.length === mates.length, was: out.some(q => q.use) }
}
export async function editCase(mates, caseStem, caseImgs) {
  if (mates.some(q => !fits({ ...q, caseStem, caseImgs }))) throw fail('รูปรวมกันใหญ่เกินไป ลบรูปบางส่วนก่อน')
  await patchMany(Object.fromEntries(mates.map(q => [q.id, { caseStem, caseImgs }])))
}
