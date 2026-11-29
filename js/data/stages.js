// 모험 — 8챕터 80스테이지 (보스 16) + 챕터·계급 스토리
// 요구 전투력: 1~40 = round(280 * 1.13^(n-1))  ·  41~80 = 40스테이지 값에서 1.06배씩
// (v2까지의 1~40 구간 곡선은 그대로 두어 기존 세이브의 진행감을 유지한다)

export const CHAPTERS = [
  { n: 1, start: 1,  end: 10, name: { ko: '여명의 초원', ja: '黎明の草原' },
    theme: { ko: '초원', ja: '草原' }, sky: ['#DCEEF7', '#CBE7DF'] },
  { n: 2, start: 11, end: 20, name: { ko: '잿빛 협곡', ja: '灰の峡谷' },
    theme: { ko: '협곡', ja: '峡谷' }, sky: ['#F2E8DA', '#E8D8C2'] },
  { n: 3, start: 21, end: 30, name: { ko: '별빛 폐허', ja: '星明かりの廃墟' },
    theme: { ko: '폐허', ja: '廃墟' }, sky: ['#E4E0F6', '#D6D0F0'] },
  { n: 4, start: 31, end: 40, name: { ko: '국경의 서리', ja: '国境の霜' },
    theme: { ko: '설원', ja: '雪原' }, sky: ['#DFECF8', '#CFE2F2'] },
  { n: 5, start: 41, end: 50, name: { ko: '잿불의 항구', ja: '灰火の港' },
    theme: { ko: '항구', ja: '港' }, sky: ['#F6E3CE', '#E9CBA8'] },
  { n: 6, start: 51, end: 60, name: { ko: '달그림자 수목원', ja: '月影の樹苑' },
    theme: { ko: '수목원', ja: '樹苑' }, sky: ['#DDEEDD', '#C6E2CC'] },
  { n: 7, start: 61, end: 70, name: { ko: '왕관의 폐광', ja: '王冠の廃鉱' },
    theme: { ko: '폐광', ja: '廃鉱' }, sky: ['#E7E0F2', '#D3C8E8'] },
  { n: 8, start: 71, end: 80, name: { ko: '대륙의 심장', ja: '大陸の心臓' },
    theme: { ko: '대륙', ja: '大陸' }, sky: ['#FBE3D8', '#F3CDC6'] },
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
  5: [
    { ko: '잿불 항구 입구', ja: '灰火の港の入口' },
    { ko: '부서진 부두', ja: '壊れた桟橋' },
    { ko: '소금 굽는 거리', ja: '塩焼きの通り' },
    { ko: '갯바위 길', ja: '磯の道' },
    { ko: '바다뱀의 소굴', ja: '海蛇の巣' },
    { ko: '물때가 빠진 창고', ja: '潮の引いた倉庫' },
    { ko: '등대 아래', ja: '灯台の下' },
    { ko: '안개 부두', ja: '霧の桟橋' },
    { ko: '파도 무덤', ja: '波の墓' },
    { ko: '크라켄의 만', ja: 'クラーケンの湾' },
  ],
  6: [
    { ko: '수목원 문', ja: '樹苑の門' },
    { ko: '이끼 낀 온실', ja: '苔むした温室' },
    { ko: '달빛 산책로', ja: '月光の散歩道' },
    { ko: '거대한 나무뿌리', ja: '巨大な木の根' },
    { ko: '나무정령의 숲', ja: '樹霊の森' },
    { ko: '버섯 원무', ja: 'キノコの円舞' },
    { ko: '씨앗 보관고', ja: '種の保管庫' },
    { ko: '잠든 화단', ja: '眠る花壇' },
    { ko: '그림자 덩굴', ja: '影の蔦' },
    { ko: '수목원의 심장', ja: '樹苑の心臓' },
  ],
  7: [
    { ko: '폐광 입구', ja: '廃鉱の入口' },
    { ko: '무너진 갱도', ja: '崩れた坑道' },
    { ko: '수정 광맥', ja: '水晶鉱脈' },
    { ko: '골렘의 작업장', ja: 'ゴーレムの作業場' },
    { ko: '광부들의 무덤', ja: '坑夫の墓' },
    { ko: '지하 호수', ja: '地下湖' },
    { ko: '왕관 조각', ja: '王冠の欠片' },
    { ko: '용광로 아래', ja: '溶鉱炉の下' },
    { ko: '잊힌 제련소', ja: '忘れられた精錬所' },
    { ko: '폐광의 왕좌', ja: '廃鉱の玉座' },
  ],
  8: [
    { ko: '대륙으로 가는 길', ja: '大陸への道' },
    { ko: '국경 관문', ja: '国境の関門' },
    { ko: '왕의 옛 길', ja: '王の古道' },
    { ko: '천 개의 깃발', ja: '千の旗' },
    { ko: '대륙룡의 그림자', ja: '大陸竜の影' },
    { ko: '폐허가 된 왕도', ja: '廃れた王都' },
    { ko: '마지막 성문', ja: '最後の城門' },
    { ko: '하늘을 덮은 날개', ja: '空を覆う翼' },
    { ko: '심장으로 가는 계단', ja: '心臓への階段' },
    { ko: '대륙의 심장', ja: '大陸の心臓' },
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
  45: { ko: '바다뱀 대왕', ja: '海蛇の大王' },
  50: { ko: '크라켄', ja: 'クラーケン' },
  55: { ko: '나무정령 군주', ja: '樹霊の君主' },
  60: { ko: '수목원의 수호자', ja: '樹苑の守護者' },
  65: { ko: '광산 골렘', ja: '鉱山ゴーレム' },
  70: { ko: '폐광의 왕', ja: '廃鉱の王' },
  75: { ko: '대륙룡', ja: '大陸竜' },
  80: { ko: '대륙의 심장', ja: '大陸の心臓' },
};

const CHAPTER_MOBS = {
  1: ['slime', 'mushroom', 'wolf'],
  2: ['goblin', 'bat', 'spider'],
  3: ['skeleton', 'imp', 'ghost'],
  4: ['golem', 'wisp', 'wraith'],
  5: ['serpent', 'bat', 'ghost'],
  6: ['treant', 'mushroom', 'wisp'],
  7: ['golem', 'skeleton', 'wraith'],
  8: ['wraith', 'imp', 'ghost'],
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
  serpent: { ko: '바다뱀', ja: '海蛇' },
  treant: { ko: '나무정령', ja: '樹霊' },
};

const BOSS_SPRITE = {
  5: 'slime', 10: 'wolf', 15: 'goblin', 20: 'spider',
  25: 'skeleton', 30: 'imp', 35: 'golem', 40: 'dragon',
  45: 'serpent', 50: 'serpent', 55: 'treant', 60: 'treant',
  65: 'golem', 70: 'golem', 75: 'dragon', 80: 'dragon',
};

// 몬스터 → 속성 매핑 (v3.2 · 상성은 스테이지의 주 몬스터 속성으로 정해진다)
export const MON_ELEM = {
  slime: 'happy', mushroom: 'happy', treant: 'happy',
  wolf: 'diligent', goblin: 'diligent', spider: 'diligent',
  ghost: 'wisdom', skeleton: 'wisdom', wisp: 'wisdom',
  imp: 'brave', golem: 'brave', dragon: 'brave',
  bat: 'free', wraith: 'free', serpent: 'free',
};

// 첫 클리어 보상 (동료·증표·휘장 오버라이드)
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
  40: { fellow: 'adel', token: 2 },
  44: { fellow: 'yena' },
  48: { fellow: 'solsol' },
  50: { crest: 1 },
  52: { fellow: 'moka' },
  56: { fellow: 'eunha' },
  60: { fellow: 'chloe', token: 1 },
  64: { fellow: 'yuri' },
  68: { fellow: 'nadia' },
  70: { crest: 2 },
  72: { fellow: 'rosetta' },
  76: { fellow: 'aria' },
  78: { fellow: 'lize' },
  80: { fellow: 'kanna', token: 3, crest: 3, ending: true },
};

export const REQ_BASE = 280;
export const REQ_GROWTH = 1.13;
export const REQ_GROWTH_LATE = 1.06;

export function reqPower(n) {
  if (n <= 40) return Math.round(REQ_BASE * Math.pow(REQ_GROWTH, n - 1));
  const at40 = REQ_BASE * Math.pow(REQ_GROWTH, 39);
  return Math.round(at40 * Math.pow(REQ_GROWTH_LATE, n - 40));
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
        el: MON_ELEM[boss ? BOSS_SPRITE[n] : mobs[i % 3]] || 'diligent',
        reward: {
          gold,
          crystal: 10 + Math.max(0, ch.n - 4) * 8,
          ticket: boss ? 3 + Math.max(0, ch.n - 4) : 2,
          token: ov.token || 0,
          crest: ov.crest || 0,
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
  return Math.min(8, Math.floor((n - 1) / 10) + 1);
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
    id: 'ch4b', kind: 'stage', at: 40,
    title: { ko: '성 밖의 지도', ja: '城の外の地図' },
    body: {
      ko: '서리 용의 둥지가 조용해진 아침, 창고에서 낡은 지도가 나옵니다.\n국경 너머, 항구와 수목원과 폐광이 이어져 있습니다.\n{lord}가 선 자리는 이제 마을이 아니라 성입니다.',
      ja: '霜竜の巣が静かになった朝、倉庫から古い地図が出てきます。\n国境の向こう、港と樹苑と廃鉱が続いています。\n{lord}が立つ場所はもう村ではなく城です。',
    },
  },
  {
    id: 'ch5a', kind: 'stage', at: 45,
    title: { ko: '밤에만 뜨는 배', ja: '夜にだけ浮かぶ船' },
    body: {
      ko: '잿불 항구의 배들은 낮에 닻을 내리고, 밤에만 움직입니다.\n선장이 말합니다. 대륙의 공국들이 서로의 세금을 훔쳐 나른다고.\n{lord}는 처음으로 바다 건너의 이름을 외웠습니다.',
      ja: '灰火の港の船は昼に錨を下ろし、夜にだけ動きます。\n船長が言います。大陸の公国たちが互いの税を盗み運んでいると。\n{lord}は初めて海の向こうの名を覚えました。',
    },
  },
  {
    id: 'ch5', kind: 'stage', at: 50,
    title: { ko: '잿불 항구의 소문', ja: '灰火の港の噂' },
    body: {
      ko: '항구 사람들은 바다 건너 대륙의 이야기를 합니다.\n왕이 없어진 지 오래고, 공국들이 서로의 성문을 넘본다고.\n{territory}의 깃발도 그 이야기에 이름을 올렸습니다.',
      ja: '港の人々は海の向こうの大陸の話をします。\n王が消えて久しく、公国たちが互いの城門を狙っていると。\n{territory}の旗もその話に名を載せました。',
    },
  },
  {
    id: 'ch6', kind: 'stage', at: 60,
    title: { ko: '달그림자 아래의 약속', ja: '月影の下の約束' },
    body: {
      ko: '수목원의 나무들이 밤에만 말을 합니다.\n「이 땅에는 아직 주인이 없다」고, 오래전부터 같은 말을 합니다.\n{lord}는 처음으로 그 말에 대답했습니다.',
      ja: '樹苑の木々は夜にだけ話します。\n「この地にはまだ主がいない」と、昔から同じことを。\n{lord}は初めてその言葉に答えました。',
    },
  },
  {
    id: 'ch7a', kind: 'stage', at: 65,
    title: { ko: '봉인된 갱도', ja: '封印された坑道' },
    body: {
      ko: '광부들이 스스로 막아 둔 갱도가 나옵니다. 안쪽에서 아직도 망치 소리가 납니다.\n기록에는 이렇게 적혀 있습니다. 「왕관을 캐낸 자, 다시 넣지 못했다.」\n{territory}의 병사들이 처음으로 뒤를 돌아봤습니다.',
      ja: '坑夫たちが自ら塞いだ坑道が出てきます。内側からまだ槌の音がします。\n記録にはこうあります。「王冠を掘り出した者、戻せなかった」\n{territory}の兵士たちが初めて振り返りました。',
    },
  },
  {
    id: 'ch7', kind: 'stage', at: 70,
    title: { ko: '왕관의 무게', ja: '王冠の重さ' },
    body: {
      ko: '폐광 깊은 곳에서 왕관의 조각이 나옵니다.\n조각은 여덟 개. 하나씩 맞추면 누군가의 이름이 된다고 합니다.\n{lord}의 손에 벌써 세 조각이 있습니다.',
      ja: '廃鉱の奥から王冠の欠片が出てきます。\n欠片は八つ。ひとつずつ合わせると誰かの名になると言います。\n{lord}の手にはすでに三つあります。',
    },
  },
  {
    id: 'ch8a', kind: 'stage', at: 75,
    title: { ko: '하늘을 덮은 그림자', ja: '空を覆う影' },
    body: {
      ko: '대륙룡이 성 위를 한 번 지나갔습니다. 아무것도 부수지 않았습니다.\n그게 더 무서웠습니다. 지금은 아직, 우리를 세지 않는다는 뜻이니까.\n{lord}는 성의 첨탑에 깃발을 하나 더 세웠습니다.',
      ja: '大陸竜が城の上を一度通り過ぎました。何も壊しませんでした。\nそれが余計に怖かった。今はまだ、私たちを数えていないということだから。\n{lord}は城の尖塔に旗をもう一本立てました。',
    },
  },
  {
    id: 'ending', kind: 'stage', at: 80,
    title: { ko: '대륙의 심장', ja: '大陸の心臓' },
    body: {
      ko: '대륙의 심장이 조용해진 아침, 지도 위의 이름들이 다시 쓰입니다.\n{territory}는 더 이상 국경 끝의 작은 성이 아닙니다.\n여관의 불은 여전히 켜져 있습니다. 돌아올 자리가 있으니까요.',
      ja: '大陸の心臓が静かになった朝、地図の上の名前が書き直されます。\n{territory}はもう国境の果ての小さな城ではありません。\n宿の灯りは今もともっています。帰る場所があるからです。',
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
  {
    id: 'king', kind: 'flag',
    title: { ko: '왕관이 맞춰지다', ja: '王冠が揃う' },
    body: {
      ko: '여섯 영지의 깃발과 성의 첨탑과 기사단의 맹세가 한 자리에 모입니다.\n왕관의 조각이 스스로 맞춰지고, 대륙 지도가 책상 위에 펼쳐집니다.\n이제 {lord}는 성주가 아니라 국왕입니다.',
      ja: '六つの領地の旗と城の尖塔と騎士団の誓いが一か所に集まります。\n王冠の欠片がひとりでに揃い、大陸の地図が机の上に広がります。\nもう{lord}は城主ではなく国王です。',
    },
  },
];
