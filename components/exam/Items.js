'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import Icon from '../Icon'
import { Spin } from '../Spin'
import { Act, Tg, Box, Cat, Step, saveBlob, safeName } from './ui'
import { toast } from '@/lib/toast'
import { smallImage } from '@/lib/exam/db'
import * as M from '@/lib/exam/items'

const LBL = { meq: 'โจทย์ MEQ', osce: 'สถานี OSCE' }
const about = x => `${x.kind === 'meq' ? `${x.d.parts.length} ตอน` : `${x.d.sec.length} หมวด ${M.rowsOf('osce', x.d).length} รายการ`}${M.minutes(x.kind, x.d) ? ` · ${M.minutes(x.kind, x.d)} นาที` : ''} · ${M.total(x.kind, x.d)} คะแนน`
const Warn = ({ children }) => <div className="wrn"><Icon name="warn" /><span>{children}</span></div>

// MCQ | MEQ | OSCE above the bank, each with how many are chosen
export function Kinds({ kind, counts, go }) {
  return <div className="kinds trunked" role="group" aria-label="ประเภทข้อสอบ">{Object.entries(M.KINDS).map(([k, l]) => { const [a, b] = counts[k] || [0, 0]; return <button key={k} className={kind === k ? 'on' : ''} aria-pressed={kind === k} onClick={() => go(k === 'mcq' ? 'bank' : k)}><b>{l}</b><small className={b > 0 && a >= b ? 'y' : ''}>{counts[k] ? b ? `${a}/${b} ${M.UNIT[k]}` : `เลือก ${a} ${M.UNIT[k]}` : '-'}</small></button> })}</div>
}

// The MEQ or OSCE page of a round: the list, one case opened for reading and editing, and the settings beside it
export default function Items({ kind, iid, round, rounds, items, rep, LinkCard, setSheet, go, run }) {
  const set = M.setOf(round, kind), mine = items.filter(x => x.kind === kind), sel = useMemo(() => M.inUse(items, kind), [items, kind])
  const ends = useMemo(() => rounds.filter(r => r.ended && r.id !== round.id).map(r => r.id), [rounds, round.id]), ekey = ends.join()
  const [oldN, setOldN] = useState(null), [pull, setPull] = useState(false), [old, setOld] = useState(null)
  useEffect(() => { let on = true; setOldN(null); if (!round.ended) M.countOld(kind, ends).then(n => on && setOldN(n)).catch(() => on && setOldN(0)); return () => { on = false } }, [kind, ekey, round.ended, sel.length]) // eslint-disable-line
  useEffect(() => { setPull(false) }, [kind, round.id])
  useEffect(() => { setOld(null); if (!pull) return; return M.watchOldItems(kind, ends, setOld, e => { console.warn(e); toast('ดึงข้อเก่าไม่สำเร็จ ลองใหม่อีกครั้ง', 4000); setPull(false) }) }, [pull, kind, ekey]) // eslint-disable-line
  const own = mine.filter(x => !x.from), olds = [...mine.filter(x => x.from), ...(pull && old ? old : [])], roundName = id => rounds.find(r => r.id === id)?.name || ''
  const u = M.UNIT[kind], got = sel.length, x = iid && [...own, ...olds].find(y => y.id === iid), last = Math.max(0, ...sel.map(y => y.ord || 0))
  const toggle = y => {
    if (round.ended) return toast('รอบนี้จบแล้ว เปิดรอบอีกครั้งก่อนแก้ไข')
    if (y.use) { if (y.from) setPull(true); return run(M.unuseItem(y)) }
    if (M.lacks(kind, y.d)) return toast('ใส่คะแนนให้ครบก่อนจึงเลือกใช้สอบได้')
    return run(y.round === round.id ? M.patchItem(y.id, { use: true, ord: last + 1 }) : M.borrowItem(y, round.id, roundName(y.round), last + 1))
  }
  const line = y => { const o = y.from?.round || (y.round !== round.id && y.round), n = M.lacks(kind, y.d); return <div key={y.id} className={'irow' + (y.use ? ' use' : o ? ' old' : '')}><button onClick={() => go('i-' + y.id)}><b>{y.name || 'ยังไม่มีชื่อ'}</b><small>{about(y)}</small>{o && <small className="ot">จากรอบ {roundName(o) || y.from?.name}</small>}{n > 0 ? <span className="pill o">ขาดคะแนน {n} จุด</span> : y.warn?.length > 0 && <span className="pill o">มีจุดให้ตรวจ</span>}{rep[y.id] && <small className="amb">{rep[y.id].past ? `คล้ายข้อที่เคยออกในรอบ ${rep[y.id].past}` : 'คล้ายกับอีกข้อในรอบนี้'}</small>}</button><Tg wait on={y.use} label={`ใช้สอบ ${y.name}`} onClick={() => toggle(y)} /></div> }
  return <div className="cols"><div>{iid ? x ? <One key={x.id} x={x} {...{ kind, round, toggle, setSheet, go }} /> : <><div className="pghead"><button className="tbtn" aria-label="กลับ" onClick={() => go(kind)}><Icon name="back" /></button></div><div className="card empty">ไม่พบข้อนี้ในรอบที่เปิดอยู่</div></> : <>
    <div className="duo"><section className="card"><Cat n={kind === 'meq' ? 'grey' : 'calico'} className="c-top" w={112} /><h2 className="ch">ความคืบหน้า {M.KINDS[kind]}</h2><div className="eprog"><svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="36" />{got > 0 && <circle className="on" cx="42" cy="42" r="36" pathLength="100" strokeDasharray={`${set.n ? Math.min(100, got / set.n * 100) : 100} 100`} />}</svg><div><b className="num">{got}{set.n > 0 && ` / ${set.n}`}</b><small className="mute">{!set.n ? 'ยังไม่ได้กำหนดจำนวนที่ต้องการ' : got < set.n ? `ขาดอีก ${set.n - got} ${u}` : got > set.n ? `เกินมา ${got - set.n} ${u}` : 'ครบแล้ว'}</small></div></div></section>{LinkCard}</div>
    <section className="card"><h2 className="ch">{LBL[kind]} ที่ส่งมา {own.length} {u}</h2><p className="hint">แตะเพื่ออ่านและแก้ เปิดสวิตช์เพื่อใช้สอบ</p>{own.map(line)}{!own.length && <div className="empty"><Cat n="folder" className="c-in" w={130} />ยังไม่มีใครส่ง {M.KINDS[kind]}</div>}
      {olds.length > 0 && <><h3 className="sech ot">ข้อเก่าที่ไม่เคยใช้สอบ</h3>{olds.map(line)}</>}
      {!round.ended && <><Act className="btn block mt12" icon="plus" onClick={async () => go('i-' + await M.addItem(round.id, kind))}>เพิ่ม{kind === 'meq' ? 'ข้อ' : 'สถานี'}เอง</Act>
        <button className="btn block mt12 obtn" aria-busy={pull && !old} disabled={(pull && !old) || (!pull && !oldN)} onClick={() => setPull(!pull)}>{(pull && !old) || oldN == null ? <Spin /> : <Icon name={pull ? 'eyeoff' : 'clock'} />}{pull ? old ? 'ซ่อนข้อเก่า' : 'กำลังดึงข้อเก่า' : oldN ? `ดึงข้อเก่าที่ไม่เคยใช้ (${oldN})` : oldN == null ? 'กำลังนับข้อเก่า' : 'ไม่มีข้อเก่า'}</button></>}</section></>}
  </div><Side key={round.id + kind} {...{ kind, round, set, sel, run }} /></div>
}

// ---------- one case or station ----------
const numOf = v => { const n = parseFloat(String(v).replace(/[๐-๙]/g, d => '๐๑๒๓๔๕๖๗๘๙'.indexOf(d))); return Number.isFinite(n) && n >= 0 ? n : null }
const Num = ({ v, set, label, need = true, hint = '' }) => { const [s, setS] = useState(v ?? ''); return <input className={'nin' + (need && !(+v > 0) ? ' miss' : '')} inputMode="decimal" aria-label={label} placeholder={hint} value={s} onChange={e => { setS(e.target.value); set(numOf(e.target.value)) }} /> }
const Area = ({ v, set, label, max = 7000, rows = 2 }) => <label className="elab"><small>{label}</small><textarea rows={rows} maxLength={max} value={v || ''} onChange={e => set(e.target.value)} /></label>
const Pts = ({ v }) => +v > 0 ? <span className="pill n">{v} คะแนน</span> : <span className="pill o">ยังไม่มีคะแนน</span>
let uid = 0
const keyed = l => l.map(y => ({ ...y, k: y.k || ++uid })) // steady keys while rows are added and removed
const open = (kind, d) => kind === 'meq' ? { parts: keyed(d.parts.map(p => ({ ...p, qs: keyed(p.qs) }))) } : { ...d, sec: keyed(d.sec.map(s => ({ ...s, ck: keyed(s.ck) }))) }
const strip = v => Array.isArray(v) ? v.map(strip) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k, y]) => k !== 'k' && y !== undefined).map(([k, y]) => [k, strip(y)])) : v

function One({ x, kind, round, toggle, setSheet, go }) {
  const empty = !x.name && !x.use && x.file === 'เพิ่มเอง', away = x.round !== round.id, lock = round.ended || away
  const [ed, setEd] = useState(() => empty && !lock ? { name: x.name, d: open(kind, x.d) } : null), d = ed?.d || x.d, lack = M.lacks(kind, d)
  // edit a copy: f changes the draft in place
  const up = f => setEd(e => { const n = { ...e, d: structuredClone(e.d) }; f(n.d); return n })
  const save = async () => {
    if (!ed.name.trim()) return toast('ใส่ชื่อก่อน')
    const v = { name: ed.name.trim(), d: strip(ed.d) }
    if (JSON.stringify(v.d).length > 950_000) return toast('รูปในข้อนี้รวมกันใหญ่เกินไป ลบบางรูปก่อน', 4000)
    if (x.use && M.lacks(kind, v.d)) { await M.unuseItem(x, v); toast('บันทึกแล้ว แต่เอาออกจากชุดสอบเพราะยังขาดคะแนน', 4500) } else { await M.patchItem(x.id, v); toast('บันทึกแล้ว') }
    setEd(null)
  }
  const Body = kind === 'meq' ? Meq : Osce
  return <><div className="pghead"><button className="tbtn" aria-label="กลับ" onClick={() => go(kind)}><Icon name="back" /></button><div className="grow"><h1>{x.name || 'ยังไม่มีชื่อ'}</h1><small className="mute">{about({ kind, d })}</small></div>{!ed && !lock && !x.from && <button className="icb" aria-label="ลบ" onClick={() => setSheet({ k: 'del', title: 'ลบข้อนี้?', text: x.name || 'ยังไม่มีชื่อ', go: async () => { await M.deleteItem(x.id); go(kind) } })}><Icon name="trash" /></button>}</div>
    {!ed && !round.ended && <div className={'irow' + (x.use ? ' use' : '')}><b className="grow">{x.use ? 'เลือกใช้สอบแล้ว' : 'ใช้สอบ'}</b><Tg wait on={x.use} label="ใช้สอบ" onClick={() => toggle(x)} /></div>}
    {!ed && x.warn?.map((w, i) => <div className="wrn" key={w}><Icon name="warn" /><span className="grow">{w}</span>{!lock && <Act className="lnk" onClick={() => M.patchItem(x.id, { warn: x.warn.filter((_, j) => j !== i) })}>ตรวจแล้ว</Act>}</div>)}
    {lack > 0 && <Warn>ยังไม่มีคะแนน {lack} จุด{!ed && !lock && ' กดแก้ไขเพื่อใส่'}</Warn>}{!lack && M.noTime(kind, d) && <Warn>ยังไม่ได้ระบุเวลา{kind === 'meq' ? 'บางตอน' : ''} จะไม่พิมพ์เวลาในส่วนนั้น</Warn>}
    {ed && <div className="card"><Area v={ed.name} set={v => setEd(e => ({ ...e, name: v }))} label={kind === 'meq' ? 'ชื่อเคส (ไม่พิมพ์ในชุดนักศึกษา)' : 'ชื่อสถานี (พิมพ์ในใบให้คะแนนเท่านั้น)'} max={200} rows={1} /></div>}
    <Body d={d} ed={!!ed} up={up} />
    {!lock && (ed ? <div className="isave"><button className="btn" onClick={() => setEd(null)}>ยกเลิก</button><Act className="btn primary" icon="check" onClick={save}>บันทึก</Act></div> : <button className="btn block" onClick={() => setEd({ name: x.name, d: open(kind, x.d) })}><Icon name="edit" />แก้ไข</button>)}
    <p className="src mt12">{x.file}</p></>
}
function Pics({ imgs = [], ed, set }) {
  const add = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const u = URL.createObjectURL(f); try { const s = await smallImage(u, 180_000); set([...imgs, s]) } catch { toast('เปิดรูปนี้ไม่ได้') } finally { URL.revokeObjectURL(u) } }
  return <>{imgs.length > 0 && <div className="ipics">{imgs.map((s, i) => <figure key={i}><img src={s} alt="รูปประกอบโจทย์" />{ed && <button className="icb" aria-label="ลบรูป" onClick={() => set(imgs.filter((_, j) => j !== i))}><Icon name="trash" /></button>}</figure>)}</div>}{ed && imgs.length < 6 && <label className="btn block mt12"><Icon name="image" />เพิ่มรูป<input className="vh" type="file" accept="image/*" onChange={add} /></label>}</>
}
const sumOf = l => l.reduce((a, q) => a + (+q.s || 0), 0)
function Meq({ d, ed, up }) {
  return <>{d.parts.map((p, i) => <section className="card ipart" key={p.k || i}><h2><span>ตอนที่ {i + 1}</span><small>{p.min ? `${p.min} นาที · ` : ''}{sumOf(p.qs)} คะแนน</small></h2>
    {ed ? <><Area v={p.s} set={v => up(n => { n.parts[i].s = v })} label="โจทย์" rows={3} /><div className="lrow"><span className="grow">เวลาของตอนนี้ (นาที)</span><Num v={p.min} set={v => up(n => { n.parts[i].min = v })} label="เวลา" need={false} hint="นาที" /></div></> : p.s && <p className="itext">{p.s}</p>}
    <Pics imgs={p.imgs} ed={ed} set={v => up(n => { n.parts[i].imgs = v })} />
    {p.qs.map((q, j) => <div className="iq" key={q.k || j}>{ed ? <><Area v={q.t} set={v => up(n => { n.parts[i].qs[j].t = v })} label={`คำถาม ${j + 1}`} max={2000} /><Area v={q.a} set={v => up(n => { n.parts[i].qs[j].a = v })} label="แนวเฉลย (ไม่พิมพ์ในชุดนักศึกษา)" max={5000} /><div className="lrow"><span className="grow">คะแนน</span><Num v={q.s} set={v => up(n => { n.parts[i].qs[j].s = v })} label="คะแนน" hint="คะแนน" /><button className="icb" aria-label="ลบคำถาม" disabled={p.qs.length < 2} onClick={() => up(n => { n.parts[i].qs.splice(j, 1) })}><Icon name="trash" /></button></div></>
      : <><div className="iqh"><p>{q.t || 'ยังไม่มีคำถาม'}</p><Pts v={q.s} /></div>{q.a && <details className="ians"><summary>แนวเฉลย</summary>{q.a}</details>}</>}</div>)}
    {ed && <><button className="btn block mt12" onClick={() => up(n => { n.parts[i].qs.push({ t: '', a: '', s: null, k: ++uid }) })}><Icon name="plus" />เพิ่มคำถาม</button><div className="row2 mt12"><button className="btn" disabled={!i} onClick={() => up(n => { const [b] = n.parts.splice(i, 1), a = n.parts[i - 1]; a.s = [a.s, b.s].filter(Boolean).join('\n\n'); a.imgs = [...(a.imgs || []), ...(b.imgs || [])]; a.qs = [...a.qs, ...b.qs].filter((q, _, l) => q.t || q.a || l.length < 2); if (b.min) a.min = (a.min || 0) + b.min; a.k = ++uid })}>รวมกับตอนก่อนหน้า</button><button className="btn" disabled={d.parts.length < 2} onClick={() => up(n => { n.parts.splice(i, 1) })}><Icon name="trash" />ลบตอนนี้</button></div></>}</section>)}
    {ed && <button className="btn block mb12" onClick={() => up(n => { n.parts.push({ s: '', min: null, imgs: [], qs: [{ t: '', a: '', s: null, k: ++uid }], k: ++uid }) })}><Icon name="plus" />เพิ่มตอน</button>}</>
}
function Osce({ d, ed, up }) {
  return <><section className="card ipart"><h2><span>โจทย์และคำสั่งสำหรับผู้เข้าสอบ</span><small>{d.min ? `${d.min} นาที` : ''}</small></h2>
    {ed ? <><Area v={d.ins} set={v => up(n => { n.ins = v })} label="ผู้เข้าสอบเห็นข้อความนี้" rows={4} /><div className="lrow"><span className="grow">เวลา (นาที)</span><Num v={d.min} set={v => up(n => { n.min = v })} label="เวลา" need={false} hint="นาที" /></div><div className="lrow"><span className="grow">เกณฑ์ผ่าน (คะแนน)</span><Num v={d.pass} set={v => up(n => { n.pass = v })} label="เกณฑ์ผ่าน" need={false} hint="ไม่มี" /></div></> : <p className="itext">{d.ins}</p>}
    <Pics imgs={d.imgs} ed={ed} set={v => up(n => { n.imgs = v })} />{!ed && d.pass > 0 && <p className="hint mt12">เกณฑ์ผ่าน {d.pass} คะแนน</p>}</section>
    {d.sec.map((s, i) => <section className="card ipart" key={s.k || i}><h2><span>{i + 1}. {s.t}</span><small>{sumOf(s.ck)} คะแนน</small></h2>{ed && <Area v={s.t} set={v => up(n => { n.sec[i].t = v })} label="ชื่อหมวด" max={300} rows={1} />}
      {!ed && <div className="ick hd"><span /><span>รายการ</span><i>สมบูรณ์</i><i>ไม่สมบูรณ์</i></div>}
      {s.ck.map((c, j) => { const at = f => up(n => f(n.sec[i].ck[j])); return ed ? <div className="iq" key={c.k || j}><Area v={c.t} set={v => at(y => { y.t = v })} label={`รายการ ${i + 1}.${j + 1}`} max={600} rows={1} /><Area v={c.sp} set={v => at(y => { y.sp = v })} label="ผู้ป่วยตอบ (เว้นว่างได้)" max={1500} rows={1} /><div className="lrow end"><label className="grow"><small className="mute">สมบูรณ์</small><Num v={c.s} set={v => at(y => { y.s = v })} label="คะแนนสมบูรณ์" /></label><label className="grow"><small className="mute">ไม่สมบูรณ์</small><Num v={c.h} set={v => at(y => { y.h = v })} label="คะแนนไม่สมบูรณ์" need={false} hint="ไม่มี" /></label><button className="icb" aria-label="ลบรายการ" disabled={s.ck.length < 2} onClick={() => up(n => { n.sec[i].ck.splice(j, 1) })}><Icon name="trash" /></button></div></div>
        : <div className="ick" key={j}><span>{i + 1}.{j + 1}</span><span>{c.t}{c.sp && <small>ผู้ป่วยตอบ: {c.sp}</small>}</span><i className={c.s ? '' : 'no'}>{c.s ?? '?'}</i><i>{c.h ?? '-'}{c.hn && <small>{c.hn}</small>}</i></div> })}
      {ed && <><button className="btn block mt12" onClick={() => up(n => { n.sec[i].ck.push({ t: '', s: null, h: null, hn: '', sp: '', k: ++uid }) })}><Icon name="plus" />เพิ่มรายการ</button><button className="btn block mt12" disabled={d.sec.length < 2} onClick={() => up(n => { n.sec.splice(i, 1) })}><Icon name="trash" />ลบหมวดนี้</button></>}</section>)}
    {ed && <button className="btn block mb12" onClick={() => up(n => { n.sec.push({ t: '', ck: [{ t: '', s: null, h: null, hn: '', sp: '', k: ++uid }], k: ++uid }) })}><Icon name="plus" />เพิ่มหมวด</button>}
    {(ed || d.note) && <section className="card ipart"><h2><span>คำแนะนำเพิ่มเติมสำหรับผู้คุมสอบ</span></h2>{ed ? <Area v={d.note} set={v => up(n => { n.note = v })} label="เช่น อุปกรณ์ที่ต้องเตรียม เว้นว่างได้" /> : <p className="itext">{d.note}</p>}</section>}</>
}

// ---------- settings, order and download ----------
function Side({ kind, round, set, sel, run }) {
  const [v, setV] = useState({ n: set.n, title: set.title }), [show, setShow] = useState(false), [paper, setPaper] = useState(null), tm = useRef(null), last = useRef(null), u = M.UNIT[kind]
  const flush = () => { clearTimeout(tm.current); if (last.current) { const d = last.current; last.current = null; run(M.saveSet(round.id, kind, d)) } }
  useEffect(() => () => flush(), []) // eslint-disable-line
  useEffect(() => { if (!show) return; const k = e => { if (e.key === 'Escape') setShow(false) }; addEventListener('keydown', k); document.body.style.overflow = 'hidden'; return () => { removeEventListener('keydown', k); document.body.style.overflow = '' } }, [show])
  const up = p => { const d = { ...v, ...p }; setV(d); last.current = d; clearTimeout(tm.current); tm.current = setTimeout(flush, 700) }
  const move = (i, by) => { const l = [...sel];[l[i], l[i + by]] = [l[i + by], l[i]]; return M.reorder(l) }
  const got = sel.length, lack = v.n - got, good = v.n > 0 && !lack, state = !v.n ? `เลือกแล้ว ${got} ${u}` : lack > 0 ? `ขาดอีก ${lack} ${u}` : lack < 0 ? `เกินมา ${-lack} ${u}` : 'ครบแล้ว'
  const make = async w => { const C = await import('@/lib/exam/cases'), t = v.title || M.KINDS[kind]; saveBlob(await (w === 'meq' ? C.buildMeq(sel, t) : w === 'ins' ? C.buildIns(sel) : C.buildSheet(sel)), safeName(`${t} ${OUT[w][0]}`) + '.docx'); toast('บันทึกไฟล์แล้ว') }
  return <><div className={'tscrim' + (show ? ' on' : '')} onClick={() => setShow(false)} />
    <aside className={'tools' + (show ? ' open' : '')} aria-label="ตั้งค่าและดาวน์โหลด">
      <div className="card"><Cat n="orange" className="c-top" w={130} /><h2 className="ch"><Icon name="gear" />ตั้งค่า {M.KINDS[kind]}</h2><div className="field"><label htmlFor="m-t">{kind === 'meq' ? 'ชื่อบนหัวกระดาษ' : 'ชื่อไฟล์ที่ดาวน์โหลด'}</label><input id="m-t" maxLength={120} value={v.title} onChange={e => up({ title: e.target.value })} /></div><div className="srow flat"><span className="grow">จำนวนที่ต้องการ<small>{u}</small></span><Step v={v.n} max={60} set={n => up({ n })} /></div></div>
      <div className="card"><h2 className="ch">ลำดับ{u}</h2>{sel.map((x, i) => <div className="iord" key={x.id}><b>{i + 1}</b><span>{x.name}</span><Act className="icb up" icon="chevron" aria-label={`เลื่อน ${x.name} ขึ้น`} disabled={!i || round.ended} onClick={() => move(i, -1)} /><Act className="icb dn" icon="chevron" aria-label={`เลื่อน ${x.name} ลง`} disabled={i === got - 1 || round.ended} onClick={() => move(i, 1)} /></div>)}{!got && <p className="hint">ยังไม่ได้เลือก</p>}</div>
      <div className="card"><h2 className="ch"><Icon name="download" />พรีวิวและดาวน์โหลด</h2><div className={'wrn' + (good ? ' good' : '')}><Icon name={good ? 'check' : 'warn'} /><span>{state}</span></div>
        {(kind === 'meq' ? ['meq'] : ['ins', 'sheet']).map(w => <div className="iout" key={w}><button className="cover" disabled={!got} onClick={() => setPaper(w)}><Icon name="file" /><span className="grow"><b>{OUT[w][0]}</b><small>{OUT[w][1]}</small></span><Icon name="chevron" /></button><Act className="btn primary block" icon="download" disabled={!got} onClick={() => make(w)}>ดาวน์โหลด Word</Act></div>)}</div>
    </aside>
    <div className="mbar"><b>{M.KINDS[kind]} {state}</b><button className="btn primary" aria-expanded={show} onClick={() => setShow(!show)}>{show ? 'ปิด' : 'ตั้งค่าและดาวน์โหลด'}</button></div>
    {paper && <Box title={OUT[paper][0]} wide onClose={() => setPaper(null)}><Act className="btn primary block" icon="download" onClick={() => make(paper)}>ดาวน์โหลด Word</Act>{paper === 'meq' ? <PMeq sel={sel} title={v.title} /> : paper === 'ins' ? <PIns sel={sel} /> : <PSheet sel={sel} />}</Box>}</>
}
const OUT = { meq: ['ชุดนักศึกษา', '1 ตอน 1 หน้า มีเส้นให้เขียนตอบ ไม่มีเฉลย'], ins: ['โจทย์หน้าสถานี', '1 หน้าต่อสถานี'], sheet: ['ใบให้คะแนนของกรรมการ', 'พร้อมคำแนะนำสำหรับผู้คุมสอบ'] }
const Name = () => <span className="pname">ชื่อผู้เข้าสอบ</span>
const PMeq = ({ sel, title }) => sel.flatMap((x, i) => x.d.parts.map((p, j) => <div className="paper" key={x.id + j}><div className="ptop"><b>{title}<br />ข้อ {i + 1} ตอนที่ {j + 1}/{x.d.parts.length}</b><Name /></div><b>(Total {sumOf(p.qs)} points{p.min ? `, ${p.min} minutes` : ''})</b><p className="itext">{p.s}</p>{p.imgs?.length > 0 && <div className="ipics">{p.imgs.map((s, n) => <figure key={n}><img src={s} alt="" /></figure>)}</div>}{p.qs.map((q, n) => <div key={n} className="pmq"><b>{q.t} ({q.s} points)</b><hr /><hr /><hr /></div>)}</div>))
const PIns = ({ sel }) => sel.map((x, i) => <div className="paper" key={x.id}><b>สถานีที่ {i + 1} โจทย์และคำสั่งสำหรับผู้เข้าสอบ</b><div className="pbox"><p className="itext">{x.d.ins}</p><Pics imgs={x.d.imgs} />{x.d.min > 0 && <p className="c">(เวลา {x.d.min} นาที)</p>}</div></div>)
const PSheet = ({ sel }) => sel.map((x, i) => { const sp = x.d.sec.flatMap((s, n) => s.ck.map((c, m) => c.sp && [`${n + 1}.${m + 1} ${c.t}`, c.sp])).filter(Boolean); return <div key={x.id}><div className="paper"><div className="ptop"><b>สถานีที่ {i + 1} แบบประเมินทักษะเรื่อง {x.name}</b><Name /></div>
  <table className="ptab"><thead><tr><th rowSpan={2}>หัวข้อการประเมิน</th><th colSpan={2}>ปฏิบัติ</th><th rowSpan={2}>ไม่ปฏิบัติ</th></tr><tr><th>สมบูรณ์</th><th>ไม่สมบูรณ์</th></tr></thead>{x.d.sec.map((s, n) => <tbody key={n}><tr className="bk"><td colSpan={4}>{n + 1}. {s.t} ({sumOf(s.ck)} คะแนน)</td></tr>{s.ck.map((c, m) => <tr key={m}><td>{n + 1}.{m + 1} {c.t}</td><td>{c.s}</td><td className={c.h == null ? 'gy' : ''}>{c.h}{c.hn && <small>{c.hn}</small>}</td><td>0</td></tr>)}</tbody>)}<tbody><tr><td><b>คะแนนที่ได้</b></td><td colSpan={3}><b>/{M.total('osce', x.d)}</b></td></tr>{x.d.pass > 0 && <tr><td><b>เกณฑ์ผ่าน</b></td><td colSpan={3}><b>{x.d.pass}</b></td></tr>}</tbody></table>
  <p>Overall performance: □ Clear Fail □ Borderline □ Clear Pass □ Excellent □ Outstanding</p><p className="psign">ลายมือชื่อผู้ประเมิน ........................</p></div>{(sp.length > 0 || x.d.note) && <div className="paper"><b>สถานีที่ {i + 1} คำแนะนำสำหรับผู้คุมสอบ</b>{sp.map(([a, b]) => <p key={a} className="itext"><b>{a}</b>{'\n'}ผู้ป่วยตอบ: {b}</p>)}{x.d.note && <p className="itext">{x.d.note}</p>}</div>}</div> })
