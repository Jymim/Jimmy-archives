'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Icon from '../Icon'
import QR from '../QR'
import { Act, Tg, Box, Brand, Cat, saveBlob } from './ui'
import { Spin } from '../Spin'
import { toast } from '@/lib/toast'
import { adminSignOut } from '@/lib/me'
import * as D from '@/lib/exam/db'
import { COLS, LET, cname, short, skOf, lvName, need, tally, unread, findRepeats, matchTopic, byName } from '@/lib/exam/spec'
import Editor from './Editor'
import { SplitBox, MergeBox, CaseBox, Tick } from './Share'
import { splitCase, matesOf } from '@/lib/exam/share'
import Spec from './Spec'
import Tools from './Tools'
import Rounds from './Rounds'
import Items, { Kinds } from './Items'
import Tree from './Tree'
import * as M from '@/lib/exam/items'

const TABS = [['bank', 'คลังข้อสอบ', 'quiz'], ['spec', 'Table of spec', 'grid'], ['rounds', 'รอบสอบ', 'book']]
// the open tab / topic lives in the address (#spec, #t-ID) so the phone's back button works
function useHash() {
  const [h, set] = useState('')
  useEffect(() => { const f = () => set(decodeURIComponent(location.hash.slice(1))); f(); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return [h || 'bank', useCallback(v => { location.hash = v; scrollTo(0, 0) }, [])]
}
const Load = () => <div className="pageload"><span className="spin" /></div>

export default function Manage({ me }) {
  const [rounds, setRounds] = useState(null), [rid, setRid] = useState(null), [data, setData] = useState({ rid: null, qs: [] }), [files, setFiles] = useState([]), [past, setPast] = useState(null), [err, setErr] = useState(''), [sheet, setSheet] = useState(null)
  const [hash, go] = useHash()
  const bad = e => { console.warn(e); setErr('อ่านข้อมูลไม่ได้ ถ้าเพิ่งอัปเดตแอป ให้เจ้าของแอป Publish ไฟล์ firestore.rules ใหม่ใน Firebase') }
  useEffect(() => D.watchRounds(r => { setErr(''); setRounds(r) }, bad), [])
  useEffect(() => D.watchUsed(setPast), [])
  useEffect(() => { try { setRid(localStorage.getItem('ja_exam_round')) } catch {} }, [])
  const round = rounds?.find(r => r.id === rid) || rounds?.[0], id = round?.id
  useEffect(() => { if (!id) return; const a = D.watchQs(id, qs => setData({ rid: id, qs }), bad), b = D.watchFiles(id, setFiles, bad); return () => { a(); b() } }, [id])
  // MEQ cases and OSCE stations of this round; MCQ goes on working when they cannot be read (rules not published yet)
  const [more, setMore] = useState({ rid: null, l: [], bad: false })
  useEffect(() => { if (!id) return; return M.watchItems(id, l => setMore({ rid: id, l, bad: false }), e => { console.warn(e); setMore({ rid: id, l: [], bad: true }) }) }, [id])
  const moreOk = more.rid === id && !more.bad, items = more.rid === id ? more.l : []
  const ready = data.rid === id, qs = ready ? data.qs : []
  const T = useMemo(() => tally(qs), [qs])
  const older = useMemo(() => (past || []).filter(p => p.id !== id && !p.kind).map(p => ({ name: rounds?.find(r => r.id === p.id)?.name || p.name, items: p.items })), [past, id, rounds])
  // old questions of the open topic, read only after the button at the bottom is pressed
  const tid = hash.startsWith('t-') ? hash.slice(2) : null, [pulled, setPulled] = useState({}), [old, setOld] = useState({ key: null, qs: [] })
  const okey = tid && id && !round.ended && pulled[id + tid] ? id + tid : null
  const srcs = t => (rounds || []).filter(r => r.ended && r.id !== id).flatMap(r => r.topics.filter(x => (round.topics.some(y => y.id === x.id) ? x.id : matchTopic(x.name, round.topics)) === t).map(x => ({ round: r.id, name: r.name, topic: x.id, n: Math.max(0, r.left?.[x.id] || 0) })))
  const oldN = t => srcs(t).reduce((a, x) => a + x.n, 0)
  const skey = okey && JSON.stringify(srcs(tid).map(({ n, ...x }) => x))
  useEffect(() => {
    if (!skey) return
    return D.watchOld(JSON.parse(skey), l => setOld({ key: okey, qs: l.map(q => ({ ...q, topic: tid, pool: true })) }), e => { console.warn(e); toast('ดึงข้อเก่าไม่สำเร็จ ลองใหม่อีกครั้ง', 4000); setPulled(p => ({ ...p, [okey]: false })) })
  }, [skey, okey]) // eslint-disable-line
  const pool = useMemo(() => okey && old.key === okey ? old.qs.filter(q => !qs.some(x => x.id === q.id)) : [], [old, okey, qs])
  const pull = on => setPulled(p => ({ ...p, [id + tid]: on }))
  // an ended round's count of unused questions follows its questions
  useEffect(() => {
    if (!round?.ended || !ready) return
    const m = D.countLeft(qs), a = round.left || {}, k = [...new Set([...Object.keys(m), ...Object.keys(a)])]
    if (k.every(x => (m[x] || 0) === (a[x] || 0))) return
    const t = setTimeout(() => D.saveLeft(id, m).catch(console.warn), 2500); return () => clearTimeout(t)
  }, [qs, round, ready]) // eslint-disable-line
  const rep = useMemo(() => findRepeats([...qs, ...pool], older), [qs, pool, older])
  // keep the wording of this round's chosen questions for the repeat check in later rounds
  useEffect(() => {
    if (!round || !ready || !past) return
    const items = D.usedItems(qs), old = past.find(p => p.id === id)
    if (old ? same(old.items, items) : !items.length) return
    const t = setTimeout(() => D.saveUsed(round, items).catch(console.warn), 1500); return () => clearTimeout(t)
  }, [qs, past, id, ready]) // eslint-disable-line
  const irep = useMemo(() => Object.assign({}, ...['meq', 'osce'].map(k => findRepeats(items.filter(x => x.kind === k).map(M.wording), (past || []).filter(p => p.kind === k && p.round !== id).map(p => ({ name: rounds?.find(r => r.id === p.round)?.name || p.name, items: p.items }))))), [items, past, id, rounds])
  useEffect(() => {
    if (!round || !moreOk || !past) return
    const todo = ['meq', 'osce'].map(k => [k, D.usedItems(items.filter(x => x.kind === k).map(x => ({ ...M.wording(x), use: x.use })))]).filter(([k, l]) => { const o = past.find(p => p.id === `${id}-${k}`); return o ? !same(o.items, l) : l.length })
    if (!todo.length) return
    const t = setTimeout(() => todo.forEach(([k, l]) => M.saveUsedItems(round, k, l).catch(console.warn)), 1500); return () => clearTimeout(t)
  }, [items, past, id, moreOk]) // eslint-disable-line
  const [filter, setFilter] = useState({}) // the chosen filter stays while going in and out of topics of the same round
  const pick = v => { setFilter({}); setRid(v); try { localStorage.setItem('ja_exam_round', v) } catch {}; setSheet(null); go('bank') }
  const last = useRef('meq') // which of MEQ and OSCE was open, for the moment an item is not loaded yet
  const close = useCallback(() => setSheet(null), [])
  const run = p => Promise.resolve(p).catch(e => { console.warn(e); toast(e.shown ? e.message : 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง', 4000) })

  // ---------- choosing questions ----------
  const [hit, setHit] = useState(null) // the slot filled last
  const off = (q, d) => { if (q.from) setPulled(p => ({ ...p, [id + q.topic]: true })); return D.unuse(q, d) } // an old question goes back among the old ones, still in view
  const setUse = (q, swap) => run((async () => {
    if (!q.pool && !swap?.from && !swap?.caseId) await D.patchMany({ [q.id]: { use: true }, ...(swap ? { [swap.id]: { use: false } } : {}) })
    else { await (q.pool ? D.borrow(q, round) : D.patchQ(q.id, { use: true })); if (swap) for (const x of matesOf(swap, qs)) if (x.use) await off(x) }
    setHit({ c: q.cell })
  })()).then(() => setSheet(null))
  const toggle = (q, sure) => {
    if (round.ended) return toast('รอบนี้จบแล้ว เปิดรอบอีกครั้งก่อนแก้ไข')
    if (q.use) return run(off(q))
    if (!q.topic) return toast('เลือกหัวข้อก่อน')
    if (q.ans == null) return toast('ยังไม่มีเฉลย กดแก้ไขเพื่อเลือกคำตอบ')
    if (!q.cell) return toast('เลือกช่อง spec ก่อน')
    const r = rep[q.id], twin = r?.same && qs.find(x => x.id === r.same && x.use)
    if (!sure && (r?.past || twin)) return setSheet({ k: 'rep', q, past: r.past, twin })
    const n = round.topics.find(t => t.id === q.topic)?.cells[q.cell] || 0
    if (n && T.used(q.topic, q.cell) >= n) return setSheet({ k: 'swap', q })
    if (!n) toast('หัวข้อนี้ไม่ได้ต้องการช่องนี้ จะนับเป็นข้อเกิน spec', 4000)
    return setUse(q)
  }
  // ---------- a group with one case is used whole ----------
  const rest = async q => { for (const x of matesOf(q, qs)) if (x.id !== q.id && x.use) await off(x) }
  const useAll = (l, swap = []) => run((async () => {
    for (const x of new Map(swap.flatMap(x => matesOf(x, qs)).map(x => [x.id, x])).values()) if (x.use) await off(x)
    const mine = l.filter(q => !q.pool && !q.use); if (mine.length) await D.patchMany(Object.fromEntries(mine.map(q => [q.id, { use: true }])))
    for (const q of l) if (q.pool) await D.borrow(q, round)
    setHit({ c: l[0].cell })
  })()).then(() => setSheet(null))
  const toggleAll = (l, sure) => {
    if (round.ended) return toast('รอบนี้จบแล้ว เปิดรอบอีกครั้งก่อนแก้ไข')
    if (l.every(q => q.use)) return run((async () => { const mine = l.filter(q => !q.from); if (mine.length) await D.patchMany(Object.fromEntries(mine.map(q => [q.id, { use: false }]))); for (const q of l) if (q.from) await off(q) })())
    for (const [f, t] of [[q => !q.topic, 'ยังไม่ได้เลือกหัวข้อ'], [q => q.ans == null, 'ยังไม่มีเฉลย กดแก้ไขเพื่อเลือกคำตอบ'], [q => !q.cell, 'ยังไม่ได้เลือกช่อง spec']]) { const i = l.findIndex(f); if (i >= 0) return toast(`ข้อย่อย ${i + 1} ${t}`, 4000) }
    const again = l.filter(q => { const r = rep[q.id]; return !q.use && (r?.past || (r?.same && qs.some(x => x.id === r.same && x.use))) })
    if (!sure && again.length) return setSheet({ k: 'repg', l, again })
    const over = [...new Set(l.filter(q => !q.use).map(q => q.topic + '|' + q.cell))].map(k => { const [t, c] = k.split('|'), n = round.topics.find(x => x.id === t)?.cells[c] || 0, add = l.filter(q => !q.use && q.topic === t && q.cell === c).length, more = T.used(t, c) + add - n
      return { c, n, more, old: qs.filter(x => x.use && x.topic === t && x.cell === c && !l.some(y => y.id === x.id)).slice(0, Math.max(0, more)) } }).filter(o => o.more > 0)
    return over.length ? setSheet({ k: 'full', l, over }) : useAll(l)
  }
  const unjoin = (mates, ids) => run(splitCase(mates, ids).then(r => toast((r.all ? 'แยกกลุ่มแล้ว' : 'แยกข้อนี้ออกแล้ว') + ' โจทย์เต็มกลับไปอยู่ในแต่ละข้อ' + (r.was ? ' กดใช้สอบอีกครั้งถ้าต้องการ' : ''), 4500)))
  const place = (q, d) => run((q.use ? off(q, d).then(() => rest(q)) : D.patchQ(q.id, d)).then(() => { if (q.use) toast('ย้ายช่องแล้ว กดใช้สอบอีกครั้งถ้าต้องการ', 4000); if (d.cell) setHit({ c: d.cell }) }))

  if (err) return <main className="exam wrap"><Brand /><div className="err">{err}</div></main>
  if (!rounds) return <Load />
  const ctx = { filter, setFilter, pool, oldN, pull, pulled: !!okey, pulling: !!okey && old.key !== okey, round, rounds, qs, T, rep, hit, toggle, toggleAll, unjoin, place, setSheet, go, run }
  const tab = ['spec', 'rounds'].includes(hash) ? hash : 'bank', iid = hash.startsWith('i-') ? hash.slice(2) : null
  const kind = hash === 'meq' || hash === 'osce' ? hash : iid ? items.find(x => x.id === iid)?.kind || last.current : 'mcq'; last.current = kind === 'mcq' ? 'meq' : kind
  const counts = round ? { mcq: [round.topics.reduce((a, t) => a + T.filled(t), 0), round.topics.reduce((a, t) => a + need(t), 0)], ...(moreOk ? { meq: [M.inUse(items, 'meq').length, M.setOf(round, 'meq').n], osce: [M.inUse(items, 'osce').length, M.setOf(round, 'osce').n] } : {}) } : {}
  return <main className="exam wrap">
    <header className="ebar"><Brand />{round && <button className="rsel" onClick={() => go('rounds')}><span>รอบสอบ: {round.name}{round.ended && ' (จบแล้ว)'}</span><Icon name="chevron" /></button>}
      <nav className="enav">{me.admin && <a className="btn" href="/" aria-label="หน้าแรก"><Icon name="home" /><span>หน้าแรก</span></a>}
        <button className="btn" aria-label="ผู้ดูแล" onClick={() => setSheet({ k: 'people' })}><Icon name="users" /><span>ผู้ดูแล</span></button>
        <button className="btn" aria-label="ออกจากระบบ" onClick={() => setSheet({ k: 'out' })}><Icon name="signout" /><span>ออกจากระบบ</span></button></nav></header>
    {!round ? <div className="card done narrow"><Cat n="calico" className="c-in" w={170} /><h1>สร้างรอบสอบแรก</h1><p>แต่ละรอบมี table of spec ลิงก์ส่งข้อสอบ และชุดข้อสอบของตัวเอง</p><NewRound rounds={rounds} onDone={pick} /></div> : <>
      <div className="etabs">{TABS.map(([k, l, i]) => <button key={k} className={tab === k ? 'on' : ''} aria-pressed={tab === k} onClick={() => go(k)}><Icon name={i} />{l}</button>)}</div>
      {tab === 'bank' && <Kinds kind={kind} counts={counts} go={go} />}<div className={'trunk' + (tid || iid ? ' near' : '')} /><Tree tab={tab} kind={tab === 'bank' ? kind : ''} />
      {!ready ? <Load /> : tab === 'spec' ? <Spec counts={counts} {...ctx} /> : tab === 'rounds' ? <Rounds files={files} pick={pick} counts={counts} {...ctx} />
        : kind !== 'mcq' ? more.rid !== id ? <Load /> : more.bad ? <div className="err">เปิดส่วน MEQ และ OSCE ไม่ได้ ให้เจ้าของแอป Publish ไฟล์ firestore.rules ใหม่ใน Firebase</div> : <Items {...ctx} kind={kind} iid={iid} items={items} rep={irep} LinkCard={<LinkCard files={files} {...ctx} />} />
        : <div className="cols"><div>{tid ? <Topic key={tid} tid={tid} {...ctx} /> : <Bank files={files} {...ctx} />}</div><Tools key={id} {...ctx} /></div>}
    </>}
    {sheet?.k === 'edit' && <Editor key={sheet.q.id || 'new'} q={sheet.q} round={round} qs={[...qs, ...pool]} off={off} rest={rest} onClose={close} />}
    {sheet?.k === 'swap' && <Box title="ช่องนี้ครบแล้ว" onClose={close}><p className="hint">{cname(sheet.q.cell)}</p><div className="case"><small>ข้อที่จะเลือกเพิ่ม</small>{sheet.q.stem}</div><p><b>ใช้แทนข้อไหน</b></p>
      {qs.filter(x => x.use && x.topic === sheet.q.topic && x.cell === sheet.q.cell).map(x => <Act key={x.id} className="opt" onClick={() => setUse(sheet.q, x)}><span className="oi"><Icon name="sync" /></span><span>{x.stem}</span></Act>)}
      <Act className="btn block" onClick={() => setUse(sheet.q)}>ใช้ทั้งหมด (เกิน spec)</Act></Box>}
    {sheet?.k === 'rep' && <Box title={sheet.past ? 'ข้อนี้เคยออกแล้ว' : 'ซ้ำกับข้อที่เลือกไว้'} onClose={close}><p className="hint">{sheet.past ? `คล้ายกับข้อที่ใช้ในรอบ ${sheet.past}` : 'มีข้อที่คล้ายกันถูกเลือกใช้สอบในรอบนี้แล้ว'}</p><div className="case">{sheet.q.stem}</div>
      {sheet.twin && <div className="case"><small>ข้อที่เลือกไว้</small>{sheet.twin.stem}</div>}
      <div className="row2"><button className="btn" onClick={close}>ไม่ใช้ข้อนี้</button><button className="btn" onClick={() => { const q = sheet.q; setSheet(null); toggle(q, true) }}>ยืนยันใช้ซ้ำ</button></div></Box>}
    {sheet?.k === 'repg' && <Box title="มีข้อซ้ำในกลุ่มนี้" onClose={close}>{sheet.again.map(q => <div className="case" key={q.id}><small>ข้อย่อย {sheet.l.indexOf(q) + 1} {repText(rep[q.id] || {})}</small>{q.stem}</div>)}
      <div className="row2"><button className="btn" onClick={close}>ไม่ใช้กลุ่มนี้</button><button className="btn" onClick={() => { const l = sheet.l; setSheet(null); toggleAll(l, true) }}>ยืนยันใช้ซ้ำ</button></div></Box>}
    {sheet?.k === 'full' && <Box title="บางช่องจะเกิน spec" onClose={close}><p className="hint">ถ้าใช้ทั้งกลุ่ม {sheet.l.length} ข้อ ช่องเหล่านี้จะเกินที่กำหนด</p>{sheet.over.map(o => <div className="case" key={o.c}><small>{cname(o.c)} ต้องการ {o.n} ข้อ จะเกิน {o.more} ข้อ</small>{o.old.length ? o.old.map(x => <div key={x.id}>ข้อที่เลือกไว้: {x.stem}{matesOf(x, qs).length > 1 && ' (อยู่ในกลุ่มโจทย์ร่วม จะถูกเอาออกทั้งกลุ่ม)'}</div>) : 'ไม่มีข้อเดิมให้แทน'}</div>)}
      {sheet.over.some(o => o.old.length) && <Act className="btn primary block mb12" icon="sync" onClick={() => useAll(sheet.l, sheet.over.flatMap(o => o.old))}>ใช้แทนข้อที่เลือกไว้</Act>}<Act className="btn block" onClick={() => useAll(sheet.l)}>ใช้ทั้งหมด (เกิน spec)</Act></Box>}
    {sheet?.k === 'split' && <SplitBox q={sheet.q} onNext={p => { setSheet(null); sheet.next(p) }} onClose={close} />}
    {sheet?.k === 'merge' && <MergeBox pick={sheet.pick} qs={qs} onBack={rows => { setSheet(null); sheet.back(rows) }} onDone={() => { setSheet(null); sheet.done() }} />}
    {sheet?.k === 'case' && <CaseBox mates={sheet.mates} onClose={close} />}
    {sheet?.k === 'del' && <Box title={sheet.title} onClose={close}><p className="mb12">{sheet.text}</p><div className="row2"><button className="btn" onClick={close}>ยกเลิก</button><Act className="btn dangerf" onClick={async () => { await sheet.go(); close() }}>ลบ</Act></div></Box>}
    {sheet?.k === 'out' && <Box title="ออกจากระบบ?" onClose={close}>{me.admin && <p className="mb12">เป็นบัญชีเจ้าของแอป จะออกจาก Jimmy Archives ในเครื่องนี้ด้วย</p>}<div className="row2"><button className="btn" onClick={close}>ยกเลิก</button><Act className="btn" onClick={adminSignOut}>ออกจากระบบ</Act></div></Box>}
    {sheet?.k === 'new' && <Box title="สร้างรอบใหม่" onClose={close}><NewRound rounds={rounds} cur={round} onDone={pick} /></Box>}
    {sheet?.k === 'link' && <LinkBox round={round} onClose={close} />}
    {sheet?.k === 'files' && <Files files={files} onClose={close} setSheet={setSheet} />}
    {sheet?.k === 'end' && <EndBox counts={counts} {...ctx} onClose={close} />}
    {sheet?.k === 'people' && <People me={me} onClose={close} />}
  </main>
}
const same = (a, b) => a.length === b.length && a.every((x, i) => x.id === b[i].id && x.t === b[i].t)

function NewRound({ rounds, cur, onDone }) {
  const [name, setName] = useState(''), [copy, setCopy] = useState(true)
  return <><div className="field"><label htmlFor="rn">ชื่อรอบ</label><input id="rn" maxLength={80} value={name} placeholder="เช่น ปี 5 กลุ่ม 1" onChange={e => setName(e.target.value)} /></div>
    {cur && <div className="srow flat"><span className="grow">ใช้ table of spec เดียวกับรอบนี้<small>{cur.name}</small></span><Tg on={copy} label="ใช้ spec เดียวกัน" onClick={() => setCopy(!copy)} /></div>}
    <Act className="btn primary block" disabled={!name.trim() || rounds.some(r => r.name === name.trim())} onClick={async () => onDone(await D.createRound(name.trim(), cur && copy ? cur : null))}>สร้างรอบ</Act></>
}
function LinkBox({ round, onClose }) {
  const url = `${location.origin}/exam/${round.key}`, [ask, setAsk] = useState(false)
  return <Box title="ลิงก์ส่งข้อสอบ" onClose={onClose}><div className="qrw"><QR text={url} size={220} /></div><p className="lk">{url}</p>
    <div className="row2"><Act className="btn primary" icon="copy" onClick={async () => { await navigator.clipboard.writeText(url); toast('คัดลอกแล้ว') }}>คัดลอกลิงก์</Act>{!ask && <button className="btn" onClick={() => setAsk(true)}>สร้างลิงก์ใหม่</button>}</div>
    {ask && <div className="warn mt12">ลิงก์และ QR เดิมจะใช้ไม่ได้ทันที<Act className="btn block mt12" onClick={async () => { await D.newKey(round.id); setAsk(false); toast('สร้างลิงก์ใหม่แล้ว') }}>ยืนยันสร้างลิงก์ใหม่</Act></div>}</Box>
}
function Files({ files, onClose, setSheet }) {
  return <Box title="ไฟล์ที่ส่งมา" onClose={onClose}>{files.map(f => <div className="fr" key={f.id}><span className="fi doc"><Icon name="file" /></span><span className="fn"><b>{f.name}</b><small>{f.topicRaw} · {f.n ? `อ่านได้ ${f.n} ${f.topicRaw === 'OSCE' ? 'สถานี' : 'ข้อ'}` : <em className="red">อ่านข้อสอบไม่ได้ เปิดไฟล์แล้วเพิ่มเอง</em>} · {new Date(f.at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}</small></span>
    <Act className="icb" icon="download" aria-label="ดาวน์โหลดไฟล์เดิม" onClick={async () => saveBlob(await D.getFile(f), f.name)} />
    <button className="icb" aria-label="ลบไฟล์" onClick={() => setSheet({ k: 'del', title: 'ลบไฟล์นี้?', text: `${f.name} ข้อสอบที่อ่านจากไฟล์นี้แล้วยังอยู่`, go: () => D.deleteFile(f) })}><Icon name="trash" /></button></div>)}{!files.length && <div className="empty">ยังไม่มีไฟล์</div>}</Box>
}
function EndBox({ round, qs, T, counts, onClose }) {
  const lack = round.topics.reduce((a, t) => a + need(t) - T.filled(t), 0), left = qs.filter(q => !q.use && q.topic).length, un = qs.filter(q => !q.topic).length
  return <Box title="จบรอบนี้?" onClose={onClose}>{lack > 0 && <div className="wrn"><Icon name="warn" /><span>ยังเลือกไม่ครบ spec ขาดอีก {lack} ข้อ</span></div>}{un > 0 && <div className="wrn"><Icon name="warn" /><span>มี {un} ข้อที่ยังไม่จับคู่หัวข้อ รอบอื่นจะดึงข้อเหล่านี้ไม่ได้</span></div>}
    {['meq', 'osce'].map(k => counts[k]?.[1] > counts[k]?.[0] && <div className="wrn" key={k}><Icon name="warn" /><span>{M.KINDS[k]} ขาดอีก {counts[k][1] - counts[k][0]} {M.UNIT[k]}</span></div>)}
    <p>MCQ ที่ไม่ถูกเลือก {left} ข้อ รวมทั้ง MEQ และ OSCE ที่ไม่ถูกเลือก จะเข้าคลังข้อเก่าให้รอบอื่นดึงไปดูได้ และลิงก์ส่งข้อสอบของรอบนี้จะปิดรับ</p>
    <div className="row2"><button className="btn" onClick={onClose}>ยกเลิก</button><Act className="btn primary" onClick={async () => { await D.endRound(round.id, qs); toast('จบรอบแล้ว'); onClose() }}>จบรอบ</Act></div></Box>
}
function People({ me, onClose }) {
  const [p, setP] = useState(null), [e, setE] = useState('')
  useEffect(() => D.watchPeople(setP), [])
  const ok = /^\S+@\S+\.\S+$/.test(e.trim())
  return <Box title="ผู้ดูแลข้อสอบ" onClose={onClose}><p className="hint">เข้าได้เฉพาะหน้าจัดการข้อสอบ ไม่เห็นคลังไฟล์ Live quiz และหน้าอื่น</p>
    {p?.map(x => <div className="fr" key={x}><span className="fi"><Icon name="users" /></span><span className="fn"><b>{x}</b></span>{me.admin && <Act className="icb" icon="trash" aria-label="ลบสิทธิ์" onClick={() => D.dropPerson(x)} />}</div>)}{p && !p.length && <div className="empty">ยังไม่มีผู้ดูแลอื่น</div>}
    {me.admin ? <><div className="field mt12"><label htmlFor="pe">อีเมล Google ของผู้ดูแล</label><input id="pe" type="email" autoCapitalize="none" placeholder="name@gmail.com" value={e} onChange={x => setE(x.target.value)} /></div><Act className="btn primary block" disabled={!ok} onClick={async () => { await D.addPerson(e.trim().toLowerCase()); setE('') }}>เพิ่มผู้ดูแล</Act></> : <p className="hint mt12">เจ้าของแอปเท่านั้นที่เพิ่มหรือลบผู้ดูแลได้</p>}</Box>
}

// one link for every kind of exam
function LinkCard({ round, files, setSheet, run }) {
  const url = `${location.origin}/exam/${round.key}`, broken = files.filter(f => !f.n).length
  return <section className="card linkc"><div className="lrow"><h2 className="ch grow">ลิงก์ส่งข้อสอบ</h2><small className="mute">{round.ended ? 'จบรอบแล้ว' : round.open ? 'เปิดรับอยู่' : 'ปิดรับแล้ว'}</small>{!round.ended && <Tg wait on={round.open} label="เปิดรับข้อสอบ" onClick={() => run(D.editRound(round.id, r => ({ open: !r.open && !r.ended })))} />}</div>
      <div className="lurl"><span>{url.replace(/^https?:\/\//, '')}</span><Act className="lb" icon="copy" aria-label="คัดลอกลิงก์" onClick={async () => { await navigator.clipboard.writeText(url); toast('คัดลอกแล้ว') }} /><button className="lb" aria-label="แสดง QR" onClick={() => setSheet({ k: 'link' })}><Icon name="qr" /></button></div>
      <button className="btn block" onClick={() => setSheet({ k: 'files' })}><Icon name="file" />ไฟล์ที่ส่งมา {files.length} ไฟล์{broken > 0 && <em className="red">อ่านไม่ได้ {broken}</em>}</button></section>
}
// ---------- question bank ----------
function Bank({ filter, setFilter, round, qs, oldN, T, rep, files, setSheet, go, run, ...rest }) {
  const [find, setFind] = useState(''), [max, setMax] = useState(40)
  const ts = useMemo(() => byName(round.topics), [round.topics]), sum = ts.reduce((a, t) => a + need(t), 0), got = ts.reduce((a, t) => a + T.filled(t), 0), un = qs.filter(q => !q.topic).length, v = find.trim().toLowerCase()
  // opens on the topics nobody has sent questions for; on all topics once there are none left
  const sent = t => qs.filter(q => q.topic === t.id && !q.from).length, wait = ts.filter(t => !sent(t)).length
  const st = filter.rid === round.id ? filter.v : wait && !round.ended ? 'wait' : 'all', setSt = v => setFilter({ rid: round.id, v })
  const chk = qs.filter(unread).length, dup = qs.filter(q => rep[q.id]).length
  const flat = v || st === 'chk' || st === 'dup'
  const hits = flat ? qs.filter(q => (st !== 'chk' || unread(q)) && (st !== 'dup' || rep[q.id]) && (!v || [q.caseStem, q.stem, ...q.opts].join(' ').toLowerCase().includes(v))) : []
  const named = v && st !== 'chk' && st !== 'dup' ? ts.filter(t => t.name.toLowerCase().includes(v)) : []
  const row = t => { const g = T.full(t), n = need(t), o = round.ended ? 0 : oldN(t.id); return <button key={t.id} className={'tcard' + (g ? ' g' : '')} onClick={() => go('t-' + t.id)}><span className="tl1"><b>{t.name}</b><span className={'pill ' + (g ? 'g' : 'r')}>{T.filled(t)}/{n} ข้อ</span></span><small>{sent(t) ? `ส่งมา ${sent(t)} ข้อ` : 'ยังไม่มีข้อสอบส่งมา'}{o > 0 && <span className="ot"> · ข้อเก่า {o} ข้อ</span>}{T.over(t) && <em className="amb"> · มีข้อเกิน spec</em>}</small><span className="tbar"><i style={{ width: `${n ? T.filled(t) / n * 100 : 0}%` }} /></span></button> }
  return <><div className="duo">
    <section className="card"><Cat n="grey" className="c-top" w={112} /><h2 className="ch">ความคืบหน้า</h2><div className="eprog"><svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="36" />{got > 0 && <circle className="on" cx="42" cy="42" r="36" pathLength="100" strokeDasharray={`${sum ? got / sum * 100 : 0} 100`} />}</svg><div><b className="num">{got} / {sum}</b><small className="mute">ครบแล้ว {ts.filter(T.full).length} จาก {ts.length} หัวข้อ<br />{sum && got === sum ? 'ครบตาม spec' : `ขาดอีก ${sum - got} ข้อ`}</small></div></div></section>
    <LinkCard {...{ round, files, setSheet, run }} /></div>
    <section className="card bankc"><h2 className="ch">คลังข้อสอบตามหัวข้อ</h2>
    {!ts.length && <div className="warn">ยังไม่มี table of spec <button className="lnk" onClick={() => go('spec')}>ไปตั้งค่า</button></div>}
    <div className="srch"><label className="tsearch"><Icon name="search" /><input placeholder="ค้นหาหัวข้อ โจทย์ หรือตัวเลือก" aria-label="ค้นหา" value={find} onChange={e => setFind(e.target.value)} /></label><Cat n="folder" className="c-srch" w={104} /></div>
    <div className="chips">{[['all', 'ทุกหัวข้อ'], ['wait', `ยังไม่ส่งข้อสอบ ${wait}`], ['sent', `ส่งแล้ว ${ts.length - wait}`], ['red', 'ยังไม่ครบ'], ['green', 'ครบแล้ว'], ['chk', `ต้องตรวจ ${chk}`], ['dup', `ข้อซ้ำ ${dup}`]].map(([k, l]) => <button key={k} className={'chip' + (st === k ? ' on' : '')} aria-pressed={st === k} onClick={() => { setSt(k); setMax(40) }}>{l}</button>)}</div>
    {named.length > 0 && <div className="tlist mb12">{named.map(row)}</div>}
    {flat ? <><Deck l={hits.slice(0, max)} tp round={round} qs={qs} rep={rep} setSheet={setSheet} {...rest} />{hits.length > max && <button className="btn block" onClick={() => setMax(max + 40)}>แสดงเพิ่ม (เหลือ {hits.length - max})</button>}{!hits.length && !named.length && <div className="empty">ไม่พบข้อสอบ</div>}</>
      : <div className="tlist">{un > 0 && st !== 'green' && <button className="tcard un" onClick={() => go('t-none')}><span className="tl1"><b>ยังไม่จับคู่หัวข้อ</b><span className="pill o">{un} ข้อ</span></span><small>อาจารย์พิมพ์หัวข้อที่ไม่ตรงกับ spec</small></button>}
        {ts.filter(t => st === 'all' || (st === 'wait' ? !sent(t) : st === 'sent' ? sent(t) > 0 : (st === 'green') === T.full(t))).map(row)}{st === 'wait' && !wait && ts.length > 0 && <div className="empty">ทุกหัวข้อมีข้อสอบส่งมาแล้ว</div>}{st === 'sent' && wait === ts.length && <div className="empty">ยังไม่มีหัวข้อที่ส่งข้อสอบ</div>}</div>}</section></>
}
function Topic({ tid, ...p }) {
  const { round, qs, T, setSheet, go } = p, [slot, setSlot] = useState(null), [wide, setWide] = useState({})
  const t = round.topics.find(x => x.id === tid), l = qs.filter(q => t ? q.topic === t.id && !q.from : !q.topic), un = l.filter(q => !q.cell).length
  const [pick, setPick] = useState(null) // choosing questions for one case
  const inG = q => matesOf(q, qs).length > 1, groups = [...new Map(l.filter(q => inG(q) && (!slot || (slot === '?' ? !q.cell : q.cell === slot))).map(q => [q.caseId, q])).values()]
  const flip = i => setPick(x => ({ ...x, ids: x.ids.includes(i) ? x.ids.filter(y => y !== i) : [...x.ids, i] })), begin = x => { setSlot(null); setPick(x); scrollTo(0, 0) }
  const join = t && !round.ended ? q => setSheet({ k: 'split', q, next: begin }) : null
  const more = t && !round.ended ? m => begin({ gid: m[0].caseId, share: m[0].caseStem, imgs: m[0].caseImgs || [], ids: m.map(x => x.id), base: m.length }) : null
  const picked = pick ? pick.ids.length - (pick.base || 1) : 0
  const shown = l.filter(q => !inG(q)).filter(q => !slot || (slot === '?' ? !q.cell : q.cell === slot)), pickSlot = c => setSlot(slot === c ? null : c)
  const olds = t ? [...qs.filter(q => q.from && q.topic === t.id), ...p.pool].filter(q => !slot || (slot === '?' ? !q.cell : q.cell === slot)).sort((a, b) => (COLS.indexOf(a.cell) + 1 || 99) - (COLS.indexOf(b.cell) + 1 || 99) || b.at - a.at || a.n - b.n) : [], free = t && !round.ended ? p.pulled && !p.pulling ? p.pool.length : p.oldN(t.id) : 0
  const go2 = useRef(false)
  useEffect(() => { if (go2.current && p.pulled && !p.pulling) { go2.current = false; document.getElementById('olds')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }) } }, [p.pulled, p.pulling])
  const box = useRef(null), seen = useRef(p.hit)
  useEffect(() => { if (!p.hit || seen.current === p.hit) return; seen.current = p.hit; const f = requestAnimationFrame(() => blink(p.hit.c)); return () => cancelAnimationFrame(f) }, [p.hit])
  const jump = c => { setSlot(null); requestAnimationFrame(() => { const e = document.getElementById('s-' + c) || document.querySelector(`[data-cells~="${c}"]`); if (e) e.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); else toast(`ยังไม่มีข้อสอบในช่อง ${cname(c)}`) }) }
  const order = t ? [...COLS.filter(c => t.cells[c]), ...COLS.filter(c => !t.cells[c]), null] : []
  return <><div className="pghead"><button className="tbtn" aria-label="กลับ" onClick={() => go('bank')}><Icon name="back" /></button><h1>{t ? t.name : 'ยังไม่จับคู่หัวข้อ'}</h1>{t && <span className={'pill ' + (T.full(t) ? 'g' : 'r')}>{T.filled(t)}/{need(t)}</span>}</div>
    {t && !pick && <Floating t={t} T={T} box={box} onPick={jump} />}
    {t && <div className="slots" ref={box}>{COLS.filter(c => t.cells[c]).map(c => { const u = T.used(t.id, c), n = t.cells[c]; return <button key={c} data-slot={c} className={`slot ${u > n ? 'o' : u === n ? 'g' : 'r'}${slot === c ? ' on' : ''}`} aria-pressed={slot === c} onClick={() => pickSlot(c)}><small>{skOf(c)}</small><b>{lvName(c)}</b><span>{u}/{n}</span></button> })}{un > 0 && <button className={'slot n' + (slot === '?' ? ' on' : '')} aria-pressed={slot === '?'} onClick={() => pickSlot('?')}><small>ยังไม่ระบุ</small><b>ช่อง spec</b><span>{un}</span></button>}</div>}
    {pick && <div className="shtop"><b>แตะเลือกข้อที่ใช้โจทย์นี้ร่วมกัน</b><p>{pick.share}</p></div>}
    {!pick && groups.length > 0 && <section><div className="gh"><h2>กลุ่มโจทย์ร่วม</h2><small>{groups.length} กลุ่ม</small></div>{groups.map(q => <Group key={q.caseId} mates={matesOf(q, qs)} tid={tid} more={more} {...p} />)}</section>}
    {!t && shown.map(q => <Card key={q.id} q={q} {...p} />)}
    {order.map(c => { const g = shown.filter(q => (q.cell || null) === c).sort((a, b) => b.use - a.use); if (!g.length) return null; const n = t.cells[c] || 0, u = c ? T.used(t.id, c) : 0
      return <section key={c || '?'} id={'s-' + (c || 'none')}><div className="gh"><h2>{c ? cname(c) : 'ยังไม่ระบุช่อง spec'}</h2>{c && <span className={'pill ' + (u > n ? 'o' : u >= n ? 'g' : 'r')}>เลือก {u}/{n}</span>}<small>ส่งมา {g.length} ข้อ</small></div>
        {g.map(q => pick ? <Card key={q.id} q={q} {...p} pick={pick} flip={flip} /> : c && u >= n && !q.use && !wide[q.id] && !round.ended ? <Mini key={q.id} q={q} rep={p.rep} open={() => setWide({ ...wide, [q.id]: 1 })} toggle={p.toggle} /> : <Card key={q.id} q={q} {...p} join={join} />)}</section> })}
    {pick && <div className="shbar"><div><button className="btn" onClick={() => setPick(null)}>ยกเลิก</button><b>เลือกแล้ว {picked} ข้อ</b><button className="btn primary" disabled={picked < 1} onClick={() => setSheet({ k: 'merge', pick, back: rows => setPick(x => ({ ...x, rows })), done: () => { setPick(null); scrollTo(0, 0) } })}>ต่อไป</button></div></div>}
    {!pick && olds.length > 0 && <section id="olds"><div className="gh"><h2 className="ot">ข้อเก่าที่ไม่เคยใช้สอบ</h2><small>{olds.length} ข้อ</small></div><Deck l={olds} {...p} /></section>}
    {p.pulled && !p.pulling && slot && !olds.length && <div className="empty">ไม่มีข้อเก่าในช่องนี้</div>}
    {!shown.length && !groups.length && !olds.length && <div className="card empty"><Cat n="calico" className="c-in" w={170} />ยังไม่มีข้อสอบ{slot ? 'ในช่องนี้' : 'ในหัวข้อนี้'}</div>}
    {t && !pick && !round.ended && <button className="btn block mt12" onClick={() => setSheet({ k: 'edit', q: { topic: t.id, cell: slot && slot !== '?' ? slot : null, stem: '', opts: ['', '', '', ''], ans: null, imgs: [] } })}><Icon name="plus" />เพิ่มข้อสอบเอง</button>}
    {t && !pick && !round.ended && <button className="btn block mt12 obtn" aria-busy={p.pulling} disabled={p.pulling || (!free && !p.pulled)} onClick={() => { if (!p.pulled) { setSlot(null); go2.current = true } p.pull(!p.pulled) }}>{p.pulling ? <Spin /> : <Icon name={p.pulled ? 'eyeoff' : 'clock'} />}{p.pulling ? 'กำลังดึงข้อเก่า' : p.pulled ? 'ซ่อนข้อเก่า' : free ? `ดึงข้อเก่าที่ไม่เคยใช้ (${free})` : 'ไม่มีข้อเก่าในหัวข้อนี้'}</button>}</>
}
// The spec boxes as a capsule at the top edge, shown once the boxes themselves have scrolled away. Slots still short come first.
function Floating({ t, T, box, onPick }) {
  const [on, setOn] = useState(false)
  useEffect(() => { const o = new IntersectionObserver(([e]) => setOn(!e.isIntersecting && e.boundingClientRect.top < 0)); if (box.current) o.observe(box.current); return () => o.disconnect() }, [box])
  if (!on) return null
  const l = COLS.filter(c => t.cells[c]).map(c => ({ c, n: t.cells[c], u: T.used(t.id, c) })).sort((a, b) => (a.u >= a.n) - (b.u >= b.n))
  return <div className="float" role="group" aria-label="ช่อง spec ของหัวข้อนี้"><b className={T.full(t) ? 'g' : 'r'}>{T.filled(t)}/{need(t)}</b><div>{l.map(x => <button key={x.c} data-slot={x.c} className={x.u > x.n ? 'o' : x.u === x.n ? 'g' : 'r'} aria-label={`${cname(x.c)} ${x.u} จาก ${x.n}`} onClick={() => onPick(x.c)}>{short(x.c)} <b>{x.u}/{x.n}</b></button>)}</div></div>
}
// Blink the slot that was just filled, in the capsule and in the boxes. The capsule slides to it, then back to the slots still short.
let blinkBack
function blink(c) {
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, bar = document.querySelector('.float>div')
  clearTimeout(blinkBack)
  document.querySelectorAll(`[data-slot="${c}"]`).forEach(e => {
    if (bar?.contains(e)) {
      bar.scrollTo({ left: bar.scrollLeft + e.getBoundingClientRect().left - bar.getBoundingClientRect().left - (bar.clientWidth - e.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' })
      blinkBack = setTimeout(() => bar.scrollTo({ left: 0, behavior: calm ? 'auto' : 'smooth' }), 2400)
      bar.addEventListener('pointerdown', () => clearTimeout(blinkBack), { once: true })
    }
    e.animate([{}, { backgroundColor: '#23693f', color: '#fff' }, {}], calm ? { duration: 1500 } : { duration: 360, iterations: 3, delay: 250 })
  })
}
const repText = r => r.past ? `คล้ายข้อที่เคยออกในรอบ ${r.past}` : 'คล้ายกับอีกข้อในรอบนี้'
const Mini = ({ q, rep, open, toggle }) => <article className="card mini"><button className="mb" onClick={open}><span>{q.stem}</span><small>{q.ans == null ? 'ไม่พบเฉลย' : `เฉลย ${LET[q.ans]}. ${q.opts[q.ans]}`}</small>{rep[q.id] && <small className="amb">{repText(rep[q.id])}</small>}</button><Tg label="ใช้สอบ" onClick={() => toggle(q)} /></article>
export function CellSelect({ value, topic, onChange, id }) {
  const own = topic ? COLS.filter(c => topic.cells[c]) : []
  return <select id={id} aria-label="ช่อง spec" className={value ? '' : 'miss'} value={value || ''} onChange={e => onChange(e.target.value || null)}><option value="">เลือกช่อง spec</option>{own.length > 0 && <optgroup label="ช่องที่หัวข้อนี้ต้องการ">{own.map(c => <option key={c} value={c}>{cname(c)}</option>)}</optgroup>}<optgroup label="ช่องอื่น">{COLS.filter(c => !own.includes(c)).map(c => <option key={c} value={c}>{cname(c)}</option>)}</optgroup></select>
}
export const TopicSelect = ({ value, raw, topics, onChange, id }) => <select id={id} aria-label="หัวข้อ" className={value ? '' : 'miss'} value={value || ''} onChange={e => onChange(e.target.value || null)}><option value="">เลือกหัวข้อ{raw ? ` (พิมพ์มาว่า ${raw})` : ''}</option>{byName(topics).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
function Card({ q, tp, round, rounds, qs, pool = [], rep, toggle, place, setSheet, join, pick, flip }) {
  const t = round.topics.find(x => x.id === q.topic), o = q.from || q.src, mates = q.caseId ? [...qs, ...pool].filter(x => x.caseId === q.caseId).sort((a, b) => a.n - b.n) : []
  return <article className={'card q' + (q.use ? ' use' : '') + (o ? ' old' : '') + (pick?.ids.includes(q.id) ? ' picked' : '')}>{pick && <Tick q={q} pick={pick} flip={flip} />}{o && <div className="oldl"><Icon name="clock" /><span><b>จากรอบ {rounds.find(r => r.id === o.round)?.name || o.name}</b> · อัปโหลด {new Date(q.at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}</span></div>}{tp && <small className="mute">{t?.name || 'ยังไม่จับคู่หัวข้อ: ' + q.topicRaw}</small>}
    {q.caseId && <div className="case"><small>โจทย์ร่วม {mates.length} ข้อ (ข้อย่อย {mates.findIndex(x => x.id === q.id) + 1})</small>{q.caseStem}{q.caseImgs?.map((s, i) => <img key={i} src={s} alt="รูปประกอบ" />)}</div>}
    <p className="stem">{q.stem}</p>{q.imgs?.map((s, i) => <img key={i} src={s} alt="รูปประกอบโจทย์" />)}
    <ol className="ops">{q.opts.map((o, i) => <li key={i} className={q.ans === i ? 'ok' : ''}><span>{LET[i]}.</span><span>{o}</span>{q.ans === i && <Icon name="check" />}</li>)}</ol>
    {q.warn?.length > 0 && <div className="wrn"><Icon name="warn" /><span>{q.warn.join(' · ')}</span></div>}{rep[q.id] && <div className="wrn"><Icon name="copy" /><span>{repText(rep[q.id])}</span></div>}
    {pick ? null : round.ended ? <p className="hint">{cname(q.cell) || 'ยังไม่ระบุช่อง spec'} · {q.use ? 'ใช้สอบแล้ว' : 'ไม่ได้ใช้ อยู่ในคลังข้อเก่า'}</p> : <><div className="meta">{!q.topic && <TopicSelect raw={q.topicRaw} topics={round.topics} onChange={v => place(q, { topic: v })} />}<CellSelect value={q.cell} topic={t} onChange={v => place(q, { cell: v })} /></div>
    <div className="acts"><Tg on={q.use} wait={!!o} label="ใช้สอบ" onClick={() => toggle(q)} /><b>ใช้สอบ</b><span className="sp" />{join && !o && <button className="btn sm shj" onClick={() => join(q)}><Icon name="join" />ใช้โจทย์ร่วม</button>}<button className="icb" aria-label="แก้ไข" onClick={() => setSheet({ k: 'edit', q })}><Icon name="edit" /></button>{!o && <button className="icb" aria-label="ลบ" onClick={() => setSheet({ k: 'del', title: 'ลบข้อสอบนี้?', text: q.stem.slice(0, 140), go: () => D.deleteQ(q.id) })}><Icon name="trash" /></button>}</div></>}
    <small className="src">{q.file}{q.how ? ` · เฉลยอ่านจาก${q.how}` : ''}</small></article>
}
// A list of questions; those of one case come as one card.
function Deck({ l, ...p }) {
  const seen = new Set()
  return l.map(q => { const m = matesOf(q, [...p.qs, ...(p.pool || [])]); if (m.length < 2) return <Card key={q.id} q={q} {...p} />; if (seen.has(q.caseId)) return null; seen.add(q.caseId); return <Group key={q.caseId} mates={m} {...p} /> })
}
function Group({ mates, tp, tid, round, rounds, rep, toggleAll, unjoin, place, setSheet, more }) {
  const n = mates.filter(q => q.use).length, all = n === mates.length, old = mates.map(q => q.from || q.src).find(Boolean), free = !old && !round.ended, top = mates[0], name = id => round.topics.find(t => t.id === id)?.name
  return <article className={'card q shg' + (all ? ' use' : '') + (old ? ' old' : '')} data-cells={mates.map(q => q.cell).filter(Boolean).join(' ')}>
    {old && <div className="oldl"><Icon name="clock" /><span><b>จากรอบ {rounds.find(r => r.id === old.round)?.name || old.name}</b> · อัปโหลด {new Date(top.at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}</span></div>}
    <div className="shhead"><span className="shtag"><Icon name="join" />โจทย์ร่วม {mates.length} ข้อ</span>{round.ended ? <small className="mute">{n ? `ใช้สอบแล้ว ${n} ข้อ` : 'ไม่ได้ใช้ อยู่ในคลังข้อเก่า'}</small> : <span className="shuse"><Tg on={all} wait label="ใช้สอบทั้งกลุ่ม" onClick={() => toggleAll(mates)} /><b>ใช้สอบทั้งกลุ่ม</b></span>}</div>
    {!all && n > 0 && !round.ended && <div className="wrn"><Icon name="warn" /><span>เลือกไว้ {n} จาก {mates.length} ข้อ กดใช้สอบเพื่อเลือกให้ครบกลุ่ม</span></div>}
    <div className="case"><small>โจทย์ร่วม</small>{top.caseStem}{top.caseImgs?.map((s, i) => <img key={i} src={s} alt="รูปประกอบ" />)}</div>
    <div className="shsubs">{mates.map((q, i) => { const t = round.topics.find(x => x.id === q.topic); return <section key={q.id}>{(tp || q.topic !== (tid || top.topic)) && <small className="mute">{name(q.topic) || 'ยังไม่จับคู่หัวข้อ: ' + q.topicRaw}</small>}<div className="shq"><b className="shno">{i + 1}</b><p className="stem">{q.stem}</p></div>{q.imgs?.map((s, j) => <img key={j} src={s} alt="รูปประกอบโจทย์" />)}
      <ol className="ops">{q.opts.map((o, j) => <li key={j} className={q.ans === j ? 'ok' : ''}><span>{LET[j]}.</span><span>{o}</span>{q.ans === j && <Icon name="check" />}</li>)}</ol>
      {q.warn?.length > 0 && <div className="wrn"><Icon name="warn" /><span>{q.warn.join(' · ')}</span></div>}{rep[q.id] && <div className="wrn"><Icon name="copy" /><span>{repText(rep[q.id])}</span></div>}
      {round.ended ? <p className="hint">{cname(q.cell) || 'ยังไม่ระบุช่อง spec'}</p> : <>{!q.topic && <TopicSelect raw={q.topicRaw} topics={round.topics} onChange={v => place(q, { topic: v })} />}<div className="shf"><CellSelect value={q.cell} topic={t} onChange={v => place(q, { cell: v })} />{free && <Act className="btn sm" icon="split" onClick={() => unjoin(mates, [q.id])}>แยกออก</Act>}<button className="icb" aria-label={`แก้ไขข้อย่อย ${i + 1}`} onClick={() => setSheet({ k: 'edit', q })}><Icon name="edit" /></button>{free && <button className="icb" aria-label={`ลบข้อย่อย ${i + 1}`} onClick={() => setSheet({ k: 'del', title: 'ลบข้อสอบนี้?', text: q.stem.slice(0, 140), go: () => D.deleteQ(q.id) })}><Icon name="trash" /></button>}</div></>}
      <small className="src">{q.file}{q.how ? ` · เฉลยอ่านจาก${q.how}` : ''}</small></section> })}</div>
    {free && <div className="shfoot">{more && <button className="btn sm" onClick={() => more(mates)}><Icon name="plus" />เพิ่มข้อเข้ากลุ่ม</button>}<button className="btn sm" onClick={() => setSheet({ k: 'case', mates })}><Icon name="edit" />แก้โจทย์ร่วม</button><Act className="btn sm" icon="split" onClick={() => unjoin(mates, mates.map(q => q.id))}>แยกทั้งกลุ่ม</Act></div>}</article>
}
