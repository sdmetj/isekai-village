#!/usr/bin/env python3
"""1단계 개명 — 동료 이름/칭호 교체 (아스테리아 ASTERIA 개편).
id 기준으로 fellows.js의 name/title만 갈아끼운다. 구조·등급·속성은 건드리지 않는다.
"""
import re
import sys

PATH = 'js/data/fellows.js'

# id: (이름 ko, 이름 ja, 칭호 ko, 칭호 ja) — 칭호 None이면 원문 유지
MAP = {
    'ria': ('리아', 'リア', '여관의 맞이꾼', '宿の迎え手'),
    'arin': ('이렌', 'イレン', None, None),
    'iseul': ('니무에', 'ニムエ', None, None),
    'yena': ('웨나', 'ウェナ', None, None),
    'solsol': ('솔렌', 'ソレーヌ', None, None),
    'eunha': ('메이아', 'メイア', None, None),
    'yuri': ('율리아', 'ユリア', None, None),
    'astrea': ('아우렐리아', 'アウレリア', None, None),

    'n01': ('호르텐', 'ホルテン', None, None),
    'n02': ('마를렌', 'マルレン', None, None),
    'n03': ('다리안', 'ダリアン', None, None),
    'n04': ('하넬', 'ハンネル', None, None),
    'n05': ('웰린', 'ウェリン', '온천의 물길지기', '湯の水路番'),
    'n06': ('스텔라', 'ステラ', None, None),
    'n07': ('브리엔', 'ブリエン', None, None),
    'n08': ('소렐', 'ソレル', None, None),
    'n09': ('조아킴', 'ヨアヒム', None, None),
    'n10': ('프리다', 'フリーダ', None, None),
    'n11': ('누벨', 'ヌーヴェル', None, None),
    'n12': ('볼칸', 'ヴォルカン', None, None),
    'n13': ('레온', 'レオン', '결투장의 챔피언', '決闘場の王者'),
    'n14': ('엘가', 'エルガ', None, None),
    'n15': ('타렌', 'タレン', '길드의 북잡이', 'ギルドの太鼓手'),
    'n16': ('베스나', 'ベスナ', '새벽의 제빵사', '夜明けのパン焼き'),
    'n17': ('테오반', 'テオヴァン', None, None),
    'n18': ('요른', 'ヨルン', None, None),
    'n19': ('헬가', 'ヘルガ', None, None),
    'n20': ('자크', 'ジャック', None, None),
    'n21': ('바네사', 'バネッサ', None, None),
    'n22': ('드라크', 'ドラク', None, None),
    'n23': ('헤카테', 'ヘカテ', None, None),
    'n24': ('실바나', 'シルヴァナ', None, None),
    'n25': ('돌프', 'ドルフ', None, None),
    'n26': ('줄리아', 'ジュリア', None, None),
    'n27': ('플로라', 'フローラ', None, None),
    'n28': ('윈나', 'ウィナ', None, None),
    'n29': ('뮤리엘', 'ミュリエル', None, None),
    'n30': ('윌로', 'ウィロウ', '온천의 조율사', '湯の調律師'),
    'n31': ('넬라', 'ネラ', None, None),
    'n32': ('산드라', 'サンドラ', '온천의 안내인', '湯の案内人'),
    'n33': ('구스탄', 'グスタン', '온천의 탕지기', '温泉の湯番'),
    'n34': ('헨리크', 'ヘンリク', None, None),
    'n35': ('안셀', 'アンセル', '온천의 등불지기', '湯の灯番'),
    'n36': ('잉가', 'インガ', '대장간의 구급꾼', '鍛冶場の救護係'),
    'n37': ('휠다', 'ヒルダ', None, None),
    'n38': ('텔레사', 'テレサ', None, None),
    'n39': ('지젤', 'ジゼル', None, None),
    'n40': ('샤를린', 'シャルラン', '제과점 주인 겸 검객', '菓子屋の店主兼剣士'),
    'n41': ('제르다', 'ツェルダ', None, None),
    'n42': ('쿠미', 'クミ', '온천의 침술사', '湯の鍼師'),
    'n43': ('록사나', 'ロクサナ', None, None),
    'n44': ('질케', 'ジルケ', '갑주 이음 장인', '甲冑繋ぎ師'),
    'n45': ('온딘', 'オンディーヌ', '증기의 길잡이', '湯けむりの導き手'),
    'n46': ('가렌', 'ガレン', None, None),
    'n47': ('피오나', 'フィオナ', None, None),
    'n48': ('말테', 'マルテ', None, None),
    'n49': ('키아라', 'キアラ', None, None),
    'n50': ('티아', 'ティア', '약초원의 정원사', '薬草園の庭師'),
    'n51': ('코하루', 'コハル', '밤 온천의 노래꾼', '夜湯の歌い手'),
    'n52': ('린델', 'リンデル', None, None),
    'n53': ('비올라', 'ビオラ', None, None),
    'n54': ('페트라', 'ペトラ', None, None),
    'n55': ('젤다', 'ゼルダ', None, None),
    'n56': ('군힐드', 'グンヒルド', None, None),
    'n57': ('살로메', 'サロメ', None, None),
    'n58': ('알리제', 'アリゼ', None, None),
    'n59': ('시빌', 'シビル', None, None),
    'n65': ('셰릴', 'シェリル', None, None),
    'n66': ('네리', 'ネリ', '약초원의 파수꾼', '薬草園の番人'),
    'n67': ('파울라', 'パウラ', None, None),
    'n68': ('빌마', 'ヴィルマ', None, None),
    'n69': ('유스틴', 'ユースティン', None, None),
    'n70': ('벤델', 'ヴェンデル', '온천의 순례자', '湯の巡礼者'),
}


def main():
    src = open(PATH, encoding='utf-8').read()
    seen = set()

    def patch(block: str) -> str:
        m = re.search(r"id: '(\w+)'", block)
        if not m:
            return block
        fid = m.group(1)
        if fid not in MAP:
            return block
        seen.add(fid)
        ko, ja, tko, tja = MAP[fid]
        block = re.sub(r"name: \{ ko: '[^']*', ja: '[^']*' \}",
                       f"name: {{ ko: '{ko}', ja: '{ja}' }}", block, count=1)
        if tko:
            block = re.sub(r"title: \{ ko: '[^']*', ja: '[^']*' \}",
                           f"title: {{ ko: '{tko}', ja: '{tja}' }}", block, count=1)
        return block

    out = re.sub(r"\{\n    id: '[^']+',[\s\S]*?\n  \},", lambda m: patch(m.group(0)), src)
    missing = set(MAP) - seen
    if missing:
        print('적용 안 된 id:', sorted(missing))
        return 1
    open(PATH, 'w', encoding='utf-8').write(out)
    print(f'개명 적용 {len(seen)}건')
    return 0


if __name__ == '__main__':
    sys.exit(main())
