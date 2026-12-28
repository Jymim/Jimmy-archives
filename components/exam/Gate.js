'use client'
import dynamic from 'next/dynamic'
import { useMe, adminSignIn } from '@/lib/me'
import { Brand, Act } from './ui'
const wait = <div className="pageload"><span className="spin" /></div>
const Manage = dynamic(() => import('./Manage'), { ssr: false, loading: () => wait })
export default function Gate() {
  const me = useMe()
  if (me.ready && me.exam) return <Manage me={me} />
  if (!me.ready) return wait
  return <main className="exam narrow"><Brand /><h1 className="h">จัดการข้อสอบ</h1>
    {me.note === 'not_owner' && <div className="err">บัญชี Google นี้ยังไม่ได้รับสิทธิ์จัดการข้อสอบ ให้เจ้าของแอปเพิ่มอีเมลนี้ก่อน</div>}
    <div className="card"><p className="hint">เข้าได้เฉพาะเจ้าของแอปและผู้ดูแลข้อสอบ</p>
      <Act className="btn primary block" icon="signin" onClick={() => adminSignIn().catch(e => { if (!/popup-closed|cancelled-popup/.test(e.code || '')) throw e })}>เข้าสู่ระบบด้วย Google</Act></div></main>
}
