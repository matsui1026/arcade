/* node bankgen.js 種 種類(数,柱,箱,床) 秒 → 解ける配置を出す */
const fs=require('fs');const P=new Function(fs.readFileSync(__dirname+'/bankphys.js','utf8')+';return{mk,phys,PK,TW,TH,BR,MAXV}')();const {TW,TH,BR,MAXV}=P;
let sd=+process.argv[2]||1;const R=()=>(sd=(sd*16807)%2147483647)/2147483647;const [n,np,nw,ns]=process.argv[3].split(',').map(Number),T=(+process.argv[4]||40)*1000;const r3=v=>Math.round(v*1000)/1000;
const run=(L,a,v)=>{const W=P.mk(L);W.b[0].vx=Math.cos(a)*v;W.b[0].vy=Math.sin(a)*v;let k=0;while(k++<2400&&P.phys(W)){if(!W.b[0].on)return -1;}return W.b[0].on?W.b.filter((b,i)=>i&&!b.on).length:-1};
const out=[];const t0=Date.now();let best=[];
while(Date.now()-t0<T){const L={c:[r3(.2+R()*.6),r3(TH*(.55+R()*.35))],b:[],p:[],w:[],s:[]};const fr=(x,y,r)=>Math.hypot(x-L.c[0],y-L.c[1])>r+BR*2.5&&L.b.every(b=>Math.hypot(b[0]-x,b[1]-y)>r+BR*1.15)&&L.p.every(b=>Math.hypot(b[0]-x,b[1]-y)>r+b[2]+.02)&&L.w.every(w=>Math.hypot(Math.max(w[0]-x,0,x-w[0]-w[2]),Math.max(w[1]-y,0,y-w[1]-w[3]))>r+.02)&&P.PK.every(p=>Math.hypot(p[0]-x,p[1]-y)>r+.11);
 for(let i=0;i<nw;i++){const h=R()<.5,w=h?.24:.06,hh=h?.06:.24,x=.12+R()*(.76-w),y=.2+R()*(TH-.5);if(Math.hypot(x+w/2-L.c[0],y+hh/2-L.c[1])>.24)L.w.push([r3(x),r3(y),w,hh])}
 for(let i=0;i<np;i++){const x=.15+R()*.7,y=.2+R()*(TH-.4);if(fr(x,y,.05))L.p.push([r3(x),r3(y),.05])}
 for(let i=0;i<ns;i++){const x=.15+R()*.7,y=.2+R()*(TH-.4),d=[[0,-1],[1,0],[-1,0],[0,1]][Math.floor(R()*4)];if(fr(x,y,.09))L.s.push([r3(x),r3(y),...d])}
 let g=0;const cl=R()<.45;while(L.b.length<n&&g++<60){let x,y;if(cl&&L.b.length&&R()<.6){const b=L.b[Math.floor(R()*L.b.length)],a=R()*6.283,d=BR*2.06+R()*(R()<.6?.004:.05);x=b[0]+Math.cos(a)*d;y=b[1]+Math.sin(a)*d}else if(R()<.55){const p=P.PK[Math.floor(R()*6)],a=R()*6.283,d=.13+R()*.17;x=p[0]+Math.cos(a)*d;y=p[1]+Math.sin(a)*d}else{x=.1+R()*.8;y=.1+R()*(TH-.2)}x=r3(x);y=r3(y);if(x>.045&&x<.955&&y>.045&&y<TH-.045&&fr(x,y,BR))L.b.push([x,y])}
 if(L.b.length<n||L.p.length<np||L.w.length<nw||L.s.length<ns)continue;
 const D=Math.PI/180,shot=(L,a,v)=>{const W=P.mk(L);W.b[0].vx=Math.cos(a)*v;W.b[0].vy=Math.sin(a)*v;let k=0;while(k++<2400&&P.phys(W))if(!W.b[0].on)return null;if(!W.b[0].on)return null;const r=v=>Math.round(v*1000)/1000;return{L:{c:[W.b[0].x,W.b[0].y],b:W.b.filter((b,i)=>i&&b.on).map(b=>[b.x,b.y]),p:L.p,w:L.w,s:L.s},n:W.b.filter((b,i)=>i&&!b.on).length}};
 const F=[];let one=0;for(let a=0;a<360;a+=2)for(const v of [MAXV,MAXV*.6]){const r=shot(L,a*D,v);if(r&&r.n===n)one=1;if(r&&r.n>=n-2&&r.n<n&&r.n>0){const r2=shot(L,(a+.6)*D,v);if(r2&&r2.n>=r.n)F.push([a,v,r])}}
 if(one||!F.length||F.length>70)continue;let g2=0,ex=null;for(const [a,v,r] of F.slice(0,14)){let k=0;for(let b=0;b<360&&k<3;b+=1.5)for(const u of [MAXV,MAXV*.6]){const q=shot(r.L,b*D,u);if(q&&q.n===r.L.b.length){const q2=shot(r.L,(b+.5)*D,u);if(q2&&q2.n===r.L.b.length){k++;ex=ex||[a,+(v/MAXV).toFixed(2),b,+(u/MAXV).toFixed(2)]}}}if(k)g2++}
 if(g2>0)best.push({ok:F.length,g2,ex,L})}
best.sort((a,b)=>a.ok/a.g2-b.ok/b.g2);for(const b of best.slice(0,6))console.log(JSON.stringify(b));console.error('p2',process.argv[3],best.length)
