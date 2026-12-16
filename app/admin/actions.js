'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/auth'
import { adminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

const s = (fd, k) => String(fd.get(k) ?? '').trim()
const done = () => { revalidatePath('/'); revalidatePath('/admin'); revalidatePath('/lecture/[id]', 'page') }

export async function signOut() { const c = await createClient(); await c.auth.signOut(); redirect('/') }

export async function addTopic(fd) {
  await requireAdmin()
  if (!s(fd, 'title')) return
  await adminClient().from('ja_topics').insert({ title: s(fd, 'title'), sort: Number(s(fd, 'sort')) || 0 }); done()
}
export async function deleteTopic(fd) { await requireAdmin(); await adminClient().from('ja_topics').delete().eq('id', s(fd, 'id')); done() }

export async function addLecture(fd) {
  await requireAdmin()
  if (!s(fd, 'title')) return
  const { data } = await adminClient().from('ja_lectures').insert({
    title: s(fd, 'title'), description: s(fd, 'description'), topic_id: s(fd, 'topic_id') || null, published: false,
  }).select('id').single()
  done(); redirect(`/admin/lecture/${data.id}`)
}
export async function saveLecture(fd) {
  await requireAdmin()
  await adminClient().from('ja_lectures').update({
    title: s(fd, 'title'), description: s(fd, 'description'), topic_id: s(fd, 'topic_id') || null,
    published: fd.get('published') === 'on', sort: Number(s(fd, 'sort')) || 0,
  }).eq('id', s(fd, 'id')); done()
}
export async function deleteLecture(fd) {
  await requireAdmin()
  const db = adminClient(); const id = s(fd, 'id')
  const { data: items } = await db.from('ja_items').select('path').eq('lecture_id', id)
  const paths = (items || []).map(i => i.path).filter(Boolean)
  if (paths.length) await db.storage.from('ja-slides').remove(paths)
  await db.from('ja_lectures').delete().eq('id', id); done(); redirect('/admin')
}

export async function addItem(fd) {
  await requireAdmin()
  const db = adminClient(); const lecture_id = s(fd, 'lecture_id'); const kind = s(fd, 'kind')
  const title = s(fd, 'title'); let url = s(fd, 'url'); let path = null
  const file = fd.get('pdf')
  if (kind === 'slides' && file && file.size > 0) {
    if (file.type !== 'application/pdf') return
    path = `${lecture_id}/${Date.now()}.pdf`
    const { error } = await db.storage.from('ja-slides').upload(path, file, { contentType: 'application/pdf' })
    if (error) return
    url = ''
  }
  if (!title || (!url && !path)) return
  const { count } = await db.from('ja_items').select('*', { count: 'exact', head: true }).eq('lecture_id', lecture_id)
  await db.from('ja_items').insert({ lecture_id, kind, title, url: url || null, path, sort: count || 0 }); done()
}
export async function deleteItem(fd) {
  await requireAdmin()
  const db = adminClient(); const id = s(fd, 'id')
  const { data: it } = await db.from('ja_items').select('path').eq('id', id).maybeSingle()
  if (it?.path) await db.storage.from('ja-slides').remove([it.path])
  await db.from('ja_items').delete().eq('id', id); done()
}
