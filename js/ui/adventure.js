// [모험] — 출정 편성(5인) · 스테이지 40 · 던전 · 주간 보스
import { CHAPTERS, STAGES, STAGE_BY_N, MOB_NAMES } from '../data/stages.js?v=5.0';
import { DUNGEONS, BOSS_TIERS } from '../data/dungeons.js?v=5.0';
import { FELLOW_BY_ID, GRADE_META } from '../data/fellows.js?v=5.0';
import * as B from '../core/balance.js?v=5.0';
import * as A from '../core/actions.js?v=5.0';
import { G } from '../core/state.js?v=5.0';
import {
  t, L, fmt, fmtInt, fmtTime, icon, act, esc, UIState, toast, bar, refreshUI, portrait, gradeTag, elemChip,
} from './common.js?v=5.0';
import { monsterImg, chibiImg, asset } from './sprites.js?v=5.0';
import { startBattle } from './battle.js?v=5.0';
import { sfx } from '../audio.js?v=5.0';
import { abyssCardHTML } from './empire.js?v=5.0';
import { cycleMods } from '../core/cycle.js?v=5.0';

const s = () => G.s;

/* ---------------- 편성 ---------------- */
/** 지금 노리는 스테이지 — 편성 미리보기의 기준 적 속성 */
function targetStage(st) {
  return STAGE_BY_N[Math.min(STAGES.length, (st.progress.stage || 0) + 1)] || null;
}

function partyBar() {
  const st = s();
  const party = st.party || [];
  const target = targetStage(st);
  const enemyEl = target ? target.el : null;
  const syn = B.comboMods(st, enemyEl);
  const bp = B.battlePower(st, enemyEl);
  const formLabel = syn.formKind ? t('dmg.form.' + syn.formKind) : '';
  return `
  <div class="party-card">
    <div class="party-top">
      <div class="pp">
        <span class="pp-label">${esc(t('adv.myPower'))}</span>
        <span class="pp-val">${icon('power')}<b>${fmtInt(bp.total)}</b></span>
      </div>
      <div class="party-actions">
        <button class="btn btn-ghost sm" data-act="partyRecommend">${esc(t('dmg.recommend'))}</button>
        <button class="btn btn-ghost sm" data-act="partyToggle">${esc(UIState.partyEdit ? t('adv.partySave') : t('adv.partyEdit'))}</button>
      </div>
    </div>
    <div class="party-slots">
      ${[0, 1, 2, 3, 4].map((i) => {
        const id = party[i];
        const def = id ? FELLOW_BY_ID[id] : null;
        const f = id ? st.fellows[id] : null;
        if (!def || !f) {
          return `<div class="slot empty"><span>${icon('plus')}</span></div>`;
        }
        return `<button class="slot" data-act="partySlot" data-id="${id}" style="--gc:${(GRADE_META[def.grade] || GRADE_META.R).color}">
          <img src="${asset('assets/chibi/' + id + '.webp')}" alt="" draggable="false" />
          <span class="slot-el" style="--ec:${(B.ELEMENT_META[def.el] || {}).color || '#8fa6c8'}"></span>
          <span class="slot-lv">${f.lv}</span>
          ${UIState.partyEdit ? `<span class="slot-x">${icon('x')}</span>` : ''}
        </button>`;
      }).join('')}
    </div>
    <div class="party-syn">
      <div class="ps-line">
        <span class="ps-el">${esc(t('dmg.vs'))} ${elemChip(enemyEl)}</span>
        <span class="ps-bonus">${esc(t('dmg.synergy'))} <b>+${Math.round(syn.pct * 100)}%</b></span>
      </div>
      <div class="ps-badges">
        ${syn.elementPct ? `<span class="ps-b on">${esc(t('dmg.element'))} +${Math.round(syn.elementPct * 100)}%<i>${syn.adv}</i></span>` : `<span class="ps-b off">${esc(t('dmg.element'))} +0%</span>`}
        ${syn.formPct ? `<span class="ps-b on">${esc(formLabel)} +${Math.round(syn.formPct * 100)}%</span>` : `<span class="ps-b off">${esc(t('dmg.form.none'))}</span>`}
        ${syn.rolePct ? `<span class="ps-b on">${esc(t('dmg.role'))} +${Math.round(syn.rolePct * 100)}%</span>` : `<span class="ps-b off">${esc(t('dmg.role'))} +0%</span>`}
        <span class="ps-b on">${esc(t('dmg.skill'))} +${fmt(bp.skill)}</span>
      </div>
      <div class="ps-hint">${esc(t('dmg.stageHint'))}</div>
    </div>
    <div class="party-note">${esc(t('adv.partyCount', { n: party.length }))} · ${esc(t('adv.partyNote'))}</div>
    ${UIState.partyEdit ? `
    <div class="party-edit">
      <div class="pe-head">
        <span>${esc(t('adv.partyMax'))}</span>
        <button class="btn btn-soft sm" data-act="partyAuto">${esc(t('adv.partyAuto'))}</button>
      </div>
      <div class="pe-grid">
        ${A.ownedFellows(st).sort((a, b) => B.fellowPower(b.f, b.def) - B.fellowPower(a.f, a.def)).map(({ def, f }) => {
          const on = party.includes(def.id);
          const p = B.fellowPower(f, def);
          return `<button class="pe-card ${on ? 'on' : ''}" data-act="partyPick" data-id="${def.id}" style="--gc:${(GRADE_META[def.grade] || GRADE_META.R).color}">
            <span class="pe-art"><img src="${asset('assets/chibi/' + def.id + '.webp')}" alt="" loading="lazy" /></span>
            <span class="pe-info"><b>${esc(L(def.name))}</b><small>Lv ${f.lv} · ${fmt(p)}</small></span>
            ${on ? `<span class="pe-check">${icon('check')}</span>` : ''}
          </button>`;
        }).join('')}
      </div>
    </div>` : ''}
  </div>`;
}

/* ---------------- 스테이지 ---------------- */
function stageLabel(st) { return `${st.ch}-${st.idx}`; }

function renderStages() {
  const st = s();
  const cur = Math.min(STAGES.length, st.progress.stage + 1);
  const curCh = Math.min(CHAPTERS.length, Math.floor((cur - 1) / 10) + 1);
  const ch = UIState.chapter || curCh;
  const chapter = CHAPTERS[ch - 1];
  const list = STAGES.filter((x) => x.ch === ch);

  const cyc = cycleMods(st);
  return `
  ${partyBar()}
  ${st.progress.stage >= 80 ? `<button class="end-pill" data-act="ending">
    <span class="ep-ic">${icon('crown')}</span>
    <span class="ep-tx"><b>${esc(t('end.pill'))}</b><small>${esc(t('end.pillSub', { n: cyc.cycle }))}</small></span>
    <span class="ep-go">${icon('chevron')}</span>
  </button>` : ''}
  <div class="ch-row">
    ${CHAPTERS.map((c) => {
      const locked = cur < c.start;
      return `<button class="ch-pill ${c.n === ch ? 'on' : ''} ${locked ? 'locked' : ''}" data-act="chapter" data-n="${c.n}" ${locked ? 'disabled' : ''}>
        <b>${c.n}</b><span>${esc(L(c.name))}</span>
      </button>`;
    }).join('')}
  </div>

  <div class="stage-list">
    ${list.map((x) => {
      const view = A.stageState(x.n);
      const cls = view.cleared ? 'cleared' : view.current ? 'current' : 'locked';
      const rw = x.reward;
      const mob = x.boss ? null : (MOB_NAMES[x.mainSprite] || null);
      const bp = B.battlePower(st, x.el);
      const req = view.req;   // 회차 계승 — 화면·판정이 같은 값(core/cycle.js)
      const pass = bp.total >= req;
      return `<div class="stage-row ${cls}">
        <div class="sr-thumb ${x.boss ? 'boss' : ''}">
          ${monsterImg(x.mainSprite)}
          <span class="sr-key">${stageLabel(x)}</span>
        </div>
        <div class="sr-body">
          <div class="sr-name">${esc(L(x.boss ? x.bossName : x.name))} ${x.boss ? `<span class="boss-tag">${esc(t('adv.boss8'))}</span>` : ''} ${elemChip(x.el)}</div>
          <div class="sr-meta">${icon('power')} ${fmtInt(req)}${mob ? `<span class="dot">·</span>${esc(L(mob))}` : ''}<span class="dot">·</span><b class="sr-mine ${pass ? 'ok' : 'no'}">${fmtInt(bp.total)}</b>${bp.combo.pct ? `<i class="sr-bonus">+${Math.round(bp.combo.pct * 100)}%</i>` : ''}</div>
          <div class="sr-rw">
            ${rw.fellow ? `<span class="rw fel">${esc(L(FELLOW_BY_ID[rw.fellow].name))}</span>` : ''}
            ${rw.token ? `<span class="rw tok">${icon('token')}${rw.token}</span>` : ''}
            ${rw.crest ? `<span class="rw tok">${icon('crown')}${rw.crest}</span>` : ''}
            ${view.cleared ? '' : `<span class="rw">${icon('gold')}${fmt(rw.gold)}</span><span class="rw">${icon('ticket')}${rw.ticket}</span>`}
            ${view.cleared ? `<span class="rw done">${esc(t('adv.cleared'))}</span>` : ''}
          </div>
        </div>
        ${view.current
          ? `<button class="btn btn-primary sm sr-btn" data-act="fight" data-n="${x.n}">${esc(t('adv.challenge'))}</button>`
          : view.cleared
            ? `<button class="btn btn-ghost sm sr-btn" data-act="fight" data-n="${x.n}">${esc(t('adv.replay'))}</button>`
            : `<span class="sr-lock">${icon('lock')}</span>`}
      </div>`;
    }).join('')}
  </div>`;
}

/* ---------------- 던전 ---------------- */
function dungeonArt(id) {
  if (id === 'mine') return `<span class="dun-medal">${icon('hammer')}</span>`;
  if (id === 'trial') return `<span class="dun-medal">${icon('star')}</span>`;
  return `<span class="dun-medal">${icon('shield')}</span>`;
}

function renderDungeons() {
  return `<div class="dun-list">
    ${DUNGEONS.map((d) => {
      const info = A.dungeonInfo(d.id);
      const art = dungeonArt(d.id);
      if (d.id === 'mine') {
        return `<div class="dun-card">
          <div class="dun-art">${art}</div>
          <div class="dun-body">
            <div class="dun-name">${esc(L(d.name))}</div>
            <div class="dun-desc">${esc(L(d.desc))}</div>
            <div class="dun-rw">${esc(L(d.rewardNote))}</div>
            <div class="dun-foot">
              <span class="dun-left">${esc(t('adv.left', { n: 2 - info.left, max: 2 }))}</span>
              <button class="btn btn-primary sm ${info.left ? '' : 'is-disabled'}" data-act="mine">${esc(t('adv.use'))}</button>
            </div>
          </div>
        </div>`;
      }
      if (d.id === 'golem') {
        const run = info.run;
        return `<div class="dun-card">
          <div class="dun-art">${art}</div>
          <div class="dun-body">
            <div class="dun-name">${esc(L(d.name))}</div>
            <div class="dun-desc">${esc(L(d.desc))}</div>
            <div class="dun-rw">${esc(L(d.rewardNote))}</div>
            <div class="dun-foot">
              ${run
                ? (run.remain > 0
                  ? `<span class="dun-left" data-remain="${run.end}">${esc(t('adv.remain', { time: fmtTime(run.remain / 1000) }))}</span><button class="btn btn-ghost sm is-disabled">${esc(t('adv.running'))}</button>`
                  : `<span class="dun-left">${esc(t('adv.running'))}</span><button class="btn btn-primary sm" data-act="claimGolem">${esc(t('adv.claim'))}</button>`)
                : `<span class="dun-left">${esc(t('adv.left', { n: 3 - info.left, max: 3 }))}</span><button class="btn btn-primary sm ${info.left ? '' : 'is-disabled'}" data-act="startGolem">${esc(t('adv.start'))}</button>`}
            </div>
          </div>
        </div>`;
      }
      return `<div class="dun-card">
        <div class="dun-art">${art}</div>
        <div class="dun-body">
          <div class="dun-name">${esc(L(d.name))}</div>
          <div class="dun-desc">${esc(L(d.desc))}</div>
          <div class="dun-rw">${esc(L(d.rewardNote))}</div>
          <div class="dun-foot">
            <span class="dun-left">${esc(t('adv.floor', { n: info.floor }))}</span>
            <button class="btn btn-primary sm" data-act="trial">${esc(t('adv.challenge'))}</button>
          </div>
          <div class="dun-next">${esc(t('adv.trialNext', { n: fmtInt(info.next) }))} · ${esc(t('adv.trialBest', { n: info.best }))} ${elemChip(B.trialElement(info.floor + 1))}</div>
        </div>
      </div>`;
    }).join('')}
  </div>`;
}

/* ---------------- 주간 보스 ---------------- */
function renderBoss() {
  const info = A.bossInfo();
  const ci = A.combatInfo('boss');
  return `<div class="boss-card">
    <div class="boss-art">${monsterImg(info.sprite, 'boss-spr')}</div>
    <div class="boss-name">${esc(L(info.name))}</div>
    <div class="boss-sub">${esc(t('adv.noRank'))} ${ci ? elemChip(ci.el) : ''}</div>
    <div class="boss-bar">${bar(info.pct)}<span>${icon('sword')} ${fmtInt(info.dmg)} / ${fmtInt(info.hp)}</span></div>
    <div class="boss-foot">
      <span class="dun-left">${esc(t('adv.attempts', { n: 3 - info.left }))}</span>
      <button class="btn btn-primary sm ${info.left ? '' : 'is-disabled'}" data-act="attackBoss">${esc(info.left ? t('adv.attack') : t('adv.bossLimit'))}</button>
    </div>
    <div class="tier-list">
      ${BOSS_TIERS.map((tier, i) => {
        const got = info.claimed.includes(i);
        return `<div class="tier ${got ? 'got' : ''}">
          <span class="tier-pct">${Math.round(tier.pct * 100)}%</span>
          <span class="tier-rw">${['crystal', 'ticket', 'token', 'crest'].filter((k) => tier.reward[k]).map((k) => `${icon(k)}${tier.reward[k]}`).join('')}</span>
          <span class="tier-mark">${got ? icon('check') : ''}</span>
        </div>`;
      }).join('')}
    </div>
  </div>`;
}

export function renderAdventure(root) {
  const seg = UIState.advSeg || 'stage';
  root.innerHTML = `
  <section class="view view-adv">
    <div class="segbar">
      <button class="seg ${seg === 'stage' ? 'on' : ''}" data-act="seg" data-seg="stage">${esc(t('adv.stage'))}</button>
      <button class="seg ${seg === 'dungeon' ? 'on' : ''}" data-act="seg" data-seg="dungeon">${esc(t('adv.dungeon'))}</button>
      <button class="seg ${seg === 'boss' ? 'on' : ''}" data-act="seg" data-seg="boss">${esc(t('adv.boss'))}</button>
      <button class="seg ${seg === 'abyss' ? 'on' : ''}" data-act="seg" data-seg="abyss">${esc(L({ ko: '심연', ja: '深淵' }))}</button>
    </div>
    <div class="adv-body">
      ${seg === 'stage' ? renderStages()
        : seg === 'dungeon' ? renderDungeons()
          : seg === 'boss' ? renderBoss()
            : `<div class="abyss-body">${abyssCardHTML()}<p class="ec-note" style="margin-top:8px">${esc(L({ ko: '무한히 이어지는 층. 5층마다 보스, 주간 리셋은 최고층 −10에서 시작한다.', ja: '無限に続く階。5階ごとにボス、週次リセットは最高階−10から始まる。' }))}</p></div>`}
    </div>
  </section>`;
}

/* ---------------- 액션 ---------------- */
act('seg', (d) => { UIState.advSeg = d.seg; refreshUI(); });
act('chapter', (d) => { UIState.chapter = Number(d.n); refreshUI(); });

act('partyToggle', () => {
  UIState.partyEdit = !UIState.partyEdit;
  sfx('click');
  refreshUI();
});

act('partySlot', (d) => {
  if (!UIState.partyEdit) { UIState.partyEdit = true; refreshUI(); return; }
  const r = A.togglePartyMember(d.id);
  if (!r.ok) { toast(t('adv.partyMax'), { kind: 'warn' }); return; }
  sfx('click');
  refreshUI();
});

act('partyPick', (d) => {
  const r = A.togglePartyMember(d.id);
  if (!r.ok) { toast(t('adv.partyMax'), { kind: 'warn', icon: 'users' }); sfx('error'); return; }
  sfx('click');
  refreshUI();
});

act('partyAuto', () => {
  A.autoParty();
  sfx('level');
  refreshUI();
});

act('partyRecommend', () => {
  const st = s();
  const target = targetStage(st);
  const r = A.autoPartyFor(target ? target.el : null);
  if (!r.ok) { toast(t('adv.partyEmpty'), { kind: 'warn', icon: 'users' }); sfx('error'); return; }
  sfx('level');
  toast(t('dmg.recommendDone', { n: fmtInt(r.gained) }), { icon: 'users' });
  refreshUI();
});

act('fight', (d) => {
  const n = Number(d.n);
  const st = STAGE_BY_N[n];
  if (!st) return;
  if (n > s().progress.stage + 1) { toast(t('toast.locked'), { kind: 'warn' }); return; }
  if (!(s().party || []).length) { toast(t('adv.partyEmpty'), { kind: 'warn', icon: 'users' }); return; }
  startBattle(st, () => {
    UIState.chapter = st.ch;
    refreshUI();
  });
});

act('mine', () => {
  const r = A.doMine();
  if (!r.ok) { toast(r.reason === 'limit' ? t('toast.limit') : t('toast.locked'), { kind: 'warn' }); sfx('error'); return; }
  sfx('coin');
  toast(`${t('adv.reward')} +${fmt(r.gold)}`, { icon: 'gold' });
  refreshUI();
});

act('startGolem', () => {
  const r = A.startGolem();
  if (!r.ok) { toast(r.reason === 'limit' ? t('toast.limit') : t('toast.running'), { kind: 'warn' }); sfx('error'); return; }
  sfx('click');
  toast(t('adv.running'), { icon: 'clock' });
  refreshUI();
});

act('claimGolem', () => {
  const r = A.claimGolem();
  if (!r.ok) { toast(r.reason === 'wait' ? t('toast.wait') : t('toast.locked'), { kind: 'warn' }); sfx('error'); return; }
  sfx('coin');
  const target = r.target ? FELLOW_BY_ID[r.target] : null;
  toast(`${t('adv.reward')}${target ? ` · ${L(target.name)}` : ''}`, { icon: 'crystal' });
  refreshUI();
});

act('trial', () => {
  const r = A.doTrial();
  if (!r.ok) { toast(t('toast.power'), { kind: 'warn', icon: 'power' }); sfx('error'); return; }
  sfx('win');
  toast(`${t('adv.floor', { n: r.floor })}`, { icon: 'crystal' });
  refreshUI();
});

act('attackBoss', () => {
  const r = A.attackBoss();
  if (!r.ok) { toast(t('adv.bossLimit'), { kind: 'warn' }); sfx('error'); return; }
  sfx('hit');
  toast(`+${fmtInt(r.dmg)}`, { icon: 'sword' });
  refreshUI();
});
