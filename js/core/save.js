// 저장 · 불러오기 · 일일/주간 리셋 · 방치 보상
import { SAVE_KEY, LEGACY_KEY, G, normalize, dayKey, weekKey } from './state.js?v=3.0.11';
import { GRAD_POINTS, GROW_PER_MIN } from '../data/domain.js?v=3.0.11';

export function saveNow() {
  if (!G.s) return false;
  try {
    G.s.lastSeen = Date.now();
    localStorage.setItem(SAVE_KEY, JSON.stringify(G.s));
    G.lastSave = Date.now();
    G.dirty = false;
    return true;
  } catch (e) {
    return false;
  }
}

export function loadSaved() {
  const read = (key) => {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  };
  const v2 = read(SAVE_KEY);
  if (v2) {
    try { return normalize(JSON.parse(v2)); } catch (e) { return null; }
  }
  const v1 = read(LEGACY_KEY);
  if (v1) {
    try {
      const s = normalize(JSON.parse(v1));
      if (s) {
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) {}
      }
      return s;
    } catch (e) { return null; }
  }
  return null;
}

export function clearSaved() {
  try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(LEGACY_KEY);
  } catch (e) {}
}

export function exportJSON() {
  const data = JSON.stringify(G.s, null, 2);
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `isekai-territory-save-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function readJSONFile(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const obj = JSON.parse(String(fr.result));
        const s = normalize(obj);
        if (!s) reject(new Error('bad-save'));
        else resolve(s);
      } catch (e) { reject(e); }
    };
    fr.onerror = () => reject(new Error('read-fail'));
    fr.readAsText(file);
  });
}

/** 일일/주간 리셋 + 학교 아이 성장 */
export function refreshTimers(s) {
  const now = new Date();
  const dk = dayKey(now);
  const wk = weekKey(now);
  let changed = false;
  if (s.dungeon.mine.day !== dk) { s.dungeon.mine = { day: dk, used: 0 }; changed = true; }
  if (s.dungeon.golem.day !== dk) { s.dungeon.golem.day = dk; s.dungeon.golem.used = 0; changed = true; }
  if (s.dungeon.trial.week !== wk) { s.dungeon.trial.week = wk; s.dungeon.trial.floor = 0; changed = true; }
  if (s.boss.week !== wk) { s.boss = { week: wk, used: 0, total: 0, claimed: [] }; changed = true; }
  if (s.quests.day !== dk) {
    s.quests = { day: dk, prog: { clear: 0, dungeon: 0, summon: 0, upgrade: 0, level: 0, conquest: 0, potion: 0 }, claimedIds: [], bonusClaimed: false };
    changed = true;
  }
  // 학교 아이들은 시간이 지나면 자란다 (방치 중에도)
  const now2 = Date.now();
  for (const c of s.domain.students || []) {
    if (c.grad) continue;
    const mins = Math.max(0, (now2 - (c.lastGrow || now2)) / 60000);
    if (mins <= 0) continue;
    c.lastGrow = now2;
    const before = c.pts || 0;
    c.pts = Math.min(GRAD_POINTS, before + mins * GROW_PER_MIN);
    changed = true;
    if (c.pts >= GRAD_POINTS && before < GRAD_POINTS) {
      c.grad = true;
      s.domain.newGrad = (s.domain.newGrad || 0) + 1;
    }
  }
  return changed;
}

/** 오프라인 방치 보상 계산 (12시간 상한) */
export function offlineReward(s, income, now = Date.now(), potionRate = 0) {
  const elapsed = Math.max(0, now - (s.lastSeen || now));
  const cap = 12 * 3600 * 1000;
  const use = Math.min(elapsed, cap);
  if (use < 60 * 1000) return null;
  const gold = Math.max(0, income * (use / 1000));
  const ticket = elapsed >= 2 * 3600 * 1000 ? 1 : 0;
  const crystal = elapsed >= 30 * 60 * 1000 ? 10 : 0;
  const potions = Math.floor(potionRate * (use / 60000));
  return { sec: Math.floor(use / 1000), gold, ticket, crystal, potions, capped: elapsed > cap };
}
