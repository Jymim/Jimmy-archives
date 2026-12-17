'use client'
import Link from 'next/link'
import Icon, { TYPE_ICON } from './Icon'
import Sheet from './Sheet'
import { useT } from './Lang'
import { fmtSize, embedFor, PRESENTABLE } from '@/lib/db'
import { viewUrl } from '@/lib/drive'

export const typeName = (type, t) => ({ folder: t('Folder', 'โฟลเดอร์'), pdf: 'PDF', pptx: 'PowerPoint', doc: t('Document', 'เอกสาร'), sheet: t('Spreadsheet', 'ตาราง'), img: t('Image', 'รูปภาพ'), video: t('Video', 'วิดีโอ'), file: t('File', 'ไฟล์'), gslides: 'Google Slides', canva: 'Canva', gdoc: 'Google Docs', link: t('Link', 'ลิงก์') }[type] || type)

export const VisBadge = ({ z }) => z === 'public' ? <span className="badge ok"><Icon name="globe" />Public</span> : <span className="badge mut"><Icon name="lock" />Private</span>
export function StoreBadge({ f }) {
  const t = useT()
  if (f.type === 'folder') return null
  return f.driveId ? <span className="badge rnd"><Icon name="drive" />Google Drive</span> : <span className="badge mut"><Icon name="link" />{t('Link', 'ลิงก์')}</span>
}
export function FileRow({ f, admin, count, onOpen, onMore, href, dl, side, hid }) {
  const t = useT()
  const meta = f.type === 'folder' ? (count != null ? `${count} ${t('items', 'รายการ')}` : t('Folder', 'โฟลเดอร์')) : `${typeName(f.type, t)}${f.size ? ' · ' + fmtSize(f.size) : ''}`
  const body = <><b>{f.name}</b><small>{meta}{admin && f.type !== 'folder' ? <> <StoreBadge f={f} /></> : null}{hid ? <> <span className="badge mut"><Icon name="eyeoff" />{t('Hidden from visitors', 'ซ่อนจากผู้เยี่ยมชม')}</span></> : null}</small></>
  return (
    <div className={'fr' + (hid ? ' hid' : '')}>
      <span className={'fi ' + f.type}><Icon name={TYPE_ICON[f.type] || 'file'} /></span>
      {href ? <Link className="fn" href={href}>{body}</Link> : <button className="fn" onClick={onOpen}>{body}</button>}
      {side}
      {dl && <a className="icb dl" href={dl} target="_blank" rel="noreferrer" aria-label={t('Download ', 'ดาวน์โหลด ') + f.name}><Icon name="download" /></a>}
      {onMore ? <button className="icb" onClick={onMore} aria-label={t('Options for ', 'ตัวเลือกของ ') + f.name}><Icon name="dots" /></button>
        : f.type === 'folder' ? <span className="icb" style={{ border: 0 }} aria-hidden="true"><Icon name="chevron" /></span> : null}
    </div>
  )
}
export function Crumbs({ zone, trail, base, rootLabel }) {
  return (
    <div className="crumbs">
      <Link href={`${base}?f=${zone}`} className={trail.length ? '' : 'cur'}>{rootLabel || zone}</Link>
      {trail.map((x, i) => <span key={x.id} style={{ display: 'contents' }}><Icon name="chevron" /><Link href={`${base}?f=${x.id}`} className={i === trail.length - 1 ? 'cur' : ''}>{x.name}</Link></span>)}
    </div>
  )
}
// read a file inside the page (Google Drive preview, Google Slides / Canva / Docs embed)
export function Viewer({ f, admin, onClose }) {
  const t = useT()
  const src = embedFor(f)
  return (
    <Sheet wide title={<><span className={'fi ' + f.type} style={{ width: 34, height: 34 }}><Icon name={TYPE_ICON[f.type] || 'file'} /></span>{f.name}</>} onClose={onClose}>
      {f.type === 'pptx' && <div className="okbox"><Icon name="slides" /><span>{t('PowerPoint opens as a preview. To present from the web with the laser pointer, upload a PDF copy.', 'PowerPoint จะแสดงแบบดูตัวอย่าง ถ้าจะนำเสนอบนเว็บพร้อม laser ให้อัปโหลดไฟล์ PDF อีกชุด')}</span></div>}
      {src ? <iframe className="embed" src={src} title={f.name} allow="autoplay; fullscreen" allowFullScreen /> : <div className="empty">{t('This item cannot be shown here.', 'รายการนี้แสดงในหน้านี้ไม่ได้')}</div>}
      <div className="slidebar">
        {admin && f.driveId ? <StoreBadge f={f} /> : <span className="hint">{admin ? '' : t('Read only', 'อ่านได้อย่างเดียว')}</span>}
        <span style={{ flex: 1 }} />
        {f.url && <a className="btn sm" href={f.url} target="_blank" rel="noreferrer"><Icon name="external" />{t('Open original', 'เปิดต้นฉบับ')}</a>}
        {f.driveId && <a className="btn sm" href={viewUrl(f.driveId)} target="_blank" rel="noreferrer"><Icon name="external" />{t('Open in Drive', 'เปิดใน Drive')}</a>}
        {admin && PRESENTABLE.includes(f.type) && <Link className="btn sm primary" href={`/live?lec=${f.id}`}><Icon name="cast" />{t('Present', 'ไปนำเสนอ')}</Link>}
      </div>
    </Sheet>
  )
}
