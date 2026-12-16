import Link from 'next/link'
import Icon from './Icon'
export default function Top({ admin }) {
  return (
    <div className="top"><div className="in">
      <Link href="/" className="brand" style={{ textDecoration: 'none' }}>Jimmy Archives<small>Surgery learning hub · Lamphun Hospital</small></Link>
      <Link href="/join" className="btn ghost">Join quiz</Link>
      <img src="/logo-surgery.webp" alt="" /><img src="/logo-lphn.webp" alt="" />
      <Link href={admin ? '/admin' : '/login'} className="mute" title="Admin"><Icon name="lock" /></Link>
    </div></div>
  )
}
