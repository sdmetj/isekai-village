// 아이콘 · 문양 · 게임 이미지 경로
export const ASSET_VER = 'v4.2.0';

export function asset(path) {
  return `${path}${path.includes('?') ? '&' : '?'}v=${ASSET_VER}`;
}

const I = {
  gold: `<circle cx="12" cy="12" r="8.6" fill="url(#gGold)" stroke="#8B5E16" stroke-width="1.3"/><circle cx="12" cy="12" r="5.6" fill="none" stroke="#8B5E16" stroke-width="1" opacity="0.55"/><path d="M12 8.4v7.2M9.6 10.2h4.8" stroke="#6E4710" stroke-width="1.4" stroke-linecap="round"/>`,
  crystal: `<path d="M12 2.6 18.8 9 16.2 20.4H7.8L5.2 9Z" fill="url(#gGem)" stroke="#3B4E8E" stroke-width="1.2" stroke-linejoin="round"/><path d="M12 2.6v17.8M5.2 9h13.6" stroke="#EAF4FF" stroke-width="1" opacity="0.75"/>`,
  ticket: `<rect x="2.8" y="7" width="18.4" height="10" rx="2.2" fill="url(#gPaper)" stroke="#9A6B2A" stroke-width="1.2"/><path d="M8 7.2v9.6" stroke="#B98A3E" stroke-width="1" stroke-dasharray="1.8 1.6"/><path d="M12.9 9.4l1.2 2.4 2.6.3-1.9 1.8.5 2.5-2.4-1.3-2.4 1.3.5-2.5-1.9-1.8 2.6-.3z" fill="#C98B2E"/>`,
  token: `<circle cx="12" cy="12" r="8.6" fill="url(#gViolet)" stroke="#4B3A93" stroke-width="1.3"/><circle cx="12" cy="12" r="5.4" fill="none" stroke="#4B3A93" stroke-width="1.1"/><path d="M12 8l1.1 2.3 2.5.3-1.8 1.7.5 2.5-2.3-1.2-2.3 1.2.5-2.5-1.8-1.7 2.5-.3z" fill="#EFE7FF"/>`,
  soldier: `<circle cx="12" cy="8" r="3.4" fill="#C9D6EA" stroke="#4A5876" stroke-width="1.3"/><path d="M5.4 20.6c0-3.8 3-6.4 6.6-6.4s6.6 2.6 6.6 6.4" fill="#A9BBD6" stroke="#4A5876" stroke-width="1.3" stroke-linejoin="round"/>`,
  power: `<path d="M13.2 2.4 4.6 13.6h5.2l-1.4 8 9.4-12h-5.4z" fill="url(#gFlame)" stroke="#94541F" stroke-width="1.1" stroke-linejoin="round"/>`,
  sword: `<path d="M18.8 3.2 20.6 5 11.4 14.2l-1.8-1.8z" fill="#DCE4F0" stroke="#4C5670" stroke-width="1.2"/><path d="M6.6 15.4l3.4 3.4M4 20.8l3.8-3.8" stroke="#8A6640" stroke-width="2.2" stroke-linecap="round"/>`,
  shield: `<path d="M12 2.8 19 5.6v6.2c0 4.4-3 7.6-7 9.4-4-1.8-7-5-7-9.4V5.6z" fill="url(#gSteel)" stroke="#3F4C64" stroke-width="1.3" stroke-linejoin="round"/><path d="M12 7v9" stroke="#EAF1FF" stroke-width="1.4" opacity="0.8"/>`,
  crown: `<path d="M3.4 8.4 7 12l5-6.6L17 12l3.6-3.6-1.4 9.8H4.8z" fill="url(#gGold)" stroke="#8B5E16" stroke-width="1.2" stroke-linejoin="round"/><circle cx="12" cy="6" r="1.4" fill="#FFF6CE" stroke="#8B5E16" stroke-width="0.9"/>`,
  castle: `<path d="M4 20.6V9.4l3-2.2 3 2.2V6l2-1.8L14 6v3.4l3-2.2 3 2.2v11.2z" fill="#E7EFFA" stroke="#3F4C64" stroke-width="1.3" stroke-linejoin="round"/><path d="M10.4 20.6v-4.4h3.2v4.4" fill="#8EA2C0" stroke="#3F4C64" stroke-width="1.1"/>`,
  home: `<path d="M3.4 11.6 12 4l8.6 7.6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.8 11v8.6h12.4V11" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><rect x="9.9" y="14" width="4.2" height="5.6" rx="1" fill="currentColor" opacity="0.85"/>`,
  heart: `<path d="M12 20.4c-1.4-1-7.6-4.6-7.6-9.2a4.3 4.3 0 0 1 7.6-2.7 4.3 4.3 0 0 1 7.6 2.7c0 4.6-6.2 8.2-7.6 9.2z" fill="url(#gRose)" stroke="#8E3D52" stroke-width="1.1"/>`,
  star: `<path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.2 6-5.5-3-5.5 3 1.2-6L3.2 9.6l6.1-.8z" fill="url(#gGold)" stroke="#8B5E16" stroke-width="1.1" stroke-linejoin="round"/>`,
  gear: `<circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 2.6v2.6M12 18.8v2.6M2.6 12h2.6M18.8 12h2.6M5.4 5.4l1.8 1.8M16.8 16.8l1.8 1.8M18.6 5.4l-1.8 1.8M7.2 16.8l-1.8 1.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
  sound: `<path d="M4 9.6h3.2L12 5.6v12.8L7.2 14.4H4z" fill="currentColor" opacity="0.9"/><path d="M15.4 9a4.2 4.2 0 0 1 0 6M18 6.4a7.6 7.6 0 0 1 0 11.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
  mute: `<path d="M4 9.6h3.2L12 5.6v12.8L7.2 14.4H4z" fill="currentColor" opacity="0.9"/><path d="M15.4 9.6l5 4.8M20.4 9.6l-5 4.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
  globe: `<circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.6"/><ellipse cx="12" cy="12" rx="3.8" ry="8.6" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M3.6 12h16.8" stroke="currentColor" stroke-width="1.4"/>`,
  chevron: `<path d="M9 5.6 15.8 12 9 18.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  x: `<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`,
  check: `<path d="M4.8 12.4 9.4 17 19.2 7.2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  lock: `<rect x="5.4" y="10.2" width="13.2" height="9.8" rx="2.2" fill="currentColor" opacity="0.16"/><rect x="5.4" y="10.2" width="13.2" height="9.8" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8.6 10.2V6.9a3.4 3.4 0 0 1 6.8 0v3.3" fill="none" stroke="currentColor" stroke-width="1.6"/>`,
  clock: `<circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 7.2v5.2l3.4 2.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
  plus: `<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`,
  book: `<path d="M5 4.6h5.6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-1.4H5z" fill="currentColor" opacity="0.16"/><path d="M19 4.6h-5.6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-1.4H19z" fill="currentColor" opacity="0.26"/><path d="M5 4.6h5.6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-1.4H5zM19 4.6h-5.6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-1.4H19z" fill="none" stroke="currentColor" stroke-width="1.5"/>`,
  hammer: `<path d="M4.4 13.8 11 7.2l2.4 2.4-6.6 6.6z" fill="#B9C4D6" stroke="#414A5E" stroke-width="1.2"/><path d="M10.2 6.4l4-4 6.2 6.2-4 4z" fill="#8E99AC" stroke="#414A5E" stroke-width="1.3"/><path d="M16.4 8.4l2.8 2.8" stroke="#414A5E" stroke-width="1.2"/>`,
  users: `<circle cx="9" cy="8.4" r="3.2" fill="currentColor" opacity="0.75"/><path d="M2.8 20c0-3.4 2.8-5.6 6.2-5.6s6.2 2.2 6.2 5.6" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="17.4" cy="9.4" r="2.4" fill="currentColor" opacity="0.45"/><path d="M15.6 14.8c2.8 0 5 1.8 5 4.6" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.6"/>`,
  flag: `<path d="M6 20.6V4.4" stroke="#6B5636" stroke-width="1.8" stroke-linecap="round"/><path d="M6.8 5.2c4-2 8 2 12 0v8c-4 2-8-2-12 0z" fill="url(#gBlue)" stroke="#2E4A78" stroke-width="1.2" stroke-linejoin="round"/>`,
  scroll: `<path d="M6 4.4h12v15.2H6z" fill="#F6EBD3" stroke="#8A6B3A" stroke-width="1.3"/><path d="M4.4 4.4h14.8M4.4 19.6h14.8" stroke="#8A6B3A" stroke-width="1.6" stroke-linecap="round"/><path d="M8.6 9h6.8M8.6 12h6.8M8.6 15h4.4" stroke="#A98B57" stroke-width="1.2" stroke-linecap="round"/>`,
  sparkle: `<path d="M12 3l1.9 5.4L19.4 10l-5.5 1.6L12 17l-1.9-5.4L4.6 10l5.5-1.6z" fill="url(#gViolet)"/><circle cx="18.6" cy="17.8" r="1.6" fill="#F6D27A"/>`,
  arrow: `<path d="M12 20V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  timer: `<path d="M12 7.6a5.6 5.6 0 1 1 0 11.2 5.6 5.6 0 0 1 0-11.2z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 3.4v2.4M9.6 2.8h4.8M12 12v3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
  potion: `<path d="M10 3.2h4v3.2h-4z" fill="#D8E6F5" stroke="#4A5876" stroke-width="1.1"/><path d="M9.2 6.4h5.6l3 6.2a5.6 5.6 0 0 1-5 8.2h-1.6a5.6 5.6 0 0 1-5-8.2z" fill="url(#gRose)" stroke="#8E3D52" stroke-width="1.2" stroke-linejoin="round"/><path d="M8.6 13.4h6.8" stroke="#FFF6E0" stroke-width="1.1" opacity=".7"/><circle cx="12" cy="16.6" r="1.5" fill="#FFF6E0" opacity=".85"/>`,
  gift: `<rect x="3.4" y="9.2" width="17.2" height="11.2" rx="1.8" fill="currentColor" opacity="0.18"/><rect x="3.4" y="9.2" width="17.2" height="11.2" rx="1.8" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M12 9.2v11.2M3.4 13h17.2" stroke="currentColor" stroke-width="1.5"/><path d="M12 9c-3-4.4-6.6-3-6.6-.4 0 1.4 2 2 6.6 2s6.6-.6 6.6-2c0-2.6-3.6-4-6.6.4z" fill="none" stroke="currentColor" stroke-width="1.4"/>`,
  shop: `<path d="M5.6 8.4h12.8l-1.3 11.2H6.9z" fill="currentColor" opacity="0.2"/><path d="M5.6 8.4h12.8l-1.3 11.2H6.9z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 8.4V6.6a3 3 0 0 1 6 0v1.8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M9.6 12.2h4.8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>`,
  coin: `<circle cx="12" cy="12" r="8.4" fill="url(#gGold)" stroke="#8B5E16" stroke-width="1.3"/><circle cx="12" cy="12" r="6.2" fill="none" stroke="#8B5E16" stroke-width="0.9" opacity="0.5"/><path d="M12 7.6l1.4 2.8 3.1.4-2.2 2.1.5 3-2.8-1.5-2.8 1.5.5-3-2.2-2.1 3.1-.4z" fill="#7A5410"/>`,
};

export function icon(name, cls = '') {
  const body = I[name] || I.star;
  return `<svg viewBox="0 0 24 24" class="ic ${cls}" aria-hidden="true"><defs>
    <linearGradient id="gGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE9A6"/><stop offset="0.5" stop-color="#EFC163"/><stop offset="1" stop-color="#C9902F"/></linearGradient>
    <linearGradient id="gGem" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#BFE9FF"/><stop offset="0.5" stop-color="#79C4F0"/><stop offset="1" stop-color="#4A87C8"/></linearGradient>
    <linearGradient id="gPaper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF6DF"/><stop offset="1" stop-color="#EFDDB4"/></linearGradient>
    <linearGradient id="gViolet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D9CCFF"/><stop offset="1" stop-color="#8B76E0"/></linearGradient>
    <linearGradient id="gFlame" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD79A"/><stop offset="1" stop-color="#E8894A"/></linearGradient>
    <linearGradient id="gSteel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9F0FA"/><stop offset="1" stop-color="#9CAEC8"/></linearGradient>
    <linearGradient id="gRose" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFC3D2"/><stop offset="1" stop-color="#E2798F"/></linearGradient>
    <linearGradient id="gBlue" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7FA6E0"/><stop offset="1" stop-color="#3C63A8"/></linearGradient>
  </defs>${body}</svg>`;
}

/* ---------------- 계급 문장 ---------------- */
export function rankEmblem(tier = 0) {
  const rings = ['#C9A05A', '#E8C07A', '#F2DCA4', '#FFF0C6'];
  const ring = rings[Math.min(3, tier)];
  const dots = Array.from({ length: Math.min(4, tier + 1) }, (_, i) =>
    `<circle cx="${24 + (i - (Math.min(4, tier + 1) - 1) / 2) * 6}" cy="35" r="1.7" fill="${ring}"/>`).join('');
  return `<svg viewBox="0 0 48 48" class="emblem" aria-hidden="true"><defs>
    <linearGradient id="emGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF0BE"/><stop offset="0.5" stop-color="#E7BE6C"/><stop offset="1" stop-color="#B4862F"/></linearGradient>
    <radialGradient id="emBg" cx="50%" cy="38%" r="65%"><stop offset="0" stop-color="#3E4A78"/><stop offset="1" stop-color="#141a2e"/></radialGradient>
  </defs>
  <circle cx="24" cy="24" r="22" fill="url(#emBg)" stroke="${ring}" stroke-width="2.2"/>
  <circle cx="24" cy="24" r="18.4" fill="none" stroke="rgba(255,240,200,.25)" stroke-width="0.8"/>
  <path d="M11.5 29.5 L14.5 16.5 L20 23 L24 13.5 L28 23 L33.5 16.5 L36.5 29.5 Z"
        fill="url(#emGold)" stroke="#7A5212" stroke-width="1.4" stroke-linejoin="round"/>
  <rect x="12.5" y="30" width="23" height="3.4" rx="1.4" fill="url(#emGold)" stroke="#7A5212" stroke-width="1"/>
  <circle cx="24" cy="10.6" r="1.8" fill="#FFF6CE" stroke="#7A5212" stroke-width="0.7"/>
  ${dots}
  </svg>`;
}

/* ---------------- 게임 이미지 ---------------- */
export function buildingImg(art, cls = '') {
  return `<img class="bimg ${cls}" src="${asset('assets/build/' + art + '.webp')}" alt="" draggable="false" loading="lazy" />`;
}

export function chibiImg(id, cls = '') {
  return `<img class="cimg ${cls}" src="${asset('assets/chibi/' + id + '.webp')}" alt="" draggable="false" loading="lazy" />`;
}

export function monsterImg(type, cls = '') {
  return `<img class="mimg ${cls}" src="${asset('assets/mon/' + type + '.webp')}" alt="" draggable="false" loading="lazy" />`;
}

export function summonPortal() {
  return `<svg viewBox="0 0 200 200" class="portal" aria-hidden="true">
    <defs>
      <radialGradient id="pg" cx="50%" cy="48%" r="50%">
        <stop offset="0%" stop-color="#FFFDF4"/><stop offset="55%" stop-color="#F3E8FF"/><stop offset="100%" stop-color="#C9BBF5"/>
      </radialGradient>
    </defs>
    <circle cx="100" cy="100" r="86" fill="url(#pg)" stroke="#E3C98F" stroke-width="2.5"/>
    <circle cx="100" cy="100" r="72" fill="none" stroke="#C0AAF0" stroke-width="1.4" stroke-dasharray="4 8"/>
    <circle cx="100" cy="100" r="56" fill="none" stroke="#D9C9F5" stroke-width="1.4"/>
    <path d="M100 44 L126 100 L100 156 L74 100 Z" fill="#B7A8FF" opacity="0.32"/>
    <path d="M44 100 L100 74 L156 100 L100 126 Z" fill="#F0879F" opacity="0.2"/>
    <g fill="#FFF6C9" stroke="#D9AE52" stroke-width="1.2">
      <path d="M100 28 l3.4 7 l7.6 1.1 l-5.5 5.3 l1.3 7.6 l-6.8 -3.6 l-6.8 3.6 l1.3 -7.6 l-5.5 -5.3 l7.6 -1.1 z"/>
    </g>
    <circle cx="100" cy="100" r="9" fill="#FFFFFF" opacity="0.92"/>
    <circle cx="100" cy="100" r="3.6" fill="#C3B8FF"/>
  </svg>`;
}

export function cornerFlourish() {
  return `<svg viewBox="0 0 60 60" class="flourish" aria-hidden="true">
    <path d="M4 56V22C4 12 12 4 22 4h34" fill="none" stroke="currentColor" stroke-width="2" opacity="0.55"/>
    <path d="M12 56V26c0-8 6-14 14-14h30" fill="none" stroke="currentColor" stroke-width="1" opacity="0.35"/>
    <circle cx="10" cy="10" r="3" fill="currentColor" opacity="0.5"/>
  </svg>`;
}
