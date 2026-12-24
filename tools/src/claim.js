const hud=(c,t,x,y,hot)=>{c.save();c.font='800 15px -apple-system,"Hiragino Sans",system-ui';c.textAlign='center';const w=c.measureText(t).width+26;c.fillStyle=hot?'rgba(255,59,48,.9)':'rgba(14,16,30,.62)';c.beginPath();c.roundRect(x-w/2,y-14,w,28,14);c.fill();c.fillStyle='#fff';c.fillText(t,x,y+5.5);c.restore()};
const say=(S,t,p,s=1.1)=>{S.msg=t;S.msgP=p==null?null:p;S.msgT=s};
const cl=(v,a,b)=>v<a?a:v>b?b:v;
const stick=v=>{let x=+v.x||0,y=+v.y||0;const m=Math.hypot(x,y);if(m>1){x/=m;y/=m}return[x,y,Math.min(1,m)]};
/* 使い回す 3D の部品置き場 */
const poolOf=mk=>{const L=[];let n=0;return{L,begin(){n=0},get(){if(n>=L.length)L.push(mk());const m=L[n++];m.visible=true;return m},end(){for(let i=n;i<L.length;i++)L[i].visible=false}}};
/* 囲んで陣取り。マス GW×GH。持ち主は隠し持つ配列 S._g（0 = 空き、1.. = 席+1）で、送るのは短く畳んだ文字列 S.g だけ */
const GW=38,GH=52,CS=1/GW,AW=1,AH=GH*CS,R=Math.random,N=GW*GH;const wr=a=>Math.atan2(Math.sin(a),Math.cos(a));
const enc=g=>{let s='',i=0;while(i<N){let j=i;while(j<N&&g[j]===g[i]&&j-i<1295)j++;s+=g[i]+(j-i).toString(36).padStart(2,'0');i=j}return s};
const dec=(s,g)=>{let k=0;for(let i=0;i<s.length;i+=3){const v=+s[i],n=parseInt(s.substr(i+1,2),36);for(let j=0;j<n&&k<N;j++)g[k++]=v}return g};
const at=(x,y)=>cl(Math.floor(x/CS),0,GW-1)+GW*cl(Math.floor(y/CS),0,GH-1);
const HM=[[.2,1.12],[.8,.25],[.8,1.12],[.2,.25]];
const disc=(S,x,y,r,v)=>{const cx=Math.floor(x/CS),cy=Math.floor(y/CS);for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const a=cx+i,b=cy+j;if(i*i+j*j<=r*r+1&&a>=0&&b>=0&&a<GW&&b<GH)S._g[b*GW+a]=v}};
const count=S=>{const c=[0,0,0,0,0];for(let i=0;i<N;i++)c[S._g[i]]++;S.p.forEach((p,i)=>p.a=c[i+1]);S.g=enc(S._g)};
/* 囲まれた所を自分のものに */
function fill(S,i){const v=i+1,g=S._g,p=S.p[i];for(const c of p.tr)g[c]=v;const seen=new Uint8Array(N),q=[];const add=c=>{if(!seen[c]&&g[c]!==v){seen[c]=1;q.push(c)}};for(let x=0;x<GW;x++){add(x);add(N-1-x)}for(let y=0;y<GH;y++){add(y*GW);add(y*GW+GW-1)}
  while(q.length){const c=q.pop(),x=c%GW,y=(c-x)/GW;if(x>0)add(c-1);if(x<GW-1)add(c+1);if(y>0)add(c-GW);if(y<GH-1)add(c+GW)}let n=0;for(let c=0;c<N;c++)if(!seen[c]&&g[c]!==v){g[c]=v;n++}
  n+=p.tr.length;p.tr=[];let st=0;S.st=S.st.filter(s=>{if(g[at(s[0],s[1])]===v){disc(S,s[0],s[1],5,v);st++;S.lx=s[0];S.ly=s[1];return false}return true});count(S);return[n,st]}
const free=(S,m=0)=>{let b=[.5,.7],bd=-1;for(let k=0;k<20;k++){const x=.1+R()*.8,y=.1+R()*(AH-.2);let d=9;for(const p of S.p)if(p.dead<=0)d=Math.min(d,Math.hypot(p.x-x,p.y-y));if(m&&S._g[at(x,y)])d*=.6;if(d>bd){bd=d;b=[x,y]}}return b};
Versus.run({id:'claim',title:'Claim',min:2,max:4,aw:AW,ah:AH,cpuDef:3,cpuFill:true,ui:{stick:true,action:'ダッシュ'},
 lead:'線を引いて自分の陣地へもどると、囲んだ土地がまるごと自分のものになる。',
 help:[['囲む','陣地の外へ出ると線が残る。陣地へもどれば、囲んだ所が自分の色になる'],['切る','相手の線を踏むと倒せて、まわりの土地もうばえる'],['倒されたら','線は消え、少しして復活。陣地は残る'],['星','囲むと、まわりまで自分の陣地になる'],['ダッシュ','少しの間だけ速い。使うと 3 秒休む']],
 netOptions:[{k:'t',label:'時間',ch:[['60','60 秒'],['90','90 秒'],['120','120 秒']],d:'90'}],
 init(n,o){const S={p:[],t:+o.t||90,st:[],nst:4,msg:'',msgT:0,done:0,g:''};Object.defineProperty(S,'_g',{value:new Uint8Array(N),enumerable:false});for(let i=0;i<n;i++){const [x,y]=HM[i];S.p.push({x,y,d:i%2?1.57:-1.57,tr:[],dead:0,inv:1.5,ds:0,dc:0,a:0,k:0});disc(S,x,y,4,i+1)}count(S);return S},
 step(S,ins,dt,fx){if(S.msgT>0)S.msgT-=dt;if(S.done)return;S.t-=dt;if(S.t<=0){S.t=0;S.done=1;fx('win');return}if(S.t<20&&!S.hr){S.hr=1;say(S,'残り 20 秒',null,1.3);fx('hurry')}
  S.nst-=dt;if(S.nst<=0){S.nst=S.t<30?5:8;if(S.st.length<3)S.st.push(free(S,1))}
  const kill=(i,by)=>{const p=S.p[i];if(p.dead>0||p.inv>0)return;S.lx=p.x;S.ly=p.y;p.tr=[];p.dead=2;if(by!=null&&by!==i){disc(S,p.x,p.y,4,by+1);count(S);S.p[by].k++;say(S,'{p} が線を切った',by,1.1)}fx('cut')};
  S.p.forEach((p,i)=>{const v=ins[i]||{};if(p.lc==null)p.lc=v.c||0;const press=(v.c||0)>p.lc;p.lc=v.c||0;p.inv=Math.max(0,p.inv-dt);p.dc=Math.max(0,p.dc-dt);p.ds=Math.max(0,p.ds-dt);
   if(p.dead>0){p.dead-=dt;if(p.dead<=0){let own=[];for(let c=0;c<N;c++)if(S._g[c]===i+1)own.push(c);let c;if(own.length){c=own[Math.floor(R()*own.length)];p.x=(c%GW+.5)*CS;p.y=(Math.floor(c/GW)+.5)*CS}else{[p.x,p.y]=free(S);disc(S,p.x,p.y,3,i+1);count(S)}p.inv=1.8;p.dead=0}return}
   const [x,y,m]=stick(v);if(m>.2)p.d=wr(p.d+cl(wr(Math.atan2(y,x)-p.d),-11*dt,11*dt));if(press&&p.dc<=0){p.ds=.55;p.dc=3;S.lx=p.x;S.ly=p.y;fx('dash')}
   const home=S._g[at(p.x,p.y)]===i+1,sp=(home?.27:.235)*(p.ds>0?1.75:1);p.x+=Math.cos(p.d)*sp*dt;p.y+=Math.sin(p.d)*sp*dt;const e=CS*.55;if(p.x<e){p.x=e}if(p.x>AW-e)p.x=AW-e;if(p.y<e)p.y=e;if(p.y>AH-e)p.y=AH-e;
   const c=at(p.x,p.y);S.p.forEach((q,j)=>{if(j!==i&&q.dead<=0&&q.tr.length&&q.tr.includes(c))kill(j,i)});
   if(S._g[c]===i+1){if(p.tr.length){const [n,st]=fill(S,i);S.lx=p.x;S.ly=p.y;if(n>5){p.gn=n;fx(n>90?'big':'fill');if(st)say(S,'{p} が星を囲んだ',i,1.2);else if(n>140)say(S,'{p} の大きな囲み！',i,1.2)}S.p.forEach((q,j)=>{if(j!==i&&q.tr.length)q.tr=q.tr.filter(z=>S._g[z]!==i+1||1)})}}
   else if(p.tr[p.tr.length-1]!==c){const l=p.tr[p.tr.length-1];if(l!=null){const lx=l%GW,ly=(l-lx)/GW,cx=c%GW,cy=(c-cx)/GW;if(lx!==cx&&ly!==cy&&!p.tr.includes(ly*GW+cx))p.tr.push(ly*GW+cx)}if(!p.tr.includes(c))p.tr.push(c)}});
  for(let i=0;i<S.p.length;i++)for(let j=i+1;j<S.p.length;j++){const a=S.p[i],b=S.p[j];if(a.dead>0||b.dead>0||Math.hypot(a.x-b.x,a.y-b.y)>.035)continue;const ao=a.tr.length>0,bo=b.tr.length>0;if(ao&&(!bo||a.tr.length>=b.tr.length))kill(i,j);if(bo&&(!ao||b.tr.length>=a.tr.length))kill(j,i)}},
 cpu(S,i,lv,rnd){const p=S.p[i];p.cc=p.cc||0;if(p.dead>0){p.pl=null;return{x:0,y:0,c:p.cc}}const go=(x,y)=>{const dx=x-p.x,dy=y-p.y,m=Math.hypot(dx,dy)||1;return{x:dx/m,y:dy/m,c:p.cc}};
  const home=()=>{let b=null,bd=1e9;const px=p.x/CS,py=p.y/CS;for(let c=(i*7)%3;c<N;c+=3)if(S._g[c]===i+1){const x=c%GW+.5,y=Math.floor(c/GW)+.5,d=(x-px)**2+(y-py)**2;if(d<bd){bd=d;b=[x*CS,y*CS]}}return b?[...b,Math.sqrt(bd)*CS]:[p.x,p.y,0]};
  let th=9;if(p.tr.length)S.p.forEach((q,j)=>{if(j===i||q.dead>0)return;for(let k=0;k<p.tr.length;k+=2){const c=p.tr[k];th=Math.min(th,Math.hypot((c%GW+.5)*CS-q.x,(Math.floor(c/GW)+.5)*CS-q.y))}});
  let tgt=null,td=[.1,.2,.3][lv];S.p.forEach((q,j)=>{if(j===i||q.dead>0||q.inv>0)return;for(let k=0;k<q.tr.length;k+=2){const c=q.tr[k],x=(c%GW+.5)*CS,y=(Math.floor(c/GW)+.5)*CS,d=Math.hypot(x-p.x,y-p.y);if(d<td){td=d;tgt=[x,y]}}});
  if(tgt&&(!p.tr.length||th>td*1.2)){if(td<.14&&td>.05&&p.dc<=0&&rnd()<[.005,.03,.1][lv])p.cc++;return go(...tgt)}
  if(p.tr.length){p.hq=(p.hq||0)-1/60;if(p.hq<=0||!p.hm){p.hq=.15;p.hm=home()}const h=p.hm;if(th<h[2]*[.7,1,1.25][lv]+.03){if(th<.09&&p.dc<=0&&rnd()<.06)p.cc++;p.pl=[[h[0],h[1]]];return go(h[0],h[1])}}
  if(!p.pl||!p.pl.length){if(p.tr.length){const h=home();p.pl=[[h[0],h[1]]]}else{/* 外へ出て、横へ動いて、もどる */let b=null,bs=-1e9;for(let k=0;k<14;k++){const a=rnd()*6.283,L=[.14,.19,.23][lv]*(.6+rnd()*.8),W=L*(.6+rnd()*.7)*(rnd()<.5?1:-1),x1=p.x+Math.cos(a)*L,y1=p.y+Math.sin(a)*L,x2=x1-Math.sin(a)*W,y2=y1+Math.cos(a)*W;if(x1<.02||x1>.98||x2<.02||x2>.98||y1<.02||y2<.02||y1>AH-.02||y2>AH-.02)continue;let s=0;for(const [x,y] of [[x1,y1],[x2,y2],[(x1+x2)/2,(y1+y2)/2],[(p.x+x1)/2,(p.y+y1)/2]]){const g=S._g[at(x,y)];s+=g===i+1?-1.4:g?1.2:1}for(const q of S.st)s+=Math.max(0,1-Math.hypot(q[0]-(x1+x2)/2,q[1]-(y1+y2)/2)*6)*2;s+=rnd()*.8;if(s>bs){bs=s;b=[[x1,y1],[x2,y2],[p.x-Math.sin(a)*W*.8,p.y+Math.cos(a)*W*.8]]}}p.pl=b||[[.5,AH/2]]}}
  const t=p.pl[0];if(Math.hypot(t[0]-p.x,t[1]-p.y)<.022){p.pl.shift()}return go(t[0],t[1])},
 stage:{sky:['#7a8cf0','#d9e2ff','#ffe9d6'],pad:[.02,.02,.02,.03],tall:.06,tilt:1.08},
 scene(K,V){const T=K.T;K.ground('#aab4f5',-2.6);const base=K.slab(10.7,AH*10+.7,1.5,.7,K.std('#5d63a8',.7),.1);base.position.set(5,-1.72,AH*5);K.add(base);
  const cs=CS*10,geo=new T.BoxGeometry(cs*.965,1,cs*.965),im=new T.InstancedMesh(geo,new T.MeshStandardMaterial({roughness:.55}),N);im.castShadow=im.receiveShadow=true;im.frustumCulled=false;K.add(im);const M=new T.Matrix4(),H=new Float32Array(N).fill(.1),W=new Float32Array(N),G=new Uint8Array(N),L=new Uint8Array(N),D=new Uint8Array(N).fill(1),c=new T.Color(),A=new T.Color('#f3f4fb'),B=new T.Color('#e4e7f5'),VC=V.COLORS.map(x=>[new T.Color(x),new T.Color(x).lerp(new T.Color('#fff'),.16),new T.Color(x).lerp(new T.Color('#fff'),.45)]);
  let last=null,lt='';const paint=i=>{const x=i%GW,y=(i-x)/GW,k=(x+y)%2,l=L[i],g=G[i];im.setColorAt(i,l?VC[l-1][2]:g?VC[g-1][k]:k?A:B)};for(let i=0;i<N;i++)paint(i);
  const team=K.team(V.COLORS,.3,(w,p,i,v,dt)=>{w.g.visible=!(p.dead>0)&&!(p.inv>0&&(p.inv*6)%1>.6);const c=at(p.x,p.y);w.gh=(w.gh||0)+((G[c]?.05:.012)-(w.gh||0))*Math.min(1,dt*12);return{dir:Math.atan2(Math.cos(p.d),Math.sin(p.d)),h:w.gh,v:p.ds>0?1.3:.55,lean:p.ds>0?.25:0}});
  const stars=poolOf(()=>{const g=new T.Group(),m=K.mesh(new T.OctahedronGeometry(.26),K.std('#ffd23f',.2,.3,{emissive:'#ffae1f',emissiveIntensity:.6})),r=new T.Mesh(new T.RingGeometry(.34,.44,28),new T.MeshBasicMaterial({color:'#ffc02e',transparent:true,opacity:.8,side:T.DoubleSide,depthWrite:false}));r.rotation.x=-1.571;r.position.y=-.45;g.add(m,r);g.m=m;K.add(g);return g});let tt=0;
  return(S,me,dt,n,local)=>{tt+=dt;if(S.g!==last){last=S.g;const o=G.slice();dec(S.g,G);for(let i=0;i<N;i++)if(o[i]!==G[i]){D[i]=1;W[i]=.5;paint(i)}}
   const ln=S.p.map(p=>p.dead>0?0:p.tr.length).join();if(ln!==lt||1){const o=L.slice();L.fill(0);S.p.forEach((p,i)=>{if(!(p.dead>0))for(const q of p.tr)L[q]=i+1});for(let i=0;i<N;i++)if(o[i]!==L[i]){D[i]=1;paint(i)}lt=ln}
   let ch=0;for(let i=0;i<N;i++){if(!D[i])continue;W[i]=Math.max(0,W[i]-dt*1.6);const t=L[i]?.3:G[i]?.46:.1,h=t+Math.sin(W[i]*6.28)*.34;H[i]+=(h-H[i])*Math.min(1,dt*14);if(!W[i]&&Math.abs(t-H[i])<.004){H[i]=t;D[i]=0}ch=1;const x=i%GW,y=(i-x)/GW;M.makeScale(1,H[i]+.3,1);M.setPosition((x+.5)*cs,(H[i]-.3)/2,(y+.5)*cs);im.setMatrixAt(i,M)}if(ch){im.instanceMatrix.needsUpdate=true;im.instanceColor.needsUpdate=true}
   team(S,me,dt,local);stars.begin();for(const s of S.st){const g=stars.get();K.put(g,s[0],s[1],.075+Math.sin(tt*3+s[0]*9)*.012);g.m.rotation.y=tt*2}stars.end()}},
 on3d:{cut(S,K){K.sparks(S.lx,S.ly,.06,['#fff','#ff5a6a','#ffd23f'],36,8);K.wave(S.lx,S.ly,'#fff',2);K.shake(.4);Kit.thump(.7)},fill(S,K){K.wave(S.lx,S.ly,'#fff',1.6);K.sparks(S.lx,S.ly,.05,['#fff'],10,4)},big(S,K){K.wave(S.lx,S.ly,'#ffd23f',3.4);K.sparks(S.lx,S.ly,.06,['#ffd23f','#fff'],40,8);K.shake(.25);Kit.thump(.5)},dash(S,K){K.sparks(S.lx,S.ly,.03,'#fff',8,3)}},
 overlay(x,S,me,w){hud(x,Math.ceil(S.t)+' 秒',w/2,22,S.t<10)},
 draw(x,S){const g=dec(S.g,new Uint8Array(N));for(let i=0;i<N;i++){x.fillStyle=g[i]?Versus.COLORS[g[i]-1]:'#e8eaf6';x.fillRect((i%GW)*CS,Math.floor(i/GW)*CS,CS*1.02,CS*1.02)}S.p.forEach((p,i)=>{if(p.dead>0)return;x.fillStyle=Versus.COLORS[i];x.globalAlpha=.5;for(const c of p.tr)x.fillRect((c%GW)*CS,Math.floor(c/GW)*CS,CS,CS);x.globalAlpha=1;x.beginPath();x.arc(p.x,p.y,.022,0,7);x.fill();x.strokeStyle='#fff';x.lineWidth=.005;x.stroke()})},
 score(S,i){return Math.round(S.p[i].a/N*100)+' %'},result(S){if(!S.done)return null;const r=S.p.map((_,i)=>i).sort((a,b)=>S.p[b].a-S.p[a].a);return{rank:r,text:'いちばん広い陣地は、全体の '+Math.round(S.p[r[0]].a/N*100)+' % でした。'}},
 sfx:{fill:()=>Kit.chord([523,784],.07,'triangle',.05,.05),big:()=>{Kit.chord([523,659,784,1047],.1,'triangle',.06,.05);Kit.buzz(20)},cut:()=>{Kit.tone(160,.25,'square',.06);Kit.buzz(30)},dash:()=>Kit.tone(420,.12,'triangle',.05),hurry:()=>Kit.chord([659,880],.12,'square',.04),win:()=>Kit.chord([523,659,784,1047],.14,'triangle',.07),go:()=>Kit.tone(880,.1)}});
