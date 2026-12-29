/*{"n":"Plump","g":"どうぶつ合体","d":"同じどうぶつをくっつけて、ひとまわり大きなどうぶつへ。山が線を越えたら終わり。","s":["得点","最大","連鎖"],"libs":["cute"],"css":".board{aspect-ratio:3/4.4}","c":[["shake","ゆする","あと 3 回"]]}*/
/* 箱の中へ玉を落とす。同じ玉が触れると、ひとつ上の玉になる。玉の動きは 2D の物理（円）で、見た目だけ立体 */
const {clamp:cl}=World,ORD='chick frog octopus penguin cat fox rabbit pig koala panda lion elephant'.split(' '),R=[.27,.37,.5,.62,.76,.92,1.08,1.27,1.46,1.68,1.93,2.2],W=3.3,H=8.4,TOP=7.6;
const NAME=ORD.map(k=>Cute.jp[k]);
World.run({id:'plump',title:'Plump',unit:'点',net:true,fixed:true,lead:'同じどうぶつがくっつくと、ひとまわり大きなどうぶつに。箱からあふれないように、ぞうを目指す。',
 help:[['ねらう','指を左右に動かして、離すと落ちる'],['合体','同じどうぶつが触れると、次のどうぶつへ。続けて起きると連鎖で得点が増える'],['ゆらす','「ゆする」で箱をゆらせる。3 回まで。大きな合体で回数が戻る'],['おわり','赤い線を 2 秒こえたままだと終わり']],
 stage:{toon:1,fov:30,shadow:9,exposure:1.28,hemiI:1.5,hemiG:'#ffd9c4',sky:['#ffd1e3','#fff3df']},
 make(K,A){const T=K.T,S=K.scene;let B=[],cur=0,nxt=1,x=0,cool=0,sc=0,ch=0,chT=0,mx=0,ov=0,shk=0,shT=0,shP=0,R0,id=0,dead=0;
  /* 舞台：木の箱と、うしろの部屋 */
  const add=(g,m,x,y,z,c=true)=>{const q=K.mesh(g,m,c,true);q.position.set(x,y,z);S.add(q);return q};
  const wood=K.std('#ffb866',.7),wood2=K.std('#f29a45',.7),wall=K.std('#ffe2ee',.95),fl=K.std('#ffcf9a',.9);
  add(new T.PlaneGeometry(40,30),wall,0,8,-6,false);const f=add(new T.PlaneGeometry(40,30),fl,0,-1.1,0,false);f.rotation.x=-Math.PI/2;
  for(let i=0;i<26;i++)add(new T.CircleGeometry(.34,20),K.std(i%2?'#ffd0e2':'#ffeef5',1),(i%7-3)*2.4+(Math.floor(i/7)%2)*1.2,1+Math.floor(i/7)*3.2,-5.98,false);
  const box=new T.Group();S.add(box);const bb=(w,h,d,x,y,z,m=wood)=>{const q=K.slab(w,d,h,.18,m,.08);q.position.set(x,y,z);box.add(q);return q};
  bb(W*2+1.1,.5,3.2,0,-.7,0,wood2);bb(.42,H-.2,2.6,-W-.32,-.2,0);bb(.42,H-.2,2.6,W+.32,-.2,0);const back=add(new T.PlaneGeometry(W*2+.4,H),K.std('#fff6e4',.95),0,H/2-.1,-1.25,false);box.add(back);back.receiveShadow=false;
  const gl=add(new T.PlaneGeometry(W*2+.2,H-.3),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.07,depthWrite:false}),0,H/2-.2,1.7,false);box.add(gl);
  const ln=add(new T.PlaneGeometry(W*2,.07),new T.MeshBasicMaterial({color:'#ff4a6a',transparent:true,opacity:.5}),0,TOP,1.3,false);box.add(ln);
  /* はしに置く小物 */for(const [k,x,z,s] of [['mushroom',-5.1,-1.5,1.5],['flower',5.2,-1.2,1.8],['gift',4.9,1.2,1.2],['duck',-4.9,1.3,1.2]]){const g=Cute.make(K,k,{s});g.position.set(x,-1.1,z);g.rotation.y=x>0?-.4:.4;S.add(g)}
  const cloud=new T.Group();for(const [x,y,s] of [[0,0,.62],[-.6,-.08,.44],[.6,-.08,.44],[.25,.22,.42],[-.28,.18,.4]]){const m=new T.Mesh(new T.SphereGeometry(s,16,12),K.std('#fff',1));m.position.set(x,y,0);cloud.add(m)}S.add(cloud);
  const guide=add(new T.PlaneGeometry(.05,1),new T.MeshBasicMaterial({color:'#ff9ab8',transparent:true,opacity:.55}),0,0,0,false);
  const pool=ORD.map(()=>[]);const get=k=>{const g=pool[k].pop()||Cute.face(K,ORD[k],{s:R[k]*.94,w:.03+.012/R[k]});g.visible=true;S.add(g);return g},free=(k,g)=>{g.visible=false;pool[k].push(g)};
  let hold=null,holdK=-1,nx=null,nxK=-1;const pick=()=>{const m=Math.min(4,1+Math.floor(mx/2.2));return Math.floor(R0()*(m+1))};
  const setHold=()=>{if(holdK!==cur){if(hold)free(holdK,hold);hold=get(cur);holdK=cur}if(nxK!==nxt){if(nx)free(nxK,nx);nx=get(nxt);nxK=nxt}};
  const drop=()=>{if(cool>0||dead)return;const X=cl(x,-W+R[cur],W-R[cur]);B.push({k:cur,x:X,y:H+.35,vx:0,vy:-1,a:0,w:0,id:++id,g:get(cur),t:0,sq:0,hit:0});cur=nxt;nxt=pick();cool=.5;Kit.tone(420,.06,'triangle',.05,-120);Kit.buzz(6)};
  const merge=(a,b)=>{const k=a.k;a.dead=b.dead=1;free(k,a.g);free(k,b.g);chT=1.1;ch++;const X=(a.x+b.x)/2,Y=(a.y+b.y)/2;const pt=(k+1)*(k+2)/2*2*Math.min(5,ch);sc+=pt;A.pop('+'+pt,X,Y,1.6,ch>1?'#ffd42e':'#ffffff',16+Math.min(14,k*1.5+ch*2));K.burst(X,Y,1,Cute.color(ORD[k]),10+k*2,3+k*.3);[0,4,7].forEach((n,i)=>Kit.tone(300*Math.pow(2,(k*1.5+n+Math.min(ch,6)*2)/12),.13,'triangle',.05,0,i*.035));Kit.buzz(12+k*3);
    if(k+1<ORD.length){const q={k:k+1,x:cl(X,-W+R[k+1],W-R[k+1]),y:Y,vx:(a.vx+b.vx)/2,vy:Math.max(0,(a.vy+b.vy)/2)+.6,a:0,w:(a.w+b.w)/2,id:++id,g:get(k+1),t:1,sq:.5,hit:1};B.push(q);if(k+1>mx){mx=k+1;A.big(NAME[mx]+'！','#ffe24a',1.1);if(mx>=6){Kit.confetti&&K.burst(X,Y,1,'#ffe24a',26,6)}}if(k+1>=6&&shk<3){shk++;A.toast&&0}for(const o of B){if(o===q||o.dead)continue;const dx=o.x-q.x,dy=o.y-q.y,d=Math.hypot(dx,dy)||1,r=R[k+1]*1.9;if(d<r+R[o.k]){const f=(1-d/(r+R[o.k]))*3.2;o.vx+=dx/d*f;o.vy+=dy/d*f}}}
    else{sc+=500;A.big('ぞうが旅立った！','#9be7ff',1.8);K.burst(X,Y,1,'#9be7ff',40,8)}};
  const sim=dt=>{const g=17,tilt=shT>0?Math.sin(shT*26)*12:0;for(const b of B){b.vy-=g*dt;b.vx+=tilt*dt;b.vx*=1-.35*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.a+=b.w*dt;b.t+=dt}
   for(let it=0;it<5;it++){for(let i=0;i<B.length;i++){const a=B[i];if(a.dead)continue;const ra=R[a.k];
     for(let j=i+1;j<B.length;j++){const b=B[j];if(b.dead||a.dead)continue;const rb=R[b.k],dx=b.x-a.x,dy=b.y-a.y,s=ra+rb;if(Math.abs(dx)>s||Math.abs(dy)>s)continue;const d2=dx*dx+dy*dy;if(d2>=s*s)continue;const d=Math.sqrt(d2)||.001,nx=dx/d,ny=dy/d,p=s-d;if(a.k===b.k&&d<s*.995){merge(a,b);continue}
       const ma=ra*ra,mb=rb*rb,ia=mb/(ma+mb),ib=1-ia,c=Math.max(0,p-.004)*.62;a.x-=nx*c*ia;a.y-=ny*c*ia;b.x+=nx*c*ib;b.y+=ny*c*ib;const rv=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny;if(rv<0){const e=rv<-2.2?.12:0,J=-(1+e)*rv;a.vx-=nx*J*ia;a.vy-=ny*J*ia;b.vx+=nx*J*ib;b.vy+=ny*J*ib;if(it===0&&rv<-2.5){a.sq=Math.max(a.sq,.2);b.sq=Math.max(b.sq,.2)}
         const tx=-ny,ty=nx,vt=(b.vx-a.vx)*tx+(b.vy-a.vy)*ty-(a.w*ra+b.w*rb),jt=cl(-vt*.3,-.25*Math.abs(J)-.02,.25*Math.abs(J)+.02);a.vx-=tx*jt*ia;a.vy-=ty*jt*ia;b.vx+=tx*jt*ib;b.vy+=ty*jt*ib;a.w-=jt*ia/ra*1.4;b.w-=jt*ib/rb*1.4}a.hit=b.hit=1}
     if(a.y<ra){a.y+=(ra-a.y)*.8;if(a.vy<0){if(a.vy<-3){a.sq=.3;if(it===0)Kit.tone(130-a.k*5,.06,'sine',.05)}a.vy*=-.1}a.vx+=(-a.w*ra-a.vx)*.1;a.w+=(-a.vx/ra-a.w)*.25;a.hit=1}
     if(a.x<-W+ra){a.x=-W+ra;if(a.vx<0)a.vx*=-.15}if(a.x>W-ra){a.x=W-ra;if(a.vx>0)a.vx*=-.15}}B=B.filter(b=>!b.dead)}
   for(const b of B){const v=Math.hypot(b.vx,b.vy);if(v<.12&&b.hit){b.vx*=.9;b.w*=.9}b.w*=1-1.2*dt}};
  const o={dbg:{auto(){if(cool<=0&&Math.random()<.2){let bx=0,bs=1e9;for(let i=0;i<15;i++){const X=cl(-W+R[cur]+(2*W-2*R[cur])*i/14,-W,W);let top=0,m=0;for(const b of B)if(Math.abs(b.x-X)<R[b.k]+R[cur]*.5){if(b.y>top){top=b.y;m=b.k===cur}}const s=top+(m?-6:0)+Math.random()*.6;if(s<bs){bs=s;bx=X}}x=bx;drop()}},get B(){return B},get sc(){return sc}},
   start(){for(const b of B)free(b.k,b.g);B=[];R0=A.net?Kit.rng('plump'+(Net.info&&Net.info.seed||0)):Math.random;sc=0;mx=0;ch=0;ov=0;shk=3;dead=0;cool=.3;x=0;cur=0;nxt=Math.floor(R0()*2);setHold();btn()},
   act(n,on){if(on&&n==='shake'&&shk>0&&shT<=0&&B.length){shk--;shT=.9;for(const b of B)b.vy+=2.4+Math.random()*2.5;K.shake(.3);Kit.noise(.3,.08);Kit.buzz(40);btn()}},
   key(k,on){if(!on)return;if(k===' '||k==='ArrowDown')drop()},
   down(t){aim(t)},move(t){aim(t)},up(t){aim(t);drop()},score:()=>sc,
   step(dt){const ax=A.axis()[0];if(ax)x=cl(x+ax*6*dt,-W,W);cool-=dt;if(shT>0)shT-=dt;if(chT>0&&(chT-=dt)<=0)ch=0;sim(dt/2);sim(dt/2);let hi=0;for(const b of B)if(b.t>1.2&&b.y+R[b.k]>TOP&&Math.abs(b.vy)<1.2)hi=1;ov=hi?ov+dt:Math.max(0,ov-dt*2);
     if(ov>2){dead=1;A.over({title:sc>4000?'お見事！':sc>1500?'いい合体！':'あふれちゃった',text:'いちばん大きかったのは「'+NAME[mx]+'」',score:sc,rows:[['得点',sc+' 点'],['最大',NAME[mx]]]})}},
   frame(dt,on){setHold();btn();const X=cl(x,-W+R[cur],W-R[cur]);cloud.position.x+=(X-cloud.position.x)*Math.min(1,dt*22);cloud.position.y=H+1.35+R[cur]*.4;hold.position.set(cloud.position.x,H+.35,0);hold.visible=cool<.25;hold.rotation.set(0,0,0);const pop=cl(1-cool/.25,0,1);hold.scale.setScalar(R[cur]*.94*(.5+.5*pop));nx.position.set(W+.05,H+2.3,0);nx.scale.setScalar(.42);nx.rotation.set(0,0,0);
     let y=0;for(const b of B)if(Math.abs(b.x-X)<R[b.k])y=Math.max(y,b.y+Math.sqrt(Math.max(0,R[b.k]**2-(b.x-X)**2)));guide.scale.y=Math.max(.01,H-y);guide.position.set(cloud.position.x,(H+y)/2,.1);guide.visible=on&&cool<=0;
     for(const b of B){b.sq=Math.max(0,b.sq-dt*2.6);const s=R[b.k]*.94,k=Math.sin(b.sq*12)*b.sq*.35,gr=b.t<1.15&&b.id&&b.t>=1?.6+.4*cl((b.t-1)/.15,0,1):1;b.g.position.set(b.x,b.y,0);b.g.rotation.z=b.a;b.g.scale.set(s*(1+k)*gr,s*(1-k)*gr,s*gr)}
     box.rotation.z=shT>0?Math.sin(shT*26)*.02:0;ln.material.opacity=ov>0?.5+.5*Math.abs(Math.sin(ov*9)):.4;ln.scale.y=ov>0?2:1;
     const as=K.cam.aspect||.7,D=Math.max(24.5,15.6/as);K.setCam(0,6.1,D,0,4.55,0);K.sunAt(0,3,0);A.stat(0,sc);A.stat(1,NAME[mx]);A.stat(2,ch>1?ch+' 連鎖':'－')},
   hud(c,w,h){const p=K.xyz(W+.05,H+2.3,0);A.text('つぎ',p[0],p[1]+30,12,'#fff');if(ov>.3)A.text(Math.max(0,2-ov).toFixed(1),w/2,h*.32,44,'#ff5a7a');
     /* 進化の順 */const n=ORD.length,s=Math.min(18,(w-24)/n);for(let i=0;i<n;i++){c.globalAlpha=i<=mx?1:.35;c.fillStyle=Cute.color(ORD[i]);c.beginPath();c.arc(w/2+(i-(n-1)/2)*s,h-12,s*(.24+.018*i),0,7);c.fill();c.strokeStyle='#3a2c3c';c.lineWidth=1.4;c.stroke()}c.globalAlpha=1}};
  const aim=t=>{const q=K.pick?ray(t.x,t.y):0;x=cl(q,-W,W)};const ray=(px,py)=>{const a=K.xyz(-W,H,0),b=K.xyz(W,H,0);return -W+(px-a[0])/(b[0]-a[0])*2*W};
  const btn=()=>{const b=document.getElementById('b_shake');if(b){const s=b.querySelector('small'),t='あと '+shk+' 回';if(s.textContent!==t)s.textContent=t;b.disabled=shk<1}};
  return o}});
