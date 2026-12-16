'use client'
import { Suspense } from 'react'
import { useMe } from '@/lib/me'
import LiveAdmin from '@/components/live/LiveAdmin'
import Player from '@/components/live/Player'
function Live() { const me = useMe(); if (!me.ready && me.hint) return <div className="pageload"><span className="spin" /></div>; return me.admin ? <LiveAdmin /> : <Player /> }
export default function Page() { return <Suspense fallback={<div className="pageload"><span className="spin" /></div>}><Live /></Suspense> }
