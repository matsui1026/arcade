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
     rot?(me, n) -> ラジアン           自分が手前に来るように回す
     sfx:{名前:()=>Kit.tone(...)}
   })
*/
(function(){
const COLORS=['#0a84ff','#ff375f','#30d158','#ff9f0a'];
const r3=v=>Math.round(v*1000)/1000;
function pack(o){if(typeof o==='number')return Number.isInteger(o)?o:r3(o);if(Array.isArray(o))return o.map(pack);if(o&&typeof o==='object'){const r={};for(const k in o)r[k]=pack(o[k]);return r}return o}
function lerp(a,b,k){
  if(typeof a==='number'&&typeof b==='number'){if(Number.isInteger(a)&&Number.isInteger(b))return b;if(Math.abs(b-a)>.3)return b;return a+(b-a)*k}
  if(Array.isArray(a)&&Array.isArray(b)){if(a.length!==b.length)return b;return b.map((v,i)=>lerp(a[i],v,k))}
  if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){const r={};for(const k2 in b)r[k2]=(k2 in a)?lerp(a[k2],b[k2],k):b[k2];return r}
  return b}

const V={COLORS,lerp,pack};window.Versus=V;
V.run=function(G){
  const $=id=>document.getElementById(id);
  const ID=G.id,AW=G.aw||1,AH=G.ah||1,MIN=G.min||2,MAX=G.max||4;
  let C=Kit.colors();Kit.onTheme(c=>{C=c});
  const board=$('board'),cv=$('cv');const view=Kit.canvas(cv);const ctx=view.ctx;
  let S=null,phase='menu',online=false,info=null,me=0,names=[],rnd=Math.random;
  let cpuN=Math.max(1,Math.min(MAX-1,+Kit.store.get('arcade-'+ID+'-cpu',G.cpuDef||1)||1)),lv=+Kit.store.get('arcade-'+ID+'-lv',1)||0;
  let cpuSeats=[];                 /* みんなで：CPU の席 */
  let buf=[];                      /* みんなで（ホスト以外）：届いた状態 */
  let shownEnd=-1,fxSeen=0,fxSeq=0,acc=0,last=performance.now(),paused=false;
  const myIn={x:0,y:0,a:0,c:0,px:AW/2,py:AH/2,p:0};
  let wins=+Kit.store.get('arcade-'+ID+'-wins',0)||0;

  /* ---------- 座標 ---------- */
  function geom(){const w=view.w,h=view.h;const rot=G.rot?G.rot(online?Math.max(0,me):0,S?S.p.length:2):0;
    const sw=Math.abs(Math.cos(rot))>.5?AW:AH,sh=Math.abs(Math.cos(rot))>.5?AH:AW;
    const s=Math.min(w/sw,h/sh)*.94;return{s,ox:w/2,oy:h/2,rot}}
  function toWorld(px,py){const g=geom();const dx=(px-g.ox)/g.s,dy=(py-g.oy)/g.s;const c=Math.cos(-g.rot),sn=Math.sin(-g.rot);
    return[AW/2+dx*c-dy*sn,AH/2+dx*sn+dy*c]}
  function vecToWorld(x,y){const g=geom();const c=Math.cos(-g.rot),sn=Math.sin(-g.rot);return[x*c-y*sn,x*sn+y*c]}

  /* ---------- 入力 ---------- */
  let stick=null,keys={};
  function boardXY(e){const r=board.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]}
  board.addEventListener('pointerdown',e=>{if(Kit.sheetOpen&&Kit.sheetOpen())return;e.preventDefault();try{board.setPointerCapture(e.pointerId)}catch(x){}
    const [x,y]=boardXY(e);stick={id:e.pointerId,x0:x,y0:y,x,y};
    if(G.ui.point){const [wx,wy]=toWorld(x,y);myIn.px=wx;myIn.py=wy;myIn.p=1}
    if(G.ui.tap){myIn.c++;myIn.a=1;tapFx()}
    sendIn()});
  board.addEventListener('pointermove',e=>{if(!stick||stick.id!==e.pointerId)return;const [x,y]=boardXY(e);stick.x=x;stick.y=y;
    if(G.ui.point){const [wx,wy]=toWorld(x,y);myIn.px=wx;myIn.py=wy}
    if(G.ui.stick){const R=Math.max(36,Math.min(view.w,view.h)*.12);let dx=(x-stick.x0)/R,dy=(y-stick.y0)/R;const m=Math.hypot(dx,dy);if(m>1){dx/=m;dy/=m}
      if(m>1.6){stick.x0=x-dx*R;stick.y0=y-dy*R}
      const [wx,wy]=vecToWorld(dx,dy);myIn.x=wx;myIn.y=wy}
    sendIn()});
  const up=e=>{if(!stick||stick.id!==e.pointerId)return;stick=null;myIn.p=0;if(G.ui.stick){myIn.x=0;myIn.y=0}if(G.ui.tap)myIn.a=0;sendIn()};
  board.addEventListener('pointerup',up);board.addEventListener('pointercancel',up);
  const KM={ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0],ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1]};
  function keyStick(){let x=0,y=0;for(const k in keys)if(keys[k]&&KM[k]){x+=KM[k][0];y+=KM[k][1]}const m=Math.hypot(x,y)||1;
    const [wx,wy]=vecToWorld(x/m,y/m);if(G.ui.stick){myIn.x=x||y?wx:0;myIn.y=x||y?wy:0}
    if(G.ui.point&&(x||y)){myIn.p=1}sendIn()}
  addEventListener('keydown',e=>{if(Kit.sheetOpen&&Kit.sheetOpen())return;if(KM[e.key]){if(!keys[e.key]){keys[e.key]=1;keyStick()}e.preventDefault()}
    if(e.key===' '||e.key==='Enter'){if(!e.repeat){myIn.a=1;myIn.c++;if(G.ui.tap)tapFx();sendIn()}e.preventDefault()}
    if(e.key==='Escape'||e.key==='p')pause()});
  addEventListener('keyup',e=>{if(KM[e.key]){keys[e.key]=0;keyStick()}if(e.key===' '||e.key==='Enter'){myIn.a=0;sendIn()}});
  /* キーボードの「点」操作：矢印で点を動かす */
  function keyPoint(dt){if(!G.ui.point)return;let x=0,y=0;for(const k in keys)if(keys[k]&&KM[k]){x+=KM[k][0];y+=KM[k][1]}if(!x&&!y)return;
    const [wx,wy]=vecToWorld(x,y);myIn.px=Math.max(0,Math.min(AW,myIn.px+wx*dt*.8));myIn.py=Math.max(0,Math.min(AH,myIn.py+wy*dt*.8));sendIn()}
  function tapFx(){Kit.tone(520+Math.random()*120,.03,'triangle',.04)}
  /* 操作ボタン */
  const ctlBox=$('controls');
  if(ctlBox){let h='';
    if(G.ui.action)h+='<button class="ctl big" id="vsA">'+Kit.esc(G.ui.action)+'</button>';
    if(G.ui.tap)h+='<button class="ctl big" id="vsA">'+Kit.esc(G.ui.tap)+'</button>';
    ctlBox.innerHTML=h;const b=$('vsA');
    if(b){b.addEventListener('pointerdown',e=>{e.preventDefault();myIn.a=1;myIn.c++;if(G.ui.tap)tapFx();sendIn()});
      const off=()=>{myIn.a=0;sendIn()};b.addEventListener('pointerup',off);b.addEventListener('pointercancel',off);b.addEventListener('contextmenu',e=>e.preventDefault())}}
  function inOut(){return{x:r3(myIn.x),y:r3(myIn.y),a:myIn.a,c:myIn.c,px:r3(myIn.px),py:r3(myIn.py),p:myIn.p}}
  function sendIn(){if(online&&info&&!info.host&&me>=0)Net.input(inOut())}
  const NONE={x:0,y:0,a:0,c:0,px:AW/2,py:AH/2,p:0};

  /* ---------- 試合 ---------- */
  function fx(name){if(!S)return;fxSeq++;S.fx=(S.fx||[]).concat([[fxSeq,name]]).slice(-6);play(name)}
  function play(name){try{G.sfx&&G.sfx[name]&&G.sfx[name]()}catch(e){}}
  function newMatch(n,opts){rnd=Math.random;const s=G.init(n,opts||{},rnd);s.ph='count';s.cd=2.2;s.mid=(S&&S.mid||0)+1;s.fx=[];s.n=n;return s}
  function soloNames(n){const out=['あなた'];for(let i=1;i<n;i++)out.push('CPU'+(n>2?' '+i:''));return out}
  function start(){Kit.hideSheet();online=false;info=null;me=0;const n=Math.max(MIN,Math.min(MAX,1+cpuN));names=soloNames(n);cpuSeats=[];
    for(let i=1;i<n;i++)cpuSeats.push(i);myIn.c=0;S=newMatch(n,{lv});phase='run';paused=false;shownEnd=-1;stats();Kit.tone(660,.06)}
  function hostTick(dt){
    if(S.ph==='count'){S.cd-=dt;if(S.cd<=0){S.ph='play';fx('go')}return}
    if(S.ph!=='play')return;
    const ins=[];const net=online?Net.inputs():null;
    for(let i=0;i<S.p.length;i++){
      if(cpuSeats.indexOf(i)>=0){ins.push(G.cpu(S,i,online?1:lv,rnd));continue}
      if(online){const v=net&&net[i];ins.push(i===me?inOut():(v&&typeof v==='object'?Object.assign({},NONE,v):NONE))}
      else ins.push(i===0?inOut():NONE)}
    G.step(S,ins,dt,fx);
    const res=G.result(S);if(res){S.ph='end';S.res=res}}
  function frame(now){const dt=Math.min(.05,(now-last)/1000||0);last=now;
    keyPoint(dt);
    const sim=S&&!paused&&phase==='run'&&(!online||(info&&info.host));
    if(sim){acc+=dt;let k=0;while(acc>=1/60&&k<5){hostTick(1/60);acc-=1/60;k++}if(k===5)acc=0;
      if(online)Net.state(pack(S))}
    let D=S;
    if(online&&info&&!info.host){D=guestView(now)}
    draw(D);
    if(D){fxPlay(D);if(D.ph==='end'&&D.res&&shownEnd!==D.mid){shownEnd=D.mid;setTimeout(()=>showEnd(D),500)}}
    stats(D);
    requestAnimationFrame(frame)}
  function guestView(now){if(!buf.length)return null;const t=now-110;
    let i=buf.length-1;while(i>0&&buf[i-1].t>t)i--;
    if(i===0||buf[i].t<=t)return buf[buf.length-1].s;
    const a=buf[i-1],b=buf[i];if(a.s.mid!==b.s.mid)return b.s;const k=Math.max(0,Math.min(1,(t-a.t)/((b.t-a.t)||1)));return lerp(a.s,b.s,k)}
  function fxPlay(D){if(!online||!info||info.host||!D.fx)return;for(const [id,name] of D.fx){if(id>fxSeen){fxSeen=id;play(name)}}}

  /* ---------- 描画 ---------- */
  function draw(D){const w=view.w,h=view.h;if(!w||!h)return;ctx.setTransform(view.dpr||1,0,0,view.dpr||1,0,0);
    ctx.clearRect(0,0,w,h);
    if(!D){ctx.fillStyle='rgba(255,255,255,.75)';ctx.font='600 17px -apple-system,system-ui';ctx.textAlign='center';ctx.fillText(online?'ホストの開始を待っています…':'',w/2,h/2);return}
    const g=geom();ctx.save();ctx.translate(g.ox,g.oy);ctx.rotate(g.rot);ctx.scale(g.s,g.s);ctx.translate(-AW/2,-AH/2);
    try{G.draw(ctx,D,online?me:0,C,names)}catch(e){console.error(e)}
    ctx.restore();
    try{G.overlay&&G.overlay(ctx,D,online?me:0,w,h,names)}catch(e){console.error(e)}
    ctx.textAlign='center';
    if(D.ph==='count'){const n=Math.ceil(D.cd);ctx.fillStyle='#fff';ctx.strokeStyle='rgba(0,0,0,.45)';ctx.lineWidth=6;ctx.font='800 64px -apple-system,system-ui';ctx.strokeText(String(Math.max(1,n)),w/2,h/2+22);ctx.fillText(String(Math.max(1,n)),w/2,h/2+22)}
    if(D.msg&&D.msgT>0){const t=String(D.msg).replace('{p}',D.msgP!=null?nameOf(D.msgP):'');ctx.globalAlpha=Math.min(1,D.msgT*2);ctx.fillStyle='#fff';ctx.strokeStyle='rgba(0,0,0,.45)';ctx.lineWidth=5;ctx.font='700 28px -apple-system,system-ui';ctx.strokeText(t,w/2,h*.3);ctx.fillText(t,w/2,h*.3);ctx.globalAlpha=1}}
  function nameOf(i){return (online?i===me:i===0)?'あなた':(names[i]||('P'+(i+1)))}
  let statK='';
  function stats(D){D=D||S;const el=$('stats');if(!el)return;let h='';
    const n=D?D.p.length:2;
    for(let i=0;i<n;i++){const nm=(online&&i===me)?'あなた':(names[i]||('P'+(i+1)));const v=D?G.score(D,i):'0';
      h+='<div class="stat"><b><i style="background:'+COLORS[i%4]+'"></i>'+Kit.esc(String(v))+'</b><span>'+Kit.esc(nm)+'</span></div>'}
    if(h!==statK){statK=h;el.innerHTML=h}}

  /* ---------- 終わり ---------- */
  function showEnd(D){const res=D.res;const myS=online?me:0;const first=res.rank[0];
    const win=first===myS;
    if(!online&&win){wins++;Kit.store.set('arcade-'+ID+'-wins',wins);Kit.best(ID,wins)}
    Kit.chord(win?[523,659,784,1046]:[392,330,262],.14,'sine',.07);
    const rows=res.rank.map((s,i)=>[(i+1)+' 位',((online&&s===me)||(!online&&s===0)?'あなた':(names[s]||'P'+(s+1)))+'（'+G.score(D,s)+'）',s===myS]);
    const title=win?'勝ち':(res.rank.indexOf(myS)<0?'試合終了':'負け');
    if(online)Kit.sheet({title,text:res.text||'',body:Kit.list(rows),
      primary:info&&info.host?{label:'もう一度',on:()=>Net.rematch()}:{label:'閉じる',on:()=>{}},
      secondary:{label:'部屋',on:()=>Net.open()}});
    else Kit.sheet({title,text:res.text||'',body:Kit.list(rows.concat([['コンピューターに勝った回数',wins+' 回']])),primary:{label:'もう一度',on:start},secondary:{label:'設定',on:menu}})}

  /* ---------- メニュー ---------- */
  function menu(){if(online){Net.open();return}if(S&&S.ph==='play')paused=true;
    let body=Kit.list(G.help||[]);
    if(MAX>2)body+='<div class="cap">相手の数</div>'+Kit.seg(ID+'-cpu',Array.from({length:MAX-1},(_,i)=>[String(i+1),(i+1)+' 人']),String(cpuN),v=>{cpuN=+v;Kit.store.set('arcade-'+ID+'-cpu',v)});
    body+='<div class="cap">コンピューターの強さ</div>'+Kit.seg(ID+'-lv',[['0','やさしい'],['1','ふつう'],['2','つよい']],String(lv),v=>{lv=+v;Kit.store.set('arcade-'+ID+'-lv',v)});
    body+=Kit.list([['勝った回数',wins+' 回'],['みんなで','右上の「みんなで」から、別々の端末で '+MIN+(MAX>MIN?'〜'+MAX:'')+' 人']])+Kit.soundRow();
    Kit.sheet({title:G.title,text:G.lead||'',body,primary:{label:'はじめる',on:start},secondary:S&&S.ph==='play'?{label:'続ける',on:()=>{paused=false}}:null})}
  function pause(){if(online||!S||S.ph!=='play')return;menu()}
  Kit.onHide(()=>{if(!online&&S&&S.ph==='play'){paused=true;menu()}});
  const mb=$('menuBtn');if(mb)mb.addEventListener('click',menu);

  /* ---------- みんなで ---------- */
  function seatNames(i){return i.seats.map((s,k)=>s.n||('P'+(k+1)))}
  const netOpts=(G.netOptions||[]).slice();
  if(G.cpuFill&&MAX>2)netOpts.push({k:'cpu',label:'空いた席',ch:[['0','人だけ'],['1','CPU で埋める']],d:'0'});
  Net.init({game:ID,title:G.title,min:G.cpuFill?Math.max(2,MIN):MIN,max:MAX,mode:'live',options:netOpts,
    onStart(i){online=true;info=i;me=i.me;names=seatNames(i);Kit.hideSheet();buf=[];fxSeen=0;shownEnd=-1;phase='run';paused=false;myIn.c=0;
      let n=i.n;cpuSeats=[];if(G.cpuFill&&i.o&&i.o.cpu==='1'){while(n<MAX){cpuSeats.push(n);names.push('CPU');n++}}
      if(i.host){S=newMatch(n,i.o||{});S.cpus=cpuSeats.slice()}else{S=null}},
    onState(st,i){info=i;me=i.me;if(!st||typeof st!=='object'||!Array.isArray(st.p))return;
      if(buf.length&&buf[buf.length-1].s.mid!==st.mid){buf=[];fxSeen=0}
      names=seatNames(i);if(Array.isArray(st.cpus))for(const c of st.cpus)names[c]='CPU';
      buf.push({t:performance.now(),s:st});if(buf.length>6)buf.shift()},
    onPeers(i){if(!online)return;info=i;me=i.me;const nn=seatNames(i);for(let k=0;k<nn.length;k++)names[k]=nn[k]},
    onLobby(){if(S)S.ph=S.ph==='end'?'end':'wait';buf=[]},
    onLeave(){online=false;info=null;S=null;buf=[];phase='menu';menu()}});

  requestAnimationFrame(frame);
  menu();
  window['__'+ID]={get S(){return S},start,G,get online(){return online},myIn,end(){if(S){S.ph='end';S.res=G.result(S)||{rank:S.p.map((_,i)=>i),text:''}}},
    auto(){},get s(){return{state:S?S.ph:'menu'}}};
};
})();
