// 게임 상태 — 생성 · 시간 키 · 마이그레이션 (v1·v2 저장도 이어서 쓸 수 있다)
import { FELLOWS } from '../data/fellows.js?v=5.0';

export const SAVE_KEY = 'isekai_territory_save_v2';
export const LEGACY_KEY = 'isekai_village_save_v1';
export const SAVE_VERSION = 4;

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

/** V4 스키마 골격 — 4C(파견·인연·호감도) · 4D(정치·시장·연구·유물·상점·심연·반란)가 채운 자리 */
export function defaultV4() {
  return {
    schema: 4,
    memo: '',                       // 마이그레이션 메모(첫 v4 전환 시각 등)
    policy: {
      slots: [], sentiment: 60, petitionsDay: '', petitionsDone: [], list: [],
      lastSwap: '', tickAt: 0, day: '', taxPenaltyUntil: 0, bonus: { market: 0, army: 0 },
    },
    market: { goods: {}, active: '', leg: null, lastTick: 0, done: 0, profit: 0 },
    research: { nodes: {}, running: null },
    relics: { slots: { crown: null, seal: null, chalice: null, ring: null }, owned: {}, mats: 0 },
    rebel: { nextAt: 0, lastAt: 0, wins: 0, losses: 0, pending: null },
    // 4C: 파견 3팀 — 팀 슬롯은 항상 3칸(잠금은 teamCap으로 판단). done = 누적 완료(해금 조건)
    dispatch: { teams: [null, null, null], day: '', done: 0, seq: 0 },
    bonds: { pairs: {}, marks: {}, affMarks: {} },
    affection: {},
    store: { day: '', week: '', bought: {}, gifts: 0, foodUntil: 0 },
    abyss: { floor: 0, best: 0, week: '' },
    briefing: { lastSeenAt: 0, lastEvents: [] },
  };
}

/** 파견 팀 한 칸 보정 — 잘못된 값은 빈 칸으로 되돌린다(멱등) */
function cleanTeam(t) {
  if (!t || typeof t !== 'object' || !t.mission) return null;
  const members = Array.isArray(t.members) ? t.members.filter((x) => typeof x === 'string').slice(0, 3) : [];
  return {
    mission: String(t.mission),
    members,
    startAt: Number(t.startAt) || 0,
    endAt: Number(t.endAt) || 0,
    claimed: !!t.claimed,
    great: !!t.great,
  };
}

/** v4 골격 보정 — 빠진 키만 채운다(두 번 돌려도 결과가 같다) */
export function normalizeV4(raw) {
  const base = defaultV4();
  const src = (raw && typeof raw === 'object') ? raw : {};
  const out = Object.assign({}, base, src);
  out.schema = 4;
  out.memo = typeof src.memo === 'string' ? src.memo : '';
  out.policy = Object.assign({}, base.policy, src.policy || {});
  out.policy.bonus = Object.assign({}, base.policy.bonus, (src.policy || {}).bonus || {});
  out.market = Object.assign({}, base.market, src.market || {});
  out.research = Object.assign({}, base.research, src.research || {});
  out.relics = Object.assign({}, base.relics, src.relics || {});
  out.relics.slots = Object.assign({}, base.relics.slots, (src.relics || {}).slots || {});
  out.relics.owned = Object.assign({}, (src.relics || {}).owned || {});
  out.rebel = Object.assign({}, base.rebel, src.rebel || {});
  out.dispatch = Object.assign({}, base.dispatch, src.dispatch || {});
  const teamsRaw = Array.isArray(out.dispatch.teams) ? out.dispatch.teams : [];
  out.dispatch.teams = [0, 1, 2].map((i) => cleanTeam(teamsRaw[i]));
  out.dispatch.done = Math.max(0, Math.floor(Number(out.dispatch.done) || 0));
  out.dispatch.seq = Math.max(0, Math.floor(Number(out.dispatch.seq) || 0));
  out.bonds = Object.assign({}, base.bonds, src.bonds || {});
  out.affection = Object.assign({}, src.affection && typeof src.affection === 'object' ? src.affection : {});
  out.store = Object.assign({}, base.store, src.store || {});
  out.abyss = Object.assign({}, base.abyss, src.abyss || {});
  out.briefing = Object.assign({}, base.briefing, src.briefing || {});
  if (!Array.isArray(out.policy.slots)) out.policy.slots = [];
  if (!Array.isArray(out.policy.petitionsDone)) out.policy.petitionsDone = [];
  if (!Array.isArray(out.policy.list)) out.policy.list = [];
  if (!Number.isFinite(Number(out.policy.sentiment))) out.policy.sentiment = 60;
  if (!out.market.goods || typeof out.market.goods !== 'object') out.market.goods = {};
  if (!out.store || typeof out.store !== 'object') out.store = base.store;
  if (!out.store.bought || typeof out.store.bought !== 'object') out.store.bought = {};
  if (!Number.isFinite(Number(out.store.gifts))) out.store.gifts = 0;
  if (!Number.isFinite(Number(out.store.foodUntil))) out.store.foodUntil = 0;
  if (!out.rebel.pending || typeof out.rebel.pending !== 'object') out.rebel.pending = null;
  if (!Array.isArray(out.market.routes)) out.market.routes = [];
  if (!Array.isArray(out.dispatch.teams)) out.dispatch.teams = [];
  if (!Array.isArray(out.briefing.lastEvents)) out.briefing.lastEvents = [];
  out.research.nodes = Object.assign({}, out.research.nodes || {});
  out.market.goods = Object.assign({}, out.market.goods || {});
  out.bonds.pairs = Object.assign({}, out.bonds.pairs || {});
  out.bonds.marks = Object.assign({}, out.bonds.marks || {});
  out.bonds.affMarks = Object.assign({}, out.bonds.affMarks || {});
  return out;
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
    // 천장은 등급별로 따로 센다 (4B): UR 80 · SSR 20
    pityUR: 0,
    pitySSR: 0,
    // 위시리스트 — UR 1 + SSR 2, 언제든 무료 변경
    wish: { ur: '', ssr: [] },
    // 제국 금화 — 각성 승급 재화 (황제 단계 상점·정치가 더 채운다)
    imperial: 0,
    pendingOffline: null,
    // v5.0 완결판 — 회차(뉴게임+)와 그 기록. 1회차가 기본값이고 기존 세이브는 그대로 1회차로 읽힌다.
    cycle: 1,
    endgame: { clears: 0, lastCycle: 0, lastAt: 0, bestPower: 0, pending: false },
    stats: { summons: 0, upgrades: 0, lb: 0, aw: 0, stageClears: 0, dungeons: 0, bossAttacks: 0, offlineClaims: 0, conquests: 0, wars: 0, kings: 0 },
    flags: { seenIntro: false, ending: false, freeDay: '', scenes: {}, named: false },
    sound: { muted: false, bgm: 0.42, sfx: 0.7 },
    // V4 골격 — 4C(파견·조수·호감도)는 채워졌고 4D(정치·시장·연구·유물·상점·심연)가 남았다.
    // 마이그레이션은 '추가형': 기존 값은 절대 바꾸지 않고 빠진 키만 기본값으로 채운다(멱등).
    v4: defaultV4(),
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
  s.buildings.inn = { lv: 1, staff: 0, fellow: null, assist: null };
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
      // 4C-1 내정 조수 — 건물마다 한 칸. 주임과 다른 사람만 들어간다.
      assist: (b.assist && b.assist !== b.fellow) ? String(b.assist) : null,
    };
  }
  if (!s.buildings.inn || !s.buildings.inn.lv) s.buildings.inn = { lv: 1, staff: 0, fellow: null, assist: null };

  s.fellows = Object.assign({}, base.fellows, raw.fellows || {});
  for (const id of Object.keys(s.fellows)) {
    const f = s.fellows[id];
    if (!f || typeof f !== 'object') { delete s.fellows[id]; continue; }
    s.fellows[id] = {
      lv: Math.max(1, Math.min(50, Math.floor(f.lv || 1))),
      lb: Math.max(0, Math.min(4, Math.floor(f.lb || 0))),
      aw: Math.max(0, Math.min(6, Math.floor(f.aw || 0))),
      shards: Math.max(0, Math.floor(f.shards || 0)),
      pt: Math.max(0, Math.min(9999, Math.floor(f.pt || 0))),
      // 4C-4 호감도 0~10 — 동료 자신에게 붙여 전투력·배치 보너스가 바로 읽게 한다
      aff: Math.max(0, Math.min(10, Math.floor(f.aff || 0))),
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

  // v4 — 첫 진입이면 전환 시각을 남긴다(멱등: 두 번째 실행은 아무것도 바꾸지 않는다)
  s.v4 = normalizeV4(raw.v4);
  if (!s.v4.memo) s.v4.memo = `migrated:${Date.now()}`;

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
  // 천장 분리 — 구 세이브의 pity 하나는 UR 천장으로 이어받는다(멱등)
  const legacyPity = raw.pityUR != null ? raw.pityUR : raw.pity;
  s.pityUR = Math.max(0, Math.min(79, Math.floor(Number(legacyPity) || 0)));
  s.pitySSR = Math.max(0, Math.min(19, Math.floor(Number(raw.pitySSR) || 0)));
  delete s.pity;
  const wRaw = (raw.wish && typeof raw.wish === 'object') ? raw.wish : {};
  const ssrWish = Array.isArray(wRaw.ssr) ? wRaw.ssr.filter((x) => typeof x === 'string').slice(0, 2) : [];
  s.wish = { ur: typeof wRaw.ur === 'string' ? wRaw.ur : '', ssr: ssrWish };
  s.imperial = Math.max(0, Math.floor(Number(raw.imperial) || 0));
  if (!s.pendingOffline || typeof s.pendingOffline !== 'object') s.pendingOffline = null;

  // v5.0 — 회차·엔딩 기록(추가형). 80스테이지를 이미 깬 옛 세이브는 1회 통일 기록을 가진 것으로 읽는다.
  s.cycle = Math.max(1, Math.min(99, Math.floor(Number(raw.cycle) || 1)));
  s.endgame = Object.assign({ clears: 0, lastCycle: 0, lastAt: 0, bestPower: 0, pending: false }, raw.endgame || {});
  s.endgame.clears = Math.max(0, Math.floor(Number(s.endgame.clears) || 0));
  s.endgame.bestPower = Math.max(0, Math.floor(Number(s.endgame.bestPower) || 0));
  s.endgame.lastAt = Math.max(0, Number(s.endgame.lastAt) || 0);
  s.endgame.lastCycle = Math.max(0, Math.min(s.cycle, Math.floor(Number(s.endgame.lastCycle) || 0)));
  if (s.endgame.clears > 0 && !s.endgame.lastCycle) s.endgame.lastCycle = 1;
  s.endgame.pending = !!s.endgame.pending;
  if (!s.endgame.clears && s.progress.stage >= 80) {
    s.endgame.clears = 1;
    s.endgame.lastCycle = s.cycle;
    s.endgame.lastAt = Number(raw.lastSeen) || Date.now();
  }
  return s;
}

export function touch() {
  if (G.s) G.s.lastSeen = Date.now();
  G.dirty = true;
}
