'use client'
// PDF slides drawn page by page (pdf.js), so the laser pointer, page buttons and offline copy all work.
// Offline copies are kept in this browser's Cache Storage ("Save offline").
import { fileBlob } from './drive'
const CACHE = 'ja-slides-v2'
const key = id => `/offline-slides/${id}`
// Colour profiles (e.g. Display P3 from Keynote / Mac) are converted by this helper; without it slides look pale.
// useWorkerFetch must stay on: pdf.js skips the colour conversion without it.
// The folder is made by scripts/build-pdf-worker.mjs, which also teaches the worker to show HDR pictures (Keynote on Mac).
// When pdfjs-dist is updated, run the script again and change the folder name here and in next.config.mjs.
const ASSETS = '/pdfjs-5.4.530-hdr1/'
const open = async data => (await pdfjs()).getDocument({ data, useWorkerFetch: true, wasmUrl: `${location.origin}${ASSETS}wasm/`, iccUrl: `${location.origin}${ASSETS}iccs/` }).promise
const warmColors = () => Promise.all(['pdf.worker.min.mjs', 'wasm/qcms_bg.wasm', 'wasm/openjpeg.wasm', 'iccs/CGATS001Compat-v2-micro.icc'].map(f => fetch(ASSETS + f).then(r => r.arrayBuffer()))).catch(() => {})
let lib = null
export async function pdfjs() {
  if (!lib) {
    lib = await import('pdfjs-dist/legacy/build/pdf.min.mjs')
    lib.GlobalWorkerOptions.workerSrc = ASSETS + 'pdf.worker.min.mjs' // pdf.js's own worker + HDR pictures
  }
  return lib
}
export async function savedOffline(id) { try { return !!(await (await caches.open(CACHE)).match(key(id))) } catch { return false } }
export async function saveOffline(id, blob) { warmColors(); const c = await caches.open(CACHE); await c.put(key(id), new Response(blob || await fileBlob(id), { headers: { 'Content-Type': 'application/pdf' } })) }
export async function offlineList() { try { return (await (await caches.open(CACHE)).keys()).length } catch { return 0 } }
export async function clearOffline() { try { await caches.delete(CACHE) } catch {} }
// open a PDF: the copy on this device first, otherwise from Google Drive
export async function openPdf(id) {
  let data = null
  try { const hit = await (await caches.open(CACHE)).match(key(id)); if (hit) data = await hit.arrayBuffer() } catch {}
  if (!data) data = await (await fileBlob(id)).arrayBuffer()
  return open(data)
}
// open a PDF from bytes already in hand (worksheets)
export async function openPdfData(data) { return open(data) }
// draw one page into a canvas, sized to the box width (sharp on high-density screens)
export async function drawPage(pdf, n, canvas, width, maxH) {
  const page = await pdf.getPage(n)
  const v1 = page.getViewport({ scale: 1 })
  let scale = width / v1.width
  if (maxH && v1.height * scale > maxH) scale = maxH / v1.height
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  // a zoomed-in page can get too big for the phone/iPad to draw (it then shows blank): keep it under about 8 million pixels
  let px = scale * dpr
  if (v1.width * px * v1.height * px > 8e6) px = Math.sqrt(8e6 / (v1.width * v1.height))
  const vp = page.getViewport({ scale: px })
  canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height)
  canvas.style.width = Math.floor(v1.width * scale) + 'px'; canvas.style.height = Math.floor(v1.height * scale) + 'px'
  if (canvas._task) { try { canvas._task.cancel() } catch {} }
  const task = page.render({ canvasContext: canvas.getContext('2d'), viewport: vp })
  canvas._task = task
  try { await task.promise } catch (e) { if (e?.name !== 'RenderingCancelledException') throw e }
}
