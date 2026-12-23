const hud=(c,t,x,y,hot)=>{c.save();c.font='800 15px -apple-system,"Hiragino Sans",system-ui';c.textAlign='center';const w=c.measureText(t).width+26;c.fillStyle=hot?'rgba(255,59,48,.9)':'rgba(14,16,30,.62)';c.beginPath();c.roundRect(x-w/2,y-14,w,28,14);c.fill();c.fillStyle='#fff';c.fillText(t,x,y+5.5);c.restore()};
const say=(S,t,p,s=1.1)=>{S.msg=t;S.msgP=p==null?null:p;S.msgT=s};
const cl=(v,a,b)=>v<a?a:v>b?b:v;
const stick=v=>{let x=+v.x||0,y=+v.y||0;const m=Math.hypot(x,y);if(m>1){x/=m;y/=m}return[x,y,Math.min(1,m)]};
/* 使い回す 3D の部品置き場 */
const poolOf=mk=>{const L=[];let n=0;return{L,begin(){n=0},get(){if(n>=L.length)L.push(mk());const m=L[n++];m.visible=true;return m},end(){for(let i=n;i<L.length;i++)L[i].visible=false}}};
