/* コースに分かれて競う種目（短距離・ハードル・競泳・ボート）の共通エンジン。human / arena / versus の後に読む。
   mode 'legs' : 左右の指を交互に下へはらい、地面をける。はらう速さ＝足の速さ、長さ＝歩幅。上へはらうと跳ぶ
   mode 'arms' : 左右の指を交互に下へはらい、水をかく。横へはらうと息つぎ、上へはらうとターン
   mode 'pull' : 指の上下がそのままオールの握り。下へ引くと水をとらえ、上へ戻す
   推す力は、足や手の速さが今の速さを上回った分だけ生まれる */
(function(){
'use strict';
const {cl,mix,sm}=Arena,U=Arena.ui,H=Human,P=H.pose;
const tm=t=>t>=60?Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0'):t.toFixed(2);
const vw_l=i=>Versus.local;window.Race={tm,run(q){const {id,len,mode}=q,LEG=mode==='legs',ARM=mode==='arms',PULL=mode==='pull',HE=q.heats||1;const vw=()=>window['__'+id];
  const lane=(i,n)=>(i-(n-1)/2)*q.lane;
  const heat=S=>{S.st='set';S.t=0;S.gun=2+Math.random()*1.1;S.p.forEach((p,i)=>{Object.assign(p,{d:0,v:0,bd:.5,f:.35,m:0,x:1,h:0,hq:0,fin:0,rk:-1,st:1,o2:1,go:0,foul:0,q:'',qt:0,jd:-1,wall:1,tn:0,hs:0,sn:0,hj:0,hk:0,arm:0,kn:0,r:-1,ft:-1,hy:0,hv:0,ln:0,fs:0,nt:null,sg:0,jp:0,jT:0})})};
  const good=(p,l,t=.55)=>{p.q=l;p.qt=t};
  /* はらい終わり：速さと長さを送る */
  const fire=(t,I)=>{if(t.done)return;const dx=t.x-t.ax,dy=t.y-t.ay,F=Math.min(t.H,620)*.19,T=Math.max(16,performance.now()-t.t1),D=Math.max(Math.abs(dx),Math.abs(dy));t.done=1;t.py=t.y;t.dr=Math.sign(dy)||1;if(D<16)return;I.k=Math.abs(dx)>Math.abs(dy)*1.3?3:dy<0?2:t.f;I.px=cl(D/T*1000/(vw().local?1100:1500),0,1.25);I.py=cl(D/F,.15,1);I.c++};
  Versus.run({id,title:q.title,min:2,max:4,cpuDef:3,split:true,lead:q.lead,help:q.help,netOptions:[{k:'cpu',cpu:true,label:'空き席',d:1}].filter(()=>0),
    ui:{multi:1,touch:{down(t,I){if(PULL){t.ly=t.y;if(!I.on){I.on=1;I.y=0}I.p=1;return}t.f=t.x0<t.W/2?0:1;if(vw().local){t.f=I.lf=1-(I.lf||0)}t.t1=t.t0;t.ax=t.x;t.ay=t.y},
        move(t,I){if(PULL){I.y=cl((+I.y||0)+(t.y-t.ly)/(Math.min(t.H,620)*.24),0,1);t.ly=t.y;return}if(t.done){/* 指を離さず戻しても、次をはらえる */if((t.y-t.py)*t.dr<-14){t.done=0;t.ax=t.x;t.ay=t.y;t.t1=performance.now();if(vw().local)t.f=I.lf=1-(I.lf||0)}else t.py=t.y;return}const dy=t.y-t.ay,dx=t.x-t.ax,F=Math.min(t.H,620)*.19;if(Math.abs(dy)>F||Math.abs(dx)>F)fire(t,I)},
        up(t,I){if(PULL)return;fire(t,I)},
        draw(c,t){c.save();c.globalAlpha=.5;c.strokeStyle='#fff';c.lineCap='round';c.lineWidth=9;if(!PULL){c.beginPath();c.moveTo(t.ax,t.ay);c.lineTo(t.x,t.y);c.stroke()}c.fillStyle='#fff';c.beginPath();c.arc(t.x,t.y,15,0,7);c.fill();c.restore()}},
      keys(k,on,I){if(PULL){if(k==='ArrowDown'||k==='ArrowUp'||k===' '){I.kv=on?(k==='ArrowUp'?-1:1):k===' '?-1:0;I.on=1;return true}return false}const f={ArrowLeft:0,ArrowRight:1,ArrowDown:4,ArrowUp:2,' ':2}[k];if(f==null)return false;if(on){const n=performance.now();I.k=f===4?3:f;I.px=f<2?cl(1.12-(n-(I.lt||0)-150)/900,.35,1):.8;I.py=.9;I.lt=n;I.c++}return true}},
    init(n){const S={p:Array.from({length:n},()=>({pts:0,best:0,lc:0,pp:0})),ht:0,tt:0,done:0,msg:'',msgT:0,rec:0};heat(S);return S},
    step(S,ins,dt,fx){S.tt+=dt;S.t+=dt;if(S.msgT>0)S.msgT-=dt;
      if(S.st==='set'&&S.t>=S.gun-1.1&&S.t-dt<S.gun-1.1)fx('set');if(S.st==='set'&&S.t>=S.gun){S.st='go';S.t=0;fx('gun')}
      const go=S.st==='go',lead=Math.max(...S.p.map(p=>p.d));
      S.p.forEach((p,i)=>{const I=ins[i]||{};if(p.lc==null)p.lc=I.c;const tap=I.c!==p.lc&&I.c>0,k=I.k|0,fs=+I.px||0,ln=cl(+I.py||0,0,1);p.lc=I.c;if(p.qt>0)p.qt-=dt;
        let hv=0;if(PULL){if(I.kv!=null){I.y=cl((+I.y||0)+I.kv*dt*1.45,0,1);const O=vw();if(O&&O.myIn&&O.me===i)O.myIn.y=I.y}const o=p.hy;p.hy+=cl((cl(+I.y||0,0,1)-p.hy)*Math.min(1,dt*26),-.09,.09);p.hv+=((p.hy-o)/dt-p.hv)*Math.min(1,dt*20);hv=p.hv}
        const act=PULL?hv>.5&&p.hy>.06:tap&&k<2;
        if(S.st==='set'){if((PULL?hv>.7:tap)&&S.t>S.gun-1.05&&!p.foul){p.foul=1;good(p,'フライング',1);fx('foul')}return}
        if(p.fin){p.v=Math.max(q.out||0,p.v-dt*(q.brake||3));p.d+=p.v*dt;return}if(!go&&S.st!=='end')return;
        if(!p.go){const R=S.t-Versus.lag(S,I);if(p.foul?R>.55:act&&R>.02){p.go=1;p.r=R;p.v=q.v0*(p.foul?.5:R<.3?1:R<.45?.85:.65);if(!p.foul)good(p,R<.3?'好スタート！':R<.45?'NICE':'出おくれ',.8);p.ft=k;if(ARM){p.x=0;p.m=0}fx('go')}else if(R>1.3){p.go=1;p.v=q.v0*.4}return}
        const cu=(lead-p.d>1.5)?1+Math.min(.03,(lead-p.d)*.005):1;p.st=Math.min(1,p.st+dt*q.regen);const pw0=.45+.55*Math.min(1,p.st*2.4);
        if(LEG){const d0=p.d;if(tap&&k<2&&!(p.h>0)){const same=k===p.ft&&!vw_l(i),F=fs*q.foot,g=q.kick*ln*cl((F*cu-p.v*.8)/3.4,.04,1)*(same?.35:1)*pw0;p.v+=g;p.ft=k;p.fs=fs;p.ln=ln;p.sg=.16;p.st=Math.max(0,p.st-q.cost*(.4+ln*.6)*(.5+fs*.5));if(same)good(p,'左右交互に',.5);else if(ln<.45)good(p,'大きくはらう',.4);else if(g>q.kick*.62)good(p,'力強い！',.35);fx(g>q.kick*.6?'perf':'tap')}
          if(p.sg>0)p.sg-=dt;p.v=Math.max(1.2,p.v-(.5+q.drag*p.v*p.v)*dt*(p.h>0?.45:1)/(cu*cu));if(p.kn>0){p.kn-=dt;p.v*=1-dt*1.1}p.d+=p.v*dt;
          if(q.hur){if(tap&&k===2&&!(p.h>0)){p.h=.0001;p.jT=.4+.2*ln;p.jp=.36+.3*ln;p.jd=0;fx('jump')}if(p.h>0){p.h+=dt/p.jT;if(p.h>=1){p.h=0;p.ft=-1;fx('land')}}
            const n=q.hur(d0),x=n==null?1e9:n[1];if(p.d>=x){const y=p.h>0?p.jp*4*p.h*(1-p.h):0;if(y>.27){p.cl=(p.cl||0)+1;good(p,p.h>.42&&p.h<.7&&y<.52?'低く越えた！':'越えた',.5);if(p.h>.42&&p.h<.7&&y<.52){p.v+=.3;fx('perf')}}else{p.kn=.7;p.v*=.72;p.lastHit=n[0];S.dn=(S.dn||0)+1;p.hits=(p.hits||0)+1;good(p,'引っかけた',.7);fx('knock')}}}}
        else if(ARM){if(tap&&k<2){const same=k===p.ft&&!vw_l(i),rush=p.m===1&&p.x<.62,F=fs*q.foot,g=q.kick*ln*cl((F*cu-p.v*.75)/1.3,.08,1)*(same?.4:1)*(rush?.4:1)*pw0*(p.o2<.18?.5:1);p.v+=g;p.ft=k;p.arm+=p.m?1:0;p.m=1;p.x=0;p.br=0;p.sg=.2;p.st=Math.max(0,p.st-q.cost*(.4+ln*.6)*(.55+fs*.45)*(rush?1.4:1));good(p,rush?'急ぎすぎ':same?'左右交互に':g>q.kick*.62?'水をつかんだ！':'',.45);fx(g>q.kick*.6?'perf':'tap')}
          else if(tap&&k===3){p.o2=1;p.br=p.arm%2?1:-1;p.v*=.985;good(p,'息つぎ',.5);if(p.m){p.m=0;p.arm++}p.x=.2;fx('tap')}
          else if(tap&&k===2){const r=q.pool-(p.d%q.pool);if(r<2.6&&p.d<len-q.pool+1){p.wq=cl(1.35-Math.abs(r-1.05)*.75,.2,1)}else good(p,'壁はまだ先',.5)}
          if(p.m===1){p.x+=dt/.46;if(p.x>=1){p.m=0;p.x=0;p.arm++}}else p.x+=dt/.42;p.o2=Math.max(0,p.o2-dt*.105);p.v=Math.max(q.vmin,p.v-p.v*p.v*q.drag*dt/(cu*cu));const w0=Math.floor(p.d/q.pool);p.d+=p.v*dt;
          if(Math.floor(p.d/q.pool)>w0&&p.d<len-.5){p.tn=.9;const w=p.wq||0;p.v=Math.max(p.v,q.vmin)+(.25+w*.95);good(p,w>.8?'けり出し！':w>.3?'NICE ターン':'ターン',.8);p.wq=0;fx('turn')}if(p.tn>0)p.tn-=dt}
        else{/* オール */const G=q.gr*hv,pull=hv>.12;if(pull&&!p.m){p.m=1;p.c0=p.hy;p.im=0}else if(!pull&&p.m&&hv<.04){p.m=0;p.arm++;const L=p.hy-p.c0;p.ln=L;good(p,L<.55?'もっと大きく':p.im>q.kick?'水をとらえた！':'',.5);fx(p.im>q.kick&&L>.55?'perf':'tap')}
          if(p.m&&p.hy>.03&&p.hy<.985){const f=cl((G*cu-p.v)*q.grab,0,q.fmax)*pw0;p.v+=f*dt;p.im=(p.im||0)+f*dt;p.st=Math.max(0,p.st-f*dt*q.cost)}if(hv<-1.25){p.v-=(-hv-1.25)*.55*dt;p.rs=1}else p.rs=0;p.x=p.hy;p.v=Math.max(q.vmin,p.v-p.v*p.v*q.drag*dt/(cu*cu));p.d+=p.v*dt}
        if(p.d>=len){p.fin=S.t-(p.d-len)/p.v;const r=S.p.filter(o=>o.fin&&o!==p&&o.fin<p.fin).length;p.rk=r;if(!p.best||p.fin<p.best)p.best=p.fin;fx(r===0?'win':'fin')}});
      const fin=S.p.filter(p=>p.fin);if(go&&(fin.length===S.p.length||fin.length&&S.t>Math.min(...fin.map(p=>p.fin))+(q.wait||9))){S.st='end';S.t=0;const O=S.p.slice().sort((a,b)=>(a.fin||999-a.d/1e3)-(b.fin||999-b.d/1e3));O.forEach((p,k)=>{p.rk=k;p.pts+=S.p.length-k;if(k===0)p.win=(p.win||0)+1});fx('heat')}
      if(S.st==='end'&&S.t>(S.ht+1<HE?3.6:3)){if(S.ht+1<HE){S.ht++;heat(S)}else S.done=1}},
    cpu(S,i,lv,rnd){const p=S.p[i],o={x:0,y:0,a:0,k:0,p:0,c:p.cc||0};if(S.st==='set'){p.cr=[.42,.3,.2][lv]+rnd()*.12;return o}if(S.st!=='go')return o;if(!p.go){if(S.t>p.cr){if(PULL)p.go2=1;else{p.cc=(p.cc||0)+1;p.ck=0;p.cx=.9;p.cz=.9}}o.c=p.cc||0;o.k=p.ck||0;o.px=p.cx||0;o.py=p.cz||0;if(PULL&&p.go2){p.cy=cl((p.cy||0)+.02,0,1);o.y=p.cy}return o}
      p.w=(p.w||0)-1/60;
      if(PULL){if(p.ps==null)p.ps=1;const f=len-p.d<55?1.12:1,up=[.84,1.02,1.2][lv]*f*(p.st<.3?.85:1);p.cy=cl((p.cy||0)+(p.ps>0?up*1.22:-up*.8)/60,0,1);if(p.cy>=[.86,.94,.99][lv])p.ps=-1;if(p.cy<=[.12,.05,.01][lv])p.ps=1;o.y=p.cy;return o}
      const ev=(k,px,py)=>{p.ck=k;p.cx=px;p.cz=py;p.cc=(p.cc||0)+1};
      if(LEG){if(q.hur){const n=q.hur(p.d);if(n&&p.hn!==n[0]){p.hn=n[0];p.he=(rnd()+rnd()-1)*[.9,.5,.24][lv]}if(n&&!(p.h>0)&&n[1]-p.d<p.v*.26+p.he&&n[1]>p.d&&p.hz!==n[0]){p.hz=n[0];ev(2,.8,.35);p.w=.4}}if(p.w<=0&&!(p.h>0)){p.w=[.268,.245,.224][lv]+(rnd()-.5)*.05;ev(p.ft===0?1:0,[.84,.92,1.0][lv]+(rnd()-.5)*.14,.86+rnd()*.14)}}
      else{const r=q.pool-(p.d%q.pool);if(r<1.2+rnd()*.1&&p.d<len-q.pool+1&&!p.wq&&p.w<.3){ev(2,.8,.8);p.w=.25}else if(p.w<=0){if(p.o2<.42){ev(3,.8,.8);p.w=.3}else{p.w=[.74,.66,.61][lv]*(p.st<.3?1.25:1)+(rnd()-.5)*.08;ev(p.ft===0?1:0,[.74,.84,.91][lv]+(rnd()-.5)*.14,.86+rnd()*.14)}}}
      o.c=p.cc||0;o.k=p.ck||0;o.px=p.cx||0;o.py=p.cz||0;return o},
    stage:Object.assign({free:true,shadow:12,far:420,near:.15,fov:40},q.stage),
    scene(K,V){const T=K.T,env=q.scene(K,V,T)||{},cam=Arena.cam(K);K.cr=env.cr;const L=[],au=[];let lh=-1;K.L=L;
      return(S,me,dt,names,local)=>{const n=S.p.length;while(L.length<n){const i=L.length,h=H.make(K,H.look(i*2,q.look(i,V.COLORS[i])));h.st={};L.push(h);q.gear&&q.gear(K,h,i,V.COLORS[i],V)}if(lh!==S.ht){lh=S.ht;cam.cut();L.forEach(h=>{h.stop();h.st={}});env.reset&&env.reset(S)}
        L.forEach((h,i)=>{const p=S.p[i];h.show(!!p);if(!p)return;if(!local||i===0)H.seat(K,h,i);q.anim(h,p,i,S,dt,lane(i,n),K);});
        const p=S.p[me]||S.p[0],x=local?0:lane(me,n);if(q.cam)q.cam(cam,p,x,S,dt,local,K);env.tick&&env.tick(S,dt,p);K.sunAt(x,0,-Math.min(p.d,len+5))}},
    on3d:Object.assign({win(S,K){K.cr&&K.cr.cheer(4)},heat(S,K){K.cr&&K.cr.cheer(2)}},q.on3d),
    overlay(c,S,me,w,h,names,local){local=vw().local;const n=S.p.length;
      /* 順位の帯 */const O=S.p.map((p,i)=>i).sort((a,b)=>(S.p[a].fin&&S.p[b].fin)?S.p[a].fin-S.p[b].fin:S.p[b].d-S.p[a].d);const bw=Math.min(w-28,420),bx=(w-bw)/2,by=22;U.bar(c,bx,by-2,bw,5,1,'rgba(255,255,255,.35)');O.slice().reverse().forEach(i=>{const p=S.p[i],X=bx+bw*cl(p.d/len,0,1);c.fillStyle='#fff';c.beginPath();c.arc(X,by+.5,i===me?11:9,0,7);c.fill();c.fillStyle=V2.COLORS[i];c.beginPath();c.arc(X,by+.5,i===me?8.5:6.5,0,7);c.fill()});
      if(HE>1)U.pill(c,(S.ht+1)+' 本目 / '+HE,14,48,{al:'left',s:12});if(S.st==='go')U.pill(c,tm(S.t),w-14,48,{al:'right',s:14});
      if(S.st==='set'){U.big(c,S.t<S.gun-1.05?'位置について':'用意…',w/2,h*.36,34,'#fff')}
      const one=(i,x)=>{const W=local?w/2:w,p=S.p[i];if(!p)return;const y=h*.82;if(S.st==='go'&&!p.fin){if(p.go){const sw=(X,on,k,up)=>{c.save();c.translate(X,y);if(up)c.scale(1,-1);c.globalAlpha=on?.95:.3;c.strokeStyle=on?'#ffe14a':'#fff';c.lineWidth=6;c.lineCap=c.lineJoin='round';for(let j=0;j<3;j++){const o=((S.tt*2.2+j*.33)%1);c.globalAlpha=(on?.95:.28)*(on?Math.sin(o*3.14):.8);const Y=on?-34+o*64:-20+j*20;c.beginPath();c.moveTo(-15,Y-8);c.lineTo(0,Y+7);c.lineTo(15,Y-8);c.stroke()}c.restore()};
            if(LEG||ARM){const e=Math.min(W*.3,118),nx=p.ft===0?1:0;if(!local){sw(x-e,nx===0,0);sw(x+e,nx===1,0)}else sw(x,1,0);U.bar(c,x-50,y+46,100,7,p.st,p.st<.3?'#ff5a4a':'#63e08a');if(ARM){U.bar(c,x-50,y+58,100,7,p.o2,p.o2<.3?'#ff5a4a':'#7fd0ff');const r=q.pool-(p.d%q.pool);if(p.o2<.36)U.pill(c,'横へはらって息つぎ',x,y-60,{s:13,bg:'#d23a2a'});else if(r<2.6&&p.d<len-q.pool+1&&!p.wq)U.pill(c,'上へはらってターン',x,y-60,{s:13,bg:'#1f7fd0'})}if(q.hur&&!(p.h>0)){const n2=q.hur(p.d);if(n2&&n2[1]-p.d<p.v*.42&&n2[1]>p.d)U.pill(c,'上へ跳ぶ',x,y-60,{s:14,bg:'#e2561b'})}}
            else{const H2=110,X=x+(local?W*.34:Math.min(W*.4,150)),Y=y-60;c.fillStyle='rgba(8,12,24,.55)';c.beginPath();c.roundRect(X-10,Y-H2/2,20,H2,10);c.fill();c.fillStyle=p.m?'#5dff9a':p.rs?'#ff7a5a':'#cfe4ff';c.beginPath();c.arc(X,Y-H2/2+10+(H2-20)*p.hy,12,0,7);c.fill();U.pill(c,p.rs?'戻しが速い':p.m?'引く':'戻す',X-(local?0:30),Y+H2/2+16,{s:12});U.bar(c,x-50,y+46,100,7,p.st,p.st<.3?'#ff5a4a':'#63e08a')}}
          else U.big(c,PULL?'下へ引く！':'下へはらう！',x,y,30,'#ffe14a')}
        if(p.qt>0&&p.q)U.big(c,p.q,x,h*.82-92,22,/！/.test(p.q)?'#7dffb0':/NICE|越|息/.test(p.q)?'#ffffff':'#ffb199',1,p.qt*3);if(p.fin)U.big(c,(p.rk+1)+' 位  '+tm(p.fin),x,h*.8,30,p.rk===0?'#ffd23a':'#fff');else if(p.go)U.pill(c,Math.round(p.v*3.6)+' km/h',x,h-20,{s:12})};
      if(local){one(0,w*.25);one(1,w*.75)}else one(me,w/2)},
    draw(c){c.fillStyle='#456';c.fillRect(0,0,1,1)},
    score:(S,i)=>HE>1?S.p[i].pts+' 点':S.p[i].fin?tm(S.p[i].fin):Math.max(0,Math.round(len-S.p[i].d))+' m',
    result(S){if(!S.done)return null;const r=S.p.map((_,i)=>i).sort((a,b)=>S.p[b].pts-S.p[a].pts||(S.p[a].best||999)-(S.p[b].best||999));return{rank:r,text:r.map(i=>S.p[i].best?tm(S.p[i].best):'—').join('　'),replay:0}},
    sfx:Object.assign({set(){Kit.tone(440,.05)},gun(){Kit.crack(1);Kit.roar(.7);Kit.crowd(.35)},go(){},foul(){Kit.tone(180,.2,'sawtooth',.06)},perf(){Kit.thump(.4);Kit.tone(880,.05,'triangle',.07)},tap(){Kit.thump(.3)},bad(){Kit.tone(200,.06,'triangle',.05)},knock(){Kit.thump(.8);Kit.hiss({f:500,d:.15,v:.2});Kit.buzz(30)},turn(){Kit.hiss({f:500,to:200,d:.5,v:.25});Kit.buzz(12)},win(){Kit.roar(1);Kit.chord([523,659,784,1047],.18,'triangle',.06)},fin(){Kit.tone(660,.1)},heat(){},jump(){Kit.hiss({f:900,to:1600,d:.12,v:.08})},land(){Kit.thump(.4)}},q.sfx)})}};
const V2={get COLORS(){return Versus.COLORS}};
})();
