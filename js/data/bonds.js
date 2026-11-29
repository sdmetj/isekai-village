// 인연 — 동료 두 사람이 한 쌍(§5.8-3). 두 사람이 함께 자라야 각인된다.
// 각인 단계: 둘 다 Lv20(1) · Lv35(2) · Lv50(3). 1단계부터 계정 전체 효과가 붙고,
// 2·3단계는 두 사람 조각·증표를 한 번씩 준다(한 명만 키우면 발동하지 않는다).
export const BOND_LEVELS = [20, 35, 50];
export const BOND_INCOME = 0.002;   // 각인 1쌍당 수익 +0.2%
export const BOND_POWER = 0.003;    // 각인 1쌍당 전투 +0.3%
export const BOND_REWARD = {
  2: { shards: 20 },                // 두 사람 각각 조각 20
  3: { token: 2, crystal: 60 },
};

/** 쌍별 한 줄 — 두 사람이 어떻게 이어져 있는지 */
export const BONDS = [
  { id: 'b01', a: 'ria', b: 'n31', line: { ko: '여관 문을 여는 사람과 값을 매기는 사람.', ja: '宿の扉を開く人と、値をつける人。' } },
  { id: 'b02', a: 'tomi', b: 'n36', line: { ko: '쇠를 두드리는 손과 그 손을 감싸는 손.', ja: '鉄を打つ手と、その手を包む手。' } },
  { id: 'b03', a: 'sera', b: 'n23', line: { ko: '약이 되는 풀과 사람을 해치는 풀.', ja: '薬になる草と、人を害する草。' } },
  { id: 'b04', a: 'doti', b: 'n15', line: { ko: '서류를 쌓는 사람과 북을 치는 사람.', ja: '書類を積む人と、太鼓を叩く人。' } },
  { id: 'b05', a: 'mio', b: 'n33', line: { ko: '탕의 온도를 아는 두 사람.', ja: '湯の温度を知る二人。' } },
  { id: 'b06', a: 'kaya', b: 'n13', line: { ko: '검을 내려놓은 기사와 이제 막 이긴 챔피언.', ja: '剣を置いた騎士と、勝ちはじめた王者。' } },
  { id: 'b07', a: 'luna', b: 'n38', line: { ko: '마법진을 파는 사람과 약을 맞추는 사람.', ja: '魔法陣を売る人と、薬を調える人。' } },
  { id: 'b08', a: 'bell', b: 'n16', line: { ko: '밤에 반죽하는 사람과 새벽에 굽는 사람.', ja: '夜に生地を練る人と、夜明けに焼く人。' } },
  { id: 'b09', a: 'greta', b: 'n28', line: { ko: '실과 흙. 손으로 만드는 두 사람.', ja: '糸と土。手で作る二人。' } },
  { id: 'b10', a: 'arin', b: 'n20', line: { ko: '춤추는 발과 저글링하는 손.', ja: '踊る足と、曲芸する手。' } },
  { id: 'b11', a: 'noa', b: 'n26', line: { ko: '한 방울로 약이 되는 것과 마법이 되는 것.', ja: '一滴で薬になるものと、魔法になるもの。' } },
  { id: 'b12', a: 'seraphine', b: 'n10', line: { ko: '별을 읽는 사람과 룬을 지우는 사람.', ja: '星を読む人と、ルーンを消す人。' } },
  { id: 'b13', a: 'rowen', b: 'n12', line: { ko: '전설과 견습. 같은 화로 앞의 두 사람.', ja: '伝説と見習い。同じ炉の前の二人。' } },
  { id: 'b14', a: 'iseul', b: 'n29', line: { ko: '정령의 물과 온천의 증기.', ja: '精霊の水と、温泉の湯気。' } },
  { id: 'b15', a: 'adel', b: 'n37', line: { ko: '손님을 맞는 이와 손님 밥을 짓는 이.', ja: '客を迎える者と、客の飯を炊く者。' } },
  { id: 'b16', a: 'yena', b: 'n25', line: { ko: '빠른 발과 버티는 벽.', ja: '速い足と、耐える壁。' } },
  { id: 'b17', a: 'solsol', b: 'n11', line: { ko: '과자를 굽는 견습과 사탕을 졸이는 장인.', ja: '菓子を焼く見習いと、飴を煮る職人。' } },
  { id: 'b18', a: 'hina', b: 'n32', line: { ko: '씻는 법과 가는 길을 아는 두 사람.', ja: '洗い方と行き道を知る二人。' } },
  { id: 'b19', a: 'moka', b: 'n27', line: { ko: '양의 우유와 과실의 단맛.', ja: '羊の乳と、果実の甘さ。' } },
  { id: 'b20', a: 'ruta', b: 'n18', line: { ko: '폐허의 톱니를 함께 꺼낸 두 사람.', ja: '廃墟の歯車を一緒に取り出した二人。' } },
  { id: 'b21', a: 'eunha', b: 'n22', line: { ko: '밤에 쏘는 활과 앞에서 여는 길.', ja: '夜に放つ弓と、前で開く道。' } },
  { id: 'b22', a: 'chloe', b: 'n08', line: { ko: '상점 두 곳에서 손님을 맞는 두 사람.', ja: '二つの店で客を迎える二人。' } },
  { id: 'b23', a: 'yuri', b: 'n40', line: { ko: '진열장의 유리와 그 안에 놓인 빵.', ja: '陳列棚のガラスと、そこに並ぶパン。' } },
  { id: 'b24', a: 'nadia', b: 'n19', line: { ko: '장부와 계약서. 숫자를 믿는 두 사람.', ja: '帳簿と契約書。数字を信じる二人。' } },
  { id: 'b25', a: 'sela', b: 'n17', line: { ko: '순찰의 길과 성문의 자리.', ja: '巡回の道と、城門の持ち場。' } },
  { id: 'b26', a: 'rosetta', b: 'n14', line: { ko: '성기사의 갑옷을 고치는 손.', ja: '聖騎士の鎧を直す手。' } },
  { id: 'b27', a: 'aria', b: 'n04', line: { ko: '궁정의 노래와 탕의 선율.', ja: '宮廷の歌と、湯の旋律。' } },
  { id: 'b28', a: 'lize', b: 'n06', line: { ko: '마탑의 두 연구자.', ja: '魔塔の二人の研究者。' } },
  { id: 'b29', a: 'kanna', b: 'n07', line: { ko: '검을 세우는 방식이 다른 두 사람.', ja: '剣の立て方が違う二人。' } },
  { id: 'b30', a: 'astrea', b: 'n24', line: { ko: '성녀의 기도와 치유의 실.', ja: '聖女の祈りと、癒しの糸。' } },
  { id: 'b31', a: 'n01', b: 'n34', line: { ko: '톱니와 불꽃. 둘 다 멈추면 안 되는 것.', ja: '歯車と炎。どちらも止めてはいけないもの。' } },
  { id: 'b32', a: 'n02', b: 'n21', line: { ko: '문을 지키는 이와 부엌을 지키는 이.', ja: '門を守る者と、台所を守る者。' } },
  { id: 'b33', a: 'n03', b: 'n35', line: { ko: '밤에 이야기하는 이와 밤을 밝히는 이.', ja: '夜に語る者と、夜を照らす者。' } },
  { id: 'b34', a: 'n05', b: 'n30', line: { ko: '물길을 닦는 이와 물의 온도를 맞추는 이.', ja: '水路を掃除する者と、湯加減を合わせる者。' } },
  { id: 'b35', a: 'n09', b: 'n39', line: { ko: '값을 아는 두 사람.', ja: '値が分かる二人。' } },
];

export const BOND_BY_ID = Object.fromEntries(BONDS.map((b) => [b.id, b]));
/** 동료 id → 그 사람이 속한 인연(전원 정확히 1쌍) */
export const BOND_OF = Object.fromEntries(BONDS.flatMap((b) => [[b.a, b.id], [b.b, b.id]]));

/** 두 사람 중 낮은 레벨이 어느 단계까지 닿았는가 (0~3). 한 명이라도 없으면 0 */
export function bondStage(state, bond) {
  const fa = state.fellows[bond.a];
  const fb = state.fellows[bond.b];
  if (!fa || !fb) return 0;
  const lv = Math.min(fa.lv || 1, fb.lv || 1);
  return BOND_LEVELS.filter((t) => lv >= t).length;
}

/** 지금 각인된(1단계 이상) 쌍의 수 */
export function bondCount(state) {
  let n = 0;
  for (const b of BONDS) if (bondStage(state, b) >= 1) n += 1;
  return n;
}
