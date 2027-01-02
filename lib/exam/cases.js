// MEQ cases and OSCE stations: reads teachers' Word files in any layout, and writes them all in one layout.
// No AI: rules only. Runs in the browser (loaded only when needed). No exam content is kept in the code.
// MEQ:  { parts: [{ s: case text, min, imgs, qs: [{ t: question, a: model answer, s: points }] }] }   one part = one page
// OSCE: { ins, min, pass, sec: [{ t, ck: [{ t, s: full points, h: partly done | null, hn: its note, sp: patient's reply }] }], note }
import { readLines, pack, run, par, pic, size, num } from './doc'
import { total } from './items'

const D = '[\\d๐-๙]+(?:\\.[\\d๐-๙]+)?', dec = s => { const [a, b] = s.split('.'); return b ? +(num(a) + '.' + num(b)) : num(a) }
const PTS = new RegExp(`(${D})\\s*(?:points?|pts?(?![a-z])|marks?|คะแนน)`, 'i'), PTS2 = new RegExp(`คะแนน(?:เต็ม|รวม)?\\s*[:=]?\\s*(${D})`), MIN = new RegExp(`(${D})\\s*(?:minutes?|mins?(?![a-z])|นาที)`, 'i')
const metaOf = t => { const p = t.match(PTS) || t.match(PTS2), m = t.match(MIN); return { s: p ? dec(p[1]) : null, min: m ? dec(m[1]) : null, all: /total|รวม|ทั้งหมด/i.test(t) } }
// "(20 points, 3 minutes)" taken out of the text
const noMeta = t => t.replace(/\s*[([][^()[\]]*[)\]]/g, m => PTS.test(m) || PTS2.test(m) || MIN.test(m) ? '' : m).trim()
const onlyMeta = t => (PTS.test(t) || PTS2.test(t) || MIN.test(t)) && !t.replace(new RegExp(D, 'g'), '').replace(/points?|pts?|marks?|minutes?|mins?|total|time|score|and|คะแนน|เต็ม|นาที|เวลา|รวม|ทั้งหมด|และ|[\s()[\],.:;=/–-]/gi, '')
const DOTS = /[.…_‥]{6,}/g, clean = t => t.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim()
const HEAD = /^(?:ข้อ)?(?:หัวข้อ|ชื่อเรื่อง|เรื่อง|topic|title)(?:เรื่อง)?\s*[:：]?\s*(.+)$/i
const ANS = /^[([]?\s*(?:(?:model\s+|suggested\s+)?answers?(?:\s*keys?)?(?![a-z])|keys?\s*[:：]|(?:แนว|ตัวอย่าง)?(?:คำ)?ตอบ(?=\s|[:：]|$)|(?:แนว)?(?:คำ)?เฉลย|แนวคำตอบ)\s*[:：=–-]?\s*[)\]]?\s*/i
const PART = /^(?:ตอน(?:ที่)?|ส่วนที่|ข้อ(?:ที่)?|part|page|หน้า(?:ที่)?)\s*([\d๐-๙]{1,2})\s*(?:[.):：]|(?=\s|$))\s*/i, NUMD = /^([\d๐-๙]{1,2})\s*[.)](?![\d๐-๙])\s*/
const ASK = /[?？]|\b(what|which|how|why|list|describe|explain|give|state|name|please|outline|interpret|management|treatment|investigations?|diagnos[ie]s)\b|จง|อะไร|อย่างไร|ใด|บอก|กี่|ทำไม|อธิบาย|ระบุ|ให้(?:การ|เหตุผล)/i
const letter = i => i < 26 ? String.fromCharCode(97 + i) : String(i + 1)
const mark = l => l.label ? l.label.k === 'let' ? letter(l.label.i) + '. ' : l.label.k === 'num' ? l.label.n + '. ' : '- ' : ''
const say = s => /^(?:[pd]?dx)?$/i.test(s) ? [] : [s]
const fileName = f => (f || '').replace(/\.docx?$/i, '').replace(/[_]+/g, ' ').replace(/ข้อสอบ|\b(MEQ|OSCE)\b|(?:นักศึกษาแพทย์)?\s*ปี\s*\d/gi, ' ').replace(/\s+/g, ' ').trim()
const cellText = c => c.lines.map(l => clean(mark(l) + l.t)).filter(Boolean).join('\n')
const pics = a => a.filter(x => x !== 'unsupported')

// lines for reading: tables become text, runs of dots become an answer space
function flat(raw) {
  const out = []
  for (const l of raw) {
    if (l.rows) {
      for (const r of l.rows) {
        if (r.length === 1) { out.push(...flat(r[0].lines)); continue }
        out.push({ t: r.map(c => cellText(c).replace(/\n/g, ' ')).filter(Boolean).join(' | '), imgs: r.flatMap(c => c.lines.flatMap(x => x.imgs || [])), label: null })
      }
      continue
    }
    const gap = (l.t.match(DOTS) || []).length > 0, t = clean(l.t.replace(DOTS, ' '))
    out.push({ t, gap, imgs: l.imgs, label: l.label, pb: l.pb })
  }
  return out
}

// ---------- MEQ ----------
// the last sentence of a paragraph is the question, what comes before it is the case
function split(t) {
  const m = t.match(/^([\s\S]*[.!)\]])\s+((?:what|which|how|why|please|list|describe|from|give|according|state|name)\b[^.]*[?？]?.*)$/i)
  return m && /[?？]/.test(m[2]) && m[1].length > 8 ? [m[1].trim(), m[2].trim()] : ['', t]
}
export async function parseMeq(buf, file) {
  const L = flat(await readLines(buf, true)), items = []
  let it, part, mode, open, list, ansN, pre, named = false // named: parts are called ตอนที่ 1, Part 1... so a bare 1. is a question
  const begin = name => { it = { name, parts: [], warn: [], bad: 0 }; items.push(it); part = null; mode = 'case'; open = []; list = null; pre = [] }
  const newPart = () => { part = { s: [], min: null, imgs: [], qs: [], say: null }; it.parts.push(part); mode = 'case'; open = []; ansN = 0 }
  const pair = () => { // model answers go to the questions asked since the last answers
    if (!open.length) return
    const segs = open.seg || [], qs = open
    if (segs.length === qs.length) qs.forEach((q, i) => { q.a = segs[i].join('\n') })
    else if (segs.length) {
      const all = segs.flat(), nos = all.map((x, i) => /^(?:[\d๐-๙]+\.)?[\d๐-๙]+[.)]?\s/.test(x) ? i : -1).filter(i => i >= 0)
      const at = nos.length === qs.length && nos[0] === 0 ? nos : qs.map(q => { const w = q.t.toLowerCase().match(/[a-zก-๙]{4,}/)?.[0]; return w ? all.findIndex(x => x.toLowerCase().startsWith(w)) : -1 })
      if (qs.length > 1 && at[0] === 0 && at.every((v, i) => v >= 0 && (!i || v > at[i - 1]))) qs.forEach((q, i) => { q.a = all.slice(at[i], at[i + 1]).join('\n') })
      else { qs[0].a = all.join('\n'); if (qs.length > 1) it.warn.push(`ตอนที่ ${it.parts.length} มีหลายคำถามแต่เฉลยรวมกัน ใส่ไว้ที่คำถามแรก`) }
    }
    open = []
  }
  const addQ = t => { const { s, min } = metaOf(t); if (min != null) part.min = (part.fresh ? 0 : part.min || 0) + min; part.fresh = false; const [c, q] = split(noMeta(t)); if (c) part.s.push(c); part.qs.push({ t: q.replace(/^[\d๐-๙]{1,2}\s*[.)](?![\d๐-๙])\s*/, ''), a: '', s }); open.push(part.qs.at(-1)); mode = 'ask' }
  // in answers: does a new question start at line i?
  const asks = i => { const l = L[i]; if (!l.t || onlyMeta(l.t) || l.label) return false; if (!PTS.test(l.t) && !MIN.test(l.t) && !/[?？]/.test(l.t)) { const n = L.slice(i + 1).find(x => x.t || x.gap); return !!(l.gap || (n?.gap && !n.t)) } if (/[?？]/.test(l.t) || MIN.test(l.t)) return true; const n = L.slice(i + 1).find(x => x.t || x.gap); return ASK.test(l.t) && (l.gap || !!n?.gap) }
  const isPart = (l, t) => {
    if (l.label) { if (l.label.k !== 'num' || l.label.lv) return 0; if (mode === 'ans' && list != null && l.label.list !== list) return 0; return list == null || l.label.list === list ? l.label.n : 0 }
    const m = t.match(PART) || t.match(NUMD); if (!m || list != null) return 0
    const n = num(m[1]), last = it.parts.length
    if (PART.test(t)) { named = true; return n }
    if (named) return 0
    if (mode === 'ans' && (n === ansN + 1)) { if (!(n === last + 1 && (asksSoon(L.indexOf(l)) && t.length > 60))) { ansN = n; return 0 } }
    return n === last + 1 ? n : 0
  }
  const asksSoon = i => { for (let k = i; k < L.length && k < i + 30; k++) { if (L[k].gap || /[?？]/.test(L[k].t) || MIN.test(L[k].t)) return true; if (k > i && ANS.test(L[k].t)) return false } return false }
  begin('')
  for (let i = 0; i < L.length; i++) {
    const l = L[i]; let t = l.t
    const h = !l.label && t.length < 160 && t.match(HEAD)
    if (h && (mode !== 'case' || !part)) { if (part) { pair(); begin(noMeta(h[1])) } else it.name ||= noMeta(h[1]); continue }
    if (isPart(l, t)) { pair(); newPart(); if (l.label) list = l.label.list; else t = t.replace(PART, '').replace(NUMD, '') }
    if (!part) { if (t || l.imgs.length) pre.push({ ...l, t }); continue }
    if (mode === 'ans') {
      if (!l.label && t && asks(i) && !ANS.test(t)) { /* a new question, handled below */ }
      else if (!l.label && t && !onlyMeta(t) && !ANS.test(t) && (!L[i - 1]?.t || l.pb)) { // text after a gap: the next case, when a question follows it before more answers
        let k = i; while (k < L.length && !(L[k].label && isPart(L[k], L[k].t)) && !ANS.test(L[k].t) && !asks(k)) k++
        if (!(k < L.length && !ANS.test(L[k].t) && !L[k].label)) { if (!onlyMeta(t)) open.seg.at(-1).push(t); part.imgs.push(...pics(l.imgs)); continue }
      } else {
        if (onlyMeta(t)) { const m = metaOf(t); if (m.min != null) part.min = m.min; if (m.s != null && m.all) part.say = m.s; continue }
        const a = t.match(ANS)
        if (a) { const r = t.slice(a[0].length).trim(); open.seg.push(say(r)); continue }
        if (t) open.seg.at(-1).push(mark(l) + t); part.imgs.push(...pics(l.imgs)); continue
      }
      // leaving the answers: its own time limit or new case text means a new page
      const o = part; pair(); mode = 'case'; let k = i, txt = 0, tm = false
      while (k < L.length && !L[k].gap && !ANS.test(L[k].t) && !(k > i && isPart(L[k], L[k].t))) { if (MIN.test(L[k].t)) tm = true; if (!asks(k) && !onlyMeta(L[k].t)) txt += L[k].t.length; if (L[k].imgs.length) txt += 99; k++ }
      if (k < L.length && L[k].gap && MIN.test(L[k].t)) tm = true
      if (tm || txt > 40) newPart(); else { part = o }
      if (!tm && txt <= 40) part.fresh = false
    }
    part.imgs.push(...pics(l.imgs)); if (l.imgs.length > pics(l.imgs).length) it.warn.push('มีรูปที่เปิดไม่ได้')
    const a = t.match(ANS)
    if (a && (part.qs.length || part.s.length)) {
      if (!open.length) { // nothing was recognised as a question: take the last line of the case
        while (part.s.length && !part.s.at(-1)) part.s.pop()
        if (part.s.length) addQ(part.s.pop()); else { part.qs.push({ t: '', a: '', s: null }); open.push(part.qs.at(-1)) }
      }
      const r = t.slice(a[0].length).trim(); open.seg = [say(r)]; mode = 'ans'; ansN = num(r.match(NUMD)?.[1] || '0'); continue
    }
    if (!t) { if (part.s.length && part.s.at(-1) && mode === 'case') part.s.push(''); if (l.gap && mode === 'case' && !open.length && part.s.some(Boolean)) { while (!part.s.at(-1)) part.s.pop(); addQ(part.s.pop()) } continue }
    const txt = mark(l.label && isPart(l, t) ? { ...l, label: null } : l) + t
    if (onlyMeta(t)) {
      const m = metaOf(t), q = open.at(-1)
      if (m.all && m.s != null) { part.say = m.s; if (m.min != null) part.min = m.min; continue }
      if (q && q.s == null) { q.s = m.s; if (m.min != null) part.min = (part.min || 0) + m.min; continue }
      while (part.s.length && !part.s.at(-1)) part.s.pop()
      if (part.s.length && m.s != null) { const s = part.s.pop(); addQ(`${s} (${m.s} points${m.min != null ? `, ${m.min} minutes` : ''})`); continue }
      if (m.min != null) part.min = m.min; if (m.s != null) part.say = m.s; continue
    }
    const m = metaOf(t)
    if (m.s != null && !(m.all && !/[?？]/.test(t))) addQ(t)
    else if (m.min != null && /\(/.test(t)) { part.min = m.min; const n = L.slice(i + 1).find(x => x.t || x.gap); if (l.gap || (n?.gap && !n.t)) { part.min = null; addQ(t) } else part.s.push(noMeta(txt)) }
    else if (l.gap) addQ(t)
    else part.s.push(txt)
  }
  pair()
  const out = items.map((x, i) => {
    if (!x.parts.length) { const s = (x === it ? pre : []).filter(l => l.t && !/^ข้อสอบ|รายวิชา|^\(?MEQ\)?$/i.test(l.t)).map(l => mark(l) + l.t); if (!s.length && !(x === it && pre.some(l => l.imgs.length))) return null; x.parts.push({ s, min: null, qs: [{ t: '', a: '', s: null }], imgs: x === it ? pre.flatMap(l => pics(l.imgs)) : [] }); x.warn.push('แยกตอนและคำถามไม่ได้ ใส่ข้อความทั้งหมดไว้ในตอนที่ 1') }
    const parts = x.parts.map((p, n) => {
      const s = p.s.join('\n').replace(/\n{3,}/g, '\n\n').trim(), sum = p.qs.reduce((a, q) => a + (q.s || 0), 0)
      if (p.say != null && p.qs.length === 1 && p.qs[0].s == null) p.qs[0].s = p.say
      else if (p.say != null && p.qs.every(q => q.s != null) && Math.abs(p.say - sum) > .01) { x.warn.push(`ตอนที่ ${n + 1} ในไฟล์เขียนว่า ${p.say} คะแนน แต่คำถามย่อยรวมได้ ${sum}`) }
      if (!p.qs.length) { const ls = s.split('\n'), q = ls.length > 1 && ASK.test(ls.at(-1)) ? ls.pop() : ''; p.qs.push({ t: q, a: '', s: null }); return { s: ls.join('\n').trim(), min: p.min, imgs: p.imgs, qs: p.qs } }
      return { s, min: p.min, imgs: p.imgs, qs: p.qs }
    })
    return { name: x.name || fileName(file) + (items.length > 1 ? ` ${i + 1}` : ''), d: { parts }, warn: [...new Set(x.warn)] }
  })
  return out.filter(Boolean)
}

// ---------- OSCE ----------
const ONLYN = /^[\s]*([\d๐-๙]+(?:\.[\d๐-๙]+)?)(?![\d๐-๙.])\s*(?:คะแนน|points?|pts?)?\s*([\s\S]*)$/i, ITEMN = /^([\d๐-๙]+(?:\.[\d๐-๙]+)*)[.)]?\s+(?=\S)/
const isSheet = l => l.rows?.length > 1 && l.rows.filter(r => r.length > 1 && r.slice(1).some(c => ONLYN.test(cellText(c)) && cellText(c).length < 60)).length >= 1 || l.rows?.some(r => r.length > 1 && /ปฏิบัติ|ไม่ทำ|ประเมิน|checklist/i.test(r.map(cellText).join(' ')))
const SKIP = /^(?:ชื่อ(?:ผู้เข้าสอบ|นักศึกษา)|ลายมือชื่อ|ลงชื่อ|overall\s+performance|โจทย์และคำสั่ง(?:สำหรับ.*)?$|คำแนะนำสำหรับ(?:ผู้คุมสอบ|กรรมการ|อาจารย์)\s*$|(?:ชื่อ)?ผู้ประเมิน|□)/i
export async function parseOsce(buf, file) {
  const raw = [], spread = a => a.forEach(l => l.rows && !isSheet(l) ? l.rows.forEach(r => r.length === 1 ? spread(r[0].lines) : raw.push({ t: r.map(c => cellText(c).replace(/\n/g, ' ')).filter(Boolean).join(' | '), imgs: [], label: null })) : raw.push(l)); spread(await readLines(buf, true))
  const items = []; let it, ins, by, cur, where
  const begin = () => { it = { name: '', d: { ins: '', min: null, pass: null, imgs: [], sec: [], note: '' }, warn: [], note: [] }; ins = it.ins = []; by = it.by = {}; cur = null; where = 'ins'; items.push(it) }
  begin()
  for (const l of raw) {
    if (l.rows) { sheet(l.rows); where = 'after'; continue }
    it.d.imgs.push(...pics(l.imgs)); const t = clean(l.t.replace(DOTS, ' ')), full = mark(l) + t
    if (where === 'after' && /^(?:โจทย์(?:และคำสั่ง)?|สถานี(?:ที่)?|station)(?:\s|$|[:：\d])/i.test(t)) begin()
    if (!t) { if (ins.length && ins.at(-1) && where === 'ins') ins.push(''); continue }
    if (SKIP.test(t)) continue
    const nm = t.match(/^(?:แบบ(?:ประเมิน|ให้คะแนน|ตรวจสอบ)(?:ทักษะ|รายการ)?)\s*(?:เรื่อง)?\s*[:：]?\s*(.*)$/) || t.match(/^(?:หัวข้อ|เรื่อง|ชื่อสถานี|station\s*\d*\s*[:：]|สถานี(?:ที่)?\s*\d*\s*[:：])\s*[:：]?\s*(.+)$/i)
    if (nm) { if (nm[1]) it.name ||= nm[1].trim(); continue }
    const tm = t.match(MIN); if (tm && it.d.min == null && /เวลา|time|^\(?\s*[\d๐-๙]+\s*(?:นาที|min)/i.test(t) && t.length < 60) { it.d.min = dec(tm[1]); continue }
    const ps = t.match(/เกณฑ์ผ่าน\D*([\d๐-๙]+)/); if (ps) { it.d.pass = num(ps[1]); continue }
    if (where === 'ins') { ins.push(full); continue }
    // after the score table: what the patient answers, item by item
    const n = t.match(ITEMN), key = n ? n[1].replace(/[๐-๙]/g, d => num(d)) : l.label?.k === 'num' ? String(l.label.n) : null
    const say = t.match(/^(?:ผู้ป่วย(?:ตอบ|จำลอง)?|คนไข้(?:ตอบ)?|SP|patient)\s*(?:ตอบ)?\s*[:：]\s*(.*)$/i)
    if (key && by[key] && !say) { cur = by[key]; const two = t.match(/(?:ผู้ป่วยตอบ|ตอบ)\s*[:：]\s*(.+)$/); if (two) cur.sp = two[1]; continue }
    if (cur) { const s = say ? say[1] : full; if (s) cur.sp = cur.sp ? cur.sp + '\n' + s : s }
    else it.note.push(full)
  }
  function sheet(rows) {
    const d = it.d; let sec = null, cols = null
    for (const r of rows) {
      let c = r.map(cellText); const all = clean(c.join(' ').replace(/\n/g, ' ')); if (!all) continue
      d.imgs.push(...r.flatMap(x => x.lines.flatMap(y => pics(y.imgs || []))))
      if (/^เกณฑ์ผ่าน|^passing/i.test(all)) { const m = all.match(/([\d๐-๙]+)/); if (m) d.pass = num(m[1]); continue }
      if (/^(?:คะแนน(?:ที่ได้|รวม|เต็ม)|รวม|total)/i.test(all)) { const m = all.match(/\/?\s*([\d๐-๙]+)\s*(?:คะแนน)?\s*$/); if (m) it.say = num(m[1]); continue }
      if (/^overall|^ลายมือชื่อ|^ผู้ประเมิน/i.test(all)) continue
      if (!sec && !cols && /หัวข้อ|รายการ|ประเมิน|ปฏิบัติ|checklist|item/i.test(all) && !c.slice(1).some(x => ONLYN.test(x))) { cols = c; continue }
      if (cols && !sec && !c[0] && !c.slice(1).some(x => ONLYN.test(x))) continue // second heading row
      // a column of its own for the item number
      if (c.length > 2 && (/^[\d๐-๙]+(?:\.[\d๐-๙]+)*[.)]?$/.test(c[0]) || (!c[0] && c[1])) && !ONLYN.test(c[1])) c = [c[0] + ' ' + c[1], ...c.slice(2)]
      const lab = r[0].lines.find(x => x.label)?.label, t0 = c[0].trim(), n = t0.match(ITEMN), rest = clean((n ? t0.slice(n[0].length) : t0).replace(/\n/g, ' '))
      const v = c.slice(1).map(x => x.trim().match(ONLYN)).filter(Boolean).map(m => ({ v: dec(m[1]), note: m[2].replace(/\s+/g, ' ').trim() }))
      if (!v.length) {
        const pts = t0.match(/[([]?\s*([\d๐-๙]+(?:\.[\d๐-๙]+)?)\s*(?:คะแนน|points?|marks?)\s*[)\]]?/i), head = r.length === 1 || pts || (n && !/\./.test(n[1]) && !lab) || r[0].lines.every(x => !x.t.trim() || x.f?.filter(y => y & 1).length > x.f.length / 2)
        if (head) { sec = { t: clean(rest.replace(pts?.[0] || '\u0000', ' ')), ck: [], say: pts ? dec(pts[1]) : null, n: n?.[1] }; d.sec.push(sec); continue }
      }
      if (!rest) continue
      if (!sec) { sec = { t: 'รายการประเมิน', ck: [] }; d.sec.push(sec) }
      const s = v.length ? Math.max(...v.map(x => x.v)) : null, mid = v.filter(x => x.v > 0 && x.v < s).sort((a, b) => b.v - a.v), k = { t: rest, s: s || null, h: mid[0]?.v ?? null, hn: mid[0]?.note || v.find(x => x.v === s)?.note || '', sp: '' }, at = `${d.sec.length}.${sec.ck.length + 1}`
      if (mid.length > 1) it.warn.push(`ข้อ ${at} มีคะแนนบางส่วนหลายระดับ เก็บไว้ระดับเดียว`)
      if (v.length && cols && c.length > 3 && !v.some(x => x.v === 0)) it.warn.push(`ข้อ ${at} ในไฟล์ไม่มีคะแนนช่อง "ไม่ปฏิบัติ" ใช้ 0`)
      sec.ck.push(k); by[n ? n[1].replace(/[๐-๙]/g, x => num(x)) : at] = k; if (!by[at]) by[at] = k
    }
  }
  return items.map((x, i) => {
    const d = x.d; d.sec = d.sec.filter(s => s.ck.length)
    d.ins = x.ins.join('\n').replace(/\n{3,}/g, '\n\n').trim(); d.note = x.note.join('\n')
    if (!d.ins && !d.sec.length && !d.imgs.length) return null
    const pts = s => s.ck.reduce((a, c) => a + (c.s || 0), 0)
    d.sec.forEach((s, n) => { if (s.say != null && s.ck.every(c => c.s) && s.say !== pts(s)) x.warn.push(`หมวด ${n + 1} ในไฟล์เขียนว่า ${s.say} คะแนน แต่รายการรวมได้ ${pts(s)}`) })
    const sum = d.sec.reduce((a, s) => a + pts(s), 0)
    if (x.say != null && sum && x.say !== sum) x.warn.push(`คะแนนเต็มในไฟล์เขียนว่า ${x.say} แต่รายการรวมได้ ${sum}`)
    if (!d.sec.length) { x.warn.push('ไม่พบตารางให้คะแนน'); d.sec = [{ t: 'รายการประเมิน', ck: [{ t: '', s: null, h: null, hn: '', sp: '' }] }] }
    if (!d.ins) x.warn.push('ไม่พบโจทย์สำหรับผู้เข้าสอบ')
    d.sec = d.sec.map(s => ({ t: s.t, ck: s.ck }))
    return { name: x.name || fileName(file) + (items.length > 1 ? ` ${i + 1}` : ''), d, warn: [...new Set(x.warn)] }
  }).filter(Boolean)
}

// ---------- write ----------
const WIDE = 9638, cell = (inner, w, o = {}) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${o.span ? `<w:gridSpan w:val="${o.span}"/>` : ''}${o.v ? `<w:vMerge${o.v === 1 ? ' w:val="restart"' : ''}/>` : ''}${o.bd || ''}${o.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>` : ''}<w:vAlign w:val="${o.top ? 'top' : 'center'}"/></w:tcPr>${inner}</w:tc>`
const edge = (w = 6, c = '444444', s = 'single') => ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(x => `<w:${x} w:val="${s}" w:sz="${w}" w:space="0" w:color="${c}"/>`).join('')
const tbl = (grid, rows, o = {}) => `<w:tbl><w:tblPr><w:tblW w:w="${grid.reduce((a, b) => a + b, 0)}" w:type="dxa"/><w:tblBorders>${o.none ? edge(0, 'auto', 'nil') : edge(o.w)}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${grid.map(g => `<w:gridCol w:w="${g}"/>`).join('')}</w:tblGrid>${rows.join('')}</w:tbl>`
const row = (cells, head) => `<w:tr><w:trPr><w:cantSplit/>${head ? '<w:tblHeader/>' : ''}</w:trPr>${cells.join('')}</w:tr>`
const thin = brk => `<w:p><w:pPr>${brk ? '<w:pageBreakBefore/>' : ''}<w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>`
const LINE = 27, dots = '<w:p><w:pPr><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="' + WIDE + '"/></w:tabs><w:spacing w:before="0" w:after="0" w:line="' + LINE * 20 + '" w:lineRule="exact"/></w:pPr><w:r><w:tab/></w:r></w:p>'
// heading of every page: title on the left, a box for the name on the right
const box4 = ['top', 'left', 'bottom', 'right'].map(x => `<w:${x} w:val="single" w:sz="6" w:space="0" w:color="444444"/>`).join('')
const top = (title, sub, brk) => thin(brk) + tbl([6700, WIDE - 6700], [row([cell(par(run(title, { b: 1 })) + (sub ? par(run(sub, { b: 1 })) : ''), 6700), cell(par(run('ชื่อผู้เข้าสอบ', { color: '999999', sz: 28 }), { after: 300 }), WIDE - 6700, { bd: `<w:tcBorders>${box4}</w:tcBorders>`, top: 1 })])], { none: 1 })
// heights in points, measured with the exam font, so each MEQ part can be fitted to one page
let pen
async function measure() {
  if (pen) return pen
  const f = new FontFace('JaSarabun', 'url(/exam/THSarabunNew.ttf)'); await f.load(); document.fonts.add(f)
  const g = document.createElement('canvas').getContext('2d'); g.font = '16px JaSarabun'
  return pen = (t, b) => String(t || '').split('\n').reduce((a, l) => a + Math.max(1, Math.ceil(g.measureText(l).width * (b ? 1.1 : 1.04) / 474)), 0) * 22
}
const ROOM = 728
export async function buildMeq(items, title) {
  const h = await measure(), imgs = []; let b = '', first = true
  for (const [i, x] of items.entries()) for (const [j, p] of x.d.parts.entries()) {
    const im = []; for (const s of p.imgs || []) { const [w, hh] = await size(s); im.push([s, w * .75, hh * .75]) } // points
    const pts = p.qs.reduce((a, q) => a + (+q.s || 0), 0), meta = `(Total ${pts} points${p.min ? `, ${p.min} minutes` : ''})`
    const text = 50 + h(title, 1) + 22 + 26 + h(p.s) + p.qs.reduce((a, q) => a + h(q.t + ' (00 points)', 1) + 10, 0), least = p.qs.length * 3 * LINE
    // pictures side by side; smaller when the page would overflow
    const per = Math.min(2, im.length) || 1, rows = Math.ceil(im.length / per), want = im.length ? Math.max(...im.map(v => v[2] * Math.min(1, (per > 1 ? 232 : 400) / v[1]))) : 0
    const high = im.length ? Math.max(90, Math.min(want, (ROOM - text - least) / rows - 10)) : 0
    const free = Math.max(0, ROOM - text - rows * (high + 10)), lines = Math.floor(free / LINE), most = q => Math.max(4, Math.min(20, Math.round((+q.s || 5) * 1.2)))
    b += top(title, `ข้อ ${i + 1} ตอนที่ ${j + 1}/${x.d.parts.length}`, !first) + par(run(meta, { b: 1 }), { before: 60, after: 60 }); first = false
    for (const t of (p.s || '').split('\n')) if (p.s) b += par(run(t))
    for (let k = 0; k < im.length; k += per) b += par(im.slice(k, k + per).map(([s, w, hh]) => { const z = Math.min(1, high / hh, (per > 1 ? 232 : 400) / w); imgs.push(s); return pic(imgs.length, w * z / .75, hh * z / .75) }).join(run('  ')), { before: 60, after: 60, jc: 'center' })
    const sum = p.qs.reduce((a, q) => a + most(q), 0)
    for (const q of p.qs) b += par(run(`${q.t}${q.s ? ` (${q.s} points)` : ''}`, { b: 1 }), { before: 160, next: 1 }) + dots.repeat(Math.max(3, Math.min(most(q), Math.floor(lines * most(q) / sum))))
  }
  return pack(b, imgs)
}
export async function buildIns(items) {
  const imgs = []; let b = ''
  for (const [i, x] of items.entries()) {
    const d = x.d; let inner = par('', { after: 60 })
    for (const t of (d.ins || '').split('\n')) inner += par(run(t, { sz: 40, b: /^(โจทย์|คำสั่ง)\s*:?$/.test(t.trim()) }), { after: 40 })
    for (const s of d.imgs || []) { imgs.push(s); const [w, h] = await size(s); inner += par(pic(imgs.length, w, h), { jc: 'center', before: 80 }) }
    if (d.min) inner += par(run(`(เวลา ${d.min} นาที)`, { sz: 40, b: 1 }), { jc: 'center', before: 360, after: 200 })
    b += par(run(`สถานีที่ ${i + 1}   โจทย์และคำสั่งสำหรับผู้เข้าสอบ`, { b: 1, sz: 40 }), { brk: i > 0, after: 240 }) + tbl([WIDE], [`<w:tr>${cell(inner, WIDE, { top: 1 })}</w:tr>`], { w: 12 }) + thin()
  }
  return pack(b, imgs)
}
export async function buildSheet(items) {
  const G = [5838, 1200, 1400, 1200], sz = 28, mid = (t, o = {}) => par(run(t, { sz, ...o }), { jc: 'center' }); let b = ''
  for (const [i, x] of items.entries()) {
    const d = x.d, rows = [row([cell(mid('หัวข้อการประเมิน', { b: 1 }), G[0], { v: 1 }), cell(mid('ปฏิบัติ', { b: 1 }), G[1] + G[2], { span: 2 }), cell(mid('ไม่ปฏิบัติ', { b: 1 }), G[3], { v: 1 })], 1), row([cell(par(''), G[0], { v: 2 }), cell(mid('สมบูรณ์', { b: 1 }), G[1]), cell(mid('ไม่สมบูรณ์', { b: 1 }), G[2]), cell(par(''), G[3], { v: 2 })], 1)]
    d.sec.forEach((s, n) => {
      rows.push(row([cell(par(run(`${n + 1}. ${s.t} (${s.ck.reduce((a, c) => a + (+c.s || 0), 0)} คะแนน)`, { sz, b: 1, color: 'FFFFFF' }), { next: 1 }), WIDE, { span: 4, fill: '000000' })]))
      s.ck.forEach((c, m) => rows.push(row([cell(par(run(`${n + 1}.${m + 1} ${c.t}`, { sz })), G[0]), cell(mid(c.s ?? ''), G[1]), cell(c.h == null ? par('') : mid(c.h) + (c.hn ? par(run(c.hn, { sz: 20 }), { jc: 'center' }) : ''), G[2], c.h == null ? { fill: 'D9D9D9' } : {}), cell(mid(0), G[3])])))
    })
    const end = (a, v) => row([cell(par(run(a, { sz, b: 1 })), G[0]), cell(mid(v, { b: 1 }), WIDE - G[0], { span: 3 })])
    rows.push(end('คะแนนที่ได้', `/${total('osce', d)}`)); if (d.pass) rows.push(end('เกณฑ์ผ่าน', d.pass))
    b += top(`สถานีที่ ${i + 1}   แบบประเมินทักษะเรื่อง ${x.name}`, '', i > 0) + par('', { after: 0 }) + tbl(G, rows)
      + par(run('Overall performance:  □ Clear Fail   □ Borderline   □ Clear Pass   □ Excellent   □ Outstanding', { sz }), { before: 200, next: 1 }) + par(run('ลายมือชื่อผู้ประเมิน ................................................................', { sz }), { before: 300, jc: 'right' })
    const sp = d.sec.flatMap((s, n) => s.ck.map((c, m) => c.sp ? [`${n + 1}.${m + 1} ${c.t}`, c.sp] : null)).filter(Boolean)
    if (sp.length || d.note) { b += par(run(`สถานีที่ ${i + 1}   คำแนะนำสำหรับผู้คุมสอบ`, { b: 1, sz: 36 }), { brk: 1, after: 120 }); for (const [t, v] of sp) b += par(run(t, { b: 1, sz }), { next: 1, before: 60 }) + par(run('ผู้ป่วยตอบ: ' + v, { sz }), { left: 300 }); if (d.note) b += par(run(d.note, { sz }), { before: 160 }) }
  }
  return pack(b)
}
// Word forms teachers may fill in (they may also send their own layout)
export async function buildForm(kind) {
  const p = (t, o = {}) => par(run(t, o), { after: 60 })
  if (kind === 'meq') {
    const one = (n, q) => p(`ตอนที่ ${n}`, { b: 1 }) + p('พิมพ์รายละเอียดผู้ป่วยของตอนนี้ วางรูปต่อท้ายได้') + q.map(x => p(`พิมพ์คำถาม${x}? (10 points, 3 minutes)`, { b: 1 }) + p('Answers:', { b: 1 }) + p('พิมพ์แนวเฉลย (5)') + p('พิมพ์แนวเฉลย (5)')).join('')
    return pack(p('ข้อสอบ MEQ', { b: 1, sz: 40 }) + p('หัวข้อ พิมพ์ชื่อเคส', { b: 1 }) + one(1, ['']) + one(2, ['']))
  }
  const G = [5838, 1200, 1400, 1200], r = (...v) => row(v.map((t, i) => cell(par(run(t, { sz: 28 }), i ? { jc: 'center' } : {}), G[i])))
  return pack(p('โจทย์และคำสั่งสำหรับผู้เข้าสอบ', { b: 1, sz: 40 }) + p('โจทย์', { b: 1 }) + p('พิมพ์รายละเอียดผู้ป่วย') + p('คำสั่ง', { b: 1 }) + p('1. พิมพ์คำสั่ง') + p('(เวลา 10 นาที)') + p('แบบประเมินทักษะเรื่อง พิมพ์ชื่อสถานี', { b: 1 })
    + tbl(G, [r('หัวข้อการประเมิน', 'สมบูรณ์', 'ไม่สมบูรณ์', 'ไม่ปฏิบัติ'), r('1. พิมพ์ชื่อหมวด (50 คะแนน)', '', '', ''), r('1.1 พิมพ์รายการ', '30', '15', '0'), r('1.2 พิมพ์รายการ', '20', '', '0'), r('2. พิมพ์ชื่อหมวด (50 คะแนน)', '', '', ''), r('2.1 พิมพ์รายการ', '50', '25', '0'), r('คะแนนที่ได้', '/100', '', ''), r('เกณฑ์ผ่าน', '60', '', '')])
    + p('คำแนะนำสำหรับผู้คุมสอบ', { b: 1 }) + p('1.1 พิมพ์รายการ', { b: 1 }) + p('ผู้ป่วยตอบ: พิมพ์คำตอบของผู้ป่วย ลบได้ถ้าไม่มี'))
}
