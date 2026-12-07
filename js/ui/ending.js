// [v5.0 완결] 대륙 통일 엔딩 · 뉴게임+ 계승
// 80스테이지(황제) 첫 격파 → 엔딩 모달(자동) · 모험의 '통일 기록' 버튼 → 같은 모달(다시 보기)
// 엔딩 모달의 [뉴게임+ 시작]은 곧바로 초기화하지 않고 계승 확인 모달을 거친다.
import { FELLOWS } from '../data/fellows.js?v=5.0';
import { RELICS } from '../data/relics.js?v=5.0';
import { BUILDINGS } from '../data/buildings.js?v=5.0';
import { ACHIEVEMENTS } from '../data/quests.js?v=5.0';
import { RANKS } from '../data/domain.js?v=5.0';
import * as A from '../core/actions.js?v=5.0';
import * as B from '../core/balance.js?v=5.0';
import { G } from '../core/state.js?v=5.0';
import { cycleMods, supportFor, CYCLE_POWER, CYCLE_GOLD, CYCLE_ENEMY, isEndgame } from '../core/cycle.js?v=5.0';
import {
  t, L, fmt, fmtInt, icon, act, esc, UIState, openModal, closeModal, toast, refreshUI,
} from './common.js?v=5.0';
import { fillNames } from '../data/i18n.js?v=5.0';
import { saveNow } from '../core/save.js?v=5.0';
import { sfx } from '../audio.js?v=5.0';

/* ---------- 통일 통계 — 전부 실제 세이브 상태에서 센다 ---------- */
export function endingStats() {
  const s = G.s;
  const cm = cycleMods(s);
  let bSum = 0;
  let bN = 0;
  for (const def of BUILDINGS) {
    const b = s.buildings[def.id];
    if (b && b.lv) { bSum += b.lv; bN += 1; }
  }
  const fellows = Object.keys(s.fellows || {}).length;
  const relics = Object.keys((s.v4 && s.v4.relics && s.v4.relics.owned) || {}).length;
  const achieve = Object.keys(s.achieve || {}).length;
  const abyss = Math.max(0, Number((s.v4 && s.v4.abyss && s.v4.abyss.best) || 0));
  const power = Math.max(Number(s.endgame && s.endgame.bestPower) || 0, Math.round(B.teamPower(s)));
  return {
    cycle: (s.endgame && s.endgame.lastCycle) || cm.cycle,
    fellows,
    fellowTotal: FELLOWS.length,
    relics,
    relicTotal: RELICS.length,
    achieve,
    achieveTotal: ACHIEVEMENTS.length,
    abyss,
    power,
    buildings: bSum,
    builtCount: bN,
    buildingTotal: BUILDINGS.length,
    avg: bN ? bSum / bN : 0,
  };
}

const pctText = (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}%`;
const vars = () => ({
  lord: (G.s && G.s.lordName) || L({ ko: '영주', ja: '領主' }),
  territory: (G.s && G.s.territory) || L({ ko: '새벽빛 영지', ja: '暁の領地' }),
});

/* ---------- 1. 대륙 통일 엔딩 ---------- */
/** 엔딩 카드가 떠 있는 동안 업적·보상 토스트가 버튼을 덮지 않게 걷어낸다 */
function quietToasts() {
  const root = document.getElementById('toast-root');
  if (root) root.innerHTML = '';
}

export function openEnding() {
  const s = G.s;
  if (!s) return;
  quietToasts();
  const st = endingStats();
  const gate = A.canNewGamePlus();
  const epi = fillNames(t('end.epilogue'), vars())
    .split('\n')
    .map((p) => `<p>${esc(p)}</p>`)
    .join('');
  const tile = (label, value, sub) => `<div class="end-tile">
      <span>${esc(label)}</span>
      <b>${value}</b>
      ${sub ? `<small>${esc(sub)}</small>` : ''}
    </div>`;
  const body = `
    <div class="end-card">
      <div class="end-kicker">${esc(t('end.kicker'))}</div>
      <div class="end-title">${esc(t('end.title'))}</div>
      <div class="end-cycle">${esc(t('end.cycleLine', { n: st.cycle }))}</div>
      <div class="end-rule"></div>
      <div class="end-cap">${esc(t('end.statsTitle'))}</div>
      <div class="end-stats">
        ${tile(t('end.fellows'), esc(t('end.count', { a: st.fellows, b: st.fellowTotal })))}
        ${tile(t('end.power'), fmtInt(st.power))}
        ${tile(t('end.buildings'), esc(t('end.buildingsSub', { sum: st.buildings, avg: st.avg.toFixed(1) })))}
        ${tile(t('end.relics'), esc(t('end.count', { a: st.relics, b: st.relicTotal })))}
        ${tile(t('end.abyss'), esc(t('end.abyssValue', { n: st.abyss })))}
        ${tile(t('end.achieve'), esc(t('end.count', { a: st.achieve, b: st.achieveTotal })))}
      </div>
      <div class="end-epilogue">${epi}</div>
      <div class="end-foot">
        <button class="btn btn-ghost wide" data-close="modal">${esc(t('end.stay'))}</button>
        <button class="btn btn-primary wide ${gate.ok ? '' : 'is-disabled'}" data-act="ngAsk">${esc(t('end.ngplus'))}</button>
      </div>
      ${gate.ok ? '' : `<p class="end-fine">${esc(t('ng.locked'))}</p>`}
    </div>`;
  openModal({ body, cls: 'modal-end', bare: true, dismissible: true });
  sfx('level');
}

/* ---------- 2. 뉴게임+ 계승 확인 ---------- */
export function openNgConfirm() {
  const s = G.s;
  if (!s) return;
  if (!A.canNewGamePlus().ok) {
    toast(t('ng.locked'), { kind: 'warn', icon: 'lock' });
    sfx('error');
    return;
  }
  const cm = cycleMods(s);
  const st = endingStats();
  const next = cm.cycle + 1;
  const sup = supportFor(next);
  const nStep = next - 1;
  const nextBonus = { power: CYCLE_POWER * nStep, gold: CYCLE_GOLD * nStep, enemy: CYCLE_ENEMY * nStep };
  const resetLabel = L({ ko: '초기화', ja: 'リセット' });
  const rankNow = L(B.rankOf(s).name);
  const rankNext = L(RANKS[0].name);
  const row = (k, v, sub) => `<div class="ng-row"><span>${esc(k)}</span><b>${v}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`;
  const body = `
    <p class="ng-lead">${esc(t('ng.lead'))}</p>
    <div class="ng-cols">
      <div class="ng-block reset">
        <div class="ng-h">${icon('arrow')} ${esc(t('ng.reset'))}</div>
        ${row(t('ng.stage'), `${s.progress.stage} → 1`)}
        ${row(t('ng.buildings'), `Lv ${st.buildings} → Lv 1`)}
        ${row(t('ng.rank'), rankNow === rankNext ? esc(rankNext) : `${esc(rankNow)} → ${esc(rankNext)}`)}
        ${row(t('ng.growth'), esc(L({ ko: 'Lv 1 · 한계 0 · 각성 0', ja: 'Lv 1・限界 0・覚醒 0' })))}
        ${row(t('ng.currency'), `${fmt(s.gold)} → ${fmt(sup.gold)}`)}
        ${row(t('ng.systems'), esc(resetLabel))}
        ${row(t('ng.bonds'), esc(resetLabel))}
      </div>
      <div class="ng-block keep">
        <div class="ng-h">${icon('crown')} ${esc(t('ng.keep'))}</div>
        ${row(t('ng.cycle'), `${cm.cycle} → ${next}`)}
        ${row(t('ng.codex'), esc(t('end.count', { a: st.fellows, b: st.fellowTotal })))}
        ${row(t('ng.relicDex'), esc(t('end.count', { a: st.relics, b: st.relicTotal })))}
        ${row(t('ng.bonus'), `+${Math.round(nextBonus.power * 100)}% · +${Math.round(nextBonus.gold * 100)}%`, `${t('cyc.power')} · ${t('cyc.gold')}`)}
        ${row(t('ng.support'), `${fmt(sup.gold)} G · ${fmt(sup.crystal)} ${icon('crystal')}`)}
        ${row(t('ng.achieve'), esc(t('end.count', { a: st.achieve, b: st.achieveTotal })))}
      </div>
    </div>
    <div class="ng-bonus">
      <div><span>${esc(t('cyc.power'))}</span><b>+${Math.round(nextBonus.power * 100)}%</b><small>${esc(t('cyc.sub', { n: next }))}</small></div>
      <div><span>${esc(t('cyc.gold'))}</span><b>+${Math.round(nextBonus.gold * 100)}%</b><small>${esc(t('cyc.sub', { n: next }))}</small></div>
      <div><span>${esc(t('cyc.enemy'))}</span><b>+${Math.round(nextBonus.enemy * 100)}%</b><small>${esc(t('cyc.sub', { n: next }))}</small></div>
    </div>
    <p class="ng-warn">${esc(t('ng.warn'))}</p>`;
  openModal({
    title: esc(t('ng.title')),
    sub: esc(t('ng.sub')),
    body,
    cls: 'modal-tall modal-ng',
    foot: `<button class="btn btn-ghost" data-close="modal">${esc(t('ng.back'))}</button>
           <button class="btn btn-primary" data-act="ngStart">${esc(t('ng.confirm'))}</button>`,
  });
  sfx('open');
}

/* ---------- 3. HUD 회차 배지 → 회차 안내 ---------- */
export function openCycleInfo() {
  const s = G.s;
  if (!s) return;
  const cm = cycleMods(s);
  const st = endingStats();
  const next = supportFor(cm.cycle + 1);
  const body = `
    <div class="cyc-now">
      <span class="cyc-badge">${esc(t('cyc.sub', { n: cm.cycle }))}</span>
      <span class="cyc-now-tx">
        <b>${esc(t('cyc.clears', { n: (s.endgame && s.endgame.clears) || 0 }))}</b>
        <small>${esc(t('cyc.best', { n: fmtInt(st.power) }))}</small>
      </span>
    </div>
    <div class="cyc-rows">
      <div class="cyc-row"><span>${esc(t('cyc.power'))}</span><b>${pctText(cm.power)}</b><small>${esc(t('cyc.perCycle', { a: Math.round(CYCLE_POWER * 100) }))}</small></div>
      <div class="cyc-row"><span>${esc(t('cyc.gold'))}</span><b>${pctText(cm.gold)}</b><small>${esc(t('cyc.perCycle', { a: Math.round(CYCLE_GOLD * 100) }))}</small></div>
      <div class="cyc-row"><span>${esc(t('cyc.enemy'))}</span><b>${pctText(cm.enemy)}</b><small>${esc(t('cyc.perCycle', { a: Math.round(CYCLE_ENEMY * 100) }))}</small></div>
    </div>
    <p class="cyc-note">${esc(t('cyc.note'))}</p>
    ${isEndgame(s)
      ? `<button class="btn btn-soft wide" data-act="ending">${icon('scroll')} ${esc(t('cyc.openEnding'))}</button>`
      : `<p class="cyc-note">${esc(t('cyc.noClear'))}</p>`}
    ${isEndgame(s) ? `<p class="cyc-note">${esc(t('cyc.next'))} · ${esc(t('ng.support'))} ${fmt(next.gold)} G · ${fmt(next.crystal)} ${esc(L({ ko: '수정', ja: '水晶' }))}</p>` : ''}`;
  openModal({
    title: esc(t('cyc.title')),
    sub: esc(t('cyc.sub', { n: cm.cycle })),
    body,
    cls: 'modal-sm',
    foot: `<button class="btn btn-ghost" data-close="modal">${esc(t('common.close'))}</button>`,
  });
  sfx('click');
}

/* ---------- 액션 ---------- */
act('ending', () => { openEnding(); });
act('cycleInfo', () => { openCycleInfo(); });
act('ngAsk', () => { openNgConfirm(); });
act('ngStart', () => {
  const r = A.startNewGamePlus();
  if (!r.ok) {
    toast(t('ng.locked'), { kind: 'warn', icon: 'lock' });
    sfx('error');
    return;
  }
  UIState.tab = 'village';
  UIState.chapter = null;
  UIState.advSeg = 'stage';
  UIState.partyEdit = false;
  UIState.offline = null;
  closeModal();
  saveNow();
  refreshUI();
  sfx('level');
  toast(t('ng.done', { n: r.cycle }), { icon: 'crown', ms: 3200 });
});
