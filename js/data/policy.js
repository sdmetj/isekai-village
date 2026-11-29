// 황제 정치 (V4 Phase 4D) — 칙령 7종 · 민심 · 상소
// 칙령은 전부 +와 −를 함께 가진다. 7개 중 3개를 고르는 조합이 매주 바뀌는 메타.
// 이 파일은 상수와 순수 집계만 둔다(상태를 바꾸지 않는다) — core/politics.js가 액션을 맡는다.

export const SENTIMENT = { MIN: 0, MAX: 100, START: 60, LOW: 40, CRIT: 20, HIGH: 80 };

export const POLICY_SLOTS_BASE = 2;
export const POLICY_SLOTS_MAX = 3;      // 연구 `내정 2`로 한 칸
export const POLICY_SWAP_CREST = 20;    // 하루 1회 무료, 이후 20 휘장

/* 효과 키
   income   골드 수익 %      army  병력 %
   research 연구 속도 %      market 상단 이익 %
   sentiment 민심 /일        rebel 반란 방어 %
   siege    공성 피해 %      prod  전 생산 % (수익·특산품)
   foodUse  식량 소비 %                                      */
export const POLICIES = [
  {
    id: 'tax', icon: 'gold',
    name: { ko: '세수 확대', ja: '税収拡大' },
    eff: { income: 0.25, sentiment: -6, market: -0.10 },
    up: { ko: '골드 수익 +25%', ja: 'ゴールド収入+25%' },
    down: { ko: '민심 -6/일 · 상단 이익 -10%', ja: '民心-6/日・隊商利益-10%' },
    desc: { ko: '세를 올리면 금고는 두꺼워지고, 골목의 말소리는 낮아진다.', ja: '税を上げれば金庫は厚くなり、路地の声は小さくなる。' },
  },
  {
    id: 'levy', icon: 'soldier',
    name: { ko: '징병령', ja: '徴兵令' },
    eff: { army: 0.20, foodUse: 0.15, sentiment: -5 },
    up: { ko: '병력 +20%', ja: '兵力+20%' },
    down: { ko: '식량 소비 +15% · 민심 -5/일', ja: '食料消費+15%・民心-5/日' },
    desc: { ko: '마을마다 한 명씩. 창은 늘지만 밭을 갈 손이 줄어든다.', ja: '村ごとに一人ずつ。槍は増えるが畑を耕す手が減る。' },
  },
  {
    id: 'school', icon: 'book',
    name: { ko: '학술 장려', ja: '学術奨励' },
    eff: { research: 0.30, income: -0.10 },
    up: { ko: '연구 속도 +30%', ja: '研究速度+30%' },
    down: { ko: '세수 -10%', ja: '税収-10%' },
    desc: { ko: '서고에 등불을 남겨 두면, 그 빛이 몇 해 뒤에 성벽이 된다.', ja: '書庫に灯りを残せば、その光は幾年か後に城壁になる。' },
  },
  {
    id: 'charter', icon: 'flag',
    name: { ko: '상단 특허', ja: '隊商特許' },
    eff: { market: 0.20, sentiment: -3 },
    up: { ko: '상단 이익 +20%', ja: '隊商利益+20%' },
    down: { ko: '민심 -3/일', ja: '民心-3/日' },
    desc: { ko: '길을 연 자에게 길의 몫을 준다. 대상단이 먼저 움직인다.', ja: '道を開いた者に道の分を与える。隊商が先に動く。' },
  },
  {
    id: 'relief', icon: 'heart',
    name: { ko: '감세', ja: '減税' },
    eff: { sentiment: 8, income: -0.20 },
    up: { ko: '민심 +8/일', ja: '民心+8/日' },
    down: { ko: '골드 수익 -20%', ja: 'ゴールド収入-20%' },
    desc: { ko: '한 해를 봐주면 다음 해에 스스로 걷는다. 대신 이번 겨울은 춥다.', ja: '一年を見逃せば次の年に自ら納める。代わりに今年の冬は寒い。' },
  },
  {
    id: 'wall', icon: 'shield',
    name: { ko: '성벽 보수', ja: '城壁補修' },
    eff: { rebel: 0.30, siege: 0.15, income: -0.15 },
    up: { ko: '반란 방어 +30% · 공성 피해 -15%', ja: '反乱防御+30%・攻城被害-15%' },
    down: { ko: '골드 수익 -15%', ja: 'ゴールド収入-15%' },
    desc: { ko: '돌을 다시 쌓는 동안 광장은 조용하다. 조용한 게 다행이다.', ja: '石を積み直す間、広場は静かだ。静かなのは幸いだ。' },
  },
  {
    id: 'free_city', icon: 'globe',
    name: { ko: '자유 도시', ja: '自由都市' },
    eff: { prod: 0.10, sentiment: 3, army: -0.10 },
    up: { ko: '전 생산 +10% · 민심 +3/일', ja: '全生産+10%・民心+3/日' },
    down: { ko: '병력 -10%', ja: '兵力-10%' },
    desc: { ko: '성문을 활짝 열면 장사가 들어오고, 창은 시장바닥에 세워진다.', ja: '城門を開け放てば商いが入り、槍は市場に立て置かれる。' },
  },
];

export const POLICY_BY_ID = Object.fromEntries(POLICIES.map((p) => [p.id, p]));

/** 채택된 칙령의 효과 합계 (mods 리듀서가 읽는다) */
export function policyAgg(state) {
  const v = (state && state.v4) || {};
  const slots = (v.policy && Array.isArray(v.policy.slots)) ? v.policy.slots : [];
  const out = {
    income: 0, army: 0, research: 0, market: 0, sentiment: 0,
    rebel: 0, siege: 0, prod: 0, foodUse: 0, ids: [],
  };
  for (const id of slots) {
    const p = POLICY_BY_ID[id];
    if (!p) continue;
    out.ids.push(id);
    for (const k of Object.keys(p.eff)) out[k] = (out[k] || 0) + p.eff[k];
  }
  // 상소로 얻은 영구 보너스(시장·병력)도 같은 리듀서에 합산한다
  const bonus = (v.policy && v.policy.bonus) || {};
  if (bonus.market) out.market += bonus.market;
  if (bonus.army) out.army += bonus.army;
  return out;
}

/** 민심 배율 — 40 미만 수익 -10%, 20 미만 -20%, 80 초과 세금 +5% */
export function sentimentMods(sentiment) {
  const v = Math.max(SENTIMENT.MIN, Math.min(SENTIMENT.MAX, Number(sentiment) || 0));
  if (v < SENTIMENT.CRIT) return { income: -0.20, level: 'crit' };
  if (v < SENTIMENT.LOW) return { income: -0.10, level: 'low' };
  if (v > SENTIMENT.HIGH) return { income: 0.05, level: 'high' };
  return { income: 0, level: 'ok' };
}

/* ---------------- 상소 ---------------- */
// 하루 1~3건. 선택지마다 −가 붙는다(공짜 결정은 없다).
export const PETITIONS = [
  {
    id: 'granary', icon: 'gold',
    title: { ko: '곡창을 열어 달라는 청', ja: '穀倉を開けてほしいという請願' },
    body: { ko: '흉작이 든 마을에서 사람들이 몰려왔다. 곡창의 자물쇠를 열면 이번 달 세금은 줄어든다.', ja: '凶作の村から人が押し寄せた。穀倉の錠を開けば今月の税は減る。' },
    choices: [
      { id: 'open', label: { ko: '곡창을 열어라', ja: '穀倉を開けろ' }, eff: { sentiment: 6, gold: -1.0 }, note: { ko: '민심 +6 · 골드 수익×600초 지출', ja: '民心+6・ゴールド収入×600秒支出' } },
      { id: 'half', label: { ko: '절반만 나눠 줘라', ja: '半分だけ分け与えろ' }, eff: { sentiment: 3, gold: -0.5 }, note: { ko: '민심 +3 · 골드 수익×300초 지출', ja: '民心+3・ゴールド収入×300秒支出' } },
      { id: 'shut', label: { ko: '닫아 두어라', ja: '閉じたままにせよ' }, eff: { sentiment: -5, crest: 1 }, note: { ko: '민심 -5 · 휘장 +1', ja: '民心-5・勲章+1' } },
    ],
  },
  {
    id: 'bridge', icon: 'hammer',
    title: { ko: '다리를 놓자는 청', ja: '橋を架けたいという請願' },
    body: { ko: '강 건너 장이 선다. 다리를 놓으면 상단이 돌아오지만, 지금 금고를 크게 쓴다.', ja: '川の向こうに市が立つ。橋を架ければ隊商が戻るが、今の金庫を大きく使う。' },
    choices: [
      { id: 'build', label: { ko: '놓아라', ja: '架けろ' }, eff: { gold: -2.0, market: 0.05 }, note: { ko: '골드 수익×1200초 지출 · 상단 이익 +5%(영구)', ja: 'ゴールド収入×1200秒支出・隊商利益+5%(永続)' } },
      { id: 'later', label: { ko: '다음 해로 미뤄라', ja: '来年に回せ' }, eff: { sentiment: -2 }, note: { ko: '민심 -2', ja: '民心-2' } },
    ],
  },
  {
    id: 'temple', icon: 'star',
    title: { ko: '예배당을 세우자는 청', ja: '礼拝堂を建てたいという請願' },
    body: { ko: '마을 사람들이 기도할 자리를 원한다. 돌을 대면 마음이 모이고, 금고는 가벼워진다.', ja: '村人が祈る場所を望んでいる。石を出せば心が集まり、金庫は軽くなる。' },
    choices: [
      { id: 'fund', label: { ko: '돌을 대라', ja: '石を出せ' }, eff: { gold: -1.5, sentiment: 8 }, note: { ko: '골드 수익×900초 지출 · 민심 +8', ja: 'ゴールド収入×900秒支出・民心+8' } },
      { id: 'refuse', label: { ko: '지금은 안 된다', ja: '今は無理だ' }, eff: { sentiment: -4, crystal: 60 }, note: { ko: '민심 -4 · 수정 +60', ja: '民心-4・水晶+60' } },
    ],
  },
  {
    id: 'mercs', icon: 'sword',
    title: { ko: '용병을 고용하자는 청', ja: '傭兵を雇いたいという請願' },
    body: { ko: '국경의 용병단이 값을 부른다. 창을 빌리면 병력은 늘고, 마을의 젊은이는 줄어든다.', ja: '国境の傭兵団が値をつけた。槍を借りれば兵力は増え、村の若者は減る。' },
    choices: [
      { id: 'hire', label: { ko: '고용하라', ja: '雇え' }, eff: { gold: -1.2, soldiers: 30, sentiment: -3 }, note: { ko: '골드 수익×720초 지출 · 병사 +30 · 민심 -3', ja: 'ゴールド収入×720秒支出・兵士+30・民心-3' } },
      { id: 'no', label: { ko: '거절하라', ja: '断れ' }, eff: { sentiment: 2, army: 0 }, note: { ko: '민심 +2', ja: '民心+2' } },
    ],
  },
  {
    id: 'tax_farmers', icon: 'scroll',
    title: { ko: '농민의 세금 탄원', ja: '農民の減税嘆願' },
    body: { ko: '올해 비가 적었다. 세금을 깎아 주면 내년의 밭이 남는다.', ja: '今年は雨が少なかった。税を減らせば来年の畑が残る。' },
    choices: [
      { id: 'cut', label: { ko: '3할을 깎아라', ja: '三割を減らせ' }, eff: { sentiment: 5, gold: -0.8 }, note: { ko: '민심 +5 · 골드 수익×480초 지출', ja: '民心+5・ゴールド収入×480秒支出' } },
      { id: 'full', label: { ko: '정해진 대로 걷어라', ja: '決められた通りに徴収せよ' }, eff: { sentiment: -6, gold: 1.2 }, note: { ko: '민심 -6 · 골드 수익×720초 수입', ja: '民心-6・ゴールド収入×720秒収入' } },
    ],
  },
  {
    id: 'guild', icon: 'users',
    title: { ko: '길드의 청', ja: 'ギルドの請願' },
    body: { ko: '모험가 길드가 새 의뢰판을 세우겠다고 한다. 자리를 내주면 수수료가 들어온다.', ja: '冒険者ギルドが新しい依頼板を立てるという。場所を貸せば手数料が入る。' },
    choices: [
      { id: 'allow', label: { ko: '허락하라', ja: '許せ' }, eff: { gold: 0.9, imperial: 1, sentiment: -2 }, note: { ko: '골드 수익×540초 수입 · 제국 금화 +1 · 민심 -2', ja: 'ゴールド収入×540秒収入・帝国金貨+1・民心-2' } },
      { id: 'deny', label: { ko: '거절하라', ja: '断れ' }, eff: { sentiment: 2, gold: -0.3 }, note: { ko: '민심 +2 · 골드 수익×180초 지출', ja: '民心+2・ゴールド収入×180秒支出' } },
    ],
  },
  {
    id: 'refugee', icon: 'home',
    title: { ko: '난민을 받자는 청', ja: '難民を受け入れたいという請願' },
    body: { ko: '이웃 나라에서 사람들이 넘어왔다. 받아들이면 일손이 늘고, 성벽 안의 입이 늘어난다.', ja: '隣国から人が越えてきた。受け入れれば人手は増え、城壁の中の口が増える。' },
    choices: [
      { id: 'accept', label: { ko: '받아들여라', ja: '受け入れよ' }, eff: { sentiment: 4, gold: -1.0, staff: 1 }, note: { ko: '민심 +4 · 골드 수익×600초 지출 · 일꾼 +1', ja: '民心+4・ゴールド収入×600秒支出・職人+1' } },
      { id: 'block', label: { ko: '성문을 닫아라', ja: '城門を閉じよ' }, eff: { sentiment: -3, gold: 0.4 }, note: { ko: '민심 -3 · 골드 수익×240초 수입', ja: '民心-3・ゴールド収入×240秒収入' } },
    ],
  },
  {
    id: 'festival', icon: 'sparkle',
    title: { ko: '축제를 열자는 청', ja: '祭りを開きたいという請願' },
    body: { ko: '수확이 끝났다. 하루를 내주면 마을이 다시 웃는다. 값은 금고가 낸다.', ja: '収穫が終わった。一日をくれば村がまた笑う。代価は金庫が払う。' },
    choices: [
      { id: 'hold', label: { ko: '열어라', ja: '開け' }, eff: { gold: -1.2, sentiment: 9, crystal: 40 }, note: { ko: '골드 수익×720초 지출 · 민심 +9 · 수정 +40', ja: 'ゴールド収入×720秒支出・民心+9・水晶+40' } },
      { id: 'skip', label: { ko: '올해는 넘겨라', ja: '今年は見送れ' }, eff: { sentiment: -2, imperial: 1 }, note: { ko: '민심 -2 · 제국 금화 +1', ja: '民心-2・帝国金貨+1' } },
    ],
  },
];

export const PETITION_BY_ID = Object.fromEntries(PETITIONS.map((p) => [p.id, p]));

/** 하루 상소 수 — 1~3건. 날짜 문자열로 결정론적으로 고른다(새로고침으로 바뀌지 않는다) */
export function petitionsForDay(day) {
  let h = 2166136261;
  for (let i = 0; i < day.length; i++) { h ^= day.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  const count = 1 + (h % 3);
  const picked = [];
  let n = h;
  while (picked.length < count) {
    n = (Math.imul(n, 1103515245) + 12345) >>> 0;
    const p = PETITIONS[n % PETITIONS.length];
    if (picked.indexOf(p.id) < 0) picked.push(p.id);
  }
  return picked;
}
