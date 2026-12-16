'use client'
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
export default function QR({ text, size = 160 }) {
  const [svg, setSvg] = useState('')
  useEffect(() => { QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }).then(setSvg).catch(() => {}) }, [text])
  return <div className="qrbox" style={{ width: size }} role="img" aria-label="QR code" dangerouslySetInnerHTML={{ __html: svg }} />
}
