/* 1 本の道のり（坂・水路・谷・海）を 2〜4 人が同時に下るレースの共通エンジン。world / human / arena / versus の後に読む。
   位置は「道のりに沿った距離 s・横のずれ d・道からの高さ h」で持つ。
   ・自分の乗り物は、いつも自分の端末で動かす（指の動きがその場で効く）。結果だけをホストへ送る
   ・相手は、送られた時刻と速さから今の位置を見積もって描く。ぶつかりや命中は、受けた側の端末が決める
   ・後ろにいる人ほど少し速く、前の人のすぐ後ろは風よけになる。最後まで順位が動く
   Trail.course({segs:[[長さ, 曲がる角度(右が正), 下る高さ, 幅],...], bank, relief(s,d), kicks, seed}) → 道のり C
     C.L 長さ, C.at(s,d,h,o) 世界の位置, C.Y(s,d) 地面の高さ, C.k(s) 曲がり, C.w(s) 幅, C.pose(g,s,d,h,向き,o) 物を置く
   Trail.run({id,title,lead,help,tips, C, ui:'steer'|'pad'|'hold', action, me(p,i), step(p,I,dt,E), think(p,S,i,lv,rnd,m), hit(p,E),
     scene(K,V,C)->{make(i,色)->{g,update(v,p,dt,S)}, tick(S,dt,v)}, cam(v,p,S)->{back,up,ahead,look,fov,roll}, gauge(p), sfx, stage}) */
(function(){
'use strict';
const {cl,mix,sm}=Arena,U=Arena.ui,PI=Math.PI,PAD=70;
const X={cl,mix,sm,many:World.many,noise:World.noise};window.Trail=X;
/* ---------- 道のり ---------- */
const blur=(a,r)=>{const n=a.length,o=new Float32Array(n);let q=0;const g=i=>a[i<0?0:i>=n?n-1:i];for(let i=-r;i<=r;i++)q+=g(i);for(let i=0;i<n;i++){o[i]=q/(2*r+1);q+=g(i+r+1)-g(i-r)}return o};
X.course=({segs,w=7,bank=9,relief,kicks=[],soft=11,lift=0})=>{
  const L=Math.round(segs.reduce((a,s)=>a+s[0],0)),N=L+PAD*2+80;let k=new Float32Array(N),g=new Float32Array(N),W=new Float32Array(N);let i=0;const put=(n,kk,gg,ww)=>{for(let j=0;j<n&&i<N;j++,i++){k[i]=kk;g[i]=gg;W[i]=ww}};
  const g0=segs[0][2]/segs[0][0],e=segs[segs.length-1];put(PAD,0,g0*.4,segs[0][3]||w);for(const s of segs)put(Math.round(s[0]),s[1]*PI/180/s[0],s[2]/s[0],s[3]||w);put(N-i,0,e[2]/e[0]*.35,(e[3]||w)*1.25);
  k=blur(blur(k,soft),soft);g=blur(blur(g,soft),soft);W=blur(blur(W,8),8);
  const P=new Float32Array(N*3),Q=new Float32Array(N);let x=0,y=0,z=0,a=0;for(let j=0;j<N;j++){P[j*3]=x;P[j*3+1]=y;P[j*3+2]=z;Q[j]=a;a+=k[j];x+=Math.sin(a);z-=Math.cos(a);y-=g[j]}
  const y0=P[(PAD+L)*3+1];for(let j=0;j<N;j++)P[j*3+1]+=lift-y0*0;
  const bk=[];for(const q of kicks){for(let j=Math.floor((q.s-q.l)/10)-1;j<=Math.floor(q.s/10)+1;j++)(bk[j+20]=bk[j+20]||[]).push(q)}
  const lin=(A,s,m=1,o=0)=>{let f=s+PAD;f=f<0?0:f>N-1.001?N-1.001:f;const j=Math.floor(f),u=f-j;return A[j*m+o]+(A[(j+1)*m+o]-A[j*m+o])*u};
  const C={L,N,PAD,kicks,k:s=>lin(k,s),g:s=>lin(g,s),w:s=>lin(W,s),yaw:s=>lin(Q,s),cy:s=>lin(P,s,3,1),
    kick(s,d){const b=bk[Math.floor(s/10)+20];if(!b)return 0;let y=0;for(const q of b){const u=(s-q.s+q.l)/q.l;if(u>0&&u<=1){const e=q.w/2-Math.abs(d-q.d);if(e>0)y=Math.max(y,q.h*(q.flat?Math.min(1,u*q.flat):u*u)*Math.min(1,e*3))}}return y},
    Y(s,d){const c=lin(k,s)*bank,b=d*cl(c,-.55,.55);return lin(P,s,3,1)-b+(relief?relief(s,d,C):0)+C.kick(s,d)},
    at(s,d=0,h=0,o={}){const a=lin(Q,s),x=lin(P,s,3,0),z=lin(P,s,3,2);o.x=x+Math.cos(a)*d;o.z=z+Math.sin(a)*d;o.y=C.Y(s,d)+h;o.yaw=a;return o},
    /* 物を地面に沿わせて置く。head 右向きの角度、o.pitch / o.roll 足す傾き、o.air で地面に沿わせない */
    pose(q,s,d,h=0,head=0,o={}){const c=C.at(s,d,0,q.userData.c||(q.userData.c={}));let y=c.y+h;const e=.7,ca=Math.cos(head),sa=Math.sin(head);const yf=C.Y(s+ca*e,d+sa*e),yb=C.Y(s-ca*e,d-sa*e),yr=C.Y(s-sa*e,d+ca*e),yl=C.Y(s+sa*e,d-ca*e);let p=-Math.atan((yf-yb)/(2*e)),r=Math.atan((yl-yr)/(2*e));if(o.air!=null){p*=1-o.air;r*=1-o.air}
      q.rotation.order='YXZ';q.rotation.set(p+(o.pitch||0),PI-c.yaw-head,r+(o.roll||0));q.position.set(c.x,y,c.z);return c},
    /* 道ばたの地面をどこまで広げられるか：曲がりの内側と、折り返してきた別の道の手前で止める */
    ext(s,sd){if(!C._e){const n=Math.ceil(N/4),o={},Z=[];for(let i=0;i<n;i++)Z.push([P[i*12],P[i*12+2]]);const E=C._e=[new Float32Array(n),new Float32Array(n)];for(let i=0;i<n;i++)for(const q of [0,1]){const s=i*4-PAD,e=q?1:-1;let m=1e9;const kk=lin(k,s)*e;if(kk>0)m=.86/kk;let d=8;for(;d<96&&d<m;d+=4){C._x=1;const a=lin(Q,s),x=lin(P,s,3,0)+Math.cos(a)*d*e,z=lin(P,s,3,2)+Math.sin(a)*d*e;let hit=0;for(let j=0;j<n;){const g=Math.sqrt((Z[j][0]-x)**2+(Z[j][1]-z)**2)-d-3;if(g<0&&Math.abs(j-i)>11){hit=1;break}j+=g>9?Math.floor(g/4.2):1/* 離れている間は飛ばす */}if(hit)break}E[q][i]=Math.min(d-2,m)}
        for(const q of [0,1]){const a=Float32Array.from(E[q]);for(let i=0;i<n;i++)E[q][i]=Math.min(a[i],a[Math.max(0,i-1)]+4,a[Math.min(n-1,i+1)]+4)}}
      const i=cl(Math.floor((s+PAD)/4),0,C._e[0].length-1);return C._e[sd>0?1:0][i]},
    fit(s,d){return Math.sign(d)*Math.min(Math.abs(d),C.ext(s,d))}};
  return C};
/* 道のりに沿う帯。cross(s) 断面の横位置の列、paint(色,s,d,列の番号,上向き度) */
X.ribbon=(K,C,{cross,mat,paint,s0=-60,s1=C.L+110,step=2,chunk=40,off=0,yf,cast=false,fit=0,skirt=40})=>{const T=K.T,c=new T.Color(),out=[],yy=yf||((s,d)=>C.Y(s,d));const o={},e=.5;
  for(let a=s0;a<s1;a+=chunk*step){const n=Math.min(chunk,Math.ceil((s1-a)/step)),m=cross(a).length+(fit?2:0),P=[],N=[],Co=[],I=[];for(let i=0;i<=n;i++){const s=a+i*step;let D=cross(s);if(fit){D=D.map(d=>C.fit(s,d));D=[D[0],...D,D[D.length-1]]}const yw=C.yaw(s),cy=Math.cos(yw),sy=Math.sin(yw);D.forEach((d,j)=>{C.at(s,d,0,o);const y=yy(s,d,j)+off-(fit&&(j===0||j===m-1)?skirt:0);P.push(o.x,y,o.z);const ds=(yy(s+e,d,j)-yy(s-e,d,j))/(2*e),dd=(yy(s,d+e,j)-yy(s,d-e,j))/(2*e);let nx=-dd*cy-ds*sy,nz=-dd*sy+ds*cy,l=Math.hypot(nx,1,nz);N.push(nx/l,1/l,nz/l);if(paint){paint(c,s,d,fit?j-1:j,1/l);Co.push(c.r,c.g,c.b)}if(i<n&&j<m-1){const q=i*m+j;I.push(q,q+1,q+m,q+1,q+m+1,q+m)}})}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));if(paint)g.setAttribute('color',new T.Float32BufferAttribute(Co,3));g.setIndex(I);const q=new T.Mesh(g,mat);q.receiveShadow=true;q.castShadow=cast;K.scene.add(q);out.push(q)}return out};
/* 道のりに沿う管や柵（rail）。pts は {s,d,h} の関数 */
X.tube=(K,C,f,{r=.06,mat,s0=0,s1=C.L,step=3,seg=6,chunk=60}={})=>{const T=K.T,o={};for(let a=s0;a<s1;a+=chunk){const V=[];for(let s=a;s<=Math.min(s1,a+chunk)+.01;s+=step){const [d,h]=f(s);C.at(s,d,h,o);V.push(new T.Vector3(o.x,o.y,o.z))}if(V.length<2)continue;const m=K.mesh(new T.TubeGeometry(new T.CatmullRomCurve3(V),V.length*2,r,seg),mat);K.scene.add(m)}};
/* 同じ形を、動かさない物として道ばたへ一度に置く。L=[[s,d,h,sx,sy,sz,向き,色],...]。80 m ごとに分けて、見えない所は描かない */
X.place=(K,C,geo,mat,L,{cast=true,tilt=0,fit=0}={})=>{const T=K.T,B={};if(fit)L=L.filter(q=>Math.abs(q[1])<C.ext(q[0],q[1])-1.5);for(const q of L)(B[Math.floor(q[0]/90)]=B[Math.floor(q[0]/90)]||[]).push(q);const M=new T.Matrix4(),q4=new T.Quaternion(),e=new T.Euler(0,0,0,'YXZ'),p=new T.Vector3(),z=new T.Vector3(),c=new T.Color(),o={};
  for(const k in B){const l=B[k],m=new T.InstancedMesh(geo,mat,l.length);l.forEach((a,i)=>{C.at(a[0],a[1],0,o);const y=o.y+a[2];e.set(0,PI-o.yaw-(a[6]||0),0);if(tilt)e.set(-Math.atan(C.Y(a[0]+.5,a[1])-C.Y(a[0]-.5,a[1]))*tilt,e.y,0);M.compose(p.set(o.x,y,o.z),q4.setFromEuler(e),z.set(a[3]==null?1:a[3],a[4]==null?1:a[4],a[5]==null?1:a[5]));m.setMatrixAt(i,M);if(a[7]!=null)m.setColorAt(i,c.set(a[7]))});m.castShadow=cast;m.receiveShadow=true;m.computeBoundingSphere&&m.computeBoundingSphere();K.scene.add(m)}};
/* 写真の質感を重ねない、なめらかな面 */
X.flat=(K,c,r=.85,x)=>new K.T.MeshStandardMaterial(Object.assign({color:c,roughness:r},x));
/* 木：L=[[s,d,大きさ],...] */
X.trees=(K,C,L,{kind='pine',col='#4f7a60',trunk='#6b4a35',snow=0}={})=>{const T=K.T;L=L.filter(q=>Math.abs(q[1])<C.ext(q[0],q[1])-1.5);if(kind==='pine'){for(let k=0;k<3;k++)X.place(K,C,K.leaf('pine',1.7-k*.42,2.3,3),K.leafMat('pine',col),L.map(q=>[q[0],q[1],q[2]*(1.6+k*1.45),q[2],q[2],q[2],q[0]]));if(snow)X.place(K,C,K.leaf('pine',.9,1.1,2),X.flat(K,'#ffffff',.9,{side:T.DoubleSide}),L.map(q=>[q[0],q[1],q[2]*4.95,q[2]*.8,q[2],q[2]*.8,q[0]]),{cast:false})}
  else{X.place(K,C,K.leaf('oak',1.9,0,38),K.leafMat('oak',col),L.map(q=>[q[0],q[1],q[2]*3.6,q[2],q[2]*1.05,q[2],q[0]*7]));X.place(K,C,K.leaf('oak',1.25,0,26),K.leafMat('oak',col),L.map(q=>[q[0]+q[2]*.9,q[1]+q[2]*.7,q[2]*2.8,q[2],q[2],q[2],q[0]*5]))}
  X.place(K,C,new T.CylinderGeometry(.14,.24,3.4,8),K.std(trunk,.95),L.map(q=>[q[0],q[1],q[2]*1.2,q[2],q[2],q[2]]))};
/* 見物の人：L=[[s,d],...]。道の方を向く */
X.fans=(K,C,L)=>{const o={},P=L.map(([s,d])=>{C.at(s,d,0,o);const e=Math.sign(d)||1;return[o.x,o.y,o.z,Math.atan2(-Math.cos(o.yaw)*e,-Math.sin(o.yaw)*e),.94+((s*7.3)%1)*.13]});try{const F=Human.fans(K,P);let ex=0;K.ticks.push(dt=>{ex=Math.max(0,ex-dt);if(F.U&&F.U.uEx)F.U.uEx.value+=((ex>0?1:.12)-F.U.uEx.value)*Math.min(1,dt*4)});return{cheer(t=3){ex=t}}}catch(e){console.error(e);return{cheer(){}}}};
/* スタートとゴールの門 */
X.gate=(K,C,s,text,col=['#ff5a4a','#ffb02e'],{h=5,extra=1.2}={})=>{const T=K.T,w=C.w(s)+extra,g=new T.Group();for(const x of [-w,w]){const p=K.mesh(new T.CylinderGeometry(.16,.2,h+6,12),K.std('#f1f3f8',.4,.2));p.position.set(x,h/2-3,0);g.add(p)}
  const b=K.mesh(new T.BoxGeometry(w*2+1,1.3,.25),K.std('#fff',.55,0,{map:K.tex(1024,96,(x,W,H)=>{const q=x.createLinearGradient(0,0,W,0);col.forEach((c,i)=>q.addColorStop(i/(col.length-1),c));x.fillStyle=q;x.fillRect(0,0,W,H);for(let i=0;i<6;i++)for(let j=0;j<6;j++){x.fillStyle=(i+j)%2?'#fff':'#14141c';x.fillRect(i*16,j*16,16,16);x.fillRect(W-96+i*16,j*16,16,16)}x.fillStyle='#fff';x.font='900 64px "Avenir Next Condensed","Arial Narrow",system-ui';x.textAlign='center';x.save();x.translate(W/2,72);x.scale(-1,1);x.scale(-1,1);x.fillText(text,0,0);x.restore()})}));b.position.y=h;b.rotation.y=PI;g.add(b);C.pose(g,s,0,0,0,{air:1});K.scene.add(g);
  const ln=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshStandardMaterial({map:K.tex(256,32,x=>{for(let i=0;i<32;i++)for(let j=0;j<4;j++){x.fillStyle=(i+j)%2?'#fff':'#16161c';x.fillRect(i*8,j*8,8,8)}}),roughness:.8,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));ln.rotation.x=-PI/2;ln.scale.set(C.w(s)*2,1.6,1);const lg=new T.Group();lg.add(ln);C.pose(lg,s,0,.05);K.scene.add(lg);return g};

/* 小さな部品を 1 つの形にまとめる。L=[[形,Matrix4,色]] */
X.merge=(K,L)=>{const T=K.T,P=[],N=[],C=[],v=new T.Vector3(),c=new T.Color(),n3=new T.Matrix3();for(const [g0,m,col] of L){const g=g0.index?g0.toNonIndexed():g0,p=g.attributes.position,n=g.attributes.normal;c.set(col);n3.getNormalMatrix(m);for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m);P.push(v.x,v.y,v.z);v.fromBufferAttribute(n,i).applyMatrix3(n3).normalize();N.push(v.x,v.y,v.z);C.push(c.r,c.g,c.b)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));return g};

/* ---------- 地面の上を滑る・走る動き ----------
   o: turn 曲がる速さ, amax 最大の向き, back 戻る力, out 曲がり道で外へ流れる割合(0..1), g 重力, slope 坂で速くなる割合, top 平地の最高速, acc 加速, fric 抵抗, air 空中の舵, hop 跳ぶ速さ */
X.ride=(p,sx,dt,E,o)=>{const C=E.C,k=C.k(p.s),G=o.g||16;const gr=p.g;
  const tr=(o.turn||2.4)*(gr?1:(o.air==null?.35:o.air));p.a+=(sx*tr-(gr?p.a*(Math.abs(sx)<.12?(o.back||3):(o.back||3)*.45):0))*dt;
  const v=p.v,fs=v*Math.cos(p.a)/Math.max(.35,1-k*p.d);p.a-=k*fs*dt*(gr?(o.out==null?.45:o.out):1);p.a=cl(p.a,-(o.amax||.9),o.amax||.9);
  const s0=p.s;p.s+=fs*dt;p.d+=(v*Math.sin(p.a)+(p.vd||0))*dt;p.vd=(p.vd||0)*Math.exp(-dt*(gr?5:1.5));
  const ys=C.Y(p.s,p.d);p.vy=p.vy||0;p.land=0;
  if(gr){const sl=(ys-p.y)/Math.max(.001,dt),ny=p.y+p.vy*dt-G*dt*dt*.5;if(p.jq>0){p.jq=0;p.g=0;p.vy=Math.max(p.vy,sl*.8)+(o.hop||6);p.y+=p.vy*dt;p.at=0}
    else if(ny>ys+.05&&v>7&&p.vy-sl>(o.stick||1.6)){p.g=0;p.vy=p.vy*(o.pop||1)-G*dt;p.y=ny;p.at=0}
    else{p.vy+=(sl-p.vy)*Math.min(1,dt*30);p.y=ys;const sn=-sl/Math.max(4,v);p.v+=sn*G*(o.slope==null?.55:o.slope)*dt}}
  else{p.at=(p.at||0)+dt;p.vy-=G*dt;p.y+=p.vy*dt;if(p.y<=ys){const im=(C.Y(p.s+.5,p.d)-C.Y(p.s-.5,p.d))*fs-p.vy;p.y=ys;p.g=1;p.vy=(C.Y(p.s+.5,p.d)-C.Y(p.s-.5,p.d))*fs;p.land=Math.max(.01,im)}}
  if(p.jq>0)p.jq-=dt;
  const top=(o.top||22)*E.help*(p.bo>0?(o.boost||1.3):1);if(p.g){const a=p.v<top?(o.acc||.9)*(p.bo>0?2.6:1):(o.fric||.45);p.v+=(top-p.v)*Math.min(1,a*dt)}p.v=Math.max(o.min==null?2:o.min,p.v);p.h=Math.max(0,p.y-ys);p.ds=p.s-s0;return p};
/* 道の端。wall なら跳ね返り、そうでなければ減速して中へ戻す */
X.edge=(p,dt,E,{pad=.6,wall=0,slow=.5}={})=>{const w=E.C.w(p.s)-pad,o=Math.abs(p.d)-w;if(o<=0)return 0;const q=Math.sign(p.d);if(wall){p.d=q*w;if(p.a*q>0){const f=Math.abs(Math.sin(p.a))*p.v;p.a*=-.35;if(f>3){p.v*=1-Math.min(.35,f*.02);E.fx('bump')}}p.vd=-q*Math.abs(p.vd||0)*.4;return o}
  p.v-=p.v*slow*Math.min(1,o)*dt*1.6;p.d-=q*Math.min(o,o*dt*2.2);if(p.a*q>0)p.a-=p.a*dt*4;return o};

/* 道の上の物。L=[{s,d,...}] を近い所だけ調べる */
X.items=L=>{const B={};for(const q of L)(B[Math.floor(q.s/16)]=B[Math.floor(q.s/16)]||[]).push(q);L.near=(s,f,n=1)=>{const k=Math.floor(s/16);for(let i=k-1;i<=k+n;i++)for(const q of B[i]||[])if(f(q)===true)return q;return null};return L};
/* コンピューターの運転：先を見て、よける物から離れ、欲しい物へ寄る */
X.drive=(p,m,lv,rnd,C,{bad=[],good=[],turn=2.4,out=.45,r=1.2,pad=1}={})=>{m.w1=(m.w1||0)-1/60;if(m.w1<=0){m.w1=1+rnd()*2.2;m.td=(rnd()*2-1)*(C.w(p.s)-1.4)*.8;m.er=(rnd()-.5)*[2.2,1.1,.4][lv];m.mis=rnd()<[.3,.12,.03][lv]}
  m.w2=(m.w2||0)-1/60;if(m.w2<=0){m.w2=.12;const w=C.w(p.s+12)-pad,la=8+p.v*1.05;let b=-1e9,bd=0;for(let i=-6;i<=6;i++){const d=i/6*w;let q=-Math.abs(d-m.td)*.14-Math.abs(d-p.d)*.16;for(const L of bad)L.near(p.s,o=>{const ds=o.s-p.s;if(ds>-1&&ds<la&&!m.mis){const e=Math.abs((o.dt?o.dt(m.t||0):o.d)-d)-(o.r||r);if(e<.5)q-=(7+(.5-e)*2)*(1-ds/la*.55)}},3);for(const L of good)L.near(p.s,o=>{const ds=o.s-p.s;if(ds>2&&ds<la&&Math.abs(o.d-d)<1)q+=2.2},3);if(q>b){b=q;bd=d}}m.gd=bd+m.er*.5}
  const k=C.k(p.s+4),wa=Math.atan2(m.gd-p.d,9+p.v*.35);return cl((wa-(p.a||0))*2.6+k*p.v*out/turn,-1,1)};

/* ---------- 指 ---------- */
const flip=t=>t.w?-1:1;
const mkUI=(kind,action,o={})=>{const two=kind==='pad';const Qf=t=>Math.min(t.W,420)*(o.q||.17);
  const press=I=>{I.pt=performance.now()};const fk=(I,n)=>{I.f=(((I.f||0)>>3)+1<<3)|n};
  return{action,touch:{down(t,I){t.bx=t.x;t.by=t.y;t.fy=t.y;t.fx=t.x;t.ft=performance.now();t.fl=0;I.p=1;I.x=I.y=0;press(I)},
    move(t,I){const n=performance.now(),Q=Qf(t),f=flip(t);let dx=(t.x-t.bx)/Q;const m=two?1:1.12;if(Math.abs(dx)>m){t.bx=t.x-Math.sign(dx)*Q*m;dx=Math.sign(dx)*m}I.x=cl(dx,-1,1)*f;if(two){let dy=(t.y-t.by)/Q;if(Math.abs(dy)>1){t.by=t.y-Math.sign(dy)*Q;dy=Math.sign(dy)}I.y=cl(dy,-1,1)*f}
      if(!two){if(n-t.ft>170){if(Math.abs(t.y-t.fy)<9)t.fl=0;t.fy=t.y;t.fx=t.x;t.ft=n}const dy=(t.y-t.fy)*f;if(!t.fl&&Math.abs(dy)>24&&Math.abs(dy)>Math.abs(t.x-t.fx)*1.1){t.fl=1;fk(I,dy<0?1:2);t.fy=t.y}}},
    up(t,I){I.x=0;I.y=0;I.p=0},
    draw(c,t){const Q=Qf(t);c.save();c.strokeStyle='#fff';c.fillStyle='#fff';c.globalAlpha=.28;c.lineWidth=2;if(kind!=='hold'){c.beginPath();if(two)c.arc(t.bx,t.by,Q,0,7);else c.roundRect(t.bx-Q*1.12-14,t.y-14,Q*2.24+28,28,14);c.stroke()}c.globalAlpha=.55;c.beginPath();c.arc(t.x,t.y,13,0,7);c.fill();c.restore()}},
    keys(k,on,I){k={a:'ArrowLeft',d:'ArrowRight',w:'ArrowUp',s:'ArrowDown'}[k]||k;const q=I.q||(I.q={});if(on&&/^Arrow| /.test(k))press(I);if(!/^Arrow/.test(k)){if(k===' '&&kind==='hold'&&!action){I.p=on;return true}return false}q[k]=on;I.x=(q.ArrowRight?1:0)-(q.ArrowLeft?1:0);if(two)I.y=(q.ArrowDown?1:0)-(q.ArrowUp?1:0);else if(on&&k==='ArrowUp')fk(I,1);else if(on&&k==='ArrowDown')fk(I,2);if(kind==='hold')I.p=q.ArrowUp||q.ArrowDown||q.ArrowRight?1:0;return true}}};

/* ---------- 進行 ---------- */
X.run=G=>{const C=G.C,ID=G.id,api=()=>window['__'+ID]||{};let D=[],mid=-1,shots=[],acc=0,own=null,seen=+Kit.store.get('arcade-'+ID+'-runs',0)||0;const lens=G.size||[2,1.1];
  const fresh=S=>{if(S.mid===mid&&D.length===S.p.length)return;mid=S.mid;D=S.p.map(()=>({c:null,f:null,v:null,t:0,go:0,sc:0,say:'',sT:0,dr:0,rs:0,mem:{}}));shots=[];acc=0;own=null};
  const mineIs=(S,i)=>{const a=api();return a.online?i===a.me:i===0||a.local&&i===1};
  const sfx=(n,i)=>{const f=G.sfx&&G.sfx[n];if(f)f()};
  const bestHuman=S=>{let b=-99;S.p.forEach((p,i)=>{if(!D[i].cpu)b=Math.max(b,p.s)});return b};
  function env(S,i,I){const p=S.p[i],m=D[i],lv=S.lv==null?1:S.lv;let lead=-99;for(const q of S.p)lead=Math.max(lead,q.s);m.cpu=!!(I&&I.cpu);
    let help=1;if(m.cpu){const gap=p.s-bestHuman(S);help=[.84,.935,.985][lv]*(G.ck?G.ck[lv]:1)*(1+cl(-gap*.0013,-.07,.06));if(lv===0&&gap>14)help*=.9;help*=1+Math.sin(m.t*.35+i*2.1)*.022}else help=1+cl((lead-p.s)*.0012,0,.08);
    let dr=0;if(G.draft!==0)for(let j=0;j<S.p.length;j++){if(j===i)continue;const q=S.p[j],ds=q.s-p.s;if(ds>2&&ds<17&&Math.abs(q.d-p.d)<1.7&&Math.abs((q.h||0)-(p.h||0))<2.2&&!q.fn)dr=1}
    m.dr=dr?Math.min(1.6,m.dr+1/60):Math.max(0,m.dr-1/30);if(m.dr>.35)help*=1.055;
    const mine=mineIs(S,i);return{S,C,i,m,help,draft:m.dr>.35,cpu:m.cpu,mine,lv,lead,t:m.t,
      say(t,c='#fff',d=.9){m.say=t;m.sc2=c;m.sT=d},fx(n){if(mine)sfx(n)},boost(d){p.bo=Math.max(p.bo||0,d)},buzz(n){if(mine)Kit.buzz(n)},
      throw(){let to=-1,b=70;S.p.forEach((q,j)=>{const ds=q.s-p.s;if(j!==i&&ds>1.5&&ds<b&&!q.fn){b=ds;to=j}});p.sc=(p.sc||0)+1;p.to=to;p.sd=to>=0?S.p[to].d+cl(Math.sin(S.p[to].a||0)*S.p[to].v*.35,-1.4,1.4):p.d;return to}}}
  function sim(S,i,I,dt){const p=S.p[i],m=D[i];m.t+=dt;if(m.sT>0)m.sT-=dt;const E=env(S,i,I);
    if(m.c==null)m.c=I.c||0;if(m.f==null)m.f=I.f||0;E.act=(I.c||0)!==m.c;m.c=I.c||0;E.hold=!!I.a;E.fl=(I.f||0)!==m.f?(I.f&7):0;m.f=I.f||0;E.down=!!I.p||!!I.a;E.pr=(I.p||I.a)&&!m.pd;m.pd=I.p||I.a;
    if(!m.rs){if(!m.go)m.go=performance.now();if(m.cpu){m.rs=1;if(Math.random()<[.1,.3,.55][E.lv])E.boost(.9)}else if(m.t>.3){m.rs=1;const q=Math.abs((I.pt||(E.mine?(api().myIn||{}).pt:0)||0)-m.go);if(q<270&&!G.noRocket){E.boost(1.1);E.say('ロケットスタート！','#ffd23a',1.2);E.fx('boost')}}}
    if(p.bo>0)p.bo-=dt;const x=p.fn?{x:G.C&&p.g!==undefined?cl(-p.a*2-p.d*.12,-1,1):0,y:0}:I;if(p.fn){E.act=E.fl=E.hold=E.down=E.pr=0;E.help=.55;E.done=1}
    G.step(p,x,dt,E);p.t=m.t;
    /* 体のぶつかり：重なりの半分だけ自分がよける。横の勢いはもらう */if(G.bump!==0)for(let j=0;j<S.p.length;j++){if(j===i)continue;const q=S.p[j],ds=q.s-p.s,dd=q.d-p.d,wd=G.bw||lens[1];if(Math.abs(ds)<lens[0]&&Math.abs(dd)<wd&&Math.abs((q.h||0)-(p.h||0))<1.3){const sd=dd>=0?1:-1,ov=wd-Math.abs(dd);p.d-=sd*ov*.5;const push=((q.vd||0)+Math.sin(q.a||0)*q.v)-((p.vd||0)+Math.sin(p.a||0)*p.v);if(push*sd<0)p.vd=(p.vd||0)+cl(push*(G.shove||.9),-9,9);if(p.a*sd>0)p.a*=.6;if(ds>0&&Math.abs(dd)<wd*.6)p.v=Math.min(p.v,q.v*1.01+.4);if(!(m.bt>m.t)){m.bt=m.t+.35;if(Math.abs(push)>1.5)E.fx('bump')}}}
    if(!p.fn&&p.s>=C.L){p.fn=Math.max(.01,m.t-(p.s-C.L)/Math.max(4,p.v));if(E.mine){sfx('goal');if(!m.cpu&&!api().local){const k='arcade-'+ID+'-time',b=+Kit.store.get(k,0);if(!b||p.fn<b){Kit.store.set(k,p.fn.toFixed(2));m.rec=1}m.best=b;Kit.store.set('arcade-'+ID+'-runs',++seen)}}}}
  function shotStep(S,dt){S.p.forEach((p,i)=>{const m=D[i];if((p.sc||0)>m.sc){m.sc=p.sc;shots.push({by:i,to:p.to,d:p.sd,t:0,s0:p.s,d0:p.d});const a=api();if(mineIs(S,i)||p.to>=0&&mineIs(S,p.to))sfx('throw')}});
    const T=G.shotT||.85;for(let k=shots.length-1;k>=0;k--){const o=shots[k];o.t+=dt;if(o.t<T)continue;shots.splice(k,1);if(o.to<0)continue;const q=S.p[o.to],m=D[o.to],a=api();const here=!a.online||o.to===a.me||a.online&&a.S===S&&m.cpu;if(!here||q.fn)continue;const E=env(S,o.to,{cpu:m.cpu});if(Math.abs(q.d-o.d)<(G.aim||1.25)&&(G.shotH||(q.h||0)<1.6)){G.hit&&G.hit(q,E,o)}else{E.say('よけた！','#7dffb0',.8)}}}
  function remote(S,i,b,dt){const p=S.p[i];if(!b||b.m!==S.mid)return;const m=D[i],lag=cl(S.t-b.t,0,.5);for(const k in b)if(k!=='s'&&k!=='d'&&k!=='m')p[k]=b[k];const s=b.s+(b.fn?0:b.v*lag);p.s+=b.v*dt;const e=s-p.s;p.s+=Math.abs(e)>14?e:e*Math.min(1,dt*7);p.d+=(b.d+cl((b.vd||0)+Math.sin(b.a||0)*b.v,-9,9)*Math.min(lag,.2)-p.d)*Math.min(1,dt*12);m.t=S.t}
  function rank(S){const f=p=>p.fn?1e6-p.fn:p.s;const R=S.p.map((_,i)=>i).sort((a,b)=>f(S.p[b])-f(S.p[a]));R.forEach((i,k)=>S.p[i].rk=k+1);return R}
  let look=null;const V=[];
  Versus.run(Object.assign({id:ID,title:G.title,min:2,max:4,cpuDef:3,cpuFill:true,lead:G.lead,help:G.help.concat([['スタート','カウントが 0 になる瞬間に押すと、ロケットスタート'],['後ろにつく','前の人のすぐ後ろは風よけになり、少し速い']].slice(G.noRocket?1:0,G.draft===0?1:2)),ui:mkUI(G.ui||'steer',G.action,G.uiO),
    init(n,o,rnd){const S={p:[],t:0,lv:o.lv,eT:0,done:0,seed:Math.floor(rnd()*1e6)};for(let i=0;i<n;i++){const p={s:-2-(i%2)*1.2,d:(i-(n-1)/2)*Math.min(3.4,(C.w(0)*2-2)/n),h:0,v:0,a:0,vd:0,y:0,vy:0,g:1,bo:0,fn:0,rk:i+1,sc:0};p.y=C.Y(p.s,p.d);G.me&&G.me(p,i,S);S.p.push(p)}return S},
    step(S,ins,dt,fx){fresh(S);S.t+=dt;const a=api();S.p.forEach((p,i)=>{const I=ins[i]||{};if(a.online&&i!==a.me&&!I.cpu)remote(S,i,I.b,dt);else sim(S,i,I,dt)});shotStep(S,dt);const R=rank(S);S.rank=R;
      const hu=S.p.filter((p,i)=>!D[i].cpu),f=S.p.filter(p=>p.fn);if(f.length){const hd=hu.every(p=>p.fn);S.eT+=dt*(hd?1:1);if(hd&&(hu.length===S.p.length||S.eT>.1)){S.hT=(S.hT||0)+dt;if(S.hT>2.6)S.done=1}if(S.eT>(G.wait||18)&&hu.some(p=>p.fn)||S.eT>40)S.done=1}if(S.t>(G.limit||200))S.done=1},
    predict(Dv,me,I,dt){fresh(Dv);if(!own){own=JSON.parse(JSON.stringify(Dv.p[me]))}Dv.p[me]=own;acc=Math.min(.1,acc+dt);while(acc>=1/60){acc-=1/60;const a=api().myIn;sim(Dv,me,a,1/60);shotStep(Dv,1/60)}
      const b={m:Dv.mid};for(const k in own){const v=own[k];b[k]=typeof v==='number'&&!Number.isInteger(v)?Math.round(v*1000)/1000:v}const mi=api().myIn;mi.b=b;rank(Dv);Net.input({k:mi.k,x:0,y:0,a:0,c:mi.c,b})},
    cpu(S,i,lv,rnd){fresh(S);const m=D[i];m.cpu=true;const r=Object.assign({x:0,y:0,a:0,p:0,c:m.mem.c||0,f:m.mem.f||0},G.think(S.p[i],S,i,lv,rnd,m.mem,m)||{});r.cpu=1;if(m.mem.act){m.mem.act=0;m.mem.c=(m.mem.c||0)+1;r.c=m.mem.c}if(m.mem.fl){m.mem.f=(((m.mem.f||0)>>3)+1<<3)|m.mem.fl;m.mem.fl=0;r.f=m.mem.f}return r},
    stage:Object.assign({free:true,shadow:17,far:1000,near:.25,fov:55,lawn:0,noFloor:1},G.stage),
    scene(K,V0){const T=K.T,Z=look=G.scene(K,V0,C),M=[],rg=[{},{}];X.K=K;const ball=G.shot?G.shot(K):null,BL=[];let vm=-1;
      const cams=(S,i,q,rollAdd,dt)=>{const v=V[i],p=S.p[i];if(!v||!p)return;const o=Object.assign({back:6.2,up:3,ahead:9,look:.6,fov:52,roll:0,dk:.86,ak:.3},G.cam?G.cam(v,p,S,K):{});if(p.fn){const k=sm(cl((D[i].t-p.fn)/1.4,0,1));o.ang=k*PI*.86;o.up=mix(o.up,2.1,k);o.back=mix(o.back,5,k);o.ahead=mix(o.ahead,0,k)}
        const c=C.at(v.s,v.d*o.dk,0,q.c||(q.c={}));let yw=C.yaw(v.s+5)+(p.a||0)*o.ak;if(o.wp){c.x=o.wp[0];c.y=o.wp[1];c.z=o.wp[2];if(o.wp[3]!=null)yw=o.wp[3]}if(q.yaw==null||S.mid!==q.m||Math.abs(v.s-q.s)>25){q.yaw=yw;q.y=c.y+v.h;q.b=o.back;q.f=0;q.m=S.mid;q.r=0}q.s=v.s;let dy=yw-q.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));q.yaw+=dy*Math.min(1,dt*7);const gy=o.y!=null?o.y:c.y+(v.h||0)*(o.hk==null?.75:o.hk);q.y+=(gy-q.y)*Math.min(1,dt*(o.yk||11));q.b+=(o.back-q.b)*Math.min(1,dt*4);q.r+=(o.roll-q.r)*Math.min(1,dt*7);
        const A=q.yaw+(o.ang||0),fx=Math.sin(A),fz=-Math.cos(A);const ca=C.at(v.s+o.ahead,v.d*o.dk*.55,0,q.e||(q.e={}));const w=o.w!=null?o.w:.5;let lx=mix(c.x+fx*o.ahead,ca.x,w),lz=mix(c.z+fz*o.ahead,ca.z,w),ly=q.y+o.look+(ca.y-c.y)*w*(p.fn?0:1);if(o.ly!=null)ly=o.ly;
        const a=K.cam.aspect||.6,fv=o.fov+(p.bo>0?9:0),want=a<1?Math.min(96,2*Math.atan(Math.tan(fv*PI/360)*Math.min(1.7,Math.pow(1/a,.75)))*180/PI):fv;q.f=q.f?q.f+(want-q.f)*Math.min(1,dt*5):want;K.cam.fov=q.f;K.cam.updateProjectionMatrix();
        let px=c.x-fx*q.b,py=q.y+o.up,pz=c.z-fz*q.b;if(!o.free&&!o.wp){const g=C.at(v.s-q.b,v.d*o.dk,0,q.g||(q.g={}));if(!o.ang){let nd=g.y+1.1;/* 坂や台が自分を隠さない高さまで上げる */const y1=c.y+(v.h||0)+.7;for(const u of [.3,.5,.7]){const e=C.at(v.s-q.b*u,v.d*o.dk,0,q.g);nd=Math.max(nd,(e.y+.35-y1*(1-u))/u)}const up=Math.min(4.5,Math.max(0,nd-py));q.u=(q.u||0)+(up-(q.u||0))*Math.min(1,dt*(up>(q.u||0)?16:5));py=Math.max(py+q.u,g.y+1.1)}}K.setCam(px,py,pz,lx,ly,lz,q.r+rollAdd);/* カメラのすぐ前をふさぐ相手は描かない */M.forEach((e,j)=>{if(S.p[j])e.g.visible=j===i||Math.hypot(e.g.position.x-px,e.g.position.y-py,e.g.position.z-pz)>(G.hide||2.6)});K.sunAt(c.x+fx*7,c.y,c.z+fz*7)};
      return(S,me,dt,names,local)=>{fresh(S);while(M.length<S.p.length){const i=M.length;M.push(Z.make(i,V0.COLORS[i]));V.push(null)}if(vm!==S.mid){vm=S.mid;V.length=0;M.forEach(()=>V.push(null));Z.reset&&Z.reset(S)}
        const live=S.ph==='play'||S.ph==='end';S.p.forEach((p,i)=>{let v=V[i];if(!v)v=V[i]={s:p.s,d:p.d,h:p.h||0,a:p.a||0};const d=mineIs(S,i)||!api().online&&1;const k=d?1:Math.min(1,dt*9);if(!d&&live&&!p.fn)v.s+=p.v*dt;v.s+=(p.s-v.s)*(d?1:Math.min(1,dt*5));if(Math.abs(p.s-v.s)>20)v.s=p.s;v.d+=(p.d-v.d)*k;v.h+=((p.h||0)-v.h)*k;v.a+=((p.a||0)-v.a)*k;v.me=mineIs(S,i);v.m=D[i]});
        M.forEach((o,i)=>{o.g.visible=!!S.p[i];if(S.p[i])o.update(V[i],S.p[i],dt,S,i)});
        if(ball){const T1=G.shotT||.85;while(BL.length<shots.length)BL.push(ball());BL.forEach((b,k)=>{const o=shots[k];b.visible=!!o;if(!o)return;const u=cl(o.t/T1,0,1),q=o.to>=0?S.p[o.to]:null,v=o.to>=0?V[o.to]:null,s=q?mix(o.s0+o.t*S.p[o.by].v,v.s,u):o.s0+o.t*46,d=mix(o.d0,o.d,u);const c=C.at(s,d,G.shotH?0:1.1+Math.sin(u*PI)*2.6,b.userData),hy=G.shotH?mix(V[o.by]?V[o.by].h:0,v?v.h:0,u):0;b.position.set(c.x,c.y+hy,c.z);if(G.shotH)b.rotation.y=PI-c.yaw;if(!G.shotH)b.rotation.x+=dt*14})}
        const tk=(i,q)=>Z.tick&&Z.tick(S,q,V[i]||V[0],i);if(!local)tk(me,dt);if(local){K.views=[()=>{cams(S,0,rg[0],0,dt);tk(0,dt)},()=>{cams(S,1,rg[1],PI,dt);tk(1,0)}]}else{K.views=null;if(K.wasL){K.cam.aspect=K.w/K.h}cams(S,me,rg[0],0,dt)}K.wasL=local}},
    overlay(c,S,me,w,h,names){fresh(S);const loc=api().local;const one=(i,W,H)=>{const p=S.p[i],m=D[i];if(!p)return;const sml=loc?.82:1;
        /* 道のりの帯 */const bx=16,bw=W-32,by=loc?12:14;c.fillStyle='rgba(8,12,24,.45)';c.beginPath();c.roundRect(bx,by,bw,6,3);c.fill();S.p.map((q,j)=>j).sort((a,b)=>(a===i)-(b===i)).forEach(j=>{const q=S.p[j],X0=bx+bw*cl(q.s/C.L,0,1);c.fillStyle=Versus.COLORS[j];c.strokeStyle='#fff';c.lineWidth=j===i?2.6:1.2;c.beginPath();c.arc(X0,by+3,j===i?8:5.5,0,7);c.fill();c.stroke()});
        if(S.ph!=='count'){U.big(c,p.rk+'',30,H-34*sml,46*sml,p.rk===1?'#ffd23a':'#fff');c.save();c.font=U.F(13);c.fillStyle='#fff';c.strokeStyle='rgba(8,12,24,.6)';c.lineWidth=3;c.lineJoin='round';c.textAlign='left';c.strokeText('位 / '+S.p.length,48,H-22*sml);c.fillText('位 / '+S.p.length,48,H-22*sml);c.restore();if(G.kmh!==0)U.pill(c,Math.round(p.v*(G.kmh||3.6))+' km/h',W-12,H-24*sml,{s:13,al:'right'})}
        const g=G.gauge&&G.gauge(p,S);if(g&&!p.fn){U.bar(c,W/2-56,H-28*sml,112,9,g[0],g[1]||'#ffd23a');if(g[2]){c.save();c.font=U.F(11);c.fillStyle='#fff';c.textAlign='center';c.shadowColor='rgba(0,0,0,.6)';c.shadowBlur=4;c.fillText(g[2],W/2,H-36*sml);c.restore()}}
        if(p.bo>0&&!Kit.calm){c.save();c.strokeStyle='rgba(255,255,255,.5)';c.lineWidth=2;for(let k=0;k<12;k++){const a=(k*.618+Math.floor(m.t*24)*.137)%1*6.283,r=Math.max(W,H)*.36,q=r*(1.15+((k*37)%10)/16);c.beginPath();c.moveTo(W/2+Math.cos(a)*r,H*.48+Math.sin(a)*r);c.lineTo(W/2+Math.cos(a)*q,H*.48+Math.sin(a)*q);c.stroke()}c.restore()}
        if(m.dr>.35&&!p.fn)U.pill(c,'風よけ',W/2,H-52*sml,{s:11,bg:'rgba(40,140,255,.75)'});
        for(const o of shots)if(o.to===i){const on=Math.abs(p.d-o.d)<(G.aim||1.25);U.pill(c,on?(G.warn||'来る！横へよける'):'その調子',W/2,H*.4,{s:15,bg:on?'rgba(226,48,48,.9)':'rgba(30,160,90,.85)'})}
        if(m.sT>0&&m.say)U.big(c,m.say,W/2,H*(loc?.3:.25),Math.min(28,W/Math.max(6,m.say.length)*1.35)*sml,m.sc2,1,cl(m.sT*3,0,1));
        G.hud&&G.hud(c,p,S,W,H,i,m);
        /* はじめの数回は、その場の遊び方を出す */if(seen<3&&S.ph==='play'&&!p.fn&&G.tips&&!api().online||seen<2&&G.tips&&S.ph==='play'&&!p.fn){const q=G.tips.find(q=>typeof q[0]==='function'?q[0](p,S,m):m.t<q[0]);if(q)U.pill(c,q[1],W/2,H*(loc?.76:.8),{s:Math.min(15,(W-30)/q[1].length/1.02),bg:'rgba(255,255,255,.93)',fg:'#141a2e'})}
        if(p.fn){U.big(c,p.rk+' 着',W/2,H*.3,54*sml,p.rk===1?'#ffd23a':'#fff');U.pill(c,p.fn.toFixed(2)+' 秒'+(m.rec&&m.best?'　自己ベスト！':''),W/2,H*.3+46*sml,{s:15})}};
      if(S.ph==='count'&&!G.noRocket&&!loc&&S.cd<1.6)U.pill(c,'0 の瞬間に押すとロケットスタート',w/2,h*.62,{s:13});
      if(loc){c.save();c.translate(0,h/2);one(0,w,h/2);c.restore();c.save();c.translate(w,h/2);c.rotate(PI);one(1,w,h/2);c.restore();c.fillStyle='rgba(255,255,255,.85)';c.fillRect(0,h/2-1.5,w,3)}else one(me,w,h)},
    /* 3D が使えない端末：自分のまわり 60 m を上から描く */
    draw(c,S,me){c.fillStyle=(G.flat||['#dfe9f2','#ffffff'])[0];c.fillRect(-1,-1,3,3);const p=S.p[me]||S.p[0],u=s=>.78-(s-p.s)/62,o=C.k(p.s);const xs=(s,d)=>.5+(d-p.d*.4)*.03+((s-p.s)**2)*o*.012;c.fillStyle=(G.flat||[0,'#ffffff'])[1];c.beginPath();for(let s=-14;s<=50;s+=4)c.lineTo(xs(p.s+s,-C.w(p.s+s)),u(p.s+s));for(let s=50;s>=-14;s-=4)c.lineTo(xs(p.s+s,C.w(p.s+s)),u(p.s+s));c.fill();G.flatDraw&&G.flatDraw(c,S,p,xs,u);S.p.forEach((q,i)=>{const r=.022*(1+(q.h||0)*.12);c.fillStyle='rgba(0,0,0,.2)';c.beginPath();c.arc(xs(q.s,q.d),u(q.s)+.01,.02,0,7);c.fill();c.fillStyle=Versus.COLORS[i];c.beginPath();c.arc(xs(q.s,q.d),u(q.s)-(q.h||0)*.012,r,0,7);c.fill()})},
    score(S,i){const p=S.p[i];return p.fn?p.fn.toFixed(1)+' 秒':p.rk+' 位'},
    result(S){if(!S.done)return null;const w=S.p[S.rank[0]];return{rank:S.rank,text:w.fn?'1 着のタイム '+w.fn.toFixed(2)+' 秒':'',replay:0}},
    on3d:Object.assign({},G.on3d),
    sfx:Object.assign({go(){Kit.tone(980,.3,'square',.05);Kit.crowd(.25)},goal(){Kit.chord([523,659,784,1047],.2,'triangle',.07);Kit.roar(1);Kit.buzz(20)},bump(){Kit.thump(.6);Kit.buzz(12)},boost(){Kit.hiss({f:500,to:2200,d:.5,v:.22});Kit.tone(240,.3,'sawtooth',.045)}},G.sfx)},G.x));
  Trail.D=()=>D;Trail.G=G;Trail.V=V;
};
})();
