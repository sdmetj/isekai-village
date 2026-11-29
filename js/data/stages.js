// 모험 — 4챕터 40스테이지 (보스 8) + 챕터·계급 스토리
// 요구 전투력 = round(280 * 1.13^(n-1))

export const CHAPTERS = [
  { n: 1, start: 1,  end: 10, name: { ko: '여명의 초원', ja: '黎明の草原' },
    theme: { ko: '초원', ja: '草原' }, sky: ['#DCEEF7', '#CBE7DF'] },
  { n: 2, start: 11, end: 20, name: { ko: '잿빛 협곡', ja: '灰の峡谷' },
    theme: { ko: '협곡', ja: '峡谷' }, sky: ['#F2E8DA', '#E8D8C2'] },
  { n: 3, start: 21, end: 30, name: { ko: '별빛 폐허', ja: '星明かりの廃墟' },
    theme: { ko: '폐허', ja: '廃墟' }, sky: ['#E4E0F6', '#D6D0F0'] },
  { n: 4, start: 31, end: 40, name: { ko: '국경의 서리', ja: '国境の霜' },
    theme: { ko: '설원', ja: '雪原' }, sky: ['#DFECF8', '#CFE2F2'] },
];

const STAGE_NAMES = {
  1: [
    { ko: '초원 입구', ja: '草原の入口' },
    { ko: '이끼 낀 길', ja: '苔むした道' },
    { ko: '슬라임 언덕', ja: 'スライムの丘' },
    { ko: '버려진 밀밭', ja: '捨てられた麦畑' },
    { ko: '왕좌가 된 그루터기', ja: '王座になった切り株' },
    { ko: '오래된 나무다리', ja: '古い木の橋' },
    { ko: '늑대 울음숲', ja: '狼吠えの森' },
    { ko: '안개 낀 목장', ja: '霧の牧場' },
    { ko: '초원의 끝자락', ja: '草原の果て' },
    { ko: '늑대왕의 둥지', ja: '狼王の巣' },
  ],
  2: [
    { ko: '협곡 어귀', ja: '峡谷の入口' },
    { ko: '부서진 수레길', ja: '壊れた荷車道' },
    { ko: '고블린 야영지', ja: 'ゴブリンの野営地' },
    { ko: '잿빛 바위굴', ja: '灰色の岩窟' },
    { ko: '대장의 천막', ja: '隊長の天幕' },
    { ko: '거미줄 숲', ja: '蜘蛛の巣の森' },
    { ko: '메마른 우물', ja: '涸れた井戸' },
    { ko: '바위 거인의 발자국', ja: '岩の巨人の足跡' },
    { ko: '협곡의 심장', ja: '峡谷の心臓' },
    { ko: '거미 여왕의 둥지', ja: '蜘蛛女王の巣' },
  ],
  3: [
    { ko: '폐허의 입구', ja: '廃墟の入口' },
    { ko: '무너진 성벽', ja: '崩れた城壁' },
    { ko: '별을 새긴 광장', ja: '星を刻んだ広場' },
    { ko: '잊힌 성당', ja: '忘れられた聖堂' },
    { ko: '해골 기사의 회랑', ja: '骸骨騎士の回廊' },
    { ko: '지하 수로', ja: '地下水路' },
    { ko: '마법진의 방', ja: '魔法陣の間' },
    { ko: '임프의 장난터', ja: 'インプの遊び場' },
    { ko: '달빛 아래 탑', ja: '月下の塔' },
    { ko: '임프 군주의 옥좌', ja: 'インプ君主の玉座' },
  ],
  4: [
    { ko: '서리 내린 관문', ja: '霜の関門' },
    { ko: '얼어붙은 호수', ja: '凍った湖' },
    { ko: '눈보라 길', ja: '吹雪の道' },
    { ko: '옛 봉화대', ja: '古い烽火台' },
    { ko: '고대 골렘의 광장', ja: '古代ゴーレムの広場' },
    { ko: '얼음 감옥', ja: '氷の牢獄' },
    { ko: '북풍의 계곡', ja: '北風の谷' },
    { ko: '하늘을 가린 봉우리', ja: '空を塞ぐ峰' },
    { ko: '마지막 봉화', ja: '最後の烽火' },
    { ko: '서리 용의 둥지', ja: '霜竜の巣' },
  ],
};

const BOSS_NAMES = {
  5: { ko: '슬라임 대왕', ja: 'スライム大王' },
  10: { ko: '늪지 늑대왕', ja: '沼地の狼王' },
  15: { ko: '고블린 대장', ja: 'ゴブリン隊長' },
  20: { ko: '거미 여왕', ja: '蜘蛛女王' },
  25: { ko: '해골 기사', ja: '骸骨騎士' },
  30: { ko: '임프 군주', ja: 'インプ君主' },
  35: { ko: '고대 골렘', ja: '古代ゴーレム' },
  40: { ko: '서리 용', ja: '霜竜' },
};

const CHAPTER_MOBS = {
  1: ['slime', 'mushroom', 'wolf'],
  2: ['goblin', 'bat', 'spider'],
  3: ['skeleton', 'imp', 'ghost'],
  4: ['golem', 'wisp', 'wraith'],
};

export const MOB_NAMES = {
  slime: { ko: '슬라임', ja: 'スライム' },
  mushroom: { ko: '버섯몹', ja: 'キノコ' },
  wolf: { ko: '들늑대', ja: '野狼' },
  goblin: { ko: '고블린', ja: 'ゴブリン' },
  bat: { ko: '동굴박쥐', ja: '洞窟蝙蝠' },
  spider: { ko: '거미', ja: '蜘蛛' },
  skeleton: { ko: '해골병', ja: '骸骨兵' },
  imp: { ko: '임프', ja: 'インプ' },
  ghost: { ko: '유령', ja: '幽霊' },
  golem: { ko: '돌골렘', ja: '石ゴーレム' },
  wisp: { ko: '도깨비불', ja: '鬼火' },
  wraith: { ko: '망령', ja: '亡霊' },
  dragon: { ko: '서리 용', ja: '霜竜' },
};

const BOSS_SPRITE = {
  5: 'slime', 10: 'wolf', 15: 'goblin', 20: 'spider',
  25: 'skeleton', 30: 'imp', 35: 'golem', 40: 'dragon',
};

// 첫 클리어 보상 (시설·동료·증표 오버라이드)
const REWARD_OVERRIDE = {
  4:  { fellow: 'doti' },
  10: { fellow: 'mio', token: 1 },
  12: { fellow: 'kaya' },
  16: { fellow: 'luna', token: 1 },
  20: { fellow: 'bell' },
  22: { fellow: 'greta', token: 1 },
  25: { fellow: 'arin' },
  26: { fellow: 'noa', token: 1 },
  30: { fellow: 'seraphine' },
  34: { fellow: 'rowen', token: 1 },
  36: { fellow: 'iseul' },
  40: { fellow: 'adel', token: 2, ending: true },
};

export const REQ_BASE = 280;
export const REQ_GROWTH = 1.13;

export function reqPower(n) {
  return Math.round(REQ_BASE * Math.pow(REQ_GROWTH, n - 1));
}

function buildStages() {
  const list = [];
  for (const ch of CHAPTERS) {
    for (let i = 0; i < 10; i++) {
      const n = ch.start + i;
      const boss = (i === 4 || i === 9);
      const req = reqPower(n);
      const gold = Math.round(req * 3.2);
      const ov = REWARD_OVERRIDE[n] || {};
      const mobs = CHAPTER_MOBS[ch.n];
      list.push({
        n,
        ch: ch.n,
        idx: i + 1,
        key: `${ch.n}-${i + 1}`,
        name: STAGE_NAMES[ch.n][i],
        boss,
        bossName: boss ? BOSS_NAMES[n] : null,
        req,
        monsters: boss
          ? [BOSS_SPRITE[n], mobs[(i + 1) % 3], mobs[(i + 2) % 3]]
          : [mobs[i % 3], mobs[(i + 1) % 3], mobs[(i + 2) % 3]],
        mainSprite: boss ? BOSS_SPRITE[n] : mobs[i % 3],
        reward: {
          gold,
          crystal: 10,
          ticket: boss ? 3 : 2,
          token: ov.token || 0,
          fellow: ov.fellow || null,
          soldiers: boss ? 5 : 0,
          ending: !!ov.ending,
        },
        replayGold: Math.round(gold * 0.12),
      });
    }
  }
  return list;
}

export const STAGES = buildStages();
export const STAGE_BY_N = Object.fromEntries(STAGES.map((s) => [s.n, s]));

export function chapterOf(n) {
  return Math.min(4, Math.floor((n - 1) / 10) + 1);
}

// 스토리 — 조건을 채우면 한 번씩 열린다
export const SCENES = [
  {
    id: 'intro', kind: 'start',
    title: { ko: '불 하나로 시작하는 영지', ja: '灯ひとつから始まる領地' },
    body: {
      ko: '국경 끝, 이름도 없는 땅에 도착했습니다.\n여관 하나, 문을 두드린 세 사람, 그리고 아직 아무것도 없는 빈터.\n오늘부터 이 땅의 영주는 {lord}입니다. 영지의 이름은 {territory}.',
      ja: '国境の果て、名もない土地に着きました。\n宿がひとつ、扉を叩いた三人、そしてまだ何もない空き地。\n今日からこの土地の領主は{lord}です。領地の名は{territory}。',
    },
  },
  {
    id: 'ch2', kind: 'stage', at: 10,
    title: { ko: '잿빛 너머의 손님', ja: '灰の向こうの客' },
    body: {
      ko: '협곡을 넘어온 상인들이 말합니다.\n국경에서 불이 켜져 있는 집은 여기 하나뿐이라고.\n손님이 늘면, 손님이 아닌 것도 따라옵니다.',
      ja: '峡谷を越えてきた商人たちが言います。\n国境で灯りがついている家はここだけだと。\n客が増えれば、客でないものもついてきます。',
    },
  },
  {
    id: 'ch3', kind: 'stage', at: 20,
    title: { ko: '폐허에서 온 편지', ja: '廃墟からの手紙' },
    body: {
      ko: '별을 새긴 광장 아래에서 오래된 편지가 나왔습니다.\n받는 이는 「이 땅의 주인」. 보낸 이는 비어 있습니다.\n{territory}는 이제 지도에 이름을 올렸습니다.',
      ja: '星を刻んだ広場の下から古い手紙が出てきました。\n宛名は「この地の主」。差出人は空欄です。\n{territory}はもう地図に名を載せました。',
    },
  },
  {
    id: 'ch4', kind: 'stage', at: 30,
    title: { ko: '국경의 서리', ja: '国境の霜' },
    body: {
      ko: '겨울이 국경을 넘어옵니다.\n봉화대가 하나둘 켜지고, 사람들이 {lord}의 이름을 부릅니다.\n이번 겨울은 혼자 넘기지 않아도 됩니다.',
      ja: '冬が国境を越えてきます。\n烽火台がひとつ、またひとつと灯り、人々が{lord}の名を呼びます。\nこの冬はひとりで越えなくてもいい。',
    },
  },
  {
    id: 'ending', kind: 'stage', at: 40,
    title: { ko: '이름이 생긴 땅', ja: '名前がついた土地' },
    body: {
      ko: '서리 용의 둥지가 조용해진 아침, 영지는 처음으로 이름을 얻습니다.\n여관의 불은 여전히 켜져 있습니다.\n돌아올 자리가 있으니까요.',
      ja: '霜竜の巣が静かになった朝、領地は初めて名前を得ます。\n宿の灯りは今もともっています。\n帰る場所があるからです。',
    },
  },
  {
    id: 'wall', kind: 'flag',
    title: { ko: '성벽이 닫히다', ja: '城壁が閉じる' },
    body: {
      ko: '흙길 양옆으로 돌이 올라가고, 마지막에 성문이 내려앉습니다.\n바깥에서 온 상인이 말합니다. 이제 마을이 아니라 성이라고.\n{lord}의 호칭이 하나 올라갑니다.',
      ja: '土の道の両側に石が積まれ、最後に城門が下りました。\n外から来た商人が言います。もう村ではなく城だと。\n{lord}の呼び名がひとつ上がります。',
    },
  },
  {
    id: 'castle', kind: 'flag',
    title: { ko: '성주가 되다', ja: '城主になる' },
    body: {
      ko: '성벽 안쪽에 첨탑이 올라갑니다. 마을 사람들이 광장에 모여 올려다봅니다.\n오늘부터 이 성의 주인은 {lord}입니다.\n기사단과 학교와 병영이 성 안에서 문을 엽니다.',
      ja: '城壁の内側に尖塔が上がります。村人たちが広場に集まって見上げます。\n今日から{lord}は城主です。\n騎士団と学校と兵営が城の中で門を開きます。',
    },
  },
  {
    id: 'conquest', kind: 'flag',
    title: { ko: '첫 깃발', ja: '最初の旗' },
    body: {
      ko: '점령한 땅에 우리 깃발이 섭니다.\n세금이 들어오기 시작했고, 병사들이 처음으로 자기 자리를 압니다.\n영지의 경계가 조금 넓어졌습니다.',
      ja: '占領した土地に私たちの旗が立ちます。\n税金が入り始め、兵士たちが初めて自分の居場所を知ります。\n領地の境界が少し広がりました。',
    },
  },
];
