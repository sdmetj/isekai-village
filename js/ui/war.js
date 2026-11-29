// 전략 전투 연출 — 점령전 · 국왕 대륙전(행군/공성) 공용 미니 전장
// 아군 병사 도트 부대 + 출정 동료(최대 5인)가 함께 싸우고,
// 플레이어가 동료의 고유 지휘 스킬을 직접 눌러 발동한다.
import { t, L, esc, icon, haptic, contribBar, contribRows } from './common.js?v=4.0.0-beta2';
import { asset } from './sprites.js?v=4.0.0-beta2';
import { sfx } from '../audio.js?v=4.0.0-beta2';
import { G } from '../core/state.js?v=4.0.0-beta2';
import * as B from '../core/balance.js?v=4.0.0-beta2';

let open = false;
let timers = [];
let closer = null;
let doneCb = null;
let api = null;

export function isWarOpen() { return open; }

function clearTimers() {
  timers.forEach((id) => { clearTimeout(id); clearInterval(id); });
  timers = [];
}
function later(fn, ms) { const id = setTimeout(fn, ms); timers.push(id); return id; }

const SLOT = {
  fellow: [[24, 84], [33, 84], [42, 84], [28, 73], [38, 73]],
  soldier: [[7, 68], [13, 78], [6, 86], [18, 62], [20, 88]],
  enemy: [[63, 64], [71, 73], [80, 62], [84, 79], [74, 88]],
  wall: [[60, 45], [67, 42], [74, 45], [81, 42], [88, 45]],
  gate: [[66, 70], [72, 76]],
};

function unitHTML(kind, side, i, pos, cls = '') {
  const src = kind === 'knight' ? 'assets/unit/knight.webp'
    : kind === 'guard' ? 'assets/unit/enemy_guard.webp'
      : kind === 'enemy' ? 'assets/unit/enemy_grunt.webp'
        : 'assets/unit/infantry.webp';
  return `<div class="war-unit ${side} ${cls}" data-u="${i}" style="left:${pos[0]}%;top:${pos[1]}%">
    <span class="wu-hp"><i></i></span>
    <img src="${asset(src)}" alt="" draggable="false" />
  </div>`;
}

/** 동료 도트 — 선봉 */
function fellowUnitHTML(c, i) {
  const pos = SLOT.fellow[i % 5];
  return `<div class="war-unit ally fellow" data-f="${i}" style="left:${pos[0]}%;top:${pos[1]}%">
    <span class="wu-hp"><i></i></span>
    <span class="wu-crown">${icon('crown')}</span>
    <img class="wu-chibi" src="${asset('assets/chibi/' + c.id + '.webp')}" alt="" draggable="false" />
    <span class="wu-tag">${esc(L(c.def.name))}</span>
  </div>`;
}

function skillTypeLabel(type) { return t('skill.type.' + type); }

/**
 * startWar(opts)
 *  kind: 'node' | 'kingdom'   mode: 'result' | 'live'   phase: 'march' | 'siege'
 *  result 모드: 4~8초 연출 후 결과 카드 → 닫으면 onDone
 *  live 모드: 행군·공성 중 지휘 화면 (결과 없음, 닫기만)
 */
export function startWar(opts) {
  const o = Object.assign({
    title: '', subtitle: '', myPower: 0, enemyPower: 0, win: true,
    allyCount: 5, enemyCount: 5, kind: 'node', mode: 'result', phase: '',
    remain: 0, onDone: null, breakdown: null, enemyEl: null,
  }, opts || {});
  clearTimers();
  const root = document.getElementById('battle-root');
  if (!root) return null;
  doneCb = o.onDone || null;
  open = true;
  document.body.classList.add('battle-on');

  const siege = o.kind === 'kingdom';
  const live = o.mode === 'live';
  const fellows = B.partySkills(G.s).slice(0, 5);
  const allyN = Math.max(3, Math.min(5, o.allyCount || 5));
  const enemyN = Math.max(3, Math.min(5, o.enemyCount || 5));

  const soldiers = [];
  for (let i = 0; i < allyN; i++) soldiers.push(i === allyN - 1 || i === 2 ? 'knight' : 'infantry');
  const enemies = [];
  for (let i = 0; i < enemyN; i++) enemies.push(i === 0 ? 'guard' : 'enemy');

  const siegeWall = siege ? `
        <div class="siege-far"></div>
        <div class="siege-wall">
          <div class="sw-battlement"></div>
          <div class="sw-body"></div>
          <div class="sw-gate"><i class="sw-gate-arch"></i><span class="sw-gate-name">${esc(t('war.gate'))}</span></div>
          <div class="sw-tower left"></div>
          <div class="sw-tower right"></div>
          <div class="sw-banner b1"></div>
          <div class="sw-banner b2"></div>
          <div class="sw-banner b3"></div>
          <div class="sw-ladder"></div>
          <div class="sw-torch t1"></div><div class="sw-torch t2"></div>
          <div class="sw-smoke s1"></div><div class="sw-smoke s2"></div>
        </div>` : '';

  root.innerHTML = `
  <div class="war-back">
    <div class="war-board ${o.win ? 'will-win' : 'will-lose'} ${siege ? 'siege' : ''} ${live ? 'live' : ''}">
      <div class="war-top">
        <div class="war-title"><b>${esc(o.title)}</b><small>${esc(o.subtitle || '')}</small></div>
        <button class="btn btn-ghost sm" id="war-skip">${esc(live ? t('common.close') : t('war.skip'))}</button>
      </div>

      <div class="war-field">
        <div class="war-sky"></div>
        <div class="war-moon"></div>
        <div class="war-hill h1"></div>
        <div class="war-hill h2"></div>
        ${siegeWall}
        <div class="war-ground"></div>

        <div class="war-side ally-side" id="war-ally">
          ${soldiers.map((k, i) => unitHTML(k, 'ally', i, SLOT.soldier[i % 5])).join('')}
          ${fellows.map((c, i) => fellowUnitHTML(c, i)).join('')}
        </div>
        <div class="war-side enemy-side" id="war-enemy">
          ${enemies.map((k, i) => unitHTML(k, 'enemy', i, siege
            ? (i < 2 ? SLOT.gate[i] : SLOT.wall[i - 2]) : SLOT.enemy[i % 5])).join('')}
        </div>

        <div class="war-banner" id="war-banner"><span>${esc(siege ? t('war.siegeStart') : t('war.advance'))}</span></div>
        <div class="war-cutin" id="war-cutin"></div>
        <div class="war-flash" id="war-flash"></div>
        <div class="war-flag" id="war-flag"><i></i><b>${esc(t('war.plant'))}</b></div>
        <div class="war-dust" id="war-dust"></div>
      </div>

      <div class="war-command" id="war-command">
        <div class="cmd-head">${icon('sword')}<b>${esc(t('war.command'))}</b><small>${esc(t('war.commandHint'))}</small></div>
        <div class="cmd-row">
          ${fellows.length ? fellows.map((c, i) => `
            <button class="cmd-btn grade-${c.def.grade}" data-cmd="${i}">
              <span class="cmd-art"><img src="${asset('assets/chibi/' + c.id + '.webp')}" alt="" draggable="false" /><i class="cmd-cd" data-cd="${i}"></i></span>
              <span class="cmd-name">${esc(L(c.def.name))}</span>
              <span class="cmd-skill">${esc(L(c.skill.name))}</span>
              <span class="cmd-type">${esc(skillTypeLabel(c.skill.type))}</span>
            </button>`).join('')
            : `<div class="cmd-empty">${esc(t('war.fellowsNone'))}</div>`}
        </div>
        ${live ? `<div class="cmd-live"><span data-remain="${Date.now() + (o.remain || 0)}"></span> ${esc(o.phase === 'march' ? t('king.march') : t('king.siege'))}</div>` : ''}
      </div>

      <div class="war-bottom">
        <span class="war-side-label ally">${esc(t('war.ally'))} <b>${Math.round(o.myPower).toLocaleString()}</b></span>
        <span class="war-vs">VS</span>
        <span class="war-side-label enemy"><b>${Math.round(o.enemyPower).toLocaleString()}</b> ${esc(siege ? t('war.defenders') : t('war.enemy'))}</span>
      </div>
      <div class="war-powerline">
        <span>${icon('soldier')} ${esc(t('army.soldierPower'))} ${Math.round(o.soldier != null ? o.soldier : Math.max(0, o.myPower - (o.vanguard || 0))).toLocaleString()}</span>
        <span class="vp">${icon('power')} ${esc(t('army.vanguard'))} +${Math.round(o.vanguard || 0).toLocaleString()}</span>
        ${o.breakdown && o.breakdown.combo && (o.breakdown.combo.elementPct || o.breakdown.combo.formPct || o.breakdown.combo.rolePct)
    ? `<span class="bp">${esc(t('dmg.synergy'))} +${Math.round((o.breakdown.combo.elementPct + o.breakdown.combo.formPct + o.breakdown.combo.rolePct) * 100)}%</span>` : ''}
        ${o.enemyEl && B.ELEMENT_META[o.enemyEl] ? `<span class="el" style="--ec:${B.ELEMENT_META[o.enemyEl].color}">${esc(L(B.ELEMENT_META[o.enemyEl].name))}</span>` : ''}
        ${fellows.length ? `<span class="fs">${fellows.map((c) => esc(L(c.skill.name))).join(' · ')}</span>` : ''}
      </div>
    </div>
    <div class="war-result" id="war-result"></div>
  </div>`;

  const allyBox = root.querySelector('#war-ally');
  const enemyBox = root.querySelector('#war-enemy');
  const soldierUnits = Array.from(root.querySelectorAll('.war-unit.ally:not(.fellow)'));
  const fellowUnits = Array.from(root.querySelectorAll('.war-unit.ally.fellow'));
  const enemyUnits = Array.from(root.querySelectorAll('.war-unit.enemy'));
  const banner = root.querySelector('#war-banner');
  const dust = root.querySelector('#war-dust');
  const flag = root.querySelector('#war-flag');
  const flash = root.querySelector('#war-flash');
  const cutin = root.querySelector('#war-cutin');

  const soldierMax = Math.max(1, (o.myPower - (o.vanguard || 0)) / Math.max(1, allyN));
  const fellowMax = Math.max(1, (o.vanguard || o.myPower * 0.4) / Math.max(1, fellows.length || 1));
  const enemyMax = Math.max(1, o.enemyPower / Math.max(1, enemyN));

  const sHp = soldierUnits.map(() => soldierMax);
  const fHp = fellowUnits.map(() => fellowMax);
  const eHp = enemyUnits.map(() => enemyMax);
  const cdUntil = fellows.map(() => 0);
  let buffMul = 0;        // 아군 공격 증가 (누적)
  let guardMul = 0;       // 아군 받는 피해 감소 (누적, 최대 0.5)
  let enemyAtkMul = 1;    // 적 공격 배율 (약화)
  let skillTotal = 0;
  let phase = 'advance';

  function paint() {
    soldierUnits.forEach((u, i) => {
      const b = u.querySelector('.wu-hp i');
      if (b) b.style.width = Math.max(0, (sHp[i] / soldierMax) * 100) + '%';
      u.classList.toggle('dead', sHp[i] <= 0);
    });
    fellowUnits.forEach((u, i) => {
      const b = u.querySelector('.wu-hp i');
      if (b) b.style.width = Math.max(0, (fHp[i] / fellowMax) * 100) + '%';
      u.classList.toggle('dead', fHp[i] <= 0);
    });
    enemyUnits.forEach((u, i) => {
      const b = u.querySelector('.wu-hp i');
      if (b) b.style.width = Math.max(0, (eHp[i] / enemyMax) * 100) + '%';
      u.classList.toggle('dead', eHp[i] <= 0);
    });
  }

  function floatNum(el, amount, cls) {
    if (!el) return;
    const n = document.createElement('span');
    n.className = 'war-dmg ' + cls;
    n.textContent = typeof amount === 'number' ? Math.round(amount).toLocaleString() : amount;
    n.style.left = (24 + Math.random() * 46) + '%';
    el.appendChild(n);
    setTimeout(() => n.remove(), 900);
  }

  function shake() {
    const board = root.querySelector('.war-board');
    if (!board) return;
    board.classList.remove('shake');
    void board.offsetWidth;
    board.classList.add('shake');
    setTimeout(() => board.classList.remove('shake'), 420);
  }

  function pulse(kind) {
    if (!flash) return;
    flash.className = 'war-flash on ' + kind;
    setTimeout(() => { flash.className = 'war-flash'; }, 320);
  }

  function showCutin(c, effect) {
    if (!cutin) return;
    cutin.className = 'war-cutin grade-' + c.def.grade;
    cutin.innerHTML = `
      <span class="ci-art"><img src="${asset('assets/chibi/' + c.id + '.webp')}" alt="" /></span>
      <span class="ci-body">
        <span class="ci-top"><b>${esc(L(c.def.name))}</b><i>${esc(skillTypeLabel(c.skill.type))}</i></span>
        <span class="ci-skill">${esc(L(c.skill.name))}</span>
        <span class="ci-fx">${esc(effect)}</span>
      </span>`;
    cutin.classList.add('on');
    later(() => cutin.classList.remove('on'), 2100);
  }

  function aliveEnemies() { return eHp.map((h, i) => (h > 0 ? i : -1)).filter((i) => i >= 0); }
  function aliveAllies() {
    const list = [];
    sHp.forEach((h, i) => { if (h > 0) list.push({ side: 's', i }); });
    fHp.forEach((h, i) => { if (h > 0) list.push({ side: 'f', i }); });
    return list;
  }

  function hitEnemy(idx, dmg, cls = 'to-enemy') {
    const u = enemyUnits[idx];
    eHp[idx] = Math.max(0, eHp[idx] - dmg);
    floatNum(u, dmg, cls);
    if (u) {
      u.classList.add('hit');
      setTimeout(() => u && u.classList.remove('hit'), 180);
    }
  }

  function begin() {
    allyBox.classList.add('advance');
    enemyBox.classList.add('advance');
    banner.classList.add('on');
    sfx('build');
    if (live) {
      allyBox.classList.add('pressing');
      later(() => banner.classList.remove('on'), 1300);
      later(() => beginSiegeLoop(), 900);
      return;
    }
    later(() => {
      banner.classList.remove('on');
      phase = 'clash';
      banner.querySelector('span').textContent = t('war.clash');
      banner.classList.add('clash', 'on');
      later(() => banner.classList.remove('on'), 700);
      clashLoop();
    }, siege ? 1500 : 1250);
  }

  /* ---------- live: 행군·공성 중 지휘 화면 ---------- */
  let siegeTick = 0;
  const liveEnd = live ? Date.now() + (o.remain || 0) : 0;
  function beginSiegeLoop() {
    if (!live) return;
    if (liveEnd && Date.now() >= liveEnd) { siegeAssault(); return; }
    siegeTick += 1;
    const aliveE = aliveEnemies();
    if (aliveE.length) {
      const idx = aliveE[Math.floor(Math.random() * aliveE.length)];
      // 지켜보는 동안 수비대가 다 쓰러지지 않게 30%는 남긴다
      if (eHp[idx] > enemyMax * 0.3) {
        hitEnemy(idx, Math.round(enemyMax * (0.02 + Math.random() * 0.03)));
      }
      if (siegeTick % 2 === 0) {
        const u = enemyUnits[idx];
        if (u) { u.classList.add('strike'); setTimeout(() => u && u.classList.remove('strike'), 220); }
      }
    }
    const u = enemyUnits[Math.floor(Math.random() * enemyUnits.length)];
    if (u) u.classList.add('guard-up');
    paint();
    later(beginSiegeLoop, 900);
  }

  /** 지켜보던 공성이 끝나면 그 자리에서 결전으로 넘어간다 */
  function siegeAssault() {
    const liveBox = root.querySelector('.cmd-live');
    if (liveBox) liveBox.textContent = t('war.siegeDone');
    banner.querySelector('span').textContent = t('war.clash');
    banner.classList.add('clash', 'on');
    later(() => banner.classList.remove('on'), 800);
    phase = 'clash';
    later(clashLoop, 500);
  }

  /* ---------- result: 격돌 ---------- */
  let strike = 0;
  function clashLoop() {
    if (phase !== 'clash') return;
    strike += 1;
    const aliveE = aliveEnemies();
    const aliveA = aliveAllies();

    if (aliveE.length) {
      const idx = aliveE[Math.floor(Math.random() * aliveE.length)];
      const u = enemyUnits[idx];
      // 누가 치는가 — 동료가 선봉에서 더 크게 친다
      const fellowHit = fellows.length && Math.random() < 0.55;
      let dmg;
      if (fellowHit) {
        const fi = Math.floor(Math.random() * Math.max(1, fellows.length));
        const c = fellows[fi];
        dmg = Math.round((soldierMax / 4) * (0.85 + Math.random() * 0.35) * (1 + buffMul));
        const fu = fellowUnits[fi];
        if (fu) {
          fu.classList.add('strike');
          setTimeout(() => fu && fu.classList.remove('strike'), 240);
        }
      } else {
        dmg = Math.round((soldierMax / 5) * (0.85 + Math.random() * 0.4) * (1 + buffMul));
        const su = soldierUnits[Math.floor(Math.random() * Math.max(1, soldierUnits.length))];
        if (su) {
          su.classList.add('strike');
          setTimeout(() => su && su.classList.remove('strike'), 220);
        }
      }
      if (!o.win) dmg = Math.round(dmg * 0.55);
      if (u) u.classList.add('strike');
      hitEnemy(idx, dmg);
      sfx('hit');
    }
    // 적 반격
    if (aliveA.length && (strike % 2 === 0 || !o.win)) {
      const pick = aliveA[Math.floor(Math.random() * aliveA.length)];
      let dmg = Math.round((enemyMax / 6) * (0.8 + Math.random() * 0.5) * enemyAtkMul * (1 - guardMul));
      if (!o.win) dmg = Math.round(dmg * 2.1);
      if (pick.side === 's') {
        sHp[pick.i] = Math.max(o.win ? soldierMax * 0.12 : 0, sHp[pick.i] - dmg);
        floatNum(soldierUnits[pick.i], dmg, 'to-ally');
        const u = soldierUnits[pick.i];
        if (u) { u.classList.add('hit'); setTimeout(() => u && u.classList.remove('hit'), 180); }
      } else {
        fHp[pick.i] = Math.max(o.win ? fellowMax * 0.2 : 0, fHp[pick.i] - dmg);
        floatNum(fellowUnits[pick.i], dmg, 'to-ally');
        const u = fellowUnits[pick.i];
        if (u) { u.classList.add('hit'); setTimeout(() => u && u.classList.remove('hit'), 180); }
      }
    }
    paint();

    const done = o.win ? eHp.every((h) => h <= 0) : (sHp.every((h) => h <= 0) && fHp.every((h) => h <= 0) || strike >= 9);
    if (done) { resolve(); return; }
    later(clashLoop, 300);
  }

  function resolve() {
    if (phase === 'done') return;
    phase = 'done';
    const board = root.querySelector('.war-board');
    if (board) board.classList.add('resolved');
    banner.querySelector('span').textContent = o.win ? t('war.win') : t('war.lose');
    banner.classList.add(o.win ? 'win' : 'lose', 'on');
    if (o.win) {
      enemyBox.classList.add('routed');
      allyBox.classList.add('push');
      flag.classList.add('on');
      dust.classList.add('on');
      haptic(28);
      sfx('win');
    } else {
      allyBox.classList.add('repelled');
      enemyBox.classList.add('hold');
      sfx('lose');
    }
    later(() => banner.classList.remove('on'), 1400);
    later(showResult, 900);
  }

  function showResult() {
    const box = root.querySelector('#war-result');
    if (!box) return;
    box.innerHTML = `
      <div class="wr-card ${o.win ? 'win' : 'lose'} ${siege ? 'siege' : ''}">
        <div class="wr-badge">${o.win ? icon('flag') : icon('shield')}</div>
        <div class="wr-title">${o.win ? esc(t('war.win')) : esc(t('war.lose'))}</div>
        <div class="wr-sub">${o.win ? esc(t('war.resultWin')) : esc(t('war.resultLose'))}</div>
        ${fellows.length ? `<div class="wr-fellows">
          ${fellows.map((c) => `<span class="wr-fel grade-${c.def.grade}"><img src="${asset('assets/chibi/' + c.id + '.webp')}" alt="" /><b>${esc(L(c.skill.name))}</b></span>`).join('')}
        </div>` : ''}
        <div class="wr-cmp">
          <span>${esc(t('war.ally'))} ${Math.round(o.myPower).toLocaleString()}</span>
          <span class="dot">·</span>
          <span>${esc(siege ? t('war.defenders') : t('war.enemy'))} ${Math.round(o.enemyPower).toLocaleString()}</span>
        </div>
        ${o.breakdown ? `<div class="wr-power">
          ${contribBar(o.breakdown.rows, o.myPower)}
          ${contribRows(o.breakdown.rows, 'dmg')}
        </div>` : ''}
        ${skillTotal > 0 ? `<div class="wr-skill">${icon('power')} ${esc(t('war.skillDmg'))} <b>+${Math.round(skillTotal).toLocaleString()}</b></div>` : ''}
        <button class="btn btn-primary wide" id="war-close">${esc(t('war.close'))}</button>
      </div>`;
    box.classList.add('in');
    const btn = box.querySelector('#war-close');
    if (btn) btn.addEventListener('click', close);
    sfx('open');
  }

  /* ---------- 동료 개입: 지휘 스킬 ---------- */
  function aliveEnemyUnit() {
    const alive = aliveEnemies();
    if (!alive.length) return -1;
    return alive.sort((a, b) => eHp[b] - eHp[a])[0];
  }

  function castSkill(i) {
    if (!open || phase === 'done') return;
    const c = fellows[i];
    if (!c) return;
    const now = Date.now();
    if (now < cdUntil[i]) return;
    cdUntil[i] = now + (c.skill.cd || 9) * 1000;
    const sk = c.skill;
    // 지휘 스킬 위력 = 동료 고유 스킬 위력 + 병력 지휘 보정
    const dmg = Math.round((c.dmg || c.power) + (o.myPower || 0) * 0.06 * ((sk.coef || 1) / 2));
    let fx = '';

    if (sk.type === 'nuke') {
      const idx = aliveEnemyUnit();
      if (idx >= 0) {
        const real = dmg;
        skillTotal += real;
        hitEnemy(idx, real, 'to-enemy skill');
        shake();
        sfx('hit');
      }
      fx = `${(sk.coef * 100).toFixed(0)}% · ${Math.round(dmg).toLocaleString()}`;
      pulse('red');
    } else if (sk.type === 'aoe') {
      const alive = aliveEnemies();
      const each = Math.round(dmg * 0.55);
      alive.forEach((idx) => { hitEnemy(idx, each, 'to-enemy skill'); });
      skillTotal += each * alive.length;
      shake();
      pulse('red');
      fx = `${esc(t('skill.type.aoe'))} ${Math.round(each).toLocaleString()} × ${alive.length}`;
      if (sk.type === 'aoe' && c.def.id === 'iseul') {
        // 정령의 물결: 회복 동반
        fHeal(Math.round(dmg * 0.8));
      }
    } else if (sk.type === 'sweep') {
      const alive = aliveEnemies().slice(0, 3);
      const each = Math.round(dmg * 0.7);
      alive.forEach((idx) => { hitEnemy(idx, each, 'to-enemy skill'); });
      skillTotal += each * alive.length;
      shake();
      pulse('red');
      sfx('hit');
      fx = `${esc(t('skill.type.sweep'))} ${Math.round(each).toLocaleString()} × ${alive.length}`;
    } else if (sk.type === 'buff') {
      buffMul += sk.buff || 0.15;
      pulse('gold');
      fellowUnits.forEach((u) => { u.classList.add('aura'); setTimeout(() => u.classList.remove('aura'), 1200); });
      soldierUnits.forEach((u) => { u.classList.add('aura'); setTimeout(() => u.classList.remove('aura'), 1200); });
      fx = t('war.buffOn', { n: Math.round((sk.buff || 0.15) * 100) });
      sfx('level');
    } else if (sk.type === 'heal') {
      const healed = fHeal(Math.round(dmg));
      pulse('green');
      fx = L({ ko: `회복 +${Math.round(healed).toLocaleString()}`, ja: `回復 +${Math.round(healed).toLocaleString()}` });
      sfx('potion');
    } else if (sk.type === 'debuff') {
      enemyAtkMul = Math.max(0.4, enemyAtkMul * (1 - (sk.buff || 0.15)));
      enemyUnits.forEach((u) => { u.classList.add('weaken'); setTimeout(() => u.classList.remove('weaken'), 1600); });
      pulse('violet');
      fx = t('war.debuffOn', { n: Math.round((sk.buff || 0.15) * 100) });
      sfx('skill');
    } else if (sk.type === 'guard') {
      guardMul = Math.min(0.5, guardMul + (sk.coef || 0.2));
      pulse('blue');
      fellowUnits.forEach((u) => { u.classList.add('guard'); setTimeout(() => u.classList.remove('guard'), 1400); });
      soldierUnits.forEach((u) => { u.classList.add('guard'); setTimeout(() => u.classList.remove('guard'), 1400); });
      fx = t('war.guardOn', { n: Math.round((sk.coef || 0.2) * 100) });
      sfx('skill');
    }

    if (sk.buff && (sk.type === 'nuke' || sk.type === 'aoe')) {
      buffMul += sk.buff;
      fx += ` · ${t('war.buffOn', { n: Math.round(sk.buff * 100) })}`;
    }
    showCutin(c, fx);
    haptic(18);
    paintCommand();
  }

  function fHeal(amount) {
    let left = amount;
    const targets = [];
    fHp.forEach((h, i) => { if (h > 0) targets.push({ side: 'f', i }); });
    sHp.forEach((h, i) => { if (h > 0) targets.push({ side: 's', i }); });
    if (!targets.length) return 0;
    let healed = 0;
    const per = amount / targets.length;
    targets.forEach(({ side, i }) => {
      const max = side === 'f' ? fellowMax : soldierMax;
      const cur = side === 'f' ? fHp[i] : sHp[i];
      const add = Math.min(per, max - cur);
      if (add > 0) {
        healed += add;
        if (side === 'f') fHp[i] = cur + add; else sHp[i] = cur + add;
        floatNum(side === 'f' ? fellowUnits[i] : soldierUnits[i], '+' + Math.round(add), 'heal');
      }
    });
    paint();
    return healed;
  }

  function paintCommand() {
    const now = Date.now();
    root.querySelectorAll('.cmd-btn').forEach((btn) => {
      const i = Number(btn.dataset.cmd);
      const until = cdUntil[i] || 0;
      const left = Math.max(0, until - now);
      btn.classList.toggle('cooling', left > 0);
      const cd = btn.querySelector('.cmd-cd');
      if (cd) {
        const pct = left > 0 ? Math.min(1, left / ((fellows[i].skill.cd || 9) * 1000)) : 0;
        cd.style.setProperty('--cd', pct.toFixed(3));
        cd.textContent = left > 0 ? Math.ceil(left / 1000) : '';
      }
    });
  }

  root.querySelectorAll('.cmd-btn').forEach((btn) => {
    btn.addEventListener('click', () => castSkill(Number(btn.dataset.cmd)));
  });
  const cdTimer = setInterval(paintCommand, 250);
  timers.push(cdTimer);

  const skip = root.querySelector('#war-skip');
  if (skip) skip.addEventListener('click', () => {
    if (live) { close(); return; }
    if (phase === 'done') return;
    if (o.win) { eHp.fill(0); } else { sHp.fill(0); fHp.fill(0); }
    if (fellows.length) skillTotal += Math.round(fellows.reduce((sum, c) => sum + (c.dmg || 0), 0) * 0.3);
    paint();
    resolve();
  });

  closer = close;
  api = { castSkill, fellows };
  paint();
  paintCommand();
  later(begin, 260);
  return { close };
}

export function closeWar() {
  if (closer) closer();
}

function close() {
  clearTimers();
  const cb = doneCb;
  doneCb = null;
  api = null;
  const root = document.getElementById('battle-root');
  if (root) root.innerHTML = '';
  open = false;
  closer = null;
  document.body.classList.remove('battle-on');
  if (cb) cb();
}
