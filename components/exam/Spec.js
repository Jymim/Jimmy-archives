'use client'
import { useState } from 'react'
import Icon from '../Icon'
import { Act, Box, Cat, Step } from './ui'
import { SK, COLS, lvOf, cname, need, newId, matchTopic } from '@/lib/exam/spec'
import { editRound, dropTopic, patchMany, giveBack } from '@/lib/exam/db'
import { KINDS, UNIT, setOf, saveSet } from '@/lib/exam/items'
import { toast } from '@/lib/toast'

const SHORT = { re: 'Re', com: 'Com', ps: 'PS', app: 'App', eva: 'Eva', ana: 'Ana' }, line = c => /\.re$/.test(c) ? 'gl' : ''
export default function Spec({ round, qs, T, counts, setSheet }) {
  const [box, setBox] = useState(null), close = () => setBox(null), ts = round.topics, sum = c => ts.reduce((a, t) => a + (t.cells[c] || 0), 0)
  const read = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return
    try { const { parseSpec } = await import('@/lib/exam/doc'), r = await parseSpec(await f.arrayBuffer(), COLS); if (!r.topics.length) return toast('ไม่พบ table of spec ในไฟล์นี้', 4000); setBox({ k: 'imp', ...r }) } catch (x) { console.warn(x); toast('เปิดไฟล์นี้ไม่ได้ ต้องเป็น .docx', 4000) }
  }
  return <>{counts.meq && <section className="card nspec"><Cat n="peek" className="c-peek" w={76} /><h2 className="ch">จำนวน MEQ และ OSCE</h2>{['meq', 'osce'].map(k => <div className="srow flat" key={k}><span className="grow">{KINDS[k]}<small>เลือกแล้ว {counts[k][0]} {UNIT[k]}</small></span><Act className="btn" onClick={() => setBox({ k: 'num', v: k, n: counts[k][1] })}>{counts[k][1] ? `${counts[k][1]} ${UNIT[k]}` : 'กำหนดจำนวน'}</Act></div>)}</section>}
    <section className="card specc">{!counts.meq && <Cat n="peek" className="c-peek" w={76} />}<div className="pghead"><h1>Table of spec ของ MCQ</h1><button className="btn sm" onClick={() => setBox({ k: 'name', v: '' })}><Icon name="plus" />หัวข้อ</button><label className="btn sm" htmlFor="sp-f"><Icon name="upload" />Word</label><input id="sp-f" className="vh" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={read} /></div>
    {!ts.length ? <div className="empty">นำเข้าตารางจากไฟล์ Word หรือเพิ่มหัวข้อเอง</div> : <><p className="hint">แตะช่องเพื่อกำหนดจำนวน แตะชื่อเพื่อแก้หัวข้อ ตัวเลขคือ เลือกแล้ว/ต้องการ</p>
      <div className="spec"><table><thead><tr><th className="name" rowSpan={2}>หัวข้อ</th>{SK.map(s => <th key={s[0]} colSpan={lvOf(s[0]).length} className="gl">{s[1]}</th>)}<th rowSpan={2} className="gl">รวม</th></tr><tr>{COLS.map(c => <th key={c} className={'lv ' + line(c)}>{SHORT[c.split('.')[1]]}</th>)}</tr></thead>
        <tbody>{ts.map(t => <tr key={t.id}><th className="name"><button onClick={() => setBox({ k: 'name', t, v: t.name })}>{t.name}</button></th>{COLS.map(c => { const n = t.cells[c] || 0, u = T.used(t.id, c); return <td key={c} className={line(c)}><button className={'cl ' + (n || u ? u > n ? 'o' : u === n ? 'g' : 'r' : '')} aria-label={`${t.name} ${cname(c)}`} onClick={() => setBox({ k: 'cell', t, c, n })}>{n || u ? `${u}/${n}` : ''}</button></td> })}<td className="gl"><span className={'cl ' + (T.full(t) ? 'g' : 'r')}>{T.filled(t)}/{need(t)}</span></td></tr>)}</tbody>
        <tfoot><tr><th className="name">รวม</th>{COLS.map(c => <td key={c} className={line(c)}>{sum(c) || ''}</td>)}<td className="gl">{ts.reduce((a, t) => a + need(t), 0)}</td></tr></tfoot></table></div>
      <div className="keys"><span><i className="g" />ครบ</span><span><i className="r" />ยังไม่ครบ</span><span><i className="o" />เกิน spec</span></div></>}</section>
    {box?.k === 'num' && <Box title={`จำนวน ${KINDS[box.v]}`} onClose={close}><div className="srow flat"><span className="grow">จำนวน{UNIT[box.v]}ที่ต้องการ</span><Step v={box.n} max={60} set={n => setBox({ ...box, n })} /></div><Act className="btn primary block" onClick={async () => { await saveSet(round.id, box.v, { ...setOf(round, box.v), n: box.n }); close() }}>บันทึก</Act></Box>}
    {box?.k === 'cell' && <Box title={cname(box.c)} onClose={close}><p>{box.t.name}</p><div className="srow flat"><span className="grow">จำนวนข้อที่ต้องการ</span><Step v={box.n} set={n => setBox({ ...box, n })} /></div><Act className="btn primary block" onClick={async () => { await editRound(round.id, r => ({ topics: r.topics.map(t => { if (t.id !== box.t.id) return t; const cells = { ...t.cells }; if (box.n) cells[box.c] = box.n; else delete cells[box.c]; return { ...t, cells } }) })); close() }}>บันทึก</Act></Box>}
    {box?.k === 'name' && <Box title={box.t ? 'แก้ไขหัวข้อ' : 'เพิ่มหัวข้อ'} onClose={close}><div className="field"><label htmlFor="tn">ชื่อหัวข้อ</label><input id="tn" maxLength={150} value={box.v} onChange={e => setBox({ ...box, v: e.target.value })} /></div><Act className="btn primary block" disabled={!box.v.trim()} onClick={async () => { const name = box.v.trim(); await editRound(round.id, r => ({ topics: box.t ? r.topics.map(t => t.id === box.t.id ? { ...t, name } : t) : [...r.topics, { id: newId(8), name, cells: {} }] })); close() }}>บันทึก</Act>
      {box.t && <button className="btn danger block mt12" onClick={() => { const t = box.t; close(); setSheet({ k: 'del', title: 'ลบหัวข้อนี้?', text: `${t.name} ข้อสอบในหัวข้อนี้จะย้ายไปกลุ่มยังไม่จับคู่หัวข้อ`, go: () => dropTopic(round, t.id, qs) }) }}>ลบหัวข้อนี้</button>}</Box>}
    {box?.k === 'imp' && <Box title="นำเข้า table of spec" onClose={close}><p className="mb12"><b>{box.topics.length} หัวข้อ รวม {box.topics.reduce((a, t) => a + need(t), 0)} ข้อ</b></p>{box.bad.map(b => <div className="wrn" key={b.name}><Icon name="warn" /><span>{b.name}: ช่องรวมเขียน {b.total} แต่บวกได้ {b.sum} จะใช้ {b.sum}</span></div>)}
      <div className="implist">{box.topics.map((t, i) => <div key={i}><span>{t.name}</span><b>{need(t)}</b></div>)}</div>{ts.length > 0 && <p className="hint">แทนที่ตารางเดิมทั้งหมด หัวข้อที่ชื่อตรงกันจะเก็บข้อสอบไว้</p>}
      <Act className="btn primary block" onClick={async () => { let made; await editRound(round.id, r => ({ topics: made = box.topics.map(t => ({ id: r.topics.find(x => x.name === t.name)?.id || newId(8), name: t.name, cells: t.cells })) }))
        const m = {}; for (const q of qs) if (!made.some(t => t.id === q.topic)) { const old = ts.find(t => t.id === q.topic)?.name || q.topicRaw || '', to = matchTopic(old, made); if (q.from) await giveBack(q); else if (to !== q.topic) m[q.id] = { topic: to, topicRaw: old, use: false } }
        await patchMany(m); close(); toast('นำเข้าแล้ว') }}>ใช้ตารางนี้</Act></Box>}</>
}
