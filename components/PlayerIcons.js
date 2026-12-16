export const ICONS = {
  star: <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8z" />,
  heart: <path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" />,
  bolt: <path d="M13 3L5 13h6l-1 8 8-10h-6z" />,
  moon: <path d="M20 14A8 8 0 1110 4a6.5 6.5 0 0010 10z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" /></>,
  leaf: <path d="M5 19c0-9 5-14 14-14 0 9-5 14-14 14zM5 19l8-8" />,
  drop: <path d="M12 3c4 5 6 7.5 6 10.5a6 6 0 01-12 0C6 10.500 8 8 12 3z" />,
  flag: <path d="M6 21V4M6 5h12l-2 4 2 4H6" />,
  key: <><circle cx="8" cy="15" r="4" /><path d="M11 12l9-9M16 7l3 3" /></>,
  bell: <path d="M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4" />,
  cube: <path d="M12 3l8 4.500v9L12 21l-8-4.500v-9zM12 12l8-4.500M12 12v9M12 12L4 7.500" />,
  pulse: <path d="M3 12h4l2-6 4 12 2-6h6" />,
}
export default function PlayerIcon({ name, size = 28 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name] || ICONS.star}</svg>
}
