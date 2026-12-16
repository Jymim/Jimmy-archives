'use client'
// Short message at the bottom of the screen.
export function toast(msg, ms = 2600) {
  if (typeof document === 'undefined') return
  document.querySelectorAll('.toast').forEach(x => x.remove())
  const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = msg
  document.body.appendChild(d); setTimeout(() => d.remove(), ms)
}
