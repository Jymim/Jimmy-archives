'use client'
import { useEffect, useState } from 'react'
import Icon from '../Icon'
import { Act, Cat } from './ui'
import { need } from '@/lib/exam/spec'
import { reopenRound } from '@/lib/exam/db'
import { KINDS, UNIT, countOld } from '@/lib/exam/items'
import { toast } from '@/lib/toast'

const stateOf = r => r.ended ? 'จบรอบแล้ว' : r.open ? 'เปิดรับข้อสอบ' : 'ปิดรับแล้ว'
const Row = ({ icon, title, sub, onClick, children }) => <button className="rrow" onClick={onClick}><span className="fi"><Icon name={icon} /></span><span className="grow"><b>{title}</b><small>{sub}</small></span>{children || <Icon name="chevron" />}</button>
// Everything about exam rounds: the one in use, the pool of unused questions, and switching or starting rounds.
export default function Rounds({ round, rounds, files, counts, setSheet, pick, go }) {
  const broken = files.filter(f => !f.n).length
  const pool = rounds.filter(r => r.ended).reduce((a, r) => a + Object.values(r.left || {}).reduce((x, n) => x + Math.max(0, n), 0), 0)
  const ends = rounds.filter(r => r.ended).map(r => r.id), key = ends.join(), [old, setOld] = useState({})
  useEffect(() => { let on = true; for (const k of ['meq', 'osce']) countOld(k, ends).then(n => on && setOld(o => ({ ...o, [k]: n }))).catch(() => {}); return () => { on = false } }, [key]) // eslint-disable-line
  return <div className="duo rds"><div>
    <div className="card"><small className="mute">รอบที่กำลังดู</small><h1 className="rname">{round.name}</h1><div className="tags">{Object.entries(counts).map(([k, [a, b]]) => (k === 'mcq' || a > 0 || b > 0) && <button key={k} className={'pill ' + (b && a >= b ? 'g' : 'o')} onClick={() => go(k === 'mcq' ? 'bank' : k)}>{KINDS[k]} {b ? `${a}/${b}` : a} {UNIT[k]}</button>)}<span className="pill n">{stateOf(round)}</span></div>
      <Row icon="file" title="ไฟล์ที่ส่งมา" sub={<>{files.length} ไฟล์{broken > 0 && <em className="red"> · อ่านไม่ได้ {broken} ไฟล์</em>}</>} onClick={() => setSheet({ k: 'files' })} />
      <Row icon="qr" title="ลิงก์และ QR ส่งข้อสอบ" sub={round.open ? 'เปิดรับอยู่' : 'ปิดรับแล้ว'} onClick={() => setSheet({ k: 'link' })} />
      {round.ended ? <Act className="btn block mt12" icon="sync" onClick={async () => { await reopenRound(round.id); toast('เปิดรอบแล้ว ถ้าจะรับข้อสอบเพิ่มให้เปิดลิงก์ด้วย', 4000) }}>เปิดรอบอีกครั้ง</Act> : <button className="btn block mt12" onClick={() => setSheet({ k: 'end' })}><Icon name="lock" />จบรอบนี้</button>}</div>
    <div className="card poolc"><Cat n="books" className="c-pool" w={136} /><h2 className="ch">คลังข้อเก่าที่ไม่เคยใช้</h2><p className="oldn">MCQ <b>{pool}</b> ข้อ{old.meq != null && <><br />MEQ <b>{old.meq}</b> ข้อ</>}{old.osce != null && <><br />OSCE <b>{old.osce}</b> สถานี</>}</p><small className="mute">จากรอบที่จบแล้ว ดึงมาใช้ได้จากปุ่มล่างสุดในคลังข้อสอบ</small></div>
  </div><div className="card"><div className="lrow"><h2 className="ch grow">รอบสอบทั้งหมด</h2><button className="btn primary" onClick={() => setSheet({ k: 'new' })}><Icon name="plus" />สร้างรอบ</button></div>
    {rounds.map(r => <Row key={r.id} icon={r.ended ? 'lock' : 'book'} title={r.name} sub={`MCQ ${r.topics.reduce((a, t) => a + need(t), 0)} ข้อ${r.mx?.meq?.n ? ` · MEQ ${r.mx.meq.n} ข้อ` : ''}${r.mx?.osce?.n ? ` · OSCE ${r.mx.osce.n} สถานี` : ''} · ${stateOf(r)}`} onClick={() => pick(r.id)}>{r.id === round.id && <span className="pill g">รอบนี้</span>}</Row>)}</div></div>
}
