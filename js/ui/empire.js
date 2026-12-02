// [황제] — 정치(칙령·민심·상소·반란) / 시장(특산품·시세·상단) / 연구(18노드·유물) + 인게임 상점 (V4 Phase 4D)
import { POLICIES } from '../data/policy.js?v=4.2.0';
import { ROUTES } from '../data/market.js?v=4.2.0';
import { RESEARCH_LINES } from '../data/research.js?v=4.2.0';
import { KINGDOM_BY_ID } from '../data/kingdom.js?v=4.2.0';
import { FELLOW_BY_ID } from '../data/fellows.js?v=4.2.0';
import * as A from '../core/actions.js?v=4.2.0';
import * as P from '../core/politics.js?v=4.2.0';
import * as MK from '../core/market.js?v=4.2.0';
import * as RS from '../core/research.js?v=4.2.0';
import * as RL from '../core/relics.js?v=4.2.0';
import * as ST from '../core/store.js?v=4.2.0';
import * as AB from '../core/abyss.js?v=4.2.0';
import * as IMP from '../core/imperial.js?v=4.2.0';
import { G } from '../core/state.js?v=4.2.0';
import { t, L, fmt, fmtInt, fmtTime, icon, act, esc, toast, bar, openSheet, closeSheet, refreshUI, UIState, confirmBox } from './common.js?v=4.2.0';
import { chibiImg } from './sprites.js?v=4.2.0';
import { startWar } from './war.js?v=4.2.0';
import { saveNow } from '../core/save.js?v=4.2.0';
import { sfx } from '../audio.js?v=4.2.0';

const s = () => G.s;
const SUBS = [
  { id: 'politics', icon: 'scroll', label: { ko: '정치', ja: '政治' } },
  { id: 'market', icon: 'globe', label: { ko: '시장', ja: '市場' } },
  { id: 'research', icon: 'book', label: { ko: '연구', ja: '研究' } },
];

/* ---------------- 머리말 ---------------- */
function headHTML() {
  const st = A.emperorSummary();
  const sent = st.sentiment;
  const cls = sent < 20 ? 'crit' : sent < 40 ? 'low' : sent > 80 ? 'high' : '';
  return `<div class="emp-head">
    <div class="emp-chip sent ${cls}"><span>${icon('heart')}</span><b>${sent}</b><i>${st.gain >= 0 ? '+' : ''}${Math.round(st.gain * 10) / 10}${L({ ko: '/일', ja: '/日' })}</i></div>
    <div class="emp-chip coin"><span>${icon('coin')}</span><b>${fmtInt(st.imperial)}</b></div>
    <div class="emp-chip crest"><span>${icon('crown')}</span><b>${fmtInt(st.crest)}</b></div>
    <div class="emp-chip study"><span>${icon('book')}</span><b>${st.research}</b><i>/${st.researchTotal}</i></div>
  </div>`;
}

/* ---------------- 정치 ---------------- */
function sentimentCard(pol) {
  const v = pol.sentiment;
  const label = v < 20 ? L({ ko: '폭동 직전', ja: '暴動寸前' }) : v < 40 ? L({ ko: '불만', ja: '不満' })
    : v > 80 ? L({ ko: '열광', ja: '熱狂' }) : L({ ko: '안정', ja: '安定' });
  const note = v < 20 ? L({ ko: '수익 -20%. 반란 위험이 계속 남는다.', ja: '収入-20%。反乱の危険が続く。' })
    : v < 40 ? L({ ko: '수익 -10%. 상소가 늘어난다.', ja: '収入-10%。請願が増える。' })
      : v > 80 ? L({ ko: '세금 +5%. 지금이 가장 좋은 때다.', ja: '税+5%。今が一番良い時だ。' })
        : L({ ko: '40 아래로 떨어지면 수익이 깎인다.', ja: '40を下回ると収入が減る。' });
  return `<div class="emp-card sent-card">
    <div class="ec-top"><span class="ec-lb">${icon('heart')} ${L({ ko: '민심', ja: '民心' })}</span><b class="ec-v">${Math.round(v)}</b><span class="ec-tag">${esc(label)}</span></div>
    ${bar(v / 100, 'sent')}
    <div class="ec-foot"><span>${esc(note)}</span><span>${pol.gain >= 0 ? '+' : ''}${Math.round(pol.gain * 10) / 10}${L({ ko: '/일', ja: '/日' })}</span></div>
  </div>`;
}

function rebelCard() {
  const rb = P.rebelInfo();
  if (rb.pending) {
    const p = rb.pending;
    return `<div class="emp-card rebel pending">
      <div class="ec-top"><span class="ec-lb">${icon('sword')} ${L({ ko: '반란', ja: '反乱' })}</span><b class="ec-v neg">${L({ ko: '발생', ja: '発生' })}</b></div>
      <div class="rb-line"><span>${L({ ko: '반란군', ja: '反乱軍' })}</span><b>${fmtInt(p.power)}</b><span>${L({ ko: '방어', ja: '防御' })}</span><b>${fmtInt(p.def)}</b></div>
      <div class="ec-foot"><span>${L({ ko: '자동 결산까지', ja: '自動決算まで' })} ${fmtTime(rb.remain / 1000)}</span><span class="${p.win ? 'pos' : 'neg'}">${p.win ? L({ ko: '방어 우세', ja: '防御優勢' }) : L({ ko: '열세 — 칙령·연구로 보강', ja: '劣勢 — 勅令・研究で補強' })}</span></div>
      <button class="btn ${p.win ? 'btn-primary' : 'btn-soft'} wide sm" data-act="defendRebel">${icon('shield')} ${L({ ko: '반란 방어', ja: '反乱防御' })}</button>
    </div>`;
  }
  return `<div class="emp-card rebel calm">
    <div class="ec-top"><span class="ec-lb">${icon('shield')} ${L({ ko: '반란', ja: '反乱' })}</span><b class="ec-v">${L({ ko: '조용함', ja: '静か' })}</b></div>
    <div class="ec-foot"><span>${L({ ko: '방어', ja: '防御' })} ${fmtInt(rb.def)} <i>${L({ ko: '성벽', ja: '城壁' })} +${Math.round(rb.wall * 100)}%</i></span><span>${L({ ko: '다음 위기', ja: '次の危機' })} ${fmtTime(rb.nextIn / 1000)}</span></div>
    <p class="ec-note">${L({ ko: '3일마다 또는 민심 25 아래에서 일어난다. 패배해도 영토는 잃지 않는다(세금 50% × 3일).', ja: '3日ごと、または民心25以下で起こる。敗れても領土は失わない（税50%×3日）。' })}</p>
  </div>`;
}

function policySection(pol) {
  const cards = POLICIES.map((p) => {
    const on = pol.slots.indexOf(p.id) >= 0;
    const free = pol.slots.length < pol.max;
    return `<button class="pol-card ${on ? 'on' : ''}" data-act="policyPick" data-id="${p.id}">
      <div class="pc-head"><span class="pc-ic">${icon(p.icon)}</span><b>${esc(L(p.name))}</b>${on ? `<i class="pc-on">${icon('check')}</i>` : ''}</div>
      <div class="pc-up">${esc(L(p.up))}</div>
      <div class="pc-down">${esc(L(p.down))}</div>
      ${on ? `<div class="pc-state">${L({ ko: '채택 중', ja: '採択中' })}</div>` : free ? '' : `<div class="pc-state swap">${L({ ko: '자리 교체', ja: '枠の入れ替え' })}</div>`}
    </button>`;
  }).join('');
  return `<div class="sec-title">${esc(L({ ko: '칙령', ja: '勅令' }))} <small>${pol.slots.length}/${pol.max}</small>
      <span class="sec-sub">${pol.free ? L({ ko: '오늘 교체 무료', ja: '本日は無料で交換' }) : L({ ko: '교체 ' + pol.swapCrest + ' 휘장', ja: '交換 ' + pol.swapCrest + ' 勲章' })}</span></div>
    <div class="pol-grid">${cards}</div>`;
}

function petitionSection(list) {
  if (!list.length) return '';
  const cards = list.map((p) => `<div class="pet-card ${p.done ? 'done' : ''}">
      <div class="pt-head"><span class="pt-ic">${icon(p.icon)}</span><b>${esc(L(p.title))}</b>${p.done ? `<i class="pt-done">${icon('check')}</i>` : ''}</div>
      <p class="pt-body">${esc(L(p.body))}</p>
      ${p.done ? '' : `<div class="pt-choices">${p.choices.map((c) => `<button class="pt-choice" data-act="petitionPick" data-id="${p.id}" data-choice="${c.id}">
        <b>${esc(L(c.label))}</b><small>${esc(L(c.note))}</small>
      </button>`).join('')}</div>`}
    </div>`).join('');
  return `<div class="sec-title">${esc(L({ ko: '오늘의 상소', ja: '今日の請願' }))}</div><div class="pet-list">${cards}</div>`;
}

function politicsHTML() {
  const pol = P.policyInfo();
  const list = P.petitionInfo();
  return `${sentimentCard(pol)}
    ${rebelCard()}
    ${policySection(pol)}
    ${petitionSection(list)}`;
}

/* ---------------- 시장 ---------------- */
function pierHTML() {
  const m = MK.marketInfo();
  if (!m.owned.length) {
    return `<div class="emp-card"><p class="ec-note">${L({ ko: '점령한 국가가 있어야 특산품이 생산된다. 대륙 탭에서 영지를 먼저 점령하자.', ja: '占領した国がなければ特産品は生産されない。まず大陸タブで領地を占領しよう。' })}</p></div>`;
  }
  const routeBtns = ROUTES.map((r) => `<button class="rt-btn ${m.active === r.id ? 'on' : ''}" data-act="routeSet" data-id="${r.id}">
      <span class="rt-ic">${icon(r.icon)}</span>
      <span class="rt-tx"><b>${esc(L(r.name))}</b><small>${r.legs.map((lg) => (KINGDOM_BY_ID[lg[0]] ? L(KINGDOM_BY_ID[lg[0]].name).slice(0, 2) : '')).join(' · ')}</small></span>
      ${m.active === r.id ? `<span class="rt-on">${icon('check')}</span>` : ''}
    </button>`).join('');
  const leg = m.leg;
  const legHTML = leg ? `<div class="leg-live">
      <div class="ll-top">
        <b>${esc(leg.fromName ? L(leg.fromName) : '?')}</b>
        <span class="ll-arrow">${icon('arrow')}</span>
        <b>${esc(leg.toName ? L(leg.toName) : '?')}</b>
        <span class="ll-remain">${fmtTime(leg.remain / 1000)}</span>
      </div>
      ${bar(1 - Math.min(1, leg.remain / Math.max(60000, leg.endAt - leg.startAt)))}
      <div class="ll-foot"><span>${L({ ko: '적재', ja: '積載' })} ${leg.load}/${m.cap}</span><span class="${leg.spread > 0 ? 'pos' : 'neg'}">${L({ ko: '차익', ja: '差益' })} ${Math.round(leg.spread * 100)}%</span></div>
    </div>` : `<div class="leg-idle">${m.wait ? L({ ko: '출발지 창고가 비어 마차가 기다리는 중이에요. 특산품이 쌓이면 바로 출발한다.', ja: '出発地の倉庫が空で馬車が待機中。特産品が貯まればすぐ出発する。' }) : L({ ko: '루트를 고르면 마차가 바로 떠난다.', ja: 'ルートを選ぶと馬車がすぐ出発する。' })}</div>`;
  return `<div class="emp-card pier">
      <div class="ec-top"><span class="ec-lb">${icon('flag')} ${L({ ko: '상단', ja: '隊商' })}</span><b class="ec-v">${m.done}${L({ ko: '구간', ja: '区間' })}</b></div>
      ${legHTML}
      <div class="ec-foot"><span>${L({ ko: '수익', ja: '利益' })} ${icon('gold')} ${fmt(m.profit)}</span><span>${L({ ko: '매수 +8% · 수수료 4%', ja: '買付+8%・手数料4%' })}</span></div>
      <div class="rt-list">${routeBtns}</div>
    </div>
    <div class="sec-title">${esc(L({ ko: '특산품', ja: '特産品' }))} <small>${L({ ko: '2시간마다 시세 갱신', ja: '2時間ごとに相場更新' })}</small></div>
    <div class="good-list">
      ${m.goods.map((g) => `<div class="good-row ${g.owned ? '' : 'off'}">
        <span class="gd-name">${esc(L(g.name))}${g.owned ? '' : `<i>${L({ ko: '미점령', ja: '未占領' })}</i>`}</span>
        <span class="gd-price" title="${esc(L(g.note))}">×${g.price.toFixed(2)}</span>
        <span class="gd-stock">${g.owned ? `${g.stock}/${m.storage}` : '-'}</span>
        <button class="btn btn-ghost sm ${g.stock > 0 ? '' : 'is-disabled'}" data-act="sellGood" data-id="${g.k}">${L({ ko: '팔기', ja: '売る' })}</button>
      </div>`).join('')}
    </div>
    <p class="ec-note">${L({ ko: '상단은 정한 루트를 계속 돈다. 구간 3회마다 제국 금화 1. 창고가 차면 생산이 멈춘다.', ja: '隊商は決めたルートを回り続ける。区間3回ごとに帝国金貨1。倉庫が一杯なら生産は止まる。' })}</p>`;
}

function marketHTML() {
  return pierHTML();
}

/* ---------------- 연구 ---------------- */
function lineHTML(line) {
  const rows = line.nodes.map((n) => {
    const state = n.done ? 'done' : n.running ? 'run' : n.open ? 'open' : 'lock';
    return `<button class="rs-node ${state}" data-act="researchGo" data-id="${n.id}" ${n.done || n.running || !n.canStart ? 'disabled' : ''}>
      <span class="rs-tier">${n.tier}</span>
      <span class="rs-tx"><b>${esc(L(n.name))}</b><small>${esc(L(n.desc))}</small></span>
      <span class="rs-cost">${n.done ? icon('check') : `${icon('coin')}${n.cost.imperial}<i>${n.cost.hours}h</i>`}</span>
    </button>`;
  }).join('');
  return `<div class="rs-line">
    <div class="rs-head">${icon(line.icon)} ${esc(L(line.name))}</div>
    ${rows}
  </div>`;
}

function researchHTML() {
  const info = RS.researchInfo();
  const run = info.running;
  const runHTML = run ? `<div class="emp-card rs-run">
      <div class="ec-top"><span class="ec-lb">${icon('timer')} ${L({ ko: '연구 중', ja: '研究中' })}</span><b class="ec-v">${esc(L(run.node ? run.node.name : { ko: '', ja: '' }))}</b></div>
      ${bar(1 - run.remain / run.total, 'research')}
      <div class="ec-foot"><span>${fmtTime(run.remain / 1000)} ${L({ ko: '남음', ja: '残り' })}</span><span>${L({ ko: '앱을 꺼도 진행', ja: 'アプリを閉じても進行' })}</span></div>
    </div>` : `<div class="emp-card rs-run idle"><div class="ec-top"><span class="ec-lb">${icon('timer')} ${L({ ko: '연구', ja: '研究' })}</span><b class="ec-v">${info.done}/${info.total}</b></div><div class="ec-foot"><span>${L({ ko: '제국 금화와 시간을 들여 영구 성장', ja: '帝国金貨と時間で永続成長' })}</span></div></div>`;
  return `${runHTML}${RESEARCH_LINES.map((ln) => lineHTML(info.lines.filter((x) => x.id === ln.id)[0])).join('')}${relicHTML()}`;
}

function relicHTML() {
  const info = RL.relicInfo();
  const slots = info.slots.map((sl) => `<div class="rl-slot ${sl.open ? '' : 'lock'} ${sl.relic ? 'on' : ''}">
      <span class="rl-ic">${icon(sl.icon)}</span>
      <span class="rl-tx"><b>${esc(L(sl.name))}</b><small>${sl.relic ? `${esc(L(sl.relic.name))} Lv ${sl.lv}` : (sl.open ? L({ ko: '비어 있음', ja: '空' }) : L({ ko: '연구 마도 3', ja: '研究 魔道3' }))}</small></span>
    </div>`).join('');
  const owned = info.owned.length ? info.owned.map((r) => `<div class="rl-row">
      <span class="rl-name">${esc(L(r.name))} <i>Lv ${r.lv}</i></span>
      <span class="rl-eff">${relicEffText(r)}</span>
      <button class="btn btn-ghost sm ${r.lv >= info.maxLv ? 'is-disabled' : ''}" data-act="relicUp" data-id="${r.id}" ${r.lv >= info.maxLv ? 'disabled' : ''}>${r.lv >= info.maxLv ? L({ ko: '최대', ja: '最大' }) : L({ ko: '강화', ja: '強化' })}</button>
    </div>`).join('') : `<p class="ec-note">${L({ ko: '유물 재료 5개로 감정하면 미보유 유물 하나가 나온다(주간 보스·심연·상점).', ja: '遺物素材5個で鑑定すると未所持の遺物が一つ出る（週間ボス・深淵・商店）。' })}</p>`;
  return `<div class="sec-title">${esc(L({ ko: '유물', ja: '遺物' }))} <small>${L({ ko: '재료', ja: '素材' })} ${info.mats}</small>
      <span class="sec-sub"><button class="btn btn-soft sm" data-act="relicGet">${L({ ko: '감정 (재료 5)', ja: '鑑定（素材5）' })}</button></span></div>
    <div class="rl-slots">${slots}</div>
    <div class="rl-list">${owned}</div>`;
}

function relicEffText(r) {
  const k = r.lv / 5;
  const parts = [];
  if (r.eff.income) parts.push(`${L({ ko: '수익', ja: '収入' })} +${Math.round(r.eff.income * k * 100)}%`);
  if (r.eff.power) parts.push(`${L({ ko: '전투', ja: '戦闘' })} +${Math.round(r.eff.power * k * 100)}%`);
  if (r.eff.army) parts.push(`${L({ ko: '병력', ja: '兵力' })} +${Math.round(r.eff.army * k * 100)}%`);
  if (r.eff.upkeep) parts.push(`${L({ ko: '유지비', ja: '維持費' })} -${Math.round(r.eff.upkeep * k * 100)}%`);
  if (r.eff.dispatch) parts.push(`${L({ ko: '파견', ja: '派遣' })} +${Math.round(r.eff.dispatch * k * 100)}%`);
  if (r.eff.market) parts.push(`${L({ ko: '상단', ja: '隊商' })} +${Math.round(r.eff.market * k * 100)}%`);
  return parts.join(' · ');
}

/* ---------------- 즉위 카드 (국왕 단계) ---------------- */
function ascensionHTML() {
  const st = A.emperorStatus();
  const rows = st.checks.map((c) => {
    const label = c.key === 'continent' ? L({ ko: '대륙 8개국', ja: '大陸8か国' })
      : c.key === 'castleLv' ? L({ ko: '영주성 Lv20', ja: '領主城Lv20' })
        : c.key === 'grads' ? L({ ko: '졸업생 10명', ja: '卒業生10人' })
          : c.key === 'sentiment' ? L({ ko: '민심 55', ja: '民心55' })
            : L({ ko: '휘장 15', ja: '勲章15' });
    return `<div class="chk ${c.ok ? 'ok' : ''}">
      <span class="chk-mark">${c.ok ? icon('check') : ''}</span>
      <span class="chk-label">${esc(label)}</span>
      <span class="chk-num">${fmtInt(c.now)}/${fmtInt(c.need)}</span>
    </div>`;
  }).join('');
  return `<div class="emp-card asc">
    <div class="ec-top"><span class="ec-lb">${icon('crown')} ${L({ ko: '황제 즉위', ja: '皇帝即位' })}</span><b class="ec-v">${st.ready ? L({ ko: '가능', ja: '可能' }) : L({ ko: '준비 중', ja: '準備中' })}</b></div>
    <p class="ec-note">${L({ ko: '즉위하면 정치·시장·연구 세 축이 열린다. 민심은 국왕 단계부터 오르고, 제국 금화는 점령 국가에서 모인다.', ja: '即位すると政治・市場・研究の三軸が開く。民心は国王段階から上がり、帝国金貨は占領国から集まる。' })}</p>
    <div class="req-card">${rows}</div>
    <button class="btn btn-primary wide ${st.ready ? '' : 'is-disabled'}" data-act="crownEmperor" ${st.ready ? '' : 'disabled'}>${icon('crown')} ${L({ ko: '황제로 즉위', ja: '皇帝に即位' })}</button>
  </div>`;
}

/* ---------------- 본문 ---------------- */
export function empireHTML(sub) {
  const st = s();
  const p = SUBS.filter((x) => x.id === sub)[0] ? sub : (SUBS.filter((x) => x.id === UIState.empireSub)[0] ? UIState.empireSub : 'politics');
  if (!st.domain || !st.domain.king) {
    return `<div class="emp-lock"><div class="lock-big">${icon('lock')}</div>
      <p class="ec-note">${L({ ko: '국왕이 되면 황제의 문이 보인다.', ja: '国王になれば皇帝の門が見える。' })}</p></div>`;
  }
  const emperor = st.domain.rank === 'emperor';
  return `<div class="emp">
    ${headHTML()}
    ${emperor ? `<div class="segbar slim emp-sub">
        ${SUBS.map((x) => `<button class="seg ${p === x.id ? 'on' : ''}" data-act="empireSub" data-sub="${x.id}">${esc(L(x.label))}</button>`).join('')}
      </div>
      <div class="emp-body">
        ${p === 'politics' ? politicsHTML() : p === 'market' ? marketHTML() : researchHTML()}
      </div>`
    : `${ascensionHTML()}
      <div class="segbar slim emp-sub">
        ${SUBS.map((x) => `<button class="seg ${p === x.id ? 'on' : ''}" data-act="empireSub" data-sub="${x.id}">${esc(L(x.label))}</button>`).join('')}
      </div>
      <div class="emp-body"><div class="emp-card"><p class="ec-note">${L({ ko: '즉위 전에도 민심과 상단은 움직인다. 다만 칙령·연구·유물은 황제가 된 뒤에 손댈 수 있다.', ja: '即位前でも民心と隊商は動く。ただし勅令・研究・遺物は皇帝になってから扱える。' })}</p>
        ${p === 'market' ? marketHTML() : `<p class="ec-note">${L({ ko: '칙령·연구는 즉위 후 열린다.', ja: '勅令・研究は即位後に開く。' })}</p>`}
      </div></div>`}
  </div>`;
}

/* ---------------- 상점 ---------------- */
function storeRow(item) {
  const left = item.left;
  const priceIcon = item.costSec ? 'gold' : 'crystal';
  return `<div class="st-row ${left ? '' : 'out'}">
    <span class="st-ic">${icon(item.icon)}</span>
    <span class="st-tx"><b>${esc(L(item.name))}</b><small>${esc(L(item.desc))}</small></span>
    <span class="st-price">${icon(priceIcon)}${fmt(item.price)}</span>
    <button class="btn btn-primary sm ${left ? '' : 'is-disabled'}" data-act="storeBuy" data-id="${item.id}" ${left ? '' : 'disabled'}>${left ? L({ ko: '구매', ja: '購入' }) : L({ ko: '상한', ja: '上限' })}</button>
    <span class="st-left">${item.used}/${item.cap}</span>
  </div>`;
}

export function storeHTML() {
  const info = ST.storeInfo();
  const gifts = info.gifts;
  return `<div class="store">
    <div class="st-note">${L({ ko: '현질 없음. 수정·골드로만 사고, 하루 상한이 있다.', ja: '課金なし。水晶・ゴールドのみ。一日上限あり。' })}
      ${gifts ? `<br><b>${L({ ko: '선물 교환권', ja: '贈り物交換券' })} ${gifts}${L({ ko: '장', ja: '枚' })}</b>` : ''}</div>
    <div class="sec-title">${esc(L({ ko: '수정 상점', ja: '水晶商店' }))}</div>
    ${info.crystal.map(storeRow).join('')}
    <div class="sec-title">${esc(L({ ko: '골드 잡화점', ja: 'ゴールド雑貨店' }))} <small>${L({ ko: '가격 = 현재 수익 × 초', ja: '価格＝現在収入×秒' })}</small></div>
    ${info.gold.map(storeRow).join('')}
    <button class="btn btn-ghost wide" data-close="sheet" style="margin-top:8px">${esc(t('common.close'))}</button>
  </div>`;
}

export function openStoreSheet() {
  openSheet(storeHTML(), 'sheet-store');
  sfx('open');
}

function shardPickerHTML(id) {
  const st = s();
  const owned = Object.keys(st.fellows || {}).map((fid) => ({ fid })).filter((x) => x.fid);
  return `<div class="store shard-pick">
    <div class="st-note">${L({ ko: '조각을 받을 동료를 고르세요. 20개를 받습니다.', ja: '欠片を受け取る仲間を選んでください。20個受け取ります。' })}</div>
    ${owned.map((x) => `<button class="sp-row" data-act="storeShards" data-id="${id}" data-target="${x.fid}">
      <span class="sp-img">${chibiImg(x.fid)}</span>
      <span class="sp-name">${esc(FELLOW_BY_ID[x.fid] ? L(FELLOW_BY_ID[x.fid].name) : x.fid)}</span>
      <span class="sp-shards">${(st.fellows[x.fid].shards || 0)}</span>
    </button>`).join('')}
    <button class="btn btn-ghost wide" data-close="sheet">${esc(t('common.close'))}</button>
  </div>`;
}

/* ---------------- 심연 (모험 탭 엔드게임 카드) ---------------- */
export function abyssCardHTML() {
  const info = AB.abyssInfo();
  if (!info.open) {
    return `<div class="dun-card locked"><div class="dun-art"><span class="dun-medal">${icon('lock')}</span></div>
      <div class="dun-body"><div class="dun-name">${esc(L({ ko: '무한 심연', ja: '無限深淵' }))}</div>
      <div class="dun-desc">${L({ ko: '대륙 8개국을 통일하면 열린다.', ja: '大陸8か国を統一すると開く。' })}</div></div></div>`;
  }
  return `<div class="dun-card abyss">
    <div class="dun-art"><span class="dun-medal">${icon('star')}</span></div>
    <div class="dun-body">
      <div class="dun-name">${esc(L({ ko: '무한 심연', ja: '無限深淵' }))} <small>${info.floor}${L({ ko: '층', ja: '階' })}</small></div>
      <div class="dun-desc">${esc(L(info.name))} · ${info.boss ? L({ ko: '보스', ja: 'ボス' }) : L({ ko: '일반', ja: '通常' })}</div>
      <div class="dun-rw">${L({ ko: '요구', ja: '要求' })} ${fmtInt(info.req)} · ${L({ ko: '내 전투력', ja: '自分の戦力' })} ${fmtInt(info.my)}</div>
      <div class="dun-foot">
        <span class="dun-left">${L({ ko: '최고', ja: '最高' })} ${info.best}${L({ ko: '층', ja: '階' })}</span>
        <button class="btn ${info.can ? 'btn-primary' : 'btn-ghost'} sm ${info.can ? '' : 'is-disabled'}" data-act="abyssGo" ${info.can ? '' : 'disabled'}>${esc(t('adv.challenge'))}</button>
      </div>
    </div>
  </div>`;
}

/* ---------------- 액션 ---------------- */
act('empireSub', (d) => {
  UIState.empireSub = d.sub;
  const box = document.getElementById('domain-body');
  if (box) box.innerHTML = empireHTML(UIState.empireSub);
});

act('policyPick', (d) => {
  const r = P.adoptPolicy(d.id);
  if (!r.ok) {
    if (r.reason === 'crest') toast(L({ ko: '교체하려면 휘장 ' + r.need + '개가 필요해요.', ja: '交換には勲章' + r.need + '個が必要です。' }), { kind: 'warn', icon: 'crown' });
    else if (r.reason === 'full') toast(L({ ko: '자리가 다 찼어요. 하나를 빼고 고르세요.', ja: '枠が一杯です。一つ外して選んでください。' }), { kind: 'warn' });
    else if (r.reason === 'locked') toast(t('toast.locked'), { kind: 'warn', icon: 'lock' });
    else toast(t('toast.locked'), { kind: 'warn' });
    sfx('error');
    return;
  }
  sfx(r.removed ? 'click' : 'level');
  saveNow();
  refreshUI();
  const box = document.getElementById('domain-body');
  if (box) box.innerHTML = empireHTML('politics');
});

act('petitionPick', (d) => {
  const r = P.resolvePetition(d.id, d.choice);
  if (!r.ok) { toast(t('toast.locked'), { kind: 'warn' }); sfx('error'); return; }
  sfx('level');
  saveNow();
  refreshUI();
  const box = document.getElementById('domain-body');
  if (box) box.innerHTML = empireHTML('politics');
});

act('routeSet', (d) => {
  const r = MK.setRoute(d.id);
  if (!r.ok) { toast(t('toast.locked'), { kind: 'warn', icon: 'lock' }); sfx('error'); return; }
  sfx('click');
  saveNow();
  refreshUI();
  const box = document.getElementById('domain-body');
  if (box) box.innerHTML = empireHTML('market');
});

act('sellGood', (d) => {
  const r = MK.sellGood(d.id);
  if (!r.ok) { toast(L({ ko: '팔 물량이 없어요.', ja: '売る分がありません。' }), { kind: 'warn' }); sfx('error'); return; }
  sfx('coin');
  toast(`${icon('gold')} +${fmt(r.gold)}`, { html: true, icon: 'gold' });
  saveNow();
  refreshUI();
  const box = document.getElementById('domain-body');
  if (box) box.innerHTML = empireHTML('market');
});

act('researchGo', (d) => {
  const r = RS.startResearch(d.id);
  if (!r.ok) {
    const msg = r.reason === 'imperial' ? L({ ko: '제국 금화가 모자라요.', ja: '帝国金貨が足りません。' })
      : r.reason === 'busy' ? L({ ko: '이미 연구 중이에요.', ja: 'すでに研究中です。' })
        : r.reason === 'prev' ? L({ ko: '앞 노드를 먼저 끝내야 해요.', ja: '前のノードを先に終える必要があります。' })
          : t('toast.locked');
    toast(msg, { kind: 'warn', icon: 'coin' });
    sfx('error');
    return;
  }
  sfx('level');
  saveNow();
  refreshUI();
  const box = document.getElementById('domain-body');
  if (box) box.innerHTML = empireHTML('research');
});

act('relicGet', () => {
  const r = RL.relicGacha();
  if (!r.ok) {
    toast(r.reason === 'mats' ? L({ ko: '유물 재료가 모자라요(5개).', ja: '遺物素材が足りません（5個）。' }) : r.reason === 'all' ? L({ ko: '모든 유물을 모았어요.', ja: '全ての遺物を集めました。' }) : t('toast.locked'), { kind: 'warn', icon: 'hammer' });
    sfx('error');
    return;
  }
  sfx('win');
  toast(`${L({ ko: '유물', ja: '遺物' })} · ${esc(L(r.relic.name))}`, { kind: 'ok', icon: 'star' });
  saveNow();
  refreshUI();
  const box = document.getElementById('domain-body');
  if (box) box.innerHTML = empireHTML('research');
});

act('relicUp', (d) => {
  const r = RL.relicUpgrade(d.id);
  if (!r.ok) {
    toast(r.reason === 'gold' ? t('toast.gold') : r.reason === 'mats' ? L({ ko: '유물 재료가 모자라요.', ja: '遺物素材が足りません。' }) : t('toast.locked'), { kind: 'warn', icon: 'hammer' });
    sfx('error');
    return;
  }
  sfx('build');
  saveNow();
  refreshUI();
  const box = document.getElementById('domain-body');
  if (box) box.innerHTML = empireHTML('research');
});

act('crownEmperor', async () => {
  const st = s();
  const ok = await confirmBox({
    title: L({ ko: '황제 즉위', ja: '皇帝即位' }),
    body: L({ ko: '휘장 15개를 써서 황제로 즉위합니다. 정치·시장·연구가 열리고, 대륙의 방식이 이 결정을 따르기 시작해요.', ja: '勲章15個を使って皇帝に即位します。政治・市場・研究が開き、大陸の在り方がこの決定に従い始めます。' }),
    ok: L({ ko: '즉위', ja: '即位' }),
    cancel: t('common.cancel'),
  });
  if (!ok) return;
  const r = A.promoteEmperor();
  if (!r.ok) {
    toast(t('toast.locked'), { kind: 'warn', icon: 'crown' });
    sfx('error');
    return;
  }
  sfx('win');
  toast(L({ ko: '황제 즉위 — 정치·시장·연구가 열렸어요', ja: '皇帝即位 — 政治・市場・研究が開きました' }), { icon: 'crown', ms: 4200 });
  saveNow();
  refreshUI();
  const box = document.getElementById('domain-body');
  if (box) box.innerHTML = empireHTML('politics');
});

act('defendRebel', () => {
  const rb = P.rebelInfo();
  if (!rb.pending) return;
  const p = rb.pending;
  startWar({
    title: L({ ko: '반란 진압', ja: '反乱鎮圧' }),
    subtitle: L({ ko: '성벽 앞에서', ja: '城壁の前で' }),
    myPower: p.def,
    enemyPower: p.power,
    win: !!p.win,
    kind: 'node',
    enemyEl: 'brave',
    onDone: () => {
      const out = P.applyRebel(s(), false);
      if (out && out.win) {
        toast(L({ ko: '반란을 진압했다 · 제국 금화 10 · 휘장 3 · 민심 +10', ja: '反乱を鎮圧した・帝国金貨10・勲章3・民心+10' }), { icon: 'shield', ms: 4200 });
        sfx('win');
      } else {
        toast(L({ ko: '성문이 열렸다 · 세금 50% × 3일', ja: '城門が開いた・税50%×3日' }), { kind: 'warn', icon: 'sword', ms: 4200 });
        sfx('error');
      }
      saveNow();
      refreshUI();
      const box = document.getElementById('domain-body');
      if (box) box.innerHTML = empireHTML('politics');
    },
  });
});

act('storeOpen', () => openStoreSheet());

act('storeBuy', (d) => {
  if (d.id === 'shards20') {
    openSheet(shardPickerHTML('shards20'), 'sheet-store');
    sfx('open');
    return;
  }
  const r = ST.buyStore(d.id);
  if (!r.ok) {
    const msg = r.reason === 'limit' ? L({ ko: '오늘 상한을 다 채웠어요.', ja: '今日の上限に達しました。' })
      : r.reason === 'gold' ? t('toast.gold')
        : r.reason === 'crystal' ? t('toast.crystal')
          : r.reason === 'target' ? L({ ko: '동료를 골라 주세요.', ja: '仲間を選んでください。' })
            : t('toast.locked');
    toast(msg, { kind: 'warn' });
    sfx('error');
    return;
  }
  sfx('coin');
  const got = (r.got || []).map((g) => `${g.t} +${g.n}`).join(' · ');
  toast(`${L({ ko: '구매 완료', ja: '購入完了' })}${got ? ' · ' + got : ''}`, { icon: 'gift' });
  saveNow();
  refreshUI();
  openStoreSheet();
});

act('storeShards', (d) => {
  const r = ST.buyStore(d.id, d.target);
  if (!r.ok) { toast(t('toast.locked'), { kind: 'warn' }); sfx('error'); return; }
  sfx('win');
  toast(`${L({ ko: '조각 +20', ja: '欠片+20' })}`, { icon: 'star' });
  saveNow();
  refreshUI();
  closeSheet();
});

act('abyssGo', () => {
  const r = AB.abyssAttempt();
  if (!r.ok) {
    if (r.reason === 'power') toast(L({ ko: '전투력이 모자라요.', ja: '戦力が足りません。' }), { kind: 'warn', icon: 'power' });
    else toast(t('toast.locked'), { kind: 'warn' });
    sfx('error');
    return;
  }
  sfx('win');
  toast(`${L({ ko: '심연', ja: '深淵' })} ${r.floor}${L({ ko: '층', ja: '階' })} · ${icon('gold')}+${fmt(r.gold)}`, { html: true, icon: 'star' });
  saveNow();
  refreshUI();
});
