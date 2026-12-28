/* Arcade の一人用 3D ゲームの土台。kit.js・net.js・three.min.js・stage3d.js の後に読む。
   World.run({id, unit, lead, help, stage(Stage3D の設定), net, low, make(K, A) -> g, stages:{n, name(i), key}})
   g: start(i) 新しく始める / step(dt) 60 回/秒 / frame(dt, playing) 見た目を合わせる / hud(ctx,w,h) 重ねて描く
      down(t) move(t) up(t) 指（t: x,y,x0,y0,dx,dy,id） / key(k, on)
   A: stat(i, 文字) / hint(文字) / over({title, text, rows, score, stars, next}) / keys / stars() / state / toast */
(function(){
'use strict';
const W={};window.World=W;
W.run=G=>{
  const $=id=>document.getElementById(id),ID=G.id,board=$('board'),view=Kit.canvas($('cv')),ctx=view.ctx;$('cv').style.zIndex=1;$('cv').style.pointerEvents='none';
  let K=null,g=null,state='menu',acc=0,last=performance.now(),cur=0,shown={},hintT=0;
  const ST=G.stages,sk='arcade-'+ID+'-stars';let stars=[];try{stars=JSON.parse(Kit.store.get(sk,'[]'))||[]}catch(e){}
  /* 速さの手加減。すぐに終わってしまう間は少しゆっくり進め、続くようになったら元へ戻す。音楽に合わせるゲーム（G.fixed）と、みんなでの時は使わない */
  const PK='arcade-'+ID+'-pace',PM='arcade-'+ID+'-pmode';let pace=Math.max(.7,Math.min(1,+Kit.store.get(PK,1)||1)),pMode=Kit.store.get(PM,'a'),lived=0;
  const spd=()=>G.fixed||net()||pMode!=='a'?1:pace;
  const judge=o=>{if(G.fixed||net()||pMode!=='a'||o.stars>0)return'';const a=pace;if(lived<18)pace=Math.max(.7,pace-.1);else if(lived>45)pace=Math.min(1,pace+.1);pace=Math.round(pace*10)/10;Kit.store.set(PK,pace);return pace<a?'次は少しゆっくり進みます':pace>a?'次は少し速くなります':''};
  const paceUI=()=>G.fixed?'':'<div class="cap">速さ</div>'+Kit.seg(ID+'-pm',[['a','おまかせ'],['n','いつも同じ']],pMode,v=>{pMode=v;Kit.store.set(PM,v)});
  const open=()=>{let n=1;while(n<ST.n&&stars[n-1]>0)n++;return n};
  const net=()=>!!(window.Net&&Net.on&&Net.info&&Net.info.me>=0);
  const A={keys:{},get state(){return state},get stage(){return cur},get net(){return net()},view,ctx,
    stat(i,v){v=String(v);if(shown[i]!==v){shown[i]=v;$('s'+i).textContent=v}},
    hint(t,s=4){$('hint').textContent=t||'';hintT=t?s:0;$('hint').style.opacity=t?1:0},
    best:()=>Kit.best(ID),
    over(o){if(state!=='play')return;state='over';const pt=judge(o);const sc=Math.round(o.score||0);let rec=false;
      if(ST){const b=stars[cur]||0;if((o.stars||0)>b){stars[cur]=o.stars;Kit.store.set(sk,JSON.stringify(stars))}rec=Kit.best(ID,stars.reduce((a,x)=>a+(x||0),0))&&(o.stars||0)>0}else if(!net()||G.net)rec=Kit.best(ID,sc);
      if(net()){Net.score(sc,true);setTimeout(()=>{if(net())Net.waitRank()},700);return}
      setTimeout(()=>{if(state!=='over')return;const s3=ST?'<div class="w3s" aria-label="星 '+(o.stars||0)+' つ">'+[1,2,3].map(k=>'<i class="'+(k<=(o.stars||0)?'on':'')+'">★</i>').join('')+'</div>':'';
        const nx=ST&&o.stars&&cur+1<ST.n;Kit.sheet({title:o.title,text:o.text||'',body:s3+Kit.list((o.rows||[]).concat(ST?[]:[[rec?'自己ベスト更新':'ベスト',Kit.best(ID)+' '+(G.unit||''),rec]]).concat(pt?[['速さ',pt]]:[])),
          primary:nx?{label:'次へ',on:()=>go(cur+1)}:{label:'もう一度',on:()=>go(cur)},secondary:nx?{label:'もう一度',on:()=>go(cur)}:{label:'メニュー',on:menu}})},o.wait==null?700:o.wait)}};
  const st=document.createElement('style');st.textContent='.w3g{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin-bottom:16px}.w3g.wide{grid-template-columns:repeat(2,minmax(0,1fr))}.w3g button{height:58px;border:0;border-radius:14px;background:var(--card);color:var(--ink);font:800 18px var(--display);cursor:pointer;padding:4px;box-shadow:0 4px 0 light-dark(#d5d5df,#101014)}.w3g.wide button{font-size:15px}.w3g small{display:block;font:700 11px var(--font);letter-spacing:.08em;color:#e09b00}.w3g button[aria-pressed=true]{background:var(--ui);color:#fff}.w3g button[aria-pressed=true] small{color:#ffe08a}.w3g button:disabled{opacity:.38;box-shadow:none}.w3s{text-align:center;font-size:50px;line-height:1;margin:2px 0 16px}.w3s i{font-style:normal;color:var(--fill);margin:0 4px;display:inline-block}.w3s i.on{color:#ffb300;text-shadow:0 3px 0 #b97700;animation:w3p .5s backwards cubic-bezier(.3,1.7,.5,1)}.w3s i:nth-child(2){animation-delay:.18s}.w3s i:nth-child(3){animation-delay:.36s}@keyframes w3p{from{transform:scale(0) rotate(-60deg)}}';document.head.appendChild(st);
  if(!Stage3D.supported()||!window.THREE){Kit.sheet({title:'3D を表示できません',text:'このゲームには WebGL が必要です。ブラウザーを新しくするか、別の端末でお試しください。',primary:{label:'閉じる',on:()=>{}}});return}
  K=Stage3D.make(board,Object.assign({aw:1,ah:1,free:true,shadow:22},G.stage||{}));g=G.make(K,A);W.g=g;W.A=A;W.K=K;
  function go(i){Kit.hideSheet();cur=i||0;state='play';acc=0;lived=0;touch.clear();A.keys={};shown={};g.start(cur);Kit.tone(660,.06)}
  W.go=go;
  function menu(){state='menu';if(ST)cur=Math.min(cur,open()-1);const list=()=>ST?'<div class="cap">'+(ST.label||'ステージ')+'</div><div class="w3g'+(ST.name?' wide':'')+'">'+Array.from({length:ST.n},(_,i)=>'<button data-stg="'+i+'" aria-pressed="'+(i===cur)+'"'+(i<open()?'':' disabled')+'>'+(ST.name?ST.name(i):i+1)+'<small>'+('★'.repeat(stars[i]||0)||'・・・')+'</small></button>').join('')+'</div>':'';
    if(ST&&!menu.t){menu.t=1;cur=open()-1}
    Kit.sheet({title:G.title,text:G.lead,body:list()+Kit.list(G.help)+(ST?'':Kit.list([['ベスト',Kit.best(ID)+' '+(G.unit||'')]]))+paceUI()+Kit.soundRow(),primary:{label:'はじめる',on:()=>go(cur)}})}
  document.addEventListener('click',e=>{const b=e.target.closest('[data-stg]');if(!b)return;cur=+b.dataset.stg;for(const x of b.parentElement.children)x.setAttribute('aria-pressed',x===b);Kit.tone(520,.04)});
  function pause(){if(state==='play'&&!net()){state='pause';Kit.sheet({title:'一時停止',body:Kit.list(G.help)+Kit.soundRow(),primary:{label:'つづける',on:()=>{state='play'}},secondary:{label:'やめてメニューへ',on:menu}})}else if(state==='menu'||state==='over'&&!Kit.sheetOpen())menu()}
  $('pause').addEventListener('click',pause);Kit.onHide(()=>pause());
  /* シートの外を押して閉じたとき */
  setInterval(()=>{if(!Kit.sheetOpen()&&state==='pause')state='play'},400);
  const touch=new Map(),xy=e=>{const r=board.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
  board.addEventListener('pointerdown',e=>{if(Kit.sheetOpen()||e.target.closest('button'))return;e.preventDefault();if(state==='menu'){menu();return}if(state!=='play')return;try{board.setPointerCapture(e.pointerId)}catch(x){}const [x,y]=xy(e),t={id:e.pointerId,x,y,x0:x,y0:y,dx:0,dy:0};touch.set(e.pointerId,t);g.down&&g.down(t,touch)});
  board.addEventListener('pointermove',e=>{const t=touch.get(e.pointerId);if(!t||state!=='play')return;const [x,y]=xy(e);t.dx=x-t.x;t.dy=y-t.y;t.x=x;t.y=y;g.move&&g.move(t,touch)});
  const up=e=>{const t=touch.get(e.pointerId);if(!t)return;touch.delete(e.pointerId);if(state==='play')g.up&&g.up(t,touch)};board.addEventListener('pointerup',up);board.addEventListener('pointercancel',up);
  const nk=k=>({a:'ArrowLeft',d:'ArrowRight',w:'ArrowUp',s:'ArrowDown'}[k]||k);
  addEventListener('keydown',e=>{if(Kit.sheetOpen())return;const k=nk(e.key);if(/^Arrow| /.test(k))e.preventDefault();if(k==='Escape'||k==='p'){pause();return}if(state==='play'&&e.target.closest&&e.target.closest('button'))e.target.blur();if(!e.repeat){A.keys[k]=1;state==='play'&&g.key&&g.key(k,1)}});
  addEventListener('keyup',e=>{const k=nk(e.key);A.keys[k]=0;g.key&&g.key(k,0)});
  A.axis=()=>[(A.keys.ArrowRight?1:0)-(A.keys.ArrowLeft?1:0),(A.keys.ArrowDown?1:0)-(A.keys.ArrowUp?1:0)];
  /* 画面のボタン：data-act を押すと g.act(名前, 押したか) */
  const ctl=$('controls');if(ctl){ctl.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-act]');if(!b||b.disabled||state!=='play')return;e.preventDefault();g.act&&g.act(b.dataset.act,1)});for(const n of ['pointerup','pointercancel','pointerleave'])ctl.addEventListener(n,e=>{const b=e.target.closest&&e.target.closest('[data-act]');if(b)g.act&&g.act(b.dataset.act,0)});ctl.addEventListener('contextmenu',e=>e.preventDefault())}
  A.text=(t,x,y,sz,c='#fff',al='center')=>{ctx.save();ctx.font='900 '+sz+'px -apple-system,"Hiragino Sans",system-ui';ctx.textAlign=al;ctx.lineJoin='round';ctx.strokeStyle='rgba(10,12,26,.7)';ctx.lineWidth=sz*.18;ctx.strokeText(t,x,y);ctx.fillStyle=c;ctx.fillText(t,x,y);ctx.restore()};
  A.bar=(x,y,w,h,k,c)=>{ctx.fillStyle='rgba(10,12,26,.5)';ctx.beginPath();ctx.roundRect(x-2,y-2,w+4,h+4,h/2+2);ctx.fill();if(k>0){ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,Math.max(h,w*Math.min(1,k)),h,h/2);ctx.fill()}};
  /* 浮かぶ数字 */
  let fl=[];A.pop=(t,x,y,z,c='#ffe08a',sz=18)=>{fl.push({t,x,y,z,c,sz,l:0});if(fl.length>24)fl.shift()};
  let big=null;A.big=(t,c='#ffe08a',s=1.3)=>{big={t,c,l:0,s}};
  function loop(now){requestAnimationFrame(loop);const dt=Math.max(0,Math.min(.05,(now-last)/1000||0));last=now;if(document.hidden)return;
    try{if(state==='play'){acc+=dt*spd();let n=0;while(acc>=1/60&&n++<4&&state==='play'){acc-=1/60;lived+=1/60;g.step(1/60)}if(n>4)acc=0;if(net()&&g.score)Net.score(g.score())}
      if(state!=='pause')g.frame(dt,state==='play');K.render(state==='pause'?0:dt);
      ctx.clearRect(0,0,view.w,view.h);if(state!=='menu'){g.hud&&g.hud(ctx,view.w,view.h);
        fl=fl.filter(f=>(f.l+=dt)<.9);for(const f of fl){const p=K.xyz(f.x,f.y+f.l*1.4,f.z);if(p[2]){ctx.globalAlpha=Math.min(1,(.9-f.l)*3);A.text(f.t,p[0],p[1],f.sz*(1+Math.max(0,.15-f.l)*3),f.c)}}ctx.globalAlpha=1;
        if(big&&(big.l+=dt)<big.s){const k=1+Math.max(0,.16-big.l)*4;ctx.globalAlpha=Math.min(1,(big.s-big.l)*4);A.text(big.t,view.w/2,view.h*.3,Math.min(40,view.w*.9/[...big.t].reduce((a,c)=>a+(c.charCodeAt(0)<256?.6:1),0))*k,big.c);ctx.globalAlpha=1}}
      if(hintT>0&&state==='play'&&(hintT-=dt)<=0)$('hint').style.opacity=0}catch(e){console.error(e)}}
  g.start(0);menu();requestAnimationFrame(loop);
  if(G.net&&window.Net)Net.init({game:ID,title:G.title,min:2,max:8,mode:'score',unit:G.unit||'点',onStart(){go(0)}});
};
/* 小さな部品 */
W.clamp=(v,a,b)=>v<a?a:v>b?b:v;W.lerp=(a,b,k)=>a+(b-a)*k;
/* なめらかな乱数（地形用） */
W.noise=(x,z)=>{const f=(i,j)=>{let n=Math.imul(i,374761393)+Math.imul(j,668265263)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296},i=Math.floor(x),j=Math.floor(z);let u=x-i,v=z-j;u=u*u*(3-2*u);v=v*v*(3-2*v);const a=f(i,j),b=f(i+1,j),c=f(i,j+1),d=f(i+1,j+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v};
/* 奥（-z）へ続く地形。chunk ごとに作り直しながら進む。h(x,z) 高さ、cx(z) 横の中心、paint(色, x, z, 高さ, 上向き度)、built(番号, z0, z1) */
W.land=(K,{w,cols,len,rows,n,h,cx,paint,built,rough=.9,tex,alt=tex?null:'rock'})=>{const T=K.T,L=[],mat=K.photo(new T.MeshStandardMaterial({vertexColors:true,roughness:rough}),alt?'wild':tex||'snow',{alt:alt||null,amt:tex==='snow'?.6:.9,nrm:1.1,hue:.25}),c=new T.Color();
  for(let i=0;i<n;i++){const g=new T.BufferGeometry(),N=cols*rows*6;g.setAttribute('position',new T.BufferAttribute(new Float32Array(N*3),3));g.setAttribute('normal',new T.BufferAttribute(new Float32Array(N*3),3));g.setAttribute('color',new T.BufferAttribute(new Float32Array(N*3),3));const m=new T.Mesh(g,mat);m.receiveShadow=true;m.frustumCulled=false;K.scene.add(m);L.push({m,k:null})}
  const build=(o,k)=>{o.k=k;const z0=-k*len,P=o.m.geometry.attributes.position.array,Nn=o.m.geometry.attributes.normal.array,C=o.m.geometry.attributes.color.array,V=[];for(let r=0;r<=rows;r++){const z=z0-r*len/rows,x0=cx(z);for(let i=0;i<=cols;i++){const x=x0+(i/cols-.5)*w;const y=h(x,z),e=w/cols*.6,ax=h(x-e,z)-h(x+e,z),az=h(x,z-e)-h(x,z+e),l=Math.hypot(ax,2*e,az);V.push([x,y,z,ax/l,2*e/l,az/l])}}let q=0;
    const tri=(a,b,d)=>{const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;paint(c,(a[0]+b[0]+d[0])/3,(a[2]+b[2]+d[2])/3,(a[1]+b[1]+d[1])/3,ny);for(const p of [a,b,d]){P[q]=p[0];P[q+1]=p[1];P[q+2]=p[2];Nn[q]=p[3];Nn[q+1]=p[4];Nn[q+2]=p[5];C[q]=c.r;C[q+1]=c.g;C[q+2]=c.b;q+=3}};
    for(let r=0;r<rows;r++)for(let i=0;i<cols;i++){const a=V[r*(cols+1)+i],b=V[r*(cols+1)+i+1],d=V[(r+1)*(cols+1)+i],e=V[(r+1)*(cols+1)+i+1];if((r+i)%2){tri(a,b,d);tri(b,e,d)}else{tri(a,b,e);tri(a,e,d)}}
    for(const k2 of ['position','normal','color'])o.m.geometry.attributes[k2].needsUpdate=true;built&&built(k,z0,z0-len)};
  return{reset(){for(const o of L)o.k=null},update(z,back=1){const k0=Math.floor(-z/len)-back;for(let k=k0;k<k0+n;k++){const o=L[((k%n)+n)%n];if(o.k!==k)build(o,k)}}}};
/* 空を塗り替える */
W.sky=(K,cols,fog)=>{const o=K.scene.background;K.scene.background=K.tex(4,256,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);cols.forEach((c,i)=>g.addColorStop(i/(cols.length-1),c));x.fillStyle=g;x.fillRect(0,0,w,h)});o&&o.dispose&&o.dispose();if(fog&&K.scene.fog)K.scene.fog.color.set(fog);K.ownBg=K.scene.background;const k=K.guessSky(cols);if(K.glow<.55)K.env(k)};
/* 画面を押した所を中心にしたスティック。{x,y} は -1..1 */
W.stick=(A,Q=56)=>{const s={x:0,y:0,t:null,down(p){if(!s.t){s.t=p;return true}return false},move(p){if(p!==s.t)return;let dx=(p.x-p.x0)/Q,dy=(p.y-p.y0)/Q;const m=Math.hypot(dx,dy);if(m>1){dx/=m;dy/=m;if(m>1.4){p.x0=p.x-dx*Q*1.4;p.y0=p.y-dy*Q*1.4}}s.x=dx;s.y=dy},up(p){if(p===s.t){s.t=null;s.x=s.y=0}},reset(){s.t=null;s.x=s.y=0},get(){const a=A.axis();return a[0]||a[1]?a:[s.x,s.y]},draw(x){if(!s.t)return;x.save();x.globalAlpha=.5;x.strokeStyle='#fff';x.lineWidth=3;x.beginPath();x.arc(s.t.x0,s.t.y0,Q*.9,0,7);x.stroke();x.fillStyle='#fff';x.beginPath();x.arc(s.t.x0+s.x*Q*.75,s.t.y0+s.y*Q*.75,Q*.36,0,7);x.fill();x.restore()}};return s};
/* 同じ形をまとめて描く：set(i,x,y,z,sx,sy,sz,ry,色) */
W.many=(K,geo,mat,n,cast=true)=>{const T=K.T,m=new T.InstancedMesh(geo,mat,n);m.castShadow=cast;m.receiveShadow=true;m.frustumCulled=false;K.scene.add(m);const M=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),p=new T.Vector3(),s=new T.Vector3(),c=new T.Color();let top=0;
  return{m,begin(){top=0},add(x,y,z,sx=1,sy=sx,sz=sx,ry=0,col,rx=0,rz=0){if(top>=n)return;M.compose(p.set(x,y,z),q.setFromEuler(e.set(rx,ry,rz)),s.set(sx,sy,sz));m.setMatrixAt(top,M);if(col!=null)m.setColorAt(top,c.set(col));top++},end(){m.count=top;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true}}};
})();
