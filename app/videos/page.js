'use client'
import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Icon from '@/components/Icon'
import PageHead from '@/components/PageHead'
import Sheet from '@/components/Sheet'
import { Spin } from '@/components/Spin'
import { useT } from '@/components/Lang'
import { useMe } from '@/lib/me'
import { col, ref, query, where, onSnapshot, addDoc, updateDoc, deleteDoc, ytId, driveId, videoEmbed } from '@/lib/db'
import { toast } from '@/lib/toast'

const thumb = v => (v.src === 'yt' ? `https://i.ytimg.com/vi/${v.vid}/hqdefault.jpg` : `https://drive.google.com/thumbnail?id=${v.vid}&sz=w480`)

function Videos() {
  const t = useT(), me = useMe(), sp = useSearchParams()
  const [list, setList] = useState(null), [play, setPlay] = useState(null), [edit, setEdit] = useState(sp.get('add') ? {} : null)
  useEffect(() => {
    if (!me.ready && me.hint) return
    const q = me.admin ? col('videos') : query(col('videos'), where('vis', '==', 'public'))
    return onSnapshot(q, s => setList(s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.at || 0) - (a.at || 0))), () => setList([]))
  }, [me.admin, me.ready, me.hint])
  return (<>
    <PageHead title={t('Videos', 'วิดีโอ')} cat="orange" w={156} />
    {me.admin && <div className="card"><button className="btn primary block" onClick={() => setEdit({})}><Icon name="plus" />{t('Add video link', 'เพิ่มลิงก์วิดีโอ')}</button></div>}
    {list === null ? <div className="empty"><span className="spin" /></div> : !list.length ? <div className="card empty">{t('No videos yet', 'ยังไม่มีวิดีโอ')}</div> :
      <div className="vgrid">{list.map(v => (
        <button key={v.id} className="vc" onClick={() => setPlay(v)}>
          <div className="vth"><img src={thumb(v)} alt="" loading="lazy" onError={e => { e.currentTarget.style.display = 'none' }} /><span className={'badge ' + (v.src === 'yt' ? '' : 'rnd')}>{v.src === 'yt' ? 'YouTube' : 'Google Drive'}</span><Icon name="play" /></div>
          <div className="vb"><b>{v.title}</b>{v.lec ? <small>{v.lec}</small> : null}
            {me.admin && <div style={{ marginTop: 6 }}>{v.vis === 'public' ? <span className="badge ok"><Icon name="globe" />Public</span> : <span className="badge mut"><Icon name="lock" />Private</span>}</div>}</div>
        </button>))}</div>}
    {play && <Sheet wide title={play.title} onClose={() => setPlay(null)}>
      <iframe className="vframe" src={videoEmbed(play)} title={play.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
      {play.lec && <div className="hint" style={{ marginTop: 8 }}>{play.lec}</div>}
      {me.admin && <div className="slidebar"><span style={{ flex: 1 }} /><button className="btn sm" onClick={() => { setEdit(play); setPlay(null) }}><Icon name="edit" />{t('Edit', 'แก้ไข')}</button></div>}
    </Sheet>}
    {edit && <EditVideo v={edit} onClose={() => setEdit(null)} />}
  </>)
}
function EditVideo({ v, onClose }) {
  const t = useT()
  const [f, setF] = useState({ title: v.title || '', url: v.url || '', vis: v.vis || 'public', lec: v.lec || '' })
  const [busy, setBusy] = useState(''), [err, setErr] = useState('')
  const src = ytId(f.url) ? 'yt' : driveId(f.url) ? 'drive' : null
  async function save() {
    if (!f.title.trim()) return setErr(t('Enter a title', 'ใส่ชื่อวิดีโอ'))
    if (!src) return setErr(t('Paste a YouTube or Google Drive link', 'วางลิงก์ YouTube หรือ Google Drive'))
    setBusy('save'); setErr('')
    const data = { title: f.title.trim(), url: f.url.trim(), vis: f.vis, lec: f.lec.trim(), src, vid: src === 'yt' ? ytId(f.url) : driveId(f.url) }
    try { if (v.id) await updateDoc(ref('videos', v.id), data); else await addDoc(col('videos'), { ...data, at: Date.now() }); toast(t('Saved', 'บันทึกแล้ว')); onClose() } catch (e) { setErr(e.message) } finally { setBusy('') }
  }
  async function del() { setBusy('del'); try { await deleteDoc(ref('videos', v.id)); toast(t('Deleted', 'ลบแล้ว')); onClose() } catch (e) { setErr(e.message); setBusy('') } }
  return (
    <Sheet title={v.id ? t('Edit video', 'แก้ไขวิดีโอ') : t('Add video link', 'เพิ่มลิงก์วิดีโอ')} onClose={onClose}>
      <div className="field"><label htmlFor="vu">{t('Link', 'ลิงก์')} (YouTube / Google Drive)</label><input id="vu" value={f.url} onChange={e => setF({ ...f, url: e.target.value })} placeholder="https://youtu.be/... , https://drive.google.com/file/d/..." inputMode="url" /></div>
      {f.url && <div className="hint" style={{ margin: '-6px 0 10px' }}>{src === 'yt' ? 'YouTube' : src === 'drive' ? 'Google Drive' : t('Link not recognised', 'ยังอ่านลิงก์ไม่ได้')}</div>}
      <div className="field"><label htmlFor="vt">{t('Title', 'ชื่อวิดีโอ')}</label><input id="vt" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} placeholder={t('e.g. Lap cholecystectomy', 'เช่น Lap cholecystectomy')} /></div>
      <div className="field"><label htmlFor="vl">{t('Lecture / topic (optional)', 'lecture หรือหัวข้อ (ไม่ใส่ก็ได้)')}</label><input id="vl" value={f.lec} onChange={e => setF({ ...f, lec: e.target.value })} /></div>
      <div className="setrow" style={{ marginTop: 0 }}><label>{t('Who can see', 'ใครดูได้')}</label><div className="seg">
        <button className={f.vis === 'public' ? 'on' : ''} onClick={() => setF({ ...f, vis: 'public' })}><Icon name="globe" />Public</button>
        <button className={f.vis === 'private' ? 'on' : ''} onClick={() => setF({ ...f, vis: 'private' })}><Icon name="lock" />Private</button></div></div>
      {src === 'drive' && f.vis === 'public' && <div className="warn" style={{ marginTop: 10 }}>{t('Share the Drive video as "Anyone with the link" so visitors can play it.', 'แชร์วิดีโอใน Drive แบบ "ทุกคนที่มีลิงก์" ผู้เยี่ยมชมถึงจะเปิดดูได้')}</div>}
      {err && <div className="err">{err}</div>}
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        {v.id && <button className="btn danger" onClick={del} disabled={!!busy} aria-label={t('Delete', 'ลบ')}>{busy === 'del' ? <Spin /> : <Icon name="trash" />}</button>}
        <button className="btn primary" style={{ flex: 1 }} onClick={save} disabled={!!busy}>{busy === 'save' ? <Spin /> : <Icon name="check" />}{t('Save', 'บันทึก')}</button></div>
    </Sheet>
  )
}
export default function Page() { return <Suspense fallback={<div className="pageload"><span className="spin" /></div>}><Videos /></Suspense> }
