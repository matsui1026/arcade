/* Arcade 記録の保存（アカウント側）。ホーム（index.html）だけが kit.js の後に読む。
   ゲームは今まで通り Kit.store（localStorage）に書く。このファイルがその変化を拾い、
   閲覧者ごとの非公開領域 data/users/<id>/arcade（db capability）へ写す。
   ページを開いたときは、アカウント側の記録を localStorage に戻してからゲームを開く。
   → 版の更新や端末の保存領域の消去があっても、記録はアカウントに残る。
   API: Sync.ready（Promise。読み込み完了か 4 秒で解決）, Sync.isReady, Sync.onChange(cb), Sync.scan(), Sync.state
*/
(function(){
const P='arcade-',TK='arcade~t';
const SKIP=new Set(['arcade-home-tab','arcade-home-cat','arcade-quality']);/* 画面の位置だけの設定は写さない */
let ls=null;try{ls=window.localStorage;ls.getItem(TK)}catch(e){ls=null}
const keep=k=>k&&k.startsWith(P)&&!SKIP.has(k);
const BIG=16000;/* 途中経過の大きな保存は写さない（記録の文書を小さく保つ） */
function readAll(){const o={};if(!ls)return o;try{for(let i=0;i<ls.length;i++){const k=ls.key(i);if(keep(k)){const v=ls.getItem(k);if(v!==null&&v.length<=BIG)o[k]=v}}}catch(e){}return o}
function loadT(){try{const v=JSON.parse(ls&&ls.getItem(TK));return v&&typeof v==='object'?v:{}}catch(e){return{}}}
function saveT(){try{ls&&ls.setItem(TK,JSON.stringify(T))}catch(e){}}
const enc=k=>k.replace(/[^A-Za-z0-9_-]/g,c=>'~'+c.charCodeAt(0).toString(16)+'.'),dec=k=>k.replace(/~([0-9a-f]+)\./g,(m,h)=>String.fromCharCode(parseInt(h,16)));
const isBest=k=>/-best(-|$)/.test(k);
/* 遊んだ回数はゲームごとに多い方を採る（別の端末で遊んだ分も消さない） */
function mergePlays(a,b){let x={},y={};try{x=JSON.parse(a)||{}}catch(e){}try{y=JSON.parse(b)||{}}catch(e){}const o={};
  for(const id of new Set([...Object.keys(x),...Object.keys(y)])){const p=x[id]||{},q=y[id]||{};o[id]={n:Math.max(+p.n||0,+q.n||0),t:Math.max(+p.t||0,+q.t||0)}}return JSON.stringify(o)}
let T=loadT(),last=readAll(),ref=null,live=false,exists=false,pend={},busy=false,timer=0,retries=0;
const cbs=[];let readyRes;const ready=new Promise(r=>readyRes=r);
const S={ready,isReady:false,state:'local',onChange(cb){cbs.push(cb)},scan};
window.Sync=S;
function markReady(){if(!S.isReady){S.isReady=true;readyRes()}}
setTimeout(markReady,4000);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

/* localStorage の変化を拾う（ゲームの iframe が書くと storage イベントが来る。念のため定期的にも見る） */
function scan(){if(!ls)return;const now=readAll(),ch={},t=Date.now();
  for(const k in now)if(now[k]!==last[k]){ch[k]={v:now[k],t};T[k]=t}
  for(const k in last)if(!(k in now)){ch[k]={v:null,t};T[k]=t}
  last=now;if(Object.keys(ch).length){saveT();queue(ch)}}
function queue(ch){for(const k in ch)pend[k]=ch[k];if(live){clearTimeout(timer);timer=setTimeout(flush,600)}}
async function flush(){if(busy||!live)return;const keys=Object.keys(pend);if(!keys.length)return;
  busy=true;const batch=pend;pend={};const kv={};for(const k of keys)kv[enc(k)]=batch[k];
  try{if(exists)await ref.update({kv});else{await ref.set({kv,v:1});exists=true}retries=0}
  catch(e){const code=e&&e.code;
    for(const k of keys)if(!(k in pend))pend[k]=batch[k];
    if((code==='unavailable'||!code)&&retries<5){retries++;clearTimeout(timer);timer=setTimeout(flush,3000*retries)}
    else{live=false;S.state='local'}}
  busy=false;if(live&&Object.keys(pend).length){clearTimeout(timer);timer=setTimeout(flush,600)}}

/* 開いたとき：アカウント側を読み、新しい方を採る。端末にだけある記録はアカウントへ移す（初回の移行） */
async function hydrate(){
  if(!ls||!window.claude||typeof claude.use!=='function'){markReady();return}
  let db=null,user=null;try{[db,user]=await Promise.all([claude.use('db'),claude.use('user')])}catch(e){}
  if(!db||!user){markReady();return}
  let id=null;try{id=await user.id()}catch(e){}
  if(!id){markReady();return}
  try{ref=db.doc('data/users/'+id+'/arcade')}catch(e){markReady();return}
  let snap=null;
  for(let i=0;i<8;i++){try{snap=await ref.get();if(!snap.metadata||!snap.metadata.fromCache)break}catch(e){snap=null;if(e&&e.code&&e.code!=='unavailable')break}await sleep(1200)}
  if(!snap||(snap.metadata&&snap.metadata.fromCache)){markReady();return}/* 確かめられないときは書かない */
  exists=!!snap.exists;const remote=(exists&&snap.data()&&snap.data().kv)||{};
  scan();const now=readAll(),up={};let changed=false;const seen=new Set();
  for(const ek in remote){const k=dec(ek),r=remote[ek];if(!keep(k)||!r||typeof r!=='object')continue;seen.add(k);
    const rv=r.v===null||r.v===undefined?null:String(r.v),rt=+r.t||0,lt=T[k]||0,lv=k in now?now[k]:null;
    if(lv===rv){T[k]=Math.max(lt,rt);continue}
    if(k==='arcade-plays'&&lv!==null&&rv!==null){const m=mergePlays(lv,rv);if(m!==lv){ls.setItem(k,m);changed=true}if(m!==rv)up[k]={v:m,t:Math.max(lt,rt)+1};T[k]=Math.max(lt,rt)+1;continue}
    if(isBest(k)&&lv!==null&&rv!==null&&isFinite(+lv)&&isFinite(+rv)){/* ベストは大きい方 */
      if(+lv>+rv){up[k]={v:lv,t:Math.max(lt,rt)+1}}else{ls.setItem(k,rv);changed=true}T[k]=Math.max(lt,rt)+1;continue}
    if(rt>=lt||(lv===null&&!(k in T))){/* アカウント側が新しい */
      try{if(rv===null)ls.removeItem(k);else ls.setItem(k,rv)}catch(e){}T[k]=rt;changed=true}
    else up[k]={v:lv,t:lt}}
  for(const k in now)if(!seen.has(k))up[k]={v:now[k],t:T[k]||Date.now()};/* 端末にだけある記録 */
  saveT();last=readAll();
  for(const k in up)pend[k]=up[k];
  live=true;S.state='account';markReady();
  if(changed)cbs.forEach(f=>{try{f()}catch(e){}});
  flush()}

addEventListener('storage',e=>{if(!e.key||keep(e.key))setTimeout(scan,50)});
setInterval(scan,3000);
const bye=()=>{scan();clearTimeout(timer);flush()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)bye()});
addEventListener('pagehide',bye);
hydrate();
})();
