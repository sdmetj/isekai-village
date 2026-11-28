// 미니 SVG 아트 — 건물 8종(3단계) · 몬스터 · 아이콘 · 동료 플레이스홀더
// 캐릭터 LD 일러스트는 assets/chars/{id}.webp 로 넣으면 자동 표시.

const OUT = '#4A4458';

const win = (x, y, w, h, fill = '#D8F0F7') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="${fill}" stroke="${OUT}" stroke-width="1.5"/>`;
const shadow = (rx = 24) => `<ellipse cx="32" cy="57" rx="${rx}" ry="4" fill="#4A4458" opacity="0.10"/>`;
const steam = (x, y, s = 1) =>
  `<g opacity="0.75" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round">
    <path d="M${x} ${y} q3 -4 0 -8 q-3 -4 0 -8" transform="scale(${s})" />
  </g>`;

/* ---------------- 건물 ---------------- */
const B = {};

B.inn = (tier) => `
${shadow(25)}
<rect x="43" y="14" width="6" height="12" rx="1" fill="#E4D3BE" stroke="${OUT}" stroke-width="1.5"/>
<rect x="14" y="30" width="36" height="25" rx="3" fill="#FFF3DF" stroke="${OUT}" stroke-width="2"/>
<path d="M6 32 L32 12 L58 32 Z" fill="#F0879F" stroke="${OUT}" stroke-width="2" stroke-linejoin="round"/>
<path d="M9 31 L32 14.5 L55 31" fill="none" stroke="#F8B7C6" stroke-width="2.5"/>
<rect x="28" y="42" width="9" height="13" rx="2" fill="#EFA96B" stroke="${OUT}" stroke-width="1.8"/>
<circle cx="34.5" cy="48" r="1" fill="${OUT}"/>
${win(18, 36, 7, 7)}${win(39, 36, 7, 7)}
<rect x="7" y="35" width="5" height="8" rx="1" fill="#FFF8EC" stroke="${OUT}" stroke-width="1.5"/>
${tier >= 1 ? `<path d="M24 40 h16 l-2 4 h-12 z" fill="#F8B7C6" stroke="${OUT}" stroke-width="1.4"/>` : ''}
${tier >= 1 ? `<rect x="18" y="44" width="7" height="4" rx="1" fill="#9CCB8F" stroke="${OUT}" stroke-width="1.2"/>` : ''}
${tier >= 2 ? `<circle cx="25" cy="39" r="2.2" fill="#FFE08A" stroke="${OUT}" stroke-width="1.2"/><circle cx="40" cy="39" r="2.2" fill="#FFE08A" stroke="${OUT}" stroke-width="1.2"/>` : ''}
`;

B.forge = (tier) => `
${shadow(24)}
<rect x="41" y="10" width="8" height="16" rx="1" fill="#C9B8A6" stroke="${OUT}" stroke-width="1.8"/>
<rect x="15" y="31" width="34" height="24" rx="3" fill="#F3E7DA" stroke="${OUT}" stroke-width="2"/>
<path d="M8 34 L32 16 L56 34 Z" fill="#6E7C93" stroke="${OUT}" stroke-width="2" stroke-linejoin="round"/>
<path d="M11 32.5 L32 18 L53 32.5" fill="none" stroke="#9AA8BD" stroke-width="2"/>
<rect x="29" y="43" width="8" height="12" rx="1.6" fill="#7A5B4A" stroke="${OUT}" stroke-width="1.6"/>
${win(18, 37, 9, 7, '#FFD3A0')}
<rect x="18" y="37" width="2" height="7" fill="${OUT}" opacity="0.35"/>
<path d="M44 52 h8 l-1 -4 h-6 z" fill="#8A8F9C" stroke="${OUT}" stroke-width="1.4"/>
${tier >= 1 ? `<g fill="#E9E1D6" opacity="0.9"><circle cx="45" cy="8" r="3"/><circle cx="49" cy="4" r="2.2"/></g>` : ''}
${tier >= 1 ? `<rect x="48" y="36" width="2" height="10" fill="${OUT}" opacity="0.5"/><rect x="46" y="36" width="6" height="2" fill="#B9A48D" stroke="${OUT}" stroke-width="1"/>` : ''}
${tier >= 2 ? `<g fill="#FFC46B"><circle cx="23" cy="42" r="1.4"/><circle cx="35" cy="40" r="1.1"/></g>` : ''}
`;

B.herbal = (tier) => `
${shadow(24)}
<rect x="14" y="32" width="36" height="23" rx="3" fill="#F5F8E9" stroke="${OUT}" stroke-width="2"/>
<path d="M10 32 h44 v3 h-44 z" fill="#8CBF87" stroke="${OUT}" stroke-width="1.4"/>
<g fill="#CBE6C3" stroke="${OUT}" stroke-width="1.1">
  <rect x="12" y="26" width="8" height="7" rx="1"/><rect x="20" y="26" width="8" height="7" rx="1"/>
  <rect x="28" y="26" width="8" height="7" rx="1"/><rect x="36" y="26" width="8" height="7" rx="1"/>
  <rect x="44" y="26" width="8" height="7" rx="1"/>
</g>
<rect x="28" y="44" width="8" height="11" rx="1.6" fill="#C9A97E" stroke="${OUT}" stroke-width="1.6"/>
${win(17, 38, 8, 8, '#EAF6E6')}
<circle cx="19.5" cy="41" r="1.6" fill="#8CBF87"/><circle cx="23" cy="43" r="1.4" fill="#E8A0B4"/>
${tier >= 1 ? `<rect x="46" y="46" width="7" height="6" rx="1" fill="#C9A97E" stroke="${OUT}" stroke-width="1.4"/><path d="M49.5 46 q-2 -4 0 -7 q2 3 0 7" fill="#8CBF87" stroke="${OUT}" stroke-width="1"/>` : ''}
${tier >= 1 ? `<path d="M40 30 q-2 6 0 9" fill="none" stroke="#8CBF87" stroke-width="1.6"/>` : ''}
${tier >= 2 ? `<g stroke="${OUT}" stroke-width="1"><path d="M15 36 q3 -3 6 0" fill="#8CBF87"/><path d="M15 39 q3 -3 6 0" fill="#8CBF87"/></g>` : ''}
`;

B.magic = (tier) => `
${shadow(23)}
<rect x="15" y="32" width="34" height="23" rx="3" fill="#F2EDFD" stroke="${OUT}" stroke-width="2"/>
<path d="M32 8 L54 33 L10 33 Z" fill="#9B8CFF" stroke="${OUT}" stroke-width="2" stroke-linejoin="round"/>
<path d="M32 12.5 L49.5 32 L14.5 32" fill="none" stroke="#C3B8FF" stroke-width="2"/>
<circle cx="32" cy="21" r="2.6" fill="#FFF3B0" stroke="${OUT}" stroke-width="1.3"/>
<rect x="28" y="43" width="9" height="12" rx="4" fill="#B9A7E8" stroke="${OUT}" stroke-width="1.6"/>
${win(18, 37, 8, 8, '#E6E0FF')}
<path d="M22 38 l2 2 l-2 2 l-2 -2 z" fill="#8A88E0"/>
${tier >= 1 ? `<g fill="#C3B8FF" opacity="0.9"><circle cx="12" cy="22" r="1.6"/><circle cx="52" cy="26" r="1.4"/><circle cx="46" cy="13" r="1.2"/></g>` : ''}
${tier >= 2 ? `<rect x="44" y="28" width="10" height="12" rx="2" fill="#E6E0FF" stroke="${OUT}" stroke-width="1.6"/><path d="M49 30 l3 4 l-3 4 l-3 -4 z" fill="#8A88E0" stroke="${OUT}" stroke-width="1"/>` : ''}
`;

B.guild = (tier) => `
${shadow(25)}
<rect x="13" y="31" width="38" height="24" rx="3" fill="#FBEFDC" stroke="${OUT}" stroke-width="2"/>
<path d="M7 33 L32 15 L57 33 Z" fill="#7FA9C9" stroke="${OUT}" stroke-width="2" stroke-linejoin="round"/>
<path d="M10 32 L32 18 L54 32" fill="none" stroke="#A9CBE3" stroke-width="2"/>
<rect x="28" y="43" width="10" height="12" rx="1.6" fill="#C99A6B" stroke="${OUT}" stroke-width="1.6"/>
${win(17, 37, 8, 7)}
<g stroke="${OUT}" stroke-width="1.4">
  <rect x="45" y="27" width="2" height="18" fill="#B9A48D"/>
  <path d="M47 27 h10 v7 h-10 z" fill="#6FA8C9"/>
</g>
<g stroke="${OUT}" stroke-width="1.1" fill="#FFFDF6">
  <rect x="17" y="45" width="9" height="8" rx="1" transform="rotate(-4 21 49)"/>
  <rect x="20" y="47" width="4" height="1" fill="${OUT}" opacity="0.4"/>
</g>
${tier >= 1 ? `<path d="M45 36 h10 v6 h-10 z" fill="#E8A0B4" stroke="${OUT}" stroke-width="1.2"/>` : ''}
${tier >= 2 ? `<path d="M8 30 l4 -8 l4 8 z" fill="#FFE08A" stroke="${OUT}" stroke-width="1.2"/>` : ''}
`;

B.onsen = (tier) => `
${shadow(26)}
<rect x="10" y="34" width="44" height="20" rx="8" fill="#DCD3C6" stroke="${OUT}" stroke-width="2"/>
<rect x="14" y="38" width="36" height="13" rx="6" fill="#BFE6EA" stroke="${OUT}" stroke-width="1.6"/>
<path d="M18 44 q6 -3 12 0 q6 3 12 0" fill="none" stroke="#8FD3DA" stroke-width="2"/>
<rect x="12" y="30" width="4" height="8" fill="#A98A6A" stroke="${OUT}" stroke-width="1.2"/>
<rect x="48" y="30" width="4" height="8" fill="#A98A6A" stroke="${OUT}" stroke-width="1.2"/>
<path d="M8 31 L32 19 L56 31 Z" fill="#C99A8A" stroke="${OUT}" stroke-width="2" stroke-linejoin="round"/>
<rect x="41" y="40" width="9" height="7" rx="2" fill="#C9A97E" stroke="${OUT}" stroke-width="1.4"/>
${steam(22, 34)}
${steam(34, 36)}
${tier >= 1 ? steam(28, 32) : ''}
${tier >= 1 ? `<g stroke="#B7A98F" stroke-width="1.4"><path d="M52 50 v-9"/><path d="M56 50 v-9"/></g>` : ''}
${tier >= 2 ? `<circle cx="16" cy="33" r="2.4" fill="#FFE08A" stroke="${OUT}" stroke-width="1.2"/><circle cx="48" cy="33" r="2.4" fill="#FFE08A" stroke="${OUT}" stroke-width="1.2"/>` : ''}
`;

B.bakery = (tier) => `
${shadow(24)}
<rect x="43" y="14" width="6" height="11" rx="1" fill="#E4D3BE" stroke="${OUT}" stroke-width="1.5"/>
<rect x="14" y="32" width="36" height="23" rx="3" fill="#FDEEF2" stroke="${OUT}" stroke-width="2"/>
<path d="M7 33 L32 14 L57 33 Z" fill="#E8A0B4" stroke="${OUT}" stroke-width="2" stroke-linejoin="round"/>
<g fill="#FFF6F8" stroke="${OUT}" stroke-width="1.2">
  <path d="M14 33 h9 v5 h-9 z"/><path d="M23 33 h9 v5 h-9 z"/><path d="M32 33 h9 v5 h-9 z"/><path d="M41 33 h9 v5 h-9 z"/>
</g>
<rect x="28" y="44" width="9" height="11" rx="1.6" fill="#C9A97E" stroke="${OUT}" stroke-width="1.6"/>
${win(17, 39, 8, 7, '#FFF1E4')}
<circle cx="21" cy="42" r="2.2" fill="#F0C48A" stroke="${OUT}" stroke-width="1"/>
<circle cx="50" cy="26" r="3.2" fill="#FFD9A0" stroke="${OUT}" stroke-width="1.3"/>
${tier >= 1 ? `<circle cx="45" cy="45" r="2.6" fill="#F7C1CF" stroke="${OUT}" stroke-width="1.1"/><circle cx="49" cy="49" r="2.2" fill="#F7C1CF" stroke="${OUT}" stroke-width="1.1"/>` : ''}
${tier >= 2 ? `<g fill="#E9E1D6" opacity="0.9"><circle cx="46" cy="10" r="2.6"/><circle cx="50" cy="6" r="2"/></g>` : ''}
`;

B.weaver = (tier) => `
${shadow(24)}
<rect x="14" y="31" width="36" height="24" rx="3" fill="#F6F1E6" stroke="${OUT}" stroke-width="2"/>
<path d="M8 33 L32 16 L56 33 Z" fill="#8FA8B8" stroke="${OUT}" stroke-width="2" stroke-linejoin="round"/>
<path d="M11 32 L32 19 L53 32" fill="none" stroke="#B7C9D4" stroke-width="2"/>
<rect x="28" y="44" width="8" height="11" rx="1.6" fill="#C9A97E" stroke="${OUT}" stroke-width="1.6"/>
${win(17, 38, 8, 8, '#EFEAF8')}
<circle cx="21" cy="42" r="3" fill="none" stroke="${OUT}" stroke-width="1.2"/>
<path d="M21 39 v6 M18 42 h6" stroke="${OUT}" stroke-width="1"/>
<g stroke="${OUT}" stroke-width="1.1">
  <rect x="40" y="34" width="3" height="12" fill="#8FA8E0"/>
  <rect x="44" y="34" width="3" height="12" fill="#E8A0B4"/>
  <rect x="48" y="34" width="3" height="9" fill="#9CCB8F"/>
</g>
${tier >= 1 ? `<path d="M12 34 q10 4 20 0" fill="none" stroke="#C9A97E" stroke-width="1.4"/>` : ''}
${tier >= 2 ? `<g stroke="${OUT}" stroke-width="1"><path d="M14 30 l3 4 h-6 z" fill="#FFE08A"/><path d="M24 30 l3 4 h-6 z" fill="#9CCB8F"/><path d="M34 30 l3 4 h-6 z" fill="#F8B7C6"/></g>` : ''}
`;

export function buildingSprite(id, tier = 0) {
  const fn = B[id] || B.inn;
  return `<svg viewBox="0 0 64 64" class="spr spr-bld" aria-hidden="true">${fn(Math.max(0, Math.min(2, tier)))}</svg>`;
}

/* ---------------- 몬스터 ---------------- */
const M = {};

M.slime = () => `
<ellipse cx="24" cy="40" rx="17" ry="4" fill="#4A4458" opacity="0.12"/>
<path d="M8 34 q0 -16 16 -16 q16 0 16 16 q0 8 -16 8 q-16 0 -16 -8 z" fill="#9CD8B4" stroke="${OUT}" stroke-width="2"/>
<path d="M14 26 q3 -5 8 -6" fill="none" stroke="#D6F3E4" stroke-width="2.4" stroke-linecap="round"/>
<circle cx="19" cy="33" r="2" fill="${OUT}"/><circle cx="29" cy="33" r="2" fill="${OUT}"/>
<path d="M21 38 q3 2 6 0" fill="none" stroke="${OUT}" stroke-width="1.4" stroke-linecap="round"/>`;

M.mushroom = () => `
<ellipse cx="24" cy="41" rx="14" ry="3.5" fill="#4A4458" opacity="0.12"/>
<path d="M18 27 h12 v10 q0 4 -6 4 q-6 0 -6 -4 z" fill="#F6EAD6" stroke="${OUT}" stroke-width="2"/>
<path d="M6 27 q4 -14 18 -14 q14 0 18 14 q-18 5 -36 0 z" fill="#E8899B" stroke="${OUT}" stroke-width="2"/>
<circle cx="17" cy="19" r="2.4" fill="#FFF3F5"/><circle cx="28" cy="16" r="2" fill="#FFF3F5"/>
<circle cx="21" cy="32" r="1.6" fill="${OUT}"/><circle cx="27" cy="32" r="1.6" fill="${OUT}"/>`;

M.wolf = () => `
<ellipse cx="24" cy="41" rx="16" ry="3.5" fill="#4A4458" opacity="0.12"/>
<path d="M10 38 q-4 -12 8 -16 l6 -6 l2 7 l8 2 q6 3 4 13 z" fill="#B7BCCB" stroke="${OUT}" stroke-width="2" stroke-linejoin="round"/>
<path d="M16 22 l3 -7 l3 6 z" fill="#8E93A3" stroke="${OUT}" stroke-width="1.4"/>
<path d="M30 24 l5 -5 l1 7 z" fill="#8E93A3" stroke="${OUT}" stroke-width="1.4"/>
<circle cx="22" cy="29" r="1.8" fill="${OUT}"/><circle cx="30" cy="29" r="1.8" fill="${OUT}"/>
<path d="M22 34 l4 2 l-4 2" fill="none" stroke="${OUT}" stroke-width="1.4"/>`;

M.goblin = () => `
<ellipse cx="24" cy="42" rx="14" ry="3.5" fill="#4A4458" opacity="0.12"/>
<path d="M15 40 q-2 -12 9 -12 q11 0 9 12 z" fill="#8FA876" stroke="${OUT}" stroke-width="2"/>
<circle cx="24" cy="22" r="10" fill="#A8C48C" stroke="${OUT}" stroke-width="2"/>
<path d="M14 20 l-6 -4 l7 -1 z" fill="#A8C48C" stroke="${OUT}" stroke-width="1.4"/>
<path d="M34 20 l6 -4 l-7 -1 z" fill="#A8C48C" stroke="${OUT}" stroke-width="1.4"/>
<circle cx="20" cy="21" r="1.6" fill="${OUT}"/><circle cx="28" cy="21" r="1.6" fill="${OUT}"/>
<path d="M21 27 q3 2 6 0" fill="none" stroke="${OUT}" stroke-width="1.3"/>
<rect x="35" y="28" width="4" height="14" rx="1.5" fill="#A98A6A" stroke="${OUT}" stroke-width="1.3" transform="rotate(12 37 35)"/>`;

M.bat = () => `
<path d="M24 24 q-8 -10 -18 -6 q4 4 3 10 q-4 2 -1 6 q8 -2 12 2 z" fill="#9A87C2" stroke="${OUT}" stroke-width="2" stroke-linejoin="round"/>
<path d="M24 24 q8 -10 18 -6 q-4 4 -3 10 q4 2 1 6 q-8 -2 -12 2 z" fill="#9A87C2" stroke="${OUT}" stroke-width="2" stroke-linejoin="round"/>
<ellipse cx="24" cy="30" rx="6" ry="8" fill="#B9A7E8" stroke="${OUT}" stroke-width="1.8"/>
<path d="M19 22 l2 5 M29 22 l-2 5" stroke="${OUT}" stroke-width="1.6"/>
<circle cx="21.5" cy="29" r="1.5" fill="${OUT}"/><circle cx="26.5" cy="29" r="1.5" fill="${OUT}"/>`;

M.spider = () => `
<g stroke="${OUT}" stroke-width="2" stroke-linecap="round">
  <path d="M20 28 l-9 -7 M20 32 l-11 0 M20 37 l-9 7"/>
  <path d="M28 28 l9 -7 M28 32 l11 0 M28 37 l9 7"/>
</g>
<ellipse cx="24" cy="27" rx="6" ry="5" fill="#8E93A3" stroke="${OUT}" stroke-width="1.6"/>
<ellipse cx="24" cy="36" rx="8" ry="7" fill="#5F6577" stroke="${OUT}" stroke-width="2"/>
<circle cx="21" cy="25" r="1.3" fill="#FFF"/><circle cx="27" cy="25" r="1.3" fill="#FFF"/>
<path d="M20 34 q4 -3 8 0" fill="none" stroke="#F0A0B0" stroke-width="1.6"/>`;

M.skeleton = () => `
<ellipse cx="24" cy="42" rx="13" ry="3" fill="#4A4458" opacity="0.12"/>
<path d="M14 40 q0 -10 10 -10 q10 0 10 10 z" fill="#EFEFE6" stroke="${OUT}" stroke-width="2"/>
<g stroke="${OUT}" stroke-width="1.2"><path d="M18 33 h12 M18 36 h12"/></g>
<path d="M14 22 q0 -10 10 -10 q10 0 10 10 q0 6 -4 7 h-12 q-4 -1 -4 -7 z" fill="#F7F5EC" stroke="${OUT}" stroke-width="2"/>
<circle cx="20" cy="21" r="2" fill="${OUT}"/><circle cx="28" cy="21" r="2" fill="${OUT}"/>
<path d="M22 27 h4 v3 h-4 z" fill="${OUT}" opacity="0.5"/>
<path d="M36 18 l2 22" stroke="${OUT}" stroke-width="2"/><path d="M33 20 h6" stroke="${OUT}" stroke-width="2"/>`;

M.imp = () => `
<ellipse cx="24" cy="42" rx="12" ry="3" fill="#4A4458" opacity="0.12"/>
<path d="M17 40 q-2 -10 7 -10 q9 0 7 10 z" fill="#D97A8A" stroke="${OUT}" stroke-width="2"/>
<path d="M24 8 q6 4 5 12 q-1 6 -5 6 q-4 0 -5 -6 q-1 -8 5 -12 z" fill="#E8899B" stroke="${OUT}" stroke-width="1.8"/>
<path d="M19 13 l-5 -4 l1 6 z" fill="#7A5B4A" stroke="${OUT}" stroke-width="1.2"/>
<path d="M29 13 l5 -4 l-1 6 z" fill="#7A5B4A" stroke="${OUT}" stroke-width="1.2"/>
<circle cx="21" cy="20" r="1.5" fill="${OUT}"/><circle cx="27" cy="20" r="1.5" fill="${OUT}"/>
<path d="M22 24 q2 1.5 4 0" fill="none" stroke="${OUT}" stroke-width="1.2"/>
<path d="M24 34 q8 4 6 10" fill="none" stroke="#D97A8A" stroke-width="2.4"/>`;

M.ghost = () => `
<ellipse cx="24" cy="42" rx="12" ry="3" fill="#4A4458" opacity="0.10"/>
<path d="M11 34 q0 -22 13 -22 q13 0 13 22 q0 6 -4 4 q-4 -3 -4 2 q0 5 -5 1 q-5 -4 -5 1 q0 4 -4 0 q-4 -4 -4 -8 z" fill="#F2F0FB" stroke="${OUT}" stroke-width="2" stroke-linejoin="round"/>
<circle cx="19" cy="26" r="2.2" fill="${OUT}"/><circle cx="29" cy="26" r="2.2" fill="${OUT}"/>
<ellipse cx="24" cy="33" rx="2.4" ry="1.6" fill="${OUT}" opacity="0.5"/>`;

M.golem = () => `
<ellipse cx="24" cy="43" rx="16" ry="3.5" fill="#4A4458" opacity="0.12"/>
<rect x="13" y="30" width="22" height="12" rx="3" fill="#A9A28F" stroke="${OUT}" stroke-width="2"/>
<rect x="16" y="16" width="16" height="14" rx="3" fill="#BCB5A2" stroke="${OUT}" stroke-width="2"/>
<rect x="6" y="30" width="6" height="12" rx="2" fill="#A9A28F" stroke="${OUT}" stroke-width="1.6"/>
<rect x="36" y="30" width="6" height="12" rx="2" fill="#A9A28F" stroke="${OUT}" stroke-width="1.6"/>
<circle cx="21" cy="22" r="1.8" fill="#FFD98A"/><circle cx="27" cy="22" r="1.8" fill="#FFD98A"/>
<path d="M20 34 h8" stroke="${OUT}" stroke-width="1.4" opacity="0.4"/>`;

M.wisp = () => `
<circle cx="24" cy="26" r="15" fill="#BFE6EA" opacity="0.45"/>
<circle cx="24" cy="26" r="9" fill="#E6FBFF" stroke="${OUT}" stroke-width="1.6"/>
<circle cx="21" cy="24" r="1.6" fill="${OUT}"/><circle cx="27" cy="24" r="1.6" fill="${OUT}"/>
<g fill="#BFE6EA"><circle cx="12" cy="16" r="1.6"/><circle cx="36" cy="14" r="2"/><circle cx="34" cy="36" r="1.4"/><circle cx="13" cy="34" r="1.8"/></g>`;

M.wraith = () => `
<path d="M12 42 l2 -22 q10 -10 20 0 l2 22 q-12 6 -24 0 z" fill="#8A84A8" stroke="${OUT}" stroke-width="2" stroke-linejoin="round"/>
<path d="M17 24 q7 -8 14 0 q0 8 -7 8 q-7 0 -7 -8 z" fill="#3D3A4B"/>
<circle cx="21" cy="25" r="1.8" fill="#D8F0F7"/><circle cx="28" cy="25" r="1.8" fill="#D8F0F7"/>
<path d="M8 42 q6 -4 8 0 M32 42 q6 -4 8 0" fill="none" stroke="${OUT}" stroke-width="1.4" opacity="0.6"/>`;

M.dragon = () => `
<ellipse cx="24" cy="43" rx="17" ry="3.5" fill="#4A4458" opacity="0.12"/>
<path d="M20 30 q-14 -14 -4 -20 q6 8 10 12" fill="#9CC3D9" stroke="${OUT}" stroke-width="2" stroke-linejoin="round"/>
<path d="M28 30 q14 -14 4 -20 q-6 8 -10 12" fill="#9CC3D9" stroke="${OUT}" stroke-width="2" stroke-linejoin="round"/>
<path d="M16 34 q0 -10 8 -10 q8 0 8 10 q0 6 -8 6 q-8 0 -8 -6 z" fill="#BBD9E8" stroke="${OUT}" stroke-width="2"/>
<circle cx="24" cy="18" r="7" fill="#CFE6F2" stroke="${OUT}" stroke-width="2"/>
<path d="M20 12 l-3 -6 l6 3 z" fill="#8FA8B8" stroke="${OUT}" stroke-width="1.2"/>
<path d="M28 12 l3 -6 l-6 3 z" fill="#8FA8B8" stroke="${OUT}" stroke-width="1.2"/>
<circle cx="21" cy="18" r="1.8" fill="${OUT}"/><circle cx="27" cy="18" r="1.8" fill="${OUT}"/>
<path d="M32 40 q6 4 4 10" fill="none" stroke="#BBD9E8" stroke-width="3"/>`;

export function monsterSprite(type, cls = '') {
  const fn = M[type] || M.slime;
  return `<svg viewBox="0 0 48 48" class="spr spr-mon ${cls}" aria-hidden="true">${fn()}</svg>`;
}

/* ---------------- 아이콘 ---------------- */
const ICONS = {
  gold: `<circle cx="12" cy="12" r="8.2" fill="#F6D27A" stroke="#B98A2E" stroke-width="1.6"/><circle cx="12" cy="12" r="5" fill="none" stroke="#B98A2E" stroke-width="1.2" opacity="0.7"/><path d="M12 8.6 v6.8 M9.6 10.4 h4.8" stroke="#8A6218" stroke-width="1.4" stroke-linecap="round"/>`,
  crystal: `<path d="M12 3.2 L18.6 9.4 L16.2 19.6 L7.8 19.6 L5.4 9.4 Z" fill="#B7A8FF" stroke="#6B5BC4" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 3.2 L12 19.6 M5.4 9.4 L18.6 9.4" stroke="#6B5BC4" stroke-width="1.1" opacity="0.65"/>`,
  ticket: `<rect x="3.4" y="6.6" width="17.2" height="10.8" rx="2.4" fill="#FFE3B0" stroke="#B98A2E" stroke-width="1.5"/><path d="M8.2 6.8 v10.4" stroke="#B98A2E" stroke-width="1.2" stroke-dasharray="1.6 1.6"/><path d="M12.4 10.2 l1.4 2.4 l2.6 .4 l-1.9 1.9 l.5 2.6 l-2.6 -1.4 l-2.6 1.4 l.5 -2.6 l-1.9 -1.9 l2.6 -.4 z" fill="#E8A64B"/>`,
  token: `<circle cx="12" cy="12" r="8.4" fill="#E4D6FF" stroke="#7A66C9" stroke-width="1.6"/><circle cx="12" cy="12" r="5.4" fill="none" stroke="#7A66C9" stroke-width="1.2"/><path d="M12 8.4 l1 2.2 l2.4 .3 l-1.8 1.7 l.5 2.4 l-2.1 -1.2 l-2.1 1.2 l.5 -2.4 l-1.8 -1.7 l2.4 -.3 z" fill="#9B8CFF"/>`,
  power: `<path d="M13 2.6 L5.2 13.4 h5 l-1.8 8 L18.8 10.6 h-5.2 z" fill="#EFA96B" stroke="#A9652B" stroke-width="1.4" stroke-linejoin="round"/>`,
  lock: `<rect x="5.4" y="10.4" width="13.2" height="9.6" rx="2.2" fill="#E7E2EE" stroke="#6A6579" stroke-width="1.6"/><path d="M8.6 10.4 v-3 a3.4 3.4 0 0 1 6.8 0 v3" fill="none" stroke="#6A6579" stroke-width="1.6"/>`,
  check: `<path d="M5 12.6 l4.4 4.4 L19 6.8" fill="none" stroke="#57A97A" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  chevron: `<path d="M9 5.5 L16 12 L9 18.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  gear: `<circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2.8 v2.4 M12 18.8 v2.4 M2.8 12 h2.4 M18.8 12 h2.4 M5.5 5.5 l1.7 1.7 M16.8 16.8 l1.7 1.7 M18.5 5.5 l-1.7 1.7 M7.2 16.8 l-1.7 1.7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  star: `<path d="M12 3.4 l2.6 5.4 l5.9 .8 l-4.3 4.1 l1.1 5.8 L12 16.8 l-5.3 2.7 l1.1 -5.8 L3.5 9.6 l5.9 -.8 z" fill="#F6D27A" stroke="#B98A2E" stroke-width="1.2" stroke-linejoin="round"/>`,
  clock: `<circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7 v5.4 l3.4 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  x: `<path d="M6 6 L18 18 M18 6 L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`,
  heart: `<path d="M12 20 q-7.4 -4.6 -7.4 -9.6 a4.2 4.2 0 0 1 7.4 -2.8 a4.2 4.2 0 0 1 7.4 2.8 q0 5 -7.4 9.6 z" fill="#F0879F" stroke="#B9526C" stroke-width="1.2"/>`,
  sword: `<path d="M18.6 3.4 L20 4.8 L11 13.8 L9.6 12.4 z" fill="#C9D3E0" stroke="#59616E" stroke-width="1.2"/><path d="M6.4 14.4 l3.2 3.2 M4.4 19.6 l3.4 -3.4" stroke="#8A6B4A" stroke-width="2.2" stroke-linecap="round"/>`,
  cart: `<path d="M3.6 6.4 h2.4 l2 8.4 h9.6 l2.2 -6.4 h-11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="8.4" cy="18" r="1.6" fill="currentColor"/><circle cx="16" cy="18" r="1.6" fill="currentColor"/>`,
  book: `<path d="M5 4.6 h6.4 a2 2 0 0 1 2 2 v13 a2 2 0 0 0 -2 -1.4 h-6.4 z" fill="#EFEAF8" stroke="currentColor" stroke-width="1.6"/><path d="M19 4.6 h-6.4 a2 2 0 0 0 -2 2 v13 a2 2 0 0 1 2 -1.4 h6.4 z" fill="#F8F4FF" stroke="currentColor" stroke-width="1.6"/>`,
  flame: `<path d="M12 2.8 q4.4 4.4 4.4 8.2 a4.4 4.4 0 0 1 -8.8 0 q0 -2 1.6 -4 q.4 2 2 2.6 q-1.2 -3.4 .8 -6.8 z" fill="#F0A86B" stroke="#A9652B" stroke-width="1.3" stroke-linejoin="round"/>`,
  home: `<path d="M3.4 11.4 L12 4 L20.6 11.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.6 11 v8.4 h12.8 v-8.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><rect x="9.8" y="13.6" width="4.4" height="5.8" rx="1" fill="currentColor" opacity="0.85"/>`,
  sparkle: `<path d="M12 2.6 l1.9 5.6 l5.6 1.9 l-5.6 1.9 l-1.9 5.6 l-1.9 -5.6 l-5.6 -1.9 l5.6 -1.9 z" fill="#C3B8FF" stroke="#7A66C9" stroke-width="1.1" stroke-linejoin="round"/><circle cx="18.6" cy="18.4" r="1.4" fill="#F8B7C6"/>`,
};

export function icon(name, cls = '') {
  const body = ICONS[name] || ICONS.star;
  return `<svg viewBox="0 0 24 24" class="ic ${cls}" aria-hidden="true">${body}</svg>`;
}

/* ---------------- 동료 카드 아트 ---------------- */
export function fellowSilhouette(grade = 'R') {
  return `<svg viewBox="0 0 96 120" class="sil" aria-hidden="true">
    <ellipse cx="48" cy="112" rx="34" ry="5" fill="#4A4458" opacity="0.10"/>
    <circle cx="48" cy="40" r="19" fill="currentColor" opacity="0.30"/>
    <path d="M48 16 q10 -6 18 2 q4 8 -2 14 q-3 -10 -16 -12 q-6 0 -8 4 q-2 -6 8 -8 z" fill="currentColor" opacity="0.34"/>
    <path d="M22 108 q2 -38 26 -42 q24 4 26 42 z" fill="currentColor" opacity="0.24"/>
    <path d="M40 66 q8 6 16 0 l-2 12 q-6 4 -12 0 z" fill="currentColor" opacity="0.32"/>
  </svg>`;
}

export function summonPortal() {
  return `<svg viewBox="0 0 200 200" class="portal" aria-hidden="true">
    <defs>
      <radialGradient id="pg" cx="50%" cy="48%" r="50%">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="55%" stop-color="#EFE9FF"/>
        <stop offset="100%" stop-color="#D9CFFB"/>
      </radialGradient>
    </defs>
    <circle cx="100" cy="100" r="86" fill="url(#pg)" stroke="#C3B8FF" stroke-width="2"/>
    <circle cx="100" cy="100" r="70" fill="none" stroke="#B7A8FF" stroke-width="1.5" stroke-dasharray="5 7"/>
    <circle cx="100" cy="100" r="54" fill="none" stroke="#C9BFF0" stroke-width="1.5"/>
    <path d="M100 46 L124 100 L100 154 L76 100 Z" fill="#B7A8FF" opacity="0.35"/>
    <path d="M46 100 L100 76 L154 100 L100 124 Z" fill="#F0879F" opacity="0.22"/>
    <g fill="#FFF6C9" stroke="#E2B455" stroke-width="1.2">
      <path d="M100 30 l3.4 7 l7.6 1.1 l-5.5 5.3 l1.3 7.6 l-6.8 -3.6 l-6.8 3.6 l1.3 -7.6 l-5.5 -5.3 l7.6 -1.1 z"/>
    </g>
    <circle cx="100" cy="100" r="10" fill="#FFFFFF" opacity="0.9"/>
    <circle cx="100" cy="100" r="4" fill="#C3B8FF"/>
  </svg>`;
}
