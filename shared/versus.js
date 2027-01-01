/* Arcade 対戦ゲームの共通エンジン（GitHub Pages 版で追加）。kit.js・net.js の後に読む。
   ひとりならコンピューターと、「みんなで」なら別々の端末で 2〜4 人が同時に遊べる。
   みんなでのときはホストの端末だけが試合を動かし（live モード）、ほかの人は入力を送って、届いた状態を少し遅らせてなめらかに描く。
   座標はすべて「アリーナ単位」（幅 aw・高さ ah、既定 1×1）。端末の画面の大きさに左右されないので、そのまま送れる。

   Versus.run({
     id, title, genre, min:2, max:4, aw:1, ah:1,
     cpuDef:1,                         ひとりのときの相手の数の既定
     ui:{stick:true, action:'ダッシュ'} | {point:true} | {tap:'引く'}   操作
     netOptions:[{k,label,ch,d}],      みんなでの待合室でホストが選ぶ設定（cpu:true で「空き席を CPU で埋める」を足す）
     help:[[label,text],...],          遊び方
     init(n, opts, rnd) -> S           S.p は人数分の配列
     step(S, inputs, dt, fx)           inputs[i] = {x,y,a,c,px,py,p}（x,y は -1..1 の向き、px,py はアリーナ座標）。fx('名前') で効果音
     cpu(S, i, lv, rnd) -> input
     draw(ctx, S, me, C)               ctx はアリーナ単位に変換済み
     overlay?(ctx, S, me, w, h)        画面座標で描く文字など
     score(S, i) -> '3'                上の欄に出す値
     result(S) -> null | {rank:[席...], text}
     coop:true                          協力プレイ。result は {rank, coop:1, win, title, text}
     rot?(me, n) -> ラジアン           自分が手前に来るように回す
     sfx:{名前:()=>Kit.tone(...)}
     scene?(K, V) -> update(S, me, dt)   3D で描く（stage3d.js の K）。あれば draw の代わりに使う。無い・使えない端末では draw
     stage?:{sky,tilt,pad,...}           Stage3D.make への設定（side:true なら横から見る）
     on3d?:{名前:(S,K,me)=>{}}           効果音と同じ合図で出す粒や揺れ
     nolocal:true                       1 台で 2 人を出さない（手札などをかくすゲーム）
     netMin:2                           別々の端末で始められる人数。min に足りない席は CPU が座る
     replay:true                         決着の瞬間をゆっくり見せる（時間切れで終わるゲームには付けない）
     predict?(S,me,input,dt)             みんなでのとき、自分の分だけ先に動かして見せる
     （trail.js）                         myIn.f / myIn.b があれば入力と一緒に送る。f 指のはじき、b 自分の端末で動かした自分の様子
   })
   ひとり／1 台で 2 人（盤の手前と奥、横から見るゲームは左右に分かれて同時に操作）／みんなで（別々の端末）
*/
(function(){
const COLORS=['#1f8bff','#ff3b5f','#2fcf5b','#ffa51f'];
const r3=v=>Math.round(v*1000)/1000;
function pack(o){if(typeof o==='number')return Number.isInteger(o)?o:r3(o);if(Array.isArray(o))return o.map(pack);if(o&&typeof o==='object'){const r={};for(const k in o)r[k]=pack(o[k]);return r}return o}
function lerp(a,b,k){
  if(typeof a==='number'&&typeof b==='number'){if(Number.isInteger(a)&&Number.isInteger(b))return b;if(Math.abs(b-a)>.3)return b;return a+(b-a)*k}
  if(Array.isArray(a)&&Array.isArray(b)){if(a.length!==b.length)return b;return b.map((v,i)=>lerp(a[i],v,k))}
  if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){const r={};for(const k2 in b)r[k2]=(k2 in a)?lerp(a[k2],b[k2],k):b[k2];return r}
  return b}

/* 通信の遅れ（秒）：離れた端末の人が見ていた時刻と、いまの時刻との差。打つ間合いの判定から引く */const lag=(S,I)=>I&&I.z>0?Math.max(0,Math.min(.35,S.tt-I.z)):0;const V={COLORS,lerp,pack,lag};window.Versus=V;
/* 左手で動き、右手ではらう操作（ui に入れて使う）。置いたままの指でも、止めずに行き来しても拾う。
   入力：x,y 左手の向き / c はらった回数 / k 0 はらい・2 軽く触れた / f {x,y 向き(画面、上が -1), v 速さ 0〜1, w 曲がり -1〜1}
   はらいは動き出しですぐ c が進み、向きと強さはその後 o.live ミリ秒まで追いかけて決まる */
V.swipe=(o={})=>{const cl=(v,a,b)=>v<a?a:v>b?b:v,Z=o.zone==null?.46:o.zone,LV=o.live||90;return{multi:1,touch:{
  down(t,I){const n=performance.now();t.h=[[n,t.x,t.y]];t.all=[[n,t.x,t.y]];t.ax=t.x;t.ay=t.y;t.arm=1;t.pk=0;t.hit=0;t.z=t.x0<t.W*Z?0:1;if(t.z===0){I.x=I.y=0}},
  move(t,I){const n=performance.now(),h=t.h;h.push([n,t.x,t.y]);while(h.length>2&&n-h[0][0]>64)h.shift();const q=h[0],dt=Math.max(16,n-q[0]),vx=(t.x-q[1])/dt,vy=(t.y-q[2])/dt,v=Math.hypot(vx,vy);
    if(t.z===0){const Q=Math.min(t.W,360)*(o.q||.13);let a=(t.x-t.x0)/Q,b=(t.y-t.y0)/Q;const m=Math.hypot(a,b);if(m>1.3){t.x0=t.x-a/m*Q*1.3;t.y0=t.y-b/m*Q*1.3}if(m>1){a/=m;b/=m}I.x=a;I.y=b;return}
    if(v<.14){t.ax=t.x;t.ay=t.y;t.arm=1;t.all=[[n,t.x,t.y]];return}if(!t.arm&&(vx*t.fx+vy*t.fy)/v<-.2&&n-t.ft>50){t.arm=1;t.ax=t.x;t.ay=t.y;t.all=[[n,t.x,t.y]]}t.all.push([n,t.x,t.y]);
    const dx=t.x-t.ax,dy=t.y-t.ay,d=Math.hypot(dx,dy),set=()=>{t.pk=Math.max(t.pk,v);const L=t.all,M=L[L.length>>1],a=M[1]-t.ax,b=M[2]-t.ay,e=t.x-M[1],f=t.y-M[2],w=(a*f-b*e)/((Math.hypot(a,b)*Math.hypot(e,f))||1);I.k=0;I.f={x:Math.round(dx/d*100)/100,y:Math.round(dy/d*100)/100,v:Math.round(cl((t.pk*1000/420-.9)/3.3,.06,1)*100)/100,w:Math.round(cl(w*1.6,-1,1)*100)/100}};
    if(t.arm&&v>.38&&d>Math.min(t.W,400)*(o.th||.07)){t.arm=0;t.ft=n;t.fx=dx/d;t.fy=dy/d;t.pk=0;t.hit=1;set();I.c++}else if(!t.arm&&d>1&&n-t.ft<LV)set()},
  up(t,I){if(t.z===0){I.x=I.y=0;return}if(!t.hit&&performance.now()-t.t0<260&&Math.hypot(t.x-t.x0,t.y-t.y0)<14){I.k=2;I.f={x:0,y:0,v:0,w:0};I.c++}},
  draw(c,t){c.save();if(t.z===0){c.globalAlpha=.5;c.lineWidth=2.5;c.strokeStyle='#fff';c.beginPath();c.arc(t.x0,t.y0,42,0,7);c.stroke();c.fillStyle='#fff';c.beginPath();c.arc(t.x,t.y,17,0,7);c.fill()}else if(t.all&&t.all.length>1){const L=t.all.slice(-12),g=c.createLinearGradient(L[0][1],L[0][2],t.x,t.y);g.addColorStop(0,'rgba(255,225,74,0)');g.addColorStop(1,'#ffe14a');c.globalAlpha=.75;c.strokeStyle=g;c.lineWidth=11;c.lineCap=c.lineJoin='round';c.beginPath();c.moveTo(L[0][1],L[0][2]);for(const q of L)c.lineTo(q[1],q[2]);c.stroke()}c.restore()}},
  keys(k,on,I){I.ks=I.ks||{};if(/^Arrow/.test(k)){I.ks[k]=on;I.x=(I.ks.ArrowRight?1:0)-(I.ks.ArrowLeft?1:0);I.y=(I.ks.ArrowDown?1:0)-(I.ks.ArrowUp?1:0);return true}const n={' ':0,z:0,x:1,c:2}[k];if(n!=null){if(on){I.k=n===2?2:0;I.f={x:n===2?0:(I.x||0)*.7,y:n===1?1:n===2?0:-1,v:n===1?.4:.7,w:0};I.c++}return true}return false}}};
/* 相手の強さは 8 段。0〜3 は「やさしい」頭脳、4・5 は「ふつう」、6・7 は「つよい」。
   弱い段ほど、反応が遅れ（d コマ）、ときどき手が止まる（g）。どのゲームの CPU にも同じようにかかる */
const STEP=[[0,11,.42],[0,7,.26],[0,3,.1],[0,0,0],[1,4,.08],[1,0,0],[2,4,.06],[2,0,0]];
V.STEP=STEP;V.brain=(G,S,i,k,rnd)=>{/* 協力では、CPU は味方。やさしい段で味方が下手になると逆に難しくなるので、いつもふつう以上の腕で動かす */if(G.coop&&k<8)return G.cpu(S,i,Math.max(1,STEP[k][0]),rnd,Math.max(5,k));const [lv,d,g]=STEP[k],o=G.cpu(S,i,lv,rnd,k);if(!d||G.even)return o;
  const M=S.p[i],q=M._q||(Object.defineProperty(M,'_q',{value:{a:[],h:0,t:0},enumerable:false}),M._q);q.a.push(Object.assign({},o));
  const dd=Math.min(d,G.lagMax==null?99:G.lagMax);let v=q.a.length>dd?q.a[q.a.length-1-dd]:q.a[0];if(q.a.length>dd+1)q.a.shift();
  if(q.h>0){q.h--;v=q.l?Object.assign({},q.l,{x:q.l.x*.3||0,y:q.l.y*.3||0}):v}else{q.l=v;if(!G.steady&&++q.t>40){q.t=0;if(rnd()<g)q.h=14+rnd()*22|0}}return v};
V.run=function(G){
  const $=id=>document.getElementById(id);
  const ID=G.id,AW=G.aw||1,AH=G.ah||1,MIN=G.min||2,MAX=G.max||4;
  let C=Kit.colors();Kit.onTheme(c=>{C=c});
  const board=$('board'),cv=$('cv');const view=Kit.canvas(cv);const ctx=view.ctx;
  const V={COLORS,AW,AH};
  let K=null,upd=null;
  if(G.scene&&window.THREE&&window.Stage3D&&Stage3D.supported()){try{K=Stage3D.make(board,Object.assign({aw:AW,ah:AH},G.stage||{}));upd=G.scene(K,V);cv.style.zIndex=1}catch(e){console.warn('3D を使えないので平面で描きます',e);K=null;const gl=board.querySelector('.gl');gl&&gl.remove()}}
  const SIDE=!!(G.stage&&G.stage.side)||!!G.split;/* split:true は、横に並んで画面の左右を分けて使う */
  let local=false,play2=!G.nolocal&&Kit.store.get('arcade-'+ID+'-way','cpu')==='local';
  let S=null,phase='menu',online=false,info=null,me=0,names=[],rnd=Math.random;
  let cpuN=Math.max(1,Math.min(MAX-1,+Kit.store.get('arcade-'+ID+'-cpu',G.cpuDef||1)||1)),lvS=Kit.store.get('arcade-'+ID+'-lv','a')==null?'a':String(Kit.store.get('arcade-'+ID+'-lv','a')),skA=Math.max(0,Math.min(7,+Kit.store.get('arcade-'+ID+'-sk',1))),sk=1,cuLv=null;
  /* いまの強さの段。大会は選んだ強さ、「おまかせ」は前の結果で決まる */const setSk=()=>{sk=cuLv!=null?[1,4,7][cuLv]:lvS==='a'?skA:[1,4,7][+lvS]??4;return STEP[sk][0]};let lv=setSk();
  let cpuSeats=[];                 /* みんなで：CPU の席 */
  let buf=[];                      /* みんなで（ホスト以外）：届いた状態 */
  let shownEnd=-1,fxSeen=0,fxSeq=0,acc=0,last=performance.now(),paused=false;
  /* 決着のリプレイ：終わる前の 1.9 秒を記録しておき、ゆっくり見せる */
  const RPL=G.replay||' bumper push floe boom treads riposte puck futsal charge shuttle pelt ascend sweep quad coil bow '.includes(' '+ID+' ');
  let rec=[],rp=null,recN=0;const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* 大会の途中か（入口のページの ArcCup） */
  const cup=()=>{try{const c=parent!==window&&parent.ArcCup;return c&&!online&&c.live(ID)?c:null}catch(e){return null}};
  const avs=()=>{if(!K)return;const c=cup();if(online&&info){const L=info.seats.map(s=>Kit.AV.ok(s.a));while(L.length<4)L.push(Kit.AV.ok([5,3,7,10][L.length]+'.0.0'));K.seatAv=L}
    else if(c&&!local)K.seatAv=c.avs();else if(!K.seatAv||!K.seatAv.solo){K.seatAv=[Kit.AV.mine(),Kit.AV.rand(),Kit.AV.rand(),Kit.AV.rand()];K.seatAv.solo=1}};
  const newIn=()=>({k:0,x:0,y:0,a:0,c:0,px:AW/2,py:AH/2,p:0});
  const myIn=newIn(),in2=newIn();
  avs();let wins=+Kit.store.get('arcade-'+ID+'-wins',0)||0;if(!G.bestOf)wins=Math.max(wins,Kit.best(ID));

  /* ---------- 座標 ---------- */
  function geom(){const w=view.w,h=view.h;const rot=rotNow();
    const sw=Math.abs(Math.cos(rot))>.5?AW:AH,sh=Math.abs(Math.cos(rot))>.5?AH:AW;
    const s=Math.min(w/sw,h/sh)*.94;return{s,ox:w/2,oy:h/2,rot}}
  function rotNow(){return G.rot?G.rot(online?Math.max(0,me):0,S?S.p.length:2):0}
  function toWorld(px,py){if(K)return K.pick(px,py);const g=geom();const dx=(px-g.ox)/g.s,dy=(py-g.oy)/g.s;const c=Math.cos(-g.rot),sn=Math.sin(-g.rot);
    return[AW/2+dx*c-dy*sn,AH/2+dx*sn+dy*c]}
  function vecToWorld(x,y){const g=geom();const c=Math.cos(-g.rot),sn=Math.sin(-g.rot);return[x*c-y*sn,x*sn+y*c]}

  /* ---------- 入力 ---------- */
  let keys={};const touches=new Map();
  function boardXY(e){const r=board.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]}
  /* 1 台で 2 人のとき、どちらの指か */
  function whose(x,y){if(!local)return 0;return SIDE?(x>view.w/2?1:0):(y<view.h/2?1:0)}
  function aim(t){const I=t.w?in2:myIn;
    if(G.ui.point){const [wx,wy]=toWorld(t.x,t.y);I.px=wx;I.py=wy}
    if(G.ui.stick){const Q=Math.max(34,Math.min(view.w,view.h)*(local?.1:.12));let dx=(t.x-t.x0)/Q,dy=(t.y-t.y0)/Q;const m=Math.hypot(dx,dy);if(m>1){dx/=m;dy/=m}
      if(m>1.6){t.x0=t.x-dx*Q;t.y0=t.y-dy*Q}
      t.dx=dx;t.dy=dy;t.R=Q;let [wx,wy]=vecToWorld(dx,dy);if(t.w&&G.flip2)wx=-wx;I.x=wx;I.y=wy}}
  board.addEventListener('pointerdown',e=>{if(Kit.sheetOpen&&Kit.sheetOpen())return;if(e.target.closest('button'))return;e.preventDefault();try{board.setPointerCapture(e.pointerId)}catch(x){}
    if(rp){rp.skip=1;return}
    const [x,y]=boardXY(e),w=whose(x,y);if(!G.ui.tap&&!G.ui.multi)for(const [k,t] of touches)if(t.w===w)touches.delete(k);
    const t={w,x0:x,y0:y,x,y,dx:0,dy:0,R:40,t0:performance.now(),W:view.w*(local&&SIDE?.5:1),H:view.h};touches.set(e.pointerId,t);const I=w?in2:myIn;if(G.ui.touch&&G.ui.touch.down)G.ui.touch.down(t,I);
    if(G.ui.point){aim(t);I.p=1;I.c++}
    if(G.ui.tap){I.c++;I.a=1;tapFx()}
    sendIn()});
  board.addEventListener('pointermove',e=>{const t=touches.get(e.pointerId);if(!t)return;[t.x,t.y]=boardXY(e);aim(t);if(G.ui.touch&&G.ui.touch.move)G.ui.touch.move(t,t.w?in2:myIn);sendIn()});
  const up=e=>{const t=touches.get(e.pointerId);if(!t)return;touches.delete(e.pointerId);const I=t.w?in2:myIn;I.p=0;if(G.ui.stick){I.x=0;I.y=0}if(G.ui.tap)I.a=0;if(G.ui.touch&&G.ui.touch.up)G.ui.touch.up(t,I);sendIn()};
  board.addEventListener('pointerup',up);board.addEventListener('pointercancel',up);
  const KM={ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0],ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1]};
  function keyStick(){let x=0,y=0;if(G.ui.keys){sendIn();return}for(const k in keys)if(keys[k]&&KM[k]){x+=KM[k][0];y+=KM[k][1]}const m=Math.hypot(x,y)||1;
    const [wx,wy]=vecToWorld(x/m,y/m);if(G.ui.stick){myIn.x=x||y?wx:0;myIn.y=x||y?wy:0}
    if(G.ui.point&&(x||y)){myIn.p=1}sendIn()}
  addEventListener('keydown',e=>{if(Kit.sheetOpen&&Kit.sheetOpen())return;if(G.ui.keys&&!e.repeat&&G.ui.keys(e.key,1,myIn)){e.preventDefault();sendIn();return}{const i='zxcv'.indexOf(e.key);if(G.ui.btns&&i>=0&&G.ui.btns[i]&&!e.repeat){myIn.k=i;myIn.a=1;myIn.c++;sendIn();return}}if(KM[e.key]){if(!keys[e.key]){keys[e.key]=1;keyStick()}e.preventDefault()}
    if(e.key===' '||e.key==='Enter'){if(e.target.closest&&e.target.closest('button'))return;if(!e.repeat){myIn.a=1;myIn.c++;if(G.ui.tap)tapFx();sendIn()}e.preventDefault()}
    if(e.key==='Escape'||e.key==='p')pause()});
  addEventListener('keyup',e=>{if(G.ui.keys&&G.ui.keys(e.key,0,myIn)){sendIn();return}if(G.ui.btns&&'zxcv'.includes(e.key)){myIn.a=0;sendIn()}if(KM[e.key]){keys[e.key]=0;keyStick()}if(e.key===' '||e.key==='Enter'){myIn.a=0;sendIn()}});
  /* キーボードの「点」操作：矢印で点を動かす */
  function keyPoint(dt){if(!G.ui.point)return;let x=0,y=0;for(const k in keys)if(keys[k]&&KM[k]){x+=KM[k][0];y+=KM[k][1]}if(!x&&!y)return;
    const [wx,wy]=vecToWorld(x,y);myIn.px=Math.max(0,Math.min(AW,myIn.px+wx*dt*.8));myIn.py=Math.max(0,Math.min(AH,myIn.py+wy*dt*.8));sendIn()}
  function tapFx(){Kit.tone(520+Math.random()*120,.03,'triangle',.04)}
  /* 操作ボタン */
  const ctlBox=$('controls');const LAB=G.ui.action||G.ui.tap;
  function bindBtn(b,I){b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();I.a=1;I.c++;if(G.ui.tap)tapFx();sendIn()});
    const off=()=>{I.a=0;sendIn()};b.addEventListener('pointerup',off);b.addEventListener('pointercancel',off);b.addEventListener('contextmenu',e=>e.preventDefault())}
  function controls(){if(!ctlBox)return;ctlBox.innerHTML='';const o=board.querySelector('.vsA2');o&&o.remove();if(G.ui.btns){for(const [I,c] of local?[[myIn,0],[in2,1]]:[[myIn,null]]){const row=document.createElement('div');row.className='vsB';G.ui.btns.forEach(([l,s],i)=>{const b=document.createElement('button');b.className='ctl big';b.innerHTML=Kit.esc(l)+(s&&!local?'<small>'+Kit.esc(s)+'</small>':'');if(c!=null)b.style.setProperty('--acc',COLORS[c]);b.addEventListener('pointerdown',()=>{I.k=i});bindBtn(b,I);row.appendChild(b)});ctlBox.appendChild(row)}return}if(!LAB)return;
    const mk=(I,c,cls)=>{const b=document.createElement('button');b.className='ctl big '+(cls||'');b.textContent=LAB;if(c!=null){b.style.setProperty('--acc',COLORS[c])}bindBtn(b,I);return b};
    const a=mk(myIn,local?0:null);a.id='vsA';ctlBox.appendChild(a);
    if(local){const b2=mk(in2,1,SIDE?'':'vsA2');if(SIDE)ctlBox.appendChild(b2);else board.appendChild(b2)}}
  controls();
  function inOut(){return{k:myIn.k,x:r3(myIn.x),y:r3(myIn.y),a:myIn.a,c:myIn.c,px:r3(myIn.px),py:r3(myIn.py),p:myIn.p,f:myIn.f,pt:online?undefined:myIn.pt,b:myIn.b,z:online&&info&&!info.host&&shownS&&shownS.tt>0?r3(shownS.tt):undefined}}
  function sendIn(){if(online&&info&&!info.host&&me>=0)Net.input(inOut())}
  const NONE={k:0,x:0,y:0,a:0,c:0,px:AW/2,py:AH/2,p:0};

  /* ---------- 試合 ---------- */
  function fx(name){if(!S)return;fxSeq++;S.fx=(S.fx||[]).concat([[fxSeq,name]]).slice(-6);play(name);shownS=S;burst3(name)}
  function play(name){try{G.sfx&&G.sfx[name]&&G.sfx[name]()}catch(e){}}
  function burst3(name){if(!K)return;const f=G.on3d&&G.on3d[name];if(f)try{f(shownS||S,K,online?Math.max(0,me):0)}catch(e){console.error(e)}}
  let msgL=0,msgM=0,shownS=null,S0=null;/* S0：メニューの後ろに見せる盤 */
  /* 試合の番号。メニューの後ろに見せる盤とも、前の試合とも重ならないようにする */let midN=Math.floor(Math.random()*9e5);
  function newMatch(n,opts){rnd=Math.random;const s=G.init(n,opts||{},rnd);s.ph='count';s.cd=2.2;s.mid=++midN;s.fx=[];s.n=n;return s}
  function soloNames(n){if(local)return['プレイヤー 1','プレイヤー 2'];const out=['あなた'];for(let i=1;i<n;i++)out.push('CPU'+(n>2?' '+i:''));return out}
  function start(){const cu=(online=false,cup());Kit.hideSheet();info=null;me=0;if(cu){play2=!G.nolocal&&cu.way==='local';cuLv=cu.lv;cpuN=Math.min(MAX-1,3)}local=play2;rec=[];rp=null;const n=local?2:Math.max(MIN,Math.min(MAX,1+cpuN));names=soloNames(n);if(cu&&!local)names=cu.names().slice(0,n);avs();cpuSeats=[];
    if(!local)for(let i=1;i<n;i++)cpuSeats.push(i);Object.assign(myIn,newIn());Object.assign(in2,newIn());touches.clear();controls();lv=setSk();S=newMatch(n,{lv});phase='run';paused=false;shownEnd=-1;stats();Kit.tone(660,.06)}
  function hostTick(dt){
    if(S.ph==='count'){S.cd-=dt;if(S.cd<=0){S.ph='play';fx('go')}return}
    if(S.ph!=='play')return;
    const ins=[];const net=online?Net.inputs():null;
    for(let i=0;i<S.p.length;i++){
      if(cpuSeats.indexOf(i)>=0){ins.push(online||G.coop?G.cpu(S,i,online?1:lv,rnd):Versus.brain(G,S,i,Math.max(0,Math.min(7,sk+(S.p.length>2?[0,0,-1,1][i]||0:0))),rnd));continue}
      if(online){const v=net&&net[i];ins.push(i===me?inOut():(v&&typeof v==='object'?Object.assign({},NONE,v):NONE))}
      else ins.push(i===0?inOut():local&&i===1?Object.assign({},in2):NONE)}
    G.step(S,ins,dt,fx);
    const res=G.result(S);if(res){S.ph='end';S.res=res}}
  /* 見下ろす盤：自分の少し前を大きく写す（stage.follow 倍）。1 台で 2 人の時と、始まりの合図・決着の時は盤の全体 */
  let fK=1;const FOL=G.stage&&G.stage.follow;function follow(D,seat,dt){if(!FOL||!K||!K.focus)return;const p=D.p[seat],on=!local&&phase==='run'&&D.ph==='play'&&p&&!p.out&&Number.isFinite(p.x)&&Number.isFinite(p.y);fK+=((on?FOL:1)-fK)*Math.min(1,dt*2.4);if(!on&&fK<1.004){if(follow.was){follow.was=0;K.focus(AW/2,AH/2,1,9)}return}follow.was=1;
    const u=(fK-1)/(FOL-1||1),hx=AW*.5*(1-1/fK)*1.04,hy=AH*.5*(1-1/fK)*1.04,X=p?Math.max(AW/2-hx,Math.min(AW/2+hx,p.x)):AW/2,Y=p?Math.max(AH/2-hy,Math.min(AH/2+hy,p.y)):AH/2;K.focus(on?X:AW/2,on?Y:AH/2,fK,dt)}
  /* 画面の外にいる相手を、ふちの矢印で知らせる */
  function edges(D,seat,w,h){if(!FOL||local||fK<1.05)return;D.p.forEach((q,i)=>{if(i===seat||q.out||!Number.isFinite(q.x))return;const [x,y]=K.proj(q.x,q.y,.03);if(x>4&&x<w-4&&y>4&&y<h-4)return;const X=Math.max(16,Math.min(w-16,x)),Y=Math.max(16,Math.min(h-16,y)),a=Math.atan2(y-Y,x-X);ctx.save();ctx.translate(X,Y);ctx.rotate(a);ctx.fillStyle=COLORS[i];ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(11,0);ctx.lineTo(-7,-8);ctx.lineTo(-3,0);ctx.lineTo(-7,8);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore()})}
  function frame(now){const dt=Math.max(0,Math.min(.05,(now-last)/1000||0));last=now;
    keyPoint(dt);
    const sim=S&&!paused&&phase==='run'&&(!online||(info&&info.host));
    if(sim){acc+=dt;let k=0;while(acc>=1/60&&k<5){try{hostTick(1/60)}catch(e){console.error(e)/* 1 コマの失敗で画面ごと止めない */}acc-=1/60;k++}if(k===5)acc=0;
      if(online)Net.state(pack(S))}
    let D=S;
    if(online&&info&&!info.host){D=guestView(now);if(D&&G.predict&&D.ph==='play'&&me>=0)try{G.predict(D,me,inOut(),dt)}catch(e){}}
    if(D&&RPL&&!calm&&!rp&&(D.ph==='play'||D.ph==='end'&&shownEnd!==D.mid)&&!paused&&(recN++%2||D.ph==='end')){rec.push({t:now,s:D===S?pack(S):D});while(now-rec[0].t>1900)rec.shift()}
    if(rp&&D&&D.mid!==rp.D.mid){rp=null;K&&K.zoom(1)}
    if(rp)replay(now,dt);else{if(D)shownS=D;draw(D,dt)}
    if(D){fxPlay(D);if(D.ph==='end'&&D.res&&shownEnd!==D.mid){shownEnd=D.mid;const L=rec;rec=[];if(K&&RPL&&!calm&&L.length>7&&D.res.replay!==0)rp={L,D,t0:now+420,a:L[0].t,b:L[L.length-1].t};else setTimeout(()=>showEnd(D),500)}}
    stats(D);
    requestAnimationFrame(frame)}
  function replay(now,dt){const {L,D,t0,a,b}=rp,SP=.55;if(now<t0){draw(D,dt);return}const t=a+(now-t0)*SP,end=t>=b||rp.skip;
    if(!end){let i=1;while(i<L.length-1&&L[i].t<t)i++;const p=L[i-1],q=L[i],s=lerp(p.s,q.s,Math.max(0,Math.min(1,(t-p.t)/((q.t-p.t)||1))));s.ph='play';s.msgT=0;K.zoom(1-.2*Math.min(1,(now-t0)/900));shownS=s;draw(s,dt*SP);
      const w=view.w,h=view.h,bh=Math.min(34,h*.07);ctx.fillStyle='rgba(6,8,18,.82)';ctx.fillRect(0,0,w,bh);ctx.fillRect(0,h-bh,w,bh);ctx.font='800 13px -apple-system,"Hiragino Sans",system-ui';ctx.textAlign='left';ctx.fillStyle='#ff4a4a';ctx.globalAlpha=.55+.45*Math.sin(now/160);ctx.beginPath();ctx.arc(18,bh/2,5,0,7);ctx.fill();ctx.globalAlpha=1;ctx.fillStyle='#fff';ctx.fillText('決着のリプレイ',30,bh/2+5);ctx.textAlign='right';ctx.fillStyle='rgba(255,255,255,.7)';ctx.fillText('タップでとばす',w-14,h-bh/2+5);return}
    K.zoom(1);rp=null;shownS=D;draw(D,dt);const f=D.fx&&D.fx[D.fx.length-1];if(f&&!L.skip)burst3(f[1]);setTimeout(()=>showEnd(D),360)}
  function guestView(now){if(!buf.length)return null;const t=now-85;
    let i=buf.length-1;while(i>0&&buf[i-1].t>t)i--;
    if(i===0||buf[i].t<=t)return buf[buf.length-1].s;
    const a=buf[i-1],b=buf[i];if(a.s.mid!==b.s.mid)return b.s;const k=Math.max(0,Math.min(1,(t-a.t)/((b.t-a.t)||1)));return lerp(a.s,b.s,k)}
  function fxPlay(D){if(!online||!info||info.host||!D.fx)return;for(const [id,name] of D.fx){if(id>fxSeen){fxSeen=id;play(name);burst3(name)}}}

  /* ---------- 描画 ---------- */
  function draw(D,dt){const w=view.w,h=view.h;if(!w||!h)return;ctx.setTransform(view.dpr||1,0,0,view.dpr||1,0,0);
    ctx.clearRect(0,0,w,h);
    if(!D){ctx.fillStyle='rgba(255,255,255,.75)';ctx.font='600 17px -apple-system,system-ui';ctx.textAlign='center';ctx.fillText(online?'ホストの開始を待っています…':'',w/2,h/2);if(K&&!online){S0=S0||newMatch(Math.max(MIN,2),{});K.view(0,false);try{upd(S0,0,dt||.016,[],false);K.render(dt||.016)}catch(e){console.error(e)}}return}
    const seat=online?Math.max(0,me):0;
    if(K){K.view(SIDE?(online&&me===1&&G.flip2?1:0):rotNow(),local);try{upd(D,seat,dt||.016,names,local);follow(D,seat,dt||.016);K.render(dt||.016)}catch(e){console.error(e);K=null;const gl=board.querySelector('.gl');gl&&gl.remove()}}
    if(!K){const g=geom();ctx.save();ctx.translate(g.ox,g.oy);ctx.rotate(g.rot);ctx.scale(g.s,g.s);ctx.translate(-AW/2,-AH/2);
    try{G.draw(ctx,D,online?me:0,C,names)}catch(e){console.error(e)}
    ctx.restore()}
    if(K){for(const l of K.labels){const q=K.proj(l.x,l.y,l.h||0);pill(l.text,q[0],q[1],l.color,l.size)}K.labels.length=0}
    if(K)edges(D,seat,w,h);sticks();if(G.ui.touch&&G.ui.touch.draw)for(const t of touches.values())try{G.ui.touch.draw(ctx,t,w,h)}catch(e){}
    try{(!rp||performance.now()<rp.t0)&&G.overlay&&G.overlay(ctx,D,online?me:0,w,h,names)}catch(e){console.error(e)}
    ctx.textAlign='center';
    if(D.ph==='count'){const n=Math.max(1,Math.ceil(D.cd)),f=D.cd%1,k=1+.7*Math.pow(f,4),face2=local&&!SIDE;
      if(face2){big(String(n),w/2,h*.72,84,'#ffd24a',0,k);big(String(n),w/2,h*.28,84,'#ffd24a',Math.PI,k)}else big(String(n),w/2,h*.46,96,'#ffd24a',0,k)}
    if(D.msg&&D.msgT>0){const t=String(D.msg).replace('{p}',D.msgP!=null?nameOf(D.msgP):'');const sz=Math.min(34,(w-24)/Math.max(6,[...t].reduce((n,ch)=>n+(ch<'\u0100'?.62:1),0))),k=(D.msgT>msgL&&(msgM=D.msgT),msgL=D.msgT,1+Math.max(0,D.msgT-msgM+.15)*2);ctx.globalAlpha=Math.min(1,D.msgT*2);const col=D.msgP!=null?COLORS[D.msgP%4]:'#ffe08a';
      if(local&&!SIDE){big(t,w/2,h*.7,sz,col,0,k);big(t,w/2,h*.3,sz,col,Math.PI,k)}else big(t,w/2,h*.26,sz,col,0,k);ctx.globalAlpha=1}}
  function pill(t,x,y,c,sz=12){ctx.save();ctx.font='800 '+sz+'px -apple-system,"Hiragino Sans",system-ui';ctx.textAlign='center';const w=ctx.measureText(t).width+sz*1.1,h=sz*1.6;ctx.fillStyle=c||'rgba(16,18,30,.72)';ctx.beginPath();ctx.roundRect(x-w/2,y-h/2,w,h,h/2);ctx.fill();ctx.fillStyle='#fff';ctx.fillText(t,x,y+sz*.36);ctx.restore()}
  /* 指の下に出るスティック */
  function sticks(){if(!G.ui.stick||S&&S.ph==='end')return;for(const t of touches.values()){const c=local?COLORS[t.w]:'#ffffff';ctx.save();ctx.globalAlpha=.28;ctx.fillStyle=c;ctx.beginPath();ctx.arc(t.x0,t.y0,t.R*1.25,0,7);ctx.fill();ctx.globalAlpha=.6;ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();ctx.globalAlpha=.92;const g=ctx.createRadialGradient(t.x0+t.dx*t.R-6,t.y0+t.dy*t.R-8,2,t.x0+t.dx*t.R,t.y0+t.dy*t.R,t.R*.6);g.addColorStop(0,'#fff');g.addColorStop(1,local?c:'#c9d3e2');ctx.fillStyle=g;ctx.beginPath();ctx.arc(t.x0+t.dx*t.R,t.y0+t.dy*t.R,t.R*.55,0,7);ctx.fill();ctx.restore()}}
  function big(t,x,y,sz,col,rot,k=1){ctx.save();ctx.translate(x,y);ctx.rotate(rot||0);ctx.scale(k,k);ctx.textAlign='center';ctx.lineJoin='round';ctx.font='900 '+sz+'px -apple-system,"Hiragino Sans",system-ui';ctx.strokeStyle='rgba(12,14,28,.72)';ctx.lineWidth=sz*.2;ctx.strokeText(t,0,sz*.36+2);const g=ctx.createLinearGradient(0,-sz*.4,0,sz*.4);g.addColorStop(0,'#fff');g.addColorStop(1,col||'#ffe08a');ctx.fillStyle=g;ctx.fillText(t,0,sz*.36);ctx.restore()}
  function nameOf(i){return (!local&&(online?i===me:i===0))?'あなた':(names[i]||('P'+(i+1)))}
  let statK='';
  function stats(D){D=D||S;const el=$('stats');if(!el)return;let h='';
    const n=D?D.p.length:2;
    for(let i=0;i<n;i++){const nm=(online&&i===me)?'あなた':(names[i]||('P'+(i+1)));const v=D?G.score(D,i):'0';
      h+='<div class="stat"><b'+(n>3&&String(v).length>2?' style="font-size:17px;letter-spacing:-.02em"':'')+'><i style="background:'+COLORS[i%4]+'"></i>'+Kit.esc(String(v))+'</b><span>'+Kit.esc(nm)+'</span></div>'}
    if(h!==statK){statK=h;el.innerHTML=h}}

  /* ---------- 終わり ---------- */
  function showEnd(D){const res=D.res;const cu=cup();if(cu){Kit.chord([523,659,784],.12,'sine',.06);const nm=names.slice();Kit.sheet({title:local?nm[res.rank[0]]+' の勝ち':res.rank[0]===0?'1 位で通過':(res.rank.indexOf(0)+1)+' 位',text:res.text||'',body:Kit.list(res.rank.map((s,i)=>[(i+1)+' 位',(nm[s]||'')+'（'+G.score(D,s)+'）',local?i===0:s===0])),primary:{label:'順位表へ',on:()=>cu.result(res.rank)}});return}
    const myS=online?me:0;const first=res.rank[0];
    const co=!!res.coop,win=co?!!res.win:!res.draw&&first===myS;if(!co&&!res.draw&&online&&info&&info.host&&Net.win){Net.win(first);if(Net.cup){Net.rank(res.rank);const m=D.mid;setTimeout(()=>{if(online&&S&&S.mid===m&&S.ph==='end')Net.change()},8000)}}
    let skT='';if(!online&&!local&&lvS==='a'){const a=skA,mid=!co&&!win&&res.rank.length>2&&res.rank.indexOf(0)<res.rank.length-1;skA=Math.max(0,Math.min(7,skA+(win?(co?3:1):mid||res.draw?0:co?-3:-1)));if(co)skA=Math.min(6,skA);Kit.store.set('arcade-'+ID+'-sk',skA);skT=skA>a?'次は少し強くなります':skA<a?'次は少しやさしくなります':'次も同じ強さです'}
    if(!online&&!local&&win){wins++;Kit.store.set('arcade-'+ID+'-wins',wins);if(!G.bestOf)Kit.best(ID,wins)}
    if(!online&&!local&&G.bestOf)Kit.best(ID,G.bestOf(D,0));
    Kit.chord(win?[523,659,784,1046]:[392,330,262],.14,'sine',.07);
    const rows=res.rank.map((s,i)=>[(i+1)+' 位',((online&&s===me)||(!online&&s===0)?'あなた':(names[s]||'P'+(s+1)))+'（'+G.score(D,s)+'）',s===myS]);
    if(local){Kit.sheet({title:co?res.title:res.draw?'引き分け':names[first]+' の勝ち',text:res.text||'',body:Kit.list(rows.map((r,i)=>[r[0],names[res.rank[i]]+'（'+G.score(D,res.rank[i])+'）',i===0])),primary:{label:'もう一度',on:start},secondary:{label:'設定',on:menu}});return}
    const title=co?res.title:res.draw?'引き分け':win?'勝ち':(res.rank.indexOf(myS)<0?'試合終了':'負け');
    if(online&&Net.cup)Kit.sheet({title,text:res.text||'',body:Kit.list(rows),primary:info&&info.host?{label:'順位表へ',on:()=>Net.change()}:{label:'順位表を待つ',on:()=>{}}});
    else if(online)Kit.sheet({title,text:res.text||'',body:Kit.list(rows),
      primary:info&&info.host?{label:'もう一度',on:()=>Net.rematch()}:{label:'閉じる',on:()=>{}},
      secondary:Net.party&&info&&info.host?{label:'ほかのゲームにする',on:()=>Net.change()}:{label:'部屋',on:()=>Net.open()}});
    else Kit.sheet({title,text:res.text||'',body:Kit.list(rows.concat([[co?'守りきった回数':'コンピューターに勝った回数',wins+' 回']],skT?[['相手の強さ '+(skA+1)+' / 8',skT]]:[])),primary:{label:'もう一度',on:start},secondary:{label:'設定',on:menu}})}

  /* ---------- メニュー ---------- */
  function menu(){if(online){Net.open();return}if(S&&S.ph==='play')paused=true;
    const cu=cup();if(cu){Kit.sheet({title:G.title,text:G.lead||'',body:Kit.list(G.help||[])+Kit.soundRow(),primary:{label:S&&S.ph!=='end'?'続ける':'はじめる',on:()=>{if(S&&S.ph!=='end')paused=false;else start()}},secondary:{label:'大会を中断する',on:()=>cu.quit()}});return}
    let body=MAX>=2&&!G.nolocal?'<div class="cap">あそびかた</div>'+Kit.seg(ID+'-way',[['cpu','コンピューターと'],['local','1 台で 2 人']],play2?'local':'cpu',v=>{play2=v==='local';Kit.store.set('arcade-'+ID+'-way',v)}):'';
    if(MAX>2)body+='<div class="cap">'+(G.coop?'いっしょに戦う仲間':'相手の数')+'</div>'+Kit.seg(ID+'-cpu',Array.from({length:MAX-1},(_,i)=>[String(i+1),(i+1)+' 人']),String(cpuN),v=>{cpuN=+v;Kit.store.set('arcade-'+ID+'-cpu',v)});
    body+='<div class="cap">'+(G.coop?'むずかしさ':'コンピューターの強さ')+'</div>'+Kit.seg(ID+'-lv',[['a','おまかせ'],['0','やさしい'],['1','ふつう'],['2',G.coop?'むずかしい':'つよい']],lvS,v=>{lvS=v;Kit.store.set('arcade-'+ID+'-lv',v)})+(G.coop?'':'<p style="margin:-6px 4px 14px;font-size:13px">「おまかせ」は、勝つと強く、負けるとやさしくなります。</p>');
    body+='<div class="cap">遊び方</div>'+Kit.list(G.help||[])+(!G.nolocal?'<p style="margin:-6px 4px 14px;font-size:13px">「1 台で 2 人」は'+(SIDE?'画面の左半分がプレイヤー 1、右半分がプレイヤー 2。':'端末をはさんで向かい合い、手前がプレイヤー 1、奥がプレイヤー 2。')+'</p>':'');
    body+=Kit.list([['勝った回数',wins+' 回'],['みんなで','右上の「みんなで」から、別々の端末で '+(G.netMin||MIN)+(MAX>(G.netMin||MIN)?'〜'+MAX:'')+' 人']])+Kit.soundRow();
    Kit.sheet({title:G.title,text:G.lead||'',body,primary:{label:'はじめる',on:start},secondary:S&&S.ph==='play'?{label:'続ける',on:()=>{paused=false}}:null})}
  function pause(){if(online||!S||S.ph!=='play')return;menu()}
  Kit.onHide(()=>{if(!online&&S&&S.ph==='play'){paused=true;menu()}});
  const mb=$('menuBtn');if(mb)mb.addEventListener('click',menu);

  /* ---------- みんなで ---------- */
  function seatNames(i){return i.seats.map((s,k)=>s.n||('P'+(k+1)))}
  const netOpts=(G.netOptions||[]).slice();
  if(G.cpuFill&&MAX>2)netOpts.push({k:'cpu',label:'空いた席',ch:[['0','人だけ'],['1','CPU で埋める']],d:'0'});
  Net.init({game:ID,title:G.title,min:G.netMin||(G.cpuFill?Math.max(2,MIN):MIN),max:MAX,mode:'live',options:netOpts,
    onStart(i){online=true;local=false;rec=[];rp=null;K&&K.zoom(1);controls();info=i;me=i.me;avs();names=seatNames(i);Kit.hideSheet();buf=[];fxSeen=0;shownEnd=-1;phase='run';paused=false;myIn.c=0;
      let n=i.n;cpuSeats=[];if(n<MIN||G.cpuFill&&i.o&&i.o.cpu==='1'){while(n<MAX){cpuSeats.push(n);names.push('CPU');n++}}
      if(i.host){S=newMatch(n,i.o||{});S.cpus=cpuSeats.slice()}else{S=null}},
    onState(st,i){info=i;me=i.me;if(!st||typeof st!=='object'||!Array.isArray(st.p))return;
      if(buf.length&&buf[buf.length-1].s.mid!==st.mid){buf=[];fxSeen=0}
      names=seatNames(i);if(Array.isArray(st.cpus))for(const c of st.cpus)names[c]='CPU';
      buf.push({t:performance.now(),s:st});if(buf.length>6)buf.shift()},
    onPeers(i){if(!online)return;info=i;me=i.me;avs();const nn=seatNames(i);for(let k=0;k<nn.length;k++)names[k]=nn[k]},
    onLobby(){if(S)S.ph=S.ph==='end'?'end':'wait';buf=[]},
    onLeave(){online=false;info=null;S=null;buf=[];phase='menu';menu()}});

  requestAnimationFrame(frame);
  if(cup()){start();const c=cup();c&&c.first&&Kit.toast(G.lead||'',2600)}else menu();
  Object.defineProperty(Versus,'me',{get:()=>me,configurable:true});Object.defineProperty(Versus,'local',{get:()=>local,configurable:true});
  window['__'+ID]={get S(){return online&&info&&!info.host?(buf.length?buf[buf.length-1].s:null):S},/* 参加した側では、届いた最新の盤 */get me(){return me},get local(){return local},start,G,get online(){return online},myIn,end(){if(S){S.ph='end';S.res=G.result(S)||{rank:S.p.map((_,i)=>i),text:''}}},
    auto(){},get s(){return{state:S?S.ph:'menu'}}};
};
})();
