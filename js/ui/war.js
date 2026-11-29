// 전략 병사 전투 연출 — 점령전·국지전 공용 미니 전장
// 아군 보병/기사 도트 부대가 진격해 적 수비대와 격돌하고, 이기면 깃발을 꽂는다.
import { t, esc, icon, haptic } from './common.js?v=3.0.13';
import { asset } from './sprites.js?v=3.0.13';
import { sfx } from '../audio.js?v=3.0.13';

let open = false;
let timers = [];
let closer = null;
let doneCb = null;

export function isWarOpen() { return open; }

function clearTimers() {
  timers.forEach((id) => { clearTimeout(id); clearInterval(id); });
  timers = [];
}
function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

function unitHTML(kind, side, i, cls = '') {
  const src = kind === 'knight' ? 'assets/unit/knight.webp'
    : kind === 'guard' ? 'assets/unit/enemy_guard.webp'
      : kind === 'enemy' ? 'assets/unit/enemy_grunt.webp'
        : 'assets/unit/infantry.webp';
  return `<div class="war-unit ${side} ${cls}" data-u="${i}">
    <span class="wu-hp"><i></i></span>
    <img src="${asset(src)}" alt="" draggable="false" />
  </div>`;
}

/**
 * startWar({ title, subtitle, myPower, enemyPower, win, allyCount, enemyCount, kind, onDone })
 * 4~5초 연출 후 결과 카드를 띄우고, 닫으면 onDone.
 */
export function startWar(opts) {
  const o = Object.assign({
    title: '', subtitle: '', myPower: 0, enemyPower: 0, win: true,
    allyCount: 5, enemyCount: 5, kind: 'node', onDone: null,
  }, opts || {});
  clearTimers();
  const root = document.getElementById('battle-root');
  if (!root) return;
  doneCb = o.onDone || null;
  open = true;
  document.body.classList.add('battle-on');

  const allyN = Math.max(3, Math.min(5, o.allyCount || 5));
  const enemyN = Math.max(3, Math.min(5, o.enemyCount || 5));
  const ally = [];
  for (let i = 0; i < allyN; i++) ally.push(i === allyN - 1 || i === 2 ? 'knight' : 'infantry');
  const enemies = [];
  for (let i = 0; i < enemyN; i++) enemies.push(i === 0 ? 'guard' : 'enemy');

  root.innerHTML = `
  <div class="war-back">
    <div class="war-board ${o.win ? 'will-win' : 'will-lose'}">
      <div class="war-top">
        <div class="war-title"><b>${esc(o.title)}</b><small>${esc(o.subtitle || '')}</small></div>
        <button class="btn btn-ghost sm" id="war-skip">${esc(t('war.skip'))}</button>
      </div>
      <div class="war-field">
        <div class="war-sky"></div>
        <div class="war-hill h1"></div>
        <div class="war-hill h2"></div>
        <div class="war-ground"></div>
        <div class="war-side ally-side" id="war-ally">
          ${ally.map((k, i) => unitHTML(k, 'ally', i)).join('')}
        </div>
        <div class="war-side enemy-side" id="war-enemy">
          ${enemies.map((k, i) => unitHTML(k, 'enemy', i)).join('')}
        </div>
        <div class="war-banner" id="war-banner"><span>${esc(t('war.advance'))}</span></div>
        <div class="war-flag" id="war-flag"><i></i><b>${esc(t('war.plant'))}</b></div>
        <div class="war-dust" id="war-dust"></div>
      </div>
      <div class="war-bottom">
        <span class="war-side-label ally">${esc(t('war.ally'))} <b>${Math.round(o.myPower).toLocaleString()}</b></span>
        <span class="war-vs">VS</span>
        <span class="war-side-label enemy"><b>${Math.round(o.enemyPower).toLocaleString()}</b> ${esc(t('war.enemy'))}</span>
      </div>
    </div>
    <div class="war-result" id="war-result"></div>
  </div>`;

  const allyBox = root.querySelector('#war-ally');
  const enemyBox = root.querySelector('#war-enemy');
  const allyUnits = Array.from(root.querySelectorAll('.war-unit.ally'));
  const enemyUnits = Array.from(root.querySelectorAll('.war-unit.enemy'));
  const banner = root.querySelector('#war-banner');
  const dust = root.querySelector('#war-dust');
  const flag = root.querySelector('#war-flag');
  const aHp = allyUnits.map(() => 100);
  const eHp = enemyUnits.map(() => 100);

  function paint() {
    allyUnits.forEach((u, i) => {
      const b = u.querySelector('.wu-hp i');
      if (b) b.style.width = Math.max(0, aHp[i]) + '%';
      u.classList.toggle('dead', aHp[i] <= 0);
    });
    enemyUnits.forEach((u, i) => {
      const b = u.querySelector('.wu-hp i');
      if (b) b.style.width = Math.max(0, eHp[i]) + '%';
      u.classList.toggle('dead', eHp[i] <= 0);
    });
  }

  function floatNum(el, amount, cls) {
    if (!el) return;
    const n = document.createElement('span');
    n.className = 'war-dmg ' + cls;
    n.textContent = amount;
    n.style.left = (30 + Math.random() * 40) + '%';
    el.appendChild(n);
    setTimeout(() => n.remove(), 700);
  }

  let phase = 'advance';
  function begin() {
    allyBox.classList.add('advance');
    enemyBox.classList.add('advance');
    banner.classList.add('on');
    sfx('build');
    later(() => {
      banner.classList.remove('on');
      phase = 'clash';
      banner.querySelector('span').textContent = t('war.clash');
      banner.classList.add('clash', 'on');
      later(() => banner.classList.remove('on'), 700);
      clashLoop();
    }, 1250);
  }

  let strike = 0;
  function clashLoop() {
    if (phase !== 'clash') return;
    strike += 1;
    const aliveEnemy = eHp.map((h, i) => (h > 0 ? i : -1)).filter((i) => i >= 0);
    const aliveAlly = aHp.map((h, i) => (h > 0 ? i : -1)).filter((i) => i >= 0);

    // 아군 공격 — 이기면 적이 순서대로 쓰러지고, 지면 적이 버틴다
    if (aliveEnemy.length) {
      const idx = aliveEnemy[Math.floor(Math.random() * aliveEnemy.length)];
      const u = enemyUnits[idx];
      u.classList.add('strike');
      setTimeout(() => u && u.classList.remove('strike'), 220);
      const dmg = o.win ? Math.ceil(100 / 3) + Math.floor(Math.random() * 12) : 12 + Math.floor(Math.random() * 12);
      eHp[idx] = Math.max(0, eHp[idx] - dmg);
      floatNum(u, dmg, 'to-enemy');
      u.classList.add('hit');
      setTimeout(() => u && u.classList.remove('hit'), 180);
      sfx('hit');
    }
    // 적 반격
    if (aliveAlly.length && (strike % 2 === 0 || !o.win)) {
      const idx = aliveAlly[Math.floor(Math.random() * aliveAlly.length)];
      const u = allyUnits[idx];
      const dmg = o.win ? 5 + Math.floor(Math.random() * 7) : Math.ceil(100 / 3) + Math.floor(Math.random() * 12);
      aHp[idx] = Math.max(o.win ? 8 : 0, aHp[idx] - dmg);
      floatNum(u, dmg, 'to-ally');
      u.classList.add('hit');
      setTimeout(() => u && u.classList.remove('hit'), 180);
    }
    paint();

    const done = o.win ? eHp.every((h) => h <= 0) : (aHp.every((h) => h <= 0) || strike >= 7);
    if (done) { resolve(); return; }
    later(clashLoop, 260);
  }

  function resolve() {
    phase = 'done';
    const board = document.querySelector('.war-board');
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
      <div class="wr-card ${o.win ? 'win' : 'lose'}">
        <div class="wr-badge">${o.win ? icon('flag') : icon('shield')}</div>
        <div class="wr-title">${o.win ? esc(t('war.win')) : esc(t('war.lose'))}</div>
        <div class="wr-sub">${o.win ? esc(t('war.resultWin')) : esc(t('war.resultLose'))}</div>
        <div class="wr-cmp">
          <span>${esc(t('war.ally'))} ${Math.round(o.myPower).toLocaleString()}</span>
          <span class="dot">·</span>
          <span>${esc(t('war.enemy'))} ${Math.round(o.enemyPower).toLocaleString()}</span>
        </div>
        <button class="btn btn-primary wide" id="war-close">${esc(t('war.close'))}</button>
      </div>`;
    box.classList.add('in');
    const btn = box.querySelector('#war-close');
    if (btn) btn.addEventListener('click', close);
    sfx('open');
  }

  const skip = root.querySelector('#war-skip');
  if (skip) skip.addEventListener('click', () => {
    if (phase === 'done') return;
    if (o.win) { eHp.fill(0); } else { aHp.fill(0); }
    paint();
    resolve();
  });

  closer = close;
  paint();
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
  const root = document.getElementById('battle-root');
  if (root) root.innerHTML = '';
  open = false;
  closer = null;
  document.body.classList.remove('battle-on');
  if (cb) cb();
}
