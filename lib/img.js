'use client'
// shrink a picture to a small JPEG (data URL) so it can live inside a Firestore document
export async function shrinkFile(file, max = 900, q = 0.72) {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url })
    return drawTo(img, img.naturalWidth, img.naturalHeight, max, q)
  } finally { URL.revokeObjectURL(url) }
}
export function drawTo(src, w, h, max, q, square) {
  const c = document.createElement('canvas')
  if (square) {
    const s = Math.min(w, h); c.width = c.height = max
    c.getContext('2d').drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, max, max)
  } else {
    const k = Math.min(1, max / Math.max(w, h)); c.width = Math.round(w * k); c.height = Math.round(h * k)
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height)
  }
  return c.toDataURL('image/jpeg', q)
}
