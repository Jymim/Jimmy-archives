// Turn a pasted link into something that can be shown in an iframe. Returns null if the link is not recognised.
export function youtubeId(url = '') {
  const m = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/)
  return m ? m[1] : null
}
export function embedUrl(kind, url = '') {
  if (!url) return null
  if (kind === 'video') { const id = youtubeId(url); return id ? `https://www.youtube.com/embed/${id}` : null }
  let m = url.match(/docs\.google\.com\/presentation\/d\/([\w-]+)/)
  if (m) return `https://docs.google.com/presentation/d/${m[1]}/embed?start=false&loop=false`
  if (/canva\.com\/design\//.test(url)) return url.split('?')[0].replace(/\/(edit|view)?$/, '') + '/view?embed'
  m = url.match(/drive\.google\.com\/file\/d\/([\w-]+)/)
  if (m) return `https://drive.google.com/file/d/${m[1]}/preview`
  return null
}
export const KIND_LABEL = { slides: 'Slides', video: 'Video', file: 'File' }
