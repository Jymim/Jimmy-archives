// The three Jimmy Archives cats (grey, calico, orange) as small line drawings.
const OL = { stroke: '#5b4033', strokeWidth: 2.5, strokeLinejoin: 'round', strokeLinecap: 'round' }
export default function Cat({ kind = 'grey', size = 64 }) {
  const col = { grey: '#c3c6cf', calico: '#fff7ec', orange: '#f6a65b' }[kind]
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <path d="M13 26 11 6l15 9zM51 26 53 6 38 15z" fill={col} {...OL} />
      <ellipse cx="32" cy="34" rx="21" ry="19" fill={col} {...OL} />
      {kind === 'calico' && <><path d="M18 22c4-8 12-8 14-2-4 2-10 4-14 2z" fill="#f6a65b" /><path d="M47 16c5 1 7 6 5 10-4-1-7-5-5-10z" fill="#555" /></>}
      {kind === 'grey' && <path d="M29 14v6M35 14v6" stroke="#9aa0ad" strokeWidth="2.2" strokeLinecap="round" />}
      {kind === 'orange' && <path d="M27 14v6M32 12v8M37 14v6" stroke="#e0833a" strokeWidth="2.2" strokeLinecap="round" />}
      <circle cx="24" cy="34" r="2.6" fill="#5b4033" /><circle cx="40" cy="34" r="2.6" fill="#5b4033" />
      <path d="M29.500 40q2.500 2.600 5 0" fill="none" stroke="#5b4033" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="17" cy="40" rx="3.200" ry="2" fill="#ff9aa2" /><ellipse cx="47" cy="40" rx="3.200" ry="2" fill="#ff9aa2" />
      <path d="M8 36l-5-1M8 40l-5 2M56 36l5-1M56 40l5 2" stroke="#5b4033" strokeWidth="1.600" strokeLinecap="round" />
    </svg>
  )
}
