/*{"n":"Buzz","g":"早押しクイズ","d":"4 人同時の 4 択クイズ。早く正しく答えるほど高得点。ここぞで「2 倍」。","v":1,"libs":["human","cute"],"css":".board{aspect-ratio:3/4.6}"}*/
/* 問題は番号だけを送る。選択肢の並びは S.o。答えの順位と速さで点が決まる */
const Q=`いきもの|パンダがおもに食べるのは？|ささ・たけ|どんぐり|さかな|にんじん
いきもの|足が 8 本ある生きものは？|クモ|アリ|チョウ|カブトムシ
いきもの|いちばん首が長い動物は？|キリン|ラクダ|ダチョウ|ウマ
いきもの|コウモリはどのなかま？|ほ乳類|鳥類|は虫類|両生類
いきもの|イルカはどのなかま？|ほ乳類|魚類|両生類|鳥類
いきもの|オタマジャクシが育つと？|カエル|トカゲ|ヤモリ|ドジョウ
いきもの|いちばん大きな動物は？|シロナガスクジラ|アフリカゾウ|キリン|ジンベエザメ
いきもの|コアラのふるさとは？|オーストラリア|ブラジル|インド|カナダ
いきもの|おなかの袋で子を育てるのは？|カンガルー|キツネ|リス|シマウマ
いきもの|タコの心臓はいくつ？|3 つ|1 つ|2 つ|8 つ
いきもの|昆虫の足は何本？|6 本|4 本|8 本|10 本
いきもの|陸でいちばん速く走る動物は？|チーター|ライオン|ウマ|ダチョウ
いきもの|カメレオンが変えるのは？|体の色|体の重さ|足の数|鳴き声
いきもの|サケが卵をうむ場所は？|川|深い海|砂浜|みなと
いきもの|ミツバチが集めるのは？|花のみつ|木の実|小石|くもの糸
いきもの|ホタルが光るのは体のどこ？|おなかの先|頭|羽|足
いきもの|フラミンゴの羽の色のもとは？|食べもの|日光|寒さ|年れい
いきもの|「海のギャング」と呼ばれる魚は？|ウツボ|タイ|サンマ|フグ
いきもの|ラクダのこぶの中身は？|脂肪|水|骨|空気
いきもの|冬眠する動物は？|ヤマネ|シカ|ウサギ|サル
いきもの|ヒトデの多くは腕が何本？|5 本|3 本|8 本|10 本
いきもの|カバの赤い「汗」の役目は？|日焼けを防ぐ|敵をおどす|仲間を呼ぶ|体を温める
いきもの|夜に花がひらくのは？|月下美人|アサガオ|ヒマワリ|タンポポ
いきもの|葉が落ちない木は？|マツ|イチョウ|サクラ|カエデ
いきもの|ドングリがなる木は？|コナラ|スギ|ウメ|ヤナギ
たべもの|とうふの原料は？|大豆|米|小麦|とうもろこし
たべもの|チーズの原料は？|乳|たまご|大豆|小麦
たべもの|ポップコーンのもとは？|とうもろこし|米|大豆|じゃがいも
たべもの|チョコレートの原料は？|カカオ豆|コーヒー豆|あずき|くるみ
たべもの|うどんのおもな原料は？|小麦粉|そば粉|米粉|かたくり粉
たべもの|おもちのもとになる米は？|もち米|うるち米|古代米|玄米
たべもの|かまぼこの原料は？|魚|とり肉|豆|いも
たべもの|梅干しで酸っぱさのもとは？|クエン酸|炭酸|塩酸|乳酸
たべもの|パエリアはどこの国の料理？|スペイン|イタリア|ギリシャ|ドイツ
たべもの|ピザが生まれた国は？|イタリア|フランス|アメリカ|スペイン
たべもの|キムチで有名な国は？|韓国|タイ|ベトナム|モンゴル
たべもの|トムヤムクンはどこの料理？|タイ|インド|中国|フィリピン
たべもの|「畑の肉」と呼ばれるのは？|大豆|かぼちゃ|なす|ごぼう
たべもの|土の中で育つ野菜は？|ごぼう|なす|きゅうり|ピーマン
たべもの|しょうゆの原料でないものは？|りんご|大豆|小麦|塩
たべもの|イクラは何の卵？|サケ|タラ|ニシン|チョウザメ
たべもの|たらこは何の卵？|スケトウダラ|サケ|マグロ|トビウオ
たべもの|かずのこは何の卵？|ニシン|サバ|タイ|アジ
たべもの|抹茶のもとになるのは？|茶の葉|よもぎ|ほうれん草|桑の葉
たべもの|八丁みそで有名な県は？|愛知県|宮城県|長野県|熊本県
たべもの|さぬきうどんで有名な県は？|香川県|秋田県|群馬県|長崎県
たべもの|きりたんぽはどこの郷土料理？|秋田県|高知県|石川県|宮崎県
たべもの|冬至に食べるならわしがあるのは？|かぼちゃ|すいか|たけのこ|うなぎ
たべもの|1 月 7 日に食べるのは？|七草がゆ|ちらしずし|かしわもち|月見だんご
にほん|日本でいちばん高い山は？|富士山|北岳|槍ヶ岳|立山
にほん|日本でいちばん長い川は？|信濃川|利根川|石狩川|淀川
にほん|日本でいちばん大きな湖は？|琵琶湖|霞ヶ浦|サロマ湖|猪苗代湖
にほん|日本でいちばん深い湖は？|田沢湖|琵琶湖|十和田湖|芦ノ湖
にほん|都道府県はぜんぶでいくつ？|47|45|48|50
にほん|いちばん面積が大きい都道府県は？|北海道|岩手県|長野県|新潟県
にほん|いちばん面積が小さい都道府県は？|香川県|大阪府|東京都|沖縄県
にほん|金閣寺があるのは？|京都|奈良|鎌倉|金沢
にほん|姫路城があるのは？|兵庫県|岡山県|広島県|滋賀県
にほん|厳島神社があるのは？|広島県|山口県|島根県|福岡県
にほん|出雲大社があるのは？|島根県|三重県|鳥取県|奈良県
にほん|海に面していない県は？|長野県|静岡県|三重県|富山県
にほん|りんごの収穫量 1 位の県は？|青森県|長野県|山形県|岩手県
にほん|阿波おどりで有名な県は？|徳島県|高知県|香川県|愛媛県
にほん|ねぶた祭で有名な市は？|青森市|仙台市|盛岡市|札幌市
にほん|砂丘で有名な県は？|鳥取県|石川県|福井県|千葉県
にほん|縄文杉がある島は？|屋久島|佐渡島|淡路島|小豆島
にほん|「五十円玉」にえがかれた花は？|菊|桜|梅|ゆり
にほん|百円玉にえがかれた花は？|桜|菊|ばら|ひまわり
にほん|十円玉にえがかれた建物は？|平等院鳳凰堂|金閣寺|法隆寺|東大寺
にほん|日本の国の鳥は？|キジ|ツル|トキ|ウグイス
にほん|日本で最初の年号は？|大化|明治|平成|和銅
にほん|五月五日は何の日？|こどもの日|みどりの日|海の日|文化の日
にほん|節分にまくのは？|豆|塩|米|花びら
にほん|七夕は何月何日？|7 月 7 日|3 月 3 日|5 月 5 日|9 月 9 日
せかい|世界でいちばん高い山は？|エベレスト|キリマンジャロ|K2|モンブラン
せかい|いちばん広い海は？|太平洋|大西洋|インド洋|北極海
せかい|いちばん面積が大きい国は？|ロシア|カナダ|中国|アメリカ
せかい|いちばん面積が小さい国は？|バチカン市国|モナコ|ツバル|サンマリノ
せかい|フランスの首都は？|パリ|リヨン|ニース|マルセイユ
せかい|オーストラリアの首都は？|キャンベラ|シドニー|メルボルン|パース
せかい|カナダの首都は？|オタワ|トロント|バンクーバー|モントリオール
せかい|ブラジルの首都は？|ブラジリア|リオデジャネイロ|サンパウロ|サルバドール
せかい|スウェーデンの首都は？|ストックホルム|オスロ|ヘルシンキ|コペンハーゲン
せかい|エジプトの首都は？|カイロ|ナイロビ|チュニス|ドバイ
せかい|ピラミッドで有名な国は？|エジプト|インド|トルコ|ペルー
せかい|マチュピチュがある国は？|ペルー|メキシコ|チリ|ブラジル
せかい|自由の女神がある都市は？|ニューヨーク|シカゴ|ボストン|ロサンゼルス
せかい|ピサの斜塔がある国は？|イタリア|スペイン|フランス|ポルトガル
せかい|タージ・マハルがある国は？|インド|イラン|トルコ|タイ
せかい|万里の長城がある国は？|中国|モンゴル|韓国|ベトナム
せかい|「ありがとう」が「グラシアス」の言語は？|スペイン語|イタリア語|ドイツ語|フランス語
せかい|「ありがとう」が「ダンケ」の言語は？|ドイツ語|オランダ語|ロシア語|フランス語
せかい|オランダを代表する花は？|チューリップ|ばら|ひまわり|すずらん
せかい|サハラ砂漠がある大陸は？|アフリカ|アジア|南アメリカ|オーストラリア
せかい|赤道が通る国は？|ケニア|日本|エジプト|スペイン
かがく|太陽にいちばん近い惑星は？|水星|金星|地球|火星
かがく|いちばん大きな惑星は？|木星|土星|海王星|地球
かがく|大きな輪で有名な惑星は？|土星|火星|金星|水星
かがく|月は何のまわりを回る？|地球|太陽|火星|金星
かがく|水がこおる温度は？|0 度|4 度|10 度|-10 度
かがく|1 気圧で水がふっとうする温度は？|100 度|80 度|120 度|90 度
かがく|虹はふつう何色といわれる？|7 色|5 色|6 色|9 色
かがく|植物が光で養分を作るはたらきは？|光合成|呼吸|蒸散|発酵
かがく|空気にいちばん多い気体は？|ちっ素|酸素|二酸化炭素|水素
かがく|いちばん軽い気体は？|水素|ヘリウム|酸素|ちっ素
かがく|ダイヤモンドは何でできている？|炭素|鉄|ガラス|塩
かがく|磁石につくのは？|鉄|アルミ|銅|金
かがく|音が伝わらないのは？|真空|水中|鉄の中|空気中
かがく|人の体でいちばん大きな骨は？|太ももの骨|背骨|すねの骨|うでの骨
かがく|血液を送り出すのは？|心臓|肺|胃|肝臓
かがく|大人の歯は、親知らずを入れて何本？|32 本|28 本|24 本|36 本
かがく|地震の大きさ（規模）を表すのは？|マグニチュード|ヘクトパスカル|デシベル|ルクス
かがく|気圧の単位は？|ヘクトパスカル|ワット|ボルト|グラム
かがく|満月から次の満月まではおよそ？|30 日|7 日|15 日|60 日
かがく|昼と夜の長さがほぼ同じ日は？|春分の日|夏至|冬至|立春
かがく|海の水がしょっぱいのは何のため？|塩分|砂糖|酢|石けん
かがく|北極星があるのはどの方角？|北|南|東|西
くらし|1 ダースは何個？|12 個|10 個|20 個|24 個
くらし|1 日は何時間？|24 時間|12 時間|20 時間|36 時間
くらし|うるう年の 2 月は何日まで？|29 日|28 日|30 日|31 日
くらし|信号で「すすめ」は？|青|赤|黄|白
くらし|警察を呼ぶ電話番号は？|110|119|104|177
くらし|救急車を呼ぶ電話番号は？|119|110|117|171
くらし|1 キロメートルは何メートル？|1000|100|500|10000
くらし|三角形の角をぜんぶ足すと？|180 度|90 度|360 度|270 度
くらし|サイコロの向かい合う面を足すと？|7|6|8|9
くらし|サイコロの目をぜんぶ足すと？|21|18|24|36
くらし|トランプはジョーカーをのぞいて何枚？|52 枚|48 枚|50 枚|54 枚
くらし|ピアノの鍵盤はふつう何鍵？|88|76|61|100
くらし|ギターの弦はふつう何本？|6 本|4 本|5 本|8 本
くらし|バイオリンの弦は何本？|4 本|3 本|6 本|5 本
くらし|消しゴムで消せるのは？|えんぴつ|油性ペン|ボールペン|絵の具
くらし|将棋で「金」になれない駒は？|王将|歩|香車|桂馬
くらし|将棋盤のますの数は？|81|64|100|361
くらし|オリンピックの輪はいくつ？|5 つ|4 つ|6 つ|7 つ
くらし|還暦は何さいのお祝い？|60 さい|50 さい|70 さい|80 さい
くらし|結婚 25 年を祝うのは？|銀婚式|金婚式|真珠婚式|木婚式
くらし|正方形を対角線で切るとできるのは？|直角二等辺三角形|正三角形|長方形|台形
スポーツ|サッカーは 1 チーム何人？|11 人|9 人|10 人|12 人
スポーツ|野球は守るとき何人？|9 人|8 人|10 人|11 人
スポーツ|バスケットボールは 1 チーム何人？|5 人|6 人|7 人|4 人
スポーツ|6 人制でおなじみの競技は？|バレーボール|野球|サッカー|ラグビー
スポーツ|15 人制で有名な競技は？|ラグビー|サッカー|ハンドボール|ホッケー
スポーツ|フルマラソンの距離はおよそ？|42.195 km|40 km|50 km|21 km
スポーツ|ボウリングのピンは何本？|10 本|9 本|12 本|15 本
スポーツ|3 回続けてストライクを何という？|ターキー|イーグル|ダック|ホーク
スポーツ|ゴルフで規定より 1 打少ないのは？|バーディー|ボギー|イーグル|パー
スポーツ|テニスで 0 点は何という？|ラブ|ゼロ|ナッシング|スタート
スポーツ|「一本」「技あり」がある競技は？|柔道|相撲|レスリング|ボクシング
スポーツ|相撲で最高の位は？|横綱|大関|関脇|小結
スポーツ|バドミントンで打つものは？|シャトル|パック|ボール|ディスク
スポーツ|アイスホッケーで打つものは？|パック|シャトル|ボール|ストーン
スポーツ|カーリングで氷をこする道具は？|ブラシ|スティック|パドル|ラケット
スポーツ|近代オリンピックの第 1 回の都市は？|アテネ|パリ|ロンドン|ローマ
ことば|「猿も木から」どうする？|落ちる|登る|飛ぶ|降りる
ことば|「猫に」何？|小判|真珠|金棒|念仏
ことば|「豚に」何？|真珠|小判|念仏|かつおぶし
ことば|「鬼に」何？|金棒|小判|真珠|豆
ことば|「馬の耳に」何？|念仏|風|小判|水
ことば|「石の上にも」何年？|三年|一年|十年|百年
ことば|「二階から」何？|目薬|ぼたもち|雨|階段
ことば|「棚から」何？|ぼたもち|目薬|小判|皿
ことば|「花より」何？|団子|月|実|酒
ことば|「七転び」何？|八起き|七起き|九起き|十起き
ことば|「早起きは」何文の徳？|三文|一文|五文|百文
ことば|「塵も積もれば」何となる？|山|川|雪|海
ことば|「急がば」どうする？|回れ|走れ|止まれ|休め
ことば|「井の中の」何？|蛙|魚|亀|鯉
ことば|「虎の威を借る」のは？|狐|狸|猫|狼
ことば|「海老で」何を釣る？|鯛|鮪|鯨|鮒
ことば|「能ある鷹は」何を隠す？|爪|羽|目|くちばし
ことば|魚へんに「弱」と書くと？|いわし|さば|あじ|たら
ことば|魚へんに「春」と書くと？|さわら|さけ|ふぐ|いか
ことば|「向日葵」の読みは？|ひまわり|あさがお|たんぽぽ|つばき
ことば|「海月」の読みは？|くらげ|ひとで|うに|かに
ことば|「土筆」の読みは？|つくし|わらび|ぜんまい|よもぎ
ことば|「師走」は何月？|12 月|1 月|10 月|11 月
ことば|「弥生」は何月？|3 月|4 月|5 月|2 月
ことば|「りんご」を英語で？|apple|orange|peach|grape
ことば|「木曜日」を英語で？|Thursday|Tuesday|Saturday|Friday
ことば|「図書館」を英語で？|library|museum|hospital|station`.split('\n').map(l=>l.split('|')).filter(q=>q.length===6&&q[1].length<27);
/* 計算の問題は、その場で作る */
const N=10,CAT={いきもの:'#36b45c',たべもの:'#ff8a2e',にほん:'#f0445a',せかい:'#2f8bff',かがく:'#8a5cf0',くらし:'#12b0b0',スポーツ:'#f0621f',ことば:'#e04a9a',けいさん:'#5a6cff'},CB=['#ff5a6e','#3f8fff','#ffb21f','#3cc466'];
const qq=v=>{if(v<1000)return Q[v];const k=(v/1000|0),a=k%100,b=(k/100|0)%100,c=(k/10000|0)%10,ans=c===0?a+b:c===1?a*b:a*10-b;return['けいさん',c===0?a+' + '+b+' は？':c===1?a+' × '+b+' は？':a*10+' − '+b+' は？',''+ans,''+(ans+(v%3?10:-10)),''+(ans+(v%2?1:-1)*(1+v%4)),''+(ans+(v%5>2?-2:12)+(v%4===2?1:0))]};
const LEN=1.15,cl=(v,a,b)=>v<a?a:v>b?b:v;let LOC=false;
const rects=(w,h,s)=>{const H=LOC?h/2:h,y0=LOC?H*.42:H*.6,g=8,bw=(w-g*3)/2,bh=(H-y0-g*(LOC?4.5:3))/2;return[0,1,2,3].map(i=>[g+(i%2)*(bw+g),y0+g+(i>>1)*(bh+g),bw,bh])};
const hit=t=>{let x=t.x0,y=t.y0;const h=t.H;if(LOC){if(t.w===0)y-=h/2;else{x=t.W-x;y=h/2-y}}const R=rects(t.W,h);for(let i=0;i<4;i++){const r=R[i];if(x>r[0]&&x<r[0]+r[2]&&y>r[1]&&y<r[1]+r[3])return i}return-1};
Versus.run({id:'quiz',title:'Buzz',min:2,max:4,cpuDef:3,cpuFill:true,ui:{touch:{down(t,I){const k=hit(t);if(k>=0){I.k=k;I.c++}}},btns:[['2 倍に賭ける','答える前に・1 試合 2 回']],keys(k,on,I){const i='1234'.indexOf(k);if(on&&i>=0&&k){I.k=i;I.c++;return 1}}},
 lead:'全 10 問の 4 択。みんな同時に答える。早く正しいほど点が高い。',
 help:[['答える','下の 4 つから 1 つを押す。押し直しはできない'],['点','正解で 100 点。速いほど最大 60 点、いちばん乗りは 40 点の上のせ'],['まちがい','30 点へる。わからなければ、押さずに待つのも手'],['2 倍に賭ける','答える前に押す。当たれば 2 倍、はずすと 100 点へる。2 回まで'],['最後の問題','点がすべて 2 倍になる']],
 init(n,o,rnd){const r=rnd||Math.random,cs=Object.keys(CAT).slice(0,8).sort(()=>r()-.5),us=new Set,L=[];for(let i=0;i<N;i++){if(i===4||i===7){const c=Math.floor(r()*3),a=c===1?3+Math.floor(r()*15):c===0?11+Math.floor(r()*80):11+Math.floor(r()*80),b=c===1?3+Math.floor(r()*7):12+Math.floor(r()*80);L.push((c*10000+b*100+a)*1000+Math.floor(r()*1000));continue}const P=Q.map((q,j)=>j).filter(j=>!us.has(j)&&Q[j][0]===cs[i%8]);const j=P[Math.floor(r()*P.length)];us.add(j);L.push(j)}
  const S={p:[],tt:0,L,q:0,st:0,t:0,o:[0,1,2,3],ord:0,msg:'',msgT:0};S.o.sort(()=>r()-.5);for(let i=0;i<n;i++)S.p.push({s:0,a:-1,at:0,rk:0,d:0,dl:2,g:0,ok:0,n:0});return S},
 step(S,ins,dt,fx){S.tt+=dt;S.t+=dt;if(S.msgT>0)S.msgT-=dt;const F=S.q===N-1?2:1;
  if(S.st===0){S.p.forEach((p,i)=>{p.lc=(ins[i]||{}).c||0});if(S.t>LEN+(F>1?.7:0)){S.st=1;S.t=0;fx('q')}return}
  if(S.st===1){const ln=qq(S.L[S.q])[1].length/14;S.p.forEach((p,i)=>{const I=ins[i]||{};if(p.lc==null)p.lc=I.c||0;if((I.c||0)<=p.lc)return;p.lc=I.c;if(p.a>=0)return;const isBtn=I.a===1;if(isBtn){if(!p.d&&p.dl>0){p.d=1;p.dl--;p.n++;fx('dbl')}return}
     p.a=I.k|0;p.at=Math.round(Math.max(0,S.t-Versus.lag(S,I))*100)/100;fx('in')});
   const all=S.p.every(p=>p.a>=0);if(all&&S.t>.4||S.t>9){S.st=2;S.t=0;const R=S.p.filter(p=>p.a>=0&&S.o[p.a]===0).sort((a,b)=>a.at-b.at);S.p.forEach(p=>{const ok=p.a>=0&&S.o[p.a]===0;p.ok=p.a<0?0:ok?1:-1;p.rk=ok?R.indexOf(p)+1:0;let g=0;if(ok){g=100+Math.round(60*cl(1-(p.at-.6-ln*.5)/7,0,1))+(p.rk===1&&S.p.length>1?40:0);if(p.d)g*=2;p.w=(p.w||0)+1}else if(p.a>=0||p.d)g=p.d?-100:-30;p.g=g*F;p.s=Math.max(0,p.s+p.g)});fx(R.length?'ok':'ng')}return}
  if(S.st===2&&S.t>3){S.q++;if(S.q>=N){S.st=3;S.t=0;return}S.st=0;S.t=0;S.p.forEach(p=>{p.a=-1;p.d=0;p.g=0;p.ok=0;p.rk=0});const a=S.o.slice();for(let j=3;j>0;j--){const k=Math.floor(Math.random()*(j+1));[a[j],a[k]]=[a[k],a[j]]}S.o=a;if(S.q===N-1){S.msg='最後の問題　点は 2 倍';S.msgT=1.8;fx('last')}}},
 cpu(S,i,lv,rnd,k=3){const p=S.p[i],m=p._c||(Object.defineProperty(p,'_c',{value:{c:0,q:-1},enumerable:false}),p._c);const o={k:0,c:m.c,a:0,x:0,y:0,p:0};if(S.st!==1)return o;if(m.q!==S.q){m.q=S.q;const ok=rnd()<[.34,.42,.5,.58,.67,.76,.85,.93][k];m.a=ok?S.o.indexOf(0):S.o.indexOf(1+Math.floor(rnd()*3));m.t=[5.6,5,4.4,3.8,3.3,2.8,2.4,2][k]+rnd()*2.2-.6;m.bet=ok&&rnd()<.28||!ok&&rnd()<.08}if(m.bet&&S.t>m.t*.5&&p.dl>0&&!p.d){m.bet=0;m.c++;return{k:0,c:m.c,a:1,x:0,y:0,p:0}}if(S.t>m.t&&p.a<0){m.c++;o.c=m.c;o.k=m.a}return o},
 steady:1,even:1,score:(S,i)=>''+S.p[i].s,result(S){if(S.st<3)return null;const R=S.p.map((p,i)=>i).sort((a,b)=>S.p[b].s-S.p[a].s);return{rank:R,draw:S.p[R[0]].s===S.p[R[1]].s,text:S.p.map(p=>(p.w||0)+' 問').join('・')+' 正解'}},
 sfx:{q(){Kit.tone(880,.09,'triangle',.06);Kit.tone(1318,.16,'triangle',.06,0,.09)},in(){Kit.tone(1180,.06,'square',.03);Kit.buzz(10)},dbl(){[0,4,7,12].forEach((n,i)=>Kit.tone(440*Math.pow(2,n/12),.1,'square',.03,0,i*.05))},ok(){Kit.tone(784,.16,'sine',.08);Kit.tone(1046,.4,'sine',.08,0,.15)},ng(){Kit.tone(180,.4,'sawtooth',.05)},last(){[0,3,7].forEach((n,i)=>Kit.tone(330*Math.pow(2,n/12),.25,'triangle',.06,0,i*.12))}},
 stage:{toon:1,free:true,fov:34,far:60,noFloor:1,shadow:9,exposure:1.2,sky:['#5a36c8','#a45cf0','#ff9ad0']},
 scene(K){const T=K.T,S3=K.scene,H=Human,PI=Math.PI,add=(g,m,x,y,z)=>{const q=K.mesh(g,m,true,true);q.position.set(x,y,z);S3.add(q);return q};
  const fl=add(new T.CylinderGeometry(6.4,6.8,.5,48),K.std('#ffd34a',.6),0,-.25,0),f2=add(new T.CylinderGeometry(5.9,5.9,.06,48),K.std('#7a4af0',.6),0,.02,0);for(let i=0;i<12;i++){const a=i/12*PI*2,q=add(new T.CircleGeometry(.34,20),K.std('#a07bff',.6),Math.cos(a)*5.2,.056,Math.sin(a)*5.2);q.rotation.x=-PI/2}
  const wall=add(new T.CylinderGeometry(7.6,7.6,7,40,1,true,PI*.62,PI*.76),new T.MeshStandardMaterial({color:'#ff7ac0',side:T.DoubleSide,roughness:.8}),0,3,0);wall.receiveShadow=false;const bul=[];for(let r=0;r<4;r++)for(let i=0;i<13;i++){const a=PI*1.0+(i-6)*.155,m=new T.MeshBasicMaterial({color:'#fff'}),q=new T.Mesh(new T.SphereGeometry(.13,10,8),m);q.position.set(Math.sin(a)*7.35,1.2+r*1.3,Math.cos(a)*7.35);S3.add(q);bul.push([m,i+r])}
  const bigQ=new T.Group();bigQ.add(new T.Mesh(new T.PlaneGeometry(3,3),new T.MeshBasicMaterial({map:K.tex(256,256,(c)=>{c.font='900 230px "Arial Rounded MT Bold",system-ui';c.textAlign='center';c.lineJoin='round';c.lineWidth=30;c.strokeStyle='#5a2a9a';c.strokeText('?',128,212);c.fillStyle='#ffe24a';c.fillText('?',128,212)}),transparent:true})));bigQ.position.set(0,3.9,-4.8);S3.add(bigQ);
  const st=[];const X=[[-.95,.95],[-1.55,0,1.55],[-2.25,-.75,.75,2.25]];const tag=()=>{const cv=document.createElement('canvas');cv.width=cv.height=128;const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;return{c:cv.getContext('2d'),t,k:''}};
  const mk=i=>{const col=Versus.COLORS[i],g=new T.Group();S3.add(g);const d=K.slab(1.18,.62,1.0,.14,K.std(col,.5),.05);d.position.y=0;g.add(d);const tp=K.slab(1.3,.74,.1,.12,K.std('#ffffff',.4),.03);tp.position.y=1.0;g.add(tp);const tg=tag(),pl=new T.Mesh(new T.PlaneGeometry(.86,.86),new T.MeshBasicMaterial({map:tg.t,transparent:true}));pl.position.set(0,.54,.38);g.add(pl);const bt=K.mesh(new T.CylinderGeometry(.16,.19,.12,24),K.std('#ff3a5a',.35));bt.position.set(0,1.14,.08);g.add(bt);const h=H.make(K,H.look(i*2+1,{kit:{shirt:col},scale:1.12}));return{g,h,tg,bt,ok:0,a:-1}};
  let lt=0;return(S,me,dt,names,local)=>{LOC=local;lt+=dt;const n=S.p.length;while(st.length<n)st.push(mk(st.length));st.forEach((q,i)=>{const on=i<n;q.g.visible=q.h.g.visible=on;if(!on)return;const p=S.p[i],x=X[n-2][i],z=-Math.abs(x)*.0;q.g.position.set(x,0,z);q.g.rotation.y=-x*.06;q.h.g.position.set(x,.05,z-.62);H.seat(K,q.h,i);q.h.run(dt,0,0,0);
     if(p.a!==q.a){if(p.a>=0){q.bt.scale.y=.4;q.h.act(H.M.pump||H.M.joy,{sp:2.2})}q.a=p.a}q.bt.scale.y+=(1-q.bt.scale.y)*Math.min(1,dt*6);const r=S.st===2?p.ok:0;if(r!==q.ok){q.ok=r;if(r>0){q.h.act(H.M.joy);K.burst(x,2.6,z,Versus.COLORS[i],18,4)}else if(r<0)q.h.act(H.M.sad)}q.h.update(dt);
     const show=S.st===2?(p.a<0?'－':(p.g>0?'+':'')+p.g):p.a>=0?'OK':p.d?'×2':'';const key=show+S.st;if(key!==q.tg.k){q.tg.k=key;const c=q.tg.c;c.clearRect(0,0,128,128);c.textAlign='center';c.font='900 '+(show.length>3?46:62)+'px "Arial Rounded MT Bold",system-ui';c.lineJoin='round';c.lineWidth=12;c.strokeStyle='rgba(30,20,60,.7)';c.strokeText(show,64,86);c.fillStyle=p.ok<0&&S.st===2?'#ffd0d8':'#fff';c.fillText(show,64,86);q.tg.t.needsUpdate=true}});
    bul.forEach(([m,k])=>m.color.set((k+Math.floor(lt*4))%3?'#ffd9ee':S.st===2?'#fff06a':'#ffb03a'));bigQ.rotation.y=Math.sin(lt*1.4)*.4;bigQ.position.y=3.9+Math.sin(lt*2)*.12;
    const as=K.cam.aspect||.7,wd=(n===4?3.2:n===3?2.6:2.1),D=Math.max(8.4,wd/Math.tan(17*PI/180)/as*.98);K.setCam(Math.sin(lt*.3)*.4,2.5,D,0,-.2-(D-8)*.06,0);K.sunAt(0,1,0)}},
 overlay(c,S,me,w,h,names){if(S.ph==='count'||S.st===3)return;const q=qq(S.L[S.q]),col=CAT[q[0]]||'#5a6cff',fnt=(s)=>'800 '+s+'px "Hiragino Maru Gothic ProN","Hiragino Sans",-apple-system,system-ui';
  const wrap=(t,x,y,mw,s,cc)=>{c.font=fnt(s);let L=[''];for(const ch of t){const a=L[L.length-1]+ch;if(c.measureText(a).width>mw)L.push(ch);else L[L.length-1]=a}c.fillStyle=cc;c.textAlign='left';if(L.length===1)L=[t.length?L[0]:''];const F=q[1];c.font=fnt(s);L.forEach((l,i)=>c.fillText(l,x,y+i*s*1.35));return L.length};
  const half=(seat,rot)=>{const H=LOC?h/2:h,p=S.p[seat];c.save();if(LOC){if(rot){c.translate(w,h/2);c.rotate(Math.PI)}else c.translate(0,h/2);c.fillStyle=rot?'#ffe3ea':'#e2eeff';c.fillRect(0,0,w,H)}
   /* 問題文 */const qy=LOC?8:10,qh=LOC?H*.42-14:Math.max(74,h*.15);c.fillStyle='rgba(255,255,255,.96)';c.shadowColor='rgba(30,10,70,.35)';c.shadowBlur=10;c.shadowOffsetY=3;c.beginPath();c.roundRect(8,qy,w-16,qh,16);c.fill();c.shadowColor='transparent';c.fillStyle=col;c.beginPath();c.roundRect(16,qy+8,86,20,10);c.fill();c.fillStyle='#fff';c.font=fnt(12);c.textAlign='center';c.fillText(q[0],59,qy+22.5);c.fillStyle='#8a86a0';c.textAlign='right';c.fillText((S.q+1)+' / '+N+(S.q===N-1?'　点 2 倍':''),w-20,qy+22.5);
   if(S.st>0){const s=w<340?16:Math.min(20,(w-44)/16),k=S.st===2?99:Math.ceil(S.t*18);wrap(q[1].slice(0,k),20,qy+34+s,w-40,s,'#2a2440')}else{c.fillStyle='#2a2440';c.font=fnt(20);c.textAlign='center';c.fillText('第 '+(S.q+1)+' 問',w/2,qy+qh/2+16)}
   if(S.st===1){const v=1-S.t/9;c.fillStyle='rgba(40,20,80,.14)';c.fillRect(20,qy+qh-9,w-40,4);c.fillStyle=v<.3?'#ff4a6a':col;c.fillRect(20,qy+qh-9,(w-40)*Math.max(0,v),4)}
   /* 選択肢 */if(S.st>0)rects(w,h).forEach((r,i)=>{const j=S.o[i],mine=p.a===i,rv=S.st===2,a=S.st===1?Math.min(1,S.t*5-i*.25):1;if(a<=0)return;c.globalAlpha=a*(rv&&j!==0&&!mine?.42:p.a>=0&&!mine&&!rv?.55:1);const dn=mine?3:0;c.fillStyle='rgba(20,10,50,.35)';c.beginPath();c.roundRect(r[0],r[1]+5,r[2],r[3],16);c.fill();c.fillStyle=rv&&j===0?'#22b455':CB[i];c.beginPath();c.roundRect(r[0],r[1]+dn,r[2],r[3],16);c.fill();if(mine||rv&&j===0){c.lineWidth=4;c.strokeStyle='#fff';c.stroke()}let t=q[2+j],s=Math.min(22,r[3]*.4);c.font=fnt(s);while(c.measureText(t).width>r[2]-22&&s>10){s-=1;c.font=fnt(s)}c.fillStyle='#fff';c.textAlign='center';c.fillText(t,r[0]+r[2]/2,r[1]+dn+r[3]/2+s*.36);
     if(rv){const who=S.p.map((q,k)=>q.a===i?k:-1).filter(k=>k>=0);who.forEach((k,z)=>{c.fillStyle='#fff';c.beginPath();c.arc(r[0]+14+z*18,r[1]+6,9,0,7);c.fill();c.fillStyle=Versus.COLORS[k];c.beginPath();c.arc(r[0]+14+z*18,r[1]+6,6.5,0,7);c.fill()});if(j===0||mine){c.fillStyle='#fff';c.font=fnt(22);c.fillText(j===0?'○':'×',r[0]+r[2]-18,r[1]+22)}}c.globalAlpha=1});
   if(p.d&&S.st===1&&p.a<0){c.fillStyle='#ffe24a';c.strokeStyle='#5a2a9a';c.lineWidth=5;c.font=fnt(16);c.textAlign='right';c.strokeText('2 倍に挑戦中',w-16,(LOC?H*.42:H*.6)-2);c.fillText('2 倍に挑戦中',w-16,(LOC?H*.42:H*.6)-2)}c.restore()};
  if(LOC){half(0,0);half(1,1);c.fillStyle='#fff';c.fillRect(0,h/2-2,w,4)}else half(me,0)}});
