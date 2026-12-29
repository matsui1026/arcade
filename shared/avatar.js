/* Arcade のアバター（入口のページ用）。人形の絵を 3D で 1 枚だけ描いて使い回す。着せかえの画面も持つ。
   Avatar.img(番号, 色, できたら呼ぶ) → <img> の文字列か空文字 / Avatar.edit(閉じたら呼ぶ) */
(function(){
'use strict';
const COL=['#1f8bff','#ff3b5f','#2fcf5b','#ffa51f','#af52de','#ff2d8a','#30b0c7','#5856d6'];
const mem={},wait={},KEY='avimg3';
try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&typeof s.c==='string'&&/^data:image\//.test(s.u))mem[s.c]=s.u}catch(e){}
let libP=null;const load=u=>new Promise((ok,no)=>{const e=document.createElement('script');e.src=u;e.onload=ok;e.onerror=no;document.head.appendChild(e)});
const lib=()=>libP||(libP=load('shared/vendor/three.min.js').then(()=>load('shared/stage3d.js')).then(()=>load('shared/human.js')).catch(e=>{libP=null;throw e}));
const OPT={aw:1,ah:1,free:true,alpha:true,toon:1,fov:26,shadow:4,noFloor:1};
let St=null,q=[],busy=false,off=0;
function stage(){if(St)return St;const h=document.createElement('div');h.style.cssText='position:fixed;left:-400px;top:0;width:180px;height:180px;pointer-events:none';document.body.appendChild(h);const K=Stage3D.make(h,OPT);K.setCam(0,3.35,7.5,0,3.12,0);K.sunAt(0,1,0);return St={h,K,p:{}}}
function drop(){if(!St)return;try{St.K.renderer.dispose();St.K.renderer.forceContextLoss()}catch(e){}St.h.remove();St=null}
async function run(){if(busy)return;busy=true;try{await lib();if(!Stage3D.supported()){q.length=0;/* 3D が使えない端末では絵を出さない。残したままだと下の finally で呼び直し続けて画面が固まる */return}const s=stage();clearTimeout(off);await new Promise(r=>setTimeout(r,60));
    while(q.length){const [k,code,color]=q.shift();const w=s.p[color]||(s.p[color]=s.K.pawn(color,1,{yaw:-.32,lod:0}));for(const c in s.p)s.p[c].g.visible=s.p[c]===w;s.K.dress(w,code);for(let i=0;i<20;i++)w.pose(.03,0,null,{});s.K.render(.016);mem[k]=s.K.cv.toDataURL('image/png');
      if(k===mine()){try{localStorage.setItem(KEY,JSON.stringify({c:k,u:mem[k]}))}catch(e){}}const L=wait[k]||[];delete wait[k];for(const f of new Set(L))try{f()}catch(e){console.error(e)}}
    off=setTimeout(drop,1500)}catch(e){q.length=0;console.warn(e)}finally{busy=false;if(q.length)run()}}
const key=(c,col)=>c+col,mine=()=>key(Kit.AV.mine(),COL[0]);
function img(code,color,cb){code=Kit.AV.ok(code);const k=key(code,color||COL[0]);if(mem[k])return '<img class="avi" alt="" src="'+mem[k]+'">';if(!wait[k]){wait[k]=[];q.push([k,code,color||COL[0]]);setTimeout(run,0)}if(cb)wait[k].push(cb);return''}

/* ---------- 着せかえ ---------- */
const CSS=`.avi{display:block;width:100%;height:100%;object-fit:contain}
#avEd{z-index:62}#avEd .sheet{max-width:520px}#avEd h2{margin-bottom:12px}.ave-v{position:relative;height:230px;border-radius:26px;overflow:hidden;background:radial-gradient(120% 90% at 50% 12%,#a7d8ff,#6f7bff 62%,#5a3fd0);margin-bottom:14px;touch-action:none}
.ave-v .fl{position:absolute;left:50%;bottom:16px;width:170px;height:34px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(closest-side,rgba(20,10,70,.5),transparent)}.ave-v .gl{z-index:1}
.ave-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0 16px;height:248px;overflow-y:auto;align-content:start}
.ave-g button{height:54px;border:0;border-radius:16px;background:var(--card);color:var(--ink);font:700 12.5px/1.25 var(--font);cursor:pointer;padding:4px;box-shadow:0 1px 0 light-dark(#fff,rgba(255,255,255,.12)) inset,0 6px 14px -10px rgba(0,0,0,.4)}.ave-g button[aria-pressed=true]{background:var(--blue);color:#fff}.ave-g button:disabled{opacity:.5;cursor:default}.ave-g .sw2{display:block;width:22px;height:22px;border-radius:50%;margin:0 auto 3px;border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,.2)}#aveT button{padding-left:2px;padding-right:2px;font-size:13px;white-space:nowrap}.ave-g small{display:block;font-weight:600;font-size:11px;opacity:.8}`;
const PART=[['hat','ぼうし'],['face','かお'],['back','せなか'],['style','髪型'],['tone','髪の色'],['skin','肌']],FULL=()=>{const c=Kit.AV.mine().split('.');while(c.length<6)c.push([0,0,0,0,1,0][c.length]);return c};let root=null,ed=null,tab=0,done=null;
async function edit(cb){done=cb;if(!root){const st=document.createElement('style');st.textContent=CSS.slice(CSS.indexOf('#avEd'));document.head.appendChild(st);root=document.createElement('div');root.className='sheet-wrap';root.id='avEd';root.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-label="アバターを着せかえる"><div class="grab"></div><h2>あなたのアバター</h2><div class="ave-v" id="aveV"><i class="fl"></i></div><div class="seg" id="aveT">'+PART.map((p,i)=>'<button data-t="'+i+'">'+p[1]+'</button>').join('')+'</div><div class="ave-g" id="aveG"></div><div class="sheet-acts"><button class="pill" id="aveOk">できあがり</button></div></div>';document.body.appendChild(root);
    root.addEventListener('click',e=>{if(e.target===root||e.target.id==='aveOk'){shut();return}const t=e.target.closest('[data-t]');if(t){tab=+t.dataset.t;Kit.tone(560,.04,'triangle',.05);draw();return}const b=e.target.closest('[data-i]');if(!b||b.disabled)return;const c=FULL();c[tab]=b.dataset.i;Kit.AV.set(c.join('.'));Kit.tone(760,.06,'triangle',.06);Kit.buzz(8);draw();if(ed){ed.K.dress(ed.w,Kit.AV.mine());ed.w.jump();ed.w.h.face(2,1.3)}})}
  tab=0;draw();await new Promise(r=>requestAnimationFrame(r));root.classList.add('on');
  try{await lib()}catch(e){Kit.toast('読み込めませんでした。通信状況を確かめてください');return}if(!root.classList.contains('on')||ed||!Stage3D.supported())return;
  const v=document.getElementById('aveV'),K=Stage3D.make(v,OPT);K.setCam(0,2.9,11,0,2.3,0);const w=K.pawn(COL[0],1,{faceHi:1,lod:0});K.dress(w,Kit.AV.mine());ed={K,w,yaw:-.3,on:true};let last=performance.now(),x0=null;
  v.onpointerdown=e=>{x0=e.clientX;v.setPointerCapture(e.pointerId)};v.onpointermove=e=>{if(x0!=null){ed.yaw+=(e.clientX-x0)*.014;x0=e.clientX}};v.onpointerup=v.onpointercancel=()=>{x0=null};
  const f=n=>{if(!ed||!ed.on)return;const dt=Math.min(.05,(n-last)/1000);last=n;if(x0==null)ed.yaw+=dt*.55;ed.w.pose(dt,0,ed.yaw,{});ed.K.render(dt);requestAnimationFrame(f)};requestAnimationFrame(f)}
function draw(){const c=FULL().map(Number),lv=Kit.level().n;for(const b of document.getElementById('aveT').children)b.setAttribute('aria-pressed',+b.dataset.t===tab);
  document.getElementById('aveG').innerHTML=Kit.AV[PART[tab][0]].map(([n,l,col],i)=>'<button data-i="'+i+'" aria-pressed="'+(c[tab]===i)+'"'+(l>lv&&c[tab]!==i?' disabled':'')+'>'+(col?'<i class="sw2" style="background:'+col+'"></i>':'')+(tab===5?'':n)+(l>lv?'<small>レベル '+l+'</small>':'')+'</button>').join('')}
function shut(){root.classList.remove('on');if(ed){ed.on=false;const K=ed.K;ed=null;setTimeout(()=>{try{K.renderer.dispose();K.renderer.forceContextLoss()}catch(e){}K.cv.remove()},400)}done&&done()}
const st0=document.createElement('style');st0.textContent=CSS.slice(0,CSS.indexOf('#avEd'));document.head.appendChild(st0);
window.Avatar={img,edit,COL};
})();
