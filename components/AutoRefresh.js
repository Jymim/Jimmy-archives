'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
// Re-reads the server page every few seconds (used by the waiting page of Live quiz).
export default function AutoRefresh({ every = 5000 }) {
  const r = useRouter()
  useEffect(() => { const i = setInterval(() => { if (!document.hidden) r.refresh() }, every); return () => clearInterval(i) }, [every, r])
  return null
}
