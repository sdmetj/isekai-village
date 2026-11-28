// 저장 · 불러오기 · 내보내기/가져오기
import { SAVE_KEY, SAVE_VERSION, G, normalize, dayKey, weekKey } from './state.js';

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
  let raw = null;
  try {
    raw = localStorage.getItem(SAVE_KEY);
  } catch (e) {
    return null;
  }
  if (!raw) return null;
  try {
    const obj = JSON.parse(raw);
    if (!obj || obj.v !== SAVE_VERSION) {
      // 알 수 없는 버전은 보존해 두고 새로 시작
      try { localStorage.setItem(SAVE_KEY + '_backup_' + Date.now(), raw); } catch (e) {}
      return normalize(obj);
    }
    return normalize(obj);
  } catch (e) {
    return null;
  }
}

export function clearSaved() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
}

export function exportJSON() {
  const data = JSON.stringify(G.s, null, 2);
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `isekai-village-save-${stamp}.json`;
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

/** 일일/주간 리셋 */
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
    s.quests = { day: dk, prog: { clear: 0, dungeon: 0, summon: 0, upgrade: 0, level: 0 }, claimedIds: [], bonusClaimed: false };
    changed = true;
  }
  return changed;
}

/** 오프라인 방치 보상 계산 (12시간 상한) */
export function offlineReward(s, income, now = Date.now()) {
  const elapsed = Math.max(0, now - (s.lastSeen || now));
  const cap = 12 * 3600 * 1000;
  const use = Math.min(elapsed, cap);
  if (use < 60 * 1000) return null;
  const gold = Math.max(0, income * (use / 1000));
  const ticket = elapsed >= 2 * 3600 * 1000 ? 1 : 0;
  const crystal = elapsed >= 30 * 60 * 1000 ? 10 : 0;
  return { sec: Math.floor(use / 1000), gold, ticket, crystal, capped: elapsed > cap };
}
