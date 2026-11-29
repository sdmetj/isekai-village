// 전투 — 3초 자동 + 즉시 스킵 · 5인 편성 아레나
// 편성 동료가 타이밍마다 고유 스킬을 발동한다 (컷인 배너 + 플래시 + 실제 수치).
import { FELLOW_BY_ID, GRADE_META } from '../data/fellows.js?v=4.0.0-beta3';
import { STAGE_BY_N, MOB_NAMES } from '../data/stages.js?v=4.0.0-beta3';
import * as A from '../core/actions.js?v=4.0.0-beta3';
import * as B from '../core/balance.js?v=4.0.0-beta3';
import { G } from '../core/state.js?v=4.0.0-beta3';
import { t, L, fmt, fmtInt, icon, esc, haptic, contribBar, contribRows } from './common.js?v=4.0.0-beta3';
import { monsterImg, chibiImg, asset } from './sprites.js?v=4.0.0-beta3';
import { sfx } from '../audio.js?v=4.0.0-beta3';

let timers = [];
let open = false;
let session = null;

export function isBattleOpen() { return open; }

function clearTimers() {
  timers.forEach((id) => { clearTimeout(id); clearInterval(id); });
  timers = [];
}

function skillTypeLabel(type) { return t('skill.type.' + type); }

export function startBattle(stage, onDone) {
  const res = A.fightStage(stage.n);
  if (!res.ok) return;
  clearTimers();
  open = true;
  document.body.classList.add('battle-on');

  const root = document.getElementById('battle-root');
  const st = G.s;
  const allies = (st.party || []).map((id) => ({ id, def: FELLOW_BY_ID[id], f: st.fellows[id] })).filter((x) => x.def && x.f);
  const skills = B.partySkills(st).filter((c) => allies.some((a) => a.id === c.id));
  const enemies = stage.monsters.slice(0, 3).map((m, i) => ({ sprite: m, boss: stage.boss && i === 0 }));
  const win = res.win;
  const cb = res.breakdown || null;
  const enemyEl = st.el || (cb && cb.enemyEl) || null;
  const elName = enemyEl && B.ELEMENT_META[enemyEl] ? L(B.ELEMENT_META[enemyEl].name) : '';
  const enemyUnitHp = Math.max(1, res.req / enemies.length);
  const skillPool = skills.reduce((sum, c) => sum + (c.dmg || 0), 0);

  session = { stage, onDone, finished: false, out: null, win, root, skillTotal: 0, fired: [], skillPool, breakdown: cb };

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
          ${allies.map(({ id, def, f }, i) => `
            <div class="b-unit ally" data-a="${i}">
              <div class="bu-hp"><i style="width:100%"></i></div>
              <div class="bu-spr" style="--gc:${(GRADE_META[def.grade] || GRADE_META.R).color}">
                ${chibiImg(id)}
                <span class="bu-lv">${f.lv}</span>
              </div>
            </div>`).join('')}
        </div>
        <div class="b-flash" id="b-flash"></div>
        <div class="b-cutin" id="b-cutin"></div>
      </div>
      <div class="b-caption">
        <div class="bc-main">${esc(t('dmg.total'))} <b class="bc-total">${fmtInt(res.my)}</b>
          <span class="dot">·</span> ${esc(t('adv.reqPower'))} <b>${fmtInt(res.req)}</b></div>
        <div class="bc-chips">
          ${elName ? `<span class="bc-el" style="--ec:${(B.ELEMENT_META[enemyEl] || {}).color || '#8fa6c8'}">${esc(elName)}</span>` : ''}
          <span class="bc-base">${esc(t('dmg.base'))} ${fmtInt(cb ? cb.base : res.my)}</span>
          ${cb && cb.combo.elementPct ? `<span class="bc-up">${esc(t('dmg.element'))} +${Math.round(cb.combo.elementPct * 100)}%</span>` : ''}
          ${cb && cb.combo.formPct ? `<span class="bc-up">${esc(t('dmg.formation'))} +${Math.round(cb.combo.formPct * 100)}%</span>` : ''}
          ${cb && cb.combo.rolePct ? `<span class="bc-up">${esc(t('dmg.role'))} +${Math.round(cb.combo.rolePct * 100)}%</span>` : ''}
          ${skillPool ? `<span class="bc-up">${esc(t('dmg.skill'))} +${fmtInt(cb ? cb.skill : 0)}</span>` : ''}
        </div>
      </div>
      <div class="b-skillline" id="b-skillline">
        ${skills.map((c, i) => `<span class="bsl grade-${c.def.grade}" data-si="${i}">
          <img src="${asset('assets/chibi/' + c.id + '.webp')}" alt="" /><b>${esc(L(c.skill.name))}</b>
          <i>${fmtInt(c.dmg)}</i></span>`).join('')}
      </div>
    </div>
    <div class="b-result" id="b-result"></div>
  </div>`;

  const eUnits = Array.from(root.querySelectorAll('.b-unit.enemy'));
  const aUnits = Array.from(root.querySelectorAll('.b-unit.ally'));
  const eHp = enemies.map(() => 100);
  const aHp = allies.map(() => 100);
  const cutin = root.querySelector('#b-cutin');
  const flash = root.querySelector('#b-flash');
  let tick = 0;
  const TICKS = 16;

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
    n.textContent = typeof amount === 'number' ? Math.round(amount).toLocaleString() : amount;
    n.style.left = (24 + Math.random() * 44) + '%';
    unit.appendChild(n);
    setTimeout(() => n.remove(), 820);
  }

  function pulse(kind) {
    if (!flash) return;
    flash.className = 'b-flash on ' + kind;
    setTimeout(() => { flash.className = 'b-flash'; }, 320);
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

  /* ---------- 고유 스킬 발동 ---------- */
  function fireSkill(entry) {
    if (!session || session.finished) return;
    const c = entry.c;
    const sk = c.skill;
    const dmg = Math.round(c.dmg || c.power);
    const row = root.querySelector(`[data-si="${skills.indexOf(c)}"]`);
    if (row) { row.classList.add('on'); setTimeout(() => row.classList.remove('on'), 1200); }
    session.fired.push({ name: L(c.skill.name), dmg, type: sk.type });
    session.skillTotal += dmg;

    let fx = '';
    if (sk.type === 'nuke') {
      const alive = eUnits.map((u, i) => (eHp[i] > 0 ? i : -1)).filter((i) => i >= 0);
      const idx = alive.length ? alive.sort((a, b) => eHp[b] - eHp[a])[0] : -1;
      const pct = Math.max(8, Math.min(78, (dmg / enemyUnitHp) * 100));
      if (idx >= 0) {
        eHp[idx] = Math.max(0, eHp[idx] - pct);
        floatNum(eUnits[idx], dmg, 'to-enemy skill');
        eUnits[idx].classList.add('hit');
        setTimeout(() => eUnits[idx] && eUnits[idx].classList.remove('hit'), 200);
      }
      pulse('red');
      sfx('hit');
      fx = `${Math.round(sk.coef * 100)}% · ${fmtInt(dmg)}`;
    } else if (sk.type === 'aoe') {
      const alive = eUnits.map((u, i) => (eHp[i] > 0 ? i : -1)).filter((i) => i >= 0);
      const each = Math.round(dmg * 0.55);
      const pct = Math.max(6, Math.min(52, (each / enemyUnitHp) * 100));
      alive.forEach((i) => {
        eHp[i] = Math.max(0, eHp[i] - pct);
        floatNum(eUnits[i], each, 'to-enemy skill');
      });
      pulse('red');
      sfx('skill');
      fx = `${skillTypeLabel('aoe')} ${fmtInt(each)} × ${alive.length}`;
    } else if (sk.type === 'sweep') {
      const alive = eUnits.map((u, i) => (eHp[i] > 0 ? i : -1)).filter((i) => i >= 0).slice(0, 3);
      const each = Math.round(dmg * 0.7);
      const pct = Math.max(6, Math.min(58, (each / enemyUnitHp) * 100));
      alive.forEach((i) => {
        eHp[i] = Math.max(0, eHp[i] - pct);
        floatNum(eUnits[i], each, 'to-enemy skill');
      });
      pulse('red');
      sfx('hit');
      fx = `${skillTypeLabel('sweep')} ${fmtInt(each)} × ${alive.length}`;
    } else if (sk.type === 'buff') {
      pulse('gold');
      aUnits.forEach((u) => { u.classList.add('aura'); setTimeout(() => u.classList.remove('aura'), 1100); });
      sfx('level');
      fx = t('war.buffOn', { n: Math.round((sk.buff || 0.15) * 100) });
    } else if (sk.type === 'heal') {
      const healed = Math.round(dmg * 0.35);
      aHp.forEach((h, i) => { aHp[i] = Math.min(100, h + 6); floatNum(aUnits[i], '+' + healed, 'heal'); });
      pulse('green');
      sfx('potion');
      fx = L({ ko: `회복 +${fmtInt(healed)}`, ja: `回復 +${fmtInt(healed)}` });
    } else if (sk.type === 'debuff') {
      pulse('violet');
      eUnits.forEach((u) => { u.classList.add('weaken'); setTimeout(() => u.classList.remove('weaken'), 1400); });
      sfx('skill');
      fx = t('war.debuffOn', { n: Math.round((sk.buff || 0.15) * 100) });
    } else if (sk.type === 'guard') {
      pulse('blue');
      aUnits.forEach((u) => { u.classList.add('guard'); setTimeout(() => u.classList.remove('guard'), 1300); });
      sfx('skill');
      fx = t('war.guardOn', { n: Math.round((sk.coef || 0.2) * 100) });
    }
    if (sk.buff && (sk.type === 'nuke' || sk.type === 'aoe')) {
      fx += ` · ${t('war.buffOn', { n: Math.round(sk.buff * 100) })}`;
    }

    if (cutin) {
      cutin.className = 'b-cutin on grade-' + c.def.grade;
      cutin.innerHTML = `
        <span class="ci-art"><img src="${asset('assets/chibi/' + c.id + '.webp')}" alt="" /></span>
        <span class="ci-body">
          <span class="ci-top"><b>${esc(L(c.def.name))}</b><i>${esc(skillTypeLabel(sk.type))}</i></span>
          <span class="ci-skill">${esc(L(sk.name))}</span>
          <span class="ci-fx">${esc(fx)}</span>
        </span>`;
      setTimeout(() => { if (cutin) cutin.classList.remove('on'); }, 1500);
    }
    haptic(16);
    paint();
  }

  function step() {
    if (!open || !session || session.finished) return;
    tick += 1;
    if (win) {
      strike();
    } else {
      if (tick <= 7) strike(); else { hurt(); if (tick % 2 === 0) strike(); }
    }
    paint();
    if (tick >= TICKS) { finishBattle(); return; }
    timers.push(setTimeout(step, 260));
  }

  function finishBattle() {
    if (!session || session.finished) return;
    session.finished = true;
    clearTimers();
    // 스킵해도 남은 동료 스킬 화력을 결과에 반영한다
    if (session.fired.length < skills.length) {
      const firedIds = new Set(session.fired.map((f) => f.name));
      skills.forEach((c) => {
        const nm = L(c.skill.name);
        if (firedIds.has(nm)) return;
        session.fired.push({ name: nm, dmg: c.dmg, type: c.skill.type });
        session.skillTotal += c.dmg;
      });
    }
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

    const skillRows = (session.fired || []).length
      ? `<div class="br-skills">
          <div class="br-skill-head">${icon('sword')} ${esc(t('adv.skills'))} <b>+${fmtInt(session.skillTotal)}</b></div>
          ${session.fired.map((f) => `<div class="br-skill-row"><span>${esc(f.name)}</span><i>${esc(skillTypeLabel(f.type))}</i><b>${fmtInt(f.dmg)}</b></div>`).join('')}
        </div>` : '';

    const nextN = stage.n + 1;
    const nextStage = STAGE_BY_N[nextN];
    const canNext = win && out && out.first && nextStage && nextN <= G.s.progress.stage + 1;

    const cb = session.breakdown || null;
    const enemyEl = stage.el || (cb && cb.enemyEl) || null;
    const elName = enemyEl && B.ELEMENT_META[enemyEl] ? L(B.ELEMENT_META[enemyEl].name) : '';
    const powerBlock = cb ? `<div class="br-power">
      <div class="bp-top">
        <span>${icon('power')} ${esc(t('dmg.total'))} <b>${fmtInt(cb.total)}</b></span>
        <small>${esc(t('adv.reqPower'))} ${fmtInt(stage.req)}</small>
        ${elName ? `<span class="bp-el" style="--ec:${(B.ELEMENT_META[enemyEl] || {}).color || '#8fa6c8'}">${esc(t('dmg.enemyEl', { el: elName }))}</span>` : ''}
      </div>
      ${contribBar(cb.rows, cb.total)}
      ${contribRows(cb.rows, 'dmg')}
      ${cb.combo.adv ? `<div class="bp-note">${esc(t('dmg.advNote', { n: cb.combo.adv }))}</div>` : ''}
      ${cb.combo.formKind ? `<div class="bp-note">${esc(t('dmg.form.' + cb.combo.formKind))}</div>` : ''}
    </div>` : '';

    body.innerHTML = `
      <div class="br-card ${win ? 'win' : 'lose'}">
        <div class="br-badge">${win ? icon('star') : icon('shield')}</div>
        <div class="br-title">${win ? esc(t('adv.victory')) : esc(t('adv.defeat'))}</div>
        <div class="br-sub">${esc(stage.key)} · ${esc(L(stage.boss ? stage.bossName : stage.name))}</div>
        ${win ? `<div class="br-label">${esc(out && out.first ? t('adv.firstClear') : t('adv.replayReward'))}</div>${rwHTML}`
          : `<p class="br-msg">${esc(t('adv.defeatBody'))}</p>`}
        ${powerBlock}
        ${skillRows}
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

  // 동료 고유 스킬 — 전투 중 0.78초 간격으로 차례로 발동
  skills.forEach((c, i) => {
    timers.push(setTimeout(() => fireSkill({ c }), 780 + i * 780));
  });

  root.querySelector('#b-skip').addEventListener('click', finishBattle);
  const clash = root.querySelector('#b-clash');
  if (clash) setTimeout(() => clash.classList.add('go'), 60);
  paint();
  timers.push(setTimeout(step, 420));
}
