p='shared/court.js';s=open(p).read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:70]);s=s.replace(a,b)
# 速さと届く幅
r("sgn=i=>i?-1:1,PATH=new WeakMap()","sgn=i=>i?-1:1,/* 卓球：球の進む速さと、ラケットが届く横幅（相手の強さで変わる） */PACE=S=>!tab?1:([.6,.74,.92][S.lv]||.8)*(1+Math.min(.16,S.rally*.012)),HW=S=>[.44,.36,.27][S.lv]||.34,PATH=new WeakMap()")
r("init(){const S={p:[{},{}]","init(n,o){const S={lv:o&&o.lv!=null?+o.lv:3,p:[{},{}]")
r("(ten?1.3:bad?9:1.45)","(ten?1.3:bad?9:o.ez||1.45)")
r("p.qx=null;p.w=0}","p.ux=null;p.w=0;p.pk=0;p.pt=0;p.td=0;p.dw=0;p.mx=0}")
# 指
a=s.index("ui=tab?{touch:{down(t,I)");b=s.index(",up(t,I){I.p=0},draw",a)
s=s[:a]+"""/* 1 人・オンライン：ラケットは指の少し上に出る。1 台で 2 人：指の動いた分だけ動く */at=(t,I)=>{const i=seat(t);I.px=cl((t.x/t.W-.5)*1.78,-1,1)*flp();I.py=cl(L+.34+(t.y-t.H*.84)*2.5/Math.min(t.W,400),.05,L+1.1)*sgn(i)},ui=tab?{touch:{down(t,I){const i=seat(t);if(!I.on){I.on=1;I.px=0;I.py=sgn(i)*(L+.34)}t.lx=t.x;t.ly=t.y;I.p=1;I.c++;if(!Versus.local)at(t,I)},move(t,I){if(!Versus.local){at(t,I);return}const g=1.9/Math.min(t.W*1.3,400),i=seat(t);I.px=cl(I.px+(t.x-t.lx)*g,-1,1);const z=cl((I.py+(t.y-t.ly)*g*1.3)*sgn(i),.05,L+1.1);I.py=z*sgn(i);t.lx=t.x;t.ly=t.y}"""+s[b:]
# ラケットの動き
a=s.index("const on=I.p||I.c||I.on;let tx=on");b=s.index("const bx=p.rx-s*.3",a)
s=s[:a]+"""const on=I.p||I.c||I.on,tx=on?I.px:p.x,tz=on?I.py:s*(L+.34),hu=!I.cpu,k=Math.min(1,dt*30);p.hu=hu;if(p.ux==null||hu&&hit){p.ux=hu&&on?tx:p.rx;p.uz=hu&&on?tz:p.rz;p.vl=p.vf=0;p.td=S.st==='serve'?1:0}
          /* u は指そのもの。速さはここで測る（助けの分は混ぜない） */const ox=p.ux,oz=p.uz;p.ux+=cl((tx-p.ux)*k,-.32,.32);p.uz+=cl((tz-p.uz)*k,-.32,.32);const e=Math.min(1,dt*22);p.vl+=((p.ux-ox)/dt-p.vl)*e;p.vf+=((oz-p.uz)*s/dt-p.vf)*e;
          /* 振りは .3 秒おぼえておく。少し早く振っても打てる */if(p.vf>=p.pk||p.pt<=0){p.pk=Math.max(0,p.vf);p.pl=p.vl;p.pt=.3}else p.pt-=dt;
          if(hu){const z0=cl(p.uz*s,L-.3,L+.75),g=S.st==='rally'&&S.to===i?aim(S,i,z0):null;let mx=0,wz=z0;if(g){const d=g.x-p.ux,w=HW(S),q1=sm(cl(1-(g.T-.04)/.42,0,1));p.gd=d;p.gn=g.n;mx=cl(d,-w,w)*q1;wz=mix(z0,cl(g.z*s,.25,L+1.1),q1);S.gx=g.x;S.gy=g.y;S.gz=g.z;S.gt=g.T;S.gk=Math.abs(d)<w?1:0}else p.gn=-1;p.mx+=(mx-p.mx)*Math.min(1,dt*26);p.rx+=cl((p.ux+p.mx-p.rx)*Math.min(1,dt*40),-.3,.3);p.rz+=cl((wz*s-p.rz)*Math.min(1,dt*28),-.3,.3)}else{p.rx=p.ux;p.rz=p.uz}
          """+s[b:]
# 当たる点
r("  function newPt(S,keep)","""  /* 卓球：人の番の球が、ラケットの奥行きに来る点。短い球には自動で踏みこむ */
  function aim(S,i,z0){const t=PATH.get(S);if(!t)return null;const s=sgn(i);let n=-1,m=-1;for(let j=Math.max(0,Math.floor(S.gi)-14);j<t.A.length&&j<t.e;j++){const a=t.A[j];if(a[3]!==1||a[2]*s<.1||a[4])continue;m=j;if(a[2]*s>=z0||a[1]<BY+.02&&a[2]*s>L){n=j;break}}if(n<0)n=m<0?-1:Math.max(0,m-2);if(n<0||t.A[n][3]!==1)return null;const a=t.A[n];return{n,x:a[0],y:a[1],z:a[2],T:(n-S.gi)/60/PACE(S)}}
  function newPt(S,keep)""")
# サーブ
r("if(S.t>.55&&p.vf>1.25||S.t>9)","const tp=p.hu&&p.td&&!I.p&&!I.ks;if(S.t>.5&&(p.vf>(p.hu?.9:1.25)||tp)||S.t>9)")
r("if(S.sf>.05||S.t>9)","if(S.sf>.05||S.t>9||tp)")
# 当たった後
r("const f=p.mf<1&&p.mb<-1.1?p.mb:p.mf,","if(p.hu){if(p.pk>1){p.mf=p.pk;p.ml=p.pl}else{p.mf=Math.max(0,p.pk);p.ml*=.35;if(p.mb>-1.5)p.mb=0}}const f=p.mf<1&&p.mb<-1.1?p.mb:p.mf,")
r("if(Math.abs(dr)<.95)tx=cl(tx,-W*.9,W*.9)","if(p.hu)tx=cl(tx,-W*(Math.abs(dr)>1.25&&pw>.3?1.12:.88),W*(Math.abs(dr)>1.25&&pw>.3?1.12:.88));else if(Math.abs(dr)<.95)tx=cl(tx,-W*.9,W*.9)")
r("const ql=1-cl(p.of/.2,0,1)*.45;","if(p.hu){op.ez=[2.6,2,1.6][S.lv]||1.8;p.pk=0;p.pt=0}const ql=p.hu?1-Math.pow(cl(p.of/HW(S),0,1),2)*(pw<.35||cut?.12:.5):1-cl(p.of/.2,0,1)*.45;")
r("n=Math.floor(S.gi-lg*60),a=T.A[n]","n=Math.floor(S.gi-lg*60*PACE(S)),a=T.A[n]")
r("if(a&&a[3]===1&&a[2]*s>0&&!(","if(p.hu){if(p.gn>=0&&n>=p.gn&&n<p.gn+5&&Math.abs(p.gd)<HW(S)){const g=T.A[p.gn];p.dw=.07;p.mf=p.vf;p.mb=p.vf;p.ml=p.vl;p.of=Math.abs(p.gd);p.lg=lg;p.rx=g[0]-cl(p.gd*.12,-.04,.04);p.rz=g[2]+s*.05;p.mx=p.rx-p.ux;o[0]=g[0];o[1]=g[1];o[2]=g[2];S.gt=-1;fx('touch');return}}else if(a&&a[3]===1&&a[2]*s>0&&!(")
r("if(p.dw>0){p.dw-=dt;","if(p.dw>0){p.dw-=dt;S.gt=-1;")
r("S.gi+=dt*60;const n=Math.min(T.A.length-1","S.gi+=dt*60*PACE(S);const n=Math.min(T.A.length-1")
r("S.gi=Math.min(lg*60,12)}return}","S.gi=Math.min(lg*60*PACE(S),12);S.gt=-1}return}")
# 空振りのわけを伝える
r("S.rally<=1?'サービスエース！':S.sm","tab&&S.lv<3&&S.w!==0&&T.w===1&&S.p[0].hu&&S.p[0].gd!=null?(S.p[0].gd>0?'もっと右へ':'もっと左へ'):S.rally<=1?'サービスエース！':S.sm")
# CPU
r("px:p.cpx||0,py:p.cpy||0,on:1}","px:p.cpx||0,py:p.cpy||0,on:1,cpu:1}")
r("tc=(n-S.gi)/60,mv=","tc=(n-S.gi)/60/PACE(S),mv=")
r("rnd()*[.2,.13,.075][lv]*(1+T.v0*.05);p.vv=rd()<[.2,.12,.08][lv]?","rnd()*[.27,.2,.125][lv]*(1+T.v0*.05+S.rally*.02);p.vv=rd()<[0,.1,.12][lv]?")
r("[1.2,1.8,2.4][lv]+rd()*[1.8,3.6,6][lv];p.aim=(Q.x>0?-1:1)*(.2+rd()*.8);","[1.4,1.8,2.4][lv]+rd()*[1.2,3,5.6][lv];p.aim=(Q.x>0?-1:1)*(.2+rd()*.8)*[.45,.8,1][lv];")
# カメラと、球が来る所の輪
r("cam.to([pm.rx*.3,1.95,s*(L+1.75)],[pm.rx*.12,.7,-s*.35],40,k,dt)","cam.to([(pm.ux==null?pm.rx:pm.ux)*.4,1.95,s*(L+1.75)],[(pm.ux==null?pm.rx:pm.ux)*.26,.7,-s*.35],40,k,dt)")
r("R*(tab?1.3:1.6)","R*(tab?1.75:1.6)")
r("let ls='',sk=[0,0]","const rg=tab?[0,1].map(j=>{const m=new T.Mesh(new T.RingGeometry(j?.93:.86,1,48),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.8,depthTest:false,depthWrite:false,side:T.DoubleSide}));m.renderOrder=9;m.visible=false;K.scene.add(m);return m}):null;let ls='',sk=[0,0]")
r("const pm=S.p[seat],k=ch&&","if(rg){const on=S.st==='rally'&&S.to===seat&&S.gt>0&&S.gt<.9&&S.lv!==2;rg.forEach((m,j)=>{m.visible=on;if(!on)return;m.position.set(S.gx,S.gy,S.gz);m.lookAt(K.cam.position);m.scale.setScalar(j?.1+S.gt*.34:.1);m.material.color.set(S.gk?'#5dff9a':'#ffd84a');m.material.opacity=(j?.55:.85)*cl((.9-S.gt)*5,0,1)})}const pm=S.p[seat],k=ch&&")
r("(m?'指を前へはらってサーブ':'相手のサーブ')","(m?'前へはらってサーブ（軽く触れても出る）':'相手のサーブ')")
r("      if(S.rally>5&&S.st!=='serve')U.pill","      if(tab&&!Versus.local&&S.st==='rally'&&S.sv<4&&S.lv!==2)U.pill(c,S.to===me?'輪の所へ指を。前へはらうと強く返る':'',w/2,h-24,{s:13});\n      if(S.rally>5&&S.st!=='serve')U.pill")
open(p,'w').write(s)
