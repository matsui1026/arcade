/* コースに分かれて競う種目（短距離・ハードル・競泳・ボート）の共通エンジン。human / arena / versus の後に読む。
   mode 'tap'  : 足が着く瞬間に押す。輪が重なった時がいちばん伸びる
   mode 'hold' : 押してかき、力が満ちた所で離す。戻り切った時に次を始める
   タイミングのずれは手元の端末で測って I.k（5000+ミリ秒 など）で送るので、通信の遅れに左右されない */
(function(){
'use strict';
const {cl,mix,sm}=Arena,U=Arena.ui,H=Human,P=H.pose;
const tm=t=>t>=60?Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0'):t.toFixed(2);
window.Race={tm,run(q){const {id,len,mode}=q,TAP=mode==='tap',HE=q.heats||1;const vw=()=>window['__'+id];
  const lane=(i,n)=>(i-(n-1)/2)*q.lane;
  /* 次の拍までの秒。拍は進んだ距離で決まる */
  const stepL=(p)=>q.step?q.step(p.v):4.57,beat=p=>{const L=stepL(p),b=q.beat?q.beat(p.d):p.bd;return[b,Math.max(1.2,p.v)/L]};
  const err=p=>{const [b,c]=beat(p),f=b-Math.floor(b);return(f<.5?f:f-1)/c};
  const judge=(seat,up)=>{const o=vw(),S=o&&o.S,p=S&&S.p[seat];if(!p||S.st!=='go')return 0;return TAP?5000+Math.round(err(p)*1000):up?5000+Math.round(cl(p.x,0,1.6)*1000):7000+Math.round(cl(p.x,0,3)*1000)};
  const heat=S=>{S.st='set';S.t=0;S.gun=2+Math.random()*1.1;S.p.forEach((p,i)=>{Object.assign(p,{d:0,v:0,bd:.5,f:.35,m:0,x:1,h:0,hq:0,fin:0,rk:-1,st:1,o2:1,go:0,foul:0,q:'',qt:0,jd:-1,wall:1,tn:0,hs:0,sn:0,hj:0,hk:0,arm:0,kn:0,r:-1,cb:null,nb:null,cm:null})})};
  const good=(p,l,t=.55)=>{p.q=l;p.qt=t};
  Versus.run({id,title:q.title,min:2,max:4,cpuDef:3,split:true,lead:q.lead,help:q.help,netOptions:[{k:'cpu',cpu:true,label:'空き席',d:1}].filter(()=>0),
    ui:{touch:{down(t,I){I.k=judge(t.w?1:vw().me,0);I.p=1;I.x=0;I.y=0;I.c++},move(t,I){const Q=Math.min(t.W,360)*.2;I.x=cl((t.x-t.x0)/Q,-1,1);I.y=cl((t.y-t.y0)/Q,-1,1)},up(t,I){I.k=judge(t.w?1:vw().me,1);I.p=0}},
      keys(k,on,I){if(k===' '||k==='Enter'){I.k=judge(vw().me,!on);I.p=on;if(on)I.c++;return true}if(k==='ArrowLeft'||k==='ArrowRight'){I.x=on?(k==='ArrowLeft'?-1:1):0;return true}return false}},
    init(n){const S={p:Array.from({length:n},()=>({pts:0,best:0,lc:0,pp:0})),ht:0,tt:0,done:0,msg:'',msgT:0,rec:0};heat(S);return S},
    step(S,ins,dt,fx){S.tt+=dt;S.t+=dt;if(S.msgT>0)S.msgT-=dt;
      if(S.st==='set'&&S.t>=S.gun-1.1&&S.t-dt<S.gun-1.1)fx('set');if(S.st==='set'&&S.t>=S.gun){S.st='go';S.t=0;fx('gun')}
      const go=S.st==='go',lead=Math.max(...S.p.map(p=>p.d));
      S.p.forEach((p,i)=>{const I=ins[i]||{},tap=I.c!==p.lc&&I.c>0,was=p.pp,hold=!!I.p;p.lc=I.c;p.pp=hold?1:0;if(p.qt>0)p.qt-=dt;const loc=I.k>=5000;
        if(S.st==='set'){if(tap&&S.t>S.gun-1.05&&!p.foul){p.foul=1;good(p,'フライング',1);fx('foul')}return}
        if(p.fin){p.v=Math.max(q.out||0,p.v-dt*(q.brake||3));p.d+=p.v*dt;return}if(!go&&S.st!=='end')return;
        if(!p.go){const R=S.t;if(p.foul?R>.55:(tap||hold)&&R>.02){p.go=1;p.r=R;p.v=q.v0*(p.foul?.5:R<.28?1:R<.42?.85:.6);if(!p.foul)good(p,R<.28?'好スタート！':R<.42?'NICE':'出おくれ',.8);p.x=TAP?0:1;p.m=0;if(!TAP&&hold){p.m=1;p.x=0;p.cq=1}fx('go');return}if(R>.9){p.go=1;p.v=q.v0*.5}return}
        const cu=(lead-p.d>1.5)?1+Math.min(.02,(lead-p.d)*.004):1;const vm=q.vmax*cu;
        if(TAP){const [b0]=beat(p);p.v+=(vm*(.8+.2*p.f)-p.v)*q.acc*dt;if(p.kn>0){p.kn-=dt;p.v*=1-dt*1.2}const d0=p.d;p.d+=p.v*dt;if(!q.beat)p.bd+=p.v*dt/stepL(p);const [b1,c]=beat(p);p.f=Math.max(0,p.f-dt*.035);
          if(tap){const e=loc?(I.k-5000)/1000:err(p),B=Math.round(b1-e*c),a=Math.abs(e),jump=q.jump&&q.jump(B);if(B!==p.jd){p.jd=B;p.e=e;const w=jump?1.15:1;
              if(a<.05*w){p.f=Math.min(1,p.f+(jump?.2:.15));p.v+=q.kick;good(p,'PERFECT');p.sn=0;fx('perf')}else if(a<.1*w){p.f=Math.min(1,p.f+.05);p.v+=q.kick*.35;good(p,'GOOD');fx('tap')}else{p.f=Math.max(0,p.f-.13);good(p,e<0?'早い':'遅い');fx('bad')}
              if(jump){p.hq=a<.17?1:0;p.hs=B}}else{p.f=Math.max(0,p.f-.08)}}
          const fb=Math.floor(b1+.5-.0),done=fb-1;if(Math.floor(b1-.32)>Math.floor(b0-.32)&&b0>0){const B=Math.floor(b1-.32);if(p.jd<B&&B>1){p.f=Math.max(0,p.f-.14);good(p,'MISS',.35)}}
          if(q.jump){const nb=Math.ceil(b1-.0001),B=Math.round(b1);if(q.jump(B)&&b1>=B-.12&&p.hj!==B){p.hj=B;p.h=.0001;}if(p.h>0){p.h+=dt/.5;if(p.h>=.3&&p.hk!==p.hj){p.hk=p.hj;if(p.hs!==p.hj||!p.hq){p.kn=.7;p.v*=.8;p.f*=.6;p.hits=(p.hits||0)+1;S.dn=(S.dn||0)+1;p.lastHit=p.hj;good(p,'引っかけた',.7);fx('knock')}}if(p.h>=1)p.h=0}}}
        else{/* 押してかき、離して伸びる */if(hold&&!was&&p.m===0){const x=loc&&I.k>=7000?(I.k-7000)/1000:p.x;const c=x<.55?.35:x<.9?.8:x<1.35?1:.92;p.cq=c;p.m=1;p.x=0;if(x<.9)good(p,'戻りが早い',.4)}
          else if(!hold&&was&&p.m===1){const x=loc&&I.k<7000?(I.k-5000)/1000:p.x,ql=x>=.82&&x<=1.06?1:x<.82?Math.pow(x/.82,1.3)*.85:cl(1-(x-1.06)*1.6,.35,.9);let pw=q.pow*ql*p.cq*(.62+.38*Math.min(1,p.st*2.2));if(q.breath){if(Math.abs(+I.x||0)>.3){p.o2=1;p.br=(+I.x>0?1:-1);p.v*=.985}else{p.br=0}if(p.o2<.22)pw*=.55}p.v+=pw;p.st=Math.max(0,p.st-q.cost);good(p,ql===1?(p.cq===1?'PERFECT':'GOOD'):x<.82?'早い':'遅い',.5);p.m=0;p.x=0;p.arm++;fx(ql===1?'perf':'tap')}
          if(p.m===1){p.x+=dt/q.drive;p.v+=q.pow*.16*dt;if(p.x>1.45){p.m=0;p.x=0;p.arm++;p.v*=.96;good(p,'かきすぎ',.5)}}else p.x+=dt/q.rec;
          p.st=Math.min(1,p.st+dt*q.regen);if(q.breath)p.o2=Math.max(0,p.o2-dt*.105);p.v-=p.v*p.v*q.drag*dt/(cu*cu);p.v=Math.max(q.vmin,p.v);const w0=Math.floor(p.d/(q.pool||1e9));p.d+=p.v*dt;
          if(q.pool&&Math.floor(p.d/q.pool)>w0&&p.d<len-.5){/* 壁：手前で押しておくと、け伸びで伸びる */p.tn=.9;const k=p.wq||0;p.v=Math.max(p.v,q.vmin)+(.35+k*.75);good(p,k>.8?'けり出し！':k>.3?'NICE ターン':'ターン',.8);p.wq=0;fx('turn')}if(p.tn>0)p.tn-=dt;
          if(q.pool&&tap){const r=q.pool-(p.d%q.pool);if(r<2.4&&p.d<len-q.pool+1)p.wq=r<1.5?1:.5}}
        if(p.d>=len){p.fin=S.t-(p.d-len)/p.v;const r=S.p.filter(o=>o.fin&&o!==p&&o.fin<p.fin).length;p.rk=r;if(!p.best||p.fin<p.best)p.best=p.fin;fx(r===0?'win':'fin')}});
      const fin=S.p.filter(p=>p.fin);if(go&&(fin.length===S.p.length||fin.length&&S.t>Math.min(...fin.map(p=>p.fin))+(q.wait||9))){S.st='end';S.t=0;const O=S.p.slice().sort((a,b)=>(a.fin||999-a.d/1e3)-(b.fin||999-b.d/1e3));O.forEach((p,k)=>{p.rk=k;p.pts+=S.p.length-k;if(k===0)p.win=(p.win||0)+1});fx('heat')}
      if(S.st==='end'&&S.t>(S.ht+1<HE?3.6:3)){if(S.ht+1<HE){S.ht++;heat(S)}else S.done=1}},
    cpu(S,i,lv,rnd){const p=S.p[i],o={x:0,y:0,a:0,k:0,p:0,c:p.cc||0};if(S.st==='set'){p.cr=[.42,.3,.2][lv]+rnd()*.12;return o}if(S.st!=='go')return o;if(!p.go){if(S.t>p.cr){o.c=p.cc=(p.cc||0)+1;o.p=1}return o}
      if(TAP){const [b,c]=beat(p),B=Math.floor(b)+1;if(p.cb==null||p.cb<Math.floor(b)-1)p.cb=Math.floor(b);if(p.nb!==p.cb+1){p.nb=p.cb+1;p.ce=(rnd()+rnd()-1)*[.15,.1,.062][lv]}if((b-p.nb)/c>=p.ce){p.cb=p.nb;o.c=p.cc=(p.cc||0)+1}return o}
      if(p.m===1){if(p.ct==null||p.cm!==1){p.cm=1;p.ct=.93+(rnd()+rnd()-1)*[.34,.2,.12][lv]}if(q.breath&&(p.o2<.5))o.x=i%2?1:-1;o.p=p.x<p.ct?1:0}else{if(p.cm!==0){p.cm=0;p.cw=1+rnd()*[.7,.4,.25][lv]+(p.st<.35?.8:0)}const wall=q.pool&&q.pool-(p.d%q.pool)<1.4;if(p.x>p.cw||wall&&p.x>.6){o.p=1;if(!p.pp)p.cc=(p.cc||0)+1}o.c=p.cc||0}return o},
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
      const one=(i,x,W)=>{const p=S.p[i];if(!p)return;const y=h*.82;if(S.st==='go'&&!p.fin){if(p.go){if(TAP){const [b,cd]=beat(p),R=24;for(let k=1;k<=2;k++){const B=Math.floor(b-.0)+k,t=(B-b)/cd;if(t>1)continue;const J=q.jump&&q.jump(B);c.globalAlpha=cl(1.15-t*1.1,0,1);c.strokeStyle=J?'#ff7a3d':'#ffe14a';c.lineWidth=J?7:5;c.beginPath();c.arc(x,y,R+t*105,0,7);c.stroke();c.globalAlpha=1;if(k===1&&J)U.pill(c,'跳ぶ',x,y,{s:13,bg:'#e2561b'})}c.strokeStyle='rgba(255,255,255,.95)';c.lineWidth=4;c.beginPath();c.arc(x,y,R,0,7);c.stroke()}
            else{const R=40;c.lineCap='round';c.lineWidth=11;c.strokeStyle='rgba(8,12,24,.5)';c.beginPath();c.arc(x,y,R,0,7);c.stroke();const a0=-Math.PI/2,k=Math.PI*2/1.45;if(p.m){c.strokeStyle='rgba(110,255,160,.75)';c.lineCap='butt';c.beginPath();c.arc(x,y,R,a0+k*.82,a0+k*1.06);c.stroke();c.lineCap='round';c.strokeStyle=p.x>=.82&&p.x<=1.06?'#5dff9a':'#ffe14a';c.beginPath();c.arc(x,y,R,a0,a0+k*Math.min(1.45,p.x));c.stroke()}else{c.strokeStyle=p.x>=.9?'#7fd0ff':'rgba(255,255,255,.6)';c.beginPath();c.arc(x,y,R,a0,a0+Math.PI*2*Math.min(1,p.x));c.stroke()}U.pill(c,p.m?(p.x>.8?'離す！':'ためる'):p.x>=.9?'押す！':'戻す',x,y,{s:12.5,bg:'rgba(0,0,0,0)'});U.bar(c,x-50,y+58,100,7,p.st,p.st<.3?'#ff5a4a':'#63e08a');if(q.breath){U.bar(c,x-50,y+70,100,7,p.o2,p.o2<.3?'#ff5a4a':'#7fd0ff');if(p.o2<.34)U.pill(c,'横へはらって息つぎ',x,y-66,{s:13,bg:'#d23a2a'})}}}
          else U.big(c,'押す！',x,y,30,'#ffe14a')}
        if(p.qt>0&&p.q)U.big(c,p.q,x,h*.82-(TAP?64:92),p.q==='PERFECT'?28:22,/PERFECT|好|け/.test(p.q)?'#7dffb0':/GOOD|NICE/.test(p.q)?'#ffffff':'#ffb199',1,p.qt*3);if(p.fin)U.big(c,(p.rk+1)+' 位  '+tm(p.fin),x,h*.8,30,p.rk===0?'#ffd23a':'#fff');else if(p.go)U.pill(c,Math.round(p.v*3.6)+' km/h',x,h-20,{s:12})};
      if(local){one(0,w*.25);one(1,w*.75)}else one(me,w/2)},
    draw(c){c.fillStyle='#456';c.fillRect(0,0,1,1)},
    score:(S,i)=>HE>1?S.p[i].pts+' 点':S.p[i].fin?tm(S.p[i].fin):Math.max(0,Math.round(len-S.p[i].d))+' m',
    result(S){if(!S.done)return null;const r=S.p.map((_,i)=>i).sort((a,b)=>S.p[b].pts-S.p[a].pts||(S.p[a].best||999)-(S.p[b].best||999));return{rank:r,text:r.map(i=>S.p[i].best?tm(S.p[i].best):'—').join('　'),replay:0}},
    sfx:Object.assign({set(){Kit.tone(440,.05)},gun(){Kit.crack(1);Kit.roar(.7);Kit.crowd(.35)},go(){},foul(){Kit.tone(180,.2,'sawtooth',.06)},perf(){Kit.thump(.4);Kit.tone(880,.05,'triangle',.07)},tap(){Kit.thump(.3)},bad(){Kit.tone(200,.06,'triangle',.05)},knock(){Kit.thump(.8);Kit.hiss({f:500,d:.15,v:.2});Kit.buzz(30)},turn(){Kit.hiss({f:500,to:200,d:.5,v:.25});Kit.buzz(12)},win(){Kit.roar(1);Kit.chord([523,659,784,1047],.18,'triangle',.06)},fin(){Kit.tone(660,.1)},heat(){}},q.sfx)})}};
const V2={get COLORS(){return Versus.COLORS}};
})();
