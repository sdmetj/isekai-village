// 저장 · 불러오기 · 일일/주간 리셋 · 방치 보상 (v4: 백업 3슬롯 · 내보내기 메타 · 불러오기 요약)
import { SAVE_KEY, LEGACY_KEY, SAVE_VERSION, G, normalize, dayKey, weekKey } from './state.js?v=4.0.0-alpha';
import { GRAD_POINTS, GROW_PER_MIN } from '../data/domain.js?v=4.0.0-alpha';

export const BACKUP_KEYS = ['isekai_territory_save_bak0', 'isekai_territory_save_bak1', 'isekai_territory_save_bak2'];
const BACKUP_META = 'isekai_territory_backup_meta';
const BACKUP_INTERVAL = 6 * 3600 * 1000;   // 6시간마다 자동 스냅샷

const read = (key) => {
  try { return localStorage.getItem(key); } catch (e) { return null; }
};
const write = (key, val) => {
  try { localStorage.setItem(key, val); return true; } catch (e) { return false; }
};

/** 간단 체크섬(FNV-1a) — 손상된 내보내기 파일을 불러오기 전에 걸러낸다 */
export function checksum(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** 현재 저장본을 백업 링버퍼(bak0 ← bak1 ← bak2)로 밀어 넣는다 */
export function pushBackup(reason = 'auto') {
  const cur = read(SAVE_KEY);
  if (!cur) return false;
  const b1 = read(BACKUP_KEYS[1]);
  if (b1) write(BACKUP_KEYS[2], b1);
  const b0 = read(BACKUP_KEYS[0]);
  if (b0) write(BACKUP_KEYS[1], b0);
  write(BACKUP_KEYS[0], cur);
  write(BACKUP_META, JSON.stringify({ at: Date.now(), reason, size: cur.length }));
  return true;
}

export function backupInfo() {
  const meta = read(BACKUP_META);
  let at = 0, reason = '';
  try { const m = JSON.parse(meta || '{}'); at = m.at || 0; reason = m.reason || ''; } catch (e) { /* noop */ }
  const slots = BACKUP_KEYS.map((k) => {
    const raw = read(k);
    if (!raw) return { key: k, ok: false };
    try {
      const o = JSON.parse(raw);
      return { key: k, ok: true, at: o.lastSeen || 0, lord: o.lordName || '', territory: o.territory || '' };
    } catch (e) {
      return { key: k, ok: false };
    }
  });
  return { at, reason, slots };
}

/** 6시간에 한 번 자동 백업 (부팅 시 호출) */
export function maybeAutoBackup(now = Date.now()) {
  let last = 0;
  try { last = Number(JSON.parse(read(BACKUP_META) || '{}').at) || 0; } catch (e) { last = 0; }
  if (!last || now - last > BACKUP_INTERVAL) return pushBackup('interval');
  return false;
}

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
  const v2 = read(SAVE_KEY);
  if (v2) {
    try { return normalize(JSON.parse(v2)); } catch (e) { return null; }
  }
  const v1 = read(LEGACY_KEY);
  if (v1) {
    try {
      const s = normalize(JSON.parse(v1));
      if (s) {
        write(SAVE_KEY, JSON.stringify(s));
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
  } catch (e) { /* noop */ }
}

/* ---------------- 내보내기 / 불러오기 ---------------- */
export function exportPayload() {
  const save = G.s;
  const json = JSON.stringify(save);
  return {
    kind: 'isekai-territory-save',
    v: SAVE_VERSION,
    build: (window.__build || '').toString(),
    exportedAt: new Date().toISOString(),
    checksum: checksum(json),
    save,
  };
}

export function exportJSON() {
  const payload = exportPayload();
  const data = JSON.stringify(payload, null, 2);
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
  return payload;
}

/** 불러오기 전에 보여줄 요약 — 무엇을 덮어쓰는지 확인시킨다 */
export function importSummary(s) {
  const rank = !s.domain.king ? '영주' : (s.domain.rank === 'emperor' ? '황제' : '국왕');
  return {
    territory: s.territory || '(이름 없음)',
    lord: s.lordName || '',
    rank,
    castle: s.domain.castle ? 1 : 0,
    fellows: Object.keys(s.fellows || {}).length,
    stage: (s.progress && s.progress.stage) || 0,
    gold: Math.floor(s.gold || 0),
    v: s.v,
  };
}

/**
 * 파일 → { save, meta } 로 읽는다. 두 형식 모두 받는다.
 *  · v4 형식: { kind, v, build, exportedAt, checksum, save }
 *  · 예전 형식: 게임 상태 그대로
 * 체크섬이 안 맞으면 reject('checksum') — 기존 세이브는 건드리지 않는다.
 */
export function readJSONFile(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => {
      try {
        const obj = JSON.parse(String(fr.result));
        let saveRaw = obj;
        let meta = null;
        if (obj && obj.kind === 'isekai-territory-save' && obj.save) {
          meta = { v: obj.v, build: obj.build, exportedAt: obj.exportedAt, checksum: obj.checksum };
          if (obj.checksum && checksum(JSON.stringify(obj.save)) !== obj.checksum) {
            reject(new Error('checksum'));
            return;
          }
          saveRaw = obj.save;
        }
        const s = normalize(saveRaw);
        if (!s) reject(new Error('bad-save'));
        else resolve({ save: s, meta });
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
