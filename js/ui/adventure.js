// [모험] — 스테이지 40 · 던전 3 · 주간 보스
import { CHAPTERS, STAGES, STAGE_BY_N } from '../data/stages.js';
import { DUNGEONS, BOSS_TIERS, BOSS_NAMES } from '../data/dungeons.js';
import { FELLOW_BY_ID } from '../data/fellows.js';
import * as A from '../core/actions.js';
import { G } from '../core/state.js';
import {
  t, L, fmt, fmtInt, fmtTime, icon, openModal, closeModal, toast, act,
  UIState, esc, bar, wireArt, refreshUI,
} from './common.js';
import { monsterSprite } from './sprites.js';
import { startBattle } from './battle.js';

const s = () => G.s;

function stageLabel(st) { return `${st.ch}-${st.idx}`; }

/* ---------- 스테이지 ---------- */
function renderStages() {
  const st = s();
  const cur = Math.min(40, st.progress.stage + 1);
  const curCh = Math.min(4, Math.floor((cur - 1) / 10) + 1);
  const ch = UIState.chapter || curCh;
  const chapter = CHAPTERS[ch - 1];
  const list = STAGES.filter((x) => x.ch === ch);
  const power = A.power();

  return `
  <div class="power-card">
    <div class="pc-left">
      <div class="pc-label">${t('adv.myPower')}</div>
      <div class="pc-value">${icon('power')}<b>${fmtInt(power)}</b></div>
    </div>
    <div class="pc-team">
      ${A.topFellows(st, 5).map(({ def, f }) => `
        <div class="pc-av" title="${esc(L(def.name))}">
          <span data-ini>${esc(L(def.name).slice(0, 1))}</span>
          <small>${f.lv}</small>
        </div>`).join('')}
    </div>
  </div>

  <div class="ch-row">
    ${CHAPTERS.map((c) => {
      const locked = cur < c.start;
      return `<button class="ch-pill ${c.n === ch ? 'on' : ''} ${locked ? 'locked' : ''}" data-act="chapter" data-n="${c.n}" ${locked ? 'disabled' : ''}>
        ${t('adv.chapter', { n: c.n })}
      </button>`;
    }).join('')}
  </div>
  <div class="ch-title">${esc(L(chapter.name))}</div>

  <div class="stage-list">
    ${list.map((x) => {
      const view = A.stageState(x.n);
      const cls = view.cleared ? 'cleared' : view.current ? 'current' : 'locked';
      const rw = x.reward;
      return `<div class="stage-row ${cls}">
        <div class="sr-key">${stageLabel(x)}
          ${x.boss ? `<span class="boss-tag">${t('adv.boss8')}</span>` : ''}
        </div>
        <div class="sr-body">
          <div class="sr-name">${esc(L(x.boss ? x.bossName : x.name))}</div>
          <div class="sr-meta">${icon('power')} ${fmtInt(x.req)}</div>
          <div class="sr-rw">
            ${rw.fellow ? `<span class="rw fel">${esc(L(FELLOW_BY_ID[rw.fellow].name))}</span>` : ''}
            ${rw.building ? `<span class="rw bld">${t('adv.newBuilding')}</span>` : ''}
            ${rw.token ? `<span class="rw tok">${icon('token')}${rw.token}</span>` : ''}
            ${view.cleared ? '' : `<span class="rw">${icon('gold')}${fmt(rw.gold)}</span><span class="rw">${icon('ticket')}${rw.ticket}</span>`}
          </div>
        </div>
        ${view.current
          ? `<button class="btn btn-primary sm sr-btn" data-act="fight" data-n="${x.n}">${t('adv.challenge')}</button>`
          : view.cleared
            ? `<button class="btn btn-ghost sm sr-btn" data-act="fight" data-n="${x.n}">${t('adv.replay')}</button>`
            : `<span class="sr-lock">${icon('lock')}</span>`}
      </div>`;
    }).join('')}
  </div>`;
}

/* ---------- 던전 ---------- */
function dungeonArt(id) {
  if (id === 'mine') {
    return `<svg viewBox="0 0 64 64" class="d-art" aria-hidden="true">
      <ellipse cx="32" cy="52" rx="22" ry="4" fill="#4A4458" opacity="0.1"/>
      <path d="M10 50 L22 26 L34 50 Z" fill="#C9C2D6" stroke="#4A4458" stroke-width="2" stroke-linejoin="round"/>
      <path d="M30 50 L42 18 L56 50 Z" fill="#B7A8FF" stroke="#4A4458" stroke-width="2" stroke-linejoin="round"/>
      <path d="M42 30 l2 -6 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 z" fill="#FFF3B0"/>
    </svg>`;
  }
  if (id === 'trial') {
    return `<svg viewBox="0 0 64 64" class="d-art" aria-hidden="true">
      <ellipse cx="32" cy="54" rx="20" ry="4" fill="#4A4458" opacity="0.1"/>
      <rect x="20" y="22" width="24" height="30" rx="3" fill="#EFEAF8" stroke="#4A4458" stroke-width="2"/>
      <path d="M18 22 L32 8 L46 22 Z" fill="#9B8CFF" stroke="#4A4458" stroke-width="2" stroke-linejoin="round"/>
      <rect x="28" y="34" width="8" height="10" rx="4" fill="#C3B8FF" stroke="#4A4458" stroke-width="1.4"/>
      <circle cx="32" cy="28" r="2.4" fill="#FFF3B0" stroke="#4A4458" stroke-width="1.2"/>
    </svg>`;
  }
  return monsterSprite('golem', 'd-art');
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
              <span class="dun-left">${t('adv.dungeonLeft', { n: 2 - info.left, max: 2 })}</span>
              <button class="btn btn-primary sm ${info.left ? '' : 'is-disabled'}" data-act="mine">${t('adv.use')}</button>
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
                  ? `<span class="dun-left" data-remain="${run.end}">${t('adv.remain', { time: fmtTime(run.remain / 1000) })}</span><button class="btn btn-ghost sm is-disabled">${t('adv.running')}</button>`
                  : `<span class="dun-left">${t('adv.running')}</span><button class="btn btn-primary sm" data-act="claimGolem">${t('adv.claim')}</button>`)
                : `<span class="dun-left">${t('adv.dungeonLeft', { n: 3 - info.left, max: 3 })}</span><button class="btn btn-primary sm ${info.left ? '' : 'is-disabled'}" data-act="startGolem">${t('adv.start')}</button>`}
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
            <span class="dun-left">${t('adv.floor', { n: info.floor })}</span>
            <button class="btn btn-primary sm" data-act="trial">${t('adv.challenge')}</button>
          </div>
          <div class="dun-next">${t('adv.trialNext', { n: fmtInt(info.next) })} · ${t('adv.trialBest', { n: info.best })}</div>
        </div>
      </div>`;
    }).join('')}
  </div>`;
}

/* ---------- 주간 보스 ---------- */
function renderBoss() {
  const info = A.bossInfo();
  const weekIdx = ((info.week - 1) % 8) + 1;
  const name = BOSS_NAMES[weekIdx] || BOSS_NAMES[1];
  return `<div class="boss-card">
    <div class="boss-art">${monsterSprite(weekIdx >= 5 ? 'dragon' : 'wolf', 'boss-spr')}</div>
    <div class="boss-name">${esc(L(name))}</div>
    <div class="boss-sub">${t('adv.noRank')}</div>
    <div class="boss-bar">${bar(info.pct)}<span>${icon('sword')} ${fmtInt(info.dmg)} / ${fmtInt(info.hp)}</span></div>
    <div class="boss-foot">
      <span class="dun-left">${t('adv.attempts', { n: 3 - info.left })}</span>
      <button class="btn btn-primary sm ${info.left ? '' : 'is-disabled'}" data-act="attackBoss">${info.left ? t('adv.attack') : t('adv.bossLimit')}</button>
    </div>
    <div class="tier-list">
      ${BOSS_TIERS.map((tier, i) => {
        const got = info.claimed.includes(i);
        return `<div class="tier ${got ? 'got' : ''}">
          <span class="tier-pct">${Math.round(tier.pct * 100)}%</span>
          <span class="tier-rw">${['crystal', 'ticket', 'token'].filter((k) => tier.reward[k]).map((k) => `${icon(k)}${tier.reward[k]}`).join('')}</span>
          <span class="tier-mark">${got ? icon('check') : ''}</span>
        </div>`;
      }).join('')}
    </div>
  </div>`;
}

export function renderAdventure(root) {
  const seg = UIState.advSeg || 'stage';
  const st = s();
  const cur = Math.min(40, st.progress.stage + 1);
  root.innerHTML = `
  <section class="view view-adventure">
    <div class="segbar">
      <button class="seg ${seg === 'stage' ? 'on' : ''}" data-act="seg" data-seg="stage">${t('adv.stage')}</button>
      <button class="seg ${seg === 'dungeon' ? 'on' : ''}" data-act="seg" data-seg="dungeon">${t('adv.dungeon')}</button>
      <button class="seg ${seg === 'boss' ? 'on' : ''}" data-act="seg" data-seg="boss">${t('adv.boss')}</button>
    </div>
    <div class="adv-body">
      ${seg === 'stage' ? renderStages() : seg === 'dungeon' ? renderDungeons() : renderBoss()}
    </div>
    <div class="adv-foot">${esc(t('adv.chapter', { n: Math.min(4, Math.floor((cur - 1) / 10) + 1) }))} · ${st.progress.stage}/40</div>
  </section>`;
  wireArt(root);
}

act('seg', (d) => { UIState.advSeg = d.seg; refreshUI(); });
act('chapter', (d) => { UIState.chapter = Number(d.n); refreshUI(); });

act('fight', (d) => {
  const n = Number(d.n);
  const st = STAGE_BY_N[n];
  if (!st) return;
  if (n > s().progress.stage + 1) { toast(t('toast.locked'), { kind: 'warn' }); return; }
  startBattle(st, () => {
    UIState.chapter = st.ch;
    refreshUI();
  });
});

act('mine', () => {
  const r = A.doMine();
  if (!r.ok) { toast(r.reason === 'limit' ? t('toast.limit') : t('toast.locked'), { kind: 'warn' }); return; }
  toast(`${t('adv.reward')} +${fmt(r.gold)}`, { icon: 'gold' });
  refreshUI();
});

act('startGolem', () => {
  const r = A.startGolem();
  if (!r.ok) {
    toast(r.reason === 'limit' ? t('toast.limit') : t('toast.running'), { kind: 'warn' });
    return;
  }
  toast(t('adv.running'), { icon: 'clock' });
  refreshUI();
});

act('claimGolem', () => {
  const r = A.claimGolem();
  if (!r.ok) {
    toast(r.reason === 'wait' ? t('toast.wait') : t('toast.locked'), { kind: 'warn' });
    return;
  }
  const target = r.target ? FELLOW_BY_ID[r.target] : null;
  toast(`${t('adv.reward')} +${fmt(r.got[0] ? r.got[0].n : 0)}${target ? ` · ${L(target.name)}` : ''}`, { icon: 'crystal' });
  refreshUI();
});

act('trial', () => {
  const r = A.doTrial();
  if (!r.ok) { toast(t('toast.power'), { kind: 'warn', icon: 'power' }); return; }
  toast(`${t('adv.floor', { n: r.floor })} · ${t('sum.crystal', { n: 10 })}`, { icon: 'crystal' });
  refreshUI();
});

act('attackBoss', () => {
  const r = A.attackBoss();
  if (!r.ok) { toast(t('adv.bossLimit'), { kind: 'warn' }); return; }
  toast(`+${fmtInt(r.dmg)}`, { icon: 'power' });
  refreshUI();
});
