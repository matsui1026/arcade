import sys,os
OUT='/home/user/matsui1026/arcade/games/'
back='<button class="back" id="back" aria-label="Arcade に戻る"><svg viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2 2 10l8 8"/></svg></button>'
P='<button class="icon" id="pause" aria-label="一時停止"><svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/></svg></button>'
Mn='<button class="icon" id="menuBtn" aria-label="メニュー"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg></button>'
nb=lambda t,s='':f'<div class="controls" id="controls"><button class="ctl big" id="nb" data-act="b">{t}<small>{s}</small></button></div>'
S={ # name, genre, desc, stats, controls
'turbo':('Turbo','3D レース','8 台で競う 3D レース。ドリフトでためて加速し、6 つのコースを走り抜ける。',['順位','周回','秒'],nb('ニトロ','コインで満タンに')),
'nova':('Nova','宇宙シューティング','宇宙船の後ろから見る 3D シューティング。編隊とボスを倒し、機体を強化して進む。',['得点','耐久','倍率'],nb('ボム','残り 2')),
'gyro':('Gyro','玉ころがし','空に浮かぶコースで玉を転がし、宝石を集めてゴールをめざす 3D ゲーム。',['宝石','残り','秒'],nb('ジャンプ','')),
'vault':('Vault','奥行きブロック崩し','奥へ飛ぶ球を打ち返し、箱の奥に積まれたブロックを崩す 3D ゲーム。',['得点','残り','面'],''),
'citadel':('Citadel','タワーディフェンス','砲台で迷路を組み、20 波の敵からとりでを守る 3D タワーディフェンス。',['資金','とりで','波'],'<div class="controls" id="controls"></div>'),
'terra':('Terra','島づくり','六角形の土地をつないで島を広げる、3D のタイルパズル。',['得点','残り','願い'],nb('回す','')),
'flux':('Flux','チューブ滑走','光る管の内側をぐるりと回り、すき間を抜けて加速し続ける 3D ゲーム。',['得点','残り','倍率'],nb('ジャンプ','低い柵をとびこえる')),
'soar':('Soar','滑空フライト','風に乗って谷を飛び、輪と上昇気流をつなぐ 3D の滑空ゲーム。',['得点','機体','連続'],''),
'carve':('Carve','スノーボード','なだれから逃げながら雪山を滑り、技をつなげる 3D スノーボード。',['得点','距離','倍率'],nb('ジャンプ','空中で押し続けるとグラブ')),
'wake':('Wake','水上バイクレース','波を読み、ブイの門をくぐって出力を上げる 3D の水上レース。',['順位','周回','秒'],nb('ブースト','門とジャンプでたまる')),
'rotor':('Rotor','救助ヘリ','水につかる町から人を吊り上げ、病院へ運ぶ 3D ゲーム。',['救助','機体','残り秒'],nb('ウインチ','押している間ロープが下りる')),
'tumble':('Tumble','サイコロ転がし','サイコロを転がし、決められた目を上にしてゴールへ入れる 3D パズル。',['手数','目標','今の目'],'<div class="controls two" id="controls"><button class="ctl" data-act="undo">1 手もどす</button><button class="ctl" data-act="reset">やり直す</button></div>'),
'shade':('Shade','潜入','夜の美術館で見張りの目をくぐり、宝石を持って抜け出す 3D の潜入ゲーム。',['宝石','発見','鍵'],nb('口笛','見張りを呼ぶ')),
'quarry':('Quarry','地底掘削','地底を掘って鉱石を持ち帰り、掘削機を育てて星の核をめざす 3D ゲーム。',['資金','荷台','深さ'],nb('強化する','基地')),
'sweep':('Sweep','回転バー跳び','回る棒を跳び、くぐり、最後まで台に残る 3D 対戦。2〜4 人で同時に遊べる。',None,None),
'charge':('Charge','カーサッカー','車で大きなボールを押しこむ 3D のサッカー。2〜4 人で同時に遊べる。',None,None),
'wings':('Wings','複葉機の空中戦','雲の上で複葉機をあやつる 3D の空中戦。2〜4 人で同時に遊べる。',None,None),
'beacon':('Beacon','協力ディフェンス','嵐の夜の灯台を、2〜4 人で力を合わせて守る 3D の協力ゲーム。',None,None),
'dimple':('Dimple','3D ミニゴルフ','空にうかぶ 9 つの島をまわる 3D ミニゴルフ。坂と池と風車をこえて、少ない打数でカップへ。',['番','打数 / 規定','得点'],''),
'tenpin':('Tenpin','3D ボウリング','投げた後も指で球を曲げられる 3D ボウリング。',['フレーム','得点','投球'],''),
'swish':('Swish','3D シュート','60 秒でシュートを続けて決める 3D バスケットボール。',['得点','残り秒','連続'],''),
'tilt':('Tilt','3D ピンボール','的をそろえて球を増やす、光る 3D ピンボール。',['得点','球','倍率'],''),
'gravel':('Gravel','土の道のラリー','前回の自分の影と競う、土の道の 3D タイムアタック。',['秒','km/h','進み'],nb('サイドブレーキ','押している間すべる')),
'haul':('Haul','荷運びトラック','でこぼこの山道を、木箱を落とさずに届ける 3D ドライブ。',['荷物','残り秒','あと'],''),
'shaft':('Shaft','トロッコ下り','暗い坑道をトロッコで下り、線路を乗りかえて宝石を集める 3D アクション。',['得点','km/h','宝石'],''),
'junction':('Junction','鉄道の分岐','分岐を切り替え、列車を同じ色の駅へ送りこむ 3D パズル。',['成功','失敗','残り'],''),
'onslaught':('Onslaught','サバイバル射撃','押しよせる群れの中を走りぬけ、強くなりながら 5 分間生きのびる 3D シューティング。',['得点','残り','レベル'],''),
'colossus':('Colossus','巨大ボス戦','見上げるほど大きな相手の弱点を撃ちぬく 3D アクション。',['相手','体力','秒'],nb('かわす','素早く飛びこむ')),
'abyss':('Abyss','深海探索','音波をたよりに、暗い海の底で沈んだ宝をさがす 3D 探索。',['宝','空気','船体'],nb('音波','宝と敵が見える')),
'pinfall':('Pinfall','釘の玉落とし','釘の森へ球を落とし、回戦ごとに盤を強くする。',['得点','目標まで','残りの球'],''),
'sluice':('Sluice','水みちパズル','土を掘って水の通り道を作り、水がめへ導く 3D パズル。',['水がめ','花','残りの水'],''),
'silho':('Silho','影あわせ','かたまりを回し、壁の影でお題の形を作る 3D パズル。30 面。',['お題','できた影','秒'],nb('ヒント','形を 3 秒だけ見る')),
'rack':('Rack','同時ビリヤード','順番を待たずに撞き合う 3D ビリヤード。2〜4 人で同時に遊べる。',None,None),
'treads':('Treads','はね返る戦車戦','壁ではね返る砲弾で、物かげの相手をねらう 3D 戦車戦。2〜4 人で同時に遊べる。',None,None),
'rampart':('Rampart','対戦タワーディフェンス','塔で守りながら相手へ兵を送りこむ、2 人の 3D タワーディフェンス。',None,None),
'galley':('Galley','協力キッチン','切って、焼いて、炊いて、盛る。2〜4 人で手分けする 3D の協力料理ゲーム。',None,None),
'medley':('Medley','小さな競技の連戦','10 秒ほどの競技が次々に変わる 3D パーティー対戦。2〜4 人で同時に遊べる。',None,None),
'gulp':('Gulp','食べて大きくなる','自分より小さいものを食べて育つ 3D の海の対戦。2〜4 人で同時に遊べる。',None,None),
'riposte':('Riposte','剣の一騎打ち','間合いと構えを読み合う、2 人の 3D 剣術対戦。',None,None),
'ascend':('Ascend','登り競争','せり上がる溶岩から逃げて登る 3D 対戦。2〜4 人で同時に遊べる。',None,None),
'decoy':('Decoy','人混みに紛れる','そっくりな群れに紛れて、本物の相手を見つけ出す 3D 対戦。2〜4 人で同時に遊べる。',None,None),
'gallop':('Gallop','障害競馬','体力を配り、柵を跳び、ゴールをめざす 3D の競馬対戦。2〜4 人で同時に遊べる。',None,None),
'strata':('Strata','積み上げタイミング','動く板をぴったり落として、空の上まで積む 3D のタイミングゲーム。',['段','連続','ベスト'],''),
'helix':('Helix','らせん落下','塔を回してすき間をつくり、玉を落とし続ける 3D ゲーム。',['点','段','勢い'],''),
'cross':('Cross','道路横断アクション','車道、川、線路をわたって進む 3D アクション。',['歩','コイン','ベスト'],''),
'swat':('Swat','ホームラン競争','投球を見きわめて振りぬき、スタンドへ運ぶ 3D のホームラン競争。',['本','アウト','最長'],''),
'bumper':('Bumper','バンパーカー相撲','光る土俵で車をぶつけ合い、最後まで残る 3D 対戦。2〜4 人で同時に遊べる。',None,None),
'coil':('Coil','ライトサイクル','光の壁を引いて走り、相手を囲む 3D 対戦。2〜4 人で同時に遊べる。',None,None),
'splat':('Splat','ペイント対戦','床を自分の色で塗り広げる 3D 対戦。2〜4 人で同時に遊べる。',None,None),
'boom':('Boom','爆弾迷路','箱をこわして力をつけ、爆風で相手を倒す 3D 対戦。2〜4 人で同時に遊べる。',None,None),
'floe':('Floe','氷くずし','踏んだ氷が落ちていく。最後まで残った人が勝つ 3D 対戦。2〜4 人で同時に遊べる。',None,None),
'armada':('Armada','帆船の海戦','風のある海で帆船をあやつり、横の大砲で撃ち合う 3D 対戦。2〜4 人で同時に遊べる。',None,None),
'loot':('Loot','宝の運び合い','宝石を拾って自分の陣地へ運ぶ 3D 対戦。2〜4 人で同時に遊べる。',None,None),
'caddy':('Caddy','同時ミニゴルフ','全員が同時に打ち、先に沈めた人から高い点が入る 3D ミニゴルフ。2〜4 人で同時に遊べる。',None,None),
'claim':('Claim','囲んで陣取り','線を引いて囲んだ土地が自分のものになる 3D 陣取り。2〜4 人で同時に遊べる。',None,None),
'breach':('Breach','協力ブロック崩し','回る要塞を四方から囲んで崩す、2〜4 人の 3D 協力ブロック崩し。',None,None),
'flock':('Flock','協力シューティング','編隊を組むほど強くなる、2〜4 人の 3D 協力シューティング。',None,None),
'scram':('Scram','置き去りレース','画面から置いていかれたら脱落。2〜4 人で同時に走る 3D レース。',None,None),
'spike':('Spike','ビーチバレー','走って、つないで、打ちこむ 3D ビーチバレー。2〜4 人で同時に遊べる。',None,None),
'haunt':('Haunt','幽霊と灯り','ひとりが見えない幽霊、ほかは灯りを持つ 3D 対戦。2〜4 人で同時に遊べる。',None,None),
'spire':('Spire','塔のブロック崩し','回る塔のまわりを走り、上から下までブロックを崩す 3D ゲーム。',['得点','階','命'],''),
'bank':('Bank','ひと突きビリヤード','ひと突きで全部の玉を落とす、3D ビリヤードのパズル。',['残り','突いた数','面'],''),
'tactic':('Tactic','先読みの戦い','敵の次の一手が見える盤で、押して、かわして、灯台を守る 3D の戦術パズル。',['手番','灯台','敵'],'<div class="controls two" id="controls"><button class="ctl" data-act="undo">1 手もどす</button><button class="ctl" data-act="end">手番を終える</button></div>'),
'horde':('Horde','攻めるタワーディフェンス','塔のならぶ道へ兵を送りこみ、守りを突きやぶる 3D の逆タワーディフェンス。',['力','突破','残り秒'],'<div class="controls" id="controls"></div>'),
'tempo':('Tempo','3D リズム','光る道を流れてくる音を、曲に合わせてたたく 3D リズムゲーム。',['得点','連続','正確さ'],''),
'sling':('Sling','ワイヤー飛行','ワイヤーを引っかけて谷を振り子のように飛びつづける 3D アクション。',['距離','得点','速さ'],''),
}
for i in sys.argv[1:]:
    n,g,d,st,ct=S[i];solo=st is not None
    extra=open(i+'.css').read() if os.path.exists(i+'.css') else ''
    css='.board .chip{background:rgba(255,255,255,.14);color:#fff}\n.ctl.big{height:72px;font-size:18px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}.ctl small{font-size:11px;font-weight:600;opacity:.75}.ctl small:empty{display:none}.ctl:disabled{opacity:.5}\n.stats .stat b i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;vertical-align:1px}\n'+extra
    if solo:
        stats='<div class="stats">'+''.join(f'<div class="stat"><b id="s{k}">0</b><span>{x}</span></div>' for k,x in enumerate(st))+'</div>'
        tail=f'<div class="hint" id="hint"></div></div>\n  {ct}'
    else: stats='<div class="stats" id="stats"></div>';tail='</div>\n  <div class="controls" id="controls"></div>'
    open(OUT+i+'.html','w').write(f'''<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<title>{n}</title>
<meta name="description" content="{d}">
<link rel="stylesheet" href="../shared/apple.css">
<style>
{css}</style>
</head>
<body>
<div class="app">
  {back}
  <header>
    <div><div class="eyebrow">{g}</div><h1>{n}</h1></div>
    <div class="actions">{P if solo else Mn}</div>
  </header>
  {stats}
  <div class="board" id="board" aria-label="{n} の画面"><canvas id="cv"></canvas>{tail}
</div>
<script src="../shared/kit.js"></script>
<script src="../shared/net.js"></script>
<script src="../shared/vendor/three.min.js"></script>
<script src="../shared/stage3d.js"></script>
<script src="../shared/{'world' if solo else 'versus'}.js"></script>
<script>
{{
{open(i+'.js').read()}}}
</script>
</body>
</html>
''')
