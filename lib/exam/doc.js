// Reads teachers' Word exam files (any numbering / answer style) and writes one uniform exam .docx per set.
// No AI: rules only. Runs in the browser (loaded only when needed).
import JSZip from 'jszip'


const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const B = 1, C = 2, H = 4, U = 8 // bold, coloured, highlighted, underlined
const kids = (e, n) => e ? [...e.childNodes].filter(x => x.localName === n) : []
const kid = (e, n) => kids(e, n)[0]
const val = e => e ? (e.getAttributeNS(W, 'val') ?? e.getAttribute('w:val')) : null
const LET = 'abcde', TH = 'กขคงจ', THN = '๐๑๒๓๔๕๖๗๘๙'
const letIx = c => { c = c.toLowerCase(); const i = LET.indexOf(c); return i >= 0 ? i : TH.indexOf(c) }
export const num = s => +s.replace(/[๐-๙]/g, d => THN.indexOf(d))
// 10 with a raised 3 must not become 103
const UP = Object.fromEntries([...'0123456789+-=()n'].map((c, i) => [c, '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ'[i]])), DOWN = Object.fromEntries([...'0123456789+-=()'].map((c, i) => [c, '₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎'[i]]))
const script = (s, v) => { const m = v === 'superscript' ? UP : v === 'subscript' ? DOWN : null; return m && [...s].every(c => m[c] || c === ' ') ? [...s].map(c => m[c] || c).join('') : m === UP ? '^' + s : s }
const SYM = { B0: '°', B3: '≥', A3: '≤', B1: '±', 61: 'α', 62: 'β', 67: 'γ', '6D': 'μ', AE: '→', AD: '↑', AF: '↓', B4: '×', D7: '×', 44: 'Δ', B9: '≠', BB: '≈' }
const SKILL = [['mech', /mechanism|patho|indication|contraindication|c\/i/i], ['hx', /\bhx\b|history|\bp\.?e\.?\b|physical exam/i], ['dx', /diagnos|\bd?dx\b/i], ['ix', /investigat|\bix\b/i], ['mx', /manage|treatment|\b[mrt]x\b/i], ['cp', /counsel|prevent/i]]
const LEVEL = [['re', /\brecall\b/i], ['com', /\bcompre\w*/i], ['app', /\bapp(ly|lication)?\b/i], ['eva', /\beva(l\w*)?\b/i], ['ana', /\bana(ly\w*)?\b/i], ['ps', /problem[ -]?solving/i]]

// a picture turned or cropped in Word: noted after the picture's data, applied when it is made smaller (smallImage in db.js)
function turned(blip, s) {
  if (s === 'unsupported') return ''
  const fill = blip.parentNode, xf = kid(kid(fill.parentNode, 'spPr'), 'xfrm'), c = kid(fill, 'srcRect'), g = n => Math.max(0, +(c?.getAttribute(n) || 0)) / 1e5
  const rot = (Math.round(+(xf?.getAttribute('rot') || 0) / 5400000) % 4 + 4) % 4, crop = ['l', 't', 'r', 'b'].map(g)
  return rot || crop.some(v => v > .005) ? `#${rot},${crop.join(',')}` : ''
}
// ---------- read the .docx into lines: text + format flag per character ----------
// full (MEQ and OSCE files): text boxes and table rows are kept as they are, and a line knows its list and page break
export async function readLines(buf, full = false) {
  const zip = await JSZip.loadAsync(buf)
  const xml = async p => { const f = zip.file(p); return f ? new DOMParser().parseFromString(await f.async('string'), 'application/xml') : null }
  const doc = await xml('word/document.xml')
  if (!doc) throw new Error('notdocx')
  const [sty, nums, rel] = await Promise.all([xml('word/styles.xml'), xml('word/numbering.xml'), xml('word/_rels/document.xml.rels')])
  const styles = {}
  if (sty) for (const s of kids(sty.documentElement, 'style')) styles[s.getAttributeNS(W, 'styleId')] = { base: val(kid(s, 'basedOn')), r: kid(s, 'rPr'), n: kid(kid(s, 'pPr'), 'numPr') }
  const rels = {}
  if (rel) for (const r of kids(rel.documentElement, 'Relationship')) rels[r.getAttribute('Id')] = r.getAttribute('Target')
  const abs = {}, num2 = {}
  if (nums) {
    for (const a of kids(nums.documentElement, 'abstractNum')) { const l = {}; for (const v of kids(a, 'lvl')) l[v.getAttributeNS(W, 'ilvl')] = { fmt: val(kid(v, 'numFmt')), start: +(val(kid(v, 'start')) || 1) }; abs[a.getAttributeNS(W, 'abstractNumId')] = l }
    for (const n of kids(nums.documentElement, 'num')) num2[n.getAttributeNS(W, 'numId')] = val(kid(n, 'abstractNumId'))
  }
  const count = {}
  const apply = (f, pr) => {
    if (!pr) return f
    const on = (n, bit) => { const e = kid(pr, n); if (e) { const v = val(e); f = v === '0' || v === 'false' || v === 'none' ? f & ~bit : f | bit } }
    on('b', B); on('highlight', H); on('u', U)
    const c = kid(pr, 'color')
    if (c) { const v = (val(c) || 'auto').toLowerCase(), m = v.match(/^([\da-f]{2})([\da-f]{2})([\da-f]{2})$/); f = m && Math.max(...m.slice(1).map(x => parseInt(x, 16))) > 90 ? f | C : f & ~C }
    return f
  }
  const chain = id => { const a = []; for (let i = 0; id && styles[id] && i < 8; i++) { a.unshift(styles[id]); id = styles[id].base } return a }
  const lines = [], imgs = {}
  const image = async id => {
    let p = rels[id]; if (!p) return null
    p = p.startsWith('/') ? p.slice(1) : 'word/' + p.replace(/^\.\//, '')
    if (imgs[p]) return imgs[p]
    const f = zip.file(p), ext = p.split('.').pop().toLowerCase(), mt = { png: 'png', jpg: 'jpeg', jpeg: 'jpeg', gif: 'gif', webp: 'webp' }[ext]
    if (!f) return null
    return imgs[p] = mt ? `data:image/${mt};base64,` + await f.async('base64') : 'unsupported'
  }
  async function para(p) {
    const pr = kid(p, 'pPr'), sid = val(kid(pr, 'pStyle')), ch = chain(sid)
    const base = ch.reduce((f, s) => apply(f, s.r), 0)
    let np = kid(pr, 'numPr'); if (!np) for (const s of ch) if (s.n) np = s.n
    let label = null
    if (np) {
      const id = val(kid(np, 'numId')), lv = +(val(kid(np, 'ilvl')) || 0), a = num2[id], d = a != null && abs[a]?.[lv]
      if (d && id !== '0') {
        const c = count[a] ||= {}; c[lv] = (c[lv] ?? d.start - 1) + 1
        for (const k in c) if (+k > lv) delete c[k]
        const n = c[lv]
        if (/letter/i.test(d.fmt)) label = { k: 'let', i: n - 1, lv }
        else if (/decimal|thaiNumbers/i.test(d.fmt)) label = { k: 'num', n, lv }
        if (full && label) label.list = a
        if (full && !label && d.fmt === 'bullet') label = { k: 'dot', lv }
      }
    }
    let cur = { t: '', f: [], imgs: [], label }
    const push = () => { lines.push(cur); cur = { t: '', f: [], imgs: [], label: null } }
    const add = (s, f) => { cur.t += s; for (let i = 0; i < s.length; i++) cur.f.push(f) }
    async function walk(e, f) {
      for (const x of e.childNodes) switch (x.localName) {
        case 'r': { const rp = kid(x, 'rPr'); let g = f; for (const s of chain(val(kid(rp, 'rStyle')))) g = apply(g, s.r); await walk(x, apply(g, rp)); break }
        case 't': add(script(x.textContent, val(kid(kid(x.parentNode, 'rPr'), 'vertAlign'))), f); break
        case 'sym': add(SYM[(x.getAttributeNS(W, 'char') || '').slice(-2).toUpperCase()] || '?', f); break
        case 'tab': if (x.parentNode.localName === 'r') add('\t', f); break
        case 'br': case 'cr': { const pg = x.getAttributeNS(W, 'type') === 'page'; push(); if (pg) cur.pb = true; break }
        case 'txbxContent': if (full) await block(x); else await walk(x, f); break
        case 'noBreakHyphen': add('-', f); break
        case 'blip': { const s = await image(x.getAttributeNS(R, 'embed')); if (s) cur.imgs.push(s + turned(x, s)); break }
        case 'imagedata': { const s = await image(x.getAttributeNS(R, 'id')); if (s) cur.imgs.push(s); break }
        case 'del': case 'pPr': case 'rPr': case 'Fallback': case 'instrText': case 'delText': break
        default: if (x.childNodes?.length) await walk(x, f)
      }
    }
    if (full && kid(pr, 'pageBreakBefore')) cur.pb = true
    await walk(p, base); push()
  }
  // a whole table as one line: rows of cells, each cell its own lines
  async function table(t) {
    const rows = []
    for (const tr of kids(t, 'tr')) {
      const row = []
      for (const tc of kids(tr, 'tc')) { const from = lines.length; await block(tc); row.push({ lines: lines.splice(from), span: +(val(kid(kid(tc, 'tcPr'), 'gridSpan')) || 1) }) }
      rows.push(row)
    }
    lines.push({ t: '', f: [], imgs: [], label: null, rows })
  }
  async function block(e) {
    for (const x of e.childNodes) {
      if (x.localName === 'p') await para(x)
      else if (full && x.localName === 'tbl') await table(x)
      else if (x.localName === 'tr') {
        const from = lines.length; await block(x)
        const row = lines.slice(from), has = row.filter(l => l.t.trim())
        if (has.length > 1 && !row.some(l => l.label || l.imgs.length || RC.test(l.t) || RQ.test(l.t) || RA.test(l.t))) {
          const m = { t: '', f: [], imgs: [], label: null }
          has.forEach((l, i) => { const p = i ? ' | ' : ''; m.t += p + l.t; m.f.push(...Array(p.length).fill(0), ...l.f) })
          lines.splice(from, row.length, m)
        }
      } else if (x.localName === 'tbl' || x.localName === 'tc' || x.localName === 'sdt' || x.localName === 'sdtContent') await block(x)
    }
  }
  await block(doc.getElementsByTagNameNS(W, 'body')[0])
  return lines
}

// ---------- text helpers that keep the format flags aligned ----------
const cut = (l, a, b = l.t.length) => { let t = l.t.slice(a, b), f = l.f.slice(a, b); const s = t.length - t.trimStart().length, e = t.trimEnd().length; return { ...l, t: t.slice(s, e), f: f.slice(s, e), imgs: a === 0 ? l.imgs : [] } }
const RQ = /^\s*(?:ข้อ(?:ที่)?\s*|Q(?:uestion)?\s*\.?\s*)?([\d๐-๙]{1,3})\s*[.)](?![\d๐-๙])\s*/i
const RC = /^\s*[*✓✔]?\s*\(?([a-eก-จ])\s*[.)]\s*/i
const RA = /^\s*[([]?\s*(?:(?:correct\s+answer|answer|ans|key)(?![a-z])|เฉลย|คำตอบ(?:ที่ถูก(?:ต้อง)?)?|ตอบ)[ .]*(?:key|คือ|ข้อ|is)?\s*[:.=\-–]?\s*/i
const RX = /^\s*(?:explanation|rationale|reference|ref\.|คำอธิบาย|อธิบาย|เหตุผล|อ้างอิง)/i
const RG = /(?:ข้อ(?:ที่)?|questions?|items?|nos?\.?)\s*([\d๐-๙]{1,3})\s*(?:-|–|—|ถึง|to|และ|and|,)\s*(?:ข้อ(?:ที่)?\s*)?([\d๐-๙]{1,3})/i
const RGW = /โจทย์|สถานการณ์|ใช้ตอบ|ตอบคำถาม|ข้อมูล|case|scenario|following|for\s+(?:questions?|items?)|questions?\s+\d/i

// "a. x   b. y   c. z" on one line -> three lines
function splitChoices(l) {
  const m0 = l.t.match(RC); if (!m0) return [l]
  let i = letIx(m0[1]), at = 0; const out = []
  for (;;) {
    const n = i + 1; if (n > 4) break
    const m = new RegExp(`[\\s]\\(?[${LET[n]}${LET[n].toUpperCase()}${TH[n]}]\\s*[.)]\\s*(?=\\S)`).exec(l.t.slice(at + 2))
    if (!m) break
    const p = at + 2 + m.index
    out.push(cut(l, at, p)); at = p + 1; i = n
  }
  out.push(cut(l, at)); return out
}
function takeTag(text) {
  const read = s => { const a = SKILL.find(x => x[1].test(s))?.[0], b = LEVEL.filter(x => x[1].test(s)).map(x => x[0]); const v = b.find(x => x !== 'ps') || b[0]; return v ? { a, v } : null }
  let tag = null
  const t = text.replace(/[([{]([^()[\]{}]{3,60})[)\]}]/g, (m, s) => { const r = !tag && read(s); if (r) { tag = r; return ' ' } return m })
  if (!tag && text.length < 60 && !/\?/.test(text)) { const r = read(text); if (r?.a) return { tag: r, rest: '' } }
  return { tag, rest: tag ? t.replace(/[ \t]{2,}/g, ' ').trim() : text }
}
const cellOf = g => { if (!g?.a) return null; const s3 = ['mech', 'hx', 'cp'].includes(g.a); let v = g.v; if (s3 && ['app', 'eva', 'ana'].includes(v)) v = 'ps'; return !s3 && v === 'ps' ? null : g.a + '.' + v }
const norm = s => s.toLowerCase().replace(/[^a-z0-9ก-๙]+/g, '')

function structure(raw) {
  const qs = [], cases = [], key = {}; let q = null, grp = null, seenAns = false, pre = '', pend = [], mode = '', keyMode = false
  const lines = raw.flatMap(l => l.label ? [l] : splitChoices(l))
  const open = n => { q = { n: n || (qs.length ? qs[qs.length - 1].n + 1 : 1), stem: [], opts: [], imgs: pend, warn: [], tag: null, ansT: null }; pend = []; seenAns = false; mode = 'stem'; if (grp) { if (grp.lo && q.n >= grp.lo && q.n <= grp.hi) q.grp = grp; else if (q.n > grp.hi) grp = null; } qs.push(q) }
  const text = s => { const { tag, rest } = takeTag(s); if (tag && q && !q.tag) q.tag = tag; return rest }
  for (let l of lines) {
    let t = l.t.trim()
    if (!t && !l.imgs.length) continue
    // answer key block at the end: "1. b  2. c" or one per line
    const pairs = [...t.matchAll(/([\d๐-๙]{1,3})\s*[.):\-=]?\s*\(?([a-eก-จ])(?![\wก-๙])\)?\.?/gi)]
    const only = t.replace(/([\d๐-๙]{1,3})\s*[.):\-=]?\s*\(?([a-eก-จ])(?![\wก-๙])\)?\.?/gi, '').replace(/[\s,;|]/g, '')
    if (pairs.length && !only && (pairs.length > 1 || keyMode || /^[\d๐-๙]/.test(t))) { for (const p of pairs) key[num(p[1])] = letIx(p[2]); continue }
    if (keyMode && l.label?.k === 'num' && /^\(?[a-eก-จ]\)?\.?$/i.test(t)) { key[l.label.n] = letIx(t.replace(/[^a-eก-จ]/gi, '')); continue }
    if (/^(answers?(\s*key)?|เฉลย(ข้อสอบ)?|key)\s*:?$/i.test(t)) { keyMode = true; continue }
    if (l.label?.k === 'num' && l.label.lv === 0) keyMode = false
    // shared case for several questions
    const g = t.match(RG)
    if (g && RGW.test(t) && num(g[2]) > num(g[1]) && num(g[2]) - num(g[1]) < 10) {
      grp = { lo: num(g[1]), hi: num(g[2]), stem: [], imgs: [...pend, ...l.imgs] }; pend = []; cases.push(grp); mode = 'case'
      const rest = t.slice(g.index + g[0].length).replace(/^[\s:.)\]]+/, ''); if (rest.length > 12) grp.stem.push(rest)
      continue
    }
    // answer line
    const a = t.match(RA)
    if (q && a && q.opts.length) {
      const r = t.slice(a[0].length), m = r.match(/^\(?([a-eก-จ])(?![\wก-๙])/i)
      q.ansT = m ? letIx(m[1]) : r; seenAns = true; mode = 'after'; continue
    }
    if (q && RX.test(t)) { mode = 'after'; seenAns = true; continue }
    // choice
    const c = l.label ? null : t.match(RC), lead = l.t.length - l.t.trimStart().length
    let ci = c ? letIx(c[1]) : l.label?.k === 'let' ? l.label.i : (l.label?.k === 'num' && l.label.lv > 0 && q && q.lv != null && l.label.lv > q.lv) ? q.opts.length : -1
    if (!q && ci === 0 && pre) { open(1); q.warn.push('ไม่มีเลขข้อ'); const s = text(pre); if (s) q.stem.push(s) }
    if (q && ci >= 0 && ci < 5 && (l.label ? true : ci === q.opts.length)) {
      const o = c ? cut(l, lead + c[0].length) : cut(l, 0)
      o.star = /^\s*[*✓✔]/.test(l.t) || /[*✓✔]\s*$/.test(l.t); o.t = o.t.replace(/^[*✓✔]\s*|\s*[*✓✔]$/g, '')
      q.opts.push(o); q.imgs.push(...l.imgs); mode = 'opt'; continue
    }
    // question number
    const m = l.label ? null : t.match(RQ), n = m ? num(m[1]) : l.label?.k === 'num' ? l.label.n : 0
    if (n && (!q || q.opts.length || mode === 'case' || n === q.n + 1)) {
      open(l.label && qs.length ? Math.max(n, qs[qs.length - 1].n + 1) : n); if (l.label) q.lv = l.label.lv
      const s = text(m ? t.slice(m[0].length) : t); if (s) q.stem.push(s); q.imgs.push(...l.imgs); q.fl = [cut(l, 0)]; continue
    }
    if (mode === 'case' && grp) { if (t) grp.stem.push(t); grp.imgs.push(...l.imgs); continue }
    if (!t) { if (q && !q.opts.length) q.imgs.push(...l.imgs); else pend.push(...l.imgs); continue }
    if (!q) { pre = t; continue } // title, teacher's name...
    if (mode === 'stem') { const s = text(t); if (s) { q.stem.push(s); (q.fl ||= []).push({ ...cut(l, 0), s }) } q.imgs.push(...l.imgs); continue }
    const tg = takeTag(t); if (tg.tag && !tg.rest) { q.tag ||= tg.tag; continue }
    if (mode === 'opt' && t.length < 40 && !/\?/.test(t) && q.opts.length >= 3 && !seenAns) { const o = q.opts[q.opts.length - 1]; o.t += ' ' + t; o.f.push(...Array(o.t.length - o.f.length).fill(l.f[0] || 0)); continue }
    if (seenAns && t.length < 25) continue
    if (q.opts.length >= 3) { open(0); q.warn.push('ไม่มีเลขข้อ'); const s = text(t); if (s) q.stem.push(s); q.imgs.push(...l.imgs) }
  }
  return qs.map(q => {
    // choices typed without a. b. c.: the 3-5 lines after the question mark
    if (!q.opts.length && q.fl?.length > 3) {
      const i = q.fl.findIndex(x => /[?？]\s*$|(ใด|อะไร|อย่างไร|ข้อใด)\s*$/.test(x.t)), o = i >= 0 ? q.fl.slice(i + 1) : []
      if (o.length >= 3 && o.length <= 5) { q.opts = o; q.stem = q.stem.slice(0, q.stem.length - o.length); q.warn.push('ตัวเลือกไม่มี a b c') }
    }
    const opts = q.opts, found = []
    const uniq = bit => { const h = opts.map(o => { const v = o.f.filter((_, i) => /\S/.test(o.t[i] || ' ')); return v.length && v.filter(x => x & bit).length / v.length > .5 }); return h.filter(Boolean).length === 1 ? h.indexOf(true) : -1 }
    if (typeof q.ansT === 'number') found.push([q.ansT, 'พิมพ์คำตอบไว้'])
    else if (q.ansT) { const k = norm(q.ansT), i = opts.findIndex(o => norm(o.t) === k); if (i >= 0) found.push([i, 'พิมพ์คำตอบไว้']) }
    if (key[q.n] != null) found.push([key[q.n], 'ตารางเฉลยท้ายไฟล์'])
    const st = opts.map(o => o.star); if (st.filter(Boolean).length === 1) found.push([st.indexOf(true), 'เครื่องหมาย *'])
    for (const [b, how] of [[C, 'ตัวอักษรสี'], [H, 'ไฮไลต์'], [B, 'ตัวหนา'], [U, 'ขีดเส้นใต้']]) { const i = uniq(b); if (i >= 0) found.push([i, how]) }
    const ok = found.filter(x => x[0] < opts.length)
    let ans = ok.length ? ok[0][0] : null, how = ok[0]?.[1] || ''
    const warn = q.warn
    if (opts.length < 3) warn.push(opts.length ? 'อ่านตัวเลือกได้ไม่ครบ' : 'ไม่พบตัวเลือก')
    if (ans == null) warn.push('ไม่พบเฉลย')
    else if (ok.some(x => x[0] !== ans)) warn.push(`เฉลยขัดกัน (${ok.map(x => LET[x[0]] + ' จาก' + x[1]).join(', ')})`)
    const im = q.imgs.filter(x => x !== 'unsupported')
    if (im.length < q.imgs.length) warn.push('มีรูปที่เปิดไม่ได้')
    return { stem: q.stem.join('\n'), opts: opts.map(o => o.t.replace(/\s+/g, ' ').trim()), ans, how, imgs: im, cell: cellOf(q.tag), grp: q.grp ? { id: cases.indexOf(q.grp), stem: q.grp.stem.join('\n'), imgs: q.grp.imgs.filter(x => x !== 'unsupported') } : null, warn }
  }).filter(q => q.stem || q.opts.length || q.imgs.length)
}
export const parse = async buf => structure(await readLines(buf))

// ---------- write ----------
export const esc = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
export const run = (t, o = {}) => `<w:r><w:rPr>${o.b ? '<w:b/><w:bCs/>' : ''}${o.color ? `<w:color w:val="${o.color}"/>` : ''}${o.sz ? `<w:sz w:val="${o.sz}"/><w:szCs w:val="${o.sz}"/>` : ''}</w:rPr>${String(t).split('\n').map(x => x.split('\t').map(y => `<w:t xml:space="preserve">${esc(y)}</w:t>`).join('<w:tab/>')).join('<w:br/>')}</w:r>`
export const par = (inner, o = {}) => `<w:p><w:pPr>${o.next ? '<w:keepNext/>' : ''}<w:keepLines/>${o.brk ? '<w:pageBreakBefore/>' : ''}<w:spacing w:before="${o.before || 0}" w:after="${o.after || 0}"/>${o.left ? `<w:ind w:left="${o.left}" w:hanging="${o.hang || 0}"/>` : ''}${o.jc ? `<w:jc w:val="${o.jc}"/>` : ''}</w:pPr>${inner}</w:p>`
export const pic = (i, w, h) => { const cx = Math.round(w * 9525), cy = Math.round(h * 9525); return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${i}" name="Image ${i}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${i}" name="Image ${i}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="img${i}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>` }
// the Logbook's two logos for the first page, and TH Sarabun New, which goes inside the file so it shows on machines without the font
export const LOGOS = [['/exam/logo-lphn.png', 192 / 200], ['/exam/logo-surgery.png', 140 / 200]], FONT = '/exam/THSarabunNew.ttf'
const got = {}, grab = u => got[u] ||= fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.arrayBuffer() }).then(b => new Uint8Array(b)).catch(e => { delete got[u]; throw e })
const b64 = a => { let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.subarray(i, i + 8192)); return btoa(s) }
// Word stores embedded fonts with the first 32 bytes XORed with a GUID, read backwards
const KEY = '7C2D5A1E-93B4-4F60-A8D7-3E15C9604B2F', hide = f => { const k = KEY.replace(/-/g, '').match(/../g).reverse().map(x => parseInt(x, 16)), o = f.slice(); for (let i = 0; i < 32; i++) o[i] ^= k[i % 16]; return o }
export async function pack(body, imgs = [], footer = '') {
  const z = new JSZip(), NS = `xmlns:w="${W}" xmlns:r="${R}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"`, X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', T = 'application/vnd.openxmlformats-officedocument.wordprocessingml.'
  z.file('[Content_Types].xml', `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/><Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/><Override PartName="/word/document.xml" ContentType="${T}document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${T}styles+xml"/><Override PartName="/word/footer1.xml" ContentType="${T}footer+xml"/><Override PartName="/word/fontTable.xml" ContentType="${T}fontTable+xml"/><Override PartName="/word/settings.xml" ContentType="${T}settings+xml"/></Types>`)
  z.file('_rels/.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`)
  let rel = `<Relationship Id="rS" Type="${R}/styles" Target="styles.xml"/><Relationship Id="rF" Type="${R}/footer" Target="footer1.xml"/><Relationship Id="rT" Type="${R}/fontTable" Target="fontTable.xml"/><Relationship Id="rG" Type="${R}/settings" Target="settings.xml"/>`
  z.file('word/fonts/font1.odttf', hide(await grab(FONT)))
  z.file('word/fontTable.xml', `${X}<w:fonts ${NS}><w:font w:name="TH Sarabun New"><w:charset w:val="DE"/><w:family w:val="swiss"/><w:pitch w:val="variable"/><w:embedRegular r:id="rId1" w:fontKey="{${KEY}}"/></w:font></w:fonts>`)
  z.file('word/_rels/fontTable.xml.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/font" Target="fonts/font1.odttf"/></Relationships>`)
  z.file('word/settings.xml', `${X}<w:settings ${NS}><w:embedTrueTypeFonts/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`)
  imgs.forEach((s, i) => { const m = s.match(/^data:image\/(\w+);base64,(.*)$/s); z.file(`word/media/i${i + 1}.${m[1]}`, m[2], { base64: true }); rel += `<Relationship Id="img${i + 1}" Type="${R}/image" Target="media/i${i + 1}.${m[1]}"/>` })
  z.file('word/_rels/document.xml.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel}</Relationships>`)
  z.file('word/styles.xml', `${X}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="TH Sarabun New" w:hAnsi="TH Sarabun New" w:eastAsia="TH Sarabun New" w:cs="TH Sarabun New"/><w:sz w:val="32"/><w:szCs w:val="32"/><w:lang w:val="en-US" w:bidi="th-TH"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`)
  const fld = n => `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ${n} </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`
  z.file('word/footer1.xml', `${X}<w:ftr ${NS}><w:p><w:pPr><w:jc w:val="center"/></w:pPr>${run(footer ? footer + '   ' : '')}${fld('PAGE')}${run('/')}${fld('NUMPAGES')}</w:p></w:ftr>`)
  z.file('word/document.xml', `${X}<w:document ${NS}><w:body>${body}<w:sectPr><w:footerReference w:type="default" r:id="rF"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`)
  return z.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })
}
export const size = src => new Promise(r => { const i = new Image(); i.onload = () => { const k = Math.min(1, 400 / i.naturalWidth, 260 / i.naturalHeight); r([i.naturalWidth * k, i.naturalHeight * k]) }; i.onerror = () => r([300, 200]); i.src = src })
// set: { title, sub, name, items: [{ n, stem, imgs, opts, ans, head: null | { from, to, stem, imgs } }] }
export async function build(set) {
  const imgs = []; let b = ''
  const image = async (src, left) => { if (/^data:image\/webp/.test(src)) return ''; imgs.push(src); const [w, h] = await size(src); return par(pic(imgs.length, w, h), { left, next: 1, before: 60, after: 60 }) }
  // first page: logos 1.5 cm high, title 26 pt (22 when long), subtitle 20 pt, set line 18 pt (20 without a subtitle), then questions at 16 pt
  const lg = []; for (const [u, k] of LOGOS) { imgs.push('data:image/png;base64,' + b64(await grab(u))); lg.push(pic(imgs.length, 57 * k, 57)) }
  b += par(lg.join(run('   ')), { jc: 'center', next: 1, after: 80 }) + par(run(set.title, { b: 1, sz: set.title.length > 45 ? 44 : 52 }), { jc: 'center', next: 1 }) + (set.sub ? par(run(set.sub, { b: 1, sz: 40 }), { jc: 'center', next: 1 }) : '') + par(run(`ชุด ${set.name}   จำนวน ${set.items.length} ข้อ`, { b: 1, sz: set.sub ? 36 : 40 }), { jc: 'center', after: 200 })
  for (const q of set.items) {
    if (q.head) { b += par(run(`โจทย์ต่อไปนี้ใช้ตอบข้อ ${q.head.from}-${q.head.to}`, { b: 1 }), { next: 1, before: 200 }) + par(run(q.head.stem), { next: 1 }); for (const x of q.head.imgs) b += await image(x, 0) }
    b += par(run(`${q.n}.\t${q.stem}`), { left: 567, hang: 567, next: 1, before: 200 })
    for (const x of q.imgs) b += await image(x, 567)
    q.opts.forEach((o, i) => { b += par(run(`${LET[i]}.\t${o}`), { left: 1134, hang: 454, next: i < q.opts.length - 1 }) })
  }
  b += par(run(`เฉลย ชุด ${set.name}`, { b: 1, sz: 44 }), { jc: 'center', brk: 1 }) + par(run(set.title, { sz: 36 }), { jc: 'center', after: 200 })
  const cols = 5, rows = Math.ceil(set.items.length / cols), bd = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(x => `<w:${x} w:val="single" w:sz="4" w:color="999999"/>`).join('')
  b += `<w:tbl><w:tblPr><w:tblW w:w="9638" w:type="dxa"/><w:tblBorders>${bd}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${'<w:gridCol w:w="1927"/>'.repeat(cols)}</w:tblGrid>`
  for (let r = 0; r < rows; r++) b += '<w:tr>' + [...Array(cols)].map((_, c) => { const q = set.items[c * rows + r]; return `<w:tc><w:tcPr><w:tcW w:w="1927" w:type="dxa"/></w:tcPr>${par(q ? run(`${q.n}.  `) + run(q.ans == null ? '-' : LET[q.ans], { b: 1 }) : '', { jc: 'center' })}</w:tc>` }).join('') + '</w:tr>'
  b += '</w:tbl>' + par('')
  return pack(b, imgs, `ชุด ${set.name}`)
}


export async function zipAll(files) { const z = new JSZip(); for (const [name, blob] of files) z.file(name, blob); return z.generateAsync({ type: 'blob' }) }

// ---------- read a "table of spec" Word file: topic | 24 slots | total ----------
export async function parseSpec(buf, cols) {
  const zip = await JSZip.loadAsync(buf), f = zip.file('word/document.xml')
  if (!f) throw new Error('notdocx')
  const doc = new DOMParser().parseFromString(await f.async('string'), 'application/xml'), out = [], bad = []
  const text = e => [...e.getElementsByTagNameNS(W, 't')].map(x => x.textContent).join('').replace(/\s+/g, ' ').trim()
  const digits = s => /^[\d๐-๙]{1,3}$/.test(s.replace(/\s/g, '')) ? num(s.replace(/\s/g, '')) : null
  for (const t of doc.getElementsByTagNameNS(W, 'tbl')) {
    const grid = kids(kid(t, 'tblGrid'), 'gridCol').map(g => +g.getAttributeNS(W, 'w') || 0)
    const rows = kids(t, 'tr').map(tr => { let g = +(val(kid(kid(tr, 'trPr'), 'gridBefore')) || 0); return kids(tr, 'tc').map(tc => { const n = +(val(kid(kid(tc, 'tcPr'), 'gridSpan')) || 1), a = grid.slice(0, g).reduce((x, y) => x + y, 0), b = grid.slice(0, g + n).reduce((x, y) => x + y, 0); g += n; return { s: text(tc), mid: (a + b) / 2 } }) })
    const full = rows.find(r => r.length === cols.length + 2 && r.slice(1, -1).some(c => digits(c.s)))
    if (!full) continue
    for (const r of rows) {
      const name = r[0]?.s; if (!name || /^(หัวข้อ|รวม|total)/i.test(name)) continue
      const cells = {}; let total = null
      r.slice(1).forEach((c, i) => { const v = digits(c.s); if (!v) return; const k = r.length === cols.length + 2 ? i + 1 : full.reduce((b, x, j) => Math.abs(x.mid - c.mid) < Math.abs(full[b].mid - c.mid) ? j : b, 0); if (k > cols.length) total = v; else if (k > 0) cells[cols[k - 1]] = (cells[cols[k - 1]] || 0) + v })
      const sum = Object.values(cells).reduce((a, b) => a + b, 0); if (!sum) continue
      out.push({ name, cells }); if (total != null && total !== sum) bad.push({ name, sum, total })
    }
  }
  return { topics: out, bad }
}
