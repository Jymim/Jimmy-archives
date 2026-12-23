export default {
  reactStrictMode: true,
  // colour helpers for PDF slides: the folder name carries the version, so browsers can keep them (also for offline)
  async headers() { return [{ source: '/pdfjs-5.4.530-hdr1/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }] },
}
