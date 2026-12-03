// [영지 정보] — 계급·성 / 기사단 / 학교(수강생·졸업생 관리) / 영토(병사·점령전) / 대륙(국왕)
import { CASTLE, BUILDING_BY_ID, BUILDINGS, ELEMENT_META } from '../data/buildings.js?v=4.2.1';
import {
  RANKS, FUTURE_RANKS, NODES, KNIGHT_MAX, knightCost, knightPowerBonus, knightArmyBonus,
  knightIncomeBonus, SCHOOL_MAX_STUDENTS, SCHOOL_TOTAL, enrollCost, soldierCap, GRAD_POINTS,
  gradIncomeBonus, GRAD_BONUS, CASTLE_MAX_LV, castleCost, castleIncomeBonus, KING_REQ,
} from '../data/domain.js?v=4.2.1';
import { KINGDOMS, kingdomBonus } from '../data/kingdom.js?v=4.2.1';
import * as B from '../core/balance.js?v=4.2.1';
import * as A from '../core/actions.js?v=4.2.1';
import { G } from '../core/state.js?v=4.2.1';
import {
  t, L, fmt, fmtInt, fmtTime, icon, act, esc, UIState, openModal, closeModal, openSheet, closeSheet,
  toast, bar, refreshUI, confirmBox, contribBar, contribRows, elemChip, ACT,
} from './common.js?v=4.2.1';
import { residentCount, showQuests, showAchievements } from './map.js?v=4.2.1';
import { buildingImg, rankEmblem, chibiImg } from './sprites.js?v=4.2.1';
import { startWar, isWarOpen } from './war.js?v=4.2.1';
import { KINGDOM_BY_ID } from '../data/kingdom.js?v=4.2.1';
import { FELLOWS, FELLOW_BY_ID } from '../data/fellows.js?v=4.2.1';
import { TAG_LABEL, TEAM_SIZE } from '../data/dispatch.js?v=4.2.1';
import { saveNow } from '../core/save.js?v=4.2.1';
import { sfx } from '../audio.js?v=4.2.1';
import { empireHTML } from './empire.js?v=4.2.1';

const s = () => G.s;
/** 마이너스 금액 — 0에 가까우면 그냥 0 */
const neg = (v) => (Math.abs(v) < 0.05 ? '0' : '-' + fmt(Math.abs(v)));

const TABS = ['rank', 'knight', 'school', 'territory', 'dispatch', 'kingdom', 'empire'];
/** 황제 탭은 국왕이 된 뒤에 보인다(즉위 전에는 계급 탭의 즉위 카드가 안내) */
function visibleTabs(st) {
  return TABS.filter((id) => id !== 'empire' || (st && st.domain && st.domain.king));
}

const TAB_LABEL = {
  rank: { ko: '계급', ja: '階級' },
  knight: { ko: '기사단', ja: '騎士団' },
  school: { ko: '학교', ja: '学校' },
  territory: { ko: '영토', ja: '領土' },
  dispatch: { ko: '파견', ja: '派遣' },
  kingdom: { ko: '대륙', ja: '大陸' },
  empire: { ko: '황제', ja: '皇帝' },
};

const TAB_ICON = { rank: 'crown', knight: 'sword', school: 'book', territory: 'flag', dispatch: 'users', kingdom: 'globe', empire: 'star' };

export function openDomain(tab) {
  UIState.kingdomSheet = null;
  const tabs = visibleTabs(s());
  const next = tabs.includes(tab) ? tab : (tabs.includes(UIState.domainTab) ? UIState.domainTab : 'rank');
  UIState.domainTab = next;
  if (next === 'kingdom') setTimeout(() => checkSiegeAutoOpen(), 60);
  const node = openModal({
    title: '',
    cls: 'modal-domain',
    bare: true,
    body: `<div class="domain" id="domain-body">${domainHTML()}</div>`,
    dismissible: true,
  });
  return node;
}

function checkRow(ok, label, now, need) {
  return `<div class="chk ${ok ? 'ok' : ''}">
    <span class="chk-mark">${ok ? icon('check') : ''}</span>
    <span class="chk-label">${label}</span>
    ${need != null ? `<span class="chk-num">${fmtInt(now)}/${fmtInt(need)}</span>` : ''}
  </div>`;
}

/** 속성 칩 — 적 속성·편성 속성을 색점으로 표시 */

/* ---------------- 수익 분해 (P0-1) ---------------- */
function incomeCard() {
  const st = s();
  if (!st) return '';
  const inc = B.incomeMods(st);
  const floor = inc.gross * 0.005;
  const top = inc.rows.filter((r) => r.amt > floor).sort((a, b) => b.amt - a.amt).slice(0, 4);
  return `<div class="inc-card" data-act="openIncome" role="button" tabindex="0">
    <div class="ic-head">
      <span>${icon('gold')} ${esc(t('mods.gross'))}</span>
      <b>${fmt(inc.gross)}<small>${t('common.perSec')}</small></b>
    </div>
    ${contribBar(inc.rows, inc.gross)}
    <div class="ic-rows">${contribRows(top, 'mods')}</div>
    <div class="ic-foot">
      <span>${esc(t('mods.upkeep'))} <b class="neg">${neg(inc.upkeep.cost)}</b></span>
      <span class="dot">·</span>
      <span>${esc(t('mods.feed', { n: Math.round(inc.upkeep.feed * 100) }))}</span>
      <span class="ic-more">${esc(t('mods.seeAll'))} ${icon('chevron')}</span>
    </div>
  </div>`;
}

/** 수익 분해 상세 — HUD 수익 배지·영지정보에서 연다 */
export function openIncomeSheet() {
  const st = s();
  const inc = B.incomeMods(st);
  const up = inc.upkeep;
  const body = `
    <div class="inc-sheet">
      <div class="is-head">
        <div class="is-label">${esc(t('mods.net'))}</div>
        <div class="is-value">${icon('gold')}<b>${fmt(inc.net)}</b><small>${t('common.perSec')}</small></div>
        <div class="is-gross">${esc(t('mods.gross'))} ${fmt(inc.gross)} · ${esc(t('mods.upkeep'))} ${neg(up.cost)}</div>
      </div>
      ${contribBar(inc.rows, inc.gross)}
      <div class="is-rows">${contribRows(inc.rows, 'mods', { minAmt: 0.05 })}</div>
      <div class="sec-label mt">${icon('soldier')} ${esc(t('mods.upkeep'))}</div>
      <div class="is-rows up-rows">
        <div class="ct-row"><span>${esc(t('mods.foodNeed'))}</span><b>${fmtInt(up.need)}</b></div>
        <div class="ct-row"><span>${esc(t('mods.foodSupply'))}</span><b>${fmtInt(up.supply)}</b></div>
        <div class="ct-row up"><span>${esc(t('mods.feedLabel'))}</span><b>${Math.round(up.feed * 100)}%</b></div>
        <div class="ct-row"><span>${esc(t('mods.upkeep'))}${up.capped ? ` <i class="ct-pct">${esc(t('mods.cap'))}</i>` : ''}</span><b>${neg(up.cost)}</b></div>
        <div class="ct-row"><span>${esc(t('mods.trainState'))}</span><b class="${up.halt ? 'neg' : 'pos'}">${esc(up.halt ? t('mods.haltShort') : t('mods.trainOk'))}</b></div>
      </div>
      <p class="is-note">${esc(t('mods.upkeepNote'))}</p>
      ${up.halt ? `<p class="is-warn">${esc(t('mods.halt'))}</p>` : ''}
      <button class="btn btn-ghost wide" data-close="sheet">${esc(t('common.close'))}</button>
    </div>`;
  openSheet(body, 'sheet-income');
  sfx('open');
}

function domainHTML() {
  const st = s();
  const tabs = visibleTabs(st);
  const tab = tabs.includes(UIState.domainTab) ? UIState.domainTab : 'rank';
  const rank = B.rankOf(st);
  const tier = B.rankTier(st);
  return `
    <div class="dom-head">
      <div class="dom-emblem">${rankEmblem(tier)}</div>
      <div class="dom-id">
        <div class="dom-rank">${esc(L(rank.name))}</div>
        <div class="dom-name">${esc(st.territory || L({ ko: '새벽빛 영지', ja: '暁の領地' }))}</div>
        <div class="dom-lord">${esc(st.lordName || L({ ko: '영주', ja: '領主' }))}</div>
      </div>
      <button class="dom-cheat" data-act="openCheat" aria-label="${esc(t('cheat.title'))}">🧪 <span>${esc(t('cheat.open'))}</span></button>
      <button class="icon-btn dom-x" data-close="modal" aria-label="${t('common.close')}">${icon('x')}</button>
    </div>
    <div class="dom-tabs">
      ${tabs.map((id) => `<button class="dom-tab ${tab === id ? 'on' : ''}" data-act="domTab" data-tab="${id}">
        ${icon(TAB_ICON[id])}
        <span>${esc(L(TAB_LABEL[id]))}</span>
      </button>`).join('')}
    </div>
    <div class="dom-body">
      ${tab === 'rank' ? rankTab()
        : tab === 'knight' ? knightTab()
          : tab === 'school' ? schoolTab()
            : tab === 'territory' ? territoryTab()
              : tab === 'dispatch' ? dispatchTab()
                : tab === 'empire' ? empireHTML(UIState.empireSub) : kingdomTab()}
    </div>`;
}

/* ---------------- 계급 ---------------- */
function rankTab() {
  const st = s();
  const tier = B.rankTier(st);
  const checks = B.promoteChecks(st);
  const allOk = checks.every((c) => c.ok);
  const wall = A.wallStatus();
  const ci = A.castleUpgradeInfo();
  const king = A.kingStatus();

  const wallCard = st.domain.wall
    ? `<div class="build-card done">
        <div class="bc-art">${buildingImg('wall')}</div>
        <div class="bc-body"><div class="bc-title">${esc(L(CASTLE.wall.name))} · ${esc(t('dom.built'))}</div>
        <p class="bc-desc">${esc(L(CASTLE.wall.desc))}</p></div>
        <span class="bc-check">${icon('check')}</span>
      </div>`
    : `<div class="build-card">
        <div class="bc-art">${buildingImg('wall')}</div>
        <div class="bc-body">
          <div class="bc-title">${esc(L(CASTLE.wall.name))}</div>
          <p class="bc-desc">${esc(L(CASTLE.wall.desc))}</p>
          <div class="bc-cost">${icon('gold')}${fmtInt(CASTLE.wall.cost.gold)} G<span class="dot">·</span>${icon('crystal')}${fmtInt(CASTLE.wall.cost.crystal)}</div>
          <div class="bc-checks">
            ${checkRow(wall.checks.buildings.ok, t('dom.buildings', { a: wall.checks.buildings.now, b: wall.checks.buildings.need }))}
            ${checkRow(wall.checks.minLv.ok, t('dom.minLv', { n: wall.checks.minLv.need }), wall.checks.minLv.now, wall.checks.minLv.need)}
          </div>
        </div>
        <button class="btn btn-primary sm bc-btn ${wall.reqOk && st.gold >= CASTLE.wall.cost.gold && st.crystal >= CASTLE.wall.cost.crystal ? '' : 'is-disabled'}" data-act="buildWall">${esc(t('dom.build'))}</button>
      </div>`;

  const castleCard = st.domain.castle
    ? `<div class="build-card done">
        <div class="bc-art">${buildingImg('castle')}</div>
        <div class="bc-body"><div class="bc-title">${esc(L(CASTLE.castle.name))} · ${esc(t('dom.built'))}</div>
        <p class="bc-desc">${esc(L(CASTLE.castle.desc))}</p></div>
        <span class="bc-check">${icon('check')}</span>
      </div>`
    : st.domain.wall
      ? `<div class="build-card">
          <div class="bc-art">${buildingImg('castle')}</div>
          <div class="bc-body">
            <div class="bc-title">${esc(L(CASTLE.castle.name))} <span class="promo-tag">${esc(L({ ko: '승급', ja: '昇格' }))}</span></div>
            <p class="bc-desc">${esc(L(CASTLE.castle.desc))}</p>
            <div class="bc-cost">${icon('gold')}${fmtInt(CASTLE.castle.cost.gold)} G<span class="dot">·</span>${icon('crystal')}${fmtInt(CASTLE.castle.cost.crystal)}</div>
          </div>
          <button class="btn btn-primary sm bc-btn ${st.gold >= CASTLE.castle.cost.gold && st.crystal >= CASTLE.castle.cost.crystal ? '' : 'is-disabled'}" data-act="buildCastle">${esc(t('dom.promote'))}</button>
        </div>`
      : `<div class="build-card locked">
          <div class="bc-art dim">${buildingImg('castle')}</div>
          <div class="bc-body"><div class="bc-title">${esc(L(CASTLE.castle.name))}</div>
          <p class="bc-desc">${esc(t('dom.castleOnly'))}</p></div>
          <span class="bc-lock">${icon('lock')}</span>
        </div>`;

  const castleLvCard = st.domain.castle
    ? `<div class="castle-lv-card">
        <div class="clc-head">
          <div class="clc-title">${icon('castle')}${esc(t('dom.castleLv', { n: ci.lv }))}${ci.palace ? ` <small class="clc-palace">${esc(L({ ko: '황궁', ja: '皇宮' }))}</small>` : ''}</div>
          <div class="clc-mul">${esc(L({ ko: '영지 수익', ja: '領地収入' }))} <b>+${Math.round(ci.income * 100)}%</b></div>
        </div>
        ${bar(ci.lv / CASTLE_MAX_LV, 'castle')}
        <div class="clc-foot">
          <span class="clc-next">${ci.maxed ? esc(t('dom.castleMax')) : `${esc(t('dom.castleUp'))} · Lv ${ci.lv + 1} → +${Math.round(ci.nextIncome * 100)}%`}</span>
          <button class="btn btn-primary sm ${ci.maxed || st.gold < ci.cost ? 'is-disabled' : ''}" data-act="upgradeCastle" ${ci.maxed ? 'disabled' : ''}>
            ${ci.maxed ? esc(t('common.max')) : `${icon('gold')}${fmtInt(ci.cost)}`}
          </button>
        </div>
      </div>`
    : '';

  const kingCard = !st.domain.king && st.domain.castle
    ? `<div class="sec-title">${esc(t('dom.kingTitle'))} <small>${esc(L(RANKS[2].name))}</small></div>
      <div class="req-card king">
        ${king.checks.map((c) => checkRow(c.ok,
          c.key === 'nodes' ? t('dom.nodesReq', { a: c.now, b: c.need })
            : c.key === 'castleLv' ? t('dom.castleLvReq', { n: c.need })
              : t('dom.knightLvReq', { n: c.need }),
          c.key === 'nodes' ? c.now : c.now, c.key === 'nodes' ? c.need : c.need)).join('')}
        ${checkRow(st.gold >= king.goldNeed, `${icon('gold')} ${fmtInt(king.goldNeed)} G`)}
        ${checkRow(st.crest >= king.crestNeed, t('dom.crestNeed', { n: king.crestNeed }), st.crest, king.crestNeed)}
        <div class="req-note ${king.ready && st.gold >= king.goldNeed && st.crest >= king.crestNeed ? 'ready' : ''}">${esc(king.ready ? t('dom.kingReady') : t('dom.kingNeed'))}</div>
        <button class="btn btn-primary wide crown-btn ${king.ready && st.gold >= king.goldNeed && st.crest >= king.crestNeed ? '' : 'is-disabled'}" data-act="crown">
          ${icon('crown')} ${esc(t('dom.crown'))}
        </button>
      </div>`
    : st.domain.king
      ? `<div class="rank-done king">
          ${icon('crown')}<span>${esc(t('dom.kingDone'))}</span>
        </div>
        <button class="btn btn-primary wide" data-act="domTab" data-tab="kingdom" style="margin-top:6px">${icon('globe')} ${esc(t('king.title'))}</button>`
      : '';

  // 황제 — 즉위 전에는 조건 안내, 즉위 후에는 정치·시장·연구 탭으로
  const emperorCard = tier >= 3
    ? `<div class="emperor-card">
        <div class="ec-badge">${icon('crown')}</div>
        <div class="ec-body">
          <div class="ec-title">${esc(t('dom.emperorTitle'))}</div>
          <p class="ec-note">${esc(t('dom.emperorNote'))}</p>
        </div>
        <button class="btn btn-primary sm" data-act="domTab" data-tab="empire">${icon('star')} ${esc(L({ ko: '황제 탭', ja: '皇帝タブ' }))}</button>
      </div>`
    : tier === 2
      ? `<div class="emperor-card locked">
          <div class="ec-badge">${icon('crown')}</div>
          <div class="ec-body">
            <div class="ec-title">${esc(t('dom.emperorTitle'))} <small>${esc(L({ ko: '다음 계급', ja: '次の階級' }))}</small></div>
            <p class="ec-note">${esc(L({ ko: '대륙 8개국 · 영주성 Lv20 · 졸업생 10명 · 민심 55 · 휘장 15를 채우면 즉위한다.', ja: '大陸8か国・領主城Lv20・卒業生10人・民心55・勲章15を満たすと即位する。' }))}</p>
          </div>
          <button class="btn btn-soft sm" data-act="domTab" data-tab="empire">${icon('crown')} ${esc(L({ ko: '즉위 조건', ja: '即位条件' }))}</button>
        </div>`
      : '';

  return `
    <div class="rank-banner">
      <div class="rb-emblem">${rankEmblem(tier)}</div>
      <div class="rb-text">
        <div class="rb-rank">${esc(L(B.rankOf(st).name))}</div>
        <p class="rb-desc">${esc(L(B.rankOf(st).desc))}</p>
      </div>
    </div>

    <div class="prestige-line">
      <span>${icon('power')} ${esc(L({ ko: '동료 위신', ja: '仲間の威信' }))} <b>+${Math.round(B.powerIncomeBonus(st) * 100)}%</b> ${esc(L({ ko: '영지 수익', ja: '領地収入' }))}</span>
      <span>${icon('potion')} ${fmt(st.potion)}</span>
    </div>

    ${incomeCard()}

    ${tier === 0 ? `
    <div class="sec-title">${esc(t('dom.next'))} · ${esc(L(RANKS[1].name))}</div>
    <div class="req-card">
      ${checkRow(checks[0].ok, t('dom.buildings', { a: checks[0].now, b: checks[0].need }))}
      ${checkRow(checks[1].ok, t('dom.minLv', { n: checks[1].need }), checks[1].now, checks[1].need)}
      ${checkRow(checks[2].ok, L(CASTLE.wall.name))}
      ${checkRow(checks[3].ok, L(CASTLE.castle.name))}
      <div class="req-note ${allOk ? 'ready' : ''}">${esc(allOk ? t('dom.promoteReady') : t('dom.promoteNeed'))}</div>
    </div>` : `
    ${tier === 1 ? `<div class="rank-done">
      ${icon('crown')}<span>${esc(L({ ko: '성주 단계가 열렸어요. 기사단·학교·영토를 다룰 수 있어요.', ja: '城主段階が開きました。騎士団・学校・領土を扱えます。' }))}</span>
    </div>` : ''}`}

    ${wallCard}
    ${castleCard}
    ${castleLvCard}
    ${kingCard}
    ${emperorCard}

    <div class="sec-title">${esc(t('dom.roadmap'))}</div>
    <div class="roadmap">
      ${RANKS.map((r, i) => {
        const state = i < tier ? 'done' : i === tier ? 'now' : 'next';
        const future = i === 3 && tier < 3;
        return `<div class="rm-row ${state}">
          <span class="rm-dot">${i <= tier ? icon(i === tier ? 'crown' : 'check') : icon('lock')}</span>
          <div class="rm-txt">
            <div class="rm-name">${esc(L(r.name))} ${i === tier ? `<small>${esc(t('dom.current'))}</small>` : ''}${future ? `<small class="soon">${esc(t('dom.notReady'))}</small>` : ''}</div>
            <div class="rm-desc">${esc(L(r.desc))}</div>
            ${i === 3 && FUTURE_RANKS[0] ? `<div class="rm-req">${L(FUTURE_RANKS[0].req).map((x) => `<span>${esc(x)}</span>`).join('')}</div>
            <div class="rm-note">${esc(tier >= 3 ? t('dom.emperorNote') : L(FUTURE_RANKS[0].note))}</div>` : ''}
          </div>
        </div>`;
      }).join('')}
    </div>`;
}

/* ---------------- 기사단 ---------------- */
function knightTab() {
  const st = s();
  if (!st.domain.castle) return lockedPanel('knight');
  const lv = st.domain.knightLv;
  const cost = lv >= KNIGHT_MAX ? 0 : knightCost(lv);
  return `
    <div class="facility">
      <div class="fac-art">${buildingImg('knights')}</div>
      <div class="fac-head">
        <div class="fac-name">${esc(L(CASTLE.knights.name))}</div>
        <div class="fac-lv">${esc(t('kn.lv', { n: lv }))}</div>
      </div>
      <p class="fac-desc">${esc(L(CASTLE.knights.desc))}</p>
      <div class="fac-stats">
        <div><span>${esc(t('kn.effect', { a: Math.round(knightPowerBonus(lv) * 100), b: Math.round(knightArmyBonus(lv) * 100) }))}</span></div>
        <div><span>${esc(L({ ko: '영지 수익', ja: '領地収入' }))} +${Math.round(knightIncomeBonus(lv) * 100)}%</span></div>
      </div>
      <button class="btn btn-primary wide ${st.gold < cost || lv >= KNIGHT_MAX ? 'is-disabled' : ''}" data-act="trainKnights" ${lv >= KNIGHT_MAX ? 'disabled' : ''}>
        ${lv >= KNIGHT_MAX ? esc(t('kn.max')) : `<span>${esc(t('kn.train'))} · Lv ${lv + 1}</span><small>${icon('gold')}${fmtInt(cost)}</small>`}
      </button>
      <div class="fac-note">${icon('power')} ${esc(L({ ko: '기사단이 강해지면 출정 전투력·병력·영지 수익이 함께 올라요.', ja: '騎士団が強くなると出撃戦力・兵力・領地収入が一緒に上がります。' }))}</div>
    </div>`;
}

/* ---------------- 학교 ---------------- */
function schoolTab() {
  const st = s();
  if (!st.domain.castle) return lockedPanel('school');
  const sub = UIState.schoolTab === 'grads' ? 'grads' : 'students';
  const students = st.domain.students || [];
  const nonGrad = students.filter((c) => !c.grad);
  const grads = students.filter((c) => c.grad);
  const cost = enrollCost(students.length);
  const canEnroll = nonGrad.length < SCHOOL_MAX_STUDENTS && students.length < SCHOOL_TOTAL;

  const summary = BUILDINGS.map((def) => {
    const n = grads.filter((c) => c.assigned === def.id).length;
    return `<div class="grad-sum ${n ? 'on' : ''}">
      <span class="gs-name">${esc(L(def.name))}</span>
      <span class="gs-num">${n}${esc(L({ ko: '명', ja: '人' }))}</span>
      <span class="gs-mul">+${Math.round(n * GRAD_BONUS * 100)}%</span>
    </div>`;
  }).join('');

  const studentList = nonGrad.length
    ? nonGrad.map((c) => {
      const pct = Math.min(1, c.pts / GRAD_POINTS);
      return `<div class="stu">
        <div class="stu-top">
          <span class="stu-name">${esc(c.name ? L(c.name) : '—')}</span>
          <span class="stu-pct">${Math.floor(pct * 100)}%</span>
        </div>
        ${bar(pct, 'stu-bar')}
        <div class="stu-meta">${esc(L({ ko: '성장', ja: '成長' }))} ${Math.floor(c.pts)}/${GRAD_POINTS}</div>
      </div>`;
    }).join('')
    : `<div class="stu-empty">${esc(t('sch.empty'))}</div>`;

  const gradGrid = grads.length
    ? `<div class="grad-grid">
        ${grads.map((c) => {
      const bd = c.assigned ? BUILDING_BY_ID[c.assigned] : null;
      return `<button class="grad-card ${bd ? 'on' : ''}" data-act="gradPick" data-id="${c.id}">
        <span class="gc-face">${icon('book')}</span>
        <span class="gc-body">
          <b>${esc(c.name ? L(c.name) : '—')}</b>
          <small>${bd ? esc(L(bd.name)) : esc(t('sch.gradLeft'))}</small>
        </span>
        <span class="gc-mul">${bd ? `+${Math.round(GRAD_BONUS * 100)}%` : icon('plus')}</span>
      </button>`;
    }).join('')}
      </div>`
    : `<div class="stu-empty">${esc(t('sch.gradEmpty'))}</div>`;

  return `
    <div class="facility">
      <div class="fac-art">${buildingImg('school')}</div>
      <div class="fac-head">
        <div class="fac-name">${esc(L(CASTLE.school.name))}</div>
        <div class="fac-lv">${esc(t('sch.total', { a: students.length, b: SCHOOL_TOTAL }))}</div>
      </div>
      <p class="fac-desc">${esc(L(CASTLE.school.desc))}</p>

      <div class="segbar slim school-sub">
        <button class="seg ${sub === 'students' ? 'on' : ''}" data-act="schoolSub" data-sub="students">${esc(t('sch.tabStudents'))} <b>${nonGrad.length}</b></button>
        <button class="seg ${sub === 'grads' ? 'on' : ''}" data-act="schoolSub" data-sub="grads">${esc(t('sch.tabGrads'))} <b>${grads.length}</b></button>
      </div>

      ${sub === 'students' ? `
        <div class="stu-list">${studentList}</div>
        <button class="btn btn-primary wide ${canEnroll && st.gold >= cost ? '' : 'is-disabled'}" data-act="enrollStudent" ${canEnroll ? '' : 'disabled'}>
          ${esc(t('sch.enroll'))}<small>${icon('gold')}${fmtInt(cost)}</small>
        </button>
        ${nonGrad.length ? `<button class="btn btn-soft wide" data-act="holdClass" style="margin-top:6px">
          ${esc(t('sch.class'))}<small>${icon('gold')}${fmtInt(A.classCost())}</small>
        </button>` : ''}
        <div class="fac-note">${icon('book')} ${esc(t('sch.gradNote'))} · ${esc(t('sch.classNote'))}</div>
      ` : `
        <div class="sec-label mt">${esc(t('sch.gradCount', { n: grads.length }))}</div>
        <div class="grad-summary">${summary}</div>
        ${gradGrid}
        <div class="fac-note">${icon('star')} ${esc(t('sch.assignNote'))}</div>
      `}
    </div>`;
}

/* ---------------- 영토 ---------------- */
function territoryTab() {
  const st = s();
  if (!st.domain.castle) return lockedPanel('territory');
  const ar = A.army();
  const nodes = A.nodeList();
  const owned = nodes.filter((n) => n.owned).length;
  const up = ar.upkeep;

  return `
    <div class="facility">
      <div class="fac-art">${buildingImg('barracks')}</div>
      <div class="fac-head">
        <div class="fac-name">${esc(L(CASTLE.barracks.name))}</div>
        <div class="fac-lv">${esc(t('army.power'))} ${fmtInt(ar.power)}</div>
      </div>
      <div class="army-grid">
        <div class="army-cell"><span>${esc(t('army.count', { n: ar.soldiers }))}</span><small>${esc(t('army.cap', { n: ar.cap }))}</small></div>
        <div class="army-cell"><span>${esc(t('army.trainLv', { n: ar.train }))}</span><small>${esc(t('top.soldiers'))}</small></div>
      </div>
      <div class="army-power">
        <span>${icon('soldier')} ${esc(t('army.soldierPower'))} <b>${fmtInt(ar.soldierPower)}</b></span>
        <span>${icon('power')} ${esc(t('army.vanguard'))} <b>+${fmtInt(ar.vanguard)}</b></span>
        <span class="ap-total">${esc(t('army.strategic'))} <b>${fmtInt(ar.power)}</b></span>
      </div>
      <div class="up-card ${up.halt ? 'halt' : ''}">
        <span class="up-ic">${icon('soldier')}</span>
        <div class="up-body">
          <div class="up-line">${esc(t('mods.upkeep'))} <b>${neg(up.cost)}${t('common.perSec')}</b>
            <small>${esc(t('mods.feed', { n: Math.round(up.feed * 100) }))}${up.capped ? ` · ${esc(t('mods.cap'))}` : ''}</small></div>
          <div class="up-note">${esc(up.halt ? t('mods.halt') : t('mods.upkeepNote'))}</div>
        </div>
      </div>
      <div class="army-btns">
        <button class="btn btn-soft ${ar.soldiers >= ar.cap || st.gold < ar.recruit ? 'is-disabled' : ''}" data-act="recruit" ${ar.soldiers >= ar.cap ? 'disabled' : ''}>
          ${esc(t('army.recruit'))}<small>${icon('gold')}${fmtInt(ar.recruit)}</small>
        </button>
        <button class="btn btn-soft ${ar.train >= ar.maxTrain || st.gold < ar.trainCost || up.halt ? 'is-disabled' : ''}" data-act="trainArmy" ${ar.train >= ar.maxTrain ? 'disabled' : ''}>
          ${esc(up.halt ? t('mods.haltShort') : t('army.train'))}<small>${icon('gold')}${fmtInt(ar.trainCost)}</small>
        </button>
      </div>
      <div class="fac-note">${icon('soldier')} ${esc(t('army.note'))}</div>
    </div>

    <div class="sec-title">${esc(t('dom.conquest'))} <small>${owned}/${NODES.length}</small></div>
    <div class="node-list">
      ${nodes.map((n) => `
        <div class="node ${n.owned ? 'owned' : ''}">
          <span class="node-flag">${icon('flag')}</span>
          <div class="node-txt">
            <div class="node-name">${esc(L(n.name))} ${elemChip(n.el)} ${n.owned ? `<small>${esc(t('dom.owned'))}</small>` : ''}</div>
            <div class="node-desc">${esc(L(n.desc))}</div>
            <div class="node-meta">${esc(t('dom.reqArmy'))} ${fmtInt(n.req)} · ${icon('gold')} +${fmtInt(n.tax)}${t('common.perSec')} · <b>+${Math.round(n.mul * 100)}%</b></div>
            <div class="node-power ${n.ok ? 'ok' : ''}">${icon('sword')} ${esc(t('dmg.myShort'))} <b>${fmtInt(n.my)}</b>
              ${n.combo && n.combo.elementPct ? `<i>${esc(t('dmg.element'))} +${Math.round(n.combo.elementPct * 100)}%</i>` : ''}
              ${n.combo && n.combo.formPct ? `<i>${esc(t('dmg.formation'))} +${Math.round(n.combo.formPct * 100)}%</i>` : ''}
            </div>
          </div>
          ${n.owned
            ? `<span class="node-check">${icon('check')}</span>`
            : `<button class="btn btn-primary sm ${n.ok ? '' : 'is-disabled'}" data-act="attackNode" data-id="${n.id}">${esc(t('dom.attack'))}</button>`}
        </div>`).join('')}
    </div>
    <div class="fac-note">${icon('gold')} ${esc(t('dom.taxTotal', { n: fmt(B.domainTax(st)) }))} · ${esc(L({ ko: '점령지 수익 배율', ja: '占領地の収入倍率' }))} +${Math.round(B.nodeIncomeMul(st) * 100)}%</div>`;
}


/* ---------------- 파견 (4C-2) ---------------- */
const TAG_COLOR = { battle: '#C9576B', manage: '#4F9E74', balance: '#7A72D6' };
const tagColor = (t) => (ELEMENT_META[t] ? ELEMENT_META[t].color : (TAG_COLOR[t] || '#8fa6c8'));
const tagName = (t) => (TAG_LABEL[t] ? L(TAG_LABEL[t]) : t);

function tagChips(mission, tag, withHave) {
  return (mission.tags || []).map((req) => {
    const row = tag ? tag.rows.find((r) => r.t === req.t) : null;
    const have = row ? row.have : 0;
    const ok = have >= req.n;
    return `<span class="dsp-tag ${withHave && ok ? 'ok' : ''}">
      <i style="background:${tagColor(req.t)}"></i>${esc(tagName(req.t))}
      ${withHave ? `<b>${have}/${req.n}</b>` : `<b>${req.n}</b>`}
    </span>`;
  }).join('');
}

function missionRewards(mission) {
  const st = s();
  const rw = mission.reward || {};
  const gold = Math.floor(B.totalIncome(st) * (rw.goldSec || 0));
  return [
    gold > 0 ? `<span>${icon('gold')}${fmt(gold)}</span>` : '',
    rw.crystal ? `<span>${icon('crystal')}${rw.crystal}</span>` : '',
    rw.potion ? `<span>${icon('potion')}${rw.potion}</span>` : '',
    rw.imperial ? `<span>${icon('crown')}${rw.imperial}</span>` : '',
    rw.shards ? `<span>${icon('star')}${rw.shards} ×${TEAM_SIZE}</span>` : '',
  ].filter(Boolean).join('');
}

function dispatchCard(slot) {
  const st = s();
  if (!slot.open) {
    return `<div class="dsp-card locked">
      <div class="dsp-lockrow">${icon('lock')}<span>${esc(t('dsp.slotLocked', { n: st.buildings.guild && st.buildings.guild.lv >= 8 ? 16 : 8 }))}</span></div>
    </div>`;
  }
  const m = slot.mission;
  if (!m) return '';
  const head = `<div class="dsp-card-head">
      <span class="dsp-team">${esc(t('dsp.team', { n: slot.i + 1 }))}</span>
      <span class="dsp-hours">${icon('clock')}${esc(t('dsp.hours', { n: m.hours }))}</span>
    </div>
    <div class="dsp-name">${esc(L(m.name))}</div>
    <p class="dsp-desc">${esc(L(m.desc))}</p>`;

  if (slot.idle) {
    return `<div class="dsp-card">
      ${head}
      <div class="dsp-tags"><span class="dsp-tag-label">${esc(t('dsp.tags'))}</span>${tagChips(m, null, false)}</div>
      <div class="dsp-rw">${missionRewards(m)}</div>
      <button class="btn btn-primary wide sm" data-act="dspStart" data-slot="${slot.i}">
        ${icon('users')} ${esc(t('dsp.send'))}<small>${esc(t('dsp.free', { n: A.dispatchFreeFellows().length }))}</small>
      </button>
    </div>`;
  }

  const members = slot.members.map((x) => `<span class="dsp-mem">
      ${chibiImg(x.id, 'dsp-chibi')}
      <small>${esc(L(x.def.name))}</small>
    </span>`).join('');
  const tag = slot.tag;
  const state = slot.ready
    ? `<div class="dsp-ready">${icon('check')} ${esc(t('dsp.returned'))}${slot.great ? ` · <b>${esc(t('dsp.great'))}</b>` : ''}</div>
       <button class="btn btn-primary wide sm" data-act="dspClaim" data-slot="${slot.i}">
         ${icon('gift')} ${esc(t('dsp.claim'))}
       </button>`
    : `<div class="dsp-remain">${esc(t('dsp.remain'))} <span data-remain="${slot.endAt}">${fmtTime(slot.remain / 1000)}</span></div>
       <div class="dsp-prog">${bar(1 - Math.min(1, slot.remain / Math.max(1, slot.endAt - slot.startAt)))}</div>`;
  return `<div class="dsp-card run">
    ${head}
    <div class="dsp-mems">${members}</div>
    <div class="dsp-tags">${tagChips(m, tag, true)}${tag && tag.surplus > 0 ? `<span class="dsp-tag extra">${esc(t('dsp.surplus', { n: tag.surplus }))}</span>` : ''}</div>
    ${state}
  </div>`;
}

function dispatchTab() {
  const st = s();
  const info = A.dispatchInfo();
  if (!info.open) {
    const guild = st.buildings.guild;
    const lv = guild && guild.lv ? guild.lv : 0;
    return `<div class="kmap-lock">
      <div class="lock-big">${icon('users')}</div>
      <div class="kmap-lock-t">${esc(t('dsp.locked'))}</div>
      <p class="fac-lock">${esc(t('dsp.guildLv', { n: lv }))} · ${esc(L({ ko: '스테이지 12에서 접수소가 열려요', ja: 'ステージ12で受付所が開きます' }))}</p>
    </div>`;
  }
  const free = A.dispatchFreeFellows().length;
  return `
    <div class="dsp-head">
      <div class="dsp-h-l">
        <b>${esc(t('dsp.cap', { a: info.cap, b: 3 }))}</b>
        <span>${esc(t('dsp.done', { n: info.done }))}</span>
      </div>
      <div class="dsp-h-r">${info.nextCapLv ? esc(t('dsp.capNext', { n: info.nextCapLv })) : ''}</div>
    </div>
    <div class="dsp-list">${info.slots.map(dispatchCard).join('')}</div>
    <div class="dsp-rule">${icon('sparkle')} ${esc(t('dsp.greatRule'))}</div>
    <div class="fac-note">${icon('users')} ${esc(t('dsp.note'))} · ${esc(t('dsp.free', { n: free }))}</div>`;
}

/** 팀원 고르기 시트 */
function autoPickFor(mission) {
  const st = s();
  const pool = A.dispatchFreeFellows().map((x) => x.def);
  const chosen = [];
  const need = (mission.tags || []).map((r) => ({ t: r.t, n: r.n }));
  for (const req of need) {
    let filled = chosen.filter((d) => d.el === req.t || d.role === req.t).length;
    while (filled < req.n && chosen.length < TEAM_SIZE) {
      const next = pool.find((d) => !chosen.includes(d) && (d.el === req.t || d.role === req.t));
      if (!next) break;
      chosen.push(next);
      filled += 1;
    }
  }
  for (const d of pool) {
    if (chosen.length >= TEAM_SIZE) break;
    if (!chosen.includes(d)) chosen.push(d);
  }
  return chosen.slice(0, TEAM_SIZE).map((d) => d.id);
}

function dispatchSheetHTML() {
  const info = A.dispatchInfo();
  const slot = info.slots[Math.max(0, Math.min(2, UIState.dspSlot || 0))];
  if (!slot || !slot.mission) return `<div class="dsp-sheet"><p>${esc(t('toast.locked'))}</p></div>`;
  const mission = slot.mission;
  const pick = (UIState.dspPick || []).filter((id) => FELLOW_BY_ID[id]);
  const match = A.dispatchTeamMatch(mission.id, pick);
  const cands = A.dispatchFreeFellows();
  const rows = cands.length
    ? cands.map(({ def, f }) => {
      const on = pick.includes(def.id);
      return `<button class="dsp-cand ${on ? 'on' : ''}" data-act="dspPick" data-id="${def.id}">
        <span class="dsp-cand-img">${chibiImg(def.id, 'dsp-chibi')}</span>
        <span class="dsp-cand-tx">
          <b>${esc(L(def.name))}</b>
          <small>${def.grade} · Lv ${f.lv}</small>
        </span>
        <span class="dsp-cand-tags">${[def.el, def.role].map((tg) => `<i style="background:${tagColor(tg)}" title="${esc(tagName(tg))}"></i>`).join('')}</span>
        <span class="dsp-cand-pick">${on ? icon('check') : icon('plus')}</span>
      </button>`;
    }).join('')
    : `<div class="dsp-empty">${esc(t('dsp.empty'))}</div>`;

  return `<div class="dsp-sheet">
    <div class="dsp-sh-head">
      <div class="dsp-sh-name">${esc(L(mission.name))}</div>
      <div class="dsp-sh-meta">${icon('clock')}${esc(t('dsp.hours', { n: mission.hours }))} · ${esc(t('dsp.members', { a: pick.length, b: TEAM_SIZE }))}</div>
    </div>
    <div class="dsp-tags big">${tagChips(mission, match.tag, true)}</div>
    <div class="dsp-rw">${missionRewards(mission)}</div>
    <div class="dsp-pickhead">
      <span class="sec-label">${esc(t('dsp.pick'))}</span>
      <button class="btn btn-ghost sm" data-act="dspAuto">${icon('sparkle')} ${esc(t('dsp.auto'))}</button>
    </div>
    <div class="dsp-cands">${rows}</div>
    <button class="btn btn-primary wide ${match.tag.ok && pick.length === TEAM_SIZE ? '' : 'is-disabled'}" data-act="dspGo" ${match.tag.ok && pick.length === TEAM_SIZE ? '' : 'disabled'}>
      ${icon('users')} ${esc(t('dsp.send'))}
    </button>
    <button class="btn btn-ghost wide" data-close="sheet">${esc(t('common.close'))}</button>
  </div>`;
}

function openDispatchSheet() {
  openSheet(dispatchSheetHTML(), 'sheet-dsp');
}

/* ---------------- 대륙 (국왕) ---------------- */

function kingdomTab() {
  const st = s();
  const kb = kingdomBonus(st);
  if (!st.domain.king) {
    const king = A.kingStatus();
    return `<div class="kmap-lock">
      <div class="lock-big">${icon('crown')}</div>
      <div class="kmap-lock-t">${esc(t('king.locked'))}</div>
      <div class="req-card king">
        ${king.checks.map((c) => checkRow(c.ok,
          c.key === 'nodes' ? t('dom.nodesReq', { a: c.now, b: c.need })
            : c.key === 'castleLv' ? t('dom.castleLvReq', { n: c.need })
              : t('dom.knightLvReq', { n: c.need }))).join('')}
      </div>
    </div>`;
  }
  const list = A.kingdomList();
  const ar = A.army();
  const active = A.activeCampaign();
  const activeK = active ? list.find((x) => x.id === active.kingdom) : null;
  const lockedActive = active ? active.kingdom : null;

  return `
    <div class="king-head">
      <div class="kh-title">${icon('globe')} ${esc(t('king.title'))}</div>
      <div class="kh-count">${esc(t('king.count', { a: kb.count }))}</div>
    </div>
    <div class="king-bonus">
      <span>${icon('gold')} ${esc(t('king.taxMul', { n: Math.round(kb.incomeMul * 100) }))}</span>
      <span>${icon('power')} ${esc(t('king.powerMul', { n: Math.round(kb.powerMul * 100) }))}</span>
      <span>${icon('soldier')} ${fmtInt(ar.power)}</span>
    </div>

    <div class="kmap">
      <div class="kmap-grid"></div>
      <svg class="kmap-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        ${list.map((k, i) => i === 0 ? '' : `<line x1="${list[i - 1].x}" y1="${list[i - 1].y}" x2="${k.x}" y2="${k.y}" />`).join('')}
      </svg>
      ${list.map((k) => {
    const busy = k.phase === 'march' || k.phase === 'siege';
    const ended = k.phase === 'won' || k.phase === 'lost';
    const done = ended && !k.owned;
    const cls = k.owned ? 'owned' : busy ? 'busy' : done ? 'done' : k.id === lockedActive ? 'busy' : '';
    return `<button class="knode ${cls}" style="left:${k.x}%;top:${k.y}%" data-act="kingdomInfo" data-id="${k.id}">
          <span class="kn-dot">${k.owned ? icon('crown') : busy ? icon('soldier') : done ? icon('flag') : icon('castle')}</span>
          <span class="kn-name">${esc(L(k.name))}</span>
          ${busy ? `<span class="kn-timer" data-remain="${Date.now() + k.remain}">${fmtTime(k.remain / 1000)}</span>` : ''}
          ${k.phase === 'siege' ? `<span class="kn-watch">${esc(t('war.watchSiege'))}</span>` : ''}
          ${k.phase === 'march' ? `<span class="kn-tag march">${esc(t('king.march'))}</span>` : ''}
          ${k.owned ? `<span class="kn-tag">${esc(t('king.own'))}</span>` : ''}
          ${done ? `<span class="kn-tag ${k.phase}">${esc(k.phase === 'won' ? t('king.win') : t('king.lose'))}</span>` : ''}
          ${k.owned && ended ? `<span class="kn-tag reward">${esc(t('common.reward'))}</span>` : ''}
        </button>`;
  }).join('')}
    </div>

    ${active && activeK && (activeK.phase === 'march' || activeK.phase === 'siege') ? `
    <div class="king-live ${activeK.phase === 'march' ? 'march' : 'siege'}">
      <div class="kl-top">
        <b>${esc(L(activeK.name))}</b>
        <span class="kl-phase">${esc(t(activeK.phase === 'march' ? 'king.march' : 'king.siege'))}</span>
        <span class="kl-timer" data-remain="${Date.now() + activeK.remain}">${fmtTime(activeK.remain / 1000)}</span>
      </div>
      <div class="kl-bar">${bar(1 - Math.min(1, activeK.remain / Math.max(60000, (activeK.marchMin + activeK.siegeMin) * 60000)))}</div>
      ${activeK.phase === 'siege' ? `<button class="btn btn-primary wide sm" data-act="watchSiege">
        ${icon('flag')} ${esc(t('war.watchSiege'))}
      </button>` : ''}
    </div>` : ''}

    <div class="king-foot">
      <div class="king-note">${icon('clock')} ${esc(t('king.note'))}</div>
      <button class="btn btn-soft sm" data-act="crestExchange">${icon('crown')} ${esc(t('king.crestEx'))} <small>${st.crest}</small></button>
    </div>`;
}

function lockedPanel(kind) {
  const art = kind === 'knight' ? 'knights' : kind === 'school' ? 'school' : 'barracks';
  return `<div class="facility locked">
    <div class="fac-art dim">${buildingImg(art)}</div>
    <div class="lock-big">${icon('lock')}</div>
    <p class="fac-lock">${esc(t('dom.castleOnly'))}</p>
  </div>`;
}

/* ---------------- 테스트 치트 시트 ---------------- */
function cheatRow(key, label, desc, iconName) {
  return `<button class="cheat-row" data-act="cheat" data-key="${key}">
    <span class="cr-ic">${icon(iconName)}</span>
    <span class="cr-tx"><b>${esc(label)}</b>${desc ? `<small>${esc(desc)}</small>` : ''}</span>
    <span class="cr-go">${icon('chevron')}</span>
  </button>`;
}

function cheatMini(key, label, iconName) {
  return `<button class="cheat-mini" data-act="cheat" data-key="${key}">
    <span class="cm-ic">${icon(iconName)}</span>
    <span>${esc(label)}</span>
  </button>`;
}

function cheatHTML() {
  const active = A.activeCampaign();
  const k = active ? KINGDOM_BY_ID[active.kingdom] : null;
  const live = k ? A.kingdomList().find((x) => x.id === k.id) : null;
  const waiting = !!live && (live.phase === 'won' || live.phase === 'lost');
  const phaseLabel = !live ? ''
    : live.phase === 'march' ? t('king.march')
      : live.phase === 'siege' ? t('king.siege')
        : live.phase === 'won' ? t('king.win') : t('king.lose');
  const campLine = k && live
    ? `<div class="cheat-camp"><span>${icon('flag')}</span>${esc(t(waiting ? 'cheat.campaignWait' : 'cheat.campaignNow', {
      name: L(k.name), phase: phaseLabel,
    }))}</div>`
    : `<div class="cheat-camp none"><span>${icon('clock')}</span>${esc(t('cheat.none'))}</div>`;
  const owned = A.ownedFellows().length;
  return `
    <div class="cheat">
      <div class="cheat-head">
        <span class="cheat-emo">🧪</span>
        <div>
          <div class="cheat-title">${esc(t('cheat.title'))}</div>
          <div class="cheat-sub">${esc(t('cheat.sub'))}</div>
        </div>
      </div>
      <p class="cheat-note">${esc(t('cheat.note'))}</p>

      <div class="sec-label">${esc(t('cheat.rankGroup'))}</div>
      <div class="cheat-list">
        ${cheatRow('steward', t('cheat.steward'), t('cheat.stewardDesc'), 'castle')}
        ${cheatRow('king', t('cheat.king'), t('cheat.kingDesc'), 'crown')}
        ${cheatRow('emperor', t('cheat.emperor'), t('cheat.emperorDesc'), 'star')}
      </div>

      <div class="sec-label mt">${esc(t('cheat.warGroup'))}</div>
      ${campLine}
      <div class="cheat-list">
        ${cheatRow('arrive', t('cheat.arrive'), t('cheat.arriveDesc'), 'arrow')}
        ${cheatRow('siegeDone', t('cheat.siegeDone'), t('cheat.siegeDoneDesc'), 'sword')}
        ${cheatRow('halt', t('cheat.halt'), t('cheat.haltDesc'), 'soldier')}
      </div>

      <div class="sec-label mt">${esc(t('cheat.resGroup'))}</div>
      <div class="cheat-grid">
        ${cheatMini('gold', t('cheat.gold'), 'gold')}
        ${cheatMini('crystal', t('cheat.crystal'), 'crystal')}
        ${cheatMini('ticket', t('cheat.ticket'), 'ticket')}
        ${cheatMini('soldiers', t('cheat.soldiers'), 'soldier')}
        ${cheatMini('potion', t('cheat.potion'), 'potion')}
        ${cheatMini('fellows', t('cheat.fellows', { a: owned, b: FELLOWS.length }), 'heart')}
        ${cheatMini('dispatch', t('cheat.dispatch'), 'users')}
        ${cheatMini('aff', t('cheat.aff'), 'heart')}
      </div>
      <div class="cheat-fellows">${icon('users')} ${esc(t('cheat.fellowsDesc', { a: owned, b: FELLOWS.length }))}</div>

      <div class="sec-label mt">${esc(L({ ko: '황제 (v4)', ja: '皇帝 (v4)' }))}</div>
      <div class="cheat-grid">
        ${cheatMini('imperial', L({ ko: '제국 금화 200', ja: '帝国金貨200' }), 'coin')}
        ${cheatMini('sentiment30', L({ ko: '민심 30', ja: '民心30' }), 'heart')}
        ${cheatMini('rebel', L({ ko: '반란 발생', ja: '反乱発生' }), 'sword')}
        ${cheatMini('abyss20', L({ ko: '심연 20층', ja: '深淵20階' }), 'star')}
        ${cheatMini('relic5', L({ ko: '유물 5레벨', ja: '遺物5レベル' }), 'hammer')}
        ${cheatMini('storeReset', L({ ko: '상점 상한 리셋', ja: '商店上限リセット' }), 'shop')}
      </div>

      <button class="btn btn-ghost wide" data-close="sheet" style="margin-top:10px">${esc(t('common.close'))}</button>
    </div>`;
}

function openCheatSheet() {
  openSheet(cheatHTML(), 'sheet-cheat');
}

/* ---------------- 대륙 상세 시트 ---------------- */
/** 열려 있는 영지 정보·대륙 시트를 다시 그린다 (실시간 타이머 종료 시) */
export function refreshDomainBody() {
  const box = document.getElementById('domain-body');
  if (box) box.innerHTML = domainHTML();
  if (UIState.kingdomSheet) openKingdomSheet(UIState.kingdomSheet);
  checkSiegeAutoOpen();
}

/** 공성이 끝난 캠페인이 아직 안 보였다면 전투 화면을 즉시 띄운다 (한 번만) */
export function checkSiegeAutoOpen() {
  const st = s();
  if (!st || !st.domain) return false;
  const camp = (st.domain.campaigns || []).find((c) => !c.claimed);
  if (!camp) return false;
  if (Date.now() < camp.endAt) return false;
  const seen = UIState.siegeSeen || {};
  if (seen[camp.id]) return false;
  if (isWarOpen() || document.hidden) return false;
  const k = KINGDOM_BY_ID[camp.kingdom];
  if (!k) return false;
  UIState.siegeSeen = Object.assign({}, seen, { [camp.id]: true });
  startWar({
    ...siegeOpts(k, camp),
    win: !!camp.win,
    onDone: () => { refreshUI(); openDomain('kingdom'); },
  });
  return true;
}

function openKingdomSheet(id) {
  const st = s();
  const list = A.kingdomList();
  const k = list.find((x) => x.id === id);
  if (!k) return;
  const ar = A.army();
  const active = A.activeCampaign();
  const busyOther = active && active.kingdom !== id;
  const phase = k.phase;
  const remain = k.remain;

  let action = '';
  const claimable = k.campaign && (phase === 'won' || phase === 'lost');
  if (claimable) {
    // 이미 점령한 영지라도 아직 보상을 받지 않은 캠페인이 있으면 보상부터 받게 한다
    action = `<button class="btn ${phase === 'won' ? 'btn-primary' : 'btn-ghost'} wide" data-act="claimCampaign" data-id="${k.campaign.id}">
      ${esc(t('king.claim'))} · ${esc(phase === 'won' ? t('king.win') : t('king.lose'))}
    </button>
    <button class="btn btn-soft wide" data-act="viewBattle" data-id="${k.campaign.id}">
      ${icon('sword')} ${esc(t('war.viewBattle'))}
    </button>`;
  } else if (k.owned) {
    action = `<div class="ks-done">${icon('crown')} ${esc(t('king.own'))} · ${esc(t('king.taxMul', { n: Math.round(k.taxMul * 100) }))}</div>
      ${k.last ? `<button class="btn btn-soft wide" data-act="viewBattle" data-id="${k.last.id}">
        ${icon('sword')} ${esc(t('war.viewBattle'))}
      </button>` : ''}`;
  } else if (phase === 'march') {
    // 행군 중에는 공성 지휘를 열지 않는다 — 성벽에 닿아야 지휘가 열린다
    action = `<div class="ks-timer" data-remain="${Date.now() + remain}">${fmtTime(remain / 1000)}</div>
      <div class="ks-phase">${esc(t('king.march'))}</div>
      <div class="ks-hint">${icon('clock')} ${esc(t('king.marchHint'))}</div>`;
  } else if (phase === 'siege') {
    action = `<div class="ks-timer" data-remain="${Date.now() + remain}">${fmtTime(remain / 1000)}</div>
      <div class="ks-phase">${esc(t('king.siege'))}</div>
      <button class="btn btn-primary wide" data-act="watchSiege" data-id="${k.id}">
        ${icon('flag')} ${esc(t('war.watchSiege'))}
      </button>`;
  } else if (phase === 'won' || phase === 'lost') {
    action = `<button class="btn ${phase === 'won' ? 'btn-primary' : 'btn-ghost'} wide" data-act="claimCampaign" data-id="${k.campaign.id}">
      ${esc(t('king.claim'))} · ${esc(phase === 'won' ? t('king.win') : t('king.lose'))}
    </button>
    <button class="btn btn-soft wide" data-act="viewBattle" data-id="${k.campaign.id}">
      ${icon('sword')} ${esc(t('war.viewBattle'))}
    </button>`;
  } else {
    action = `<button class="btn btn-primary wide ${k.ok && !busyOther ? '' : 'is-disabled'}" data-act="sendCampaign" data-id="${k.id}" ${k.ok && !busyOther ? '' : 'disabled'}>
      ${icon('flag')} ${esc(t('king.send'))}<small>${icon('soldier')} ${fmtInt(k.my || ar.power)} / ${fmtInt(k.req)}</small>
    </button>
    ${busyOther ? `<div class="fac-note">${esc(t('king.busy'))}</div>` : ''}
    ${!k.ok ? `<button class="btn btn-soft wide" data-act="recommendFor" data-el="${k.el}">
      ${icon('users')} ${esc(t('dmg.recommend'))}
    </button>` : ''}`;
  }

  const info = A.combatInfo('kingdom', id);
  const powerBlock = info ? `<div class="ks-power">
    <div class="ksp-top">${icon('power')} ${esc(t('dmg.total'))} <b>${fmtInt(info.total)}</b> <small>/ ${fmtInt(k.req)}</small> ${elemChip(k.el)}</div>
    ${contribBar(info.rows, info.total)}
    ${contribRows(info.rows, 'dmg')}
  </div>` : '';

  const body = `
    <div class="ks">
      <div class="ks-head">
        <div class="ks-name">${esc(L(k.name))}</div>
        <div class="ks-trait">${esc(L(k.trait))}</div>
      </div>
      <p class="ks-desc">${esc(L(k.desc))}</p>
      <div class="ks-grid">
        <div class="ks-cell"><span>${esc(t('king.req'))}</span><b>${fmtInt(k.req)}</b></div>
        <div class="ks-cell"><span>${esc(t('king.army'))}</span><b>${fmtInt(ar.power)}</b></div>
        <div class="ks-cell"><span>${esc(L({ ko: '행군', ja: '行軍' }))}</span><b>${k.marchMin}${t('common.min')}</b></div>
        <div class="ks-cell"><span>${esc(L({ ko: '공성', ja: '攻城' }))}</span><b>${k.siegeMin}${t('common.min')}</b></div>
      </div>
      <div class="ks-rewards">
        <span class="sec-label">${esc(t('common.reward'))}</span>
        <div class="ks-rw">
          <span>${icon('crystal')} ${fmtInt(k.reward.crystal)}</span>
          <span>${icon('ticket')} ${k.reward.ticket}</span>
          <span>${icon('crown')} ${k.reward.crest}</span>
        </div>
        <div class="ks-perm">${esc(t('king.taxMul', { n: Math.round(k.taxMul * 100) }))} · ${esc(t('king.powerMul', { n: Math.round(k.powerMul * 100) }))}</div>
      </div>
      ${powerBlock}
      ${action}
      <button class="btn btn-ghost wide" data-close="sheet">${esc(t('common.close'))}</button>
    </div>`;
  openSheet(body, 'sheet-kingdom');
  UIState.kingdomSheet = id;
}

/* ---------------- 내정 서랍 (v4.2.0) ---------------- */
/** 첫 화면에서 걷어낸 복잡한 시스템을 한 서랍에 모은다. 항목을 누르면 서랍이 닫히고 상세가 열린다. */
function stewardCard(go, iconName, title, note, cls = '') {
  return `<button class="st-card ${cls}" data-act="stewardGo" data-go="${go}">
    <span class="sc-ic">${icon(iconName)}</span>
    <span class="sc-tx"><b>${esc(title)}</b>${note ? `<small>${esc(note)}</small>` : ''}</span>
    ${icon('chevron', 'sc-go')}
  </button>`;
}

export function openSteward() {
  const st = s();
  if (!st) return;
  UIState.stewardOpen = true;
  const tier = B.rankTier(st);
  const rank = B.rankOf(st);
  const inc = B.incomeMods(st);
  const qs = A.questList();
  const qDone = qs.filter((q) => q.done).length;
  const ach = A.achievementList();
  const aDone = ach.filter((a) => a.done).length;
  const kb = A.kingdomBonusNow();
  const questReady = qs.length && qDone === qs.length && !st.quests.bonusClaimed;

  const body = `
    <div class="steward">
      <div class="st-head">
        <span class="st-crest">${rankEmblem(tier)}</span>
        <div class="st-id">
          <div class="st-name">${esc(st.territory || L({ ko: '새벽빛 영지', ja: '暁の領地' }))}</div>
          <div class="st-sub">${esc(L(rank.title))}${st.lordName ? ' · ' + esc(st.lordName) : ''}</div>
        </div>
        <button class="icon-btn" data-close="sheet" aria-label="${esc(t('common.close'))}">${icon('x')}</button>
      </div>

      <div class="st-stats">
        <div class="st-stat"><span>${icon('gold')}${esc(t('common.perSec'))}</span><b>+${fmt(inc.net)}</b></div>
        <div class="st-stat"><span>${icon('soldier')}${esc(t('top.soldiers'))}</span><b data-res="soldier">${fmtInt(st.domain.soldiers)}</b></div>
        <div class="st-stat"><span>${icon('potion')}${esc(L({ ko: '물약', ja: '薬' }))}</span><b data-res="potion">${fmt(st.potion)}</b></div>
        <div class="st-stat"><span>${icon('users')}${esc(L({ ko: '인구', ja: '人口' }))}</span><b>${fmt(residentCount(st))}</b></div>
      </div>

      <div class="sec-label">${esc(L({ ko: '영지 운영', ja: '領地運営' }))}</div>
      <div class="st-grid">
        ${stewardCard('domain:rank', 'crown', L(TAB_LABEL.rank), L(rank.name))}
        ${stewardCard('domain:knight', 'shield', L(TAB_LABEL.knight), `Lv ${st.domain.knightLv || 1}`)}
        ${stewardCard('domain:school', 'book', L(TAB_LABEL.school), `${(st.domain.students || []).filter((c) => c.grad).length}/${SCHOOL_TOTAL}`)}
        ${stewardCard('domain:territory', 'flag', L(TAB_LABEL.territory), `${Math.round(kingdomBonus(st).incomeMul * 100)}%`)}
        ${stewardCard('domain:dispatch', 'users', L(TAB_LABEL.dispatch), `${A.dispatchCap(st)}/3`)}
        ${stewardCard('domain:kingdom', 'globe', L(TAB_LABEL.kingdom), `${kb.count}/8`)}
        ${st.domain.king ? stewardCard('domain:empire', 'star', L(TAB_LABEL.empire), L({ ko: '정치·시장·연구', ja: '政治・市場・研究' })) : ''}
        ${stewardCard('store', 'shop', L({ ko: '상점', ja: '商店' }), L({ ko: '수정·골드 교환', ja: '水晶・金貨交換' }))}
      </div>

      <div class="sec-label mt">${esc(L({ ko: '기록', ja: '記録' }))}</div>
      <div class="st-list">
        ${stewardCard('quests', 'scroll', t('adv.quests'), `${qDone}/${qs.length}`, questReady ? 'dot' : '')}
        ${stewardCard('ach', 'star', t('adv.achievements'), `${aDone}/${ach.length}`)}
        ${stewardCard('settings', 'gear', t('top.settings'), t('set.save'))}
      </div>

      <button class="st-cheat" data-act="stewardGo" data-go="cheat">🧪 ${esc(t('cheat.title'))}</button>
    </div>`;
  openSheet(body, 'sheet-steward');
  sfx('open');
}

/* ---------------- 액션 ---------------- */
act('openSteward', () => {
  openSteward();
});

act('stewardGo', (d) => {
  closeSheet();
  const go = d.go || '';
  setTimeout(() => {
    UIState.stewardOpen = false;
    if (go.startsWith('domain:')) { openDomain(go.slice(7)); return; }
    if (go === 'quests') { showQuests(); return; }
    if (go === 'ach') { showAchievements(); return; }
    if (go === 'store' && ACT.storeOpen) { ACT.storeOpen({}); return; }
    if (go === 'settings' && ACT.settings) { ACT.settings({}); return; }
    if (go === 'cheat') { openCheatSheet(); }
  }, 180);
});

act('openDomain', (d) => {
  sfx('open');
  openDomain(d.tab);
});

act('openIncome', () => {
  openIncomeSheet();
});

act('domTab', (d) => {
  UIState.domainTab = d.tab;
  const box = document.getElementById('domain-body');
  if (box) box.innerHTML = domainHTML();
});

act('schoolSub', (d) => {
  UIState.schoolTab = d.sub;
  const box = document.getElementById('domain-body');
  if (box) box.innerHTML = domainHTML();
});

act('buildWall', () => {
  const r = A.buildWall();
  if (!r.ok) {
    const msg = r.reason === 'gold' ? t('toast.gold') : r.reason === 'crystal' ? t('toast.crystal') : t('toast.locked');
    toast(msg, { kind: 'warn', icon: 'gold' });
    sfx('error');
    return;
  }
  sfx('build');
  UIState.domainTab = 'rank';
  refreshUI();
  openDomain('rank');
});

act('buildCastle', () => {
  const r = A.buildCastle();
  if (!r.ok) {
    const msg = r.reason === 'gold' ? t('toast.gold') : r.reason === 'crystal' ? t('toast.crystal') : t('toast.locked');
    toast(msg, { kind: 'warn', icon: 'crystal' });
    sfx('error');
    return;
  }
  sfx('win');
  closeModal();
  UIState.domainTab = 'rank';
  refreshUI();
});

act('upgradeCastle', () => {
  const r = A.upgradeCastle();
  if (!r.ok) {
    toast(r.reason === 'max' ? t('toast.castleMax') : t('toast.gold'), { kind: 'warn', icon: 'gold' });
    sfx('error');
    return;
  }
  sfx('build');
  toast(t('dom.castleLv', { n: r.lv }), { icon: 'castle' });
  refreshUI();
  openDomain('rank');
});

act('crown', async () => {
  const st = s();
  const ok = await confirmBox({
    title: t('dom.kingTitle'),
    body: L({ ko: '국왕으로 즉위하면 대륙 지도가 열리고, 실시간 행군·공성 전략전을 할 수 있어요.', ja: '国王に即位すると大陸地図が開き、リアルタイムの行軍・攻城戦略戦ができます。' }),
    ok: t('dom.crown'),
    cancel: t('common.cancel'),
  });
  if (!ok) return;
  const r = A.promoteKing();
  if (!r.ok) {
    const map = { gold: 'toast.gold', crest: 'toast.crest', nodes: 'dom.nodesReq', castleLv: 'dom.castleLvReq', knightLv: 'dom.knightLvReq' };
    toast(t(map[r.reason] || 'toast.locked'), { kind: 'warn' });
    sfx('error');
    return;
  }
  sfx('win');
  toast(t('toast.king'), { icon: 'crown' });
  refreshUI();
  openDomain('rank');
});

act('trainKnights', () => {
  const r = A.trainKnights();
  if (!r.ok) {
    toast(r.reason === 'max' ? t('kn.max') : t('toast.gold'), { kind: 'warn', icon: 'gold' });
    sfx('error');
    return;
  }
  sfx('level');
  toast(`${t('kn.lv', { n: r.lv })}`, { icon: 'sword' });
  refreshUI();
  openDomain('knight');
});

act('enrollStudent', () => {
  const r = A.enrollStudent();
  if (!r.ok) {
    toast(r.reason === 'gold' ? t('toast.gold') : t('toast.locked'), { kind: 'warn', icon: 'gold' });
    sfx('error');
    return;
  }
  sfx('unlock');
  toast(t('toast.enrolled'), { icon: 'book' });
  refreshUI();
  openDomain('school');
});

act('gradPick', (d) => {
  const st = s();
  const c = (st.domain.students || []).find((x) => x.id === d.id);
  if (!c) return;
  const body = `
    <div class="assign-sheet">
      <div class="as-head">${esc(c.name ? L(c.name) : '')} · ${esc(t('sch.graduate'))}</div>
      <p class="as-note">${esc(t('sch.assignNote'))}</p>
      <div class="as-grid">
        ${BUILDINGS.map((bd) => {
    const b = st.buildings[bd.id];
    const open = b && b.lv > 0;
    const on = c.assigned === bd.id;
    const n = (st.domain.students || []).filter((x) => x.grad && x.assigned === bd.id).length;
    return `<button class="as-chip ${on ? 'on' : ''}" data-act="assignGrad" data-id="${c.id}" data-bid="${bd.id}" ${open ? '' : 'disabled'}>
      <span class="as-name">${esc(L(bd.name))}</span>
      <span class="as-num">${n}${esc(L({ ko: '명', ja: '人' }))} · +${Math.round(n * GRAD_BONUS * 100)}%</span>
    </button>`;
  }).join('')}
        <button class="as-chip off" data-act="assignGrad" data-id="${c.id}" data-bid="">
          <span class="as-name">${esc(t('sch.gradLeft'))}</span>
          <span class="as-num">—</span>
        </button>
      </div>
      <button class="btn btn-ghost wide" data-close="sheet">${esc(t('common.close'))}</button>
    </div>`;
  openSheet(body, 'sheet-assign');
});

act('assignGrad', (d) => {
  const r = A.assignStudent(d.id, d.bid || null);
  if (!r.ok) { toast(t('toast.locked'), { kind: 'warn' }); return; }
  sfx('click');
  closeSheet();
  refreshUI();
  openDomain('school');
});

act('holdClass', () => {
  const r = A.holdClass();
  if (!r.ok) {
    toast(r.reason === 'gold' ? t('toast.gold') : t('toast.locked'), { kind: 'warn', icon: 'gold' });
    sfx('error');
    return;
  }
  sfx('unlock');
  if (r.graduated) toast(t('toast.graduated'), { icon: 'book' });
  else toast(L({ ko: `${r.kids}명 수업 · 성장 +${r.gained}`, ja: `${r.kids}人授業 · 成長 +${r.gained}` }), { icon: 'book' });
  refreshUI();
  openDomain('school');
});

act('recruit', () => {
  const r = A.recruitSoldiers();
  if (!r.ok) {
    toast(r.reason === 'max' ? t('toast.max') : t('toast.gold'), { kind: 'warn', icon: 'gold' });
    sfx('error');
    return;
  }
  sfx('coin');
  toast(t('toast.soldiers', { n: r.add }), { icon: 'soldier' });
  refreshUI();
  openDomain('territory');
});

act('trainArmy', () => {
  const r = A.trainSoldiers();
  if (!r.ok) {
    toast(r.reason === 'max' ? t('toast.max') : t('toast.gold'), { kind: 'warn', icon: 'gold' });
    sfx('error');
    return;
  }
  sfx('level');
  toast(t('army.trainLv', { n: r.lv }), { icon: 'shield' });
  refreshUI();
  openDomain('territory');
});

act('attackNode', (d) => {
  const pv = A.nodePreview(d.id);
  if (!pv) return;
  const r = A.attackNode(d.id);
  if (!r.ok) {
    toast(t('toast.locked'), { kind: 'warn' });
    return;
  }
  const n = NODES.find((x) => x.id === d.id);
  refreshUI();
  startWar({
    title: n ? L(n.name) : '',
    subtitle: `${t('dom.reqArmy')} ${fmtInt(pv.req)}`,
    myPower: r.my,
    enemyPower: pv.req,
    win: r.win,
    kind: 'node',
    vanguard: A.army().vanguard,
    soldier: r.breakdown ? r.breakdown.soldier : undefined,
    breakdown: r.breakdown || null,
    enemyEl: r.breakdown ? r.breakdown.enemyEl : (n ? n.el : null),
    allyCount: Math.max(3, Math.min(6, Math.round(pv.soldiers / 45) + 2)),
    enemyCount: Math.max(3, Math.min(6, Math.round(pv.enemy / 2))),
    onDone: () => {
      if (r.win) toast(t('toast.nodeWin', { name: n ? L(n.name) : '' }), { icon: 'flag' });
      else toast(`${t('toast.nodeLose')} (${fmtInt(r.my)}/${fmtInt(r.req)})`, { kind: 'warn', icon: 'soldier' });
      refreshUI();
      openDomain('territory');
    },
  });
});

act('recommendFor', (d) => {
  const r = A.autoPartyFor(d.el || null);
  if (!r.ok) { toast(t('adv.partyEmpty'), { kind: 'warn', icon: 'users' }); sfx('error'); return; }
  sfx('level');
  toast(t('dmg.recommendDone', { n: fmtInt(r.gained) }), { icon: 'users' });
  refreshUI();
  refreshDomainBody();
});

act('kingdomInfo', (d) => {
  sfx('open');
  openKingdomSheet(d.id);
});

act('sendCampaign', (d) => {
  const r = A.sendCampaign(d.id);
  if (!r.ok) {
    const map = { locked: 'king.locked', owned: 'king.own', busy: 'king.busy' };
    toast(t(map[r.reason] || 'toast.locked'), { kind: 'warn' });
    sfx('error');
    return;
  }
  sfx('build');
  closeSheet();
  toast(t('king.march'), { icon: 'flag' });
  refreshUI();
  openDomain('kingdom');
});

act('claimCampaign', (d) => {
  const camp = (s().domain.campaigns || []).find((c) => c.id === d.id) || null;
  const r = A.claimCampaign(d.id);
  if (!r.ok) {
    toast(r.reason === 'wait' ? t('toast.wait') : t('toast.locked'), { kind: 'warn' });
    sfx('error');
    return;
  }
  closeSheet();
  const k = r.kingdom;
  UIState.siegeSeen = Object.assign({}, UIState.siegeSeen, { [d.id]: true });
  refreshUI();
  startWar({
    ...siegeOpts(k, camp),
    win: r.win,
    onDone: () => {
      if (r.win) toast(t('toast.kingdomWin', { name: L(k.name) }), { icon: 'crown' });
      else toast(t('toast.kingdomLose', { name: L(k.name) }), { kind: 'warn', icon: 'shield' });
      refreshUI();
      openDomain('kingdom');
    },
  });
});

/** 공성/행군 중이거나 끝난 캠페인의 전투 옵션 */
function siegeOpts(k, camp) {
  const ar = A.army();
  const info = A.combatInfo('kingdom', k.id);
  const my = camp && camp.power ? camp.power : (info ? info.total : ar.power);
  const now = Date.now();
  const ph = camp ? (now < camp.arriveAt ? 'march' : 'siege') : 'siege';
  return {
    title: L(k.name),
    subtitle: `${L(k.trait)} · ${t(ph === 'march' ? 'king.march' : 'king.siege')}`,
    myPower: my,
    enemyPower: k.req,
    win: camp ? !!camp.win : my >= k.req,
    kind: 'kingdom',
    allyCount: 4,
    enemyCount: 5,
    vanguard: ar.vanguard,
    soldier: info ? info.soldier : ar.soldierPower,
    breakdown: info,
    enemyEl: k.el || null,
  };
}

/** 행군·공성 중: 지휘 화면(실시간) */
act('watchSiege', (d) => {
  const st = s();
  const camp = (st.domain.campaigns || []).find((c) => !c.claimed && (!d.id || c.kingdom === d.id))
    || (st.domain.campaigns || []).find((c) => !c.claimed);
  if (!camp) return;
  const k = KINGDOM_BY_ID[camp.kingdom];
  if (!k) return;
  sfx('open');
  closeSheet();
  const livePhase = A.kingdomList().find((x) => x.id === k.id) || null;
  startWar({
    ...siegeOpts(k, camp),
    mode: 'live',
    phase: livePhase ? livePhase.phase : 'siege',
    remain: livePhase ? livePhase.remain : 0,
    onDone: () => {
      UIState.siegeSeen = Object.assign({}, UIState.siegeSeen, { [camp.id]: true });
      refreshUI();
      openDomain('kingdom');
    },
  });
});

/** 끝난 캠페인 다시 보기 */
act('viewBattle', (d) => {
  const st = s();
  const camp = (st.domain.campaigns || []).find((c) => c.id === d.id);
  if (!camp) return;
  const k = KINGDOM_BY_ID[camp.kingdom];
  if (!k) return;
  sfx('open');
  closeSheet();
  const opts = siegeOpts(k, camp);
  UIState.siegeSeen = Object.assign({}, UIState.siegeSeen, { [camp.id]: true });
  startWar({
    ...opts,
    win: !!camp.win,
    onDone: () => { refreshUI(); openDomain('kingdom'); },
  });
});

act('crestExchange', async () => {
  const ok = await confirmBox({ title: t('king.crestEx'), body: t('king.crestExBody'), ok: t('common.ok'), cancel: t('common.cancel') });
  if (!ok) return;
  const r = A.crestExchange();
  if (!r.ok) { toast(t('toast.crest'), { kind: 'warn', icon: 'crown' }); sfx('error'); return; }
  sfx('coin');
  // 보상은 r.got에서 만든다 — 아이콘은 내부 마크업이므로 html 토스트로 넘긴다
  const gotTx = (r.got || [])
    .filter((g) => g && g.n)
    .map((g) => `<span class="toast-rw">${icon(g.t)}+${fmt(g.n)}</span>`)
    .join('');
  toast(gotTx || esc(t('king.crestEx')), { icon: 'crown', html: true });
  refreshUI();
  openDomain('kingdom');
});


/* ---------------- 파견 액션 (4C-2) ---------------- */
act('dspStart', (d) => {
  UIState.dspSlot = Number(d.slot) || 0;
  UIState.dspPick = [];
  sfx('open');
  openDispatchSheet();
});

act('dspPick', (d) => {
  const pick = (UIState.dspPick || []).slice();
  const i = pick.indexOf(d.id);
  if (i >= 0) pick.splice(i, 1);
  else {
    if (pick.length >= TEAM_SIZE) {
      toast(t('dsp.members', { a: pick.length, b: TEAM_SIZE }), { kind: 'warn', icon: 'users' });
      sfx('error');
      return;
    }
    pick.push(d.id);
  }
  UIState.dspPick = pick;
  sfx('click');
  openDispatchSheet();
});

act('dspAuto', () => {
  const info = A.dispatchInfo();
  const slot = info.slots[Math.max(0, Math.min(2, UIState.dspSlot || 0))];
  if (!slot || !slot.mission) return;
  UIState.dspPick = autoPickFor(slot.mission);
  sfx('level');
  openDispatchSheet();
});

act('dspGo', () => {
  const info = A.dispatchInfo();
  const slot = info.slots[Math.max(0, Math.min(2, UIState.dspSlot || 0))];
  if (!slot || !slot.mission) return;
  const r = A.startDispatch(slot.i, slot.mission.id, UIState.dspPick || []);
  if (!r.ok) {
    const msg = r.reason === 'tags' ? t('dsp.notEnough')
      : r.reason === 'busy' ? t('dsp.note')
        : r.reason === 'cap' ? t('toast.locked') : t('toast.locked');
    toast(msg, { kind: 'warn', icon: 'users' });
    sfx('error');
    return;
  }
  sfx('build');
  closeSheet();
  toast(t('dsp.sent', { name: L(r.mission.name), n: r.mission.hours }), { icon: 'flag' });
  refreshUI();
  openDomain('dispatch');
});

act('dspClaim', (d) => {
  const r = A.claimDispatch(Number(d.slot) || 0);
  if (!r.ok) {
    toast(r.reason === 'wait' ? t('toast.wait') : t('toast.locked'), { kind: 'warn', icon: 'clock' });
    sfx('error');
    return;
  }
  sfx('win');
  const parts = [
    r.gold ? `<span class="toast-rw">${icon('gold')}+${fmt(r.gold)}</span>` : '',
    r.got && r.got.some((g) => g.t === 'crystal') ? `<span class="toast-rw">${icon('crystal')}+${(r.got.find((g) => g.t === 'crystal') || {}).n}</span>` : '',
    r.got && r.got.some((g) => g.t === 'potion') ? `<span class="toast-rw">${icon('potion')}+${(r.got.find((g) => g.t === 'potion') || {}).n}</span>` : '',
    r.got && r.got.some((g) => g.t === 'imperial') ? `<span class="toast-rw">${icon('crown')}+${(r.got.find((g) => g.t === 'imperial') || {}).n}</span>` : '',
    r.shards ? `<span class="toast-rw">${icon('star')}+${r.shards}</span>` : '',
  ].filter(Boolean).join('');
  const title = `${esc(t('dsp.claimed', { name: L(r.mission.name) }))}${r.great ? ` · ${esc(t('dsp.great'))}` : ''}`;
  toast(`${title}<div class="toast-rws">${parts}</div>`, { icon: r.great ? 'star' : 'flag', html: true, ms: 3400 });
  for (const def of r.joined || []) {
    setTimeout(() => toast(t('dsp.join', { name: L(def.name) }), { icon: 'heart', ms: 3200 }), 700);
  }
  refreshUI();
  openDomain('dispatch');
});

/* ---------------- 치트 액션 ---------------- */
act('openCheat', () => {
  sfx('click');
  openCheatSheet();
});

act('cheat', (d) => {
  const key = d.key;
  const r = A.cheat(key);
  if (!r.ok) {
    toast(r.reason === 'none' ? t('cheat.needCampaign') : t('toast.locked'), { kind: 'warn', icon: 'lock' });
    sfx('error');
    return;
  }
  saveNow();
  const echo = {
    steward: ['cheat.steward', 'castle'],
    king: ['cheat.king', 'crown'],
    gold: ['cheat.gold', 'gold'],
    crystal: ['cheat.crystal', 'crystal'],
    ticket: ['cheat.ticket', 'ticket'],
    soldiers: ['cheat.soldiers', 'soldier'],
    potion: ['cheat.potion', 'potion'],
    fellows: ['cheat.fellows', 'heart'],
    arrive: ['king.siege', 'flag'],
    siegeDone: ['war.siegeDone', 'sword'],
    halt: ['mods.haltShort', 'soldier'],
  };
  if (key === 'emperor') {
    sfx('win');
    toast(t('cheat.emperorV4'), { icon: 'crown', ms: 4200 });
  } else if (echo[key]) {
    sfx(key === 'king' || key === 'siegeDone' ? 'win' : 'click');
    toast(t(echo[key][0]), { icon: echo[key][1] });
  }
  refreshUI();
  refreshDomainBody();
  // 공성 즉시 완료는 결전 화면이 위로 올라오므로 시트를 닫고, 나머지는 이어서 누를 수 있게 다시 그린다
  if (key === 'siegeDone') closeSheet();
  else openCheatSheet();
});
