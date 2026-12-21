# Arcade

スマートフォン向けのミニゲーム 162 本を集めたゲーム集です。ビルド不要の静的サイトで、GitHub Pages でそのまま動きます。

## 遊び方

- `index.html` がホーム画面です。アイコンをタップするとゲームが開きます。
- 記録（ベストスコア・遊んだ回数・お気に入り）は、その端末のブラウザ（localStorage）に保存されます。端末をまたいだ同期はありません。

## みんなで遊ぶ（別々の端末で同時プレイ）

対応ゲーム（73 本）では、ヘッダーの「みんなで」から別々の端末で一緒に遊べます。アカウントや登録は要りません。

1. 1 台目で同じゲームを開き、「みんなで」→ 名前を入れて「部屋を作る」。4 文字のコードが出ます。
2. 2 台目以降も同じ Arcade のリンクを開き、同じゲームの「みんなで」→ コードを入れて「入る」。
3. 全員がそろったら、部屋を作った人が「はじめる」。

ホストが抜けても、残った人のうち一番早く入った人が自動で引き継ぎます。

### しくみ

- `shared/net.js`：部屋・待合室・対局の進め方（ゲームから使う API）。
- `shared/room.js`：端末どうしの通信。PeerJS（WebRTC）で直接つなぎます。相手を探す手伝い（シグナリング）だけ PeerJS の公開サーバー（0.peerjs.com）を使います。
- `shared/vendor/peerjs.min.js`：PeerJS 1.5.5（MIT License）。
- `shared/versus.js`：対戦ゲームの共通エンジン。Push・Puck・Quad・Tag・Grab・Tug・Futsal・Lap・Bow・Shuttle・Pelt などが使う。ホストの端末だけが試合を動かし、ほかの人は入力を送って、届いた状態を少し遅らせてなめらかに描く。
- `shared/duo.js`：既存ゲーム（Volley・Duel・Bumper・Tank・Crown）を同じやり方で「みんなで」に対応させるための小さな道具。
- `shared/link.js`：1 対 1 の直接対戦（Spin・Pitch・Kick）用。打った・投げた・蹴ったなどの「出来事」と、ラケットの位置などの「いまの様子」を送り合う。速い球は受ける側の端末だけで判定して結果を送るので、通信の遅れがあっても打つ・止めるタイミングがずれない。

### 対戦の種類

- **リアルタイム対戦（ホストが動かす）：** Push, Puck, Quad, Tag, Grab, Tug, Futsal, Lap, Bow, Shuttle, Pelt, Volley, Duel, Bumper, Tank, Crown, Rush, Draw, Splat, Coil
- **1 対 1 の打ち合い・投げ合い（受ける側が判定）：** Spin（卓球）, Pitch（野球：投手と打者を表裏で交代）, Kick（PK 戦：キッカーとキーパーを交代）
- **手番で交互に：** Five, Drop, Flip, Checkers, Boxes, Pairs, Cue, Yacht, Curl, Salvo
- **スコア勝負（同じ条件でそれぞれ遊ぶ）：** Carrom, Dart, Arrow, Skee, Swat, Gallery, Fairway, Putt, Strike, Hoop, Herd, Mirror, Halve, Scope, Hook, Rotor, Wreck, Pass, Cake, Bead, Soap, Nail, Dress, Skate, Ribbon, Scoop, Canter ほか

### つながらないとき

- 学校・会社の Wi-Fi など、通信が制限されたネットワークではつながらないことがあります。モバイル回線でお試しください。
- いまは STUN（Google・Cloudflare）だけを使っています。一部の携帯回線どうしなど、直接つなげない組み合わせでは中継（TURN）サーバーが必要になります。追加する場合は `shared/room.js` の `peerOpts()` に書き足します。
- 「募集中の部屋」の一覧は、この版では出ません。コードで入ってください。

## 検索エンジンについて

すべてのページに `noindex` を付けているため、Google などの検索結果には載りません（リンクを知っている人だけが開けます）。

## ファイル

- `index.html`：ホーム
- `games/*.html`：各ゲーム
- `shared/apple.css`, `shared/kit.js`：共通の見た目と部品
- `shared/sync.js`：Claude のアーティファクト版でアカウントに記録を写していた部分。この版では何もしません（端末内の保存だけ）。
