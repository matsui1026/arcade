/* Arcade の大会：ゲームを続けて遊び、順位ごとの点を合計して優勝を決める。index.html が読み込む。
   ひとり（コンピューター 3 人と）／1 台で 2 人は、ここが進行を持つ。みんなでの大会は party.js が進め、表の絵だけここを使う。
   ゲーム（versus.js）は parent.ArcCup の live(id) / names() / avs() / result(順位) / quit() を使う。 */
(function(){
'use strict';
const PT={2:[3,1],3:[4,2,1],4:[5,3,2,1]},COL=['#1f8bff','#ff3b5f','#2fcf5b','#ffa51f'];
const NAMES=['ソラ','ミナ','レン','ユズ','カイ','ノア','ハル','リコ','トワ','ナギ'];
let api=null,C=null,root=null,opt={n:'3',way:'cpu',lv:'1'},animT=0;
const save=()=>{try{C?localStorage.setItem('cup-now',JSON.stringify(C)):localStorage.removeItem('cup-now')}catch(e){}};
const game=id=>api.games.find(g=>g.id===id);
const pool=n=>api.games.filter(g=>g.d3&&!g.co&&!g.ln/* 長い勝負は大会に入れない */&&(g.max||2)>=n);
/* 種類が続かないように選ぶ */
function draw(n,ppl,rnd=Math.random){const L=pool(ppl).slice(),o=[];while(o.length<n&&L.length){const last=o.length&&game(o[o.length-1]).cat,F=L.filter(g=>g.cat!==last),S=F.length?F:L,g=S[Math.floor(rnd()*S.length)];o.push(g.id);L.splice(L.indexOf(g),1)}return o}
const points=(L,rank,ids,last)=>{const T=PT[Math.max(2,Math.min(4,rank.length))];rank.forEach((s,i)=>{const id=ids?ids[i]:s;L[id]=(L[id]||0)+(T[i]||0)*(last?2:1)})};

const CSS=`#cup{position:fixed;inset:0;z-index:48;color:#fff;background:radial-gradient(90% 50% at 50% 0,#ff9f5a 0,transparent 70%),linear-gradient(180deg,#ff5f6d,#a13bd0 52%,#2a1a78);display:flex;flex-direction:column;align-items:center;padding:max(22px,env(safe-area-inset-top)) 20px max(22px,env(safe-area-inset-bottom));opacity:0;pointer-events:none;transition:opacity .3s;overflow-y:auto}#cup.on{opacity:1;pointer-events:auto}
#cup .in{width:100%;max-width:460px;display:flex;flex-direction:column;flex:1;min-height:560px}#cup small{font-size:14px;font-weight:700;opacity:.9}#cup h2{font:800 34px/1.15 var(--display);margin:2px 0 14px;letter-spacing:-.01em}
.cp-dots{display:flex;gap:8px;margin-bottom:10px}.cp-dots .ico{width:44px;height:44px;border-radius:12px;opacity:.45;position:relative;flex:none}.cp-dots .ico svg{border-radius:12px}.cp-dots .ico.now{opacity:1;box-shadow:0 0 0 3px #fff}.cp-dots .ico.ok{opacity:1}.cp-dots .ico.ok::after{content:"";position:absolute;right:-4px;bottom:-4px;width:18px;height:18px;border-radius:50%;background:#34c759 url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none" stroke="white" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5.5 10.5 3 3L14.5 7"/></svg>') center/cover;box-shadow:0 0 0 2px #fff}
.cp-pod{flex:1;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:10px;align-items:end;min-height:300px;max-height:520px;margin-bottom:18px}
.cp-pod>div{display:flex;flex-direction:column;align-items:center;height:100%;justify-content:flex-end;min-width:0}.cp-pod .fig{width:min(142%,150px);aspect-ratio:1;margin:0 -30px -9px;filter:drop-shadow(0 8px 10px rgba(30,0,70,.4))}.cp-pod .win .fig{animation:cpj .7s cubic-bezier(.3,.7,.4,1) infinite alternate}@keyframes cpj{to{transform:translateY(-14px)}}
.cp-pod .bar{width:100%;border-radius:18px 18px 10px 10px;background:linear-gradient(180deg,color-mix(in oklab,var(--c) 70%,#fff),var(--c));box-shadow:0 2px 0 rgba(255,255,255,.55) inset,0 -10px 24px rgba(0,0,0,.18) inset,0 18px 30px -16px rgba(20,0,60,.8);display:flex;flex-direction:column;align-items:center;padding-top:10px;transition:height 1s cubic-bezier(.2,.8,.2,1);min-height:62px;overflow:hidden}
.cp-pod .bar b{font:800 30px/1 var(--display);text-shadow:0 2px 4px rgba(0,0,0,.25)}.cp-pod .bar em{font-style:normal;font-weight:800;font-size:14px;margin-top:4px}.cp-pod .nm{font-weight:700;font-size:13.5px;margin-top:8px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cp-next{display:flex;align-items:center;gap:14px;padding:14px;border-radius:24px;background:rgba(255,255,255,.17);box-shadow:0 1px 0 rgba(255,255,255,.35) inset;margin-bottom:14px}.cp-next .ico{width:58px;height:58px;flex:none}.cp-next b{display:block;font:800 20px var(--display)}.cp-next span span{font-size:14px;opacity:.92}
#cup .go{height:56px;border:0;border-radius:28px;background:#fff;color:#7a2ac0;font:800 18px var(--font);cursor:pointer;flex:none}#cup .go:active{transform:scale(.98)}#cup .qt{height:48px;border:0;background:none;color:#fff;font:700 15px var(--font);cursor:pointer;opacity:.9;flex:none}
@media(prefers-reduced-motion:reduce){.cp-pod .fig{animation:none!important}.cp-pod .bar{transition:none}}`;
/* 表の中身。e:[{n,av,col,p,c}]（c は今回の点）、L ゲームの並び、i 終わった数 */
function board({e,L,i,go,sub,wait}){const end=i>=L.length,mx=Math.max(1,...e.map(x=>x.p)),top=e.slice().sort((a,b)=>b.p-a.p),lead=top[0],nx=!end&&game(L[i]);
  const T=end?lead.n+' の優勝！':i?'いまの順位':'大会、はじまる。';
  return `<div class="in"><small>${end?'大会の結果':i?i+' / '+L.length+' 終了':'全 '+L.length+' 種目'}</small><h2>${Kit.esc(T)}</h2><div class="cp-dots">${L.map((id,k)=>`<span class="ico ${k<i?'ok':k===i?'now':''}">${api.ico(game(id),'cp'+k+id)}</span>`).join('')}</div>
   <div class="cp-pod">${e.map(x=>{const r=top.findIndex(y=>y.p===x.p)+1;return `<div class="${end&&x===lead||i&&!end&&r===1?'win':''}"><span class="fig">${Avatar.img(x.av,x.col,repaint)}</span><div class="bar" data-h="${16+46*x.p/mx}" style="--c:${x.col};height:${16+46*Math.max(0,x.p-(x.c||0))/mx}%"><b>${x.p}</b><em>${i?r+' 位':''}${x.c?'　+'+x.c:''}</em></div><span class="nm">${Kit.esc(x.n)}</span></div>`}).join('')}</div>
   ${nx?`<div class="cp-next"><span class="ico">${api.ico(nx,'cpn'+nx.id)}</span><span><small>${i===L.length-1&&L.length>1?'最終種目・点が 2 倍':'つぎの種目'}</small><b>${nx.name}</b><span>${nx.genre}</span></span></div>`:''}
   ${go?`<button class="go" data-k="go">${go}</button>`:''}${wait?`<p style="text-align:center;font-weight:700;margin:14px 0">${wait}</p>`:''}${sub?`<button class="qt" data-k="sub">${sub}</button>`:''}</div>`}
let cur=null,lastHTML='';
function repaint(){if(cur&&root&&root.classList.contains('on'))paint(cur,true)}
function paint(o,still){cur=o;mount();const h=board(o);if(h===lastHTML)return;const first=!still&&(!root.classList.contains('on')||o.key!==paint.k);paint.k=o.key;lastHTML=h;root.innerHTML=h;root.classList.add('on');clearTimeout(animT);
  const grow=()=>root.querySelectorAll('.bar').forEach(b=>b.style.height=b.dataset.h+'%');if(first){animT=setTimeout(()=>{grow();Kit.chord([392,523,659],.12,'triangle',.05,.1)},420);if(o.i>=o.L.length){Kit.chord([523,659,784,1047,1319],.2,'triangle',.07,.12);Kit.fx.confetti();setTimeout(()=>Kit.fx.confetti(),900)}}else grow()}
function mount(){if(root)return;const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);root=document.createElement('div');root.id='cup';root.setAttribute('role','dialog');root.setAttribute('aria-label','大会');document.body.appendChild(root);
  root.addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b&&cur&&cur.on)cur.on(b.dataset.k)})}
function hide(){cur=null;lastHTML='';paint.k=null;if(root)root.classList.remove('on')}

/* ---------- ひとり・1 台で 2 人の進行 ---------- */
function start(o){const loc=o.way==='local',n=loc?2:4,rnd=o.day?Kit.rng('cup'+Kit.today()):Math.random;const nm=NAMES.slice().sort(()=>Math.random()-.5);
  C={L:draw(+o.n||3,n,rnd),i:0,way:o.way,lv:+o.lv,day:o.day?Kit.today():'',e:Array.from({length:n},(_,i)=>({n:loc?'プレイヤー '+(i+1):i?nm[i]:'あなた',av:i?Kit.AV.rand():Kit.AV.mine(),col:COL[i],p:0,c:0}))};save();table()}
function table(){const end=C.i>=C.L.length;paint({e:C.e,L:C.L,i:C.i,key:'s'+C.i,go:end?'とじる':C.i?'次の種目へ':'はじめる',sub:end?'':'あとで続ける',on(k){if(end){C=null;save();hide();api.refresh();return}hide();if(k==='go')play();else api.refresh()}})}
function play(){api.launch(C.L[C.i])}
function result(rank){const last=C.i===C.L.length-1&&C.L.length>1,P={};points(P,rank,null,last);C.e.forEach((x,i)=>{x.c=P[i]||0;x.p+=x.c});C.i++;
  if(C.i>=C.L.length){const t=C.e.map((x,i)=>[x.p+(x.c/100),i]).sort((a,b)=>b[0]-a[0]),win=t[0][1]===0;C.e[t[0][1]].p+=t.length>1&&Math.floor(t[0][0])===Math.floor(t[1][0])?1:0;done(C.way==='local'||win,C.way!=='local'&&win,C.day)}
  save();api.close();setTimeout(table,260)}
function done(fin,win,day){const s=stat();s.n++;if(win)s.w++;if(day&&s.day!==day){s.day=day;Kit.day(null,40);s.d++}Kit.day(null,win?60:30);Kit.store.set('arcade-cups',JSON.stringify(s))}
function stat(){let s;try{s=JSON.parse(Kit.store.get('arcade-cups','null'))}catch(e){}return Object.assign({n:0,w:0,d:0,day:''},s&&typeof s==='object'?s:{})}
function setup(){const f=()=>`<p style="margin:0 0 14px">種目ごとの順位が点になり、合計で優勝を決めます。最後の種目は点が 2 倍です。</p><div class="cap">種目の数</div>${Kit.seg('cpN',[['3','3 種目'],['5','5 種目'],['7','7 種目']],opt.n,v=>opt.n=v)}<div class="cap">だれと</div>${Kit.seg('cpW',[['cpu','コンピューター 3 人'],['local','1 台で 2 人']],opt.way,v=>opt.way=v)}<div class="cap">コンピューターの強さ</div>${Kit.seg('cpL',[['0','やさしい'],['1','ふつう'],['2','つよい']],opt.lv,v=>opt.lv=v)}`;
  Kit.sheet({title:'大会をひらく',body:f()+'<button class="pill sub" id="cpP" style="width:100%;margin-bottom:12px">別々の端末で、みんなの大会</button>',primary:{label:'種目を決める',on:()=>start(opt)},secondary:{label:'やめる',on:()=>{}}});document.getElementById('cpP').onclick=()=>{Kit.hideSheet();ArcParty.open()}}
window.ArcCup={
  init(o){api=o;try{const s=JSON.parse(localStorage.getItem('cup-now')||'null');if(s&&Array.isArray(s.L)&&s.L.every(game)&&Array.isArray(s.e)&&s.i<s.L.length)C=s}catch(e){}},
  setup,table,hide,paint,draw,points,stat,start,get now(){return C},
  drop(){C=null;save()},
  live(id){return C&&!(window.ArcParty&&ArcParty.active)&&C.i<C.L.length&&C.L[C.i]===id&&api.openId()===id?window.ArcCup:null},
  get way(){return C.way},get lv(){return C.lv},get first(){return true},names(){return C.e.map(x=>x.n)},avs(){return C.e.map(x=>x.av)},result,quit(){api.close();setTimeout(table,260)}};
})();
