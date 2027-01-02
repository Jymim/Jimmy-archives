// Table of spec: skills, levels, topic matching, repeated-question check and set shuffling. No exam content is kept in the code.
export const SK = [['mech', 'Mechanism / indication & C/I', 'Mechanism'], ['hx', 'Hx & PE', 'Hx & PE'], ['dx', 'Diagnosis DDx', 'Diagnosis'], ['ix', 'Investigation', 'Investigation'], ['mx', 'Management', 'Management'], ['cp', 'Counseling & prevention', 'Counseling']]
export const LV = { re: 'Recall', com: 'Compre', app: 'App', eva: 'Eva', ana: 'Ana', ps: 'Problem solving' }
export const lvOf = s => ['mech', 'hx', 'cp'].includes(s) ? ['re', 'com', 'ps'] : ['re', 'com', 'app', 'eva', 'ana']
export const COLS = SK.flatMap(s => lvOf(s[0]).map(v => s[0] + '.' + v))
export const skOf = c => SK.find(x => x[0] === c.split('.')[0])[2]
export const lvName = c => LV[c.split('.')[1]]
const ABB = { mech: 'Mech', hx: 'Hx', dx: 'Dx', ix: 'Ix', mx: 'Mx', cp: 'Couns', ps: 'PS' }
export const short = c => { const [a, b] = c.split('.'); return `${ABB[a]} ${ABB[b] || LV[b]}` }
export const cname = c => c ? `${skOf(c)} / ${lvName(c)}` : ''
export const LET = 'abcdefgh'
export const SETS = 'ABCDEFGHIJ'
export const newId = (n = 12) => [...crypto.getRandomValues(new Uint8Array(n))].map(x => 'abcdefghjkmnpqrstuvwxyz23456789'[x % 31]).join('')

// "disease of pancreas" -> the topic "Pancreas disease"
export const words = s => s.toLowerCase().replace(/\b(diseases?|of|and|the)\b/g, ' ').split(/[^a-zก-๙]+/).filter(w => w.length > 2).map(w => w.slice(0, 5))
// topics in alphabetical order for lists on screen; the table of spec and the exported exam keep the round's own order
export const byName = topics => [...topics].sort((a, b) => a.name.trim().localeCompare(b.name.trim(), 'th', { sensitivity: 'base', numeric: true }))
export function matchTopic(s, topics) {
  const same = topics.find(t => t.name.trim().toLowerCase() === s.trim().toLowerCase()); if (same) return same.id
  const a = words(s); if (!a.length || !topics.length) return null
  const r = topics.map(t => { const b = words(t.name), h = a.filter(x => b.includes(x)).length; return [h ? h / a.length + h / b.length / 10 : 0, t.id] }).sort((x, y) => y[0] - x[0])
  return r[0][0] >= .5 && r[0][0] > (r[1]?.[0] || 0) ? r[0][1] : null
}

export const need = t => Object.values(t.cells).reduce((a, b) => a + b, 0)
export function tally(qs) {
  const m = {}
  for (const q of qs) if (q.use && q.topic) { m[q.topic] ||= {}; m[q.topic][q.cell] = (m[q.topic][q.cell] || 0) + 1 }
  const used = (t, c) => m[t]?.[c] || 0
  const filled = t => Object.entries(t.cells).reduce((a, [c, n]) => a + Math.min(n, used(t.id, c)), 0)
  return { used, filled, full: t => need(t) > 0 && filled(t) === need(t), over: t => Object.entries(m[t.id] || {}).some(([c, n]) => n > (t.cells[c] || 0)) }
}
export const unread = q => !q.topic || !q.cell || q.ans == null || !!q.warn?.length

// ---------- repeated questions: compares the wording (stem + choices), so small edits are still found ----------
export const plain = q => [q.caseStem || '', q.stem, ...[...q.opts].sort()].join(' ').toLowerCase().replace(/[^a-z0-9ก-๙]+/g, ' ').trim().slice(0, 700)
const grams = s => { const g = new Set(), t = s.replace(/ /g, ''); for (let i = 0; i + 5 <= t.length; i++) g.add(t.slice(i, i + 5)); return g }
const LIMIT = .6
// the questions of one case, in order
export const caseOrder = l => [...l].sort((a, b) => (a.caseN ?? a.n) - (b.caseN ?? b.n) || a.at - b.at || (a.id < b.id ? -1 : 1))
// past: [{ round, name, items: [{ id, t }] }] = questions used in other rounds
export function findRepeats(qs, past) {
  const all = [...past.flatMap(p => p.items.map(i => ({ id: i.id, g: grams(i.t), past: p.name }))), ...qs.map(q => ({ id: q.id, g: grams(plain(q)), q }))]
  const ix = new Map(), out = {}
  all.forEach((x, n) => {
    if (x.q && x.g.size > 10) {
      const hit = new Map(); for (const g of x.g) for (const k of ix.get(g) || []) hit.set(k, (hit.get(k) || 0) + 1)
      for (const [k, h] of hit) { const y = all[k]; if (y.id === x.id || (x.q.caseId && x.q.caseId === y.q?.caseId) || h / (x.g.size + y.g.size - h) < LIMIT) continue
        if (y.past) (out[x.id] ||= {}).past = y.past; else { (out[x.id] ||= {}).same = y.id; if (!out[y.id]?.same) (out[y.id] ||= {}).same = x.id } }
    }
    for (const g of x.g) { let a = ix.get(g); if (!a) ix.set(g, a = []); a.push(n) }
  })
  return out
}

// ---------- sets ----------
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const shuf = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }
// choices that point at other choices must keep their order
export const FIX = /ถูกทุกข้อ|ผิดทุกข้อ|ถูกทั้งหมด|ไม่มีข้อ(ใด)?ถูก|ถูกทั้ง|ข้อ\s*[a-eก-จ]\s*(และ|กับ)|\b(all|none|both|any) of (the )?(above|these)|\bboth\s+[a-e]\s+and\b|^\s*[a-e]\s*(and|,|&)\s*[a-e]\b/i
export function makeSet(round, qs, k) {
  const ex = round.ex, r = rng(ex.seed * 101 + k * 7919), pos = new Map(round.topics.map((t, i) => [t.id, i])), units = [], seen = {}
  const pool = qs.filter(q => q.use).sort((a, b) => (pos.get(a.topic) ?? 999) - (pos.get(b.topic) ?? 999) || a.at - b.at || a.n - b.n || (a.id < b.id ? -1 : 1))
  for (const q of pool) { if (q.caseId) { if (seen[q.caseId]) seen[q.caseId].push(q); else units.push(seen[q.caseId] = [q]) } else units.push([q]) }
  for (const u of units) if (u.length > 1) u.splice(0, u.length, ...caseOrder(u))
  const items = []; let n = 0
  for (const u of ex.sq ? shuf(units, r) : units) u.forEach((q, i) => {
    n++; let ix = q.opts.map((_, j) => j); if (ex.so && !q.opts.some(o => FIX.test(o))) ix = shuf(ix, r)
    const it = { n, id: q.id, stem: q.stem, imgs: q.imgs || [], opts: ix.map(j => q.opts[j]), ans: q.ans == null ? null : ix.indexOf(q.ans), head: null }
    if (q.caseId && !i) { if (u.length > 1) it.head = { from: n, to: n + u.length - 1, stem: q.caseStem || '', imgs: q.caseImgs || [] }; else { it.stem = `${q.caseStem || ''}\n${it.stem}`.trim(); it.imgs = [...(q.caseImgs || []), ...it.imgs] } }
    items.push(it)
  })
  return { title: ex.title, sub: (ex.sub || '').trim(), name: SETS[k], items }
}
