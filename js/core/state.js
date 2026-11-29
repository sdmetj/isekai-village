// 게임 상태 — 생성 · 시간 키 · 마이그레이션 (v1·v2 저장도 이어서 쓸 수 있다)
import { FELLOWS } from '../data/fellows.js?v=3.2.0';

export const SAVE_KEY = 'isekai_territory_save_v2';
export const LEGACY_KEY = 'isekai_village_save_v1';
export const SAVE_VERSION = 3;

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

export function defaultTerritory(lang) {
  return lang === 'ja' ? '暁の領地' : '새벽빛 영지';
}

export function newState() {
  const now = Date.now();
  const lang = (navigator.language || 'ko').toLowerCase().startsWith('ja') ? 'ja' : 'ko';
  const s = {
    v: SAVE_VERSION,
    createdAt: now,
    lastSeen: now,
    lang,
    lordName: '',
    territory: '',
    gold: 2600,
    crystal: 80,
    ticket: 5,
    token: 0,
    crest: 0,
    potion: 0,
    potionAcc: 0,
    buildings: {},
    fellows: {},
    party: [],
    progress: { stage: 0 },
    dungeon: {
      mine: { day: dayKey(), used: 0 },
      golem: { day: dayKey(), used: 0, run: null },
      trial: { week: weekKey(), floor: 0, best: 0 },
    },
    boss: { week: weekKey(), used: 0, total: 0, claimed: [] },
    quests: { day: dayKey(), prog: { clear: 0, dungeon: 0, summon: 0, upgrade: 0, level: 0, conquest: 0, potion: 0 }, claimedIds: [], bonusClaimed: false },
    achieve: {},
    pity: 0,
    pendingOffline: null,
    stats: { summons: 0, upgrades: 0, lb: 0, stageClears: 0, dungeons: 0, bossAttacks: 0, offlineClaims: 0, conquests: 0, wars: 0, kings: 0 },
    flags: { seenIntro: false, ending: false, freeDay: '', scenes: {}, named: false },
    sound: { muted: false, bgm: 0.42, sfx: 0.7 },
    domain: {
      wall: false,
      castle: false,
      castleLv: 0,
      king: false,
      knightLv: 1,
      soldiers: 20,
      train: 1,
      students: [],
      nodes: {},
      tax: 0,
      kingdoms: {},
      campaigns: [],
      campSeq: 1,
      rank: '',
      haltUntil: 0,
    },
  };
  s.buildings.inn = { lv: 1, staff: 0, fellow: null };
  for (const f of FELLOWS) {
    if (f.unlock.type === 'start') s.fellows[f.id] = { lv: 1, lb: 0, shards: 0 };
  }
  s.party = ['ria', 'tomi', 'sera'];
  for (const n of ['n1', 'n2', 'n3', 'n4', 'n5', 'n6']) s.domain.nodes[n] = { owned: false, tries: 0 };
  return s;
}

/** 저장 데이터를 현재 스키마에 맞춰 보정 (v1·v2 → v3 포함) */
export function normalize(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!raw.buildings || typeof raw.buildings !== 'object') return null;
  const base = newState();
  const s = Object.assign(base, raw);
  s.v = SAVE_VERSION;

  s.buildings = {};
  for (const id of Object.keys(raw.buildings || {})) {
    const b = raw.buildings[id];
    if (!b || typeof b !== 'object') continue;
    s.buildings[id] = {
      lv: Math.max(0, Math.min(30, Math.floor(b.lv || 0))),
      staff: Math.max(0, Math.floor(b.staff || 0)),
      fellow: b.fellow || null,
    };
  }
  if (!s.buildings.inn || !s.buildings.inn.lv) s.buildings.inn = { lv: 1, staff: 0, fellow: null };

  s.fellows = Object.assign({}, base.fellows, raw.fellows || {});
  for (const id of Object.keys(s.fellows)) {
    const f = s.fellows[id];
    if (!f || typeof f !== 'object') { delete s.fellows[id]; continue; }
    s.fellows[id] = {
      lv: Math.max(1, Math.min(50, Math.floor(f.lv || 1))),
      lb: Math.max(0, Math.min(4, Math.floor(f.lb || 0))),
      shards: Math.max(0, Math.floor(f.shards || 0)),
      pt: Math.max(0, Math.min(9999, Math.floor(f.pt || 0))),
    };
  }

  s.progress = Object.assign({ stage: 0 }, raw.progress || {});
  s.progress.stage = Math.max(0, Math.min(80, Math.floor(Number(s.progress.stage) || 0)));
  s.dungeon = Object.assign(base.dungeon, raw.dungeon || {});
  s.dungeon.mine = Object.assign({ day: dayKey(), used: 0 }, (raw.dungeon || {}).mine || {});
  s.dungeon.golem = Object.assign({ day: dayKey(), used: 0, run: null }, (raw.dungeon || {}).golem || {});
  s.dungeon.trial = Object.assign({ week: weekKey(), floor: 0, best: 0 }, (raw.dungeon || {}).trial || {});
  s.boss = Object.assign({ week: weekKey(), used: 0, total: 0, claimed: [] }, raw.boss || {});
  if (!Array.isArray(s.boss.claimed)) s.boss.claimed = [];
  s.quests = Object.assign({ day: dayKey(), prog: { clear: 0, dungeon: 0, summon: 0, upgrade: 0, level: 0, conquest: 0, potion: 0 }, claimedIds: [], bonusClaimed: false }, raw.quests || {});
  if (!Array.isArray(s.quests.claimedIds)) s.quests.claimedIds = [];
  if (!s.quests.prog) s.quests.prog = { clear: 0, dungeon: 0, summon: 0, upgrade: 0, level: 0, conquest: 0, potion: 0 };
  s.achieve = Object.assign({}, raw.achieve || {});
  s.stats = Object.assign({ summons: 0, upgrades: 0, lb: 0, stageClears: 0, dungeons: 0, bossAttacks: 0, offlineClaims: 0, conquests: 0, wars: 0, kings: 0, potions: 0 }, raw.stats || {});
  s.flags = Object.assign({ seenIntro: false, ending: false, freeDay: '', scenes: {}, named: false }, raw.flags || {});
  s.flags.scenes = s.flags.scenes || {};
  s.sound = Object.assign({ muted: false, bgm: 0.42, sfx: 0.7 }, raw.sound || {});

  const rd = raw.domain || {};
  const d = Object.assign({
    wall: false, castle: false, castleLv: 0, king: false, knightLv: 1, soldiers: 20, train: 1,
    students: [], nodes: {}, tax: 0, kingdoms: {}, campaigns: [], campSeq: 1, rank: '', haltUntil: 0,
  }, rd);
  d.students = Array.isArray(d.students) ? d.students.filter((c) => c && c.id).map((c) => ({
    id: String(c.id),
    name: c.name || null,
    pts: Math.max(0, Math.min(100, Number(c.pts) || 0)),
    grad: !!c.grad,
    assigned: c.assigned || null,
    lastGrow: Number(c.lastGrow) || Date.now(),
  })) : [];
  d.students = d.students.slice(0, 12);
  d.nodes = Object.assign({}, d.nodes || {});
  for (const n of ['n1', 'n2', 'n3', 'n4', 'n5', 'n6']) {
    d.nodes[n] = Object.assign({ owned: false, tries: 0 }, d.nodes[n] || {});
  }
  d.knightLv = Math.max(1, Math.min(10, Math.floor(d.knightLv || 1)));
  d.soldiers = Math.max(0, Math.floor(d.soldiers || 0));
  d.train = Math.max(1, Math.min(30, Math.floor(d.train || 1)));
  d.wall = !!d.wall;
  d.castle = !!d.castle;
  // 구 세이브 호환: 이미 성을 세운 세이브는 성 레벨 1부터, 아니면 0
  d.castleLv = d.castle ? Math.max(1, Math.min(20, Math.floor(d.castleLv || 1))) : 0;
  // 국왕은 성이 있을 때만 유지
  d.king = !!(d.king && d.castle);
  // 황제 칭호(치트 미리보기)는 국왕일 때만 유지
  d.rank = (d.king && rd.rank === 'emperor') ? 'emperor' : '';
  d.kingdoms = Object.assign({}, d.kingdoms || {});
  d.campaigns = Array.isArray(d.campaigns)
    ? d.campaigns.filter((c) => c && c.id && c.kingdom).map((c) => ({
      id: String(c.id),
      kingdom: String(c.kingdom),
      startAt: Number(c.startAt) || Date.now(),
      arriveAt: Number(c.arriveAt) || Date.now(),
      endAt: Number(c.endAt) || Date.now(),
      power: Number(c.power) || 0,
      win: !!c.win,
      claimed: !!c.claimed,
    }))
    : [];
  d.campSeq = Math.max(1, Math.floor(d.campSeq || 1));
  d.haltUntil = Math.max(0, Number(d.haltUntil) || 0);
  s.domain = d;

  // 파티 — 보유 동료만, 최대 5명
  const ownedIds = Object.keys(s.fellows);
  let party = Array.isArray(raw.party) ? raw.party.filter((id) => ownedIds.includes(id)) : [];
  if (!party.length) {
    const ORDER = { UR: 4, SSR: 3, SR: 2, R: 1 };
    party = ownedIds
      .slice()
      .sort((a, b) => (ORDER[(FELLOWS.find((f) => f.id === b) || {}).grade] || 0) - (ORDER[(FELLOWS.find((f) => f.id === a) || {}).grade] || 0))
      .slice(0, 5);
  }
  s.party = party.slice(0, 5);

  s.lang = raw.lang === 'ja' ? 'ja' : 'ko';
  s.lordName = String(raw.lordName || '').slice(0, 16);
  s.territory = String(raw.territory || '').slice(0, 18);

  s.gold = Math.max(0, Number(s.gold) || 0);
  s.crystal = Math.max(0, Number(s.crystal) || 0);
  s.ticket = Math.max(0, Number(s.ticket) || 0);
  s.token = Math.max(0, Number(s.token) || 0);
  s.crest = Math.max(0, Number(s.crest) || 0);
  s.potion = Math.max(0, Number(s.potion) || 0);
  s.potionAcc = Math.max(0, Number(s.potionAcc) || 0);
  s.pity = Math.max(0, Math.min(79, Number(s.pity) || 0));
  if (!s.pendingOffline || typeof s.pendingOffline !== 'object') s.pendingOffline = null;
  return s;
}

export function touch() {
  if (G.s) G.s.lastSeen = Date.now();
  G.dirty = true;
}
