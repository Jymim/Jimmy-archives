'use client'
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { Spin } from './Spin'
export default function QR({ text, size = 160 }) {
  const [svg, setSvg] = useState('')
  useEffect(() => { QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }).then(setSvg).catch(() => {}) }, [text])
  if (!svg) return <div className="qrbox" style={{ width: size, aspectRatio: '1', display: 'grid', placeItems: 'center' }}><Spin /></div>
  return <div className="qrbox" style={{ width: size }} role="img" aria-label="QR code" dangerouslySetInnerHTML={{ __html: svg }} />
}
