'use client'
import { useEffect, useRef, useState } from 'react'
export const DEFAULT_TH = '#1d9a5b'
const norm = (h) => (h || DEFAULT_TH).toLowerCase()
// ---- colour maths ----
function hsvToHex(h, s, v) {
  const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return '#' + [f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}
function hexToHsv(hex) {
  const n = parseInt(norm(hex).slice(1), 16), r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx];
}
const clamp = (x) => Math.max(0, Math.min(1, x));

// Drag picker. Colour changes on screen while dragging; it is saved only when the finger lifts (keeps Firestore writes low).
export function ColorPicker({ value, onLive, onCommit }) {
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const [hex, setHex] = useState(norm(value));
  const live = useRef(norm(value));
  useEffect(() => { if (norm(value) !== live.current) { setHsv(hexToHsv(value)); setHex(norm(value)); live.current = norm(value); } }, [value]);
  const set = (h, s, v) => { setHsv([h, s, v]); const x = hsvToHex(h, s, v); live.current = x; setHex(x); onLive(x); };
  const drag = (fn) => ({
    onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); fn(e); },
    onPointerMove: (e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) fn(e); },
    onPointerUp: () => onCommit(live.current),
  });
  const [H, S, V] = hsv;
  const sv = (e) => { const r = e.currentTarget.getBoundingClientRect(); set(H, clamp((e.clientX - r.left) / r.width), 1 - clamp((e.clientY - r.top) / r.height)); };
  const hu = (e) => { const r = e.currentTarget.getBoundingClientRect(); set(clamp((e.clientX - r.left) / r.width) * 359.9, S, V); };
  return (
    <div className="cpk">
      <div className="cpsv" style={{ background: `linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,hsl(${H},100%,50%))` }} {...drag(sv)}>
        <i style={{ left: `${S * 100}%`, top: `${(1 - V) * 100}%`, background: hex }} />
      </div>
      <div className="cphue" {...drag(hu)}><i style={{ left: `${H / 360 * 100}%`, background: `hsl(${H},100%,50%)` }} /></div>
      <div className="cphex">
        <label htmlFor="thhex">HEX</label>
        <input id="thhex" maxLength={7} autoComplete="off" spellCheck={false} value={hex.toUpperCase()}
          onChange={(e) => { let v = e.target.value.trim(); if (v[0] !== '#') v = '#' + v; setHex(v.toLowerCase()); if (/^#[0-9a-f]{6}$/i.test(v)) { const x = v.toLowerCase(); setHsv(hexToHsv(x)); live.current = x; onLive(x); } }}
          onBlur={() => { setHex(live.current); onCommit(live.current); }} />
        <span className="cpprev" style={{ background: live.current }} />
      </div>
    </div>
  );
}
