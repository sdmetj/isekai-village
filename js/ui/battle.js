// 전투 — 3초 자동 + 즉시 스킵 · 5인 편성 아레나
import { FELLOW_BY_ID, GRADE_META } from '../data/fellows.js?v=3.0.10';
import { STAGE_BY_N, MOB_NAMES } from '../data/stages.js?v=3.0.10';
import * as A from '../core/actions.js?v=3.0.10';
import { G } from '../core/state.js?v=3.0.10';
import { t, L, fmt, fmtInt, icon, esc } from './common.js?v=3.0.10';
import { monsterImg, chibiImg } from './sprites.js?v=3.0.10';
import { sfx } from '../audio.js?v=3.0.10';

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
  const st = G.s;
  const allies = (st.party || []).map((id) => ({ id, def: FELLOW_BY_ID[id], f: st.fellows[id] })).filter((x) => x.def && x.f);
  const enemies = stage.monsters.slice(0, 3).map((m, i) => ({ sprite: m, boss: stage.boss && i === 0 }));
  const win = res.win;

  session = { stage, onDone, finished: false, out: null, win, root };

  root.innerHTML = `
  <div class="battle-back">
    <div class="battle ${win ? 'will-win' : 'will-lose'}">
      <div class="b-top">
        <div class="b-stage"><span>${esc(stage.key)}</span>${esc(L(stage.boss ? stage.bossName : stage.name))}</div>
        <button class="btn btn-ghost sm b-skip" id="b-skip">${esc(t('adv.skip'))}</button>
      </div>
      <div class="b-field">
        <div class="b-sky"></div>
        <div class="b-side b-enemy-side">
          ${enemies.map((e, i) => `
            <div class="b-unit enemy ${e.boss ? 'is-boss' : ''}" data-e="${i}">
              <div class="bu-hp"><i style="width:100%"></i></div>
              <div class="bu-spr">${monsterImg(e.sprite)}</div>
              <div class="bu-name">${esc(L(MOB_NAMES[e.sprite] || { ko: '', ja: '' }))}</div>
            </div>`).join('')}
        </div>
        <div class="b-clash" id="b-clash"><span>VS</span></div>
        <div class="b-side b-ally-side">
          ${allies.map(({ id, def, f }) => `
            <div class="b-unit ally">
              <div class="bu-hp"><i style="width:100%"></i></div>
              <div class="bu-spr" style="--gc:${(GRADE_META[def.grade] || GRADE_META.R).color}">
                ${chibiImg(id)}
                <span class="bu-lv">${f.lv}</span>
              </div>
            </div>`).join('')}
        </div>
      </div>
      <div class="b-caption">${esc(t('adv.myPower'))} <b>${fmtInt(res.my)}</b> <span class="dot">·</span> ${esc(t('adv.reqPower'))} <b>${fmtInt(res.req)}</b></div>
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
      const b = u.querySelector('.bu-hp i');
      if (b) b.style.width = Math.max(0, eHp[i]) + '%';
      u.classList.toggle('dead', eHp[i] <= 0);
    });
    aUnits.forEach((u, i) => {
      const b = u.querySelector('.bu-hp i');
      if (b) b.style.width = Math.max(0, aHp[i]) + '%';
      u.classList.toggle('dead', aHp[i] <= 0);
    });
  }

  function floatNum(unit, amount, kind) {
    if (!unit) return;
    const n = document.createElement('div');
    n.className = 'dmg ' + kind;
    n.textContent = amount;
    n.style.left = (28 + Math.random() * 40) + '%';
    unit.appendChild(n);
    setTimeout(() => n.remove(), 720);
  }

  function strike(model) {
    const atk = aUnits.filter((u, i) => aHp[i] > 0);
    const tgt = eUnits.filter((u, i) => eHp[i] > 0);
    if (!atk.length || !tgt.length) return;
    const a = atk[Math.floor(Math.random() * atk.length)];
    const ti = eUnits.indexOf(tgt[Math.floor(Math.random() * tgt.length)]);
    a.classList.add('attack');
    setTimeout(() => a.classList.remove('attack'), 260);
    const dmg = 18 + Math.floor(Math.random() * 14);
    eHp[ti] = Math.max(0, eHp[ti] - dmg);
    floatNum(eUnits[ti], dmg, 'to-enemy');
    eUnits[ti].classList.add('hit');
    setTimeout(() => eUnits[ti] && eUnits[ti].classList.remove('hit'), 180);
    sfx('hit');
  }

  function hurt(model) {
    const alive = aHp.map((h, i) => (h > 0 ? i : -1)).filter((i) => i >= 0);
    if (!alive.length) return;
    const idx = alive[Math.floor(Math.random() * alive.length)];
    const dmg = 6 + Math.floor(Math.random() * 9);
    aHp[idx] = Math.max(4, aHp[idx] - dmg);
    floatNum(aUnits[idx], dmg, 'to-ally');
  }

  function step() {
    if (!open || !session || session.finished) return;
    tick += 1;
    if (win) {
      strike();
      if (tick === 6) { aUnits.forEach((u) => u.classList.add('cast')); sfx('skill'); setTimeout(() => aUnits.forEach((u) => u.classList.remove('cast')), 400); }
    } else {
      if (tick <= 7) strike(); else { hurt(); if (tick % 2 === 0) strike(); }
    }
    paint();
    if (tick >= TICKS) { finishBattle(); return; }
    timers.push(setTimeout(step, 200));
  }

  function finishBattle() {
    if (!session || session.finished) return;
    session.finished = true;
    clearTimers();
    if (win) {
      eHp.fill(0);
      paint();
      session.out = A.clearStage(stage.n);
      sfx('win');
    } else {
      sfx('lose');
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
      (out.got || []).forEach((g) => {
        if (g.t === 'gold') items.push(`<span class="chip chip-got">${icon('gold')}<b>+${fmt(g.n)}</b></span>`);
        else if (g.t === 'crystal') items.push(`<span class="chip chip-got">${icon('crystal')}<b>+${g.n}</b></span>`);
        else if (g.t === 'ticket') items.push(`<span class="chip chip-got">${icon('ticket')}<b>+${g.n}</b></span>`);
        else if (g.t === 'token') items.push(`<span class="chip chip-got">${icon('token')}<b>+${g.n}</b></span>`);
        else if (g.t === 'soldiers') items.push(`<span class="chip chip-got">${icon('soldier')}<b>+${g.n}</b></span>`);
        else if (g.t === 'fellow') {
          const d = FELLOW_BY_ID[g.id];
          items.push(`<span class="chip chip-got fel-chip">${icon('heart')}<b>${esc(L(d.name))}</b></span>`);
          extra += `<div class="new-fellow">
            <img src="assets/chars/${d.id}.webp" alt="" />
            <div><div class="nf-tag">${esc(L({ ko: '새 동료', ja: '新しい仲間' }))} · ${d.grade}</div>
            <div class="nf-name">${esc(L(d.name))}</div>
            <div class="nf-title">${esc(L(d.title))}</div></div>
          </div>`;
        }
      });
      rwHTML = `<div class="chips">${items.join('')}</div>${extra}`;
    } else if (win) {
      rwHTML = `<div class="chips"><span class="chip chip-got">${icon('gold')}<b>+${fmt(stage.replayGold)}</b></span></div>`;
    }

    const nextN = stage.n + 1;
    const nextStage = STAGE_BY_N[nextN];
    const canNext = win && out && out.first && nextStage && nextN <= G.s.progress.stage + 1;

    body.innerHTML = `
      <div class="br-card ${win ? 'win' : 'lose'}">
        <div class="br-badge">${win ? icon('star') : icon('shield')}</div>
        <div class="br-title">${win ? esc(t('adv.victory')) : esc(t('adv.defeat'))}</div>
        <div class="br-sub">${esc(stage.key)} · ${esc(L(stage.boss ? stage.bossName : stage.name))}</div>
        ${win ? `<div class="br-label">${esc(out && out.first ? t('adv.firstClear') : t('adv.replayReward'))}</div>${rwHTML}`
          : `<p class="br-msg">${esc(t('adv.defeatBody'))}</p><div class="br-cmp">${icon('power')} ${fmtInt(A.power())} / ${fmtInt(stage.req)}</div>`}
        <div class="br-actions">
          <button class="btn btn-ghost" id="b-close">${esc(t('adv.close'))}</button>
          ${canNext ? `<button class="btn btn-primary" id="b-next">${esc(t('adv.next'))}</button>` : ''}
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
  const clash = root.querySelector('#b-clash');
  if (clash) setTimeout(() => clash.classList.add('go'), 60);
  paint();
  timers.push(setTimeout(step, 420));
}
