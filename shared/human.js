/* Arcade のスポーツ用の人体。stage3d.js の後に読む。単位はメートル（身長 1.8）、正面は +z、左手が +x。
   const h=Human.make(K,{scale,skin:0-4,hair:'#..',style:'short'|'buzz'|'pony'|'bun'|'bald',kit:{shirt,shorts,socks,shoes,trim,num,sleeve:0|1|2,pants:bool,bare:bool,pat},hat,fat,av})
   姿勢は 1 本の数の列（P）で表す。手足は「手の位置・足の位置」を決めると、ひじとひざが自然に曲がる（逆運動学）。
   h.base(pose)       ふだんの姿勢        h.run(dt,vx,vz,yaw,opt)  走る・歩く・横歩き
   h.act(clip,{sp,hold})  動作を重ねる     h.update(dt)             体に反映
   h.hand(0|1,vec) h.toolTip(len,vec)      世界座標での手・道具の位置
   Human.pose({...}) Human.clip([[t,{...}],...]) で姿勢と動作を作る。キーの名前は KEYS を参照 */
(function(){
'use strict';
const H={};window.Human=H;const SK=['#f3cda9','#e6b588','#cc9262','#95613d','#5f3c28'];H.SKIN=SK;
/* 骨：0 腰 1 背 2 胸 3 首 4 頭 5-7 左腕 8-10 右腕 11-13 左脚 14-16 右脚 */
const HIP=.95,UA=.285,FA=.262,TH=.43,SH=.42,SX=.186,SY=.132,LX=.092,LY=-.035,ANK=.075;
const BN=[[-1,0,0,0],[0,0,.12,0],[1,0,.2,0],[2,0,.228,-.008],[3,0,.066,.01],[2,SX,SY,0],[5,0,-UA,0],[6,0,-FA,0],[2,-SX,SY,0],[8,0,-UA,0],[9,0,-FA,0],[0,LX,LY,0],[11,0,-TH,0],[12,0,-SH,0],[0,-LX,LY,0],[14,0,-TH,0],[15,0,-SH,0]];
/* ---- 姿勢の数の列 ---- */
const KEYS={hip:[0,3],hr:[3,3],sp:[6,3],look:[9,2],lh:[11,3],rh:[14,3],le:[17,3],re:[20,3],lf:[23,3],rf:[26,3],fp:[29,2],ty:[31,2],td:[33,3],tr:[36,1],two:[37,2],all:[39,3],fist:[42,1],lift:[43,1]};const N=44;
/* hip 腰のずれ(x,y,z) / hr 腰の回り(前,左へ,横) / sp 背の回り / look 顔の向き(下,左) / lh rh 手の位置（胸から見て） / le re ひじの向き
   lf rf 足の位置（地面から） / fp つま先の上げ下げ / ty つま先の開き / td 道具の向き / tr 道具のひねり / two 両手持ち[強さ,間隔] / all 体ごとの回転 / lift 体ごとの高さ */
const REST=new Float32Array(N);const put=(a,o)=>{for(const k in o){const s=KEYS[k];if(!s)throw Error('pose '+k);const v=o[k];if(typeof v==='number')a[s[0]]=v;else for(let i=0;i<v.length;i++)a[s[0]+i]=v[i]}return a};
put(REST,{lh:[.25,-.5,.05],rh:[-.25,-.5,.05],le:[.55,-.3,-.8],re:[-.55,-.3,-.8],lf:[.11,0,.01],rf:[-.11,0,-.01],ty:[.18,-.18],td:[0,1,0],hip:[0,-.012,0],two:[0,-.1]});
H.REST=REST;H.pose=(o,from)=>put(Float32Array.from(from||REST),o);H.KEYS=KEYS;
/* 左右を入れかえた姿勢 */
H.flip=p=>{const q=Float32Array.from(p),sw=(a,b)=>{for(let i=0;i<3;i++){q[a+i]=p[b+i];q[b+i]=p[a+i]}q[a]*=-1;q[b]*=-1};q[0]*=-1;for(const b of [3,6,39]){q[b+1]*=-1;q[b+2]*=-1}q[10]*=-1;sw(11,14);sw(17,20);sw(23,26);q[29]=p[30];q[30]=p[29];q[31]=-p[32];q[32]=-p[31];q[33]*=-1;return q};
H.clip=(L,from)=>{let pr=from||REST;const K=L.map(([t,o])=>{pr=o instanceof Float32Array?o:H.pose(o,pr);return{t,p:pr}});return{K,d:K[K.length-1].t}};
H.flipClip=c=>({K:c.K.map(k=>({t:k.t,p:H.flip(k.p)})),d:c.d});
const sm=k=>k*k*(3-2*k);
/* なめらかな補間（前後のキーも見る） */
H.at=(c,t,out)=>{const L=c.K,n=L.length;if(t<=L[0].t)return out.set(L[0].p),out;if(t>=L[n-1].t)return out.set(L[n-1].p),out;let i=1;while(L[i].t<t)i++;const a=L[i-1],b=L[i],p=L[i-2]||a,q=L[i+1]||b,h=b.t-a.t,u=(t-a.t)/h,u2=u*u,u3=u2*u;
  const m0=h/((b.t-p.t)||h),m1=h/((q.t-a.t)||h);for(let k=0;k<N;k++){const A=a.p[k],B=b.p[k];let d0=(B-p.p[k])*m0*.8,d1=(q.p[k]-A)*m1*.8;if(a===p)d0=0;if(b===q)d1=0;out[k]=(2*u3-3*u2+1)*A+(u3-2*u2+u)*d0+(3*u2-2*u3)*B+(u3-u2)*d1}return out};

/* ---- 形 ---- */
let T;const shade=(c,k)=>new T.Color(c).multiplyScalar(k),mixc=(a,b,k)=>new T.Color(a).lerp(new T.Color(b),k);
function Loft(){const P=[],C=[],I=[],SI=[],SW=[];const vert=(x,y,z,c,w)=>{P.push(x,y,z);C.push(c.r,c.g,c.b);SI.push(w[0],w[2]||0,0,0);SW.push(w[1],w[3]||0,0,0);return P.length/3-1};
  return{P,C,I,SI,SW,
    /* rings: [軸の位置, 中心x, 中心o, 半径a, 半径b(前), 半径b(後), 色, 重み, 角ばり] */
    add(ax,rings,n=14,pat){const st=[];rings.forEach((r,ri)=>{const [pos,cx,co,ra,rf,rb,col,w,pw=2]=r,row=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2+Math.PI/2,c=Math.cos(a),s=Math.sin(a),k=pw===2?1:1/Math.pow(Math.pow(Math.abs(c),pw)+Math.pow(Math.abs(s),pw),1/pw),u=cx+c*ra*k,v=co+s*(s>0?rf:rb)*k;let cc=col;if(pat){const q=pat(ri,Math.atan2(c,s),pos);if(q)cc=q}row.push(ax==='y'?vert(u,pos,v,cc,w):vert(u,v,pos,cc,w))}st.push(row)});
      const cap=(row,r)=>{const m=ax==='y'?vert(r[1],r[0],r[2],r[6],r[7]):vert(r[1],r[2],r[0],r[6],r[7]);return m};
      const q=(a,b,c)=>I.push(a,b,c);/* 外向きになる順を確かめる */
      const dir=(rings[1][0]>rings[0][0]?1:-1)*(ax==='y'?1:-1);
      for(let r=0;r<st.length-1;r++)for(let i=0;i<n;i++){const j=(i+1)%n,a=st[r][i],b=st[r][j],c=st[r+1][i],d=st[r+1][j];if(dir>0){q(a,c,b);q(b,c,d)}else{q(a,b,c);q(b,d,c)}}
      const m0=cap(st[0],rings[0]),L=st.length-1,m1=cap(st[L],rings[L]);for(let i=0;i<n;i++){const j=(i+1)%n;if(dir>0){q(m0,st[0][i],st[0][j]);q(m1,st[L][j],st[L][i])}else{q(m0,st[0][j],st[0][i]);q(m1,st[L][i],st[L][j])}}},
    geo(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(SI,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(SW,4));g.setIndex(I);g.computeVertexNormals();return g}}}
/* ふちの光：夜の照明や逆光で、人の形がくっきり見える */
H.mat=(o,rim=.3)=>{const m=new T.MeshStandardMaterial(Object.assign({vertexColors:true,roughness:.72,metalness:0},o));m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vOp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvOp=position;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vOp;').replace('#include <color_fragment>','#include <color_fragment>\n{float f=sin(vOp.y*31.+sin(vOp.x*23.+vOp.z*17.)*2.1)*sin(vOp.x*19.+vOp.y*8.+vOp.z*13.);diffuseColor.rgb*=1.+f*.045;}').replace('#include <opaque_fragment>','float rm=pow(1.-clamp(dot(normalize(vNormal),normalize(vViewPosition)),0.,1.),3.2);outgoingLight+=vec3(.86,.93,1.)*rm*'+rim.toFixed(3)+'*(.35+.65*clamp(normalize(vNormal).y*.6+.5,0.,1.));\n#include <opaque_fragment>')};m.customProgramCacheKey=()=>'hum'+rim;return m};
function body(o){const L=Loft(),k=o.kit,sk=new T.Color(SK[o.skin||0]),sk2=shade(sk,.9),f=o.fat||0,w=o.w||1,bw=(1+f*.55)*w,bd=1+f*1.05,lw=(1+f*.42)*(.5+.5*w);
  const bare=!!k.bare,sh=bare?sk:new T.Color(k.shirt||'#fff'),tr=new T.Color(k.trim||k.shirt||'#fff'),so=new T.Color(k.shorts||'#222'),sx=new T.Color(k.socks||'#fff'),be=new T.Color(shade(so,.75));const cg=bare?0:.012;
  const Y=HIP,ha=[0,1],a01=[0,.5,1,.5],a1=[1,1],a12=[1,.5,2,.5],c2=[2,1],nk=[2,.4,3,.6],ne=[3,1];
  /* 胴 */
  const pat=k.pat&&!bare?((ri,a,y)=>y>.9&&y<1.44?k.pat(a,y,tr,sh):null):bare?((ri,a,y)=>{const c=Math.abs(a);if(y>1.2&&y<1.3&&c<.5)return shade(sk,.94);if(c<.14&&y<1.4&&y>1)return shade(sk,.9);return null}):null;
  const bl=f*.13;
  L.add('y',[[.845,0,0,.09*bw,.085*bd,.09*bd,so,ha],[.88,0,0,.15*bw,.112*bd,.122*bd,so,ha,2.3],[.94,0,0,.163*bw,.112*bd+bl*.5,.12*bd,so,ha,2.4],[.985,0,.002,.156*bw,.106*bd+bl,.108*bd,so,ha,2.4]],18);
  L.add('y',[[k.long?.8:bare?.975:.905,0,.004,(bare?.15:.166)*bw+cg,(bare?.1:.118)*bd+cg+bl,(bare?.1:.124)*bd+cg,bare?be:sh,ha,2.4],[bare?1:.94,0,.002,(bare?.15:.162)*bw+cg,(bare?.1:.113)*bd+cg+bl,(bare?.1:.115)*bd+cg,bare?be:sh,bare?[0,.8,1,.2]:ha,2.4],[1.02,0,.002,.146*bw+cg,.101*bd+cg+bl*1.2,.098*bd+cg,sh,a01,2.4],[1.1,0,.003,.138*bw+cg,.1*bd+cg+bl*1.2,.09*bd+cg,sh,a1,2.4],[1.18,0,.002,.147*bw+cg,.106*bd+cg+bl*.8,.098*bd+cg,sh,a12,2.4],[1.26,0,0,.161*bw+cg,.119*bd+cg+bl*.3,.108*bd+cg,sh,c2,2.5],[1.33,0,-.002,.171*bw+cg,.127*bd+cg,.114*bd+cg,sh,c2,2.5],[1.375,0,-.004,.18*bw+cg,.12*bd+cg,.114*bd+cg,sh,c2,2.3],[1.405,0,-.008,.176*bw+cg,.102*bd+cg,.106*bd+cg,sh,c2,2.1],[1.432,0,-.012,.146*bw+cg,.083*bd+cg,.092*bd+cg,sh,c2],[1.455,0,-.014,.108*bw+cg,.07*bd+cg,.078*bd+cg,sh,c2],[1.474,0,-.013,.076+cg+f*.02,.06+cg,.066+cg,bare?sk:tr,c2],[1.478,0,-.012,.066+f*.03,.056,.062,sk2,c2],[1.51,0,-.008,.0585+f*.026,.056,.06,sk2,nk],[1.57,0,0,.057+f*.026,.056,.058,sk2,ne],[1.62,0,.004,.05,.05,.05,sk2,ne]],20,pat);
  if(bare&&k.belt!==0)L.add('y',[[.965,0,.002,.16*bw,.11*bd+bl,.112*bd,be,ha,2.4],[1,0,.002,.158*bw,.11*bd+bl,.11*bd,new T.Color(k.trim||k.shorts||'#222'),ha,2.4]],18);
  const slv=bare?0:k.sleeve==null?1:k.sleeve;
  for(const s of [1,-1]){const b=s>0?5:8,x=s*(SX+(bw-1)*.13),X=SX*s,sh2=[2,.55,b,.45],u=[b,1],e=[b,.5,b+1,.5],fo=[b+1,1],wr=[b+1,.5,b+2,.5],h=[b+2,1],g=slv>0?.013:0,cs=slv>0?sh:sk,y0=HIP+.32+SY;/* 肩の高さ 1.425 */
    const cx=[X*.86,X*.94,X*.985,X,X,X];const m=lw;
    L.add('y',[[y0+.034,X*.72,-.006,.03,.034,.036,cs,[2,1]],[y0+.03,X*.87,-.005,.045+g*.5,.05+g*.5,.05+g*.5,cs,[2,.7,b,.3]],[y0+.006,X*.965,-.003,.059*m+g*.8,.061*m+g*.8,.06*m+g*.8,cs,[2,.3,b,.7]],[y0-.04,cx[3],0,.06*m+g,.063*m+g,.06*m+g,cs,u],[y0-.1,X,0,.054*m+g*1.2,.058*m+g*1.2,.054*m+g*1.2,cs,u],[y0-.145,X,0,.05*m+g*1.45,.054*m+g*1.45,.051*m+g*1.45,cs,u],[y0-.147,X,0,.05*m+g*1.45,.054*m+g*1.45,.051*m+g*1.45,slv===1?tr:cs,u],[y0-.17,X,0,.049*m+(slv===2?.012:slv===1?g*1.5:0),.052*m+(slv===2?.012:slv===1?g*1.5:0),.05*m+(slv===2?.012:slv===1?g*1.5:0),slv===1?tr:cs,u],[y0-.172,X,0,.047*m+(slv===2?.012:0),.05*m+(slv===2?.012:0),.048*m+(slv===2?.012:0),slv===2?sh:sk,u],[y0-.24,X,0,.042*m+(slv===2?.011:0),.045*m+(slv===2?.011:0),.043*m+(slv===2?.011:0),slv===2?sh:sk,[b,.85,b+1,.15]],[y0-UA,X,0,.04*m+(slv===2?.012:0),.041*m+(slv===2?.012:0),.042*m+(slv===2?.012:0),slv===2?sh:sk2,e],[y0-UA-.05,X,.002,.043*m+(slv===2?.01:0),.043*m+(slv===2?.01:0),.042*m+(slv===2?.01:0),slv===2?sh:sk,[b,.12,b+1,.88]],[y0-UA-.11,X,.002,.039*m+(slv===2?.009:0),.038*m+(slv===2?.009:0),.038*m+(slv===2?.009:0),slv===2?sh:sk,fo],[y0-UA-.19,X,0,.03*m+(slv===2?.01:0),.027*m+(slv===2?.01:0),.028*m+(slv===2?.01:0),slv===2?sh:sk,fo],[y0-UA-.235,X,0,.026+(slv===2?.011:0),.022+(slv===2?.011:0),.023+(slv===2?.011:0),slv===2?tr:sk,fo],[y0-UA-FA+.01,X,0,.025,.021,.022,sk,wr]],12);
    /* 手：手のひらと、ゆるく曲げた指 */
    const y1=y0-UA-FA,gl=k.glove?new T.Color(k.glove):sk,gs=k.gloveS||1;const q=gs;
    L.add('y',[[y1+.014,X,0,.024*q,.021*q,.022*q,gl,wr],[y1-.012,X,.002,.019*q,.036*q,.032*q,gl,h],[y1-.05*q,X,.004,.0175*q,.043*q,.038*q,gl,h,2.5],[y1-.085*q,X-s*.006,.006,.0165*q,.042*q,.036*q,gl,h,2.6],[y1-.12*q,X-s*.016*q,.007,.0145*q,.036*q,.032*q,gl,h,2.6],[y1-.15*q,X-s*.032*q,.007,.011*q,.028*q,.026*q,gl,h,2.4],[y1-.163*q,X-s*.042*q,.007,.006*q,.018*q,.017*q,gl,h]],10);
    L.add('y',[[y1-.018*q,X-s*.004,.03*q,.012*q,.012*q,.012*q,gl,h],[y1-.05*q,X-s*.014*q,.05*q,.0125*q,.012*q,.012*q,gl,h],[y1-.085*q,X-s*.022*q,.057*q,.0105*q,.01*q,.01*q,gl,h],[y1-.1*q,X-s*.026*q,.057*q,.005*q,.005*q,.005*q,gl,h]],7);
    /* 脚 */
    const t=s>0?11:14,lx=s*LX,ty=HIP+LY,M=lw,Pn=!!k.pants,pg=Pn?.016:0,cl=Pn?so:sk,sc=y=>Pn?so:y<.44&&k.socks?sx:sk,kn=[t,.5,t+1,.5],ca=[t+1,1],tw=[t,1];
    L.add('y',[[ty+.02,lx*.9,0,.06*M,.07*M,.08*M,so,[0,1]],[ty-.03,lx,0,.086*M+pg,.086*M+pg,.094*M+pg,cl,[0,.35,t,.65]],[ty-.1,lx,.002,.085*M+pg,.088*M+pg,.088*M+pg,cl,tw],[ty-.2,lx,.004,.075*M+pg,.081*M+pg,.076*M+pg,cl,tw],[ty-.31,lx,.004,.062*M+pg,.067*M+pg,.063*M+pg,cl,tw],[ty-.39,lx,.004,.053*M+pg,.057*M+pg,.054*M+pg,cl,[t,.85,t+1,.15]],[ty-TH,lx,.006,.051*M+pg*1.1,.056*M+pg*1.1,.051*M+pg*1.1,Pn?so:sk2,kn],[ty-TH-.05,lx,.004,.048*M+pg,.05*M+pg,.052*M+pg,sc(.45),[t,.12,t+1,.88]],[ty-TH-.055,lx,.004,.049*M+pg,.051*M+pg,.053*M+pg,sc(.43),[t,.1,t+1,.9]],[ty-TH-.12,lx,-.002,.05*M+pg,.047*M+pg,.062*M+pg,sc(.36),ca],[ty-TH-.2,lx,-.002,.044*M+pg,.04*M+pg,.054*M+pg,sc(.28),ca],[ty-TH-.29,lx,0,.034*M+pg,.032*M+pg,.038*M+pg,sc(.2),ca],[ty-TH-.36,lx,0,.03+pg*1.3,.03+pg*1.3,.034+pg*1.3,sc(.1),ca],[ty-TH-SH+.02,lx,0,.03+pg,.031+pg,.034+pg,sc(.05),[t+1,.5,t+2,.5]]],14);
    if(!Pn&&k.shorts!==null){const e2=k.tight?.006:.022,bt=k.tight?ty-.2:ty-(k.lenS||.27),fl=k.tight?0:.012;L.add('y',[[ty+.012,lx*.86,0,.07*M,.09*M,.1*M,so,[0,1]],[ty-.035,lx*.98,0,.088*M+e2*.5,.095*M+e2*.6,.103*M+e2*.6,so,[0,.45,t,.55]],[ty-.12,lx,0,.088*M+e2,.092*M+e2,.093*M+e2,so,tw],[bt+.02,lx,.002,.08*M+e2+fl,.086*M+e2+fl,.084*M+e2+fl,k.trimS?tr:so,tw],[bt,lx,.002,.08*M+e2+fl,.086*M+e2+fl,.084*M+e2+fl,k.trimS?tr:so,tw],[bt+.01,lx,.002,.06*M,.066*M,.064*M,shade(so,.35),tw]],14)}
    /* 靴 */
    const S=k.shoes===null?sk:new T.Color(k.shoes||'#f4f4f6'),so2=k.shoes===null?sk:new T.Color(k.sole||'#ffffff'),an=[t+2,1],z0=0;const bare2=k.shoes===null;
    L.add('z',[[-.072,lx,.036,.016,.02,.02,S,an],[-.062,lx,.04,.031,.044,.034,S,an,2.5],[-.03,lx,.05,.037,.052,.044,S,an,2.5],[.01,lx,.05,.038,.052,.044,S,an,2.5],[.05,lx,.042,.04,.042,.037,S,an,2.6],[.1,lx,.034,.044,.03,.029,S,an,2.7],[.145,lx,.029,.042,.022,.024,S,an,2.6],[.178,lx,.026,.03,.016,.02,S,an,2.3],[.192,lx,.024,.013,.008,.012,S,an]],12);
    if(!bare2)L.add('z',[[-.07,lx,.01,.03,.011,.01,so2,an,3],[-.03,lx,.01,.041,.011,.01,so2,an,3],[.1,lx,.01,.048,.011,.01,so2,an,3],[.18,lx,.013,.034,.01,.01,so2,an,3]],10)}
  return L.geo()}
/* 頭：丸い網目を顔の形に変える */
const RX=.0775,RY=.119,RZ=.097,CY=.092,LO=30,LA=22;
function headPt(ph,th,grow,v){const s=Math.sin(ph);let y=Math.cos(ph)*RY,x=s*Math.sin(th)*RX,z=s*Math.cos(th)*RZ;const t=Math.max(0,-y/RY),fr=Math.max(0,Math.cos(th));
  x*=1-.3*Math.pow(t,1.5)+.03*Math.max(0,y/RY);z*=1-.1*t*(1-fr);z+=fr*fr*.012*Math.pow(t,1.6)*(1-t*.3);if(z>0)z*=1-.045*Math.pow(Math.max(0,1-Math.abs(x)/.05),1)*(y>.03?1:.4);
  const gs=(a,b)=>Math.exp(-(a*a)/(b*b));if(z>0){z+=.0215*gs(x,.0115+.004*Math.max(0,-(y+.01)/.03))*(y<-.02?gs(y+.02,.011):Math.max(0,1-(y+.02)/.05)*(.42+.58*Math.pow(Math.max(0,1-(y+.02)/.05),1.4)));z+=.0045*gs(y-.03,.009)*gs(Math.abs(x)-.027,.022);z-=.0065*gs(y-.012,.012)*gs(Math.abs(x)-.03,.014);z+=.0045*gs(y+.053,.007)*gs(x,.018);z-=.003*gs(y+.068,.007)*gs(x,.02);z+=.004*gs(y+.088,.013)*gs(x,.02);z+=.003*gs(y+.012,.016)*gs(Math.abs(x)-.043,.014)}
  else z-=.006*gs(y-.02,.06);
  if(grow){const l=Math.hypot(x,y,z)||1;const k=grow(ph,th);x+=x/l*k;y+=y/l*k;z+=z/l*k}return v.set(x,y+CY,z+.012)}
function headGeo(grow){const P=[],U=[],I=[],v=new T.Vector3();for(let i=0;i<=LA;i++){const ph=Math.PI*i/LA;for(let j=0;j<=LO;j++){const s=j/LO*2-1,th=Math.sign(s)*Math.pow(Math.abs(s),1.45)*Math.PI;headPt(ph,th,grow,v);P.push(v.x,v.y,v.z);U.push(.5+th/6.28319,1-i/LA)}}
  for(let i=0;i<LA;i++)for(let j=0;j<LO;j++){const a=i*(LO+1)+j,b=a+1,c=a+LO+1,d=c+1;I.push(a,c,b,b,c,d)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();
  const n=g.attributes.normal;for(let i=0;i<=LA;i++){const a=i*(LO+1),b=a+LO;const x=n.getX(a)+n.getX(b),y=n.getY(a)+n.getY(b),z=n.getZ(a)+n.getZ(b),l=Math.hypot(x,y,z)||1;n.setXYZ(a,x/l,y/l,z/l);n.setXYZ(b,x/l,y/l,z/l)}return g}
const faces={};let hg=null;
function face(K,o){const key=[o.skin,o.hair,o.style==='bald',o.beard].join();if(faces[key])return faces[key];const sk=new T.Color(SK[o.skin||0]),css=c=>'#'+c.getHexString(),hc=new T.Color(o.hair||'#2a1d16');
  return faces[key]=K.tex(512,256,(c,W,Hh)=>{c.fillStyle=css(sk);c.fillRect(0,0,W,Hh);const uv=(x,y)=>{const ph=Math.acos(y/RY),s=Math.sin(ph),th=Math.asin(Math.max(-1,Math.min(1,x/(RX*s))));return[(.5+th/6.28319)*W,ph/Math.PI*Hh]};
    const blob=(x,y,rx,ry,col,a)=>{const [u,v]=uv(x,y);c.save();c.globalAlpha=a;c.translate(u,v);c.scale(rx,ry);const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(1,col.length===7?col+'00':'transparent');c.fillStyle=g;c.beginPath();c.arc(0,0,1,0,7);c.fill();c.restore()};
    const dk=css(shade(sk,.55)),rd=css(mixc(sk,'#c23a2e',.45));for(const s of [-1,1]){blob(s*.04,-.02,26,20,rd,.35);blob(s*.03,.012,24,14,dk,.4);blob(s*.012,-.031,6,4,css(shade(sk,.3)),.75);blob(s*.05,-.05,20,30,dk,.18)}blob(0,-.045,22,5,dk,.3);blob(0,-.072,22,6,dk,.35);
    if(o.beard){for(let i=0;i<1500;i++){const x=(Math.random()-.5)*.12,y=-.035-Math.random()*.075;const [u,v]=uv(x*Math.min(1,1.2+y*5),y);c.fillStyle=css(hc);c.globalAlpha=.28;c.fillRect(u,v,1.3,2)}c.globalAlpha=1}
    for(const s of [-1,1]){const [u,v]=uv(s*.0295,.0125);c.save();c.translate(u,v);c.scale(s,1);c.fillStyle='#f6f3ef';c.beginPath();c.moveTo(-12,1.5);c.quadraticCurveTo(-2,-7.5,12,-1);c.quadraticCurveTo(2,6.5,-12,1.5);c.fill();c.clip();c.fillStyle=o.eye||'#3b2517';c.beginPath();c.arc(-.4,-.8,4.9,0,7);c.fill();c.fillStyle='#0b0706';c.beginPath();c.arc(-.4,-.8,2.5,0,7);c.fill();c.fillStyle='rgba(255,255,255,.95)';c.beginPath();c.arc(1.4,-2.6,1.25,0,7);c.fill();c.fillStyle='rgba(20,10,8,.28)';c.fillRect(-14,-8,28,4.4);c.restore();
      c.save();c.translate(u,v);c.scale(s,1);c.strokeStyle='rgba(28,14,10,.9)';c.lineWidth=2;c.lineCap='round';c.beginPath();c.moveTo(-12,1.3);c.quadraticCurveTo(-2,-7.8,12.6,-1);c.stroke();c.strokeStyle='rgba(60,30,20,.35)';c.lineWidth=1;c.beginPath();c.moveTo(-11,-6);c.quadraticCurveTo(0,-11.5,12,-5.5);c.stroke();c.restore();
      const [bu,bv]=uv(s*.03,.0335);c.save();c.translate(bu,bv);c.scale(s,1);c.strokeStyle=css(shade(hc,.8));c.globalAlpha=.88;c.lineWidth=4.2;c.lineCap='round';c.beginPath();c.moveTo(-11,1.5);c.quadraticCurveTo(0,-4,8,-1.5);c.stroke();c.lineWidth=2.4;c.lineTo(14,2.5);c.stroke();c.restore()}
    const [mu,mv]=uv(0,-.0545);const lip=css(mixc(sk,'#a5342f',.42));c.fillStyle=lip;c.beginPath();c.moveTo(mu-15,mv);c.quadraticCurveTo(mu-5,mv-5,mu,mv-3);c.quadraticCurveTo(mu+5,mv-5,mu+15,mv);c.quadraticCurveTo(mu,mv+7.5,mu-15,mv);c.fill();c.strokeStyle='rgba(60,18,14,.75)';c.lineWidth=1.5;c.beginPath();c.moveTo(mu-15,mv);c.quadraticCurveTo(mu,mv+1.6,mu+15,mv);c.stroke();
    if(o.style!=='bald'){c.fillStyle=css(shade(hc,.8));c.globalAlpha=.9;c.fillRect(0,0,W,Hh*.24);c.fillRect(0,0,W*.27,Hh*.52);c.fillRect(W*.73,0,W*.27,Hh*.52)}})}
/* 髪とかぶり物：頭の網目をふくらませる */
const edge=(line,th,soft=.09)=>(ph,t,inn=-.012)=>{const l=line(Math.abs(t)),k=(l-ph)/soft;return k<=0?inn:k<1?inn+(th(ph,t)-inn)*Math.sqrt(k):th(ph,t)};
const LINE={hair:a=>a<.75?.88+a*.1:a<1.25?.955+(a-.75)*.95:a<1.75?1.43+(a-1.25)*.75:1.8+Math.min(.5,(a-1.75)*.55),cap:a=>1.12+.1*Math.min(1,a/2),helm:a=>a<.8?1.02:a<1.2?1.02+(a-.8)*1.9:1.8,swim:a=>a<1?1.02+.1*a:1.3+Math.min(.45,(a-1)*.5),bike:a=>1.05+.12*Math.min(1,a/2.5)};
function headwear(K,o,head){const add=(g,c,r=.8,x,y=0,z=0,sx=1,sy=1,sz=1,mt=0)=>{const m=K.mesh(g,K.std(c,r,mt));if(x!=null){m.position.set(x,y,z);m.scale.set(sx,sy,sz)}head.add(m);return m};
  const hc=o.hair||'#2a1d16',hat=o.hat;const st=o.style||'short';const grow=(line,th,s)=>{const f=edge(line,th,s);return headGeo((p,t)=>f(p,t))};
  if(st!=='bald'&&!['helmet','bike','swim','ski','mask'].includes(hat)){const vol=st==='buzz'?.004:st==='long'||st==='pony'||st==='bun'?.012:.0145,cap=hat==='cap';const n=(p,t)=>vol*(cap&&p<1.2?.35:1)*(1+.25*Math.sin(t*7+p*5)*Math.sin(p*9+t*3)+(st==='short'?.55*Math.max(0,Math.cos(t))*Math.max(0,1-Math.abs(p-.65)/.5):0));
    const ln=st==='pony'||st==='bun'||st==='long'?a=>LINE.hair(a)+(a>1.6?.12:0):LINE.hair;const m=add(grow(ln,n,.13),hc,.62);m.material.side=T.DoubleSide;
    if(st==='pony'){add(new T.CapsuleGeometry(.028,.16,6,12),hc,.6,0,.05,-.125,1,1,.8).rotation.x=.35;add(new T.TorusGeometry(.022,.009,8,16),o.kit.trim||'#ffffff',.6,0,.135,-.098)}
    if(st==='bun')add(new T.SphereGeometry(.042,16,12),hc,.65,0,.165,-.095);
    if(st==='long')add(new T.CapsuleGeometry(.065,.09,6,14),hc,.62,0,.03,-.055,1.05,1,.62)}
  const hk=o.hatC||o.kit.trim||o.kit.shirt||'#222';const dome=(ln,t,c,r,m)=>{const q=add(grow(ln,()=>t,.05),c,r,null,0,0,1,1,1,m);q.material.side=T.DoubleSide;return q};
  const visor=(c,y=.165,z=.095,l=.075,w=.075,ti=.16)=>{const s=new T.Shape();s.moveTo(-w,0);s.quadraticCurveTo(-w*.9,l*1.25,0,l*1.3);s.quadraticCurveTo(w*.9,l*1.25,w,0);s.quadraticCurveTo(0,l*.35,-w,0);const g=new T.ExtrudeGeometry(s,{depth:.005,bevelEnabled:true,bevelSize:.002,bevelThickness:.002,bevelSegments:2,curveSegments:14});g.rotateX(Math.PI/2);const q=add(g,c,.7,0,y,z-.02);q.rotation.x=ti};
  if(hat==='cap'){dome(LINE.cap,.0165,hk,.85);visor(o.visC||hk,.142,.082);add(new T.SphereGeometry(.007,8,6),hk,.8,0,.235,.01)}
  if(hat==='helmet'){dome(a=>a<.75?1.08:a<1.1?1.08+(a-.75)*2.2:1.85,.026,hk,.22,.05);visor(hk,.152,.102,.05,.07,.12)}
  if(hat==='swim')dome(LINE.swim,.006,hk,.35);
  if(hat==='bike'){const q=dome(LINE.bike,.032,hk,.3);q.scale.set(1.02,1.02,1.12);for(const x of [-.035,0,.035])add(new T.CapsuleGeometry(.008,.11,4,8),'#101218',.6,x,.215-Math.abs(x)*.2,-.02).rotation.x=1.5}
  if(hat==='ski'){dome(a=>a<.8?1.02:1.95,.028,hk,.25);const g=add(new T.TorusGeometry(.088,.024,10,24,2.5),'#11131a',.35,0,.108,.012,1,1,1);g.rotation.set(1.57,0,.33);const l=add(new T.SphereGeometry(.1,20,10,.62,1.9,1.33,.5),o.lens||'#ff9a2e',.08,0,.105,.03,.9,1,.95,.75);l.rotation.y=0}
  if(hat==='goggle'||hat==='swim'){for(const x of [-.0295,.0295])add(new T.SphereGeometry(.0165,12,8),'#12202c',.1,x,.104,.098,1.15,.8,.5,.4);const g=add(new T.TorusGeometry(.087,.0032,6,28),'#12202c',.5,0,.108,.008,.98,1.14,1);g.rotation.x=1.53}
  if(hat==='mask'){const q=add(headGeo(()=>.026),'#2b3038',.55,null,0,0,1,1,1,.55);q.material.map=K.tex(64,64,(c,w)=>{c.fillStyle='#4a525e';c.fillRect(0,0,w,w);c.fillStyle='#0b0d12';for(let i=0;i<8;i++)for(let j=0;j<8;j++)c.fillRect(i*8+1.5,j*8+1.5,5.5,5.5)},[18,14]);add(headGeo((p,t)=>Math.abs(t)>1.35||p<.7||p>2.5?.034:.01),'#f4f6fa',.8);add(new T.CylinderGeometry(.07,.1,.09,16,1,true),'#f4f6fa',.8,0,-.045,.02).material.side=T.DoubleSide}
  if(hat==='band'){const q=add(headGeo((p,t)=>{const l=.98+.32*Math.min(1,Math.abs(t)/1.6);return Math.abs(p-l)<.12?.0175:-.02}),hk,.85)}}

H.make=(K,o)=>{T=K.T;o=Object.assign({skin:0,hair:'#2a1d16',style:'short'},o);o.kit=Object.assign({shirt:'#2f7bff',shorts:'#ffffff',socks:'#ffffff',shoes:'#22242c'},o.kit);const s=o.scale||1;
  const g=new T.Group(),B=new T.Group();g.add(B);g.scale.setScalar(s);const bones=BN.map(b=>{const q=new T.Bone();q.position.set(b[1],b[2],b[3]);return q});BN.forEach((b,i)=>{if(b[0]>=0)bones[b[0]].add(bones[i])});
  if(o.w||o.fat){const k=((1+(o.fat||0)*.55)*(o.w||1)-1)*.11;bones[5].position.x+=k;bones[8].position.x-=k}
  const geo=body(o);const mat=H.mat({},o.rim==null?.26:o.rim);const m=new T.SkinnedMesh(geo,mat);m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;m.add(bones[0]);bones[0].position.y=HIP;m.updateMatrixWorld(true);m.bind(new T.Skeleton(bones));m.position.y=-HIP;B.add(m);B.position.y=HIP;
  if(o.w||o.fat){/* 肩を広げた分だけ、腕の点も外へ */const a=geo.attributes.position,si=geo.attributes.skinIndex,k=((1+(o.fat||0)*.55)*(o.w||1)-1)*.11;for(let i=0;i<a.count;i++){const b=si.getX(i);if(b>=5&&b<=7||si.getY(i)>=5&&si.getY(i)<=7)a.setX(i,a.getX(i)+k);else if(b>=8&&b<=10||si.getY(i)>=8&&si.getY(i)<=10)a.setX(i,a.getX(i)-k)}}
  const head=bones[4];hg=hg||headGeo();const hm=new T.Mesh(hg,H.mat({vertexColors:false,map:face(K,o),roughness:.58},o.rim==null?.2:o.rim*.8));hm.castShadow=true;hm.receiveShadow=true;head.add(hm);
  if(o.hat!=='helmet'&&o.hat!=='ski'&&o.hat!=='mask')for(const x of [-1,1]){const e=K.mesh(new T.SphereGeometry(.024,12,10),K.std(shade(SK[o.skin||0],.93),.6),false);e.scale.set(.38,1.18,.78);e.position.set(x*.0765,.096,.002);e.rotation.set(-.15,x*.35,0);head.add(e)}
  head.scale.setScalar(o.hs||1.07);headwear(K,o,head);
  /* 背番号 */
  if(o.kit.num!=null){const t=K.tex(128,128,(c,w)=>{c.clearRect(0,0,w,w);c.textAlign='center';c.fillStyle=o.kit.numC||'#fff';c.font='900 92px "Arial Narrow",-apple-system,system-ui';c.fillText(o.kit.num,64,100);if(o.kit.name){c.font='800 22px system-ui';c.fillText(o.kit.name,64,20)}});const w=(o.w||1)*(1+(o.fat||0)*.55),d=1+(o.fat||0);
    const pg=new T.CylinderGeometry(.196*w,.19*w,.25,12,1,true,Math.PI-.72,1.44);const q=new T.Mesh(pg,new T.MeshStandardMaterial({map:t,transparent:true,roughness:.8,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));q.scale.z=.735*d;q.position.set(0,.035,-.004);bones[2].add(q);
    if(o.kit.front!==0){const f=q.clone();f.geometry=new T.CylinderGeometry(.199*w,.196*w,.12,10,1,true,-.4,.8);f.scale.z=.79*d;f.position.set(0,.05,.004);bones[2].add(f)}}
  if(o.kit.extra)o.kit.extra(bones,K);
  /* みんなの着せかえ（ぼうし・顔・背中） */
  const tool=new T.Group();bones[2].add(tool);
  K.scene.add(g);
  const P=Float32Array.from(REST),Tg=Float32Array.from(REST),A=new Float32Array(N),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),q1=new T.Quaternion(),q2=new T.Quaternion(),e1=new T.Euler(0,0,0,'YXZ'),m1=new T.Matrix4(),t1=V(),d1=V(),d2=V(),po=V(),x1=V(),y1=V(),z1=V(),el=V(),s0=V(),tdv=V(),hq=new T.Quaternion(),cq=new T.Quaternion();
  /* 2 本の骨の逆運動学。sg=-1 はひじ、+1 はひざ */
  function ik(up,lo,tx,ty,tz,a,b,px,py,pz,sg){s0.copy(up.position);t1.set(tx,ty,tz).sub(s0);let d=t1.length();const mx=(a+b)*.9985;if(d>mx){t1.multiplyScalar(mx/d);d=mx}if(d<.09){t1.set(0,-1,.2).multiplyScalar(.09);d=t1.length()}d1.copy(t1).divideScalar(d);po.set(px,py,pz);po.addScaledVector(d1,-po.dot(d1));if(po.lengthSq()<1e-6)po.set(0,0,sg).addScaledVector(d1,-d1.z*sg);po.normalize();
    const c=Math.max(-1,Math.min(1,(a*a+d*d-b*b)/(2*a*d))),si=Math.sqrt(1-c*c);el.copy(d1).multiplyScalar(a*c).addScaledVector(po,a*si);d2.copy(t1).sub(el).normalize();y1.copy(el).normalize().negate();z1.copy(po).multiplyScalar(sg);z1.addScaledVector(y1,-z1.dot(y1)).normalize();x1.crossVectors(y1,z1);m1.makeBasis(x1,y1,z1);up.quaternion.setFromRotationMatrix(m1);
    const th=Math.acos(Math.max(-1,Math.min(1,-d2.dot(y1))));lo.quaternion.setFromAxisAngle(x1.set(1,0,0),sg*th);return t1}
  let act=null,aw=0,bw=0,ph=Math.random()*6,yaw=o.yaw||0,gait=0,stiff=16;const idle=Math.random()*9;let clock=0;const handR=V();
  const h={g,B,bones,tool,head,mat,P,o,get yaw(){return yaw},set yaw(v){yaw=v},get acting(){return !!act},get actT(){return act?act.t:-1},get clip(){return act&&act.c},
    base(p,k){Tg.set(p);if(k!=null)stiff=k;return h},target(){return Tg},snap(p){Tg.set(p);P.set(p);act=null;return h},
    act(c,{sp=1,hold=false,from=0,mix=.09}={}){act={c,t:from,sp,hold,mix};return h},stop(){act=null},setT(t){if(act)act.t=t},
    /* 走る：vx,vz は世界での速さ(m/s)、yw は体の向き */
    run(dt,vx,vz,yw,{ready,lean=1,arms=1}={}){dt=Math.max(0,Math.min(.1,dt||0));vx=vx||0;vz=vz||0;if(yw!=null&&yw-yw===0){let d=yw-yaw;d=Math.atan2(Math.sin(d),Math.cos(d));yaw+=d*Math.min(1,dt*12)}const v=Math.hypot(vx,vz)/s,c=Math.cos(yaw),n=Math.sin(yaw),fz=(vx*n+vz*c)/s,fx=(vx*c-vz*n)/s;gait+=(Math.min(1,v/2.2)-gait)*Math.min(1,dt*10);
      const base=ready||REST;Tg.set(base);if(gait<.02)return h;const run=Math.min(1,Math.max(0,(v-1.6)/3.5)),st=.34+v*.085+run*.1,fr=Math.min(3.6,Math.max(1.5,v/(st*2.15)));ph+=dt*fr*Math.PI*2;const G=gait,ux=v>.1?fx/v:0,uz=v>.1?fz/v:1;
      const foot=(p,i,sd)=>{const u=((p/(Math.PI*2))%1+1)%1,sw=.42+.16*run;let a,y;if(u<1-sw){a=1-2*u/(1-sw);y=0}else{const k=(u-1+sw)/sw;a=-1+2*sm(k);y=Math.sin(k*Math.PI)*(.09+.27*run)*(1+.35*run*(k<.5?1:0));}const L=st*(.62+.2*run);Tg[i]+=(sd*(.075-.02*run)+ux*a*L-Tg[i])*G;Tg[i+1]+=(y-Tg[i+1])*G;Tg[i+2]+=(uz*(a*L-.04*run)-Tg[i+2])*G;return{a,y,u}};
      const l=foot(ph,23,1),r=foot(ph+Math.PI,26,-1);Tg[29]+=((l.y>.02?.55*run+.25:0)*(l.a<0?1:-.3)-Tg[29])*G;Tg[30]+=((r.y>.02?.55*run+.25:0)*(r.a<0?1:-.3)-Tg[30])*G;
      Tg[1]+=(-.035-.03*run+Math.abs(Math.sin(ph))*.05*(.4+run)-Tg[1])*G;Tg[3]+=(.05+.16*run*Math.max(0,uz)*lean)*G;Tg[4]+=Math.sin(ph)*-.13*G*uz;Tg[6]+=.07*run*G*lean;Tg[7]+=Math.sin(ph)*.27*G*uz;Tg[5]+=Math.cos(ph)*.03*G;Tg[9]-=.02;
      if(arms){const w=G*arms*(.45+.55*run),sL=-l.a,sR=-r.a,by=-.42+.2*run;const arm=(i,sd,q)=>{const fw=q>0;Tg[i]+=(sd*(.25-.09*Math.max(0,q)*run)-Tg[i])*w;Tg[i+1]+=(by+(fw?.16*q*run:.03)-Tg[i+1])*w;Tg[i+2]+=((.1+.05*run)+q*(.2+.12*run)-Tg[i+2])*w};arm(11,1,sL);arm(14,-1,sR)}
      return h},
    update(dt){dt=Math.max(0,Math.min(.1,dt||0));clock+=dt;const k=1-Math.exp(-dt*stiff);
      if(act){act.t+=dt*act.sp;aw=Math.min(1,aw+dt/act.mix);H.at(act.c,act.t,A);if(act.t>=act.c.d&&!act.hold)act=null}else aw=Math.max(0,aw-dt/.16);
      const w=sm(aw);for(let i=0;i<N;i++){const t=Tg[i]+(w?(A[i]-Tg[i])*w:0);/* 値が壊れた姿勢は使わない */if(t-t!==0)continue;P[i]+=(t-P[i])*(act?Math.max(k,1-Math.exp(-dt*60)):k)}
      const br=Math.sin(clock*1.9+idle)*.006,b=bones,p=P;
      B.position.y=HIP+p[43];B.rotation.set(p[39],p[40],p[41],'YXZ');g.rotation.y=yaw;
      b[0].position.set(p[0],HIP+p[1]+br*.4,p[2]);b[0].quaternion.setFromEuler(e1.set(p[3],p[4],p[5],'YXZ'));
      q1.setFromEuler(e1.set(p[6]*.45,p[7]*.42,p[8]*.45,'YXZ'));b[1].quaternion.copy(q1);q1.setFromEuler(e1.set(p[6]*.55-br*1.5,p[7]*.58,p[8]*.55,'YXZ'));b[2].quaternion.copy(q1);
      /* 顔は体が回っても、見ている方を向く */
      cq.copy(b[0].quaternion).multiply(b[1].quaternion).multiply(b[2].quaternion);hq.setFromEuler(e1.set(p[9],p[10],0,'YXZ'));q2.copy(cq).invert().multiply(hq);q1.identity().slerp(q2,.42);b[3].quaternion.copy(q1);q1.identity().slerp(q2,.5);b[4].quaternion.copy(q1);
      /* 腕 */
      const cy=SY;ik(b[8],b[9],p[14],cy+p[15],p[16],UA,FA,p[20],p[21],p[22],-1);handR.copy(s0).add(t1);
      tdv.set(p[33],p[34],p[35]).normalize();tool.position.copy(handR).addScaledVector(d2,.06);q1.setFromUnitVectors(y1.set(0,1,0),tdv);q2.setFromAxisAngle(y1,p[36]);tool.quaternion.copy(q1).multiply(q2);
      let lx=p[11],ly=cy+p[12],lz=p[13];if(p[37]>.01){const u=p[37],o2=p[38];lx+=(tool.position.x+tdv.x*o2-lx)*u;ly+=(tool.position.y+tdv.y*o2-ly)*u;lz+=(tool.position.z+tdv.z*o2-lz)*u}
      ik(b[5],b[6],lx,ly,lz,UA,FA,p[17],p[18],p[19],-1);const f=p[42];b[7].scale.set(1+f*.25,1-f*.38,1);b[10].scale.copy(b[7].scale);b[7].rotation.z=f*-.2;b[10].rotation.z=f*.2;
      /* 脚：足の位置を腰から見た位置に直す */
      q2.copy(b[0].quaternion).invert();for(const [i,fi,sd] of [[11,23,1],[14,26,-1]]){const a=sd>0?p[29]:p[30],yw=sd>0?p[31]:p[32],sa=Math.sin(a),ca=Math.cos(a);/* つま先立ちで足首が上がる */const oy=ANK+Math.max(0,sa)*.11,oz=Math.max(0,sa)*.05;
        x1.set(p[fi],p[fi+1]+oy,p[fi+2]+oz).sub(b[0].position).applyQuaternion(q2);const tx=x1.x,ty=x1.y,tz=x1.z;po.set(Math.sin(yw)*.9+sd*.08,.12,Math.cos(yw)).applyQuaternion(q2);ik(b[i],b[i+1],tx,ty,tz,TH,SH,po.x,po.y,po.z,1);
        /* 足の裏を地面に合わせる */hq.copy(b[0].quaternion).multiply(b[i].quaternion).multiply(b[i+1].quaternion).invert();q1.setFromEuler(e1.set(a,yw,0,'YXZ'));b[i+2].quaternion.copy(hq.multiply(q1))}
    },
    hand(i,v){return bones[i?10:7].getWorldPosition(v)},toolTip(l,v){tool.updateWorldMatrix(true,false);return v.set(0,l,0).applyMatrix4(tool.matrixWorld)},
    foot(i,v){return bones[i?16:13].getWorldPosition(v)},show(v){g.visible=v}};
  if(o.av)H.dress(K,h,o.av);h.update(0);return h};
/* 着せかえを人体に合わせる：ぼうし・顔は頭へ、背中の物は胸へ */
H.dress=(K,h,code)=>{code=String(code||'0.0.0');if(h.av===code)return;h.av=code;for(const q of h.gear||[])q.parent&&q.parent.remove(q);h.gear=[];const [a,b,c]=code.split('.');const wear=(cd,bone,sc,x,y,z)=>{const w={mat:K.std(h.o.kit.shirt,.6),body:new T.Group()};K.dress(w,cd);const q=w.gear;q.scale.setScalar(sc);q.position.set(x,y,z);bone.add(q);h.gear.push(q)};if(!h.o.hat){if(+a)wear(a+'.0.0',h.bones[4],.115,0,-.055,.008)}if(+b&&!['mask','ski','swim'].includes(h.o.hat))wear('0.'+b+'.0',h.bones[4],.098,0,-.045,.028);if(+c)wear('0.0.'+c,h.bones[2],.2,0,-.16,.03)};
/* 参加者の見た目：席ごとに肌・髪・体格を変える */
H.LOOK=[{skin:0,hair:'#1d1512',style:'short'},{skin:3,hair:'#120d0b',style:'buzz',beard:1},{skin:1,hair:'#6a4526',style:'pony'},{skin:4,hair:'#0e0b0a',style:'short'},{skin:0,hair:'#c79a52',style:'bun'},{skin:2,hair:'#1a1310',style:'short',beard:1},{skin:1,hair:'#8a3f1f',style:'short'},{skin:2,hair:'#231814',style:'pony'}];
H.look=(i,x)=>Object.assign({},H.LOOK[((i%8)+8)%8],x);
/* 対戦ゲーム用：着せかえを席に合わせて更新する */
H.seat=(K,h,i)=>{const a=K.seatAv&&K.seatAv[i];if(a&&h.av!==a&&!(K.seatAv.solo&&i>0)/* 相手がコンピューターなら競技らしい姿のまま */)H.dress(K,h,a)};
})();
/* どの競技でも使う動作 */
(()=>{const H=window.Human,P=H.pose,C=H.clip,M=H.M={};
M.ready=P({hip:[0,-.13,-.04],hr:[.22,0,0],sp:[.2,0,0],lh:[.3,-.3,.3],rh:[-.3,-.3,.3],lf:[.2,0,.05],rf:[-.2,0,-.02],look:[-.02,0]});
M.stand=P({lh:[.27,-.46,.06],rh:[-.27,-.46,.06]});
M.hips=P({lh:[.2,-.36,.06],rh:[-.2,-.36,.06],le:[1,-.1,-.5],re:[-1,-.1,-.5],lf:[.15,0,.02],rf:[-.15,0,-.02]});
const up={lh:[.38,.42,.08],rh:[-.38,.42,.08],le:[.8,.2,-.2],re:[-.8,.2,-.2],look:[-.25,0],sp:[-.15,0,0],fist:1};
M.joy=C([[0,{hip:[0,-.16,0],hr:[.2,0,0],lh:[.3,-.3,-.1],rh:[-.3,-.3,-.1],fist:1}],[.2,Object.assign({hip:[0,.02,0],hr:[0,0,0],lift:.12},up)],[.42,{lift:.3,lf:[.14,.05,-.12],rf:[-.12,.02,.05]}],[.62,{lift:.02,hip:[0,-.1,0],lf:[.14,0,0],rf:[-.14,0,0]}],[.85,{lift:.24,hip:[0,0,0],lf:[.12,.04,.05],rf:[-.14,.03,-.12]}],[1.1,{lift:0,hip:[0,-.08,0],lf:[.16,0,0],rf:[-.16,0,0]}],[1.5,{hip:[0,-.02,0],lh:[.34,.4,.12],rh:[-.34,.4,.12]}],[2.2,{}]]);
M.pump=C([[0,{lh:[.25,-.42,.1],rh:[-.3,-.1,.3],hip:[0,-.05,0]}],[.18,{rh:[-.32,.3,.12],sp:[-.12,-.2,0],fist:1,look:[-.15,0]}],[.36,{rh:[-.24,-.22,.24],hip:[0,-.17,0],hr:[.18,0,0],sp:[.2,.2,0],lf:[.2,0,.1],rf:[-.2,0,-.08],lh:[.28,-.3,.18]}],[.9,{}],[1.3,{hip:[0,-.02,0],hr:[0,0,0],sp:[0,0,0]}]]);
M.sad=C([[0,{}],[.4,{lh:[.12,.27,.02],rh:[-.12,.27,.02],le:[1,.4,.2],re:[-1,.4,.2],look:[.3,0],hip:[0,-.03,0],sp:[.1,0,0]}],[1.8,{look:[.45,.1],sp:[.2,0,0]}],[2.4,{}]]);
M.drop=C([[0,{}],[.45,{lh:[.26,-.4,.24],rh:[-.26,-.4,.24],hr:[.75,0,0],sp:[.3,0,0],hip:[0,-.1,-.12],look:[.7,0],lf:[.17,0,.02],rf:[-.17,0,0]}],[2.2,{}]]);
M.clap=C([[0,{lh:[.1,-.12,.38],rh:[-.1,-.12,.38]}],[.13,{lh:[.025,-.1,.38],rh:[-.025,-.1,.38]}],[.3,{lh:[.12,-.12,.38],rh:[-.12,-.12,.38]}],[.43,{lh:[.025,-.1,.38],rh:[-.025,-.1,.38]}],[.6,{lh:[.12,-.12,.38],rh:[-.12,-.12,.38]}],[.73,{lh:[.025,-.1,.38],rh:[-.025,-.1,.38]}],[.95,{}]]);
/* 右足で蹴る（当たるのは .3 秒） */
M.kick=C([[0,{lf:[.12,.1,.2],rf:[-.1,.02,-.38],fp:[-.2,.6],hip:[0,-.06,-.02],hr:[-.08,-.25,0],lh:[.5,-.05,.05],rh:[-.42,-.28,-.12],sp:[0,.2,0]}],[.14,{lf:[.13,0,.02],rf:[-.16,.42,-.5],fp:[0,.9],hr:[-.12,-.42,.1],sp:[-.08,.5,0],lh:[.52,.04,.15],rh:[-.4,-.25,-.25],hip:[0,-.1,-.12]}],[.3,{rf:[-.07,.08,.34],fp:[0,.75],hr:[.05,.18,.08],sp:[.22,-.2,0],hip:[0,-.07,-.02],lh:[.4,-.1,-.12],rh:[-.4,-.12,.22],look:[.25,0]}],[.46,{rf:[.1,.72,.72],fp:[.35,.6],hr:[-.05,.45,.1],sp:[.35,-.5,0],hip:[0,.02,.05],lh:[.35,-.2,-.25],rh:[-.3,-.02,.35],look:[0,0]}],[.75,{rf:[-.02,.2,.45],fp:[.2,.1],hr:[.05,.2,0],hip:[0,-.04,.1],sp:[.15,-.2,0]}],[1,P({rf:[-.13,0,.2],lf:[.12,0,0]})]]);
/* 跳びつく：side=+1 は自分の左。高さ y。t=0..0.45 で伸びきる */
M.dive=(side,y=.8,far=1)=>{const s=side,lo=y<.75,hi=y>1.55,an=lo?1.42:hi?.72:1.08,ex=Math.min(1,far);const base={hip:[0,-.24,0],hr:[.25,0,0],sp:[.2,0,0],lf:[.24,0,.05],rf:[-.24,0,.05],lh:[.3,-.25,.3],rh:[-.3,-.25,.3]};const c=C([[0,base],[.12,{hip:[.12,-.36,0],hr:[.2,0,-.3],lf:[.34,0,.05],rf:[-.26,0,0],lh:[.35,-.05,.25],rh:[-.05,-.05,.35]}],[.34,{all:[0,0,-an*ex],lift:lo?-.3:hi?.42:.12,hip:[0,0,0],hr:[0,0,0],sp:[.02,.15,-.12],lf:[.16,.16,-.12],rf:[-.02,.34,-.3],fp:[.7,.8],lh:[.16,.52,.14],rh:[-.02,.5,.2],le:[.8,.1,.2],re:[-.6,.2,.4],look:[-.1,.2]}],[.5,{}],[.78,{all:[0,0,-1.5*ex],lift:-.78,lh:[.18,.46,.2],rh:[0,.42,.25]}],[1.6,{lh:[.2,.2,.3],rh:[-.05,.15,.32],rf:[-.05,.2,-.1]}]]);return s>0?c:H.flipClip(c)};
/* 右手で投げる（離すのは .42 秒） */
M.throw=C([[0,{hr:[0,-.9,0],sp:[0,-.5,0],look:[0,0],rh:[-.3,-.05,-.1],lh:[.3,.05,.3],lf:[.1,.12,.25],rf:[-.12,0,-.12]}],[.18,{hr:[0,-.95,0],sp:[-.05,-.6,0],rh:[-.42,.2,-.2],re:[-1,-.2,-.6],lf:[.12,.03,.5],hip:[0,-.1,.08],lh:[.4,.1,.32]}],[.34,{hr:[.05,-.1,0],sp:[-.1,-.35,.1],rh:[-.38,.36,-.06],lf:[.12,0,.55],hip:[0,-.14,.24],lh:[.32,-.15,.15]}],[.42,{hr:[.12,.25,0],sp:[.15,.3,.1],rh:[-.25,.42,.36],hip:[0,-.12,.34]}],[.58,{hr:[.3,.6,0],sp:[.4,.7,0],rh:[.18,-.35,.4],lh:[.3,-.25,-.1],hip:[0,-.12,.42],rf:[-.1,.2,-.1],fp:[0,.8]}],[.95,P({hip:[0,-.06,.45],lf:[.14,0,.5],rf:[-.14,0,.4]})]]);
/* 両手を上げて取る */
M.catch=C([[0,{}],[.16,{lh:[.1,.3,.34],rh:[-.08,.3,.36],le:[1,-.4,0],re:[-1,-.4,0],look:[-.4,0]}],[.4,{}],[.7,{lh:[.1,-.1,.3],rh:[-.1,-.1,.3],look:[0,0]}]]);
})();
/* 対戦ゲームの人形（K.team）を、そのまま人体に置きかえる。使い方は K.team と同じ。
   opt: look(i) 見た目 / ready 構え / moves(h,p,i,S,q) 状態の変わり目に動作を出す */
(()=>{const H=window.Human;
const up={lh:[.3,.48,.1],rh:[-.3,.48,.1]};
H.team=(K,colors,scale,each,opt={})=>{const L=[],side=!!opt.side,sc=scale*1.42,tmp=new Float32Array(H.REST.length);let ring=null;const slot=k=>H.KEYS[k][0];return(S,me,dt,local)=>{if(!ring&&!side)ring=K.ring(scale*1.35,'#ffffff');
  while(L.length<S.p.length){const i=L.length,c=colors[i%4],o=opt.look?opt.look(i,c):{};const h=H.make(K,H.look(i+(opt.seed||0),Object.assign({scale:sc,kit:Object.assign({shirt:c,shorts:'#f4f5f8',socks:c,shoes:'#20222b',num:i+1},o.kit)},Object.assign({},o,{kit:Object.assign({shirt:c,shorts:'#f4f5f8',socks:c,shoes:'#20222b',num:i+1},o.kit)}))));h.yaw=opt.yaw!=null?opt.yaw:side?(i%2?-1:1)*1.3:(i%2?0:Math.PI);h.squash=()=>{};h.jump=()=>{};h.body=h.B;L.push({w:h,x:null,y:null,v:0})}
  L.forEach((q,i)=>{const p=S.p[i],h=q.w;h.show(!!p);if(!p)return;if(!local||i===0)H.seat(K,h,i);const [x,y]=opt.pos?opt.pos(p,i,S):[p.x,p.y];if(q.x==null){q.x=x;q.y=y}const dx=x-q.x,dy=y-q.y,d=Math.hypot(dx,dy),jump=d>.2;q.x=x;q.y=y;const vx=jump||dt<=0?0:dx*K.U/dt,vz=jump||dt<=0?0:dy*K.U/dt;q.vx=(q.vx||0)+(vx-(q.vx||0))*Math.min(1,dt*14);q.vz=(q.vz||0)+(vz-(q.vz||0))*Math.min(1,dt*14);const sp=Math.hypot(q.vx,q.vz);q.v+=(Math.min(1.4,sp/K.U/.5)-q.v)*Math.min(1,dt*14);
    const ex=each?each(h,p,i,q.v,dt,S,q)||{}:{};let dir=ex.dir;if(dir==null&&sp>.5&&!jump)dir=side?(q.vx>0?1.35:-1.35):Math.atan2(q.vx,q.vz);
    if(!ex.hold)K.put(h.g,x,y,ex.h||0);h.run(dt,q.vx,side?0:q.vz,dir==null?null:dir,{ready:ex.ready||opt.ready||H.M.stand,arms:ex.armsK});const P=h;if(ex.lean||ex.arms||ex.crouch||ex.roll){tmp.set(P.target());if(ex.lean){tmp[slot('hr')]+=ex.lean*.8;tmp[slot('sp')]+=ex.lean*.4}if(ex.arms){for(const k in up)for(let j=0;j<3;j++)tmp[slot(k)+j]+=(up[k][j]-tmp[slot(k)+j])*Math.min(1,ex.arms)}if(ex.crouch)tmp[1]-=ex.crouch;if(ex.roll)tmp[slot('all')+2]=ex.roll;P.base(tmp)}else if(tmp[slot('all')+2]){tmp[slot('all')+2]=0}
    if(opt.moves)opt.moves(h,p,i,S,q,dt);h.update(dt);
    if(ring&&i===me&&!local&&!ex.noRing){ring.visible=true;K.put(ring,x,y,.004)}});if(ring&&(local||!S.p[me]))ring.visible=false;return L}}})();
/* 球技と武道の動作 */
(()=>{const H=window.Human,P=H.pose,C=H.clip,M=H.M;
/* 頭の上から打つ（当たるのは .16 秒）。道具は右手の先へまっすぐ */
M.smash=C([[0,{hr:[-.05,-.6,0],sp:[-.22,-.45,.12],rh:[-.36,.2,-.16],re:[-1,.1,-.5],lh:[.24,.4,.28],td:[-.3,.4,-.9],look:[-.35,0]}],[.09,{hr:[0,-.1,0],sp:[-.2,-.1,.12],rh:[-.24,.44,-.02],td:[-.15,.6,-.75]}],[.16,{hr:[.1,.2,0],sp:[.12,.2,.05],rh:[-.14,.5,.22],lh:[.28,.05,.2],td:[-.05,.85,.5]}],[.27,{hr:[.25,.45,0],sp:[.4,.4,0],rh:[.12,-.2,.45],td:[.3,-.75,.6],lh:[.3,-.25,0],look:[.1,0]}],[.5,{}],[.62,{hr:[.1,.1,0],sp:[.1,0,0]}]]);
M.under=C([[0,{hr:[.1,-.5,0],sp:[.1,-.3,0],rh:[-.42,-.4,-.15],td:[-.4,-.7,-.5],lh:[.35,-.1,.3]}],[.1,{hr:[.2,-.05,0],sp:[.2,0,0],rh:[-.24,-.44,.32],td:[-.2,-.6,.75],hip:[0,-.12,.05]}],[.22,{hr:[0,.3,0],sp:[-.05,.25,0],rh:[-.02,.12,.45],td:[.1,.85,.4]}],[.45,{}],[.6,{hr:[.1,0,0],sp:[.1,0,0]}]]);
M.racket=P({hip:[0,-.14,0],hr:[.18,0,0],sp:[.15,0,0],lf:[.22,0,.03],rf:[-.22,0,0],rh:[-.26,-.16,.34],lh:[.24,-.18,.3],td:[.15,.8,.5],look:[-.05,0],fist:1});
M.fist=P({fist:1});
/* 綱を引く */
M.pull=k=>P({hip:[0,-.16-k*.14,-.2-k*.16],hr:[-.22-k*.32,.5,0],sp:[-.1+k*.1,.25,0],lf:[.14,0,.42],rf:[-.16,0,-.1-k*.06],ty:[.1,-.7],lh:[.16,-.42,.5],rh:[-.08,-.42,.28+(-k*.02)],look:[-.08,0],fist:1});
/* 弓を引く：k=0..1、an=矢の上向き */
M.draw=(k,an)=>P({hr:[0,-.95,0],sp:[-an*.25,-.45,0],look:[-an*.4,0],lf:[.06,0,.3],rf:[-.06,0,-.26],ty:[.5,-1.2],hip:[0,-.05,0],lh:[.62*Math.cos(an)*.9+.12,.02+Math.sin(an)*.55,.12],le:[.2,-1,.2],rh:[.22-k*.42,.05+Math.sin(an)*(.2-k*.3),.16],re:[-1,.25,-.2],fist:1});
/* 剣の構えと突き：k 踏みこみ、gv 高さ(-1..1) */
M.fence=(k,gv,back=0)=>P({hip:[0,-.17-k*.26,k*.3-back*.12],hr:[.02+k*.1,.95,0],sp:[.02+k*.12,.2,0],look:[0,0],rf:[-.02,0,.3+k*.72],lf:[.04,0,-.3-k*.2],ty:[1.45,-.05],fp:[k*.35,0],rh:[-.44-k*.2,-.13+gv*.17+k*.1,.3+k*.02],re:[-.5,-.8,-.1],td:[-.9,gv*.16-back*.4,.42],lh:[.4,.1-k*.35,-.12],le:[.5,-.2,-.6],fist:.8});
H.ghost=(h,on)=>{h.g.traverse(q=>{if(!q.isMesh)return;if(!q.userData.m)q.userData.m=q.material;if(on){if(!q.userData.gm){q.userData.gm=q.userData.m.clone();q.userData.gm.onBeforeCompile=q.userData.m.onBeforeCompile;q.userData.gm.transparent=true;q.userData.gm.opacity=.28}q.material=q.userData.gm}else q.material=q.userData.m})};
/* 道具 */
H.racket=(K,c='#d8dbe6',kind='bad')=>{const T=K.T,g=new T.Group(),k=kind==='ten'?1:.82,h=K.mesh(new T.CylinderGeometry(.015*k*1.1,.017*k*1.1,.2,10),K.std('#1c1e26',.8));h.position.y=.02;const s=K.mesh(new T.CylinderGeometry(kind==='ten'?.012:.005,kind==='ten'?.013:.006,.24,8),K.std(c,.3,.3));s.position.y=.22;const rw=kind==='ten'?.13:.1,rh=kind==='ten'?.17:.13,r=K.mesh(new T.TorusGeometry(1,kind==='ten'?.085:.06,8,32),K.std(c,.25,.3));r.scale.set(rw,rh,rw);r.position.y=.34+rh*.9;const n=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({map:K.tex(64,64,(x)=>{x.clearRect(0,0,64,64);x.strokeStyle='rgba(255,255,255,.95)';x.lineWidth=2;for(let i=0;i<64;i+=6){x.beginPath();x.moveTo(i,0);x.lineTo(i,64);x.moveTo(0,i);x.lineTo(64,i);x.stroke()}}),transparent:true,opacity:.75,side:T.DoubleSide,depthWrite:false}));n.scale.set(rw,rh,1);n.position.y=r.position.y;g.add(h,s,r,n);return g};
H.sword=(K,c)=>{const T=K.T,g=new T.Group(),b=K.mesh(new T.CylinderGeometry(.004,.009,.98,8),K.std('#eef3fb',.15,.9)),gd=K.mesh(new T.SphereGeometry(.07,18,10,0,6.3,0,1.35),K.std('#dfe5ee',.2,.85)),h=K.mesh(new T.CylinderGeometry(.013,.013,.16,8),K.std(c,.7));b.position.y=.56;gd.position.y=.02;h.position.y=-.03;g.add(b,gd,h);return g};
})();
