/* Arcade 同時プレイ（別々の端末で一緒に遊ぶ）。kit.js の後、ゲーム本体より前に読む。
   GitHub Pages 版：通信は shared/room.js（PeerJS・WebRTC）。必要になったときに shared/vendor/peerjs.min.js と一緒に読み込む。
   Arcade のリンクを開ける人なら、アカウントなしで誰でも参加できる。
   通信はすべて presence（各端末の「いまの状態」）で行う。閲覧のみの権限の人でも送れ、あとから入った人にも届くため。
   部屋：4 文字のコード。名前付きルーム 'arc-<game>-<code>'。ホームのロビーには、ホストが「募集中の部屋」を出す。
   モード
    turn：手順（全手の配列）を全員が持ち合う。手番の人だけが末尾に足す。誰かが抜けても手順は残り、ホストも引き継がれる。
    live：ホストがゲームを動かし、状態を約 20 回/秒配る。ほかの人は入力だけを送る。
   API
    Net.init({game, title, min, max, mode, options, onStart(info), onMove(mv,i,info), onState(s,info), onPeers(info), onLobby(), onLeave()})
      options: [{k, label, ch:[[値,表示],...], d:既定値}]  ホストが待合室で選ぶ設定
    Net.open()         部屋のシートを開く（ヘッダーの「みんなで」ボタンも同じ）
    Net.on             部屋で対局中か
    Net.info           {code, host, me(席番号。-1 は観戦), seats:[{id,n,on,me}], n, g, o}
    Net.move(mv)       turn：自分の手を足す
    Net.state(s)       live（ホスト）：状態を配る（間引きは Net）
    Net.input(o)       live：自分の入力
    Net.inputs()       live（ホスト）：席ごとの最新の入力
    Net.rematch()      ホスト：同じ顔ぶれで次の対局 / Net.toLobby() ホスト：待合室へ
    Net.leave()
   compact:true（turn）：手ごとに盤面のすべてを載せるゲーム向け。新しい手を足すと、それより前の手は 0 に置き換える（presence を小さく保つ）。onMove には 0 も届くので読み飛ばす。
   mode:'score'：みんなが自分の画面で同時に一人用を遊び、スコアを競う。
    onStart(info) で新しく始める（Math.random は部屋ごとに同じ種で始まる）。Net.score(点, 終わったか) で知らせる。
    low:true なら少ないほど上位（ゴルフの打数など）。unit:'点' など表示の単位。全員が終わると順位を出す。
*/
(function(){
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const ss={get(k){try{return sessionStorage.getItem(k)}catch(e){return null}},set(k,v){try{v===null?sessionStorage.removeItem(k):sessionStorage.setItem(k,v)}catch(e){}}};
const ls={get(k,d){try{const v=localStorage.getItem(k);return v===null?d:v}catch(e){return d}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const AL='abcdefghjkmnpqrstuvwxyz23456789';
const rid=n=>{const r=new Uint32Array(n);try{crypto.getRandomValues(r)}catch(e){for(let i=0;i<n;i++)r[i]=Math.random()*4e9}let s='';for(let i=0;i<n;i++)s+=AL[r[i]%AL.length];return s};
const cleanName=s=>String(s==null?'':s).replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁠-⁯﻿]/g,'').trim().slice(0,12);
const now=()=>Date.now();
let ME=ss.get('arcnet-id');if(!ME||!/^[a-z0-9]{6,12}$/.test(ME)){ME=rid(8);ss.set('arcnet-id',ME)}
let nick=cleanName(ls.get('arcnet-nick',''));

let cfg=null,lobby=null,R=null,code=null,avail='wait',joinAt=0,joining=0,slow=false;
let H=null,hostId=null,lastH=null,iAmHost=false,myH=null;
let players=[],rooms=[],started=null,log=[],applied=0;
let pend={},ptimer=0,plast=0,myInput=null,inSent='',lastS=null;
let view='home',sheetOn=false,lobbyArc='';

const N={get on(){return !!started},info:null,get log(){return log},get available(){return avail},get me(){return ME}};
window.Net=N;

/* ---------- 見た目 ---------- */
const CSS=`
.net-btn{width:auto!important;padding:0 14px;border-radius:22px!important;gap:6px;font-size:15px;font-weight:600;display:inline-flex!important;align-items:center}
.net-btn svg{width:20px;height:20px}.net-btn .nb-t{white-space:nowrap}
.net-btn.live{background:var(--blue)!important;color:#fff!important}
#net-sheet{z-index:54}#net-sheet .sheet{user-select:text;-webkit-user-select:text}
.nf{width:100%;height:48px;border:0;border-radius:12px;background:var(--card);color:var(--ink);font:17px var(--font);padding:0 14px;margin-bottom:14px;-webkit-user-select:text;user-select:text}
.nf:focus{outline:3px solid var(--blue);outline-offset:0}
.nf.code{text-transform:uppercase;letter-spacing:.3em;font-weight:700;text-align:center;font-size:24px;height:56px}
.ncode{font:800 46px/1 var(--display);letter-spacing:.18em;text-align:center;margin:4px 0 4px;font-variant-numeric:tabular-nums}
.nsub{text-align:center;font-size:13px;color:var(--ink2);margin:0 0 14px}
.nrow{display:flex;align-items:center;gap:12px;padding:10px 16px;min-height:52px;font-size:16px}.nrow+.nrow{border-top:.5px solid var(--sep)}
.nrow .av{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:700;font-size:14px;flex:none}
.nrow .nm{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.nrow .tg{font-size:13px;color:var(--ink2)}
.nrow button{height:34px;padding:0 14px;border:0;border-radius:17px;background:var(--blue);color:#fff;font-weight:600;font-size:14px;cursor:pointer}
.nbar{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--ink2);margin:-4px 0 -2px;min-height:22px;flex-wrap:wrap}
.nbar[hidden]{display:none}.nbar b{color:var(--ink)}.nbar .pd{display:inline-flex;align-items:center;gap:5px;padding:2px 9px;border-radius:11px;background:var(--fill)}
#nstK{position:absolute;left:10px;bottom:10px;z-index:4;width:44px;height:44px;border:0;border-radius:50%;background:rgba(16,18,30,.46);color:#fff;display:grid;place-items:center;cursor:pointer;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}#nstK[hidden],#nstP[hidden]{display:none}#nstK svg{width:24px;height:24px}
#nstP{position:absolute;left:10px;bottom:62px;z-index:5;display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:8px;border-radius:20px;background:rgba(16,18,30,.72);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px)}#nstP button{height:44px;padding:0 14px;border:0;border-radius:14px;background:rgba(255,255,255,.16);color:#fff;font:700 14px var(--font);cursor:pointer}
#nstB{position:absolute;left:10px;top:46px;z-index:4;display:grid;gap:6px;justify-items:start;pointer-events:none}.nst{padding:8px 14px;border-radius:16px 16px 16px 5px;background:var(--c);color:#fff;font:800 15px var(--font);box-shadow:0 8px 20px -8px rgba(0,0,0,.6);text-shadow:0 1px 2px rgba(0,0,0,.35);animation:nst 2.6s both}.nst b{display:block;font-size:11px;opacity:.9}@keyframes nst{0%{transform:translateX(-30px) scale(.6);opacity:0}10%{transform:none;opacity:1}85%{opacity:1}100%{opacity:0}}
.nbar .pd i{width:8px;height:8px;border-radius:50%;display:inline-block}.nbar .pd.off{opacity:.45}
.nnote{font-size:13px;color:var(--ink2);margin:-6px 4px 16px;line-height:1.5}
.nseg{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);background:var(--fill);border-radius:9px;padding:2px;margin-bottom:16px}
.nseg button{height:34px;border:0;border-radius:7px;background:transparent;color:var(--ink);font-size:14px;font-weight:500;cursor:pointer}
.nseg button[aria-pressed=true]{background:var(--card);font-weight:600;box-shadow:0 3px 8px rgba(0,0,0,.12)}
.nseg button:disabled{cursor:default}
.ngrid{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:start}.ngrid .nf{margin:0}
.ngrid .pill{width:auto;padding:0 20px;height:56px}
`;
const COLORS=['#007aff','#ff3b30','#34c759','#ff9500','#af52de','#ff2d55','#30b0c7','#5856d6'];
N.color=i=>COLORS[((i%8)+8)%8];
const PEOPLE='<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="8" r="3.6"/><path d="M2.5 19.5c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6v.5h-13z"/><circle cx="17" cy="9" r="2.8"/><path d="M16.2 13.6c3.2-.4 5.8 1.7 5.8 5v.4h-5c0-2.1-.3-3.8-.8-5.4z"/></svg>';

function mountUI(){
  if(document.getElementById('net-sheet'))return;
  const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  const acts=document.querySelector('header .actions');
  const b=document.createElement('button');b.className='icon net-btn';b.id='netBtn';b.setAttribute('aria-label','みんなで遊ぶ（別々の端末で同時プレイ）');
  b.innerHTML=PEOPLE+'<span class="nb-t">みんなで</span>';b.addEventListener('click',()=>N.open());
  if(acts)acts.insertBefore(b,acts.firstChild);else{b.style.cssText='position:fixed;top:max(10px,env(safe-area-inset-top));right:16px;z-index:40;height:44px;border:0;background:var(--fill);color:var(--blue)';document.body.appendChild(b)}
  const bar=document.createElement('div');bar.className='nbar';bar.id='netBar';bar.hidden=true;bar.setAttribute('role','status');
  const hd=document.querySelector('.app>header');if(hd&&hd.parentElement)hd.parentElement.insertBefore(bar,hd.nextSibling);else document.body.appendChild(bar);
  bar.addEventListener('click',()=>N.open());
  const w=document.createElement('div');w.className='sheet-wrap';w.id='net-sheet';
  w.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="net-t"><div class="grab"></div><h2 id="net-t">みんなで遊ぶ</h2><div id="net-b"></div></div>';
  document.body.appendChild(w);
  w.addEventListener('click',e=>{if(e.target===w){hide();return}const a=e.target.closest('[data-na]');if(a)act(a.dataset.na,a)});
  w.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='netCode'){e.preventDefault();act('join')}if(e.key==='Escape')hide()});
  w.addEventListener('input',e=>{if(e.target.id==='netNick'){nick=cleanName(e.target.value);ls.set('arcnet-nick',nick);if(R)pubP()}});
}
function show(){mountUI();render();document.getElementById('net-sheet').classList.add('on');sheetOn=true}
function hide(){const w=document.getElementById('net-sheet');w&&w.classList.remove('on');sheetOn=false}
/* ホームから開いているときは、部屋はホーム（party.js）が受け持つ */
const hub=()=>{try{return parent!==window&&parent.ArcParty||null}catch(e){return null}};
let PT=null,ptT=0;
N.open=()=>{if(!PT){const h=hub();if(h&&!R){h.open(cfg&&cfg.game);return}}if(window.Kit)Kit.hideSheet();show()};
N.win=seat=>{if(PT&&iAmHost&&started)PT.win(started.seats[seat])};
Object.defineProperty(N,'party',{get:()=>!!PT});
Object.defineProperty(N,'cup',{get:()=>!!(PT&&PT.cup)});
N.rank=r=>{if(PT&&iAmHost&&started)PT.rank(r.map(i=>started.seats[i]).filter(Boolean))};
N.change=()=>{if(PT)PT.toLobby()};
function joinParty(P){PT=P;ME=P.me;nick=P.nick||nick;lobby={onPeers(){},presence:()=>Promise.resolve(),join(){return Promise.reject(new Error('party'))}};avail='yes';
  R=P.room();code=P.code;joinAt=P.j;started=null;log=[];applied=0;H=null;hostId=null;myH=null;iAmHost=false;pend={};view='joining';
  if(P.isHost){myH={st:'wait',seats:[],g:0,o:defaults(),v:1};pend.h=myH;iAmHost=true;hostId=ME}
  pubP();R.onPeers(()=>update());show();update();
  /* 全員の画面がそろったら、ホストが自動で始める */
  const t0=now();ptT=setInterval(()=>{if(!R||started){clearInterval(ptT);return}
    if(!iAmHost)return;const n=players.length;if(n>=cfg.min&&(n>=P.count||now()-t0>9000)){clearInterval(ptT);startGame()}},300)}
N.close=hide;

function nameOf(p){return p.n||'プレイヤー'}
function seatRows(){const seats=started?started.seats:null;
  const list=players.slice().sort((a,b)=>a.j-b.j);
  return '<div class="list">'+list.map((p,i)=>{const si=seats?seats.indexOf(p.id):-1;const col=N.color(si>=0?si:i);
    const tags=[p.id===hostId?'ホスト':'',p.id===ME?'あなた':'',seats&&si<0?'観戦':''].filter(Boolean).join('・');
    return '<div class="nrow"><span class="av" style="background:'+col+'">'+esc(nameOf(p).slice(0,1))+'</span><span class="nm">'+esc(nameOf(p))+'</span><span class="tg">'+esc(tags)+'</span></div>'}).join('')+'</div>'}
function optHTML(){const os=(cfg&&cfg.options)||[];if(!os.length)return'';const o=(H&&H.o)||{};
  return os.map(x=>{const cur=String(o[x.k]!=null?o[x.k]:x.d);
    return '<div class="cap">'+esc(x.label)+'</div><div class="nseg">'+x.ch.map(c=>'<button data-na="opt" data-k="'+esc(x.k)+'" data-v="'+esc(c[0])+'" aria-pressed="'+(String(c[0])===cur)+'"'+(iAmHost?'':' disabled')+'>'+esc(c[1])+'</button>').join('')+'</div>'}).join('')}
const INVITE='友だちにも同じ Arcade のリンクを開いてもらい、同じゲームの「みんなで」からこのコードを入れてもらいます。アカウントや登録は要りません。';
function render(){const b=document.getElementById('net-b');if(!b)return;const t=document.getElementById('net-t');let h='';
  const min=cfg?cfg.min:2,max=cfg?cfg.max:2;
  if(avail==='no'){t.textContent='みんなで遊ぶ';
    h='<p>同時プレイの準備ができませんでした。インターネットにつながっているか確かめて、もう一度お試しください。</p><p class="nnote">学校や会社の Wi-Fi では通信が止められていることがあります。そのときはモバイル回線でお試しください。</p>'+(diag?'<p class="nnote" style="opacity:.6">診断: '+esc(diag)+'</p>':'')+'<div class="sheet-acts"><button class="pill" data-na="retry">もう一度つなぐ</button><button class="pill sub" data-na="close">閉じる</button></div>'}
  else if(view==='home'){t.textContent='みんなで遊ぶ';
    const back=ss.get('arcnet-room-'+(cfg&&cfg.game));
    h='<p>'+esc((cfg&&cfg.title)||'')+' を別々の端末で '+(min===max?min+' 人':min+'〜'+max+' 人')+'で遊べます。部屋を作るか、友だちのコードで入ってください。</p>'+
      '<div class="cap">あなたの名前</div><input class="nf" id="netNick" maxlength="12" autocomplete="nickname" placeholder="例：たろう" value="'+esc(nick)+'">'+
      (avail==='wait'?'<p class="nnote">'+(slow?'まだ接続しています。少し時間がかかることがあります…':'接続しています…')+'</p>':'')+
      (back?'<div class="list"><div class="nrow"><span class="nm">部屋 '+esc(back.toUpperCase())+' に戻る</span><button data-na="rejoin">戻る</button></div></div>':'')+
      (rooms.length?'<div class="cap">募集中の部屋</div><div class="list">'+rooms.map(r=>'<div class="nrow"><span class="nm">'+esc(r.n||'だれか')+' の部屋 <span class="tg">'+esc(r.r.toUpperCase())+'・'+r.c+'/'+r.x+' 人</span></span><button data-na="joinlist" data-r="'+esc(r.r)+'">入る</button></div>').join('')+'</div>':'')+
      '<div class="cap">コードで入る</div><div class="ngrid"><input class="nf code" id="netCode" maxlength="4" inputmode="text" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD" aria-label="部屋のコード"><button class="pill" data-na="join"'+(avail==='yes'?'':' disabled')+'>入る</button></div>'+
      '<p class="nnote" style="margin-top:10px">'+esc(INVITE)+'</p>'+
      '<div class="sheet-acts"><button class="pill" data-na="create"'+(avail==='yes'?'':' disabled')+'>部屋を作る</button><button class="pill sub" data-na="close">閉じる</button></div>'}
  else if(PT&&(view==='joining'||view==='wait')){t.textContent='みんなを待っています';h=seatRows()+optHTML()+'<p class="nnote">全員の画面がそろうと、自動で始まります。</p><div class="sheet-acts">'+(iAmHost&&players.length>=min?'<button class="pill" data-na="start">いますぐ始める</button>':'')+'<button class="pill sub" data-na="leave">ゲームを出る</button></div>'}
  else if(view==='joining'){t.textContent='部屋に入っています';h='<div class="ncode">'+esc((code||'').toUpperCase())+'</div><p class="nsub">ホストを探しています…</p><div class="sheet-acts"><button class="pill sub" data-na="leave">やめる</button></div>'}
  else if(view==='wait'){t.textContent=iAmHost?'あなたの部屋':'待合室';const cnt=players.length;
    h='<div class="ncode">'+esc((code||'').toUpperCase())+'</div><p class="nsub">部屋のコード・'+cnt+' 人（'+(min===max?min:min+'〜'+max)+' 人で遊べます）</p>'+seatRows()+optHTML()+
      '<p class="nnote">'+esc(INVITE)+'</p>'+
      '<div class="sheet-acts">'+(iAmHost?'<button class="pill" data-na="start"'+(cnt>=min?'':' disabled')+'>'+(cnt>=min?'はじめる'+(cnt>max?'（先着 '+max+' 人）':''):'あと '+(min-cnt)+' 人を待っています')+'</button>':'<button class="pill" disabled>ホストの開始を待っています</button>')+
      '<button class="pill sub" data-na="copy">コードをコピー</button><button class="pill sub" data-na="leave">部屋を出る</button></div>'}
  else if(view==='play'){t.textContent='部屋 '+(code||'').toUpperCase();
    h='<p>'+(started&&started.seats.indexOf(ME)<0?'観戦しています。':'対局中です。')+'</p>'+seatRows()+
      '<div class="sheet-acts"><button class="pill" data-na="close">ゲームに戻る</button>'+(iAmHost&&cfg.mode==='score'&&SC&&!SC.shown?'<button class="pill sub" data-na="finish">ここで結果を出す</button>':'')+(PT?(iAmHost?'<button class="pill sub" data-na="again">最初からやり直す</button><button class="pill sub" data-na="change">ほかのゲームにする</button>':'')+'<button class="pill sub" data-na="leave">ゲームを出る</button></div>':(iAmHost?'<button class="pill sub" data-na="lobby">待合室に戻す</button>':'')+'<button class="pill sub" data-na="leave">部屋を出る</button></div>')}
  b.innerHTML=h}

function act(a,el){
  if(a==='close'){hide();return}
  if(a==='create'){create();return}
  if(a==='join'){const v=(document.getElementById('netCode')||{}).value||'';enter(v);return}
  if(a==='joinlist'){enter(el.dataset.r);return}
  if(a==='rejoin'){enter(ss.get('arcnet-room-'+cfg.game)||'');return}
  if(a==='leave'){N.leave();return}
  if(a==='retry'){if(!lobby)connect();return}
  if(a==='change'){N.change();return}
  if(a==='again'){hide();N.rematch();return}
  if(a==='start'){startGame();return}
  if(a==='lobby'){N.toLobby();hide();return}
  if(a==='finish'){if(SC){SC.force=1;hide();update()}return}
  if(a==='copy'){try{navigator.clipboard.writeText((code||'').toUpperCase()).then(()=>toast('コードをコピーしました'),()=>toast('コード '+(code||'').toUpperCase()))}catch(e){toast('コード '+(code||'').toUpperCase())}return}
  if(a==='opt'&&iAmHost){const o=Object.assign({},(myH&&myH.o)||{});o[el.dataset.k]=el.dataset.v;setH(Object.assign({},myH,{o}));render();return}}
const toast=t=>{try{window.Kit&&Kit.toast(t)}catch(e){}};
const tone=(...a)=>{try{window.Kit&&Kit.tone(...a)}catch(e){}};

/* ---------- 接続 ---------- */
/* 通信の部品（PeerJS と room.js）は、みんなでを使うときに読み込む */
const BASE=(()=>{try{const c=document.currentScript;if(c&&c.src)return c.src}catch(e){}
  const ss=document.getElementsByTagName('script');for(let i=ss.length-1;i>=0;i--){if(/shared\/net\.js/.test(ss[i].src||''))return ss[i].src}return location.href})();
function loadScript(rel){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=new URL(rel,BASE).href;s.async=true;
  s.onload=()=>res();s.onerror=()=>rej(new Error('load '+rel));document.head.appendChild(s)})}
let libP=null;
function loadLib(){if(window.ArcRoom&&window.Peer)return Promise.resolve();
  return libP||(libP=(window.Peer?Promise.resolve():loadScript('vendor/peerjs.min.js')).then(()=>window.ArcRoom?null:loadScript('room.js')).catch(e=>{libP=null;throw e}))}
let tries=0,diag='';
async function connect(){const hp=hub();if(hp&&hp.live(cfg.game)){joinParty(hp);return}if(hp){avail='yes';return}
  const my=++tries;avail='wait';slow=false;render();
  try{await loadLib()}catch(e){if(my!==tries)return;diag='lib';avail='no';render();return}
  if(my!==tries)return;
  if(!window.ArcRoom||!window.Peer){diag='lib2';avail='no';render();return}
  lobby=window.ArcRoom;avail='yes';slow=false;
  try{lobby.onPeers(ch=>{readRooms(ch&&ch.peers||[])})}catch(e){}
  render()}
function readRooms(ps){if(!cfg)return;const out=[];
  for(const p of ps){if(p.sameTab)continue;const a=p.presence&&p.presence.arc;if(!a||typeof a!=='object')continue;
    if(a.g!==cfg.game||a.s!=='wait'||typeof a.r!=='string'||!/^[a-z0-9]{4}$/.test(a.r))continue;
    out.push({r:a.r,n:cleanName(a.n),c:Math.max(0,Math.min(99,+a.c||0)),x:Math.max(1,Math.min(99,+a.x||0))})}
  rooms=out.slice(0,8);if(sheetOn&&view==='home')render()}
function lobbyPub(){if(!lobby)return;let v=null;
  if(R&&iAmHost&&code)v={g:cfg.game,r:code,n:nick,c:players.length,x:cfg.max,s:started?'play':'wait'};
  const k=JSON.stringify(v);if(k===lobbyArc)return;lobbyArc=k;
  lobby.presence({arc:v}).catch(()=>{})}

/* 前に開いていたゲームの部屋が残っていたら出る（iframe を閉じても出られなかった時のため） */
function cleanupStale(){try{const P=parent!==window?parent:null;if(P&&P.__arcNet&&P.__arcNet.leave&&P.__arcNet.owner!==window){P.__arcNet.leave()}}catch(e){}}
function registerStale(){try{const P=parent!==window?parent:null;if(P)P.__arcNet={owner:window,leave:()=>{try{R&&R.leave()}catch(e){}try{lobby&&lobby.presence({arc:null})}catch(e){}}}}catch(e){}}

const roomName=c=>('arc-'+cfg.game+'-'+c).toLowerCase().replace(/[^a-z0-9_.-]/g,'').slice(0,48);
async function create(){if(!lobby||!cfg)return;if(!nick){focusNick();return}
  await join(rid(4),true)}
function focusNick(){const n=document.getElementById('netNick');if(n){n.focus();toast('名前を入れてください')}}
async function enter(v){if(!lobby||!cfg)return;if(!nick){focusNick();return}
  const c=String(v||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  if(!/^[a-z0-9]{4}$/.test(c)){toast('4 文字のコードを入れてください');return}
  await join(c,false)}
async function join(c,asHost){if(R)await N.leave(true);
  cleanupStale();code=c;view='joining';render();const my=++joining;
  let r=null;try{r=await lobby.join(roomName(c),{create:!!asHost})}catch(e){r=null;
    toast(e&&e.code==='not_found'?'その部屋は見つかりませんでした。コードを確かめてください':e&&(e.code==='server'||e.code==='nolib')?'つなぐためのサーバーに届きませんでした':'部屋に入れませんでした');}
  if(my!==joining){try{r&&r.leave()}catch(e){}return}
  if(!r){code=null;view='home';render();return}
  R=r;registerStale();joinAt=now();ss.set('arcnet-room-'+cfg.game,c);
  started=null;log=[];applied=0;H=null;hostId=null;myH=null;iAmHost=false;pend={};myInput=null;inSent='';lastS=null;
  if(asHost){myH={st:'wait',seats:[],g:0,o:defaults(),v:1};pend.h=myH;iAmHost=true;hostId=ME}
  pubP();
  R.onPeers(()=>update(),e=>{if(R===r){toast('部屋との接続が切れました');N.leave(true)}});
  R.onConnection(on=>{if(!on)setTimeout(()=>{if(R===r&&!r.connected())bar()},2500);else bar()});
  setTimeout(()=>{if(R===r&&!H&&view==='joining'){toast('その部屋は見つかりませんでした');N.leave()}},9000);
  update()}
function defaults(){const o={};for(const x of (cfg.options||[]))o[x.k]=String(x.d);return o}
function pubP(){pub({p:{id:ME,n:nick||'プレイヤー',j:joinAt,a:window.Kit&&Kit.AV?Kit.AV.mine():''}})}
function pub(patch){if(!R)return;Object.assign(pend,patch);if(ptimer)return;
  const wait=Math.max(0,33-(now()-plast));ptimer=setTimeout(flush,wait)}
function flush(){ptimer=0;if(!R){pend={};return}const p=pend;pend={};plast=now();
  if(!Object.keys(p).length)return;
  R.presence(p).catch(e=>{if(e&&e.code==='invalid_argument')console.warn('Net: presence too large',e.message)})}
function setH(h){myH=h;pub({h})}

/* ---------- スタンプ：対戦中の短いひとこと ---------- */
const SAY=['よろしく！','ナイス！','やられた！','もう一回！','はやい！','ごめん！','ありがとう！','まだまだ！'];
let stSeen={},stN=0,stBox=null,stAt=0;
function stamps(list){for(const p of list){const e=p.pres&&p.pres.e;if(p.me||!Array.isArray(e)||typeof e[0]!=='number'||!SAY[e[1]])continue;if(!(p.id in stSeen)){stSeen[p.id]=e[0];if(now()-stAt>4000&&!started)continue}else if(stSeen[p.id]===e[0])continue;stSeen[p.id]=e[0];bubble(p,SAY[e[1]])}}
function bubble(p,t){const b=document.querySelector('.board')||document.body;let w=document.getElementById('nstB');if(!w){w=document.createElement('div');w.id='nstB';b.appendChild(w)}const si=started?started.seats.indexOf(p.id):0,d=document.createElement('div');d.className='nst';d.style.setProperty('--c',N.color(Math.max(0,si)));d.innerHTML='<b>'+esc(nameOf(p))+'</b>'+esc(t);w.appendChild(d);while(w.children.length>3)w.firstChild.remove();tone(880,.05,'triangle',.05);setTimeout(()=>d.remove(),2600)}
function sayUI(){const b=document.querySelector('.board');if(!b||document.getElementById('nstK'))return;const k=document.createElement('button');k.id='nstK';k.type='button';k.hidden=true;k.setAttribute('aria-label','ひとことを送る');k.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3.5c-5 0-9 3.2-9 7.3 0 2.3 1.3 4.3 3.3 5.7-.1 1.2-.6 2.4-1.6 3.5 1.900-.2 3.500-.9 4.700-1.900.8.2 1.700.3 2.600.3 5 0 9-3.300 9-7.600s-4-7.300-9-7.300z"/></svg>';b.appendChild(k);
  stBox=document.createElement('div');stBox.id='nstP';stBox.hidden=true;stBox.innerHTML=SAY.map((t,i)=>'<button type="button" data-say="'+i+'">'+t+'</button>').join('');b.appendChild(stBox);
  k.addEventListener('click',e=>{e.stopPropagation();stBox.hidden=!stBox.hidden});stBox.addEventListener('click',e=>{const q=e.target.closest('[data-say]');if(!q)return;stBox.hidden=true;if(now()-stAt<900)return;stAt=now();const i=+q.dataset.say;pub({e:[++stN,i]});bubble({id:ME,n:nick},SAY[i])})}
/* ---------- 部屋の状態を読む ---------- */
function validH(h){return h&&typeof h==='object'&&Array.isArray(h.seats)&&h.seats.length<=8&&h.seats.every(s=>typeof s==='string')&&typeof h.g==='number'&&(h.st==='wait'||h.st==='play')}
function update(){if(!R)return;const ps=R.peers();const seen={};const list=[];
  for(const p of ps){const pr=p.presence||{};const q=pr.p;if(!q||typeof q.id!=='string'||!/^[a-z0-9]{6,12}$/.test(q.id))continue;
    const x={id:q.id,n:cleanName(q.n),a:q.a,j:+q.j||0,peer:p.peer,pres:pr,me:!!p.sameTab};
    if(seen[x.id]&&!x.me)continue;seen[x.id]=x;}
  for(const k in seen)list.push(seen[k]);
  if(!seen[ME])list.push({id:ME,n:nick,a:window.Kit&&Kit.AV?Kit.AV.mine():'',j:joinAt,peer:'',pres:Object.assign({},pend,myH?{h:myH}:{}),me:true});
  players=list;
  /* ホスト：h を出している人のうち一番早く入った人 */
  let hosts=list.filter(x=>validH(x.id===ME?myH:x.pres.h)).sort((a,b)=>a.j-b.j||(a.id<b.id?-1:1));
  if(iAmHost&&hosts.length&&hosts[0].id!==ME){iAmHost=false;myH=null;pub({h:null});hosts=hosts.filter(x=>x.id!==ME)}
  if(!hosts.length&&lastH&&view!=='joining'){/* ホストが抜けた：残った人で一番早く入った人が引き継ぐ */
    const first=list.slice().sort((a,b)=>a.j-b.j||(a.id<b.id?-1:1))[0];
    if(first&&first.id===ME){const h=Object.assign({},lastH);if((cfg.mode==='live')&&h.st==='play')h.st='wait';iAmHost=true;setH(h);hostId=ME;toast('ホストを引き継ぎました');hosts=[{id:ME,pres:{h}}]}}
  const hp=hosts[0];
  if(hp){H=hp.id===ME?myH:hp.pres.h;hostId=hp.id;lastH=H}else{H=null;hostId=null}
  iAmHost=!!(H&&hostId===ME);
  if(H){
    if(H.st==='play'&&(!started||started.g!==H.g)){begin()}
    else if(H.st==='wait'){if(started){started=null;if(cfg.mode==='score'){SC=null;hideRank();Math.random=RND}N.info=info();view='wait';try{cfg.onLobby&&cfg.onLobby()}catch(e){console.error(e)}show()}else if(view==='joining'){view='wait';tone(660,.06);render()}}
  }
  stamps(list);
  if(started){N.info=info();
    if(cfg.mode==='turn')syncLog();
    else if(!iAmHost){const hp2=list.find(x=>x.id===hostId);const s=hp2&&hp2.pres.s;if(s&&s!==lastS&&s.g===started.g){lastS=s;try{cfg.onState&&cfg.onState(s.d,N.info)}catch(e){console.error(e)}}}
    if(cfg.mode==='score')scoreTick();
    try{cfg.onPeers&&cfg.onPeers(N.info)}catch(e){console.error(e)}}
  lobbyPub();bar();if(sheetOn&&view!=='home')render()}
function info(){const seats=(started?started.seats:[]).map(id=>{const p=players.find(x=>x.id===id);return{id,n:p?nameOf(p):(started.names&&started.names[id])||'プレイヤー',a:p?p.a:'',on:!!p,me:id===ME}});
  return{code,host:iAmHost,me:started?started.seats.indexOf(ME):-1,seats,n:seats.length,g:started?started.g:0,o:(H&&H.o)||{}}}
function begin(){const names={};for(const id of H.seats){const p=players.find(x=>x.id===id);if(p)names[id]=nameOf(p)}
  started={g:H.g,seats:H.seats.slice(),names};log=[];applied=0;lastS=null;myInput=null;inSent='';
  if(cfg.mode==='turn')pub({m:{g:H.g,l:[]}});else pub({s:null,i:null});
  if(cfg.mode==='score')scoreBegin();
  view='play';N.info=info();hide();tone(880,.08,'triangle',.06);
  try{cfg.onStart&&cfg.onStart(N.info)}catch(e){console.error(e)}
  if(cfg.mode==='turn')syncLog()}
function startGame(){if(!iAmHost)return;let ps=players.slice().sort((a,b)=>a.j-b.j);
  if(PT){/* ホストは必ず席 0。定員より多いときは、ほかの人が順番に入る */const o=ps.filter(x=>x.id!==ME),k=o.length>cfg.max-1?(((myH&&myH.g)||0)*(cfg.max-1))%o.length:0;ps=[ps.find(x=>x.id===ME)].concat(o.slice(k),o.slice(0,k)).filter(Boolean)}
  const seats=ps.slice(0,cfg.max).map(x=>x.id);
  if(seats.length<cfg.min){toast('人数が足りません');return}
  setH(Object.assign({},myH,{st:'play',seats,g:((myH&&myH.g)||0)+1}));update()}
N.rematch=()=>{if(!iAmHost||!myH)return;if(PT){startGame();return}const on=myH.seats.filter(id=>players.some(p=>p.id===id));
  if(on.length<cfg.min){N.toLobby();return}
  setH(Object.assign({},myH,{st:'play',seats:on,g:myH.g+1}));update()};
N.toLobby=()=>{if(!iAmHost||!myH)return;setH(Object.assign({},myH,{st:'wait'}));update()};

/* turn：手順を持ち合う */
const same=(a,b)=>(cfg.compact&&(a===0||b===0))||JSON.stringify(a)===JSON.stringify(b);
function syncLog(){const g=started.g;let best=log;
  for(const p of players){if(p.id===ME)continue;const m=p.pres.m;if(!m||m.g!==g||!Array.isArray(m.l))continue;
    if(m.l.length>best.length){let ok=true;for(let i=0;i<log.length;i++)if(!same(m.l[i],log[i])){ok=false;break}if(ok)best=m.l}}
  if(best!==log){log=best.slice();pub({m:{g,l:log}})}
  /* 二人がほぼ同時に指して手順が食い違ったら、ホストの手順に合わせて盤を作り直す */
  if(!iAmHost&&best===log){const hp=players.find(x=>x.id===hostId),hm=hp&&hp.pres.m;
    if(hm&&hm.g===g&&Array.isArray(hm.l)){let bad=false;const n=Math.min(hm.l.length,log.length);for(let i=0;i<n;i++)if(!same(hm.l[i],log[i])){bad=true;break}
      if(bad){log=hm.l.slice();applied=0;pub({m:{g,l:log}});try{cfg.onStart&&cfg.onStart(N.info)}catch(e){console.error(e)}}}}
  apply()}
function apply(){while(applied<log.length){const i=applied++;try{cfg.onMove&&cfg.onMove(log[i],i,N.info)}catch(e){console.error(e)}}}
N.move=mv=>{if(!started||cfg.mode!=='turn')return false;log=(cfg.compact?log.map(()=>0):log).concat([mv]);pub({m:{g:started.g,l:log}});apply();return true};

/* live：ホストが状態、ほかは入力 */
N.state=s=>{if(!started||!iAmHost)return;pub({s:{g:started.g,d:s}})};
N.input=o=>{myInput=o;if(!started||(iAmHost&&cfg.mode!=='score'))return;const k=JSON.stringify(o);if(k===inSent)return;inSent=k;pub({i:o})};
N.inputs=()=>{if(!started)return[];return started.seats.map(id=>{if(id===ME)return myInput;const p=players.find(x=>x.id===id);return p?(p.pres.i||null):null})};

/* score：同時に一人用を遊んでスコアを競う */
let SC=null;const RND=Math.random;
function seedOf(){return (code||'')+'-'+(started?started.g:0)}
function scoreBegin(){SC={g:started.g,sc:null,done:false,shown:false,t0:now()};myInput={g:started.g,sc:null,d:0};inSent='';
  try{if(window.Kit&&Kit.rng)Math.random=Kit.rng('arc-'+cfg.game+'-'+seedOf())}catch(e){Math.random=RND}
  hideRank();N.input(myInput)}
N.score=(sc,done)=>{if(!started||cfg.mode!=='score'||!SC||SC.done)return;if(started.seats.indexOf(ME)<0)return;
  sc=Math.round(+sc||0);if(sc===SC.sc&&!done)return;SC.sc=sc;if(done){SC.done=true}
  N.input({g:started.g,sc,d:done?1:0});if(iAmHost)update();else{bar()}};
function standings(){const ins=N.inputs();return started.seats.map((id,i)=>{const p=players.find(x=>x.id===id);const v=ins[i];const ok=v&&v.g===started.g;
  return{i,id,n:p?nameOf(p):(started.names||{})[id]||'プレイヤー',on:!!p,me:id===ME,sc:ok&&typeof v.sc==='number'?v.sc:null,d:ok&&!!v.d}})}
function ranked(L){const lo=!!cfg.low;return L.slice().sort((a,b)=>(a.sc===null)-(b.sc===null)||(lo?(b.d-a.d)||a.sc-b.sc:b.sc-a.sc)||a.i-b.i)}
function scoreTick(){if(!started||!SC)return;
  if(iAmHost){const L=standings();const all=SC.force||L.every(x=>x.d||!x.on);const st={g:started.g,L:L.map(x=>[x.sc,x.d?1:0]),f:all?1:0};
    const k=JSON.stringify(st);if(k!==SC.hk){SC.hk=k;N.state(st);if(all)showRank(st)}}
  else{const hp=players.find(x=>x.id===hostId);const s=hp&&hp.pres.s;if(s&&s.g===started.g&&s.d&&s.d.g===started.g&&s.d.f)showRank(s.d)}}
function showRank(st){if(!SC||SC.shown)return;SC.shown=true;const u=cfg.unit||'';
  const L=standings().map((x,i)=>Object.assign(x,{sc:st.L[i]?st.L[i][0]:x.sc,d:st.L[i]?!!st.L[i][1]:x.d}));const R2=ranked(L);
  const lo=!!cfg.low,better=(a,b)=>a.sc!==null&&(b.sc===null||(lo?(a.d&&!b.d)||(a.d===b.d&&a.sc<b.sc):a.sc>b.sc));const pl=x=>1+R2.filter(y=>better(y,x)).length;
  const meR=R2.find(x=>x.me),mi=meR?pl(meR)-1:-1,tie=meR&&R2.some(y=>!y.me&&y.sc===meR.sc);
  mountUI();let w=document.getElementById('net-rank');if(!w){w=document.createElement('div');w.className='sheet-wrap';w.id='net-rank';document.body.appendChild(w);
    w.addEventListener('click',e=>{if(e.target===w){hideRank();return}const a=e.target.closest('[data-nr]');if(!a)return;const v=a.dataset.nr;
      if(v==='again'){hideRank();N.rematch()}else if(v==='room'){hideRank();if(PT&&iAmHost)N.change();else N.open()}else hideRank()})}
  const title=mi===0?(tie?'同点で 1 位':'あなたの勝ち'):mi>0?(mi+1)+' 位':'結果';
  w.innerHTML='<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div><h2>'+esc(title)+'</h2><div class="list">'+R2.map((x,k)=>'<div class="nrow"><span class="av" style="background:'+N.color(x.i)+'">'+pl(x)+'</span><span class="nm">'+esc(x.n)+(x.me?'（あなた）':'')+'</span><span class="tg" style="color:var(--ink);font-weight:700">'+(x.sc===null?'—':esc(x.sc+' '+u)+(x.d?'':'（途中）'))+'</span></div>').join('')+'</div>'+
    '<div class="sheet-acts">'+(iAmHost?'<button class="pill" data-nr="again">もう一回</button>':'<button class="pill" disabled>ホストの次の対局を待っています</button>')+'<button class="pill sub" data-nr="room">'+(PT&&iAmHost?'ほかのゲーム':'部屋')+'</button><button class="pill sub" data-nr="close">閉じる</button></div></div>';
  if(iAmHost&&R2[0]&&R2[0].sc!==null&&!tie)N.win(R2[0].i);if(mi===0&&window.Kit&&Kit.fx)Kit.fx.confetti();
  try{window.Kit&&Kit.hideSheet()}catch(e){}
  requestAnimationFrame(()=>w.classList.add('on'));tone(mi===0?988:660,.12,'triangle',.06)}
function hideRank(){const w=document.getElementById('net-rank');w&&w.classList.remove('on')}
N.waitRank=()=>{if(!SC||!SC.done||SC.shown)return false;toast('ほかの人が終わるのを待っています');return true};

N.leave=async(silent)=>{if(PT&&!silent){try{parent.postMessage('arcade:close','*')}catch(e){}return}const r=R;R=null;joining++;
  if(r){try{await r.leave()}catch(e){}}
  if(lobby){lobbyArc='';try{lobby.presence({arc:null}).catch(()=>{})}catch(e){}}
  if(cfg&&cfg.mode==='score'){Math.random=RND;SC=null;hideRank()}
  const was=!!started;started=null;H=null;lastH=null;myH=null;iAmHost=false;hostId=null;players=[];code=null;log=[];applied=0;pend={};clearTimeout(ptimer);ptimer=0;
  if(!silent)ss.set('arcnet-room-'+(cfg&&cfg.game),null);
  view='home';N.info=null;bar();
  if(!silent){render();try{cfg&&cfg.onLeave&&cfg.onLeave(was)}catch(e){console.error(e)}}};

let barK='';
function bar(){const b=document.getElementById('netBar'),btn=document.getElementById('netBtn');if(!b)return;sayUI();const kk=document.getElementById('nstK');if(kk){kk.hidden=!(R&&started&&players.length>1);if(kk.hidden&&stBox)stBox.hidden=true}
  if(!R){b.hidden=true;barK='';btn&&btn.classList.remove('live');return}
  btn&&btn.classList.add('live');b.hidden=false;
  const seats=started?started.seats:null;const conn=R.connected?R.connected():true;
  const ps=(seats?seats.map(id=>players.find(p=>p.id===id)||{id,n:(started.names||{})[id]||'?',off:true}):players.slice().sort((a,b)=>a.j-b.j));
  const scs=(started&&cfg.mode==='score'&&SC)?standings():null;
  const html='<span>部屋 <b>'+esc((code||'').toUpperCase())+'</b>'+(conn?'':'（再接続中…）')+'</span>'+ps.map((p,i)=>'<span class="pd'+(p.off?' off':'')+'"><i style="background:'+N.color(i)+'"></i>'+esc(nameOf(p))+(p.id===ME?'（あなた）':'')+(scs&&scs[i]?' <b>'+(scs[i].sc===null?'—':esc(String(scs[i].sc)))+'</b>'+(scs[i].d?' ✓':''):'')+'</span>').join('');if(html!==barK){barK=html;b.innerHTML=html}}

N.init=o=>{cfg=Object.assign({min:2,max:2,mode:'turn',options:[]},o);mountUI();connect();
  const bye=()=>{if(R){const r=R;R=null;try{r.leave()}catch(e){}}if(lobby){try{lobby.presence({arc:null})}catch(e){}}};
  addEventListener('pagehide',bye);
  const back=document.getElementById('back');if(back)back.addEventListener('click',bye)};
N._dbg=()=>({players,H,hostId,iAmHost,started,log,view,code,rooms})
})();
