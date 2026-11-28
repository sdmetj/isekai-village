// 전투 연출 — 3초 자동 + 즉시 스킵
import { FELLOW_BY_ID, GRADE_META } from '../data/fellows.js';
import { STAGE_BY_N } from '../data/stages.js';
import * as A from '../core/actions.js';
import { G } from '../core/state.js';
import { t, L, fmt, fmtInt, icon, esc, wireArt } from './common.js';
import { monsterSprite } from './sprites.js';

let timers = [];
let open = false;
let session = null;

export function isBattleOpen() { return open; }

function clearTimers() {
  timers.forEach((id) => { clearTimeout(id); clearInterval(id); });
  timers = [];
}

export function startBattle(stage, onDone) {
  const res = A.fightStage(stage.n);
  if (!res.ok) return;
  clearTimers();
  open = true;
  document.body.classList.add('battle-on');

  const root = document.getElementById('battle-root');
  const allies = A.topFellows(G.s, 5);
  const enemies = Array.from({ length: 3 }, (_, i) => stage.monsters[i % stage.monsters.length]);
  const win = res.win;

  session = { stage, onDone, finished: false, out: null, win, root };

  root.innerHTML = `
  <div class="battle-back">
    <div class="battle">
      <div class="b-top">
        <div class="b-stage">${esc(stage.key)} · ${esc(L(stage.boss ? stage.bossName : stage.name))}</div>
        <button class="btn btn-ghost sm b-skip" id="b-skip">${t('adv.battleSkip')}</button>
      </div>
      <div class="b-field">
        <div class="b-side b-enemy-side">
          ${enemies.map((m, i) => `
            <div class="b-unit enemy" data-e="${i}">
              <div class="bu-hp"><i style="width:100%"></i></div>
              <div class="bu-spr">${monsterSprite(m, stage.boss && i === 0 ? 'boss' : '')}</div>
            </div>`).join('')}
        </div>
        <div class="b-clash" id="b-clash">VS</div>
        <div class="b-side b-ally-side">
          ${allies.map(({ def, f }) => `
            <div class="b-unit ally">
              <div class="bu-hp"><i style="width:100%"></i></div>
              <div class="bu-card" style="--gc:${(GRADE_META[def.grade] || GRADE_META.R).color}">
                <img class="bu-img" data-art="${def.id}" alt="${esc(L(def.name))}" />
                <span class="bu-ini">${esc(L(def.name).slice(0, 1))}</span>
                <span class="bu-lv">${f.lv}</span>
              </div>
            </div>`).join('')}
        </div>
      </div>
      <div class="b-caption">${esc(t('adv.myPower'))} <b>${fmtInt(res.my)}</b> · ${esc(t('adv.reqPower'))} <b>${fmtInt(res.req)}</b></div>
    </div>
    <div class="b-result" id="b-result"></div>
  </div>`;

  const eUnits = Array.from(root.querySelectorAll('.b-unit.enemy'));
  const aUnits = Array.from(root.querySelectorAll('.b-unit.ally'));
  const eHp = enemies.map(() => 100);
  const aHp = allies.map(() => 100);
  let tick = 0;
  const TICKS = 12;

  function paint() {
    eUnits.forEach((u, i) => {
      const bar = u.querySelector('.bu-hp i');
      if (bar) bar.style.width = Math.max(0, eHp[i]) + '%';
      u.classList.toggle('dead', eHp[i] <= 0);
    });
    aUnits.forEach((u, i) => {
      const bar = u.querySelector('.bu-hp i');
      if (bar) bar.style.width = Math.max(0, aHp[i]) + '%';
      u.classList.toggle('dead', aHp[i] <= 0);
    });
  }

  function dmgFloat(unit, amount, kind) {
    if (!unit) return;
    const n = document.createElement('div');
    n.className = 'dmg ' + kind;
    n.textContent = amount;
    n.style.left = (20 + Math.random() * 55) + '%';
    n.style.top = (10 + Math.random() * 28) + '%';
    unit.appendChild(n);
    setTimeout(() => n.remove(), 720);
  }

  function enemyTurn() {
    const alive = eHp.map((h, i) => (h > 0 ? i : -1)).filter((i) => i >= 0);
    if (!alive.length) return;
    const idx = alive[Math.floor(Math.random() * alive.length)];
    const dmg = 22 + Math.floor(Math.random() * 16);
    eHp[idx] = Math.max(0, eHp[idx] - dmg);
    dmgFloat(eUnits[idx], dmg, 'to-enemy');
    const u = eUnits[idx];
    u.classList.add('hit');
    setTimeout(() => u && u.classList.remove('hit'), 150);
  }

  function allyHurt() {
    const alive = aHp.map((h, i) => (h > 0 ? i : -1)).filter((i) => i >= 0);
    if (!alive.length) return;
    const idx = alive[Math.floor(Math.random() * alive.length)];
    const dmg = 8 + Math.floor(Math.random() * 10);
    aHp[idx] = Math.max(6, aHp[idx] - dmg);
    dmgFloat(aUnits[idx], dmg, 'to-ally');
  }

  function step() {
    if (!open || !session || session.finished) return;
    tick += 1;
    if (win) enemyTurn();
    else if (tick <= 6) enemyTurn();
    else { allyHurt(); if (tick % 2 === 0) enemyTurn(); }
    paint();
    if (tick >= TICKS) { finishBattle(); return; }
    timers.push(setTimeout(step, 210));
  }

  function finishBattle() {
    if (!session || session.finished) return;
    session.finished = true;
    clearTimers();
    if (win) {
      eHp.fill(0);
      paint();
      session.out = A.clearStage(stage.n);
    }
    renderResult();
  }

  function renderResult() {
    const body = root.querySelector('#b-result');
    if (!body || !session) return;
    const out = session.out;
    let rwHTML = '';
    let extra = '';
    if (win && out && out.first) {
      const items = [];
      out.got.forEach((g) => {
        if (g.t === 'gold') items.push(`<span class="chip chip-got">${icon('gold')}<b>+${fmt(g.n)}</b></span>`);
        else if (g.t === 'crystal') items.push(`<span class="chip chip-got">${icon('crystal')}<b>+${g.n}</b></span>`);
        else if (g.t === 'ticket') items.push(`<span class="chip chip-got">${icon('ticket')}<b>+${g.n}</b></span>`);
        else if (g.t === 'token') items.push(`<span class="chip chip-got">${icon('token')}<b>+${g.n}</b></span>`);
        else if (g.t === 'fellow') {
          const d = FELLOW_BY_ID[g.id];
          items.push(`<span class="chip chip-got fel-chip">${icon('heart')}<b>${esc(L(d.name))}</b></span>`);
          extra += `<div class="new-fellow">
            <div class="nf-art" style="--gc:${(GRADE_META[d.grade] || GRADE_META.R).color}">${esc(L(d.name).slice(0, 1))}</div>
            <div><div class="nf-tag">${t('adv.newFellow')} · ${d.grade}</div>
            <div class="nf-name">${esc(L(d.name))}</div>
            <div class="nf-title">${esc(L(d.title))}</div></div>
          </div>`;
        } else if (g.t === 'building') {
          items.push(`<span class="chip chip-got">${icon('cart')}<b>${t('adv.newBuilding')}</b></span>`);
        }
      });
      rwHTML = `<div class="br-chips">${items.join('')}</div>${extra}`;
    } else if (win) {
      rwHTML = `<div class="br-chips"><span class="chip chip-got">${icon('gold')}<b>+${fmt(stage.replayGold)}</b></span></div>`;
    }

    const nextN = stage.n + 1;
    const nextStage = STAGE_BY_N[nextN];
    const canNext = win && out && out.first && nextStage && nextN <= G.s.progress.stage + 1;

    body.innerHTML = `
      <div class="br-card ${win ? 'win' : 'lose'}">
        <div class="br-badge">${win ? icon('star') : icon('flame')}</div>
        <div class="br-title">${win ? t('adv.victory') : t('adv.defeat')}</div>
        <div class="br-sub">${esc(stage.key)} · ${esc(L(stage.boss ? stage.bossName : stage.name))}</div>
        ${win ? `<div class="br-label">${out && out.first ? t('adv.firstClear') : t('adv.replayReward')}</div>` : ''}
        ${win ? rwHTML : `<p class="br-msg">${esc(t('adv.defeatBody'))}</p><div class="br-cmp">${icon('power')} ${fmtInt(A.power())} / ${fmtInt(stage.req)}</div>`}
        <div class="br-actions">
          <button class="btn btn-ghost" id="b-close">${t('adv.close')}</button>
          ${canNext ? `<button class="btn btn-primary" id="b-next">${t('adv.next')}</button>` : ''}
        </div>
      </div>`;
    body.classList.add('in');
    body.querySelector('#b-close').addEventListener('click', closeBattle);
    const nb = body.querySelector('#b-next');
    if (nb) nb.addEventListener('click', () => {
      const cb = session ? session.onDone : null;
      closeBattle();
      if (cb) cb();
      const st = STAGE_BY_N[nextN];
      if (st) startBattle(st, cb);
    });
  }

  function closeBattle() {
    clearTimers();
    const cb = session ? session.onDone : null;
    root.innerHTML = '';
    open = false;
    session = null;
    document.body.classList.remove('battle-on');
    if (cb) cb();
  }

  root.querySelector('#b-skip').addEventListener('click', finishBattle);
  wireArt(root);
  const clash = root.querySelector('#b-clash');
  if (clash) setTimeout(() => clash.classList.add('go'), 60);
  paint();
  timers.push(setTimeout(step, 420));
}
