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
    const mu=e.target.closest('.sw[data-kit=music]');if(mu){Music.set(!Music.on);document.querySelectorAll('.sw[data-kit=music]').forEach(x=>x.setAttribute('aria-checked',Music.on));return}
    const b=e.target.closest('.seg button[data-v]');if(b){const seg=b.parentElement;for(const x of seg.children)x.setAttribute('aria-pressed',x===b);Kit.tone(560,.04,'triangle',.05);segCbs[seg.id]&&segCbs[seg.id](b.dataset.v)}});
  return w}
let primaryCb=null,secondaryCb=null;

/* ---------- 音の出口：軽い残響と、音割れを防ぐコンプレッサー ---------- */
let AU=null;
function audio(){actx=actx||new (window.AudioContext||window.webkitAudioContext)();if(actx.state==='suspended')actx.resume();
  if(!AU){const cp=actx.createDynamicsCompressor();cp.threshold.value=-16;cp.ratio.value=5;const out=actx.createGain();out.gain.value=1.15;cp.connect(out).connect(actx.destination);
    const dry=actx.createGain();dry.connect(cp);const wet=actx.createGain();wet.gain.value=.2;
    const n=Math.floor(actx.sampleRate*.7),ir=actx.createBuffer(2,n,actx.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3.2)}
    const cv=actx.createConvolver();cv.buffer=ir;wet.connect(cv);cv.connect(cp);
    const m=Math.floor(actx.sampleRate*.2),noise=actx.createBuffer(1,m,actx.sampleRate),nd=noise.getChannelData(0);for(let i=0;i<m;i++)nd[i]=Math.random()*2-1;
    AU={dry,wet,noise}}
  return AU}

/* ---------- 手ごたえ：盤の揺れ・波紋・粒・紙吹雪（すべてのゲームで自動） ---------- */
let bestAt=0;
const calm=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};
function shake(px=4,ms=220){if(calm())return;const b=document.querySelector('.board');if(!b||!b.animate)return;const k=[];for(let i=0;i<6;i++){const f=1-i/6;k.push({transform:`translate(${(i%2?1:-1)*px*f}px,${(i%3-1)*px*.6*f}px)`})}k.push({transform:'none'});b.animate(k,{duration:ms,easing:'ease-out'})}
const FX=(()=>{let cv=null,cx=null,ps=[],raf=0,last=0,full=false;
  function ensure(){if(cv)return;cv=document.createElement('canvas');cv.setAttribute('aria-hidden','true');cv.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:58';document.body.appendChild(cv);cx=cv.getContext('2d')}
  function run(){if(raf)return;ensure();const d=Math.min(2,devicePixelRatio||1);cv.width=innerWidth*d;cv.height=innerHeight*d;cx.setTransform(d,0,0,d,0,0);last=performance.now();raf=requestAnimationFrame(tick)}
  function tick(t){const dt=Math.min(.04,(t-last)/1000);last=t;cx.clearRect(0,0,innerWidth,innerHeight);
    ps=ps.filter(p=>(p.t+=dt)<p.l);
    for(const p of ps){if(p.t<0)continue;const k=p.t/p.l;
      if(p.k==='ring'){cx.globalAlpha=(1-k)*p.a;cx.strokeStyle=p.c;cx.lineWidth=2.5*(1-k)+.5;cx.beginPath();cx.arc(p.x,p.y,p.r0+(p.r1-p.r0)*(1-Math.pow(1-k,3)),0,7);cx.stroke();continue}
      p.vy+=p.g*dt;p.vx*=1-p.f*dt;p.vy*=1-p.f*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.r+=p.vr*dt;
      cx.globalAlpha=Math.min(1,(1-k)*2.2);cx.fillStyle=p.c;
      if(p.k==='paper'){cx.save();cx.translate(p.x,p.y);cx.rotate(p.r);cx.scale(1,Math.cos(p.t*9+p.r));cx.fillRect(-p.s/2,-p.s*.32,p.s,p.s*.64);cx.restore()}
      else{cx.beginPath();cx.arc(p.x,p.y,p.s*(1-k*.7),0,7);cx.fill()}}
    cx.globalAlpha=1;if(ps.length)raf=requestAnimationFrame(tick);else{raf=0;cx.clearRect(0,0,innerWidth,innerHeight)}}
  const CO=['#ff375f','#ff9f0a','#ffd60a','#30d158','#64d2ff','#0a84ff','#bf5af2'];
  return{
    /* 画面座標（clientX/Y）で指定 */
    ring(x,y,c='#fff',r=34,a=.55){if(calm())return;ps.push({k:'ring',x,y,c,r0:6,r1:r,a,t:0,l:.38});run()},
    burst(x,y,c='#ffd60a',n=14,sp=260){if(calm())n=Math.min(4,n);for(let i=0;i<n;i++){const a=Math.random()*6.283,v=sp*(.35+Math.random()*.8);ps.push({k:'dot',x,y,c:Array.isArray(c)?c[i%c.length]:c,vx:Math.cos(a)*v,vy:Math.sin(a)*v-60,g:520,f:2.2,s:2+Math.random()*3.4,r:0,vr:0,t:0,l:.45+Math.random()*.4})}if(ps.length>420)ps.splice(0,ps.length-420);run()},
    confetti(){if(calm())return;const w=innerWidth,h=innerHeight;for(let i=0;i<110;i++){const L=i%2;ps.push({k:'paper',x:L?-8:w+8,y:h*.62,c:CO[i%7],vx:(L?1:-1)*(160+Math.random()*w*1.15),vy:-(420+Math.random()*640),g:760,f:.9,s:7+Math.random()*6,r:Math.random()*6,vr:(Math.random()-.5)*12,t:0,l:1.8+Math.random()*1.1})}run()}}})();
/* ゲームごとの主役の色（2 色） */
const ACC={nick:'3f8bff ffb03a',hurl:'2fa8e0 ff7a4a',koma:'e8434f 3f8bff',poi:'2fb0e8 ff5a5a',karuta:'2f9a5a e8434f',teeter:'ff8a3a 5a9ae8',strider:'3f6bff ff5a4a',tako:'e8642f ffb03a',safari:'4fae4a ffb02e',dama:'ff3b4e 3a7bff',plump:'ff7aa0 ffb03a',claw:'ff5fa2 6a5aff',mart:'ff7a5a 3fc47a',blink:'ffb02e ff5a8a',rush:'2f8bff ff5a7a',quiz:'7a4af0 ff5a9a',roll:'3fae5a 2f8bff',pairs:'22b08a ff7a9c',joker:'2f9a6a ffb03a',twin:'3f9ae8 ff8a5a',pour:'2fa8e0 ff8ac0',jig:'d8863a 5a9ae8',clash:'2f8bff ff5a3a',stumble:'ff6aa0 3aa8f0',saber:'d8452f 3f8af0',rune:'7a4af0 ff8ac8',muster:'4aa84a 2f7bff',scamper:'3fae4a ff9a2a',throng:'2f8bff ffb03a',suspect:'e8455a 3f8ad8',contort:'ff5a8a ffa02a',barber:'2fa89a ff8a5a',gambit:'8a5a34 3f6fd8',stones:'2f6a4a c79a3a',revolt:'c02a4a 3a2f8a',cadet:'2f7bff ff9a3a',civic:'2fa86a 3f9ad8',helio:'e8a83a 4a4f8a',arcana:'3f8a4a 8a4fd8',express:'2f9a5a f0c03a',autoball:'2f7bff ff3a5a',snap:'2f5fd8 d83a3a',isles:'1f9ac0 5aa83f',graze:'5a5fc8 ff9a7a',periscope:'1f6f8a ffb03a',movers:'e8602a 3f7fd8',barrage:'e88a2a 8a6fd8',koikoi:'c8323a 2f6a4a',meteor:'ff7a2a 2a3a8a',swirl:'8a4fe8 3fd06a',gateball:'3f9a4a e8483a',fold:'e0488a 2f6fb8',dune:'e08a2a 2f9ad8',lily:'3fae5a ff8fc0',zorb:'4aa83a 35a0ff',vine:'3f9a46 ffcf3a',glide:'c8602a 2fa0e0',fin:'1f8fc8 7fe0f0',drift:'e8602a 3a3f58',flume:'1fa8d8 ff5fa0',schuss:'2f8fe0 ff7a2a',sled:'2f6fe0 e84a4a',roof:'ff7a3d 2f4a8a',blaze:'e8482a 3fa8ff',latch:'6a4a2a c9a04a',rapids:'1f8fa0 ff7a2a',reel:'1f8a7a ffd23a',tack:'1f7fc0 ffd23a',pack:'d8923a 3f7fb8',foos:'2f8a4a e84a3a',riichi:'1f7a52 e8c04a',osho:'b8863a 5a3a20',whip:'d8602c 2f6fe0',drone:'2fd6a8 4a6cff',wreck:'d88a1c 6a7078',kiln:'b8683c e8d0b0',kite:'2f8fe0 ff5a5a',digger:'e8a020 5a4632',truss:'4a78a8 f08a3a',topple:'c8553a f0c060',vector:'1f8fa8 ffd04a',final:'2f6fb8 ffb84a',carrom:'c98a45 3f7bff',scope:'7a8a4a ff8a2a',fairway:'4f9e3f 7fc8ff',arrow:'4f9e4a ffd23a',curl:'3f8fd0 e8404a',futsal:'2f9e5a 3f8fff',spin:'2f66d8 ff5a4a',shuttle:'2f9e7a ffffff',swat:'1f5fae ffd23a',pitch:'2f7a45 ff5a4a',kick:'2f9e5a ffffff',swell:'12a0b8 ff6a3d',tryline:'1f6fe8 c9203c',halfpipe:'2f7bff ff7a2d',clamber:'ff6a3d ffcf33',plunge:'1f8fc9 7de8ff',javelin:'c8562f ffd23a',telemark:'3f7fe0 ff5a4a',bend:'2f9e5a ffd23a',dunk:'ff7a2c 1f4fa8',spar:'e8323c 3f7bff',skate:'4fb8f0 a0e8ff',keirin:'ff8a2c 5a6af0',regatta:'2f7fb8 ffc04a',crawl:'1f9fd6 4fe0d8',hurdle:'ff7a3d 3f8fe8',dash:'ff5a4a ffb02e',rally:'4f8fe8 c8e04a',sling:'e8705a 4f7be0',tempo:'b04fd8 ff7ab0',horde:'e07a3a 4fae6a',tactic:'2f8fe0 ff7a4a',bank:'1f9a78 e8a04a',spire:'8a4fc8 ff9a6a',flock:'7a4fd8 ff8a7a',breach:'4f7bff ff5fa0',caddy:'3fb86a ffd23f',claim:'2fb8a0 ff8a5c',haunt:'6a5af0 ffb86a',scram:'ff5a4a ffc04a',spike:'ffb02e 2fa8f0',gallop:'4fae4a 8a4f2a',decoy:'5fb84a ffd23f',ascend:'ff6a2a 6a3a8a',riposte:'c25a7a ffc48a',gulp:'1f9fd6 ff8a5c',medley:'7a5af0 ff7ab8',galley:'ff8a4a 3f8f8a',rampart:'4fae4a 8a5cf0',treads:'c98f4e 3fa0ff',rack:'2fb89a ffcf33',silho:'ff8a5c 6a5fd8',sluice:'2f9dff b87c46',abyss:'1f8fc9 ffb52e',colossus:'ff8a3d 8a5ad0',onslaught:'ff5a6a 9b5cff',junction:'ff7a1f 2f8bff',shaft:'e08a2c 5fd8e0',haul:'ff6a2c 3fa85a',gravel:'2f6bff e08a3c',tilt:'ff5fd0 5b7cff',swish:'ff7a2c 3a7bd0',tenpin:'8a3dff ff4fa8',dimple:'34b36b ff7a4d',flux:'5b7cff ff4fd0',soar:'2f9bff ffb35c',carve:'3f8fff ff6a3d',wake:'0fa5c9 ff8a3d',rotor:'ff6a2c 2f8bff',tumble:'ff8f3c 5b7cff',shade:'3fb5a0 8b6bff',quarry:'e08a2c 3fb0d8',sweep:'ff5a7a ffb02e',charge:'2f8bff ff4b5c',wings:'e0483f 2f9bff',beacon:'ffb02e 3f6bff',turbo:'ff453a ff9f0a',nova:'5b7cff 9b5cff',gyro:'2fa8ff 34c77b',vault:'5b6bff ff5f8a',citadel:'2f8f4e ffb23f',terra:'1fa8a0 7ac74f',boom:'ff6b2c ffb340',floe:'1f9be8 7ad3ff',armada:'1673c8 c98442',loot:'e0962a 1fa8a0',orbit:'7a6bff 30c8ff',hexa:'22b8cf 5e5ce6',pixel:'3b82f6 9b5cff',pop:'ff5d7a ffb02e',trio:'34c77b 2f9bff',deck:'1f9d63 0f6fb8',valet:'4f7cff 20c3d0',beam:'ff4d4d ffb800',nine:'0a84ff 30b0c7',sonar:'1d6fd8 23c4c0',flip:'1c9a6c 334155',cue:'12805c c9973f',five:'c98f3a 7a4e22',delve:'6d5dfc 27b4e8',fuse:'ff6ab0 5bb8ff',gem:'b14dff ff4f8b',crate:'e0943a 2f8fff',checkers:'d43c3c 2b7a57',drop:'2f7bff ff6b5f',yacht:'1f8a57 d9b13b',grove:'3fb55f 58b7ff',bumper:'ff9f0a 3a5bff',crown:'8b5cff ffb02e',splat:'ff3f8e 24c4ff',coil:'00c2ff ff3f8e',cross:'5cc05c ff8f3c',push:'d99a4a c0392b',puck:'2f8bff ff3f66',quad:'22c1c3 ffb02e',tag:'3fae5a ff453a',lap:'ff453a 3fae5a',bow:'5aa845 4fb2ff',pelt:'ff7a2f 2f8bff'};

/* 暗い舞台のほうが映えるゲーム */
const STAGE=['rune','helio','arcana','autoball','periscope','barrage','meteor','swirl','blaze','latch','drone','scope','curl','futsal','spin','shuttle','swat','pitch','kick','halfpipe','plunge','bend','dunk','spar','skate','keirin','tempo','spire','flock','breach','haunt','ascend','riposte','rack','abyss','onslaught','shaft','tilt','tenpin','nova','vault','orbit','coil','beam','hexa','flux','shade','bumper','beacon'];

/* ---------- 音楽：和音・低音・分散和音をその場で組み立てて鳴らす（音源ファイルなし） ---------- */
const MOOD={calm:{b:76,r:57,c:[[0,4,7,11],[9,12,16,19],[5,9,12,16],[7,11,14,17]],d:0,a:.5},play:{b:104,r:60,c:[[0,4,7],[5,9,12],[9,12,16],[7,11,14]],d:1,a:.8},race:{b:132,r:57,c:[[0,3,7],[8,12,15],[3,7,10],[10,14,17]],d:2,a:1},night:{b:92,r:55,c:[[0,3,7,10],[5,8,12,15],[8,12,15,19],[7,10,14,17]],d:1,a:.6},brave:{b:116,r:52,c:[[0,7,12,15],[8,12,15,20],[3,7,10,15],[10,14,17,22]],d:2,a:.8}};
const Music=(()=>{let on=store.get('arcade-music','1')!=='0',m=null,tm=0,st=0,nx=0,bus=null,duck=1,seed=1,pat=[];
  const hz=n=>440*Math.pow(2,(n-69)/12);
  const note=(f,t,d,type,v,cut)=>{const o=actx.createOscillator(),g=actx.createGain(),l=actx.createBiquadFilter();o.type=type;o.frequency.value=f;o.detune.value=(Math.random()-.5)*7;l.type='lowpass';l.frequency.value=cut;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(v,t+Math.min(.4,d*.25));g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(l);l.connect(g);g.connect(bus);o.start(t);o.stop(t+d+.05)};
  const hit=(t,f,v,d)=>{const n=actx.createBufferSource(),l=actx.createBiquadFilter(),g=actx.createGain();n.buffer=AU.noise;l.type=f>3000?'highpass':'bandpass';l.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);n.connect(l);l.connect(g);g.connect(bus);n.start(t);n.stop(t+d+.02)};
  const kick=t=>{const o=actx.createOscillator(),g=actx.createGain();o.frequency.setValueAtTime(120,t);o.frequency.exponentialRampToValueAtTime(42,t+.12);g.gain.setValueAtTime(.16,t);g.gain.exponentialRampToValueAtTime(.0001,t+.2);o.connect(g);g.connect(bus);o.start(t);o.stop(t+.22)};
  function step(){const M=MOOD[m],s16=60/M.b/4;while(nx<actx.currentTime+.18){const t=nx,k=st%16,bar=Math.floor(st/16),ch=M.c[bar%4],up=Math.floor(bar/8)%2;
      if(k===0)for(const n of ch)note(hz(M.r+n),t,s16*17,'triangle',.028,900);
      if(M.d?k%4===0||k===10&&M.d>1:k===0||k===8)note(hz(M.r+ch[0]-24+(k===10?7:0)),t,s16*3.4,'triangle',.11,420);
      if(k===0){pat=Array.from({length:16},(_,i)=>i%2===0&&Math.random()<M.a*.75||Math.random()<M.a*.18?Math.floor(Math.random()*ch.length*2):-1)}
      const p=pat[k];if(p>=0&&bar%8!==7)note(hz(M.r+12+ch[p%ch.length]+(p>=ch.length?12:0)),t,s16*(M.d>1?2:3.2),up?'sine':'triangle',.034,2600);
      if(M.d&&bar>1){if(k%8===0||M.d>1&&k%4===0)kick(t);if(k%4===2)hit(t,7000,.022,.05);if(k===4||k===12)hit(t,1700,.045,.12)}
      nx+=s16;st++}}
  function start(){if(!m||tm||!on||!sound||document.hidden)return;const A=audio();if(!A)return;if(!bus){bus=actx.createGain();bus.connect(A.dry);const w=actx.createGain();w.gain.value=.5;bus.connect(w);w.connect(A.wet)}bus.gain.cancelScheduledValues(actx.currentTime);bus.gain.setValueAtTime(.0001,actx.currentTime);bus.gain.linearRampToValueAtTime(.6,actx.currentTime+1.5);nx=actx.currentTime+.08;tm=setInterval(()=>{try{step()}catch(e){}},60)}
  function stop(){if(!tm)return;clearInterval(tm);tm=0;try{bus.gain.cancelScheduledValues(actx.currentTime);bus.gain.setTargetAtTime(0,actx.currentTime,.12)}catch(e){}}
  return{get on(){return on},set(v){on=!!v;store.set('arcade-music',on?'1':'0');on?start():stop()},sync(){sound&&on?start():stop()},play(k){m=MOOD[k]?k:'play';stop();start()},start,stop}})();
const MU={calm:'safari teeter karuta poi plump mart pairs joker twin pour jig roll suspect barber gambit stones revolt civic fold koikoi gateball express isles fin lily latch reel tack pack riichi osho kiln kite truss topple vector final carrom scope fairway arrow curl swell plunge regatta tactic bank caddy decoy silho sluice junction haul dimple soar tumble orbit hexa pixel deck nine sonar flip five checkers crate grove beam valet terra chess works span',race:'tako nick hurl dama rush blink claw quiz stumble throng scamper contort autoball movers sled schuss flume zorb vine dune roof rapids foos whip futsal spin shuttle swat tryline halfpipe telemark dunk skate keirin crawl hurdle dash rally sling scram spike gallop ascend gravel swish wake carve charge turbo lap slope derby cross',night:'rune periscope swirl helio drift drone haunt riposte abyss tilt tenpin flux shade bumper nova vault coil beam raid ace orbit',brave:'clash saber muster cadet arcana snap graze barrage meteor glide blaze wreck digger pitch kick clamber javelin bend spar horde flock breach claim rampart treads rack colossus onslaught shaft beacon wings rotor crypt citadel armada delve crown boom flag'};

let CR=null;/* 客席の音 */
/* 写真の素地：平面で描くゲームの盤に、木・布・石・芝などの写真を敷く。Tex.paint(ctx,名前,1 枚の大きさ,色,代わりの塗り) */
const TXB=((document.currentScript&&document.currentScript.src)||'').replace(/shared\/[^/]*$/,'')+'assets/tex/';
const Tex=(()=>{const I={},T={};const load=n=>I[n]||(I[n]=(()=>{const o={ok:0},i=new Image();i.onload=()=>{o.ok=1;o.i=i;clearTimeout(load.t);load.t=setTimeout(()=>dispatchEvent(new Event('resize')),60)};i.src=TXB+n+'.webp';return o})());
  const rgb=c=>{if(!c)return null;if(c[0]==='#'){c=c.length<5?'#'+[...c.slice(1)].map(x=>x+x).join(''):c;return[1,3,5].map(k=>parseInt(c.substr(k,2),16))}return c.match(/[\d.]+/g).slice(0,3).map(Number)};
  const tile=(n,tint,h=.3,con=1)=>{const o=load(n);if(!o.ok)return null;const t=rgb(tint),k=n+(t?t.map(v=>v>>2):'')+h+con;if(T[k])return T[k];const N=512,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(o.i,0,0,N,N);if(t){let d;try{d=g.getImageData(0,0,N,N)}catch(e){return T[k]=c}const a=d.data;let r=0,q=0,b=0;for(let i=0;i<a.length;i+=16){r+=a[i];q+=a[i+1];b+=a[i+2]}const m=a.length/16;r=r/m||1;q=q/m||1;b=b/m||1;const L=r*.3+q*.59+b*.11;for(let i=0;i<a.length;i+=4){const l=(a[i]*.3+a[i+1]*.59+a[i+2]*.11)/L*(1-h);a[i]=t[0]*(1+(l+a[i]/r*h-1)*con);a[i+1]=t[1]*(1+(l+a[i+1]/q*h-1)*con);a[i+2]=t[2]*(1+(l+a[i+2]/b*h-1)*con)}g.putImageData(d,0,0)}return T[k]=c};
  return{load,tile,paint(ctx,n,size,tint,alt,con){const t=tile(n,tint,.3,con);if(!t)return alt||tint||'#888';const k='p'+size,m=t[k]||(t[k]=ctx.createPattern(t,'repeat'));m.setTransform(new DOMMatrix([size/512,0,0,size/512,0,0]));return m}}})();
/* 盤の下に敷く台の素材：[写真, 色, 1 枚の大きさ, 明暗の強さ] */
const SURF={deck:['fabric','#1f5a3a',150,.8],hexa:['metal','#23272f',260,.7],beam:['metal','#1b1d22',260,.7],nine:['plaster','#f1ece0',300,.35],pixel:['plaster','#f1ece0',300,.35],cue:['wood','#3b271b',330],crate:['concrete','#8d8a84',280],yacht:['fabric','#1f5a3a',150,.8],sonar:['metal','#2b3a4a',260,.6],};
function surf(id){const s=SURF[id],b=s&&document.querySelector('.board');if(!b)return;Tex.load(s[0]);let tries=0;const go=()=>{const t=Tex.tile(s[0],s[1],.3,s[3]||1);if(!t){if(tries++<80)setTimeout(go,120);return}b.style.backgroundImage='radial-gradient(110% 80% at 50% 0%,rgba(255,250,235,.26),rgba(255,250,235,0) 60%),radial-gradient(120% 100% at 50% 45%,rgba(0,0,0,0) 55%,rgba(0,0,0,.38)),url('+t.toDataURL('image/jpeg',.86)+')';b.style.backgroundSize='auto,auto,'+s[2]+'px';b.setAttribute('data-surf','')};go()}
const Kit={
  inFrame,store,esc,
  get sound(){return sound},
  setSound(v){sound=!!v;store.set('arcade-sound',sound?'1':'0');if(CR)Kit.crowd(CR.l);Music.sync()},
  music:Music,
  best(id,score){const k='arcade-'+id+'-best',b=+store.get(k,0)||0;if(score===undefined)return b;if(score>b){store.set(k,score);if(b>0){bestAt=Date.now();Kit.day(d=>d.rec=(d.rec||0)+1,15)}return true}return false},
  /* その日の記録（ミッション用）と経験値 */
  day(f,xp){let d;try{d=JSON.parse(store.get('arcade-day','null'))}catch(e){}if(!d||d.d!==Kit.today())d={d:Kit.today(),ids:[],rec:0,mp:0,done:[]};if(f){f(d);store.set('arcade-day',JSON.stringify(d))}if(xp)store.set('arcade-xp',(+store.get('arcade-xp',0)||0)+xp);return d},
  level(){const x=+store.get('arcade-xp',0)||0,n=Math.floor(Math.sqrt(x/30))+1;return{n,x,k:(x-30*(n-1)*(n-1))/(30*(2*n-1)),next:30*n*n-x}},
  /* アバター：[名前, 使えるようになるレベル, 色]。保存は 'ぼうし.顔.背中.髪型.髪の色.肌' の番号（前の版の 3 つだけの番号も使える） */
  AV:{hat:[['なし',1],['キャップ',1],['ニット帽',1],['パーティー帽',2],['ねこ耳',2],['麦わら帽子',3],['シルクハット',4],['コック帽',5],['うさぎ耳',6],['魔法の帽子',7],['つの',8],['宇宙ヘルメット',10],['天使の輪',12],['王冠',15]],
    face:[['なし',1],['めがね',1],['サングラス',3],['ひげ',4],['怪盗のマスク',6],['ゴーグル',9],['片めがね',11]],
    back:[['なし',1],['マント',2],['リュック',3],['つばさ',5],['しっぽ',7],['ジェット',10],['ちょうの羽',13]],
    style:[['ショート',1],['つんつん',1],['くるくる',1],['丸刈り',1],['ボブ',1],['ポニーテール',1],['おだんご',1],['ロング',1],['スキンヘッド',1]],
    tone:[['黒',1,'#1b1412'],['こげ茶',1,'#3a2418'],['茶',1,'#7a4526'],['赤茶',1,'#a8452a'],['金',1,'#e8b04a'],['白',1,'#e9e6e2'],['ピンク',1,'#ff86b4'],['赤',1,'#d8322c'],['青',1,'#3a7be0'],['緑',1,'#3aa866'],['紫',1,'#8a56d8'],['水色',1,'#6fd0e8']],
    skin:[['1',1,'#ffd8b8'],['2',1,'#f6c396'],['3',1,'#d99a66'],['4',1,'#a3683f'],['5',1,'#6e452e']],
    ok(c){return typeof c==='string'&&/^\d{1,2}(\.\d{1,2}){2}((\.\d{1,2}){3})?$/.test(c)?c:'0.0.0'},
    mine(){return Kit.AV.ok(store.get('arcade-avatar','1.0.0'))},set(c){store.set('arcade-avatar',Kit.AV.ok(c))},
    /* コンピューターの見た目：席ごとに毎回変わる */
    rand(){const r=n=>Math.floor(Math.random()*n);return r(14)+'.'+(r(3)?0:r(7))+'.'+(r(3)?0:r(7))}},
  colors(){return Object.keys(C).length?C:readColors()},
  onTheme(cb){themeCbs.push(cb)},
  tone(f,d=.09,type='sine',v=.1){if(!sound)return;try{const A=audio();if(!A)return;const t=actx.currentTime;
    const o=actx.createOscillator(),g=actx.createGain();o.type=type;o.frequency.value=f;
    /* 立ち上がりを丸めてプツッという音を消し、角のある音色は高い成分を落とす */
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+d+.03);
    let head=o;if(type==='square'||type==='sawtooth'){const lp=actx.createBiquadFilter();lp.type='lowpass';lp.frequency.setValueAtTime(Math.min(9000,f*7),t);lp.frequency.exponentialRampToValueAtTime(Math.max(200,f*2),t+d);o.connect(lp);head=lp}
    head.connect(g);g.connect(A.dry);g.connect(A.wet);o.start(t);o.stop(t+d+.05);
    if(d>=.05&&f<2200){const o2=actx.createOscillator(),g2=actx.createGain();o2.type='sine';o2.frequency.value=f*2.003;g2.gain.setValueAtTime(v*.22,t);g2.gain.exponentialRampToValueAtTime(.0001,t+d*.6);o2.connect(g2);g2.connect(A.wet);g2.connect(A.dry);o2.start(t);o2.stop(t+d+.02)}}catch(e){}},
  /* 打撃音：ノイズと落ちる低音。power 0..1 */
  thump(power=.5){if(!sound)return;try{const A=audio();if(!A)return;const t=actx.currentTime,p=Math.max(.05,Math.min(1,power));
    const o=actx.createOscillator(),g=actx.createGain();o.frequency.setValueAtTime(150+90*p,t);o.frequency.exponentialRampToValueAtTime(45,t+.14);g.gain.setValueAtTime(.22*p,t);g.gain.exponentialRampToValueAtTime(.0001,t+.18);o.connect(g);g.connect(A.dry);o.start(t);o.stop(t+.2);
    const n=actx.createBufferSource();n.buffer=A.noise;const f=actx.createBiquadFilter();f.type='bandpass';f.frequency.value=900+1400*p;f.Q.value=.7;const h=actx.createGain();h.gain.setValueAtTime(.16*p,t);h.gain.exponentialRampToValueAtTime(.0001,t+.07);n.connect(f);f.connect(h);h.connect(A.dry);h.connect(A.wet);n.start(t);n.stop(t+.09)}catch(e){}},
  /* 雑音から作る音：バットの芯、網、足音など。f 高さ, q とがり, d 長さ, v 大きさ, to 終わりの高さ */
  hiss({f=1800,q=.8,d=.12,v=.12,to,type='bandpass',at=0}={}){if(!sound)return;try{const A=audio();if(!A)return;const t=actx.currentTime+at,n=actx.createBufferSource();n.buffer=A.noise;n.loop=true;const b=actx.createBiquadFilter();b.type=type;b.Q.value=q;b.frequency.setValueAtTime(f,t);if(to)b.frequency.exponentialRampToValueAtTime(to,t+d);const g=actx.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+d);n.connect(b);b.connect(g);g.connect(A.dry);g.connect(A.wet);n.start(t,Math.random()*.2);n.stop(t+d+.05)}catch(e){}},
  /* 木のバットや板の乾いた打音 */
  crack(p=.8){Kit.hiss({f:2600,q:1.6,d:.05,v:.34*p});Kit.tone(1180,.05,'triangle',.13*p);Kit.tone(640,.08,'sine',.1*p);Kit.thump(p*.8)},
  whistle(l=.4){if(!sound)return;try{const A=audio();if(!A)return;const t=actx.currentTime,o=actx.createOscillator(),m=actx.createOscillator(),mg=actx.createGain(),g=actx.createGain();o.frequency.value=2350;m.frequency.value=34;mg.gain.value=130;m.connect(mg);mg.connect(o.frequency);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.07,t+.02);g.gain.setValueAtTime(.07,t+l*.8);g.gain.exponentialRampToValueAtTime(.0001,t+l);o.connect(g);g.connect(A.dry);g.connect(A.wet);o.start(t);m.start(t);o.stop(t+l+.02);m.stop(t+l+.02)}catch(e){}},
  /* 客席のざわめき。level 0..1。roar で一気に盛り上がる */
  crowd(level=.3){if(!sound||document.hidden){if(CR)CR.l=level;if(CR)CR.g.gain.value=0;return}try{const A=audio();if(!A)return;if(!CR){const b=actx.createBuffer(1,actx.sampleRate*5,actx.sampleRate),d=b.getChannelData(0);let l=0,m=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;l+=(w-l)*.12;m+=(l-m)*.02;const e=.72+.28*Math.sin(i/d.length*6.283*7)*Math.sin(i/d.length*6.283*11);d[i]=(l-m)*2.4*e}const n=actx.createBufferSource();n.buffer=b;n.loop=true;const f=actx.createBiquadFilter();f.type='bandpass';f.frequency.value=720;f.Q.value=.55;const g=actx.createGain();g.gain.value=0;n.connect(f);f.connect(g);g.connect(A.dry);n.start();CR={g,f,l:0}}CR.l=level;const t=actx.currentTime;CR.g.gain.cancelScheduledValues(t);CR.g.gain.setTargetAtTime(level*.075,t,.5)}catch(e){}},
  roar(p=.8){if(!CR||!sound)return;try{const t=actx.currentTime;CR.g.gain.cancelScheduledValues(t);CR.g.gain.setTargetAtTime(.09+.2*p,t,.09);CR.f.frequency.setTargetAtTime(1050,t,.1);CR.g.gain.setTargetAtTime(CR.l*.075,t+1.1+p,.7);CR.f.frequency.setTargetAtTime(720,t+1.3,.6)}catch(e){}},
  chord(fs,d=.12,type='sine',v=.08,gap=.07){fs.forEach((f,i)=>setTimeout(()=>Kit.tone(f,d,type,v),i*gap*1000))},
  buzz(ms){try{navigator.vibrate&&navigator.vibrate(ms)}catch(e){}const m=Array.isArray(ms)?Math.max(...ms):+ms||0;if(m>=15)shake(Math.min(7,2+m/10))},
  get fx(){return FX},shake,
  sheet(o){const w=ensureSheet();document.getElementById('kit-sh-t').textContent=o.title||'';
    const p=document.getElementById('kit-sh-p');p.textContent=o.text||'';p.hidden=!o.text;
    document.getElementById('kit-sh-b').innerHTML=o.body||'';
    const go=document.getElementById('kit-sh-go'),sub=document.getElementById('kit-sh-sub');
    go.textContent=o.primary?o.primary.label:'OK';primaryCb=o.primary&&o.primary.on;
    sub.hidden=!o.secondary;if(o.secondary){sub.textContent=o.secondary.label;secondaryCb=o.secondary.on}
    go.onclick=()=>{Kit.hideSheet();primaryCb&&primaryCb()};sub.onclick=()=>{Kit.hideSheet();secondaryCb&&secondaryCb()};
    w.classList.add('on');w.querySelector('.sheet').scrollTop=0;
    if(Date.now()-bestAt<4000||/勝ち|クリア|達成|優勝|新記録/.test(o.title||'')){bestAt=0;FX.confetti()}},
  hideSheet(){const w=document.getElementById('kit-sheet');w&&w.classList.remove('on')},
  sheetOpen(){const w=document.getElementById('kit-sheet');return !!(w&&w.classList.contains('on'))},
  list(rows){return '<div class="list">'+rows.map(r=>'<div class="row"><span class="k">'+esc(r[0])+'</span><b class="'+(r[2]?'new':'')+'">'+esc(r[1])+'</b></div>').join('')+'</div>'},
  soundRow(){return '<div class="list"><div class="row"><span class="k">サウンド</span><button class="sw" data-kit="sound" role="switch" aria-checked="'+sound+'" aria-label="サウンド"></button></div><div class="row"><span class="k">音楽</span><button class="sw" data-kit="music" role="switch" aria-checked="'+Music.on+'" aria-label="音楽"></button></div></div>'},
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
/* 作り直して点の付け方が変わったゲームは、古いベストを一度だけ消す */if(!store.get('arcade-rv3',0)){for(const i of 'kick pitch swat spin curl arrow dart fairway draw scope slice carrom'.split())try{localStorage.removeItem('arcade-'+i+'-best')}catch(e){}store.set('arcade-rv3',1)}
document.addEventListener('visibilitychange',()=>{if(CR)Kit.crowd(CR.l)});
Kit.Tex=Tex;window.Kit=Kit;
const fireHide=()=>hideCbs.forEach(f=>{try{f()}catch(e){}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)fireHide()});
window.addEventListener('message',e=>{if(e.data==='arcade:hide')fireHide()});
/* 見た目と手ごたえを自動で付ける */
function dress(){const id=(location.pathname.match(/([\w-]+)\.html$/)||[])[1],r=document.documentElement;const a=ACC[id];
  if(a){const [x,y]=a.split(' ');r.style.setProperty('--acc','#'+x);r.style.setProperty('--acc2','#'+y);r.classList.add('game');if(STAGE.includes(id)){r.setAttribute('data-theme','dark');r.setAttribute('data-stage','')}}
  if(a&&id!=='beat'&&id!=='tempo'){const k=Object.keys(MU).find(k=>(' '+MU[k]+' ').includes(' '+id+' '))||'play';const go=()=>{Music.play(k);removeEventListener('pointerup',go);removeEventListener('keydown',go)};addEventListener('pointerup',go);addEventListener('keydown',go);document.addEventListener('visibilitychange',()=>document.hidden?Music.stop():Music.start())}
  surf(id);
  const st=document.querySelector('.stats');
  if(st){const prev=new Map();new MutationObserver(()=>{[...st.querySelectorAll('.stat')].forEach((el,i)=>{const b=el.querySelector('b');if(!b)return;const lab=(el.querySelector('span')||{}).textContent||'';const v=parseFloat(b.textContent.replace(/[^\d.-]/g,''));const o=prev.get(i);prev.set(i,{v,t:o?o.t:0});
      if(!o||isNaN(v)||isNaN(o.v)||v<=o.v||/タイム|時|距離|秒|速|km|燃料|ベスト|高さ|サイズ/.test(lab+b.textContent))return;const t=Date.now();if(t-o.t<160){return}prev.get(i).t=t;
      if(!calm()&&b.animate)b.animate([{transform:'scale(1)'},{transform:'scale(1.28)',color:'var(--acc,var(--blue))'},{transform:'scale(1)'}],{duration:280,easing:'cubic-bezier(.3,1.6,.5,1)'})})}).observe(st,{childList:true,subtree:true,characterData:true})}
  document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest('.board');if(b&&!Kit.sheetOpen()&&!b.hasAttribute('data-noring'))FX.ring(e.clientX,e.clientY,'rgba(255,255,255,.9)',30,.5);
    const c=e.target.closest&&e.target.closest('.ctl,.pill,.icon');if(c&&!c.disabled)Kit.tone(340,.03,'triangle',.035)},{passive:true})}
function init(){dress();if(inFrame)document.documentElement.classList.add('in-frame');readColors();
  const back=document.getElementById('back');if(back)back.addEventListener('click',()=>{fireHide();try{parent.postMessage('arcade:close','*')}catch(e){}});
  new MutationObserver(themeChanged).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  const mq=matchMedia('(prefers-color-scheme: dark)');mq.addEventListener&&mq.addEventListener('change',themeChanged);
  /* ホームのテーマ指定を引き継ぐ */
  try{const t=parent!==window&&parent.document.documentElement.getAttribute('data-theme');if(t&&!document.documentElement.hasAttribute('data-stage'))document.documentElement.setAttribute('data-theme',t)}catch(e){}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
