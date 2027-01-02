'use client'
import { useLayoutEffect, useRef, useState } from 'react'

// Guide lines like a family tree: open main tab > MCQ, MEQ, OSCE > the page below. Measured from the tabs themselves, so it
// follows any screen width. The page puts <div className="trunk" /> where the content starts, and this after it.
export default function Tree({ tab, kind }) {
  const svg = useRef(null), [g, setG] = useState(null)
  useLayoutEffect(() => {
    const main = svg.current.parentNode
    const draw = () => {
      const o = main.getBoundingClientRect(), at = e => { const r = e.getBoundingClientRect(); return { x: r.left - o.left + r.width / 2, a: r.top - o.top, b: r.bottom - o.top, l: r.left - o.left, r: r.right - o.left } }
      const bar = main.querySelector('.etabs'), on = bar?.querySelector('.on'), tr = main.querySelector('.trunk'); if (!on || !tr) return setG(null)
      const t = at(on), pill = at(bar), w = at(tr), y = w.b, L = w.l - 6.5, R = w.r + 6.5
      // down, across and down again, with round corners
      const bend = (from, k) => { const m = (pill.b + k.a) / 2, d = k.x - t.x, c = Math.min(10, Math.abs(d) / 2), s = Math.sign(d); return Math.abs(d) < 2 ? `M${t.x} ${from}V${k.a}` : `M${t.x} ${from}V${m - c}Q${t.x} ${m} ${t.x + s * c} ${m}H${k.x - s * c}Q${k.x} ${m} ${k.x} ${m + c}V${k.a}` }
      const ks = [...main.querySelectorAll('.trunked button')], act = ks.find(k => k.classList.contains('on')), a = act && at(act), x = a ? a.x : t.x
      const n = { y, x, L, R, off: ks.filter(k => k !== act).map(k => bend(pill.b, at(k))), on: [...(a ? [bend(t.b, a)] : []), `M${x} ${a ? a.b : t.b}V${y}`, `M${x} ${y}H${L + 16}Q${L} ${y} ${L} ${y + 16}`, `M${x} ${y}H${R - 16}Q${R} ${y} ${R} ${y + 16}`] }
      setG(p => JSON.stringify(p) === JSON.stringify(n) ? p : n)
    }
    draw(); const ro = new ResizeObserver(draw); ro.observe(main); let live = true; document.fonts?.ready.then(() => live && draw())
    return () => { live = false; ro.disconnect() }
  }, [tab, kind])
  return <svg className="tree" ref={svg} aria-hidden="true">{g && <>
    <defs><linearGradient id="treefade" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={g.y + 16} y2={g.y + 150}><stop className="s" /><stop className="s" offset="1" stopOpacity="0" /></linearGradient></defs>
    {g.off.map(d => <path key={d} d={d} />)}
    <g key={tab + kind}>{g.on.map((d, i) => <path key={i} className="on" pathLength="1" d={d} />)}</g>
    {/* a hair off vertical: a gradient is not painted on a perfectly straight upright line */}
    <path stroke="url(#treefade)" className="sd" d={`M${g.L} ${g.y + 16}L${g.L + .01} ${g.y + 150}M${g.R} ${g.y + 16}L${g.R + .01} ${g.y + 150}`} /><circle cx={g.x} cy={g.y} r="5" /></>}</svg>
}
