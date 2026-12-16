// Seasonal and festival themes (style A: cute, pastel, brown outline, little faces).
// Each theme: acc (accent colour), ill (drawing beside the month), tile/ts (faint background pattern), costume (drawn over the 192×192 cat logo).
// Festival windows: New Year 28 Dec–3 Jan · Chinese New Year −2…+3 days · Valentine 12–14 Feb · Songkran 10–16 Apr · Mother's Day 10–12 Aug ·
// Halloween 29–31 Oct · Loy Krathong / Yi Peng −2…+2 days · Father's Day 4–5 Dec · Christmas 20–25 Dec. Otherwise: hot 15 Feb–14 May, rainy 15 May–14 Oct, cool.
// Lunar dates are listed to 2030/2031; after that those two festivals fall back to the season.
// ---------- themes ----------
// ill: line drawing next to the month (48×48) · tile: faint pattern tile · costume: drawn over the 192×192 logo
const F = (c, a = .18) => `color-mix(in srgb,${c} ${a * 100}%,transparent)`;
export const SEASON = {
  hot: { name: 'หน้าร้อน', acc: '#e8772e',
    ill: `<circle cx="24" cy="24" r="8" fill="${F('#e8772e')}"/><path d="M24 6v5M24 37v5M6 24h5M37 24h5M11.3 11.3l3.5 3.5M33.2 33.2l3.5 3.5M11.3 36.7l3.5-3.5M33.2 14.8l3.5-3.5"/>`,
    tile: (c) => `<circle cx="14" cy="14" r="3" fill="${c}"/><path d="M14 5v3M14 20v3M5 14h3M20 14h3" stroke="${c}" stroke-width="1.5" stroke-linecap="round"/>`, ts: 46,
    costume: `<g transform="rotate(-4 136 56)"><rect x="118" y="48" width="16" height="11" rx="4" fill="#1f2937"/><rect x="138" y="48" width="16" height="11" rx="4" fill="#1f2937"/><path d="M134 52h4M114 51l4 1M154 52l4-1" stroke="#1f2937" stroke-width="3" stroke-linecap="round"/></g>` },
  rain: { name: 'หน้าฝน', acc: '#2f7fb5',
    ill: `<path d="M14 30h20a7 7 0 0 0 0-14 10 10 0 0 0-19-1 7.5 7.5 0 0 0-1 15z" fill="${F('#2f7fb5')}"/><path d="M17 35l-2 5M25 35l-2 5M33 35l-2 5"/>`,
    tile: (c) => `<path d="M10 6l-3 7M26 18l-3 7" stroke="${c}" stroke-width="1.6" stroke-linecap="round"/>`, ts: 34,
    costume: `<path d="M30 30a30 22 0 0 1 60 0z" fill="#2f7fb5" stroke="#1d5a85" stroke-width="3" stroke-linejoin="round"/><path d="M40 30a10 9 0 0 1 20 0M60 30a10 9 0 0 1 20 0" fill="none" stroke="#1d5a85" stroke-width="2.5"/><path d="M60 8v-3" stroke="#1d5a85" stroke-width="4" stroke-linecap="round"/>` },
  cool: { name: 'หน้าหนาว', acc: '#3f8f7a',
    ill: `<path d="M8 20h20a5 5 0 1 0-5-5M8 28h28a5 5 0 1 1-5 5M8 36h12"/><path d="M34 12c4 0 7 3 7 7-4 0-7-3-7-7z" fill="${F('#3f8f7a')}"/>`,
    tile: (c) => `<path d="M4 10h14a3 3 0 1 0-3-3" stroke="${c}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`, ts: 40,
    costume: `<path d="M112 40c2-22 46-22 48 0z" fill="#3f8f7a"/><rect x="108" y="36" width="56" height="10" rx="5" fill="#2f6e5d"/><path d="M118 32v-8M128 30v-12M138 30v-12M148 32v-8" stroke="#2f6e5d" stroke-width="2" opacity=".6"/><circle cx="136" cy="14" r="6" fill="#e9f3ef" stroke="#2f6e5d" stroke-width="2"/>` },
  newyear: { name: 'ปีใหม่', acc: '#c99a1d',
    ill: `${[0,45,90,135,180,225,270,315].map((a) => `<path d="M24 22l0 -5" transform="rotate(${a} 24 22) translate(0 -3)"/><circle cx="24" cy="5.5" r="1.6" fill="currentColor" stroke="none" transform="rotate(${a} 24 22)"/>`).join('')}<circle cx="24" cy="22" r="3" fill="${F('#c99a1d', .5)}"/><path d="M24 30v12" stroke-dasharray="2 3"/>`,
    tile: (c) => `<path d="M12 6v6M9 9h6" stroke="${c}" stroke-width="1.5" stroke-linecap="round"/><circle cx="30" cy="26" r="1.6" fill="${c}"/>`, ts: 40,
    costume: `<path d="M38 44 58 6 78 44z" fill="#c99a1d" stroke="#8f6c12" stroke-width="3" stroke-linejoin="round"/><path d="M48 25l20 7M43 35l30 6" stroke="#fff" stroke-width="3" opacity=".8"/><circle cx="58" cy="6" r="6" fill="#e0453a"/>` },
  cny: { name: 'ตรุษจีน', acc: '#d23a2a',
    ill: `<path d="M24 4v4"/><rect x="17" y="8" width="14" height="4" rx="1.5"/><path d="M17 12c-7 3-7 16 0 19h14c7-3 7-16 0-19z" fill="${F('#d23a2a')}"/><path d="M24 12v19M19.5 13c-2 5-2 12 0 17M28.5 13c2 5 2 12 0 17"/><rect x="17" y="31" width="14" height="4" rx="1.5"/><path d="M24 35v8"/>`,
    tile: (c) => `<circle cx="12" cy="12" r="5" stroke="${c}" stroke-width="1.5" fill="none"/><rect x="10" y="10" width="4" height="4" stroke="${c}" stroke-width="1.2" fill="none"/>`, ts: 38,
    costume: `<path d="M168 0v16" stroke="#8f2016" stroke-width="2.5"/><ellipse cx="168" cy="30" rx="15" ry="13" fill="#d23a2a" stroke="#8f2016" stroke-width="2.5"/><path d="M158 17h20M158 43h20" stroke="#c99a1d" stroke-width="4" stroke-linecap="round"/><path d="M168 43v12" stroke="#c99a1d" stroke-width="2.5"/>` },
  valentine: { name: 'วาเลนไทน์', acc: '#e0457b',
    ill: `<path d="M24 39S9 30 9 19a7.5 7.5 0 0 1 15-2 7.5 7.5 0 0 1 15 2c0 11-15 20-15 20z" fill="${F('#e0457b')}"/>`,
    tile: (c) => `<path d="M12 18s-5-3-5-7a2.5 2.5 0 0 1 5-1 2.5 2.5 0 0 1 5 1c0 4-5 7-5 7z" fill="${c}"/>`, ts: 40,
    costume: `<path d="M96 40s-15-8-15-18a7.5 7.5 0 0 1 15-3 7.5 7.5 0 0 1 15 3c0 10-15 18-15 18z" fill="#e0457b" stroke="#a82d58" stroke-width="2.5"/>` },
  songkran: { name: 'สงกรานต์', acc: '#1aa3c9',
    ill: `<path d="M10 24h28l-3 12a4 4 0 0 1-4 3H17a4 4 0 0 1-4-3z" fill="${F('#1aa3c9')}"/><path d="M14 18c2-3 4-3 6 0M24 12c2-3 4-3 6 0M30 18c2-3 4-3 6 0"/>`,
    tile: (c) => `<path d="M12 6c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 1-4 4-8z" fill="${c}"/>`, ts: 36,
    costume: `<g><circle cx="150" cy="30" r="6" fill="#f4a6c0"/><circle cx="160" cy="34" r="6" fill="#f7d34a"/><circle cx="154" cy="42" r="6" fill="#f4a6c0"/><circle cx="154" cy="35" r="3" fill="#fff"/></g>` },
  mother: { name: 'วันแม่', acc: '#4a90d9',
    ill: `${[0,72,144,216,288].map((a) => `<ellipse cx="24" cy="14.5" rx="5" ry="8.5" fill="${F('#4a90d9', .15)}" transform="rotate(${a} 24 24)"/>`).join('')}<circle cx="24" cy="24" r="3.5" fill="${F('#f2c600', .6)}"/>`,
    tile: (c) => `<circle cx="12" cy="12" r="2" fill="${c}"/><circle cx="12" cy="6" r="2" fill="${c}" opacity=".6"/><circle cx="18" cy="12" r="2" fill="${c}" opacity=".6"/><circle cx="12" cy="18" r="2" fill="${c}" opacity=".6"/><circle cx="6" cy="12" r="2" fill="${c}" opacity=".6"/>`, ts: 40,
    costume: `<g transform="translate(46 30)"><circle r="5" cy="-7" fill="#fff" stroke="#4a90d9" stroke-width="2"/><circle r="5" cx="7" fill="#fff" stroke="#4a90d9" stroke-width="2"/><circle r="5" cy="7" fill="#fff" stroke="#4a90d9" stroke-width="2"/><circle r="5" cx="-7" fill="#fff" stroke="#4a90d9" stroke-width="2"/><circle r="3.5" fill="#f7d34a"/></g>` },
  halloween: { name: 'ฮาโลวีน', acc: '#e0731f',
    ill: `<path d="M24 14c-9 0-15 6-15 13s6 12 15 12 15-5 15-12-6-13-15-13z" fill="${F('#e0731f')}"/><path d="M24 14c-3 4-3 21 0 25M24 14c3 4 3 21 0 25M24 14v-5l4-2"/>`,
    tile: (c) => `<path d="M6 14c2-3 4-3 6-1 2-2 4-2 6 1-2 0-4 1-6 3-2-2-4-3-6-3z" fill="${c}"/>`, ts: 40,
    costume: `<path d="M30 44h56" stroke="#4b2a6b" stroke-width="7" stroke-linecap="round"/><path d="M42 42 60 4l2 10 14 28z" fill="#5b3483" stroke="#4b2a6b" stroke-width="3" stroke-linejoin="round"/><path d="M45 36h31" stroke="#e0731f" stroke-width="4"/>` },
  loy: { name: 'ลอยกระทง · ยี่เป็ง', acc: '#d4921c',
    ill: `<path d="M8 32c4 6 28 6 32 0z" fill="${F('#d4921c')}"/><path d="M12 32c0-6 4-10 6-10 0 4 2 6 6 6 4 0 6-2 6-6 2 0 6 4 6 10"/><path d="M24 28v-8M24 14c-2 2-2 4 0 6 2-2 2-4 0-6z"/>`,
    tile: (c) => `<path d="M10 6h8l-1 9h-6z" fill="${c}"/><path d="M12 17l2 3 2-3" stroke="${c}" stroke-width="1.2" fill="none"/>`, ts: 44,
    costume: `<g><path d="M86 4h22l-3 24H89z" fill="#f2c055" stroke="#b97f12" stroke-width="2.5" stroke-linejoin="round"/><path d="M92 28l5 6 5-6" fill="none" stroke="#e0731f" stroke-width="2.5"/><circle cx="97" cy="16" r="4" fill="#fff7d6" opacity=".9"/></g>` },
  father: { name: 'วันพ่อ', acc: '#d9a700',
    ill: `<path d="M24 40V22"/><path d="M24 22c-6-2-9-8-7-13 4 1 7 4 7 8 0-4 3-7 7-8 2 5-1 11-7 13z" fill="${F('#d9a700', .3)}"/><path d="M24 32c-4-1-7-3-8-6M24 34c4-1 7-3 8-6"/>`,
    tile: (c) => `<circle cx="12" cy="12" r="2.2" fill="${c}"/>`, ts: 30,
    costume: `<path d="M150 40c-6-2-9-8-7-13 4 1 7 4 7 8 0-4 3-7 7-8 2 5-1 11-7 13z" fill="#f2c600" stroke="#b08900" stroke-width="2.5" stroke-linejoin="round"/>` },
  christmas: { name: 'คริสต์มาส', acc: '#2e8b57',
    ill: `<path d="M24 6l-9 12h5l-8 11h6l-8 10h28l-8-10h6l-8-11h5z" fill="${F('#2e8b57')}"/><path d="M24 39v4"/>`,
    tile: (c) => `<circle cx="8" cy="8" r="1.8" fill="${c}"/><circle cx="24" cy="20" r="1.2" fill="${c}"/>`, ts: 32,
    costume: `<path d="M112 42c4-18 18-30 34-32 4 8 8 20 12 32z" fill="#d23a2a" stroke="#9b2318" stroke-width="3" stroke-linejoin="round"/><rect x="108" y="38" width="54" height="11" rx="5.5" fill="#fff" stroke="#c9ced6" stroke-width="2"/><circle cx="146" cy="10" r="7" fill="#fff" stroke="#c9ced6" stroke-width="2"/>` },
};

// ---------- style A: cute, pastel, brown outline, little faces ----------
const OL = 'stroke="#5b4033" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"';
const face = (x, y, s = 1, bl = '#ff9aa2') => `<circle cx="${x - 5 * s}" cy="${y}" r="${2 * s}" fill="#5b4033"/><circle cx="${x + 5 * s}" cy="${y}" r="${2 * s}" fill="#5b4033"/><path d="M${x - 2.2 * s} ${y + 4 * s}q${2.2 * s} ${2.4 * s} ${4.4 * s} 0" fill="none" stroke="#5b4033" stroke-width="${2 * s}" stroke-linecap="round"/><ellipse cx="${x - 9.5 * s}" cy="${y + 4.5 * s}" rx="${2.8 * s}" ry="${1.8 * s}" fill="${bl}"/><ellipse cx="${x + 9.5 * s}" cy="${y + 4.5 * s}" rx="${2.8 * s}" ry="${1.8 * s}" fill="${bl}"/>`;
const drop = (x, y, c, k = 1) => `<path d="M${x} ${y}c${2 * k} ${3 * k} ${3 * k} ${5 * k} ${3 * k} ${6 * k}a${3 * k} ${3 * k} 0 0 1-${6 * k} 0c0-${1 * k} ${1 * k}-${3 * k} ${3 * k}-${6 * k}z" fill="${c}" ${OL}/>`;
const heart = (x, y, c, k = 1) => `<path d="M${x} ${y + 9 * k}s-${9 * k}-${5 * k}-${9 * k}-${11 * k}a${4.5 * k} ${4.5 * k} 0 0 1 ${9 * k}-${1.5 * k} ${4.5 * k} ${4.5 * k} 0 0 1 ${9 * k} ${1.5 * k}c0 ${6 * k}-${9 * k} ${11 * k}-${9 * k} ${11 * k}z" fill="${c}" ${OL}/>`;
const flower = (x, y, r, pc, cc, n = 5) => [...Array(n)].map((_, i) => `<ellipse cx="${x}" cy="${y - r * 0.95}" rx="${r * 0.55}" ry="${r * 0.8}" fill="${pc}" ${OL} transform="rotate(${(360 / n) * i} ${x} ${y})"/>`).join('') + `<circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="${cc}" ${OL}/>`;
const star = (x, y, r, c) => { const p = [...Array(10)].map((_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.5 : r; return `${(x + rr * Math.cos(a)).toFixed(1)},${(y + rr * Math.sin(a)).toFixed(1)}`; }).join(' '); return `<polygon points="${p}" fill="${c}" ${OL}/>`; };
const sun = (x, y, r) => `<g stroke="#f6a623" stroke-width="${r * 0.25}" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M${x} ${y - r * 1.45}v${-r * 0.35}" transform="rotate(${a} ${x} ${y})"/>`).join('')}</g><circle cx="${x}" cy="${y}" r="${r}" fill="#ffd65c" ${OL}/>`;
const cloud = (x, y, k, c) => `<path d="M${x - 16 * k} ${y + 8 * k}h${32 * k}a${10 * k} ${10 * k} 0 0 0 0-${20 * k} ${14 * k} ${14 * k} 0 0 0-${26 * k}-${3 * k} ${11 * k} ${11 * k} 0 0 0-${6 * k} ${23 * k}z" fill="${c}" ${OL}/>`;
const lantern = (x, y, k, c = '#ef5b4c') => `<rect x="${x - 7 * k}" y="${y - 14 * k}" width="${14 * k}" height="${4 * k}" rx="${2 * k}" fill="#f2c14e" ${OL}/><ellipse cx="${x}" cy="${y}" rx="${12 * k}" ry="${11 * k}" fill="${c}" ${OL}/><rect x="${x - 7 * k}" y="${y + 10 * k}" width="${14 * k}" height="${4 * k}" rx="${2 * k}" fill="#f2c14e" ${OL}/>`;
const pumpkin = (x, y, k) => `<path d="M${x} ${y - 10 * k}c-${2 * k}-${4 * k}-${1 * k}-${6 * k} ${2 * k}-${7 * k}" fill="none" stroke="#5b9a3a" stroke-width="${3 * k}" stroke-linecap="round"/><ellipse cx="${x}" cy="${y + 2 * k}" rx="${15 * k}" ry="${12 * k}" fill="#ffa24c" ${OL}/><path d="M${x - 5 * k} ${y - 9 * k}c-${3 * k} ${6 * k}-${3 * k} ${16 * k} 0 ${22 * k}M${x + 5 * k} ${y - 9 * k}c${3 * k} ${6 * k} ${3 * k} ${16 * k} 0 ${22 * k}" fill="none" stroke="#e07a1f" stroke-width="${1.6 * k}"/>`;
const tree = (x, y, k) => `<path d="M${x} ${y - 24 * k}l-${18 * k} ${26 * k}h${8 * k}l-${12 * k} ${16 * k}h${44 * k}l-${12 * k}-${16 * k}h${8 * k}z" fill="#6cc28a" ${OL}/>`;
const khom = (x, y, k) => `<path d="M${x - 7 * k} ${y - 9 * k}h${14 * k}l-${2 * k} ${16 * k}h-${10 * k}z" fill="#ffd98a" ${OL}/><circle cx="${x}" cy="${y}" r="${2.5 * k}" fill="#ffffff" opacity=".9"/>`;

const ART = {
  hot: { ill: sun(32, 33, 15) + face(32, 32, 0.9), tile: () => sun(18, 18, 6) + `<circle cx="56" cy="52" r="3" fill="#ffd65c" ${OL}/>`, ts: 76 },
  rain: { ill: cloud(32, 30, 1, '#eaf4fc') + face(33, 26, 0.85) + drop(21, 44, '#6cb8f0', 0.9) + drop(33, 46, '#6cb8f0', 0.9) + drop(45, 44, '#6cb8f0', 0.9),
    tile: () => drop(16, 10, '#9fd0f5', 1) + drop(50, 40, '#9fd0f5', 0.8) + cloud(52, 12, 0.45, '#eaf4fc'), ts: 70 },
  cool: { ill: `<path d="M24 14c-3-3 0-6-2-9M32 14c-3-3 0-6-2-9" fill="none" stroke="#c9b3a2" stroke-width="2.5" stroke-linecap="round"/><path d="M44 30h4a6 6 0 0 1 0 12h-4" fill="none" ${OL}/><path d="M14 20h32v22a10 10 0 0 1-10 10H24a10 10 0 0 1-10-10z" fill="#f7d9c4" ${OL}/><path d="M16 26h28" stroke="#b9805a" stroke-width="3"/>` + face(30, 36, 0.85),
    tile: () => `<path d="M14 22c0-8 6-12 12-12 0 8-6 12-12 12z" fill="#bfe3cf" ${OL}/><path d="M14 22l8-8" stroke="#5b4033" stroke-width="1.6"/>` + star(52, 46, 4, '#e8f3fb'), ts: 72 },
  newyear: { ill: star(32, 32, 20, '#ffd65c') + face(32, 34, 0.75) + `<rect x="6" y="10" width="5" height="3" rx="1" fill="#ff8fab" transform="rotate(25 8 11)"/><rect x="52" y="12" width="5" height="3" rx="1" fill="#6cb8f0" transform="rotate(-20 54 13)"/><rect x="8" y="50" width="5" height="3" rx="1" fill="#6cc28a"/><rect x="51" y="52" width="5" height="3" rx="1" fill="#c99af0" transform="rotate(30 53 53)"/>`,
    tile: () => star(18, 18, 6, '#ffe28a') + `<rect x="48" y="44" width="7" height="4" rx="1.5" fill="#ff8fab" transform="rotate(25 51 46)"/><rect x="40" y="14" width="6" height="3.5" rx="1.5" fill="#9fd0f5" transform="rotate(-20 43 16)"/>`, ts: 70 },
  cny: { ill: `<path d="M32 3v7" ${OL}/>` + lantern(32, 31, 1.45) + `<path d="M32 52v9" stroke="#f2c14e" stroke-width="3" stroke-linecap="round"/>` + face(32, 30, 0.85, '#ffc2b8'),
    tile: () => flower(18, 18, 6, '#ffd1d6', '#f2c14e') + `<circle cx="52" cy="50" r="6" fill="#ffd65c" ${OL}/><rect x="49.5" y="47.5" width="5" height="5" fill="none" ${OL}/>`, ts: 72 },
  valentine: { ill: heart(32, 15, '#ff8fab', 2.3) + face(32, 30, 0.85, '#ff5d8a') + star(54, 12, 4, '#fff3b0'),
    tile: () => heart(18, 10, '#ffc2d4', 0.8) + heart(50, 40, '#ffc2d4', 0.55), ts: 64 },
  songkran: { ill: `<path d="M8 30h48l-5 16a8 8 0 0 1-8 6H21a8 8 0 0 1-8-6z" fill="#d6e9f5" ${OL}/><path d="M6 30h52" ${OL}/>` + face(32, 38, 0.85) + drop(20, 6, '#6cb8f0', 1) + drop(32, 2, '#6cb8f0', 1) + drop(44, 6, '#6cb8f0', 1) + flower(52, 22, 4, '#ffb3c7', '#ffd65c'),
    tile: () => drop(16, 8, '#9fd0f5', 1) + flower(50, 46, 5, '#ffc6d6', '#ffe28a'), ts: 70 },
  mother: { ill: flower(32, 32, 13, '#ffffff', '#ffd65c') + face(32, 31, 0.6),
    tile: () => flower(18, 18, 5.5, '#ffffff', '#ffe28a') + flower(52, 50, 4, '#ffffff', '#cfe3f7'), ts: 70 },
  halloween: { ill: pumpkin(32, 34, 1.45) + face(32, 37, 0.85, '#ff7d4d') + `<path d="M50 10c3 0 5 2 5 5-2-1-4-1-5 1-1-2-3-2-5-1 0-3 2-5 5-5z" fill="#c99af0" ${OL}/>`,
    tile: () => pumpkin(18, 20, 0.55) + star(52, 50, 4.5, '#e6d4ff'), ts: 72 },
  loy: { ill: `<path d="M32 14c-2-3-1-6 0-7 1 1 2 4 0 7z" fill="#ffb347" ${OL}/><rect x="29.5" y="14" width="5" height="12" rx="2" fill="#fff3b0" ${OL}/><path d="M14 36c0-9 6-13 9-12 0 5 3 8 9 8s9-3 9-8c3-1 9 3 9 12z" fill="#ffb3c7" ${OL}/><path d="M6 38c4 10 48 10 52 0z" fill="#8fd19e" ${OL}/>` + face(32, 43, 0.75),
    tile: () => khom(18, 20, 1) + khom(50, 50, 0.7) + star(52, 16, 3, '#fff3b0'), ts: 72 },
  father: { ill: `<path d="M32 46v14" stroke="#5b9a3a" stroke-width="3" stroke-linecap="round"/><path d="M32 54c-8-2-12-7-12-11 6 0 11 4 12 11zM32 52c8-2 12-7 12-11-6 0-11 4-12 11z" fill="#8fd19e" ${OL}/>` + flower(32, 25, 11, '#ffd23f', '#ffa24c', 6) + face(32, 24, 0.55, '#ff8a6b'),
    tile: () => flower(18, 18, 5, '#ffe066', '#ffb347', 6) + `<circle cx="52" cy="50" r="3" fill="#ffe066" ${OL}/>`, ts: 68 },
  christmas: { ill: tree(32, 31, 1) + `<rect x="28" y="48" width="8" height="9" rx="2" fill="#b07a4f" ${OL}/>` + star(32, 6, 6, '#ffd65c') + face(32, 37, 0.75) + `<circle cx="20" cy="45" r="2.4" fill="#ef5b4c"/><circle cx="44" cy="44" r="2.4" fill="#ffd65c"/><circle cx="33" cy="24" r="2" fill="#ef5b4c"/>`,
    tile: () => star(18, 18, 5, '#fff3b0') + `<circle cx="50" cy="46" r="3.5" fill="#ffffff" ${OL}/><circle cx="34" cy="58" r="2" fill="#ffffff" ${OL}/>`, ts: 70 },
};
for (const k of Object.keys(ART)) Object.assign(SEASON[k], ART[k]);
// ---------- round 2: snowflake, fireworks, rose, splashing bowl, layered jasmine ----------
const arm2 = (d, col, w = 4) => `<path d="${d}" fill="none" stroke="#5b4033" stroke-width="${w + 3}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const flake = (x, y, r, col = '#cfe8fb', w = 4) => [0, 60, 120, 180, 240, 300].map((a) => `<g transform="rotate(${a} ${x} ${y})">${arm2(`M${x} ${y}V${y - r}M${x} ${y - r * 0.62}l-${r * 0.26} -${r * 0.26}M${x} ${y - r * 0.62}l${r * 0.26} -${r * 0.26}`, col, w)}</g>`).join('');
const burst = (x, y, r, cols, w = 3.2) => [...Array(10)].map((_, i) => { const a = i * 36; const c = cols[i % cols.length]; return `<g transform="rotate(${a} ${x} ${y})">${arm2(`M${x} ${y - r * 0.45}V${y - r * 0.85}`, c, w)}<circle cx="${x}" cy="${y - r}" r="${w * 0.6}" fill="${c}" stroke="#5b4033" stroke-width="1.5"/></g>`; }).join('');
const rose = (x, y, k) => `<ellipse cx="${x}" cy="${y}" rx="${14 * k}" ry="${12 * k}" fill="#ff6f8e" ${OL}/><path d="M${x - 8 * k} ${y - 5 * k}c${4 * k}-${6 * k} ${14 * k}-${5 * k} ${15 * k} ${1 * k}M${x - 10 * k} ${y + 1 * k}c${2 * k}-${5 * k} ${7 * k}-${7 * k} ${11 * k}-${5 * k}" fill="none" stroke="#c23b63" stroke-width="${1.8 * k}" stroke-linecap="round"/>`;
const jasmine = (x, y, r, s) => {
  const ring = (rr, n, off, fill) => [...Array(n)].map((_, i) => `<ellipse cx="${x}" cy="${y - rr * 0.9}" rx="${rr * 0.48}" ry="${rr * 0.75}" fill="${fill}" ${OL} transform="rotate(${(360 / n) * i + off} ${x} ${y})"/>`).join('');
  return ring(r, 6, 0, '#ffffff') + ring(r * 0.72, 6, 30, '#f7fbff') + ring(r * 0.48, 5, 12, '#ffffff') + `<circle cx="${x}" cy="${y}" r="${r * 0.32}" fill="#fffaf0" ${OL}/>`;
};
Object.assign(SEASON.cool, {
  ill: flake(32, 32, 26) + `<circle cx="32" cy="32" r="11" fill="#eaf6ff" ${OL}/>` + face(32, 31, 0.55),
  tile: () => flake(20, 20, 9, '#d8ecfb', 2.6) + `<circle cx="56" cy="52" r="2.5" fill="#ffffff" ${OL}/>`, ts: 76 });
Object.assign(SEASON.newyear, {
  ill: burst(32, 30, 27, ['#ff8fab', '#ffd65c', '#6cb8f0', '#8fd19e', '#c99af0']) + `<circle cx="32" cy="30" r="9.5" fill="#ffd65c" ${OL}/>` + face(32, 29, 0.5) + `<path d="M32 40v4M32 48v3M32 55v2" stroke="#c9a46a" stroke-width="2.4" stroke-linecap="round"/>`,
  tile: () => burst(20, 20, 9, ['#ffc2d4', '#ffe28a', '#bfe0f7'], 2) + `<rect x="50" y="48" width="6" height="3.5" rx="1.5" fill="#c9f0d6" stroke="#5b4033" stroke-width="1.2" transform="rotate(25 53 50)"/>`, ts: 74 });
Object.assign(SEASON.valentine, {
  ill: `<path d="M32 40v20" stroke="#5b9a3a" stroke-width="3.2" stroke-linecap="round"/><path d="M32 50c-8 0-13-4-14-9 7-1 12 3 14 9zM32 54c8 0 12-4 13-9-7-1-11 3-13 9z" fill="#8fd19e" ${OL}/>` + rose(32, 24, 1.3) + face(32, 26, 0.6, '#ff3d6e') + star(53, 10, 4, '#fff3b0'),
  tile: () => heart(18, 10, '#ffc2d4', 0.7) + rose(50, 48, 0.45), ts: 70 });
Object.assign(SEASON.songkran, {
  ill: `<g transform="rotate(-28 26 40)"><path d="M6 32h40l-4 13a7 7 0 0 1-7 5H17a7 7 0 0 1-7-5z" fill="#d6e9f5" ${OL}/><path d="M4 32h44" ${OL}/>` + face(26, 39, 0.75) + `</g>` +
    `<path d="M40 22c6-4 14-3 20 2-4 1-6 4-6 8-3-4-8-6-14-4z" fill="#9fd0f5" ${OL}/>` + drop(52, 36, '#6cb8f0', 0.9) + drop(59, 44, '#6cb8f0', 0.75) + drop(46, 44, '#6cb8f0', 0.7) + flower(10, 12, 4, '#ffb3c7', '#ffd65c'),
  tile: () => drop(16, 8, '#bfe0f7', 0.9) + flower(50, 46, 4.5, '#ffd1de', '#ffe28a'), ts: 72 });
Object.assign(SEASON.mother, {
  ill: jasmine(32, 32, 15) + face(32, 32, 0.42),
  tile: () => jasmine(18, 18, 6) + jasmine(52, 50, 4), ts: 76 });


// [x, y on the drawing where it touches the cat, x, y on the logo, scale] — heads: grey (62,44), calico (97,56), orange (130,44); eyes sit at y≈55–70
const FIT = { hot: [136, 53, 128, 55, 0.95], rain: [60, 30, 62, 33, 1.05], cool: [136, 46, 130, 44, 1.1], newyear: [58, 44, 62, 43, 1.15], cny: [168, 30, 172, 40, 1.2],
  valentine: [96, 40, 97, 50, 0.85], songkran: [154, 35, 150, 36, 1.1], mother: [46, 30, 45, 38, 1.15], halloween: [58, 47, 62, 44, 1.15], loy: [97, 34, 97, 52, 0.95],
  father: [150, 30, 151, 36, 1.2], christmas: [135, 49, 131, 45, 1.1] };
export const seasonCostume = (id) => { const [bx, by, ax, ay, sc] = FIT[id]; return `<g transform="translate(${ax} ${ay}) scale(${sc}) translate(${-bx} ${-by})">${SEASON[id].costume}</g>`; };
// lunar dates
const CNY = { 2026: '2026-02-17', 2027: '2027-02-06', 2028: '2028-01-26', 2029: '2029-02-13', 2030: '2030-02-03', 2031: '2031-01-23' };
const LOY = { 2025: '2025-11-05', 2026: '2026-11-24', 2027: '2027-11-13', 2028: '2028-11-01', 2029: '2029-11-20', 2030: '2030-11-09' };
const md = (d) => (d.getMonth() + 1) * 100 + d.getDate();
const k = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const near = (d, s, before, after) => { if (!s) return false; const x = new Date(s + 'T00:00'); const diff = Math.round((d - x) / 864e5); return diff >= -before && diff <= after; };
export function themeFor(d) {
  const m = md(d), y = d.getFullYear();
  if (m >= 1228 || m <= 103) return 'newyear';
  if (near(d, CNY[y], 2, 3)) return 'cny';
  if (m >= 212 && m <= 214) return 'valentine';
  if (m >= 410 && m <= 416) return 'songkran';
  if (m >= 810 && m <= 812) return 'mother';
  if (m >= 1029 && m <= 1031) return 'halloween';
  if (near(d, LOY[y], 2, 2)) return 'loy';
  if (m >= 1204 && m <= 1205) return 'father';
  if (m >= 1220 && m <= 1225) return 'christmas';
  if (m >= 215 && m <= 514) return 'hot';
  if (m >= 515 && m <= 1014) return 'rain';
  return 'cool';
}


export const seasonName = (id, lang) => (lang === 'en' ? { hot: 'Hot season', rain: 'Rainy season', cool: 'Cool season', newyear: 'New Year', cny: 'Chinese New Year', valentine: "Valentine's Day", songkran: 'Songkran', mother: "Mother's Day", halloween: 'Halloween', loy: 'Loy Krathong · Yi Peng', father: "Father's Day", christmas: 'Christmas' }[id] : SEASON[id]?.name) || '';
export const seasonPattern = (id) => { const t = SEASON[id]; return `<defs><pattern id="seasonpp" width="${t.ts * 1.5}" height="${t.ts * 1.5}" patternUnits="userSpaceOnUse" patternTransform="rotate(-10)"><g transform="scale(0.72)">${t.tile(t.acc)}</g></pattern></defs><rect width="100%" height="100%" fill="url(#seasonpp)"/>`; };
