'use client'
import Link, { useLinkStatus } from 'next/link'
import { useFormStatus } from 'react-dom'

// Small spinner shown inside a button while it waits for the server.
export function Spin() { return <span className="spin" aria-hidden="true" /> }

// Submit button for forms with a server action: spins and locks itself until the server answers.
export function Submit({ children, className = 'btn', disabled, ...rest }) {
  const { pending } = useFormStatus()
  return <button className={className} disabled={disabled || pending} aria-busy={pending} {...rest}>{pending && <Spin />}{children}</button>
}

function Inner({ children }) { const { pending } = useLinkStatus(); return <>{pending && <Spin />}{children}</> }
// A link that looks like a button and spins while the next page loads.
export function BtnLink({ href, className = 'btn', children, ...rest }) {
  return <Link href={href} className={className} {...rest}><Inner>{children}</Inner></Link>
}
