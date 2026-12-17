'use client'
// Students: the worksheet the teacher opened (from the QR, ?ws=…, or the one open now). No login.
import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Icon from '@/components/Icon'
import { useT } from '@/components/Lang'
import SheetEditor from '@/components/SheetEditor'
import { useDocLive } from '@/lib/game'

function Page() {
  const t = useT(), sp = useSearchParams()
  const cfg = useDocLive(sp.get('ws') ? null : ['config', 'worksheet'])
  const id = sp.get('ws') || cfg?.wsId || null
  const ws = useDocLive(id ? ['worksheets', id] : null)
  const head = <div className="pghead"><h1>{t('Worksheet', 'ใบงาน')}</h1></div>
  if ((!sp.get('ws') && cfg === undefined) || (id && ws === undefined)) return <>{head}<div className="pageload"><span className="spin" /></div></>
  if (!ws || !ws.open) return <>{head}<div className="card wait"><img src="/logo-full.png" alt="" style={{ width: 'min(240px,65%)' }} />
    <h3>{ws ? t('This worksheet is closed', 'ใบงานนี้ปิดรับแล้ว') : t('No worksheet is open right now', 'ตอนนี้ยังไม่มีใบงานที่เปิดรับ')}</h3>
    <div className="hint">{t('Scan the QR on the screen in class when the teacher opens one.', 'สแกน QR บนจอในห้องเรียนเมื่ออาจารย์เปิดใบงาน')}</div></div></>
  return <>{head}
    <div className="hostc" style={{ padding: '12px 16px' }}><Icon name="sheet" /><div><small><span className="live" />{t('Receiving now', 'กำลังเปิดรับ')}</small><b style={{ display: 'block', wordBreak: 'break-word' }}>{ws.title}</b></div></div>
    <SheetEditor key={ws.id} ws={ws} />
  </>
}
export default function Sheet() { return <Suspense fallback={<div className="pageload"><span className="spin" /></div>}><Page /></Suspense> }
