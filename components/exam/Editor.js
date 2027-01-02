'use client'
import { useState } from 'react'
import Icon from '../Icon'
import { Act, Box } from './ui'
import { CellSelect, TopicSelect } from './Manage'
import { toast } from '@/lib/toast'
import { LET } from '@/lib/exam/spec'
import { patchQ, patchMany, addQ, smallImage, MAX_IMGS } from '@/lib/exam/db'

export default function Editor({ q, round, qs, off, rest, onClose }) {
  const [d, setD] = useState({ topic: q.topic, cell: q.cell, stem: q.stem, opts: q.opts, ans: q.ans, imgs: q.imgs || [], caseStem: q.caseStem || '' })
  const up = p => setD(x => ({ ...x, ...p })), topic = round.topics.find(t => t.id === d.topic)
  const drop = i => up({ opts: d.opts.filter((_, j) => j !== i), ans: d.ans === i ? null : d.ans > i ? d.ans - 1 : d.ans })
  const add = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const u = URL.createObjectURL(f); try { const s = await smallImage(u, 110_000); setD(x => ({ ...x, imgs: [...x.imgs, s] })) } catch { toast('เปิดรูปนี้ไม่ได้') } finally { URL.revokeObjectURL(u) } }
  async function save() {
    const { caseStem, ...x } = { ...d, stem: d.stem.trim(), opts: d.opts.map(o => o.trim()) }
    if (!x.stem || x.opts.some(o => !o)) return toast('กรอกโจทย์และตัวเลือกให้ครบ')
    x.warn = x.ans == null ? ['ไม่พบเฉลย'] : []
    if (!q.id) { await addQ({ round: round.id, ...x }); return onClose() }
    if (q.pool || q.from) x.topic = q.topic
    let back = false
    if (q.use && (x.ans == null || !x.cell || !x.topic || x.cell !== q.cell || x.topic !== q.topic)) { x.use = false; back = !!q.from; toast(q.caseId ? 'บันทึกแล้ว กลุ่มนี้ถูกเอาออกจากข้อที่ใช้สอบ กดใช้สอบทั้งกลุ่มอีกครั้งถ้าต้องการ' : 'บันทึกแล้ว ข้อนี้ถูกเอาออกจากข้อที่ใช้สอบ กดใช้สอบอีกครั้งถ้าต้องการ', 4500) }
    if (back) delete x.use // given back below, once the text is saved
    if (q.pool || q.from) delete x.topic
    if (q.caseId && caseStem !== q.caseStem) await patchMany(Object.fromEntries(qs.filter(y => y.caseId === q.caseId).map(y => [y.id, y.id === q.id ? { ...x, caseStem } : { caseStem }])))
    else await patchQ(q.id, x)
    if (back) await off(q)
    if (q.use && x.use === false) await rest(q) // a group is used whole or not at all
    onClose()
  }
  return <Box title={q.id ? 'แก้ไขข้อสอบ' : 'เพิ่มข้อสอบ'} onClose={onClose}>
    {!q.pool && !q.from && <div className="field"><label htmlFor="e-t">หัวข้อ</label><TopicSelect id="e-t" value={d.topic} raw={q.topicRaw} topics={round.topics} onChange={v => up({ topic: v })} /></div>}
    <div className="field"><label htmlFor="e-c">ช่อง spec</label><CellSelect id="e-c" value={d.cell} topic={topic} onChange={v => up({ cell: v })} /></div>
    {q.caseId && <div className="field"><label htmlFor="e-g">โจทย์ร่วม (แก้แล้วเปลี่ยนทุกข้อที่ใช้ร่วมกัน)</label><textarea id="e-g" rows={4} maxLength={7000} value={d.caseStem} onChange={e => up({ caseStem: e.target.value })} /></div>}
    <div className="field"><label htmlFor="e-s">โจทย์</label><textarea id="e-s" rows={5} maxLength={7000} value={d.stem} onChange={e => up({ stem: e.target.value })} /></div>
    <div className="field"><label htmlFor="e-i">รูปประกอบ</label>{d.imgs.map((s, i) => <div className="eimg" key={i}><img src={s} alt="รูปประกอบ" /><button className="icb" aria-label="ลบรูป" onClick={() => up({ imgs: d.imgs.filter((_, j) => j !== i) })}><Icon name="trash" /></button></div>)}
      {d.imgs.length < MAX_IMGS && <><label className="btn block" htmlFor="e-i"><Icon name="image" />เพิ่มรูป</label><input id="e-i" className="vh" type="file" accept="image/*" onChange={add} /></>}</div>
    <div className="field"><label>ตัวเลือก (กดเครื่องหมายถูกที่คำตอบ)</label>{d.opts.map((o, i) => <div className="copt" key={i}><button className={'ok' + (d.ans === i ? ' on' : '')} aria-pressed={d.ans === i} aria-label={`ข้อ ${LET[i]} ถูกต้อง`} onClick={() => up({ ans: i })}><Icon name="check" /></button><span>{LET[i]}.</span><textarea rows={1} maxLength={1500} aria-label={`ตัวเลือก ${LET[i]}`} value={o} onChange={e => up({ opts: d.opts.map((y, j) => j === i ? e.target.value : y) })} /><button className="icb" aria-label="ลบตัวเลือก" disabled={d.opts.length < 3} onClick={() => drop(i)}><Icon name="x" /></button></div>)}
      {d.opts.length < 5 && <button className="btn block" onClick={() => up({ opts: [...d.opts, ''] })}><Icon name="plus" />เพิ่มตัวเลือก</button>}</div>
    <div className="stick"><Act className="btn primary block" onClick={save}>บันทึก</Act></div></Box>
}
