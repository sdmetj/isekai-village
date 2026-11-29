// [영지 정보] — 계급·성 / 기사단 / 학교 / 영토(병사·점령전)
import { CASTLE, BUILDING_BY_ID } from '../data/buildings.js?v=2.1.0';
import { RANKS, FUTURE_RANKS, NODES, KNIGHT_MAX, knightCost, knightPowerBonus, knightArmyBonus, SCHOOL_MAX_STUDENTS, enrollCost, soldierCap, GRAD_POINTS, gradIncomeBonus } from '../data/domain.js?v=2.1.0';
import * as B from '../core/balance.js?v=2.1.0';
import * as A from '../core/actions.js?v=2.1.0';
import { G } from '../core/state.js?v=2.1.0';
import {
  t, L, fmt, fmtInt, icon, act, esc, UIState, openModal, closeModal, toast, bar, refreshUI,
} from './common.js?v=2.1.0';
import { buildingImg, rankEmblem } from './sprites.js?v=2.1.0';
import { sfx } from '../audio.js?v=2.1.0';

const s = () => G.s;

const TABS = ['rank', 'knight', 'school', 'territory'];

export function openDomain(tab) {
  const next = TABS.includes(tab) ? tab : (TABS.includes(UIState.domainTab) ? UIState.domainTab : 'rank');
  UIState.domainTab = next;
  const st = s();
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
    ${need != null ? `<span class="chk-num">${now}/${need}</span>` : ''}
  </div>`;
}

function domainHTML() {
  const st = s();
  const tab = TABS.includes(UIState.domainTab) ? UIState.domainTab : 'rank';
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
      <button class="icon-btn dom-x" data-close="modal" aria-label="${t('common.close')}">${icon('x')}</button>
    </div>
    <div class="dom-tabs">
      ${TABS.map((id) => `<button class="dom-tab ${tab === id ? 'on' : ''}" data-act="domTab" data-tab="${id}">
        ${icon(id === 'rank' ? 'crown' : id === 'knight' ? 'sword' : id === 'school' ? 'book' : 'flag')}
        <span>${esc({
          rank: L({ ko: '계급', ja: '階級' }),
          knight: L({ ko: '기사단', ja: '騎士団' }),
          school: L({ ko: '학교', ja: '学校' }),
          territory: L({ ko: '영토', ja: '領土' }),
        }[id])}</span>
      </button>`).join('')}
    </div>
    <div class="dom-body">
      ${tab === 'rank' ? rankTab() : tab === 'knight' ? knightTab() : tab === 'school' ? schoolTab() : territoryTab()}
    </div>`;
}

/* ---------------- 계급 ---------------- */
function rankTab() {
  const st = s();
  const tier = B.rankTier(st);
  const checks = B.promoteChecks(st);
  const allOk = checks.every((c) => c.ok);
  const wall = A.wallStatus();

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
          <div class="bc-cost">${icon('gold')}${fmtInt(CASTLE.wall.cost.gold)} G<span class="dot">·</span>${icon('crystal')}${CASTLE.wall.cost.crystal}</div>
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
            <div class="bc-cost">${icon('gold')}${fmtInt(CASTLE.castle.cost.gold)} G<span class="dot">·</span>${icon('crystal')}${CASTLE.castle.cost.crystal}</div>
          </div>
          <button class="btn btn-primary sm bc-btn ${st.gold >= CASTLE.castle.cost.gold && st.crystal >= CASTLE.castle.cost.crystal ? '' : 'is-disabled'}" data-act="buildCastle">${esc(t('dom.promote'))}</button>
        </div>`
      : `<div class="build-card locked">
          <div class="bc-art dim">${buildingImg('castle')}</div>
          <div class="bc-body"><div class="bc-title">${esc(L(CASTLE.castle.name))}</div>
          <p class="bc-desc">${esc(t('dom.castleOnly'))}</p></div>
          <span class="bc-lock">${icon('lock')}</span>
        </div>`;

  return `
    <div class="rank-banner">
      <div class="rb-emblem">${rankEmblem(tier)}</div>
      <div class="rb-text">
        <div class="rb-rank">${esc(L(B.rankOf(st).name))}</div>
        <p class="rb-desc">${esc(L(B.rankOf(st).desc))}</p>
      </div>
    </div>

    ${tier === 0 ? `
    <div class="sec-title">${esc(t('dom.next'))} · ${esc(L(RANKS[1].name))}</div>
    <div class="req-card">
      ${checkRow(checks[0].ok, t('dom.buildings', { a: checks[0].now, b: checks[0].need }))}
      ${checkRow(checks[1].ok, t('dom.minLv', { n: checks[1].need }), checks[1].now, checks[1].need)}
      ${checkRow(checks[2].ok, L(CASTLE.wall.name))}
      ${checkRow(checks[3].ok, L(CASTLE.castle.name))}
      <div class="req-note ${allOk ? 'ready' : ''}">${esc(allOk ? t('dom.promoteReady') : t('dom.promoteNeed'))}</div>
    </div>` : `
    <div class="rank-done">
      ${icon('crown')}<span>${esc(L({ ko: '성주 단계가 열렸어요. 기사단·학교·영토를 다룰 수 있어요.', ja: '城主段階が開きました。騎士団・学校・領土を扱えます。' }))}</span>
    </div>`}

    ${wallCard}
    ${castleCard}

    <div class="sec-title">${esc(t('dom.roadmap'))}</div>
    <div class="roadmap">
      ${RANKS.map((r, i) => {
        const state = i < tier ? 'done' : i === tier ? 'now' : 'next';
        const future = i > 1;
        return `<div class="rm-row ${state}">
          <span class="rm-dot">${i <= tier ? icon(i === tier ? 'crown' : 'check') : icon('lock')}</span>
          <div class="rm-txt">
            <div class="rm-name">${esc(L(r.name))} ${i === tier ? `<small>${esc(t('dom.current'))}</small>` : ''}${future ? `<small class="soon">${esc(t('dom.notReady'))}</small>` : ''}</div>
            <div class="rm-desc">${esc(L(r.desc))}</div>
            ${future ? `<div class="rm-req">${(FUTURE_RANKS[i - 2] ? L(FUTURE_RANKS[i - 2].req) : []).map((x) => `<span>${esc(x)}</span>`).join('')}</div>
            <div class="rm-note">${esc(future && FUTURE_RANKS[i - 2] ? L(FUTURE_RANKS[i - 2].note) : '')}</div>` : ''}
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
      </div>
      <button class="btn btn-primary wide ${st.gold < cost || lv >= KNIGHT_MAX ? 'is-disabled' : ''}" data-act="trainKnights" ${lv >= KNIGHT_MAX ? 'disabled' : ''}>
        ${lv >= KNIGHT_MAX ? esc(t('kn.max')) : `<span>${esc(t('kn.train'))} · Lv ${lv + 1}</span><small>${icon('gold')}${fmtInt(cost)}</small>`}
      </button>
      <div class="fac-note">${icon('power')} ${esc(L({ ko: '기사단이 강해지면 출정 전투력과 병력이 함께 올라요.', ja: '騎士団が強くなると出撃戦力と兵力が一緒に上がります。' }))}</div>
    </div>`;
}

/* ---------------- 학교 ---------------- */
function schoolTab() {
  const st = s();
  if (!st.domain.castle) return lockedPanel('school');
  const students = st.domain.students || [];
  const nonGrad = students.filter((c) => !c.grad);
  const cost = enrollCost(students.length);
  const canEnroll = nonGrad.length < SCHOOL_MAX_STUDENTS && students.length < 9;

  return `
    <div class="facility">
      <div class="fac-art">${buildingImg('school')}</div>
      <div class="fac-head">
        <div class="fac-name">${esc(L(CASTLE.school.name))}</div>
        <div class="fac-lv">${esc(t('sch.students', { a: nonGrad.length, b: SCHOOL_MAX_STUDENTS }))}</div>
      </div>
      <p class="fac-desc">${esc(L(CASTLE.school.desc))}</p>

      <div class="stu-list">
        ${students.length ? students.map((c) => {
          const pct = Math.min(1, c.pts / GRAD_POINTS);
          const b = c.assigned ? BUILDING_BY_ID[c.assigned] : null;
          return `<div class="stu ${c.grad ? 'grad' : ''}">
            <div class="stu-top">
              <span class="stu-name">${esc(c.name ? L(c.name) : '—')}</span>
              ${c.grad ? `<span class="stu-done">${icon('check')} ${esc(L({ ko: '졸업', ja: '卒業' }))}</span>` : `<span class="stu-pct">${Math.floor(pct * 100)}%</span>`}
            </div>
            ${c.grad ? '' : bar(pct, 'stu-bar')}
            ${c.grad ? `
              <div class="stu-assign">
                ${b ? `<span class="stu-where">${esc(t('sch.assigned', { b: L(b.name) }))} · +${Math.round(gradIncomeBonus(1) * 100)}%</span>` : `<span class="stu-where dim">${esc(t('sch.assign'))}</span>`}
                <div class="stu-btns">
                  ${Object.keys(st.buildings).map((bid) => {
                    const bd = BUILDING_BY_ID[bid];
                    if (!bd) return '';
                    return `<button class="mini-tag ${c.assigned === bid ? 'on' : ''}" data-act="assignStudent" data-id="${c.id}" data-bid="${bid}">${esc(L(bd.name))}</button>`;
                  }).join('')}
                </div>
              </div>` : ''}
          </div>`;
        }).join('') : `<div class="stu-empty">${esc(t('sch.empty'))}</div>`}
      </div>

      <button class="btn btn-primary wide ${canEnroll && st.gold >= cost ? '' : 'is-disabled'}" data-act="enrollStudent" ${canEnroll ? '' : 'disabled'}>
        ${esc(t('sch.enroll'))}<small>${icon('gold')}${fmtInt(cost)}</small>
      </button>
      ${nonGrad.length ? `<button class="btn btn-soft wide" data-act="holdClass" style="margin-top:6px">
        ${esc(t('sch.class'))}<small>${icon('gold')}${fmtInt(A.classCost())}</small>
      </button>` : ''}
      <div class="fac-note">${icon('book')} ${esc(t('sch.gradNote'))} · ${esc(t('sch.classNote'))}</div>
    </div>`;
}

/* ---------------- 영토 ---------------- */
function territoryTab() {
  const st = s();
  if (!st.domain.castle) return lockedPanel('territory');
  const ar = A.army();
  const nodes = A.nodeList();
  const owned = nodes.filter((n) => n.owned).length;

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
      <div class="army-btns">
        <button class="btn btn-soft ${ar.soldiers >= ar.cap || st.gold < ar.recruit ? 'is-disabled' : ''}" data-act="recruit" ${ar.soldiers >= ar.cap ? 'disabled' : ''}>
          ${esc(t('army.recruit'))}<small>${icon('gold')}${fmtInt(ar.recruit)}</small>
        </button>
        <button class="btn btn-soft ${ar.train >= 20 || st.gold < ar.trainCost ? 'is-disabled' : ''}" data-act="trainArmy" ${ar.train >= 20 ? 'disabled' : ''}>
          ${esc(t('army.train'))}<small>${icon('gold')}${fmtInt(ar.trainCost)}</small>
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
            <div class="node-name">${esc(L(n.name))} ${n.owned ? `<small>${esc(t('dom.owned'))}</small>` : ''}</div>
            <div class="node-desc">${esc(L(n.desc))}</div>
            <div class="node-meta">${icon('soldier')} ${esc(t('dom.reqArmy'))} ${fmtInt(n.req)} · ${icon('gold')} +${n.tax}${t('common.perSec')}</div>
          </div>
          ${n.owned
            ? `<span class="node-check">${icon('check')}</span>`
            : `<button class="btn btn-primary sm ${n.ok ? '' : 'is-disabled'}" data-act="attackNode" data-id="${n.id}">${esc(t('dom.attack'))}</button>`}
        </div>`).join('')}
    </div>
    <div class="fac-note">${icon('gold')} ${esc(t('dom.taxTotal', { n: fmt(B.domainTax(st)) }))}</div>`;
}

function lockedPanel(kind) {
  const art = kind === 'knight' ? 'knights' : kind === 'school' ? 'school' : 'barracks';
  return `<div class="facility locked">
    <div class="fac-art dim">${buildingImg(art)}</div>
    <div class="lock-big">${icon('lock')}</div>
    <p class="fac-lock">${esc(t('dom.castleOnly'))}</p>
  </div>`;
}

/* ---------------- 액션 ---------------- */
act('openDomain', (d) => {
  sfx('open');
  openDomain(d.tab);
});

act('domTab', (d) => {
  UIState.domainTab = d.tab;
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
  toast(t('toast.rankUp', { rank: L(RANKS[1].name) }), { icon: 'crown' });
  closeModal();
  UIState.domainTab = 'rank';
  refreshUI();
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

act('assignStudent', (d) => {
  const r = A.assignStudent(d.id, d.bid);
  if (!r.ok) { toast(t('toast.locked'), { kind: 'warn' }); return; }
  sfx('click');
  const st = s();
  const c = (st.domain.students || []).find((x) => x.id === d.id);
  const bd = BUILDING_BY_ID[d.bid];
  if (c && bd) toast(t('toast.assigned', { name: c.name ? L(c.name) : '', b: L(bd.name) }), { icon: 'check' });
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
  const r = A.attackNode(d.id);
  if (!r.ok) {
    toast(t('toast.locked'), { kind: 'warn' });
    return;
  }
  const n = NODES.find((x) => x.id === d.id);
  if (!r.win) {
    sfx('lose');
    toast(`${t('toast.nodeLose')} (${fmtInt(r.my)}/${fmtInt(r.req)})`, { kind: 'warn', icon: 'soldier' });
    refreshUI();
    openDomain('territory');
    return;
  }
  sfx('win');
  toast(t('toast.nodeWin', { name: n ? L(n.name) : '' }), { icon: 'flag' });
  refreshUI();
  openDomain('territory');
});
