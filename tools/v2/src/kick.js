/*{"n":"Kick","g":"PK 戦","d":"助走と読み合いの PK 戦。蹴る人はコースと踏み込みの間合い、守る人は体の向きを読んで跳ぶ。2 人で同時に対戦できる 3D ゲーム。","v":1}*/
/* PK 戦。席 0 と 1 が交互に蹴る。長さはメートル、ゴール線が z=0、ボールは z=11 */
const {cl,mix,sm}=Arena,U=Arena.ui,GW=3.66,GH=2.44,BZ=11,RUN=1.05,R=.11;
const aimOf=(x,y)=>[cl(x*5.2,-4.3,4.3),cl(.25+Math.max(0,-y)*3.1,.12,3.1)];
/* 守る人の体と手の位置。t は跳んでからの秒、d=[横,高さ] */
function keeper(t,d){const far=Math.abs(d[0]),T=.2+far*.105+(d[1]>1.7?.05:0),k=1-Math.pow(1-cl(t/T,0,1),1.9);const hx=d[0]*k,hy=mix(1.15,d[1],k);const bx=(Math.abs(d[0])<.75?d[0]*.6:d[0]-Math.sign(d[0])*.95)*k,by=mix(1,Math.max(.35,d[1]*.8),k);return{hx,hy,bx,by,k}}
const segD=(px,py,ax,ay,bx,by)=>{const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy||1e-6,k=cl(((px-ax)*dx+(py-ay)*dy)/l,0,1);return Math.hypot(px-ax-dx*k,py-ay-dy*k)};
function next(S){S.st='aim';S.t=0;S.ax=0;S.ay=.9;S.gd=null;S.gt=-1;S.tap=-1;S.b=[0,R,BZ];S.v=[0,0,0];S.out='';S.hint=0;S.go=0;S.sp=0;S.gl=0}
const goals=(S,i)=>S.r[i].filter(x=>x===1).length;
function decided(S){const a=goals(S,0),b=goals(S,1),na=S.r[0].length,nb=S.r[1].length;if(na<=5&&nb<=5){if(a>b+(5-nb)||b>a+(5-na))return true;return na===5&&nb===5&&a!==b}return na===nb&&a!==b}
Versus.run({id:'kick',title:'Kick',min:2,max:2,cpuDef:1,split:true,
  lead:'5 本ずつの PK 戦。蹴る人はコースと踏み込み、守る人は相手の体を読んで跳ぶ。',
  ui:{touch:{
    down(t,I){I.p=1;I.x=0;I.y=0;I.c++},
    move(t,I){const Q=Math.min(t.W,t.H)*.42;I.x=cl((t.x-t.x0)/Q,-1,1);I.y=cl((t.y-t.y0)/Q,-1,1)},
    up(t,I){I.p=0}},
    keys(k,on,I){const m={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[k];if(m){I.kx=I.kx||{};I.kx[k]=on;let x=0,y=0;for(const q in I.kx)if(I.kx[q]){x+=q==='ArrowRight'?1:q==='ArrowLeft'?-1:0;y+=q==='ArrowUp'?-1:0}if(on||!x&&!y&&0){I.x=x*.62;I.y=y*.55;I.p=1}return true}if(k===' '){if(on)I.c++;I.p=on;return true}return false}},
  help:[['蹴る','押したまま指を動かして狙い、離すと助走に入る。足がボールに届く瞬間にもう一度押すと、速く正確な球になる'],['守る','跳びたい方向へ指をはらう。長くはらうほど遠くへ、上へはらうと高く跳ぶ'],['読み合い','助走の最後に、蹴る人の体が狙った側へわずかに開く'],['勝ち','5 本ずつ蹴って多く決めた方。同じなら 1 本ずつ続ける']],
  init(){const S={p:[{lc:0},{lc:0}],r:[[],[]],k:0,done:0,msg:'',msgT:0,tt:0};next(S);return S},
  step(S,ins,dt,fx){S.tt+=dt;if(S.msgT>0)S.msgT-=dt;if(S.done)return;S.t+=dt;const K=S.k,G=1-K,a=ins[K]||{},g=ins[G]||{},pa=S.p[K],pg=S.p[G];
    const press=(a.c|0)!==pa.lc;pa.lc=a.c|0;pg.lc=g.c|0;
    if(S.st==='aim'){if(a.p){S.go=1;const [x,y]=aimOf(+a.x||0,+a.y||0);S.ax+=(x-S.ax)*Math.min(1,dt*16);S.ay+=(y-S.ay)*Math.min(1,dt*16)}
      if(S.t>.5&&(S.go&&!a.p||S.t>9)){S.st='run';S.t=0;fx('run')}return}
    /* 守る人が跳ぶ */
    if(S.gt<0&&(S.st==='run'&&S.t>.35||S.st==='fly')){const m=Math.hypot(+g.x||0,+g.y||0);if(g.p&&m>.3||pg.arm){pg.arm=(pg.arm||0)+dt;if(pg.arm>.07){pg.arm=0;S.gt=0;S.gd=[cl((+g.x||0)*3.5,-3.3,3.3),cl(.35+Math.max(0,-(+g.y||0))*2.5,.3,2.35)];fx('jump')}}}
    else if(S.gt>=0)S.gt+=dt;
    if(S.st==='run'){if(press&&S.tap<0&&S.t>.3)S.tap=S.t-Versus.lag(S,a);S.hint=S.t>RUN-.34?cl(S.ax/3,-1,1):0;
      if(S.t>=RUN+.09+(S.tap<0?Versus.lag(S,a):0)){const e=S.tap<0?.2:Math.abs(S.tap-RUN),q=e<.055?0:cl((e-.055)/.16,0,1);S.just=e<.055?1:0;const ang=Math.random()*6.283,sc=q*(.35+Math.random()*.75);const tx=S.ax+Math.cos(ang)*sc,ty=Math.max(.13,S.ay+Math.sin(ang)*sc*.9+q*.12);const sp=S.just?29:mix(26,20,q);
        const T=Math.hypot(BZ,tx)/sp;S.v=[tx/T,(ty-R)/T+4.6*T,-BZ/T];S.b=[0,R,BZ];S.st='fly';S.t=0;S.tx=tx;S.ty=ty;S.cv=cl(S.ax,-2,2)*.0;fx(S.just?'shot2':'shot')}return}
    if(S.st==='fly'){const b=S.b,v=S.v;for(let k=0;k<3;k++){const h=dt/3,z0=b[2];b[0]+=v[0]*h;v[1]-=9.2*h;b[1]+=v[1]*h;b[2]+=v[2]*h;if(b[1]<R){b[1]=R;v[1]=Math.abs(v[1])*.55;v[0]*=.9;v[2]*=.93}
        if(!S.out&&z0>.45&&b[2]<=.45){const d=S.gd||[0,1.1],q=keeper(S.gt<0?0:S.gt,S.gt<0?[0,1.15]:d);const ds=Math.min(segD(b[0],b[1],q.bx,q.by,q.hx,q.hy),Math.hypot(b[0]-q.hx,b[1]-q.hy)-.06,S.gt<0||Math.abs(d[0])<.7?segD(b[0],b[1],q.bx,.1,q.bx,1.75)-.02:9);if(ds<.31){S.out='save';v[2]=Math.abs(v[2])*(.12+Math.random()*.2);v[0]=v[0]*.3+Math.sign(b[0]-q.bx||1)*(2+Math.random()*3);v[1]=1.5+Math.random()*3;fx('save')}}
        if(!S.out&&z0>0&&b[2]<=0){const x=Math.abs(b[0]),y=b[1];if(Math.abs(x-GW-.06)<.15&&y<GH+.1||Math.abs(y-GH-.06)<.15&&x<GW+.1){S.out='post';v[2]=Math.abs(v[2])*.45;v[0]*=.5;v[1]=Math.abs(y-GH)<.16?(Math.random()-.3)*4:v[1];fx('post')}else if(x<GW&&y<GH){S.out='goal';fx('goal')}else{S.out='miss';fx('miss')}}
        if(S.out==='goal'&&b[2]<-1.55){if(!S.gl){S.gl=1;fx('net')}b[2]=-1.55;v[2]=Math.abs(v[2])*.08;v[0]*=.25;v[1]*.3}}
      if(S.out&&!S.sc){S.sc=1;const ok=S.out==='goal'?1:0;S.r[K].push(ok);S.msg=ok?'ゴール！':S.out==='save'?'止めた！':S.out==='post'?'ポスト！':'枠の外';S.msgT=1.5;S.rt=0}
      if(S.sc){S.rt+=dt;if(S.rt>2.5){S.sc=0;if(decided(S)){S.done=1;return}S.k=1-S.k;next(S)}}else if(S.t>3){S.out='miss'}}},
  cpu(S,i,lv,rnd){const p=S.p[i],o={x:0,y:0,a:0,c:p.lc,p:0,k:0};if(S.k===i){if(S.st==='aim'){if(S.t<.2||!p.tg){const c=rnd();p.tg=[(rnd()<.5?-1:1)*(c<.12?rnd()*.15:.4+rnd()*[.16,.24,.24][lv]),-(rnd()<.45?rnd()*.1:.3+rnd()*[.42,.36,.32][lv])];p.w=.9+rnd()*1.2;p.e=(rnd()-.5)*[.3,.17,.09][lv]}if(S.t<p.w){o.p=1;const k=sm(S.t/p.w*1.3);o.x=p.tg[0]*k;o.y=p.tg[1]*k}else p.tg2=1}else if(S.st==='run'){p.tg=null;if(S.t>=RUN+p.e&&S.tap<0)o.c=p.lc+1}return o}
    if(S.st==='aim'){p.rd=rnd()<[.32,.55,.78][lv];p.g=[(rnd()<.5?-1:1)*(.35+rnd()*.55),-rnd()*.75];if(rnd()<.1)p.g[0]*=.1;p.dt=[.16,.2,.24][lv]+(rnd()-.5)*.12}
    else if(S.st==='run'&&S.t>RUN-p.dt+.02||S.st==='fly'){if(p.rd&&S.hint)p.g=[S.ax/3.5+(rnd()-.5)*.25,-(S.ay-.35)/2.5+(rnd()-.5)*[.5,.36,.22][lv]];p.rd=0;o.p=1;o.x=cl(p.g[0],-1,1);o.y=cl(p.g[1],-1,0);if(Math.hypot(o.x,o.y)<.32)o.y=-.4}return o},
  stage:{free:true,shadow:9,far:320,near:.2,fov:40,sunI:2.4},
  scene(K,V){const T=K.T,v=new T.Vector3();Arena.sky(K,'night');K.sun.position.set(9,22,16);K.sunAt(0,0,6);
    Arena.turf(K,{w:78,d:62,z:14,stripe:5.5,cols:['#477a3a','#3d6d32'],edge:'#3a6530',paint(c){c.strokeStyle='rgba(255,255,255,.94)';c.lineWidth=.12;const z=-14;const L=(...p)=>{c.beginPath();c.moveTo(p[0],p[1]+z);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]+z);c.stroke()};L(-34,0,34,0);L(-34,0,-34,45);L(34,0,34,45);L(-9.16,0,-9.16,5.5,9.16,5.5,9.16,0);L(-20.16,0,-20.16,16.5,20.16,16.5,20.16,0);c.beginPath();c.arc(0,11+z,.13,0,7);c.fillStyle='#fff';c.fill();c.beginPath();c.arc(0,11+z,9.15,.93,Math.PI-.93);c.stroke()}});
    const goal=Arena.goal(K,{});const cr=Arena.bowl(K,{w:92,d:84,r:16,rows:15,x:0,z:26,y:1.3,fan:['#1f6fe8','#ff3b5f','#ffffff']});cr.level=.12;K.cr=cr;
    Arena.boards(K,[[-16.5,-4.6,0,25],[16.5,-4.6,0,25],[0,-7.2,0,10],[-37,16,Math.PI/2,40],[37,16,-Math.PI/2,40]],{h:1});Arena.lights(K,[[-48,-22],[48,-22],[-52,58],[52,58]],30);
    const ball=Arena.ball(K,R,'soccer'),tr=Arena.trail(K,22,.085,'#dfeeff',.5),cam=Arena.cam(K);
    const kit=[{shirt:'#1766e0',shorts:'#ffffff',socks:'#1766e0',trim:'#ffffff',shoes:'#ff7a1f'},{shirt:'#d9203f',shorts:'#15171f',socks:'#d9203f',trim:'#ffffff',shoes:'#d8f23a'}],gk=[{shirt:'#ffb91f',shorts:'#1a1c26',socks:'#ffb91f',sleeve:2,glove:'#f4f6ff',gloveS:1.28},{shirt:'#23b26b',shorts:'#10231a',socks:'#23b26b',sleeve:2,glove:'#f4f6ff',gloveS:1.28}];
    const kk=[0,1].map(i=>Human.make(K,Human.look(i,{kit:{...kit[i],num:i?9:10}}))),ks=[0,1].map(i=>Human.make(K,Human.look(i+4,{scale:1.04,kit:{...gk[i],num:1}})));const mates=[];for(let i=0;i<4;i++)for(const s of [0,1]){const h=Human.make(K,Human.look(i*2+s+1,{kit:{...kit[s],num:3+i*3+s}}));h.g.position.set((s?1:-1)*(2.6+i*1.05),0,44+Math.abs(i-1.5)*.2);h.yaw=Math.PI;h.base(Human.M.hips);mates.push(h)}
    const ref=Human.make(K,{skin:1,hair:'#222',kit:{shirt:'#161821',shorts:'#161821',socks:'#161821',trim:'#ffe14a'}});ref.g.position.set(8.4,0,9);ref.yaw=-Math.PI/2-.4;ref.base(Human.M.stand);
    /* 狙い */const aim=new T.Group(),a1=new T.Mesh(new T.RingGeometry(.2,.26,36),new T.MeshBasicMaterial({color:'#ffe14a',transparent:true,depthTest:false})),a2=new T.Mesh(new T.CircleGeometry(.045,16),a1.material);aim.add(a1,a2);aim.renderOrder=5;K.scene.add(aim);
    const ready=Human.M.ready,gr=Human.pose({hip:[0,-.2,0],hr:[.28,0,0],sp:[.25,0,0],lh:[.42,-.12,.32],rh:[-.42,-.12,.32],le:[.8,-.6,-.2],re:[-.8,-.6,-.2],lf:[.27,0,.05],rf:[-.27,0,.05],look:[-.1,0]});
    let last='',lk=-1,cele='',shake=0;
    return(S,me,dt,names,local)=>{const K2=S.k,G=1-K2,h=kk[K2],q=ks[G];kk[G].show(false);ks[K2].show(false);h.show(true);q.show(true);if(!local){Human.seat(K,h,K2)}
      const key=S.st+S.k+S.r[0].length+'_'+S.r[1].length;
      if(S.st==='aim'){if(lk!==K2||last!=='aim'){h.stop();q.stop();tr.clear();cele='';if(lk!==K2)cam.cut();lk=K2}h.g.position.set(-1.05,0,14.3);h.yaw=Math.PI-.3;h.base(Human.M.stand)}
      if(S.st==='run'){const k=cl(S.t/(RUN-.3),0,1),e=k*k*.35+k*.65;const x=mix(-1.05,-.2,e),z=mix(14.3,11.42,e);if(S.t<RUN-.32){h.g.position.set(x,0,z);h.run(dt,1.3*(.6+k),-4.2*(.6+k*.7),Math.PI-.3)}else{if(last!=='kick'){h.act(Human.M.kick,{from:Math.max(0,S.t-RUN+.3)});last='kick'}h.g.position.set(-.2,0,11.42);h.yaw=Math.PI-.25+S.hint*-.55;h.base(Human.M.stand)}}
      if(S.st!=='run'||last!=='kick')last=S.st==='run'?'run':S.st;
      if(S.st==='fly'){h.g.position.set(-.2,0,mix(11.42,10.9,sm(S.t*2)));h.base(Human.M.stand)}
      /* キーパー */
      const gt=S.gt;if(gt<0||!S.gd){const sw=S.st==='aim'?Math.sin(S.tt*2.2)*.35:0;q.g.position.set(sw,0,.35);q.yaw=0;q.stop();gr[1]=-.2+Math.abs(Math.sin(S.tt*5))*.05;q.base(gr,12)}
      else{const d=S.gd,far=Math.abs(d[0]);if(cele!=='d'&&cele!=='c'){cele='d';if(far<.75)q.act(Human.clip([[0,gr],[.16,{lh:[.12,d[1]-1.35,.42],rh:[-.12,d[1]-1.35,.42],lift:Math.max(0,d[1]-1.9)*.8,hip:[0,d[1]<.8?-.42:-.05,0]}],[.6,{}],[1,{lift:0}]]),{hold:true});else q.act(Human.M.dive(d[0]>0?1:-1,d[1],far/1.4+.35),{hold:true})}
        const m=keeper(gt,d);q.g.position.set(far<.75?m.hx:(Math.abs(d[0])-1.45>0?(d[0]-Math.sign(d[0])*1.45):0)*m.k,0,.35);q.yaw=0}
      if(S.out&&S.rt>.35&&cele!=='c'){cele='c';if(S.out==='goal'){h.act(Human.M.joy)}else{h.act(Human.M.sad);if(S.out==='save'&&gt>1.2)q.act(Human.M.pump)}}
      for(const x of [h,q,ref])x.update(dt);if((S.tt*60|0)%3===0||S.tt<.2)for(const m of mates){if(S.out&&S.rt<.1)m.act(S.out==='goal'?(mates.indexOf(m)%2===K2?Human.M.joy:Human.M.sad):Human.M.clap,{sp:1});m.update(dt*3)}
      const b=S.b;ball.position.set(b[0],b[1],b[2]);if(S.st==='fly')ball.spin(-14,S.ax*2,0,dt);if(S.st==='fly'&&!S.out)tr.push(ball.position);else tr.fade();
      const mine=!local&&me===K2;aim.visible=mine&&(S.st==='aim'&&!!S.go||S.st==='run');aim.position.set(S.ax,S.ay,.1);a1.material.opacity=S.st==='run'?.35:.95;a1.material.color.set(Math.abs(S.ax)>GW-.1||S.ay>GH-.08?'#ff5a4a':'#ffe14a');
      /* カメラ：蹴る人の後ろ、守る人の後ろ、決着は横から */
      const keep=!local&&me===G;const s2=S.out&&S.rt>.6;
      if(s2&&S.out==='goal')cam.to([h.g.position.x+2.4,1.5,h.g.position.z-3.6],[h.g.position.x,1.25,h.g.position.z],30,3,dt);
      else if(s2)cam.to([q.g.position.x-1.8,1.5,5.4],[q.g.position.x*.8,.9,.2],30,3,dt);
      else if(keep)cam.to([S.st==='fly'?b[0]*.12:0,2.05,-4.3],[0,1.2,8],31,5,dt);
      else{const run=S.st==='run'?sm(S.t/RUN):S.st==='fly'?1:0;cam.to([mix(.35,.5,run),mix(2.15,1.75,run),mix(19.4,16.4,run)-(S.st==='fly'?sm(S.t*2)*2.2:0)],[0,1.12,0],mix(25,24,run),5,dt)}
      cr.level=S.st==='run'?.02:.14;goal.traverse(o=>{if(o.material&&o.material.map)o.material.opacity=keep&&!s2?.22:.8});K.goal=goal}},
  on3d:{run(){Kit.crowd(.5)},shot(S,K){K.burst(0,.05,BZ,['#4fae45','#7a5a30'],9,3);K.shake(.06)},shot2(S,K){K.burst(0,.05,BZ,['#ffffff','#ffe14a','#4fae45'],18,4.5);K.shake(.12)},net(S,K){K.goal.hit(S.b[0],S.b[1],1.1)},goal(S,K){K.cr.cheer(3.2);K.shake(.12)},save(S,K){K.burst(S.b[0],S.b[1],.4,['#fff','#cfe3ff'],16,4);K.cr.cheer(2.4);K.shake(.16)},post(S,K){K.burst(S.b[0],S.b[1],0,['#fff'],14,4);K.shake(.2);K.cr.cheer(1.2)}},
  overlay(c,S,me,w,h){const K=S.k;const dots=(i,y)=>{const n=Math.max(5,S.r[0].length,S.r[1].length+(S.k===1?1:0)),L=S.r[i].slice(-5),bx=14;c.save();c.fillStyle='rgba(10,14,30,.78)';c.beginPath();c.roundRect(bx,y,128,24,6);c.fill();c.fillStyle=Versus.COLORS[i];c.fillRect(bx,y+3,4,18);for(let k=0;k<5;k++){c.beginPath();c.arc(bx+20+k*17,y+12,5.4,0,7);const r=L[k];c.fillStyle=r===1?'#3ddc6b':r===0?'#ff4a4a':'rgba(255,255,255,.22)';c.fill()}c.fillStyle='#fff';c.font=U.F(15,900);c.textAlign='center';c.fillText(goals(S,i),bx+114,y+17.5);c.restore()};dots(0,12);dots(1,39);
    const two=false,mine=me===K;
    if(S.st==='aim'&&S.t<9)U.pill(c,mine?(S.go?'離すと助走':'押したまま狙う'):'相手が狙っている… 体の向きを読もう',w/2,h-26,{s:13.5});
    if(S.st==='run'){if(mine){const k=cl(1-S.t/RUN,0,1),x=w/2,y=h*.8,j=S.tap>=0;c.save();c.lineWidth=5;c.strokeStyle='rgba(255,255,255,.9)';c.beginPath();c.arc(x,y,26,0,7);c.stroke();c.strokeStyle=j?(Math.abs(S.tap-RUN)<.055?'#3ddc6b':'#ff6a4a'):'#ffe14a';c.lineWidth=6;c.beginPath();c.arc(x,y,26+(j?Math.abs(S.tap-RUN)*170:k*150),0,7);c.stroke();c.restore();U.pill(c,j?(Math.abs(S.tap-RUN)<.055?'ジャスト！':S.tap<RUN?'早い':'遅い'):'輪が重なったら押す',x,h-26,{s:13.5})}else U.pill(c,S.gt<0?'今だ、はらって跳べ':'',w/2,h-26,{s:13.5,bg:S.gt<0?'rgba(220,40,50,.85)':'transparent'})}
    if(S.st==='fly'&&S.just&&S.t<.5&&!S.out)U.big(c,'JUST!',w/2,h*.62,36,'#7dffb0',1+.3*(1-S.t*2),1-S.t*2)},
  draw(c,S){c.fillStyle='#2f7a35';c.fillRect(0,0,1,1)},
  score:(S,i)=>String(goals(S,i)),result(S){if(!S.done)return null;const a=goals(S,0),b=goals(S,1);return{rank:a>=b?[0,1]:[1,0],text:a+' − '+b,replay:0}},
  sfx:{go(){Kit.whistle(.35);Kit.crowd(.35)},run(){},jump(){Kit.hiss({f:700,d:.16,v:.08})},shot(){Kit.thump(.8);Kit.hiss({f:900,d:.06,v:.15});Kit.buzz(12)},shot2(){Kit.thump(1);Kit.hiss({f:1300,d:.08,v:.24});Kit.buzz(20)},save(){Kit.thump(.9);Kit.roar(.7);Kit.buzz(26)},post(){Kit.tone(880,.35,'triangle',.14);Kit.tone(1330,.25,'sine',.08);Kit.roar(.4)},goal(){Kit.roar(1);Kit.buzz(30)},net(){Kit.hiss({f:3200,d:.22,v:.14,to:900})},miss(){Kit.tone(200,.2,'sine',.08);Kit.roar(.2)}}});
