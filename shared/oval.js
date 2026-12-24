/* 周回コースで競る種目（競輪・ショートトラック）の共通エンジン。human / arena / versus の後に読む。
   S.p: d 進んだ距離（内側の線で測る） / u 内側からの幅 / v 速さ / st 体力。左回り */
(function(){
'use strict';
const {cl,mix,sm}=Arena,U=Arena.ui,H=Human;
window.Oval={run(q){const {id,R,Ls,W,laps}=q,C=2*Ls+2*Math.PI*R,arc=Math.PI*R;
  /* s → 中心線。直線(+x 側を -z へ) → 奥の曲線 → 直線(-x 側を +z へ) → 手前の曲線 */
  const at=(d,u,o)=>{let s=((d+Ls/2)%C+C)%C,x,z,a,t=0;if(s<Ls){x=R;z=Ls/2-s;a=Math.PI;t=0}else if((s-=Ls)<arc){const k=s/R;x=Math.cos(k)*R;z=-Ls/2-Math.sin(k)*R;a=Math.PI+k;t=1}else if((s-=arc)<Ls){x=-R;z=-Ls/2+s;a=Math.PI*2}else{s-=Ls;const k=s/R;x=-Math.cos(k)*R;z=Ls/2+Math.sin(k)*R;a=Math.PI*2+k;t=1}const nx=-Math.cos(a),nz=Math.sin(a);const b=q.bank?q.bank(d):0,cb=Math.cos(b);o.x=x+nx*u*cb;o.z=z+nz*u*cb;o.y=u*Math.sin(b);o.a=a;o.b=b;o.t=t;return o};
  const curve=d=>{const s=((d+Ls/2)%C+C)%C;return s>Ls&&s<Ls+arc||s>2*Ls+arc};
  const len=laps*C,vw=()=>window['__'+id];const O={},O2={};
  const judge=(seat,up)=>{const o=vw(),p=o&&o.S&&o.S.p[seat];return p&&q.stroke?(up?5000:7000)+Math.round(cl(p.x||0,0,2)*1000):0};
  window.Oval.at=at;window.Oval.C=C;
  Versus.run({id,title:q.title,min:2,max:4,cpuDef:3,split:true,lead:q.lead,help:q.help,
    ui:{touch:{down(t,I){if(q.stroke){I.px=0;I.py=1;I.c++;return}I.k=judge(t.w?1:vw().me,0);I.p=1;I.x=0;I.y=0;I.c++},move(t,I){if(q.stroke){I.px=cl((t.x-t.x0)/(Math.min(t.W,360)*(vw().local?.24:.2)),-2.2,2.2);return}const Q=Math.min(t.W,360)*.22;I.x=cl((t.x-t.x0)/Q,-1,1);I.y=cl((t.y-t.y0)/Q,-1,1)},up(t,I){if(q.stroke){I.px=0;return}I.k=judge(t.w?1:vw().me,1);I.p=0;I.x=0;I.y=0},draw(c,t){c.save();c.globalAlpha=.55;c.fillStyle='#fff';c.beginPath();c.arc(t.x,t.y,16,0,7);c.fill();c.globalAlpha=.4;c.strokeStyle='#fff';c.lineWidth=4;c.beginPath();c.moveTo(t.x0,t.y0);c.lineTo(t.x,t.y);c.stroke();c.restore()}},
      keys(k,on,I){I.ks=I.ks||{};if(/^Arrow/.test(k)){I.ks[k]=on;I.x=(I.ks.ArrowRight?1:0)-(I.ks.ArrowLeft?1:0);I.y=(I.ks.ArrowDown?1:0)-(I.ks.ArrowUp?1:0);if(q.stroke)I.px=I.x*.9;return true}if(k===' '){I.k=judge(vw().me,!on);I.p=on;if(on)I.c++;return true}return false}},
    init(n){return{p:Array.from({length:n},(_,i)=>({d:-(i%2)*q.gap,u:(i+.7)*W/(n+.6),v:q.v0,st:1,fin:0,rk:-1,pp:0,x:1,m:0,arm:0,q:'',qt:0,dr:0,sl:0,ph:0,lc:0,gx:0,gv:0,sd:0,tr:0,im:0,lx:0})),st:'set',t:0,tt:0,done:0,msg:'',msgT:0}},
    step(S,ins,dt,fx){S.tt+=dt;S.t+=dt;if(S.msgT>0)S.msgT-=dt;if(S.st==='set'){for(const k of [1,2])if(S.t>=k&&S.t-dt<k)fx('set');if(S.t>=3){S.st='go';S.t=0;fx('gun')}return}
      const n=S.p.length,ld=Math.max(...S.p.map(p=>p.d));
      S.p.forEach((p,i)=>{const I=ins[i]||{},hold=!!I.p,was=p.pp;p.pp=hold?1:0;if(p.qt>0)p.qt-=dt;const cv=curve(p.d);at(p.d,p.u,O);
        if(p.fin){p.v=Math.max(3,p.v-dt*2.2);p.d+=p.v*dt;p.ph+=p.v*dt;return}
        /* 前の人の後ろで風をよける */let dr=0,bl=0;for(const o of S.p){if(o===p)continue;const ds=o.d-p.d,du=Math.abs(o.u-p.u);if(ds>q.body*.6&&ds<q.body*3.4&&du<.75)dr=Math.max(dr,1-Math.max(0,ds-q.body*1.6)/(q.body*2));if(ds>0&&ds<q.body*1.04&&du<q.wid){bl=1;p.v=Math.min(p.v,o.v*.995);p.d=Math.min(p.d,o.d-q.body*.99)}}p.dr+=(dr-p.dr)*Math.min(1,dt*5);p.bl=bl;
        const sx=q.stroke?cl(p.lx=(p.lx||0)+((+I.px||0)-(p.lx||0))*Math.min(1,dt*2.4),-1,1):+I.x||0;let du=sx*q.lat;if(cv&&q.drift)du+=Math.max(0,p.v*p.v/R-q.grip)*q.drift*(p.m?.8:1);const u0=p.u;p.u=cl(p.u+du*dt,.25,W-.35);if(p.u<=.26&&sx<0&&q.edge)p.v*=1-dt*q.edge;
        for(const o of S.p){if(o===p||o.fin)continue;const ds=Math.abs(o.d-p.d),e=o.u-p.u;if(ds<q.body*.9&&Math.abs(e)<q.wid){const m=(q.wid-Math.abs(e))/2*(e>0?1:-1||1);p.u=cl(p.u-m*.5,.25,W-.35);o.u=cl(o.u+m*.5,.25,W-.35);if(Math.abs(m)>.05&&S.tt-(S.bt||0)>.5){S.bt=S.tt;fx('bump')}}}
        if(q.bank){const g0=(p.u-u0)*Math.sin(O.b);p.v-=g0*9.8/Math.max(6,p.v)*.9}
        const cu=1+cl((ld-p.d)*.0009,0,.025);
        if(q.stroke){/* 指を左右へ動かすと、その向きの足で氷をける。氷をける速さが、今の速さを上回った分だけ伸びる */const o0=p.gx,sg=Math.sign(p.gv||0);p.gx+=((+I.px||0)-p.gx)*Math.min(1,dt*24);if(o0==null||p.gx!==p.gx)p.gx=0;p.gv=(p.gv||0)+((p.gx-(o0||0))/dt-(p.gv||0))*Math.min(1,dt*20);const s2=Math.abs(p.gv)>.7?Math.sign(p.gv):0;
          if(s2&&s2!==p.sd){if(p.sd){p.q=p.tr<.45?'もっと大きく':p.im>q.pow*.55?'よく伸びた！':'';p.qt=.45;fx(p.im>q.pow*.55?'perf':'tap')}p.sd=s2;p.tr=0;p.im=0;p.arm=(p.arm||0)+1;if((p.arm%2?1:-1)!==-s2)p.arm++;p.m=0;p.x=0}
          if(s2){p.tr+=Math.abs(p.gv)*dt;if(p.tr<1.15){const f=cl((Math.abs(p.gv)*q.gr-p.v*.85)*q.grab,0,q.fmax)*(.45+.55*Math.min(1,p.st*2.2));p.v+=f*dt;p.im+=f*dt;p.st=Math.max(0,p.st-f*dt*q.cost)}}
          p.x+=dt/.5;p.m=p.x>1?1:0;p.st=Math.min(1,p.st+dt*q.regen*(1+p.dr))}
        else{const spr=hold&&(+I.y||0)<-.35&&p.st>.02?1:0;p.spr=spr;const pw=hold?(spr?q.pow*1.62:q.pow)*(p.st>.02?1:.55):q.pow*.18;p.v+=pw/Math.max(5,p.v)*dt;p.st=cl(p.st+dt*(hold?-(spr?.17:.052)*(1-p.dr*.45):.075+p.dr*.05),0,1)}
        p.v-=p.v*p.v*q.drag*(1-p.dr*q.draft)*dt/(cu*cu);const k=cv?R/(R+p.u):1;p.d+=p.v*k*dt;p.ph+=p.v*dt;
        const lp=Math.floor(p.d/C);if(lp>(p.lp||0)){p.lp=lp;if(lp===laps-1&&!S.bell){S.bell=1;S.msg='最後の 1 周';S.msgT=1.8;fx('bell')}}
        if(p.d>=len){p.fin=S.t-(p.d-len)/p.v;p.rk=S.p.filter(o=>o.fin&&o!==p).length;fx(p.rk===0?'win':'fin')}});
      const f=S.p.filter(p=>p.fin);if(f.length===n||f.length&&S.t>f.reduce((a,p)=>Math.min(a,p.fin),1e9)+10){S.e=(S.e||0)+dt;if(S.e>2.6)S.done=1}},
    cpu(S,i,lv,rnd){const p=S.p[i],o={x:0,y:0,p:0,k:0,c:0,a:0};if(S.st!=='go'||p.fin)return o;p.ct0=(p.ct0||0)-1/60;if(p.ct0<=0){p.ct0=.3+rnd()*.4;const rest=len-p.d;let tu=.45+i*.12*(1-lv*.3);let best=null;for(const e of S.p)if(e!==p){const ds=e.d-p.d;if(ds>0&&ds<q.body*4.5&&(!best||ds<best.d-p.d))best=e}if(best){if(rest>C*q.go[lv])tu=best.u;else if(best.d-p.d<q.body*2.2)tu=best.u+1.15<W-.4?best.u+1.2:best.u-1.2}p.tu=tu+(rnd()-.5)*[.5,.25,.1][lv];p.atk=rest<C*q.go[lv]*(.8+rnd()*.5)?1:0}
      o.x=cl((p.tu-p.u)*2.2,-1,1);if(q.drift&&curve(p.d))o.x=cl(o.x-Math.max(0,p.v*p.v/R-q.grip)*q.drift/q.lat*.9,-1,1);
      if(q.stroke){const f=[2.5,2.8,3.1][lv]*(p.st<.25&&!p.atk?.7:p.atk?1.12:1)*(.62+.38*cl(p.v/9,0,1));p.cp=(p.cp||i)+f/60*2;const w=p.cp%4,tri=w<2?w-1:3-w;o.px=tri*[.5,.55,.58][lv]+o.x*.85;o.p=1}
      else{o.p=p.atk||p.st>.5-(lv*.08)||p.dr<.2&&p.st>.25?1:0;if(p.atk&&p.st>.05)o.y=-1;if(!p.atk&&p.dr>.4&&p.st<.8&&(S.tt*1.3+i)%1<.3)o.p=0}return o},
    stage:Object.assign({free:true,shadow:14,far:400,near:.15,fov:44},q.stage),
    scene(K,V){const T=K.T,env=q.scene(K,V,T,at,C)||{};K.cr=env.cr;const cam=Arena.cam(K),L=[];let first=1;const v=new T.Vector3();
      return(S,me,dt,names,local)=>{while(L.length<S.p.length){const i=L.length,h=H.make(K,H.look(i*2+1,q.look(i,V.COLORS[i])));h.st={};L.push(h);q.gear&&q.gear(K,h,i,V.COLORS[i])}
        L.forEach((h,i)=>{const p=S.p[i];h.show(!!p);if(!p)return;if(!local||i===0)H.seat(K,h,i);if(!local){const ds=(S.p[me]||p).d-p.d,g=i!==me&&ds>1.1&&ds<9;if(g!==!!h.gh){h.gh=g;H.ghost(h,g);if(h.bk)H.ghost(h.bk,g)}}at(p.d,p.u,O);q.anim(h,p,i,S,dt,O,K)});
        const p=S.p[me]||S.p[0];let d=p.d,u=p.u;if(local&&S.p[1]){d=(d+S.p[1].d)/2;u=(u+S.p[1].u)/2}q.cam(cam,p,d,u,S,dt,local,at);env.tick&&env.tick(S,dt,p);at(d,u,O2);K.sunAt(O2.x,0,O2.z)}},
    on3d:Object.assign({win(S,K){K.cr&&K.cr.cheer(4)},bell(S,K){K.cr&&K.cr.cheer(2.4)}},q.on3d),
    overlay(c,S,me,w,h,names){const local=vw().local,R0=S.p.map((p,i)=>i).sort((a,b)=>(S.p[a].fin&&S.p[b].fin)?S.p[a].fin-S.p[b].fin:S.p[b].d-S.p[a].d);R0.forEach((i,k)=>{const y=18+k*25;c.fillStyle=i===me?'rgba(255,255,255,.92)':'rgba(10,14,28,.7)';c.beginPath();c.roundRect(12,y,112,22,6);c.fill();c.fillStyle=Versus.COLORS[i];c.fillRect(12,y,5,22);c.fillStyle=i===me?'#111':'#fff';c.font=U.F(12.5);c.textAlign='left';c.textBaseline='middle';c.fillText((k+1)+'  '+(names[i]||'').slice(0,7),24,y+12)});
      const p=S.p[me]||S.p[0];U.pill(c,p.fin?Race2(p.fin):'あと '+Math.max(1,laps-Math.floor(Math.max(0,p.d)/C))+' 周',w-14,30,{al:'right',s:14});
      if(S.st==='set')U.big(c,S.t<1?'3':S.t<2?'2':'1',w/2,h*.34,64,'#fff');else if(S.t<.8)U.big(c,'GO!',w/2,h*.34,60,'#ffe14a',1,1.6-S.t*2);
      const one=(i,x)=>{const p=S.p[i];if(!p)return;const y=h-34;if(p.fin){U.big(c,(p.rk+1)+' 位',x,h*.78,40,p.rk?'#fff':'#ffd23a');return}U.bar(c,x-62,y,124,9,p.st,p.st<.25?'#ff5a4a':p.spr?'#ffb02e':'#63e08a');U.pill(c,Math.round(p.v*3.6)+' km/h',x,y+22,{s:12});if(p.dr>.35)U.pill(c,'風よけ',x,y-20,{s:12.5,bg:'rgba(30,120,210,.85)'});
        if(q.stroke){const Y=y-58,W2=local?w*.17:Math.min(110,w*.28);c.fillStyle='rgba(8,12,24,.5)';c.beginPath();c.roundRect(x-W2-14,Y-10,W2*2+28,20,10);c.fill();c.fillStyle='#ffe14a';c.beginPath();c.arc(x+cl(p.lx||0,-1,1)*W2,Y+17,4,0,7);c.fill();c.fillStyle=(p.im||0)>q.pow*.55?'#5dff9a':'#fff';c.beginPath();c.arc(x+cl(p.gx||0,-1.4,1.4)/1.4*W2,Y,12,0,7);c.fill();if(S.t<6&&S.st==='go')U.pill(c,'指を左右に大きく振る',x,Y-30,{s:13});else if(p.qt>0&&p.q)U.big(c,p.q,x,Y-36,20,/！/.test(p.q)?'#7dffb0':'#ffb199',1,p.qt*3)}};if(local){one(0,w*.25);one(1,w*.75)}else one(me,w/2)},
    draw(c){c.fillStyle='#456';c.fillRect(0,0,1,1)},score:(S,i)=>S.p[i].fin?Race2(S.p[i].fin):Math.max(0,Math.round(len-S.p[i].d))+' m',
    result(S){if(!S.done)return null;const r=S.p.map((_,i)=>i).sort((a,b)=>(S.p[a].fin||999-S.p[a].d/1e3)-(S.p[b].fin||999-S.p[b].d/1e3));return{rank:r,text:r.filter(i=>S.p[i].fin).map(i=>Race2(S.p[i].fin)).join('　'),replay:0}},
    sfx:Object.assign({set(){Kit.tone(440,.08)},gun(){Kit.crack(1);Kit.crowd(.35)},bell(){for(let i=0;i<4;i++)Kit.tone(1180,.35,'triangle',.08,0,i*.16)},bump(){Kit.thump(.5);Kit.buzz(12)},perf(){Kit.tone(820,.05,'triangle',.06)},tap(){},win(){Kit.roar(1);Kit.chord([523,659,784,1047],.18,'triangle',.06)},fin(){Kit.tone(660,.1)}},q.sfx)})}};
const Race2=t=>t>=60?Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0'):t.toFixed(2);
/* 帯状の路面（縁から縁まで、傾き付き） */
window.Oval.strip=(K,at,C,u0,u1,mat,n=240,rep=1,y=0)=>{const T=K.T,P=[],UV=[],I=[],o={};for(let i=0;i<=n;i++)for(let j=0;j<=4;j++){const u=u0+(u1-u0)*j/4;at(i/n*C,u,o);P.push(o.x,o.y+y,o.z);UV.push(i/n*rep,j/4)}for(let i=0;i<n;i++)for(let j=0;j<4;j++){const a=i*5+j,b=a+5;I.push(a,a+1,b,a+1,b+1,b)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(UV,2));g.setIndex(I);g.computeVertexNormals();const m=K.mesh(g,mat,false,true);mat.side=T.DoubleSide;K.scene.add(m);return m};
})();
