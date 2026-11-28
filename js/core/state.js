// 게임 상태 — 생성 · 시간 키 · 마이그레이션
import { FELLOWS } from '../data/fellows.js';

export const SAVE_KEY = 'isekai_village_save_v1';
export const SAVE_VERSION = 1;

export const G = { s: null, lastSave: 0, dirty: false };

const pad = (n) => String(n).padStart(2, '0');

export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function weekKey(d = new Date()) {
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = (t.getDay() + 6) % 7; // 월=0
  t.setDate(t.getDate() - day);
  return dayKey(t);
}

export function newState() {
  const now = Date.now();
  const s = {
    v: SAVE_VERSION,
    createdAt: now,
    lastSeen: now,
    lang: (navigator.language || 'ko').toLowerCase().startsWith('ja') ? 'ja' : 'ko',
    gold: 800,
    crystal: 60,
    ticket: 5,
    token: 0,
    buildings: {},
    fellows: {},
    progress: { stage: 0 },
    dungeon: {
      mine: { day: dayKey(), used: 0 },
      golem: { day: dayKey(), used: 0, run: null },
      trial: { week: weekKey(), floor: 0, best: 0 },
    },
    boss: { week: weekKey(), used: 0, total: 0, claimed: [] },
    quests: { day: dayKey(), prog: { clear: 0, dungeon: 0, summon: 0, upgrade: 0, level: 0 }, claimedIds: [], bonusClaimed: false },
    achieve: {},
    pity: 0,
    pendingOffline: null,
    stats: { summons: 0, upgrades: 0, lb: 0, stageClears: 0, dungeons: 0, bossAttacks: 0, offlineClaims: 0 },
    flags: { seenIntro: false, ending: false, freeDay: '', scenes: {} },
  };
  s.buildings.inn = { lv: 1, staff: 0, fellow: null };
  for (const f of FELLOWS) {
    if (f.unlock.type === 'start') s.fellows[f.id] = { lv: 1, lb: 0, shards: 0 };
  }
  return s;
}

/** 저장 데이터를 현재 스키마에 맞춰 보정 */
export function normalize(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!raw.buildings || typeof raw.buildings !== 'object') return null;
  const base = newState();
  const s = Object.assign(base, raw);
  s.v = SAVE_VERSION;
  s.buildings = Object.assign({}, raw.buildings);
  s.fellows = Object.assign({}, base.fellows, raw.fellows || {});
  s.progress = Object.assign({ stage: 0 }, raw.progress || {});
  s.dungeon = Object.assign(base.dungeon, raw.dungeon || {});
  s.dungeon.mine = Object.assign({ day: dayKey(), used: 0 }, (raw.dungeon || {}).mine || {});
  s.dungeon.golem = Object.assign({ day: dayKey(), used: 0, run: null }, (raw.dungeon || {}).golem || {});
  s.dungeon.trial = Object.assign({ week: weekKey(), floor: 0, best: 0 }, (raw.dungeon || {}).trial || {});
  s.boss = Object.assign({ week: weekKey(), used: 0, total: 0, claimed: [] }, raw.boss || {});
  s.quests = Object.assign({ day: dayKey(), prog: { clear: 0, dungeon: 0, summon: 0, upgrade: 0, level: 0 }, claimedIds: [], bonusClaimed: false }, raw.quests || {});
  if (!Array.isArray(s.quests.claimedIds)) s.quests.claimedIds = [];
  if (!s.quests.prog) s.quests.prog = { clear: 0, dungeon: 0, summon: 0, upgrade: 0, level: 0 };
  s.achieve = Object.assign({}, raw.achieve || {});
  s.stats = Object.assign({ summons: 0, upgrades: 0, lb: 0, stageClears: 0, dungeons: 0, bossAttacks: 0, offlineClaims: 0 }, raw.stats || {});
  s.flags = Object.assign({ seenIntro: false, ending: false, freeDay: '', scenes: {} }, raw.flags || {});
  s.lang = raw.lang === 'ja' ? 'ja' : 'ko';
  if (!s.buildings.inn || !s.buildings.inn.lv) s.buildings.inn = { lv: 1, staff: 0, fellow: null };
  for (const id of Object.keys(s.fellows)) {
    const f = s.fellows[id];
    if (!f || typeof f !== 'object') { delete s.fellows[id]; continue; }
    f.lv = Math.max(1, Math.min(50, Math.floor(f.lv || 1)));
    f.lb = Math.max(0, Math.min(4, Math.floor(f.lb || 0)));
    f.shards = Math.max(0, Math.floor(f.shards || 0));
  }
  s.gold = Math.max(0, Number(s.gold) || 0);
  s.crystal = Math.max(0, Number(s.crystal) || 0);
  s.ticket = Math.max(0, Number(s.ticket) || 0);
  s.token = Math.max(0, Number(s.token) || 0);
  s.pity = Math.max(0, Math.min(79, Number(s.pity) || 0));
  if (!s.pendingOffline || typeof s.pendingOffline !== 'object') s.pendingOffline = null;
  return s;
}

export function touch() {
  if (G.s) G.s.lastSeen = Date.now();
  G.dirty = true;
}
