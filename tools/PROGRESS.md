# 新作 24 本 ＋ 全体の引き上げ ＋ 間伐（進み具合）
作業場所: リポジトリ本体（main）の games/ に作り、できた組ごとに main へ公開してよい。ソースと道具はこのブランチの tools/。
手順: tools/<id>.js を書く → build.py（S に見出しを足す。OUT は本体の games/）→ w.js / sim.js / vs.js で画面と終わりを確認 → 登録（index.html の G、kit.js の ACC・STAGE・MU、as.js で assets/<id>.jpg、README の本数）→ 公開。
対戦の S には n, ph, cd, mid, fx, res を使わない（土台が使う）。

## 顔ぶれ（[ ] 未着手 / [s] ソース済み / [x] 公開済み）
ひとり用: [ ] dimple 3D ミニゴルフ / [ ] tenpin 3D ボウリング / [ ] swish 3D バスケ / [ ] tilt 3D ピンボール
[ ] gravel 土の道のラリー（ゴースト） / [ ] haul 荷運びトラック / [ ] shaft トロッコ / [ ] junction 鉄道の分岐
[ ] onslaught 3D サバイバル射撃 / [ ] colossus 巨大ボス戦 / [ ] abyss 潜水艦 / [ ] pinfall 釘の玉落とし
[ ] sluice 水路パズル / [ ] silho 影あわせ
対戦・協力: [ ] rack 同時ビリヤード / [ ] treads 3D 戦車戦 / [ ] rampart 対戦タワーディフェンス / [ ] galley 協力キッチン（coop）
[ ] medley 小さな競技の連戦 / [ ] gulp 食べて大きくなる / [ ] riposte 剣の一騎打ち / [ ] ascend 登り競争 / [ ] decoy 人混みに紛れる / [ ] gallop 障害競馬
## そのあと
[ ] 間伐（新作と重なる古い平面のゲームを外す。候補 putt strike hoop flipper tank ridge lane metro swarm bastion siege apex cue）
[ ] 入口（新着の棚・本数・README） [ ] 全ゲーム起動 [ ] オンライン 2 画面 [ ] 公開確認 [ ] 報告 [ ] 予定「Arcade 新作の続き」を削除


## 進み具合（この節を最新とする）
手順：`<id>.js` を書く → `build.py` の S に足す → `build.py <id>` → `w.js` / `again.js`（対戦は `sim.js`）→ `as.js <id>` → `reg.py` の NEW（または `reg_more.py`）に足して `reg.py` → `pub.sh "文"` → `save.sh "<ids>"`。ソースは `tools/src/`。
- [x] 1 組目 公開済み：dimple tenpin swish tilt gravel haul shaft junction（103 → 111 本）
- [x] 2 組目 公開済み：onslaught colossus abyss pinfall sluice silho（117 本）
- [x] 3 組目 公開済み：rack treads rampart galley medley（122 本）
- [x] 4 組目 公開済み：gulp riposte ascend decoy gallop（127 本）
- [x] 間伐 14 本（113 本）
- [x] 全起動（113 本）、2 台対戦（新作 10 本）、開始→決着→もう一度、公開サイトの照合：完了

## 新作 13 本と大会・アバターの追加（完了）
- 公開済み：caddy claim breach flock scram spike haunt spire bank tactic horde tempo sling。volley・beat・swing は置きかえ。計 123 本
- 土台：shared/avatar.js（着せかえ）、shared/cup.js（大会）、versus.js のリプレイ、net.js のスタンプ、ホームの実績
- 残りの作業なし
