'use client'
// Students: the worksheet the teacher opened (from the QR, ?ws=…, or the one open now). No login.
// When several worksheets are open together, the student picks one; each is sent as its own file.
import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Icon from '@/components/Icon'
import { useT } from '@/components/Lang'
import SheetEditor from '@/components/SheetEditor'
import { useDocLive } from '@/lib/game'
import { srcsOf } from '@/lib/worksheet'

function Page() {
  const t = useT(), sp = useSearchParams()
  const cfg = useDocLive(sp.get('ws') ? null : ['config', 'worksheet'])
  const id = sp.get('ws') || cfg?.wsId || null
  const ws = useDocLive(id ? ['worksheets', id] : null)
  const [fi, setFi] = useState(null)
  const head = <div className="pghead"><h1>{t('Worksheet', 'ใบงาน')}</h1></div>
  if ((!sp.get('ws') && cfg === undefined) || (id && ws === undefined)) return <>{head}<div className="pageload"><span className="spin" /></div></>
  if (!ws || !ws.open) return <>{head}<div className="card wait"><img src="/logo-full.png" alt="" style={{ width: 'min(240px,65%)' }} />
    <h3>{ws ? t('This worksheet is closed', 'ใบงานนี้ปิดรับแล้ว') : t('No worksheet is open right now', 'ตอนนี้ยังไม่มีใบงานที่เปิดรับ')}</h3>
    <div className="hint">{t('Scan the QR on the screen in class when the teacher opens one.', 'สแกน QR บนจอในห้องเรียนเมื่ออาจารย์เปิดใบงาน')}</div></div></>
  const srcs = srcsOf(ws), cur = srcs.length === 1 ? 0 : fi
  if (cur == null || !srcs[cur]) return <>{head}
    <div className="hint" style={{ margin: '0 4px 10px' }}>{t(`${srcs.length} worksheets are open. Choose one; each is sent separately.`, `เปิดรับ ${srcs.length} ใบงาน เลือกใบที่จะทำ แต่ละใบส่งแยกกัน`)}</div>
    <div className="wschoose">{srcs.map((x, k) => <button key={k} className="card" onClick={() => setFi(k)}><Icon name="sheet" /><b>{x.title}</b><Icon name="chevron" /></button>)}</div>
  </>
  return <>{head}
    <div className="hostc" style={{ padding: '12px 16px' }}><Icon name="sheet" /><div style={{ flex: 1, minWidth: 0 }}><small><span className="live" />{t('Receiving now', 'กำลังเปิดรับ')}</small><b style={{ display: 'block', wordBreak: 'break-word' }}>{srcs[cur].title}</b></div>
      {srcs.length > 1 && <button className="btn sm" onClick={() => (window.confirm?.(t('Leave this worksheet? Unsent writing will be lost.', 'ออกจากใบงานนี้? สิ่งที่เขียนแต่ยังไม่ส่งจะหายไป')) ?? true) && setFi(null)}><Icon name="back" />{t('Other worksheets', 'ใบงานอื่น')}</button>}</div>
    <SheetEditor key={`${ws.id}-${cur}`} ws={ws} fi={cur} base={srcs[cur].base} />
  </>
}
export default function Sheet() { return <Suspense fallback={<div className="pageload"><span className="spin" /></div>}><Page /></Suspense> }
