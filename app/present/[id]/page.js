import { notFound } from 'next/navigation'
import { adminClient } from '@/lib/supabase/admin'
import { getViewer, canView } from '@/lib/viewer'
import { embedUrl } from '@/lib/media'
import Presenter from './Presenter'
export const dynamic = 'force-dynamic'
export default async function Page({ params }) {
  const { id } = await params
  const db = adminClient()
  const { data: it } = await db.from('ja_items').select('*').eq('id', id).maybeSingle()
  if (!it) notFound()
  const { data: lec } = await db.from('ja_lectures').select('*').eq('id', it.lecture_id).maybeSingle()
  if (!lec || !canView(lec, await getViewer())) notFound()
  const pdf = it.path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/ja-slides/${it.path}` : null
  return <Presenter title={it.title} src={pdf || embedUrl('slides', it.url)} openUrl={pdf || it.url} isPdf={!!pdf} back={`/lecture/${it.lecture_id}`} />
}
