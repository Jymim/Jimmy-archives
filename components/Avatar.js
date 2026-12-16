// Player picture: the photo taken when joining, or the first letters of the nickname.
const hue = s => [...String(s || '?')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7)
export default function Avatar({ p, size = 44 }) {
  if (p?.photo) return <img className="avp" src={p.photo} alt="" width={size} height={size} style={{ width: size, height: size }} />
  const n = (p?.nick || '?').trim()
  return <span className="avp" style={{ width: size, height: size, fontSize: Math.round(size * .38), background: `hsl(${hue(n)} 50% 45%)` }}>{[...n].slice(0, 2).join('').toUpperCase()}</span>
}
