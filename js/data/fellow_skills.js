// 동료 고유 스킬 — 아레나(5vs3)·전략전(공성 지휘)에서 발동
// type: nuke(단일) · sweep(전방 3기 휩쓸기) · aoe(전체) · heal · buff · debuff · guard
// coef: 위력 계수(공격·회복형) / 지원형(buff·debuff)은 표의 등급 상대값을 기존 모델 스케일로 옮긴 값
// buff: buff·debuff가 실제로 올리고 깎는 비율 — 지원형은 coef와 같거나(×0.1) 조금 크다(×0.15)
// desc: {ko, ja} 쌍 필수 (i18n_check가 배포를 막는다)

export const FELLOW_SKILLS = {
  ria: {
    type: 'heal', coef: 1.2, cd: 7, buff: 0.08,
    name: { ko: '따뜻한 접대', ja: 'あたたかな接客' },
    desc: { ko: '아군 병사 체력을 120% 회복하고 사기를 +8% 올려요.', ja: '味方兵の体力を120%回復し、士気を+8%上げます。' },
  },
  tomi: {
    type: 'nuke', coef: 1.5, cd: 7, buff: 0.06,
    name: { ko: '담금질의 일격', ja: '鍛えの一撃' },
    desc: { ko: '적 1기에게 150% 강타, 아군 공격력 +6%.', ja: '敵1体に150%の強打、味方攻撃力+6%。' },
  },
  sera: {
    type: 'heal', coef: 1.4, cd: 7,
    name: { ko: '약초 처방', ja: '薬草の処方' },
    desc: { ko: '아군 병사 체력을 140% 회복해요.', ja: '味方兵の体力を140%回復します。' },
  },
  doti: {
    type: 'debuff', coef: 1.0, cd: 7, buff: 0.2,
    name: { ko: '기록 말소', ja: '記録抹消' },
    desc: { ko: '적 1기의 공격력을 20% 깎아요.', ja: '敵1体の攻撃力を20%下げます。' },
  },
  mio: {
    type: 'heal', coef: 1.1, cd: 7,
    name: { ko: '온천의 김', ja: '湯けむり' },
    desc: { ko: '아군 체력 110% 회복, 받는 피해 -10%.', ja: '味方の体力を110%回復し、被ダメージ-10%。' },
  },
  kaya: {
    type: 'nuke', coef: 2.0, cd: 8,
    name: { ko: '삼류의 반격', ja: '三流の反撃' },
    desc: { ko: '적 1기에게 200% 강타를 날려요.', ja: '敵1体に200%の強打。' },
  },
  luna: {
    type: 'aoe', coef: 1.4, cd: 9,
    name: { ko: '상점 마법진', ja: '店先の魔法陣' },
    desc: { ko: '적 전체에게 140% 피해를 줘요.', ja: '敵全体に140%のダメージ。' },
  },
  bell: {
    type: 'aoe', coef: 1.2, cd: 8, buff: 0.15,
    name: { ko: '밀가루 폭풍', ja: '粉の嵐' },
    desc: { ko: '적 전체 120% 피해, 적 공격 -15%.', ja: '敵全体に120%のダメージ、敵攻撃-15%。' },
  },
  greta: {
    type: 'guard', coef: 0.25, cd: 9,
    name: { ko: '직조 방벽', ja: '織りの障壁' },
    desc: { ko: '남은 전투 동안 아군 받는 피해 -25%.', ja: '残りの戦闘中、味方の被ダメージ-25%。' },
  },
  arin: {
    type: 'buff', coef: 0.2, cd: 9,
    name: { ko: '전장의 춤', ja: '戦場の舞' },
    desc: { ko: '아군 전체 공격력 +20%.', ja: '味方全体の攻撃力+20%。' },
  },
  noa: {
    type: 'debuff', coef: 0.18, cd: 9, buff: 0.18,
    name: { ko: '조제된 독약', ja: '調合した毒薬' },
    desc: { ko: '적 전체 공격력 -18%.', ja: '敵全体の攻撃力-18%。' },
  },
  seraphine: {
    type: 'aoe', coef: 1.9, cd: 11, buff: 0.12,
    name: { ko: '성광 폭렬', ja: '星光爆裂' },
    desc: { ko: '적 전체 190% 피해, 아군 공격 +12%.', ja: '敵全体に190%のダメージ、味方攻撃+12%。' },
  },
  rowen: {
    type: 'buff', coef: 0.3, cd: 11,
    name: { ko: '전설의 담금질', ja: '伝説の鍛錬' },
    desc: { ko: '아군 전체 공격력 +30%.', ja: '味方全体の攻撃力+30%。' },
  },
  iseul: {
    type: 'aoe', coef: 1.8, cd: 11,
    name: { ko: '정령의 물결', ja: '精霊の波' },
    desc: { ko: '적 전체 180% 피해, 아군 80% 회복.', ja: '敵全体に180%のダメージ、味方80%回復。' },
  },
  adel: {
    type: 'heal', coef: 1.6, cd: 10,
    name: { ko: '심야의 응원', ja: '深夜の声援' },
    desc: { ko: '아군 체력 160% 회복, 사기 +15%.', ja: '味方の体力を160%回復し、士気+15%。' },
  },
  yena: {
    type: 'buff', coef: 0.14, cd: 7,
    name: { ko: '전령의 질주', ja: '飛脚の疾走' },
    desc: { ko: '아군 전체 공격력 +14%.', ja: '味方全体の攻撃力+14%。' },
  },
  solsol: {
    type: 'heal', coef: 1.0, cd: 7,
    name: { ko: '갓 구운 빵', ja: '焼きたてのパン' },
    desc: { ko: '아군 체력 100% 회복, 사기 +10%.', ja: '味方の体力を100%回復し、士気+10%。' },
  },
  hina: {
    type: 'heal', coef: 1.3, cd: 7,
    name: { ko: '등 밀어드리기', ja: '背中の流し' },
    desc: { ko: '아군 병사 체력을 130% 회복해요.', ja: '味方兵の体力を130%回復します。' },
  },
  moka: {
    type: 'aoe', coef: 0.9, cd: 8,
    name: { ko: '양떼 돌격', ja: '羊の突進' },
    desc: { ko: '적 전체에게 90% 피해를 줘요.', ja: '敵全体に90%のダメージ。' },
  },
  ruta: {
    type: 'aoe', coef: 1.3, cd: 8,
    name: { ko: '유물 폭발', ja: '遺物の爆発' },
    desc: { ko: '적 전체에게 130% 피해를 줘요.', ja: '敵全体に130%のダメージ。' },
  },
  eunha: {
    type: 'nuke', coef: 2.2, cd: 9,
    name: { ko: '달빛 관통', ja: '月光貫き' },
    desc: { ko: '적 1기에게 220% 관통 사격.', ja: '敵1体に220%の貫通射撃。' },
  },
  chloe: {
    type: 'aoe', coef: 1.4, cd: 9,
    name: { ko: '마법서 낭독', ja: '魔導書の朗読' },
    desc: { ko: '적 전체에게 140% 피해를 줘요.', ja: '敵全体に140%のダメージ。' },
  },
  yuri: {
    type: 'aoe', coef: 1.5, cd: 9,
    name: { ko: '유리 파편', ja: 'ガラスの破片' },
    desc: { ko: '적 전체에게 150% 피해를 줘요.', ja: '敵全体に150%のダメージ。' },
  },
  nadia: {
    type: 'debuff', coef: 0.2, cd: 9,
    name: { ko: '적자 정산', ja: '赤字の清算' },
    desc: { ko: '적 전체 공격력 -20%.', ja: '敵全体の攻撃力-20%。' },
  },
  sela: {
    type: 'nuke', coef: 2.1, cd: 9,
    name: { ko: '국경의 창', ja: '国境の槍' },
    desc: { ko: '적 1기에게 210% 창격.', ja: '敵1体に210%の槍撃。' },
  },
  rosetta: {
    type: 'nuke', coef: 3.0, cd: 11,
    name: { ko: '성검 일섬', ja: '聖剣一閃' },
    desc: { ko: '적 1기에게 300% 성검 강타.', ja: '敵1体に300%の聖剣強打。' },
  },
  aria: {
    type: 'buff', coef: 0.35, cd: 11,
    name: { ko: '전장의 서사시', ja: '戦場の叙事詩' },
    desc: { ko: '아군 전체 공격력 +35%.', ja: '味方全体の攻撃力+35%。' },
  },
  lize: {
    type: 'aoe', coef: 2.0, cd: 11,
    name: { ko: '마식 전개', ja: '魔式展開' },
    desc: { ko: '적 전체에게 200% 마법 피해.', ja: '敵全体に200%の魔法ダメージ。' },
  },
  kanna: {
    type: 'nuke', coef: 3.2, cd: 11,
    name: { ko: '일도 양단', ja: '一刀両断' },
    desc: { ko: '적 1기에게 320% 발도 참격.', ja: '敵1体に320%の抜刀斬撃。' },
  },
  astrea: {
    type: 'aoe', coef: 2.2, cd: 13, buff: 0.2,
    name: { ko: '천상의 축복', ja: '天上の祝福' },
    desc: { ko: '적 전체 220% 피해 + 아군 전원 회복 120%·공격 +20%.', ja: '敵全体に220%のダメージ＋味方全員回復120%・攻撃+20%。' },
  },
  n01: {
    type: 'buff', coef: 0.13, cd: 9, buff: 0.13,
    name: { ko: '정밀 조율', ja: '精密調整' },
    desc: { ko: '아군 전체 공격력 +13%.', ja: '味方全体の攻撃力+13%。' },
  },
  n02: {
    type: 'sweep', coef: 1.27, cd: 9,
    name: { ko: '탁자엎기', ja: '卓ひっくり返し' },
    desc: { ko: '적 3기에게 127% 피해를 줘요.', ja: '敵3体に127%のダメージ。' },
  },
  n03: {
    type: 'buff', coef: 0.14, cd: 8, buff: 0.14,
    name: { ko: '한밤의 옛이야기', ja: '夜更けの昔語り' },
    desc: { ko: '아군 전체 공격력 +14%.', ja: '味方全体の攻撃力+14%。' },
  },
  n04: {
    type: 'buff', coef: 0.14, cd: 9, buff: 0.14,
    name: { ko: '달빛 선율', ja: '月光の旋律' },
    desc: { ko: '아군 전체 공격력 +14%.', ja: '味方全体の攻撃力+14%。' },
  },
  n05: {
    type: 'heal', coef: 1.35, cd: 7,
    name: { ko: '수맥의 온기', ja: '湯脈のぬくもり' },
    desc: { ko: '아군 병사 체력을 135% 회복해요.', ja: '味方兵の体力を135%回復します。' },
  },
  n06: {
    type: 'buff', coef: 0.12, cd: 6, buff: 0.12,
    name: { ko: '별자리 예보', ja: '星座の予報' },
    desc: { ko: '아군 전체 공격력 +12%.', ja: '味方全体の攻撃力+12%。' },
  },
  n07: {
    type: 'sweep', coef: 1.2, cd: 9,
    name: { ko: '되감은 칼날', ja: '巻き戻る刃' },
    desc: { ko: '적 3기에게 120% 피해를 줘요.', ja: '敵3体に120%のダメージ。' },
  },
  n08: {
    type: 'buff', coef: 0.13, cd: 8, buff: 0.13,
    name: { ko: '향긋한 처방', ja: '香る処方' },
    desc: { ko: '아군 전체 공격력 +13%.', ja: '味方全体の攻撃力+13%。' },
  },
  n09: {
    type: 'debuff', coef: 0.2, cd: 6, buff: 0.2,
    name: { ko: '계약서의 함정', ja: '契約書の罠' },
    desc: { ko: '적 전체 공격력을 20% 깎아요.', ja: '敵全体の攻撃力を20%下げます。' },
  },
  n10: {
    type: 'debuff', coef: 0.19, cd: 7, buff: 0.19,
    name: { ko: '룬 지우기', ja: 'ルーンの消去' },
    desc: { ko: '적 전체 공격력을 19% 깎아요.', ja: '敵全体の攻撃力は19%下がります。' },
  },

};
