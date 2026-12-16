import QRCode from 'qrcode'
import { headers } from 'next/headers'
import { requireAdmin } from '@/lib/auth'
import { adminClient } from '@/lib/supabase/admin'
import Host from './Host'
export const dynamic = 'force-dynamic'
export default async function Page({ params }) {
  await requireAdmin(); const { sid } = await params
  const { data: s } = await adminClient().from('ja_sessions').select('pin').eq('id', sid).single()
  const h = await headers(); const origin = `${h.get('x-forwarded-proto') || 'https'}://${h.get('host')}`
  const url = `${origin}/join?pin=${s.pin}`
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 360 })
  return <Host sid={sid} pin={s.pin} url={url} qr={qr} base={process.env.NEXT_PUBLIC_SUPABASE_URL} />
}
