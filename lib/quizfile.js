'use client'
// Quiz questions from a spreadsheet: one row = one question.
// Columns: question | choice 1 | choice 2 | choice 3 | choice 4 | correct (1-4 or ก-ง / A-D) | time in seconds (optional)
export const HEAD = ['คำถาม', 'ตัวเลือก 1', 'ตัวเลือก 2', 'ตัวเลือก 3', 'ตัวเลือก 4', 'ข้อที่ถูก (1-4)', 'เวลา (วินาที)']
const SAMPLE = [
  ['สาเหตุที่พบบ่อยที่สุดของตับอ่อนอักเสบเฉียบพลันคือข้อใด', 'นิ่วในถุงน้ำดี', 'แอลกอฮอล์', 'ไตรกลีเซอไรด์สูง', 'ยา', 1, 20],
  ['Ranson criteria ใช้ประเมินเรื่องใด', 'ความรุนแรง', 'ชนิดเนื้องอก', 'ระยะมะเร็ง', 'ความเสี่ยงผ่าตัด', 1, null],
]
const OK = { 'ก': 1, 'ข': 2, 'ค': 3, 'ง': 4, a: 1, b: 2, c: 3, d: 4 }
const TIMES = [10, 15, 20, 30, 60]
const cell = v => (v == null ? '' : String(v).trim())

// rows (array of arrays) → [{ q, o, ok, time, errs }]
export function parseRows(aoa, t) {
  let rows = (aoa || []).filter(r => r && r.some(c => cell(c) !== ''))
  if (rows.length && /คำถาม|question/i.test(cell(rows[0][0]))) rows = rows.slice(1)
  return rows.map(r => {
    const q = cell(r[0]), o = [1, 2, 3, 4].map(k => cell(r[k]))
    const raw = cell(r[5]).toLowerCase(), ok = OK[raw] ?? parseInt(raw, 10)
    const sec = parseInt(cell(r[6]), 10) || 0
    // snap to the times the quiz editor offers
    const time = sec ? TIMES.reduce((a, b) => (Math.abs(b - sec) < Math.abs(a - sec) ? b : a)) : 0
    const errs = []
    if (!q) errs.push(t('No question', 'ไม่มีคำถาม'))
    const miss = o.map((x, i) => (x ? null : i + 1)).filter(Boolean)
    if (miss.length) errs.push(t(`Choice ${miss.join(', ')} empty`, `ตัวเลือก ${miss.join(', ')} ว่าง`))
    if (!(ok >= 1 && ok <= 4)) errs.push(t(`Correct answer must be 1–4 (now: "${raw || 'empty'}")`, `ช่องข้อที่ถูกต้องเป็น 1–4 (ตอนนี้: "${raw || 'ว่าง'}")`))
    return { q, o, ok: ok - 1, time, errs }
  })
}

function parseCsv(text) {
  const out = []; let row = [], f = '', q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c }
    else if (c === '"') q = true
    else if (c === ',') { row.push(f); f = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); out.push(row); row = []; f = '' }
    else f += c
  }
  if (f !== '' || row.length) { row.push(f); out.push(row) }
  return out
}
// Thai CSV files from Excel can be UTF-8 or Windows Thai (874)
function decode(buf) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^﻿/, '') }
  catch { return new TextDecoder('windows-874').decode(buf) }
}

export async function readQuizFile(file) {
  if (/\.csv$/i.test(file.name)) return parseCsv(decode(await file.arrayBuffer()))
  const { readSheet } = await import('read-excel-file/browser')
  return readSheet(file)
}

export async function downloadTemplate() {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const head = HEAD.map(v => ({ value: v, fontWeight: 'bold' }))
  const row = r => r.map(v => (v == null ? null : typeof v === 'number' ? { type: Number, value: v } : { type: String, value: v }))
  await writeXlsxFile([head, ...SAMPLE.map(row)], { fileName: 'Jimmy-Archives-quiz-template.xlsx', sheet: 'Quiz', columns: [{ width: 50 }, { width: 22 }, { width: 22 }, { width: 22 }, { width: 22 }, { width: 14 }, { width: 14 }] })
}
