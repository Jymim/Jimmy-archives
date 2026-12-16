'use client'
// Public / Private file trees for choosing the lecture to present. Folders fold open; the open ones are remembered on this device.
import { useEffect, useMemo, useState } from 'react'
import Icon, { TYPE_ICON } from '../Icon'
import { useT } from '../Lang'
import { typeName } from '../Files'
import { fmtSize, sortItems, PRESENTABLE } from '@/lib/db'
import { toast } from '@/lib/toast'

const KEY = 'ja_tree'
const load = () => { try { return new Set(JSON.parse(localStorage.getItem(KEY) || '[]')) } catch { return new Set() } }

export default function FileTree({ items, selId, onPick }) {
  const t = useT()
  const [open, setOpen] = useState(() => new Set()), [q, setQ] = useState('')
  useEffect(() => { setOpen(load()) }, [])
  // children by parent id
  const kids = useMemo(() => { const m = {}; (items || []).forEach(x => { (m[x.parent] ||= []).push(x) }); Object.values(m).forEach(sortItems); return m }, [items])
  const sel = (items || []).find(x => x.id === selId)
  // open the folders above the chosen lecture
  useEffect(() => { if (sel?.anc?.length) setOpen(o => { const n = new Set(o); sel.anc.forEach(a => n.add(a)); return n }) }, [sel?.id]) // eslint-disable-line
  const save = n => { setOpen(n); try { localStorage.setItem(KEY, JSON.stringify([...n])) } catch {} }
  const count = id => (kids[id] || []).reduce((a, k) => a + (k.type === 'folder' ? count(k.id) : 1), 0)
  const needle = q.trim().toLowerCase()
  const match = n => !needle || n.name.toLowerCase().includes(needle) || (n.type === 'folder' && (kids[n.id] || []).some(match))

  function click(n) {
    if (n.type === 'folder') { const s = new Set(open); s.has(n.id) ? s.delete(n.id) : s.add(n.id); save(s); return }
    if (!PRESENTABLE.includes(n.type)) return toast(t(`${typeName(n.type, t)} cannot be presented on the web. Use PDF, Google Slides or Canva.`, `${typeName(n.type, t)} นำเสนอบนเว็บไม่ได้ ใช้ PDF, Google Slides หรือ Canva`))
    onPick(n)
  }
  const rows = (parent, depth) => (kids[parent] || []).filter(match).map(n => {
    const isF = n.type === 'folder', isOpen = isF && (open.has(n.id) || !!needle), can = PRESENTABLE.includes(n.type), on = n.id === selId
    const meta = isF ? `${count(n.id)} ${t('files', 'ไฟล์')}` : typeName(n.type, t) + (n.size ? ' · ' + fmtSize(n.size) : '')
    return <div key={n.id} style={{ display: 'contents' }}>
      <button className={'tr' + (on ? ' on' : '') + (!isF && !can ? ' dim' : '')} style={{ paddingLeft: depth * 22 }} onClick={() => click(n)} aria-expanded={isF ? isOpen : undefined} aria-current={on || undefined}>
        {Array.from({ length: depth }, (_, k) => <i key={k} className="tguide" style={{ left: k * 22 + 11 }} />)}
        <span className={'cv' + (isOpen ? ' open' : '')}>{isF && <Icon name="chevron" />}</span>
        <span className={'fi ' + (n.role === 'lecture' ? 'lec' : n.type)}><Icon name={n.role === 'lecture' ? 'book' : TYPE_ICON[n.type] || 'file'} /></span>
        <span className="nm">{n.name}<small>{meta}{n.role === 'lecture' && n.zone === 'private' ? <> · <Icon name="lock" size={12} /> Private</> : null}</small></span>
        {on && <span className="go">{t('Presenting', 'กำลังเปิด')}</span>}
      </button>
      {isOpen && rows(n.id, depth + 1)}
    </div>
  })
  const zone = (k, icon, label) => { const r = rows(k, 0); return <div key={k}><div className="tzone"><Icon name={icon} />{label}</div>{r.length ? r : <div className="hint" style={{ padding: '6px 10px' }}>{needle ? t('No matching files', 'ไม่พบไฟล์') : t('Empty', 'ยังไม่มีไฟล์')}</div>}</div> }
  if (!items) return <div className="empty"><span className="spin" /></div>
  return (<>
    <label className="tsearch"><Icon name="search" /><input value={q} onChange={e => setQ(e.target.value)} placeholder={t('Search file names', 'ค้นหาชื่อไฟล์')} aria-label={t('Search file names', 'ค้นหาชื่อไฟล์')} />
      {q && <button onClick={() => setQ('')} aria-label={t('Clear', 'ล้าง')}><Icon name="x" /></button>}</label>
    {zone('top', 'folder', t('Groups', 'กลุ่ม'))}
    {(kids.public?.length || kids.private?.length) ? <>{kids.public?.length ? zone('public', 'globe', t('Older files · Public', 'ไฟล์เดิม · Public')) : null}{kids.private?.length ? zone('private', 'lock', t('Older files · Private', 'ไฟล์เดิม · Private')) : null}</> : null}
  </>)
}
