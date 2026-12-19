/* Arcade 共通ユーティリティ。各ゲームは <script src="../shared/kit.js"></script> をゲーム本体より先に読む。
   API:
   Kit.store.get(key, def) / Kit.store.set(key, val)   localStorage（失敗しても落ちない）
   Kit.best(gameId[, score])                           ベスト取得／更新（更新したら true を返す）。キーは arcade-<id>-best
   Kit.colors()                                        CSS 変数を rgb 文字列に解決した辞書（canvas 用）。テーマ変更時は Kit.onTheme(cb)
   Kit.tone(freq, dur=.09, type='sine', vol=.1)        効果音（サウンド OFF なら鳴らない）
   Kit.chord([f1,f2..], dur, type, vol, gap)           連続音
   Kit.buzz(ms|pattern)                                振動
   Kit.sound                                           true/false（Kit.setSound で変更・保存）
   Kit.sheet({title, text, body, primary:{label,on}, secondary:{label,on}})  ボトムシートを表示
   Kit.hideSheet()
   Kit.list([[label, value, highlight?], ...])         シート用の行リスト HTML
   Kit.soundRow()                                      サウンドスイッチ行 HTML（クリック処理は Kit が持つ）
   Kit.seg(id, [[value,label],...], current, onChange) セグメントコントロール HTML（処理は Kit が持つ）
   Kit.toast(text)                                     上部のトースト
   Kit.canvas(canvas, onResize)                        DPR 対応のリサイズ。onResize(w,h) を呼ぶ。{ctx, w, h} を返す（w/h は随時更新）
   Kit.onHide(cb)                                      タブ非表示・ホームへ戻る時に呼ばれる（一時停止に使う）
   Kit.esc(s)                                          HTML エスケープ
   Kit.today()                                         ローカル日付 'YYYY-MM-DD'（日替わり用）
   Kit.rng(seed)                                       シード付き乱数 () => [0,1)
*/
(function(){
const inFrame=(()=>{try{return window.self!==window.top}catch(e){return true}})();
const store={get(k,d){try{const v=localStorage.getItem(k);return v===null?d:v}catch(e){return d}},set(k,v){try{localStorage.setItem(k,String(v))}catch(e){}}};
let actx=null,sound=store.get('arcade-sound','1')!=='0';
const themeCbs=[],hideCbs=[],segCbs={};
let C={};
function readColors(){const p=document.createElement('i');p.style.display='none';document.body.appendChild(p);
  const names=['bg','card','card2','ink','ink2','ink3','sep','fill','grey','red','orange','yellow','green','mint','teal','cyan','blue','indigo','purple','pink'];
  for(const n of names){p.style.color='var(--'+n+')';C[n]=getComputedStyle(p).color}p.remove();return C}
function themeChanged(){readColors();themeCbs.forEach(f=>{try{f(C)}catch(e){console.error(e)}})}
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');

function ensureSheet(){let w=document.getElementById('kit-sheet');if(w)return w;
  w=document.createElement('div');w.className='sheet-wrap';w.id='kit-sheet';
  w.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="kit-sh-t"><div class="grab"></div><h2 id="kit-sh-t"></h2><p id="kit-sh-p"></p><div id="kit-sh-b"></div><div class="sheet-acts"><button class="pill" id="kit-sh-go"></button><button class="pill sub" id="kit-sh-sub"></button></div></div>';
  document.body.appendChild(w);
  w.addEventListener('click',e=>{
    const s=e.target.closest('.sw[data-kit=sound]');if(s){Kit.setSound(!sound);document.querySelectorAll('.sw[data-kit=sound]').forEach(x=>x.setAttribute('aria-checked',sound));if(sound)Kit.tone(660,.08);return}
    const b=e.target.closest('.seg button[data-v]');if(b){const seg=b.parentElement;for(const x of seg.children)x.setAttribute('aria-pressed',x===b);Kit.tone(560,.04,'triangle',.05);segCbs[seg.id]&&segCbs[seg.id](b.dataset.v)}});
  return w}
let primaryCb=null,secondaryCb=null;

const Kit={
  inFrame,store,esc,
  get sound(){return sound},
  setSound(v){sound=!!v;store.set('arcade-sound',sound?'1':'0')},
  best(id,score){const k='arcade-'+id+'-best',b=+store.get(k,0)||0;if(score===undefined)return b;if(score>b){store.set(k,score);return true}return false},
  colors(){return Object.keys(C).length?C:readColors()},
  onTheme(cb){themeCbs.push(cb)},
  tone(f,d=.09,type='sine',v=.1){if(!sound)return;try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();if(actx.state==='suspended')actx.resume();
    const o=actx.createOscillator(),g=actx.createGain(),t=actx.currentTime;o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(actx.destination);o.start(t);o.stop(t+d+.02)}catch(e){}},
  chord(fs,d=.12,type='sine',v=.08,gap=.07){fs.forEach((f,i)=>setTimeout(()=>Kit.tone(f,d,type,v),i*gap*1000))},
  buzz(ms){try{navigator.vibrate&&navigator.vibrate(ms)}catch(e){}},
  sheet(o){const w=ensureSheet();document.getElementById('kit-sh-t').textContent=o.title||'';
    const p=document.getElementById('kit-sh-p');p.textContent=o.text||'';p.hidden=!o.text;
    document.getElementById('kit-sh-b').innerHTML=o.body||'';
    const go=document.getElementById('kit-sh-go'),sub=document.getElementById('kit-sh-sub');
    go.textContent=o.primary?o.primary.label:'OK';primaryCb=o.primary&&o.primary.on;
    sub.hidden=!o.secondary;if(o.secondary){sub.textContent=o.secondary.label;secondaryCb=o.secondary.on}
    go.onclick=()=>{Kit.hideSheet();primaryCb&&primaryCb()};sub.onclick=()=>{Kit.hideSheet();secondaryCb&&secondaryCb()};
    w.classList.add('on');w.querySelector('.sheet').scrollTop=0},
  hideSheet(){const w=document.getElementById('kit-sheet');w&&w.classList.remove('on')},
  sheetOpen(){const w=document.getElementById('kit-sheet');return !!(w&&w.classList.contains('on'))},
  list(rows){return '<div class="list">'+rows.map(r=>'<div class="row"><span class="k">'+esc(r[0])+'</span><b class="'+(r[2]?'new':'')+'">'+esc(r[1])+'</b></div>').join('')+'</div>'},
  soundRow(){return '<div class="list"><div class="row"><span class="k">サウンド</span><button class="sw" data-kit="sound" role="switch" aria-checked="'+sound+'" aria-label="サウンド"></button></div></div>'},
  seg(id,opts,cur,on){segCbs[id]=on;return '<div class="seg" id="'+esc(id)+'">'+opts.map(o=>'<button data-v="'+esc(o[0])+'" aria-pressed="'+(String(o[0])===String(cur))+'">'+esc(o[1])+'</button>').join('')+'</div>'},
  toast(t,ms=1600){let el=document.getElementById('kit-toast');if(!el){el=document.createElement('div');el.className='toast';el.id='kit-toast';el.setAttribute('role','status');document.body.appendChild(el)}
    el.textContent=t;el.classList.add('on');clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('on'),ms)},
  canvas(cv,onResize){const o={ctx:cv.getContext('2d'),w:0,h:0,dpr:1};const host=cv.parentElement;
    const fit=()=>{const r=host.getBoundingClientRect();o.dpr=Math.min(window.devicePixelRatio||1,3);o.w=r.width;o.h=r.height;cv.width=Math.round(r.width*o.dpr);cv.height=Math.round(r.height*o.dpr);o.ctx.setTransform(o.dpr,0,0,o.dpr,0,0);onResize&&onResize(o.w,o.h)};
    const ro=new ResizeObserver(fit);ro.observe(host);fit();return o},
  onHide(cb){hideCbs.push(cb)},
  today(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')},
  rng(seed){let s=typeof seed==='string'?[...seed].reduce((a,c)=>Math.imul(a^c.charCodeAt(0),16777619),2166136261):seed>>>0;
    return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
};
window.Kit=Kit;
const fireHide=()=>hideCbs.forEach(f=>{try{f()}catch(e){}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)fireHide()});
window.addEventListener('message',e=>{if(e.data==='arcade:hide')fireHide()});
function init(){if(inFrame)document.documentElement.classList.add('in-frame');readColors();
  const back=document.getElementById('back');if(back)back.addEventListener('click',()=>{fireHide();try{parent.postMessage('arcade:close','*')}catch(e){}});
  new MutationObserver(themeChanged).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  const mq=matchMedia('(prefers-color-scheme: dark)');mq.addEventListener&&mq.addEventListener('change',themeChanged);
  /* ホームのテーマ指定を引き継ぐ */
  try{const t=parent!==window&&parent.document.documentElement.getAttribute('data-theme');if(t)document.documentElement.setAttribute('data-theme',t)}catch(e){}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
