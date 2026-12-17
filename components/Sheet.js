'use client'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import Icon from './Icon'
// Bottom sheet on phones, centred box on wide screens.
// Drawn straight into <body> so the side menu can never cover it.
export default function Sheet({ title, onClose, wide, children }) {
  useEffect(() => { const k = e => { if (e.key === 'Escape') onClose() }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [onClose])
  const box = (
    <div className="sheet-modal" onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className={'panel' + (wide ? ' wide' : '')} role="dialog" aria-label={typeof title === 'string' ? title : undefined}>
        <h2><span>{title}</span><button className="x" onClick={onClose} aria-label="Close">{<Icon name="x" />}</button></h2>
        {children}
      </div>
    </div>
  )
  return typeof document === 'undefined' ? box : createPortal(box, document.body)
}
