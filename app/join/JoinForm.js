'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { joinSession } from '../quiz-actions'
import PlayerIcon, { ICONS } from '@/components/PlayerIcons'
import { useT } from '@/components/Lang'
import { Spin } from '@/components/Spin'

export default function JoinForm({ pin: p0, fixedPin = false }) {
  const [pin, setPin] = useState(p0), [nick, setNick] = useState(''), [icon, setIcon] = useState('star'), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const router = useRouter(), t = useT()
  async function go(e) {
    e.preventDefault(); setBusy(true); setErr('')
    const r = await joinSession(pin, nick, icon)
    if (r.error) { setErr(r.error); setBusy(false); return }
    try { localStorage.setItem('ja-player-' + r.sessionId, r.playerId) } catch {}
    router.push('/play/' + r.sessionId)
  }
  return (
    <form onSubmit={go} className="box">
      {err && <div className="err">{err}</div>}
      {fixedPin ? <input type="hidden" value={pin} readOnly /> : <input value={pin} onChange={e => setPin(e.target.value)} inputMode="numeric" placeholder={t('Game PIN', 'PIN ของเกม')} required />}
      <input value={nick} onChange={e => setNick(e.target.value)} placeholder={t('Nickname', 'ชื่อเล่น')} maxLength={20} required />
      <div className="mute" style={{ fontSize: 13 }}>{t('Pick your icon', 'เลือกไอคอนของคุณ')}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: 8 }}>
        {Object.keys(ICONS).map(k => (
          <button type="button" key={k} onClick={() => setIcon(k)} aria-label={k}
            style={{ padding: 8, borderRadius: 10, border: '2px solid ' + (icon === k ? 'var(--th)' : 'var(--line)'), background: icon === k ? 'color-mix(in srgb,var(--th) 12%,var(--card))' : 'var(--card)', color: 'var(--th)', cursor: 'pointer' }}>
            <PlayerIcon name={k} />
          </button>
        ))}
      </div>
      <button className="btn" disabled={busy}>{busy && <Spin />}{busy ? t('Joining', 'กำลังเข้าร่วม') : t('Join', 'เข้าร่วม')}</button>
    </form>
  )
}
