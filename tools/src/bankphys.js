const TW=1,TH=1.62,BR=.036,PK=[[0,0,.074],[1,0,.074],[0,TH/2,.062],[1,TH/2,.062],[0,TH,.074],[1,TH,.074]],MAXV=3.1,DT=1/240;
/* L={c:[x,y],b:[[x,y]..],p:[[x,y,r]..] 丸い柱,w:[[x,y,w,h]..] 箱,s:[[x,y,角度]..] 加速床} */
function mk(L){return{L,b:[L.c,...L.b].map((q,i)=>({x:q[0],y:q[1],vx:0,vy:0,on:1,i})),t:0,ev:[]}}
function phys(W){const B=W.b,L=W.L;let mv=0;W.t+=DT;for(const b of B){if(!b.on)continue;let s=Math.sqrt(b.vx*b.vx+b.vy*b.vy);if(s>0){const n=Math.max(0,s-(.34+s*.16)*DT);b.vx*=n/s;b.vy*=n/s;s=n}if(s>.004)mv=1;else b.vx=b.vy=0;b.x+=b.vx*DT;b.y+=b.vy*DT;
  let pk=0;for(let k=0;k<6;k++){const p=PK[k],dx=b.x-p[0],dy=b.y-p[1];if(dx*dx+dy*dy<p[2]*p[2]){b.on=0;pk=1;W.ev.push(['in',b.i,p[0],p[1],s]);break}}if(pk)continue;
  let c=0;if(b.x<BR&&b.vx<0){b.vx*=-.84;b.x=BR;c=1}if(b.x>TW-BR&&b.vx>0){b.vx*=-.84;b.x=TW-BR;c=1}if(b.y<BR&&b.vy<0){b.vy*=-.84;b.y=BR;c=1}if(b.y>TH-BR&&b.vy>0){b.vy*=-.84;b.y=TH-BR;c=1}
  const hit=(nx,ny,o,e)=>{b.x+=nx*o;b.y+=ny*o;const v=b.vx*nx+b.vy*ny;if(v<0){b.vx-=(1+e)*v*nx;b.vy-=(1+e)*v*ny;c=1}};
  for(const p of L.p||[]){const dx=b.x-p[0],dy=b.y-p[1],d=Math.sqrt(dx*dx+dy*dy),o=p[2]+BR-d;if(o>0)hit(dx/d,dy/d,o,.95)}
  for(const w of L.w||[]){const qx=Math.max(w[0],Math.min(w[0]+w[2],b.x)),qy=Math.max(w[1],Math.min(w[1]+w[3],b.y)),dx=b.x-qx,dy=b.y-qy,d=Math.sqrt(dx*dx+dy*dy)||1e-6;if(d<BR)hit(dx/d,dy/d,BR-d,.84)}
  for(const p of L.s||[]){if(Math.abs(b.x-p[0])<.07&&Math.abs(b.y-p[1])<.07){b.vx+=p[2]*3.2*DT;b.vy+=p[3]*3.2*DT;mv=1}}
  if(c)W.ev.push(['c',b.i,b.x,b.y,s])}
 for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++){const a=B[i],b=B[j];if(!a.on||!b.on)continue;const dx=b.x-a.x,dy=b.y-a.y,q=dx*dx+dy*dy;if(q<4*BR*BR&&q>0){const d=Math.sqrt(q),nx=dx/d,ny=dy/d,o=(2*BR-d)/2;a.x-=nx*o;a.y-=ny*o;b.x+=nx*o;b.y+=ny*o;const v=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;if(v>0){const p=v*.98;a.vx-=p*nx;a.vy-=p*ny;b.vx+=p*nx;b.vy+=p*ny;W.ev.push(['k',b.i,(a.x+b.x)/2,(a.y+b.y)/2,v])}}}
 return mv}
