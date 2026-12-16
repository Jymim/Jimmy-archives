'use client'
export const DEFAULT_RULES = { time: 20, score: 'speed', shuffle: true, rankEvery: 3, auto: false }
export const blankQ = () => ({ q: '', img: '', o: ['', '', '', ''], ok: 0, time: 0 })
export const SH = ['M12 3 22 20H2z', 'M12 2 22 12 12 22 2 12z', null, null]
export function Shape({ i }) {
  return <svg className="shp" viewBox="0 0 24 24" aria-hidden="true">{i === 2 ? <circle cx="12" cy="12" r="10" /> : i === 3 ? <rect x="3" y="3" width="18" height="18" rx="2" /> : <path d={SH[i]} />}</svg>
}
export const qTime = (quiz, item) => item.time || quiz.rules?.time || 20
