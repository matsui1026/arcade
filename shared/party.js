/* Arcade のパーティー：ホーム画面が部屋につながり続け、ゲームを変えても同じ顔ぶれで遊べる。index.html が読み込む。
   ・部屋：4 文字のコード。招待リンク …/#join=CODE と QR コードで入れる
   ・オンラインで相手を探す：公開の待合室（open-1 〜 open-6）に順に入り、2 人以上になったら自動で始まる
   ・ゲーム（iframe の net.js）は parent.ArcParty.room(game) で「仮の部屋」を受け取る。形は ArcRoom の room と同じ
   presence の中身：u 本人 {id,n,j} / ph ホストが出す進行 {st:'lobby'|'game', game, q 通し番号, w 勝ち数} / want ホストへのお願い / g ゲーム用 {q, d}
*/
(function(){
'use strict';
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const AL='abcdefghjkmnpqrstuvwxyz23456789';
const rid=n=>{const r=new Uint32Array(n);crypto.getRandomValues(r);let s='';for(const x of r)s+=AL[x%AL.length];return s};
const clean=s=>String(s==null?'':s).replace(/[\p{C}]/gu,'').trim().slice(0,12);
const copy=o=>JSON.parse(JSON.stringify(o));
const ss={get(k){try{return sessionStorage.getItem(k)}catch(e){return null}},set(k,v){try{v==null?sessionStorage.removeItem(k):sessionStorage.setItem(k,v)}catch(e){}}};
const COL=['#1f8bff','#ff3b5f','#2fcf5b','#ffa51f','#af52de','#ff2d8a','#30b0c7','#5856d6'];
const OPEN_MAX=4,OPEN_SLOTS=6;
let api=null,ME=ss.get('arcnet-id');if(!ME||!/^[a-z0-9]{6,12}$/.test(ME)){ME=rid(8);ss.set('arcnet-id',ME)}
let nick=clean(Kit.store.get('arcnet-nick',''));
let R=null,code='',open=false,j=0,busy='',myPh=null,lastPh=null,ph=null,hostId=null,mem=[],seenQ=0,inGame=false,want=null,wantSeen={},pref=null,pendGame=null,cd=0,cdT=0,joinTok=0,G2=null,shown=false,wantN=0,codeIn='',wasHost=false;

/* ---------- 通信の部品 ---------- */
let libP=null;const load=s=>new Promise((ok,no)=>{const e=document.createElement('script');e.src='shared/'+s;e.onload=ok;e.onerror=()=>no(new Error(s));document.head.appendChild(e)});
const lib=()=>libP||(libP=Promise.all([load('vendor/peerjs.min.js'),load('vendor/qrcode.min.js')]).then(()=>load('room.js')).catch(e=>{libP=null;throw e}));
const pub=p=>{if(R)R.presence(copy(p)).catch(()=>{})};
const pubU=()=>pub({u:{id:ME,n:nick||'プレイヤー',j,a:Kit.AV.mine()}});
const face=(m,i)=>Avatar.img(m.a,COL[i%8],()=>{html='';render()})||esc(m.n.slice(0,1));
function setPh(p){myPh=p;pub({ph:p});update()}
const isHost=()=>!!(R&&hostId===ME);

function read(){const o=[],seen={};for(const p of R.peers()){const u=p.presence&&p.presence.u;if(!u||typeof u.id!=='string'||!/^[a-z0-9]{6,12}$/.test(u.id)||seen[u.id])continue;seen[u.id]=1;o.push({id:u.id,n:clean(u.n)||'プレイヤー',a:Kit.AV.ok(u.a),j:+u.j||0,me:!!p.sameTab,pr:p.presence})}
  return o.sort((a,b)=>a.j-b.j||(a.id<b.id?-1:1)).slice(0,8)}
const okCup=c=>!c||typeof c==='object'&&Array.isArray(c.L)&&c.L.length<8&&c.L.every(id=>api.games.some(g=>g.id===id&&g.mp===2))&&typeof c.i==='number'&&c.p&&typeof c.p==='object';
const okPh=h=>okCup(h&&h.cup)&&h&&typeof h==='object'&&typeof h.q==='number'&&(h.st==='lobby'||h.st==='game'&&api.games.some(g=>g.id===h.game&&g.mp));
function update(){if(!R)return;const before=mem.length;mem=read();
  if(before&&mem.length>before&&shown){Kit.chord([659,880],.07,'triangle',.05);Kit.buzz(8)}
  let hs=mem.map(m=>({id:m.id,j:m.j,h:m.id===ME?myPh:m.pr.ph})).filter(x=>okPh(x.h)).sort((a,b)=>a.j-b.j||(a.id<b.id?-1:1));
  if(myPh&&hs.length&&hs[0].id!==ME){myPh=null;pub({ph:null});hs=hs.filter(x=>x.id!==ME)}
  if(!hs.length&&lastPh&&mem.length&&mem[0].id===ME){myPh=Object.assign({},lastPh);pub({ph:myPh});hs=[{id:ME,h:myPh}];if(mem.length>1)Kit.toast('あなたが部屋のホストになりました')}
  if(hs[0]){ph=hs[0].h;hostId=hs[0].id;lastPh=ph}
  if(isHost()&&!wasHost)for(const m of mem)if(m.pr.want)wantSeen[m.id]=m.pr.want.n;
  wasHost=isHost();
  if(isHost())for(const m of mem){const w=m.pr.want;if(m.id===ME||!w||typeof w.n!=='number'||wantSeen[m.id]===w.n)continue;wantSeen[m.id]=w.n;if(ph.st==='lobby'&&w.cup){startCup(+w.cup);return}if(ph.st==='lobby'&&api.games.some(g=>g.id===w.game&&g.mp)){start(w.game);return}}
  if(ph){
    if(ph.st==='game'&&ph.q!==seenQ){seenQ=ph.q;inGame=true;hide();G2=null;api.launch(ph.game)}
    else if(ph.st==='lobby'&&inGame){inGame=false;seenQ=ph.q;G2=null;api.close();if(!ph.cup)show()}}
  auto();cupView();if(G2)for(const f of G2.cb)try{f()}catch(e){}
  render()}
/* 相手さがし：2 人そろったら数えて始める */
function auto(){const cp=ph&&ph.cup,cupGo=!!(cp&&cp.i<cp.L.length&&!cp.stop),go=isHost()&&ph&&ph.st==='lobby'&&mem.length>=2&&(cp?cupGo:open&&!ph.held);if(!go){if(cdT){clearInterval(cdT);cdT=0;cd=0}return}
  if(cdT)return;cd=cp?(cp.i?12:7):4;cdT=setInterval(()=>{cd--;if(cd<=0){clearInterval(cdT);cdT=0;const c=ph&&ph.cup;start(c?c.L[c.i]:pref||pick())}else{if(cd<4)Kit.tone(660,.05,'triangle',.04);cupView();render()}},1000)}
function pick(){const n=mem.length,L=api.games.filter(g=>g.mp===2&&(g.max||2)>=Math.min(4,n));return L[Math.floor(Math.random()*L.length)].id}
/* 大会：ホストが種目を決め、終わるたびに点を足す */
function startCup(n){if(!isHost()||mem.length<2)return;if(cdT){clearInterval(cdT);cdT=0;cd=0}setPh(Object.assign({},ph,{held:1,cup:{L:ArcCup.draw(n===5?5:3,Math.min(4,mem.length)),i:0,p:{},c:{}}}))}
function endCup(){const c=ph&&ph.cup;if(isHost())setPh(Object.assign({},ph,{held:1,cup:null}));cupSeen=c?JSON.stringify(c.L):'';ArcCup.hide()}
let cupSeen='',cupDone='';
function cupView(){const c=ph&&ph.cup;if(!c||!R||ph.st!=='lobby'||JSON.stringify(c.L)===cupSeen){if(cupOn){cupOn=false;ArcCup.hide()}return}
  cupOn=true;const end=c.i>=c.L.length,H=isHost(),e=mem.slice(0,8).map((m,i)=>({n:m.me?m.n+'（自分）':m.n,av:m.a,col:COL[i%8],p:+c.p[m.id]||0,c:+(c.c||{})[m.id]||0}));
  if(end){const k=JSON.stringify([c.L,c.p]);if(cupDone!==k){cupDone=k;const s=ArcCup.stat(),b=Math.max(...e.map(x=>x.p)),me=e[mem.findIndex(m=>m.me)];s.n++;if(me&&me.p===b)s.w++;Kit.store.set('arcade-cups',JSON.stringify(s));Kit.store.set('arcade-pcup',(+Kit.store.get('arcade-pcup',0)||0)+1);Kit.day(null,me&&me.p===b?60:30)}}
  ArcCup.paint({e,L:c.L,i:c.i,key:'p'+c.i,go:end?'とじる':H?(cd>0?'始める（'+cd+'）':'始める'):'',wait:!end&&!H?(c.stop?'ホストの再開を待っています':'まもなく始まります'):'',sub:end?'':'大会をやめる',
    on(k){if(k==='go'){if(end)endCup();else start(c.L[c.i]);return}if(H)endCup();else leave()}})}
let cupOn=false;
function start(id){if(!isHost())return;setPh(Object.assign({},ph,{st:'game',game:id,q:(ph.q||0)+1,held:0}))}

/* ---------- 入る・出る ---------- */
async function join(name,label,create,isOpen){const tok=++joinTok;await drop();busy=isOpen?'相手をさがしています…':create?'部屋を作っています…':'部屋に入っています…';show();
  try{await lib();if(tok!==joinTok)return false;const r=await ArcRoom.join(name,{create});if(tok!==joinTok){r.leave();return false}
    R=r;code=label;open=isOpen;j=Date.now();mem=[];ph=lastPh=myPh=null;hostId=null;seenQ=0;inGame=false;wantSeen={};wantN=0;wasHost=false;
    if(r.isHub){myPh={st:'lobby',q:0,w:{}};pub({ph:myPh})}
    pubU();r.onPeers(update,()=>{if(R===r){Kit.toast('部屋との接続が切れました');leave()}});r.onConnection(()=>render());
    ss.set('arc-party',isOpen?null:code);busy='';update();return true}
  catch(e){if(tok!==joinTok)return false;busy='';ss.set('arc-party',null);
    Kit.toast(e&&e.code==='not_found'?'その部屋は見つかりませんでした。コードを確かめてください':'つながりませんでした。通信状況を確かめて、もう一度お試しください');render();return false}}
async function drop(){const r=R;if(cupOn){cupOn=false;ArcCup.hide()}R=null;G2=null;if(cdT){clearInterval(cdT);cdT=0}if(r)try{await r.leave()}catch(e){}mem=[];ph=lastPh=myPh=null;hostId=null;inGame=false;code=''}
async function leave(){joinTok++;busy='';ss.set('arc-party',null);const g=inGame;await drop();if(g)api.close();render()}
async function match(){for(let i=1;i<=OPEN_SLOTS;i++){if(!(await join('open-'+i,'open',true,true)))return;
    /* 先に入っていた人の情報が届くのを待ち、満員なら次の待合室へ */
    if(!R||R.isHub)return;const r=R;for(let k=0;k<30&&R===r&&!ph;k++)await new Promise(f=>setTimeout(f,100));if(R!==r)return;if(mem.length<=OPEN_MAX&&ph)return}
  await leave();Kit.toast('いまは満員です。少し待ってからお試しください')}
const url=()=>location.origin+location.pathname+'#join='+code.toUpperCase();
const norm=v=>{const m=String(v||'').match(/join=([a-z0-9]{4})/i);return(m?m[1]:String(v||'').replace(/[^a-z0-9]/gi,'')).toLowerCase()};
const needNick=()=>{if(nick)return false;const e=document.getElementById('ptNick');if(e){e.focus();e.classList.add('need')}Kit.toast('先に名前を入れてください');return true};
function invite(v){const c=norm(v);if(!/^[a-z0-9]{4}$/.test(c)){Kit.toast('コードは 4 文字です');return}codeIn=c;if(!nick){show();needNick();return}join('party-'+c,c,false,false)}

/* ---------- 画面 ---------- */
const CSS=`#party{z-index:60}#party .sheet{max-width:520px}
.pt-in{width:100%;height:50px;border:0;border-radius:14px;background:var(--card);color:var(--ink);font:600 17px var(--font);padding:0 16px;margin-bottom:14px;-webkit-user-select:text;user-select:text}.pt-in.need{outline:3px solid #ff3b5f}
.pt-cards{display:grid;gap:12px;margin-bottom:12px}.pt-card{display:flex;align-items:center;gap:14px;border:0;border-radius:20px;padding:16px;color:#fff;text-align:left;cursor:pointer;box-shadow:0 1.5px 0 rgba(255,255,255,.35) inset,0 14px 26px -14px rgba(0,0,0,.5);transition:transform .12s}.pt-card:active{transform:scale(.97)}
.pt-card b{display:block;font:800 18px/1.25 var(--display)}.pt-card small{display:block;font-size:13px;opacity:.92;line-height:1.4;margin-top:2px}.pt-card svg{width:40px;height:40px;flex:none}
.pt-join{display:grid;grid-template-columns:1fr auto;gap:10px}.pt-join input{letter-spacing:.3em;text-transform:uppercase;text-align:center;font-weight:800;font-size:21px}.pt-join input::placeholder{letter-spacing:.1em;font-size:15px;font-weight:600}.pt-join button{height:50px;border:0;border-radius:14px;background:var(--blue);color:#fff;font:700 17px var(--font);padding:0 22px;cursor:pointer}
.pt-inv{display:grid;grid-template-columns:132px 1fr;gap:16px;align-items:center;background:var(--card);border-radius:20px;padding:14px;margin-bottom:14px}.pt-qr{background:#fff;border-radius:12px;padding:8px}.pt-qr svg{display:block;width:100%;height:auto}
.pt-code{font:800 34px/1 var(--display);letter-spacing:.14em}.pt-inv p{margin:6px 0 10px;font-size:13px;line-height:1.45;color:var(--ink2)}.pt-inv button{height:38px;border:0;border-radius:19px;background:var(--blue);color:#fff;font:700 14px var(--font);padding:0 16px;cursor:pointer}
.pt-mem{display:flex;gap:14px;overflow-x:auto;padding:4px 2px 12px;scrollbar-width:none}.pt-mem div{flex:none;width:64px;text-align:center;font-size:12px;font-weight:600}.pt-mem span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pt-mem i{position:relative;display:grid;place-items:center;width:52px;height:52px;border-radius:50%;margin:0 auto 5px;color:#fff;font:800 21px var(--display);font-style:normal;box-shadow:0 2px 0 rgba(255,255,255,.35) inset,0 8px 14px -6px rgba(0,0,0,.45);animation:ptpop .4s cubic-bezier(.3,1.6,.5,1)}.pt-mem em{position:absolute;right:-5px;top:-5px;min-width:20px;height:20px;border-radius:10px;background:#ffb300;color:#3a2500;font:800 12px/20px var(--font);padding:0 5px}
@keyframes ptpop{from{transform:scale(0)}}.pt-wait i{background:var(--fill)!important;color:var(--ink2);box-shadow:none}
.pt-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px 8px;margin-bottom:18px}.pt-g button{border:0;background:none;padding:0;color:inherit;cursor:pointer;min-width:0}.pt-g .ico{display:block;width:100%;max-width:66px;height:auto;aspect-ratio:1;margin:0 auto 5px}.pt-g b{display:block;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pt-g small{font-size:11px;color:var(--ink2)}.pt-g button:active .ico{transform:scale(.92)}.pt-g .off{opacity:.38}.pt-g .sel .ico{outline:3px solid var(--blue);outline-offset:2px}
.pt-h{font:800 17px var(--display);margin:4px 2px 10px}.pt-note{font-size:12.5px;line-height:1.5;color:var(--ink2);margin:0 2px 14px}
.pt-find{display:grid;place-items:center;padding:18px 0 22px}.pt-find .rad{position:relative;width:120px;height:120px;border-radius:50%;background:radial-gradient(circle,#7b5cff,#4a2bd6);display:grid;place-items:center;color:#fff;font:800 40px var(--display)}.pt-find .rad::before,.pt-find .rad::after{content:"";position:absolute;inset:0;border-radius:50%;border:2px solid #7b5cff;animation:ptrad 2s linear infinite}.pt-find .rad::after{animation-delay:1s}@keyframes ptrad{to{transform:scale(1.9);opacity:0}}
.pt-pill{position:fixed;left:50%;bottom:calc(74px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:31;display:flex;align-items:center;gap:10px;height:46px;padding:0 18px 0 12px;border:0;border-radius:23px;color:#fff;font:700 15px var(--font);background:linear-gradient(135deg,#7b5cff,#ff4f8b);box-shadow:0 1.5px 0 rgba(255,255,255,.4) inset,0 14px 30px -10px rgba(123,92,255,.8);cursor:pointer;white-space:nowrap}.pt-pill[hidden]{display:none}.pt-pill span{display:flex}.pt-pill i{width:26px;height:26px;border-radius:50%;border:2px solid #fff;margin-left:-8px;display:grid;place-items:center;font:800 12px var(--font);font-style:normal}.pt-pill i:first-child{margin-left:0}
.pt-mem i .avi{border-radius:50%;transform:scale(1.12) translateY(3px)}.pt-pill i .avi{border-radius:50%}
.pt-cup{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:18px}.pt-cup button{border:0;border-radius:18px;padding:14px;text-align:left;color:#fff;cursor:pointer;background:linear-gradient(135deg,#ff9f3a,#ff4f6d);box-shadow:0 1.5px 0 rgba(255,255,255,.4) inset,0 12px 22px -14px rgba(200,40,60,.9)}.pt-cup b{display:block;font:800 16px var(--display)}.pt-cup small{display:block;font-size:12px;line-height:1.4;margin-top:3px;opacity:.95}
@media(prefers-reduced-motion:reduce){.pt-find .rad::before,.pt-find .rad::after,.pt-mem i{animation:none}}`;
const I={near:'<svg viewBox="0 0 40 40" fill="none" stroke="#fff" stroke-width="3"><rect x="5" y="5" width="11" height="11" rx="2.5"/><rect x="24" y="5" width="11" height="11" rx="2.5"/><rect x="5" y="24" width="11" height="11" rx="2.5"/><path d="M24 25h4v4M34 24v5M25 34h4M34 33v2" stroke-linecap="round"/></svg>',net:'<svg viewBox="0 0 40 40" fill="none" stroke="#fff" stroke-width="2.8"><circle cx="20" cy="20" r="15"/><path d="M5 20h30M20 5c-10 9-10 21 0 30M20 5c10 9 10 21 0 30"/></svg>',one:'<svg viewBox="0 0 40 40" fill="none" stroke="#fff" stroke-width="3"><rect x="11" y="4" width="18" height="32" rx="4"/><path d="M11 20h18"/><circle cx="20" cy="12" r="2.4" fill="#fff"/><circle cx="20" cy="28" r="2.4" fill="#fff"/></svg>'};
let root=null,html='';
function mount(){if(root)return;const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  root=document.createElement('div');root.className='sheet-wrap';root.id='party';root.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="みんなで遊ぶ"><div class="grab"></div><div id="ptB"></div></div>';document.body.appendChild(root);
  const pill=document.createElement('button');pill.className='pt-pill';pill.id='ptPill';pill.hidden=true;pill.addEventListener('click',show);document.body.appendChild(pill);
  root.addEventListener('click',e=>{if(e.target===root){hide();return}const b=e.target.closest('[data-p]');if(b)act(b.dataset.p,b.dataset.v)});
  root.addEventListener('input',e=>{if(e.target.id==='ptNick'){nick=clean(e.target.value);Kit.store.set('arcnet-nick',nick);e.target.classList.remove('need');if(R)pubU()}if(e.target.id==='ptCode'){codeIn=norm(e.target.value)}});
  root.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='ptCode')act('join');if(e.key==='Escape')hide()})}
function show(){mount();shown=true;html='';render();root.classList.add('on')}
function hide(){shown=false;if(root)root.classList.remove('on')}
const gbtn=(g,n)=>{const over=n>(g.max||2)&&g.mp!==3;return `<button data-p="game" data-v="${g.id}" class="${n<(g.min||2)&&n>1?'off':''}"><span class="ico">${api.ico(g,'pt'+g.id)}</span><b>${g.name}</b><small>${over?'交代で':g.mp===3?'スコア':(g.max||2)>2?'2〜'+g.max+' 人':'1 対 1'}</small></button>`};
function render(){mount();const pill=document.getElementById('ptPill');pill.hidden=!R;
  if(R)pill.innerHTML='<span>'+mem.slice(0,4).map((m,i)=>`<i style="background:${COL[i%8]}">${face(m,i)}</i>`).join('')+'</span>'+(open?'相手さがし中':'部屋 '+esc(code.toUpperCase()))+'・'+mem.length+' 人';
  if(!shown)return;const a=document.activeElement;if(a&&root.contains(a)&&a.tagName==='INPUT'&&!busy&&!R&&html)return;
  let h='';
  if(busy){h=`<h2>${busy}</h2><div class="pt-find"><div class="rad"></div></div><div class="sheet-acts"><button class="pill sub" data-p="leave">やめる</button></div>`}
  else if(!R){h=`<h2>みんなで遊ぶ</h2><p>アカウントは要りません。名前を入れて、遊び方を選んでください。</p><input class="pt-in" id="ptNick" maxlength="12" autocomplete="nickname" placeholder="あなたの名前" aria-label="あなたの名前" value="${esc(nick)}">
      <div class="pt-cards"><button class="pt-card" data-p="create" style="background:linear-gradient(135deg,#ff7a3d,#ff3f7f)">${I.near}<span><b>部屋を作る</b><small>そばにいる人は QR コード、離れた人はリンクで招待</small></span></button>
      <button class="pt-card" data-p="match" style="background:linear-gradient(135deg,#5b6bff,#a94bff)">${I.net}<span><b>オンラインで相手を探す</b><small>いま待っている人とすぐに対戦</small></span></button>
      <button class="pt-card" data-p="local" style="background:linear-gradient(135deg,#12a87b,#2f8bff)">${I.one}<span><b>この 1 台で 2 人対戦</b><small>向かい合って、同じ画面で同時に操作</small></span></button></div>
      <div class="pt-h">コードで入る</div><div class="pt-join"><input class="pt-in" id="ptCode" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="4 文字のコード" aria-label="部屋のコード" value="${esc(codeIn.toUpperCase())}"><button data-p="join">入る</button></div>
      <p class="pt-note">相手を探すと、知らない人と端末どうしが直接つながります。名前には本名を使わないでください（通信の性質上、相手の端末からはあなたの IP アドレスが分かります）。</p><div class="sheet-acts"><button class="pill sub" data-p="close">閉じる</button></div>`}
  else{const n=mem.length,w=(ph&&ph.w)||{};
    const M='<div class="pt-mem">'+mem.map((m,i)=>`<div><i style="background:linear-gradient(160deg,color-mix(in oklab,${COL[i%8]} 78%,#fff),${COL[i%8]})">${face(m,i)}${w[m.id]?`<em aria-label="${+w[m.id]} 勝">${+w[m.id]}</em>`:''}</i><span>${esc(m.n)}${m.me?'（自分）':''}</span></div>`).join('')+(n<2?'<div class="pt-wait"><i>…</i><span>待っています</span></div>':'')+'</div>';
    if(open&&n<2)h=`<h2>相手をさがしています</h2><div class="pt-find"><div class="rad"></div></div><p>ほかの人が来ると自動で始まります。待っているあいだ、コンピューターと練習できます。</p><div class="pt-h">練習しながら待つ</div><div class="pt-g">${api.games.filter(g=>g.mp===2).slice(0,8).map(g=>`<button data-p="solo" data-v="${g.id}"><span class="ico">${api.ico(g,'ps'+g.id)}</span><b>${g.name}</b></button>`).join('')}</div>`;
    else if(open&&cd>0)h=`<h2>相手が見つかりました</h2>${M}<div class="pt-find"><div class="rad">${cd}</div></div>`;
    else{const rt=api.games.filter(g=>g.mp===2).sort((a,b)=>((b.max||2)>=n)-((a.max||2)>=n)||(b.max||2)-(a.max||2)),tu=api.games.filter(g=>g.mp===1),sc=api.games.filter(g=>g.mp===3);let q='';
      if(!open){try{const c=qrcode(0,'M');c.addData(url());c.make();q=c.createSvgTag({cellSize:4,margin:0,scalable:true})}catch(e){}}
      h=(open?`<h2>対戦相手がいます</h2>`:`<h2>${n<2?'友だちを招待':'みんなの部屋'}</h2><div class="pt-inv"><div class="pt-qr" role="img" aria-label="招待の QR コード">${q}</div><div><div class="pt-code">${esc(code.toUpperCase())}</div><p>カメラで QR コードを読むと、すぐに入れます。</p><button data-p="share">リンクを送る</button></div></div>`)+M+
        (ph&&ph.st==='game'?`<div class="sheet-acts" style="margin-bottom:14px"><button class="pill" data-p="back">${esc((api.games.find(g=>g.id===ph.game)||{}).name||'')} に${inGame?'戻る':'加わる'}</button></div>`:
        (n<2?'<p class="pt-note">2 人以上そろうと、下のゲームを始められます。</p>':`<p class="pt-note">だれが選んでも、全員の画面で同時に始まります。</p>`)+
        `<button class="pt-card" data-p="random" style="width:100%;margin-bottom:16px;background:linear-gradient(135deg,#7b5cff,#ff4f8b)"><span><b>おまかせで始める</b><small>${n} 人で遊べる同時対戦から選びます</small></span></button>`+
        `<div class="pt-cup"><button data-p="cup" data-v="3"><b>大会　3 種目</b><small>つづけて遊び、合計点で優勝</small></button><button data-p="cup" data-v="5"><b>大会　5 種目</b><small>最後の種目は点が 2 倍</small></button></div>`+
        `<div class="pt-h">同時に対戦</div><div class="pt-g">${rt.map(g=>gbtn(g,n)).join('')}</div><div class="pt-h">スコアで競争</div><div class="pt-g">${sc.map(g=>gbtn(g,n)).join('')}</div><div class="pt-h">交互に対局</div><div class="pt-g">${tu.map(g=>gbtn(g,n)).join('')}</div>`)}
    h+=`<div class="sheet-acts"><button class="pill sub" data-p="close">${inGame?'ゲームに戻る':'閉じる（部屋はそのまま）'}</button><button class="pill sub" data-p="leave">${open?'さがすのをやめる':'部屋を出る'}</button></div>`}
  if(h!==html){html=h;const sh=root.querySelector('.sheet'),y=sh.scrollTop;document.getElementById('ptB').innerHTML=h;sh.scrollTop=y}}
function act(a,v){Kit.tone(560,.04,'triangle',.05);
  if(a==='close'){hide();return}
  if(a==='create'){if(!needNick()){const c=rid(4);join('party-'+c,c,true,false)}return}
  if(a==='match'){if(!needNick())match();return}
  if(a==='local'){hide();api.local(pref);return}
  if(a==='join'){invite(codeIn);return}
  if(a==='leave'){leave();return}
  if(a==='solo'){hide();api.launch(v);return}
  if(a==='share'){const d={title:'Arcade',text:'Arcade で一緒に遊ぼう（コード '+code.toUpperCase()+'）',url:url()};if(navigator.share)navigator.share(d).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(d.url).then(()=>Kit.toast('招待リンクをコピーしました'),()=>Kit.toast(d.url));return}
  if(a==='back'){hide();if(!inGame){inGame=true;api.launch(ph.game)}return}
  if(a==='cup'){if(mem.length<2){Kit.toast('2 人以上そろうと始められます');return}hide();if(isHost())startCup(+v);else pub({want:{cup:+v,n:++wantN}});return}
  if(a==='random')v=pick();
  if(a==='random'||a==='game'){if(mem.length<2){Kit.toast('2 人以上そろうと始められます');return}
    if(isHost())start(v);else{pub({want:{game:v,n:++wantN}});Kit.toast('ホストの端末で始めています…')}}}

/* ---------- ゲームとのつなぎ ---------- */
window.ArcParty={
  init(o){api=o;mount();const m=location.hash.match(/^#join=([a-z0-9]{4})$/i);const back=ss.get('arc-party');
    if(m){history.replaceState(null,'',location.pathname+location.search);invite(m[1])}else if(back&&/^[a-z0-9]{4}$/.test(back)&&nick)join('party-'+back,back,false,false).then(ok=>{if(ok)hide()})
    addEventListener('hashchange',()=>{const m=location.hash.match(/^#join=([a-z0-9]{4})$/i);if(m){history.replaceState(null,'',location.pathname+location.search);invite(m[1])}});
    addEventListener('pagehide',()=>{if(R)R.leave()})},
  open(game){pref=game||null;show()},
  look(){if(R)pubU()},
  get active(){return !!R},get code(){return open?'オンライン':code},get me(){return ME},get j(){return j},get nick(){return nick},get count(){return mem.length},get isHost(){return isHost()},
  /* このゲームを、いまパーティーで遊んでいるか */
  live(game){return !!(R&&inGame&&ph&&ph.st==='game'&&ph.game===game)},
  room(){const q=ph.q;let d={};const r={cb:[]};G2=r;const send=()=>{if(G2===r)pub({g:{q,d}})};
    return{presence(p){p=copy(p);for(const k in p){if(p[k]===null)delete d[k];else d[k]=p[k]}send();return Promise.resolve()},
      peers(){if(!R||G2!==r)return[];const out=[];for(const p of R.peers()){const g=p.presence&&p.presence.g;if(p.sameTab)out.push({peer:p.peer,presence:d,sameTab:true});else if(g&&g.q===q&&g.d)out.push({peer:p.peer,presence:g.d,sameTab:false})}return out},
      onPeers(f){r.cb.push(f)},onConnection(){},connected(){return !!R&&R.connected()},leave(){if(G2===r){G2=null;pub({g:null})}}}},
  get cup(){return !!(ph&&ph.cup&&ph.st==='game')},
  rank(ids){const c=ph&&ph.cup;if(!isHost()||!c||c.i>=c.L.length||c.q===ph.q)return;const g={};ArcCup.points(g,ids,ids,c.i===c.L.length-1);const p=Object.assign({},c.p);for(const k in g)p[k]=(p[k]||0)+g[k];const n=Object.assign({},ph,{cup:{L:c.L,i:c.i+1,p,c:g,q:ph.q}});ph=n;setPh(n)},
  win(id){if(isHost()&&ph&&typeof id==='string'){const w=Object.assign({},ph.w);w[id]=(w[id]||0)+1;myPh=Object.assign({},ph,{w});pub({ph:myPh});ph=myPh}},
  /* ホスト：全員をゲーム選びに戻す */
  toLobby(){if(isHost())setPh(Object.assign({},ph,{st:'lobby',held:1},ph.cup?{cup:Object.assign({},ph.cup,{stop:ph.cup.q!==ph.q&&ph.cup.i<ph.cup.L.length?1:0})}:{}));else api.close()},
  /* ホームに戻った：ホストなら全員で戻る */
  closed(){if(!R||!inGame)return;inGame=false;G2=null;pub({g:null});if(isHost())window.ArcParty.toLobby();if(!(ph&&ph.cup))show()}
};
})();
