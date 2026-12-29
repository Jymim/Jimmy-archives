'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import Icon from '../Icon'
import { Act, Box, Cat, Tg, Step, saveBlob, safeName } from './ui'
import { LET, SETS, need, makeSet } from '@/lib/exam/spec'
import { saveExport } from '@/lib/exam/db'
import { toast } from '@/lib/toast'

// Exam settings, preview and download. A column beside the question bank on wide screens; on phones a sheet opened from the bar at the bottom.
export default function Tools({ round, qs, T, run }) {
  const [ex, setEx] = useState(round.ex), [cur, setCur] = useState(0), [open, setOpen] = useState(false), [paper, setPaper] = useState(false), tm = useRef(null), last = useRef(null)
  useEffect(() => { if (!last.current) setEx(round.ex) }, [round.ex])
  const flush = () => { clearTimeout(tm.current); if (last.current) { const v = last.current; last.current = null; run(saveExport(round.id, v)) } }
  useEffect(() => () => flush(), []) // eslint-disable-line
  useEffect(() => { if (!open) return; const k = e => { if (e.key === 'Escape') setOpen(false) }; addEventListener('keydown', k); document.body.style.overflow = 'hidden'; return () => { removeEventListener('keydown', k); document.body.style.overflow = '' } }, [open])
  const up = p => { const v = { ...ex, ...p }; setEx(v); last.current = v; clearTimeout(tm.current); tm.current = setTimeout(flush, 700) }
  const r = useMemo(() => ({ ...round, ex }), [round, ex]), k = Math.min(cur, ex.n - 1), s = useMemo(() => makeSet(r, qs, k), [r, qs, k])
  const sum = round.topics.reduce((a, t) => a + need(t), 0), got = round.topics.reduce((a, t) => a + T.filled(t), 0), lack = sum - got, n = s.items.length, over = n - got
  const name = x => safeName(`${ex.title} ชุด ${x.name}`) + '.docx'
  const one = async () => { const { build } = await import('@/lib/exam/doc'); saveBlob(await build(s), name(s)) }
  const all = async () => { const { build, zipAll } = await import('@/lib/exam/doc'), f = []; for (let i = 0; i < ex.n; i++) { const x = makeSet(r, qs, i); f.push([name(x), await build(x)]) } saveBlob(await zipAll(f), safeName(`${ex.title} ${ex.n} ชุด`) + '.zip'); toast('บันทึกไฟล์แล้ว') }
  const save = <div className="dl2"><Act className="btn primary" icon="download" disabled={!n} onClick={one}>ชุด {s.name}</Act><Act className="btn" icon="download" disabled={!n} onClick={all}>ทุกชุด ({ex.n})</Act></div>
  const state = !sum ? 'ยังไม่มี table of spec' : lack ? `ยังขาดอีก ${lack} ข้อตาม spec` : 'ครบตาม spec แล้ว', good = sum > 0 && !lack
  return <><div className={'tscrim' + (open ? ' on' : '')} onClick={() => setOpen(false)} />
    <aside className={'tools' + (open ? ' open' : '')} aria-label="ตั้งค่าและดาวน์โหลด">
      <div className="card"><Cat n="orange" className="c-top" w={130} /><h2 className="ch"><Icon name="gear" />ตั้งค่าชุดข้อสอบ</h2>
        <div className="field"><label htmlFor="ti">ชื่อข้อสอบ</label><input id="ti" maxLength={120} value={ex.title} onChange={e => up({ title: e.target.value })} /></div>
        <div className="field"><label htmlFor="su">ชื่อรอง เว้นว่างได้</label><input id="su" maxLength={150} value={ex.sub || ''} placeholder="เช่น นักศึกษาแพทย์ปี 5 กลุ่ม 1" onChange={e => up({ sub: e.target.value })} /></div>
        <div className="srow flat"><span className="grow">จำนวนชุด</span><Step v={ex.n} min={1} max={10} set={v => up({ n: v })} /></div>
        <div className="srow flat"><span className="grow">สลับลำดับข้อ<small>โจทย์ร่วมอยู่ติดกันเสมอ</small></span><Tg on={ex.sq} label="สลับลำดับข้อ" onClick={() => up({ sq: !ex.sq })} /></div>
        <div className="srow flat"><span className="grow">สลับตัวเลือก<small>เว้นข้อที่มี ถูกทุกข้อ หรือ all of the above</small></span><Tg on={ex.so} label="สลับตัวเลือก" onClick={() => up({ so: !ex.so })} /></div>
        <button className="btn block mt12" onClick={() => { up({ seed: ex.seed + 1 }); toast('สุ่มลำดับใหม่แล้ว') }}><Icon name="sync" />สุ่มใหม่</button></div>
      <div className="card"><h2 className="ch"><Icon name="download" />พรีวิวและดาวน์โหลด</h2>
        <div className={'wrn' + (good ? ' good' : '')}><Icon name={good ? 'check' : 'warn'} /><span>{state}{over > 0 && ` · เกิน spec ${over} ข้อ`}</span></div>
        <button className="cover" onClick={() => setPaper(true)}><img src="/exam/logo-lphn.png" alt="" /><img src="/exam/logo-surgery.png" alt="" /><span className="grow"><b>{ex.title || 'ยังไม่มีชื่อข้อสอบ'}</b><small>ชุด {s.name} จำนวน {n} ข้อ</small></span><Icon name="chevron" /></button>
        {save}</div>
    </aside>
    <div className="mbar"><b>{!sum ? 'ยังไม่มี spec' : lack ? `ขาดอีก ${lack} ข้อ` : 'ครบตาม spec'}</b><button className="btn primary" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'ปิด' : 'ตั้งค่าและดาวน์โหลด'}</button></div>
    {paper && <Box title="พรีวิวข้อสอบ" wide onClose={() => setPaper(false)}>
      <div className="chips">{Array.from({ length: ex.n }, (_, i) => <button key={i} className={'chip' + (k === i ? ' on' : '')} aria-pressed={k === i} onClick={() => setCur(i)}>ชุด {SETS[i]}</button>)}</div>{save}
      <div className="paper"><div className="plg"><img src="/exam/logo-lphn.png" alt="โรงพยาบาลลำพูน" /><img src="/exam/logo-surgery.png" alt="แผนกศัลยกรรม" /></div><h2 className="pt">{ex.title}</h2>{s.sub && <p className="c ps">{s.sub}</p>}<p className={'c ' + (s.sub ? 'pn' : 'ps')}>ชุด {s.name} จำนวน {n} ข้อ</p>{s.items.map(q => <div key={q.id}>{q.head && <div className="ph2"><b>โจทย์ต่อไปนี้ใช้ตอบข้อ {q.head.from}-{q.head.to}</b><br />{q.head.stem}{q.head.imgs.map((x, i) => <img key={i} src={x} alt="" />)}</div>}<div className="pqq"><span>{q.n}.</span><div>{q.stem}{q.imgs.map((x, i) => <img key={i} src={x} alt="" />)}{q.opts.map((o, i) => <div className="po" key={i}><span>{LET[i]}.</span><span>{o}</span></div>)}</div></div></div>)}{!n && <p className="c">ยังไม่ได้เลือกข้อสอบ</p>}</div>
      {n > 0 && <div className="paper"><h2>เฉลย ชุด {s.name}</h2><div className="kg" style={{ gridTemplateRows: `repeat(${Math.ceil(n / 5)},auto)` }}>{s.items.map(q => <span key={q.id}>{q.n}. <b>{q.ans == null ? '-' : LET[q.ans]}</b></span>)}</div></div>}</Box>}</>
}
