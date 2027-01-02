'use client'
// "ใช้โจทย์ร่วม": 1 split the case from its question, 2 tick the other questions (in Topic), 3 check and merge.
import { useState } from 'react'
import Icon from '../Icon'
import { Act, Box, Tg } from './ui'
import { toast } from '@/lib/toast'
import { cname } from '@/lib/exam/spec'
import { smallImage, MAX_IMGS } from '@/lib/exam/db'
import { splitStem, cutCase, whole, allImgs, mergeCase, editCase } from '@/lib/exam/share'

const Steps = ({ n }) => <div className="shst" aria-label={`ขั้นที่ ${n} จาก 3`}>{['แยกโจทย์', 'เลือกข้อ', 'ตรวจแล้วรวม'].map((s, i) => <span key={s} className={i + 1 === n ? 'on' : i + 1 < n ? 'dn' : ''}>{s}</span>)}</div>

export function SplitBox({ q, onNext, onClose }) {
  const g = q.caseId ? [q.caseStem, q.stem] : splitStem(q.stem), pics = allImgs(q)
  const [share, setShare] = useState(g[0]), [own, setOwn] = useState(g[1]), [move, setMove] = useState(true)
  const next = () => { if (!share.trim()) return toast('ใส่โจทย์ร่วมด้วย'); if (!own.trim()) return toast('ใส่คำถามของข้อนี้ด้วย'); onNext({ src: q.id, share: share.trim(), own: own.trim(), imgs: move ? pics : [], ownImgs: move ? [] : pics, ids: [q.id] }) }
  return <Box title="ใช้โจทย์ร่วม" onClose={onClose}><Steps n={1} /><p className="hint">แอปแยกให้ก่อนแล้ว ตรวจว่าโจทย์ร่วมไม่มีคำถามของข้อนี้ติดอยู่</p>
    <div className="field"><label htmlFor="sh-s">โจทย์ร่วม (ทุกข้อในกลุ่มเห็น)</label><textarea id="sh-s" rows={6} maxLength={7000} value={share} onChange={e => setShare(e.target.value)} /></div>
    <div className="field"><label htmlFor="sh-o">คำถามของข้อนี้</label><textarea id="sh-o" rows={2} maxLength={7000} value={own} onChange={e => setOwn(e.target.value)} /></div>
    {pics.length > 0 && <div className="field">{pics.map((s, i) => <img key={i} src={s} alt="รูปประกอบ" />)}<div className="srow flat"><span className="grow">ให้รูปอยู่กับโจทย์ร่วม<small>{move ? 'ทุกข้อในกลุ่มเห็นรูปนี้' : 'เห็นเฉพาะข้อนี้'}</small></span><Tg on={move} label="ให้รูปอยู่กับโจทย์ร่วม" onClick={() => setMove(!move)} /></div></div>}
    <div className="stick"><button className="btn primary block" onClick={next}>ต่อไป เลือกข้อที่ใช้ร่วมกัน</button></div></Box>
}

export const Tick = ({ q, pick, flip }) => {
  const src = pick.src === q.id, on = pick.ids.includes(q.id), same = !src && cutCase(whole(q), pick.share).cut
  return <button className={'shtick' + (on ? ' on' : '')} disabled={src} aria-pressed={on} onClick={() => flip(q.id)}><i>{on && <Icon name="check" />}</i><span>{src ? 'ข้อตั้งต้นของโจทย์ร่วม' : on ? 'เลือกแล้ว' : 'ใช้โจทย์ร่วมกับข้อนี้'}</span>{same && <em>โจทย์ตรงกันทุกคำ</em>}</button>
}

// pick: { src, gid, share, own, imgs, ownImgs, ids, rows }   rows are kept, so going back to tick more loses nothing
export function rowsOf(pick, qs) {
  const old = (pick.rows || []).filter(r => pick.ids.includes(r.id))
  return [...old, ...pick.ids.filter(i => !old.some(r => r.id === i)).map(id => {
    const q = qs.find(x => x.id === id)
    if (!q) return null
    if (id === pick.src) return { id, text: pick.own, imgs: pick.ownImgs }
    if (pick.gid && q.caseId === pick.gid) return { id, text: q.stem, imgs: q.imgs || [] }
    return { id, ...cutCase(whole(q), pick.share), imgs: allImgs(q).filter(s => !pick.imgs.includes(s)) }
  }).filter(Boolean)]
}
export function MergeBox({ pick, qs, onBack, onDone }) {
  const [rows, setRows] = useState(() => rowsOf(pick, qs)), at = id => qs.find(x => x.id === id)
  const swap = (i, j) => setRows(r => { const a = [...r];[a[i], a[j]] = [a[j], a[i]]; return a })
  async function save() {
    if (rows.some(r => !r.text.trim())) return toast('ใส่คำถามให้ครบทุกข้อ')
    if (rows.some(r => !at(r.id))) return toast('มีข้อที่ถูกลบไปแล้ว ปิดแล้วเลือกใหม่')
    const off = await mergeCase(rows.map(r => ({ ...r, q: at(r.id) })), { id: pick.gid, stem: pick.share, imgs: pick.imgs })
    toast(`รวมเป็นกลุ่มโจทย์ร่วม ${rows.length} ข้อแล้ว` + (off ? ' กดใช้สอบทั้งกลุ่มอีกครั้งถ้าต้องการ' : ''), 4000); onDone()
  }
  return <Box title={pick.gid ? 'เพิ่มข้อเข้ากลุ่ม' : 'ใช้โจทย์ร่วม'} onClose={() => onBack(rows)}><Steps n={3} />
    <div className="case"><small>โจทย์ร่วม</small>{pick.share}{pick.imgs.map((s, i) => <img key={i} src={s} alt="รูปประกอบ" />)}</div><p className="hint">ตรวจคำถามของแต่ละข้อ และกดลูกศรเพื่อสลับลำดับ</p>
    {rows.map((r, i) => <div className="shrev" key={r.id}><div className="shrh"><b className="shno">{i + 1}</b><small className="grow">{cname(at(r.id)?.cell) || 'ยังไม่ระบุช่อง spec'}</small><button className="icb shup" aria-label="เลื่อนขึ้น" disabled={!i} onClick={() => swap(i, i - 1)}><Icon name="chevron" /></button><button className="icb shdn" aria-label="เลื่อนลง" disabled={i === rows.length - 1} onClick={() => swap(i, i + 1)}><Icon name="chevron" /></button></div>
      {r.cut && <details><summary>ตัดโจทย์ที่ซ้ำออกแล้ว</summary><del>{pick.share}</del></details>}<textarea rows={2} maxLength={7000} aria-label={`คำถามข้อย่อย ${i + 1}`} value={r.text} onChange={e => setRows(a => a.map(x => x.id === r.id ? { ...x, text: e.target.value } : x))} />{r.imgs.length > 0 && <small className="mute">มีรูปของข้อนี้ {r.imgs.length} รูป</small>}</div>)}
    <div className="stick"><Act className="btn primary block" disabled={rows.length < 2} onClick={save}>รวม {rows.length} ข้อเป็นกลุ่ม</Act></div></Box>
}

export function CaseBox({ mates, onClose }) {
  const [v, setV] = useState(mates[0]?.caseStem || ''), [imgs, setImgs] = useState(mates[0]?.caseImgs || [])
  const add = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const u = URL.createObjectURL(f); try { const s = await smallImage(u, 82_000); setImgs(x => [...x, s]) } catch { toast('เปิดรูปนี้ไม่ได้') } finally { URL.revokeObjectURL(u) } }
  return <Box title="แก้โจทย์ร่วม" onClose={onClose}><p className="hint">แก้แล้วเปลี่ยนทุกข้อในกลุ่ม</p>
    <div className="field"><label htmlFor="sh-c">โจทย์ร่วม</label><textarea id="sh-c" rows={7} maxLength={7000} value={v} onChange={e => setV(e.target.value)} /></div>
    <div className="field"><label htmlFor="sh-i">รูปประกอบ</label>{imgs.map((s, i) => <div className="eimg" key={i}><img src={s} alt="รูปประกอบ" /><button className="icb" aria-label="ลบรูป" onClick={() => setImgs(imgs.filter((_, j) => j !== i))}><Icon name="trash" /></button></div>)}
      {imgs.length < MAX_IMGS && <><label className="btn block" htmlFor="sh-i"><Icon name="image" />เพิ่มรูป</label><input id="sh-i" className="vh" type="file" accept="image/*" onChange={add} /></>}</div>
    <div className="stick"><Act className="btn primary block" disabled={!v.trim() && !imgs.length} onClick={async () => { await editCase(mates, v.trim(), imgs); toast('บันทึกแล้ว'); onClose() }}>บันทึก</Act></div></Box>
}
