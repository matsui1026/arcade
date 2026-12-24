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
 const D=Math.PI/180,st=1.1;let sc=0,ok=[];for(let a=0;a<360;a+=st){for(const v of [MAXV,MAXV*.68]){if(run(L,a*D,v)===n){ok.push([a,v])}}}
 if(!ok.length||ok.length>(n<2?26:14))continue;
 /* 窓の広さ */let bw=0,ba=0,bv=0;for(const [a,v] of ok){let w=1;for(let d=.2;d<4;d+=.2){if(run(L,(a+d)*D,v)!==n)break;w++}for(let d=.2;d<4;d+=.2){if(run(L,(a-d)*D,v)!==n)break;w++}let pw=0;for(const f of [.9,.95,1.05,1.1])if(run(L,a*D,Math.min(MAXV,v*f))===n)pw++;const s=w*.2*(pw>=2?1:.3);if(s>bw){bw=s;ba=a;bv=v}}
 if(bw>=.8){best.push({w:+bw.toFixed(1),ok:ok.length,a:+ba.toFixed(1),v:+(bv/MAXV).toFixed(2),L})}}
best.sort((x,y)=>(Math.min(2.4,y.w)-y.ok*.12)-(Math.min(2.4,x.w)-x.ok*.12));for(const b of best.slice(0,5))console.log(JSON.stringify(b));console.error(process.argv[3],best.length)
