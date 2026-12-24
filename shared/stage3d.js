/* Arcade の 3D 舞台（three.js を使う）。versus.js が、scene を持つゲームのときだけ読み込む。
   ゲームの座標（幅 aw・高さ ah）をそのまま使う。上から見るゲームは (x, y) を床の (x, z) に、
   横から見るゲームは (x, y) を (x, 高さ) に置く。1 単位 = 10。
   Stage3D.make(host, {aw, ah, side, sky:[上,下], ground, light}) -> K
     K.pawn(色) K.ball(色,r,{style}) K.box K.disc K.floor K.tree K.sparks K.put(obj,x,y,高さ)
     K.view(rot, flat)  見る向き。flat=true は真上から（1 台で 2 人のとき）
     K.pick(px,py)      画面の点 → ゲームの座標
     K.proj(x,y,h)      ゲームの座標 → 画面の点
     K.render(dt)
*/
(function(){
'use strict';
const U=10;
/* 仕上げの画像処理：明るい所の光をにじませ、四すみを少し落とす */
function post(T,R){if(!R.capabilities.isWebGL2)return null;try{
  const tri=new T.BufferGeometry();tri.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));tri.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,0,2],2));
  const vs='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';const sm=(f,u)=>new T.ShaderMaterial({vertexShader:vs,fragmentShader:'varying vec2 v;'+f,uniforms:u,depthTest:false,depthWrite:false});
  const half={type:T.HalfFloatType,depthBuffer:false},main=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:4}),b=[0,1,2,3].map(()=>new T.WebGLRenderTarget(4,4,half));
  const pick=sm('uniform sampler2D t;uniform vec2 p;uniform float h;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,mod(float(i),2.)<.5?-1.:1.);vec3 s=min(texture2D(t,v+o*p).rgb,vec3(6.));float m=max(s.r,max(s.g,s.b)),n=min(s.r,min(s.g,s.b)),k=(m-n)/max(m,.01);c+=s*mix(smoothstep(2.4,4.,m)*.5,smoothstep(1.02,1.9,m)+k*.55*smoothstep(.82,1.15,m),h);}gl_FragColor=vec4(c*.25,1.);}',{t:{value:null},p:{value:new T.Vector2()},h:{value:0}});
  const blur=sm('uniform sampler2D t;uniform vec2 p;void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+p*1.385).rgb+texture2D(t,v-p*1.385).rgb)*.316;c+=(texture2D(t,v+p*3.231).rgb+texture2D(t,v-p*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}',{t:{value:null},p:{value:new T.Vector2()}});
  const fin=sm('uniform sampler2D t,a,b;uniform float e,g;vec3 S(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(.41667))-.055,step(.0031308,c));}void main(){vec3 c=texture2D(t,v).rgb+(texture2D(a,v).rgb*.55+texture2D(b,v).rgb*.8)*g;c*=e;float l=max(c.r,max(c.g,c.b));if(l>.9){float k=.9+.1*(1.-exp(-(l-.9)*3.));c=mix(c*k/l,min(c,vec3(1.)),.55);}c=S(clamp(c,0.,1.));vec2 d=v-.5;c*=1.-dot(d,d)*.24;c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;gl_FragColor=vec4(c,1.);}',{t:{value:main.texture},a:{value:b[1].texture},b:{value:b[3].texture},e:{value:1},g:{value:1}});
  const sc=new T.Scene(),cm=new T.OrthographicCamera(-1,1,1,-1,0,1),q=new T.Mesh(tri,fin);q.frustumCulled=false;sc.add(q);const sz=new T.Vector2();let w=0,h=0;
  const run=(m,to)=>{q.material=m;R.setRenderTarget(to);R.render(sc,cm)};
  return{render(S,cam,g){R.getDrawingBufferSize(sz);if(sz.x!==w||sz.y!==h){w=sz.x;h=sz.y;main.setSize(w,h);const a=Math.max(2,w>>2),c=Math.max(2,h>>2);b[0].setSize(a,c);b[1].setSize(a,c);b[2].setSize(a>>1||1,c>>1||1);b[3].setSize(a>>1||1,c>>1||1)}
    R.setRenderTarget(main);R.render(S,cam);const sh=R.shadowMap.autoUpdate;R.shadowMap.autoUpdate=false;pick.uniforms.t.value=main.texture;
    const bl=(from,to,x,y)=>{blur.uniforms.t.value=from.texture;blur.uniforms.p.value.set(x/from.width,y/from.height);run(blur,to)};
    pick.uniforms.p.value.set(1/w,1/h);pick.uniforms.h.value=g;run(pick,b[0]);bl(b[0],b[1],1,0);bl(b[1],b[0],0,1);bl(b[0],b[1],1,0);bl(b[1],b[2],1,0);bl(b[2],b[3],0,1);bl(b[3],b[2],1.6,0);bl(b[2],b[3],0,1.6);bl(b[1],b[0],0,1);
    fin.uniforms.a.value=b[0].texture;fin.uniforms.e.value=R.toneMappingExposure;fin.uniforms.g.value=1;run(fin,null);R.shadowMap.autoUpdate=sh}}}catch(e){console.warn(e);return null}}
function make(host,o){
  const T=window.THREE;const AW=o.aw,AH=o.ah,side=!!o.side;
  const cv=document.createElement('canvas');cv.className='gl';cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block';
  const R=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:!!o.alpha,powerPreference:'high-performance'});const POST=o.alpha?null:post(T,R);
  R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.toneMapping=T.LinearToneMapping;R.toneMappingExposure=(o.exposure||1.12)*.9;
  host.insertBefore(cv,host.firstChild);
  const S=new T.Scene();
  /* 空：上下のグラデーション */
  const sky=(()=>{const c=document.createElement('canvas');c.width=4;c.height=256;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,256);(o.sky||['#6db9f7','#dff1ff']).forEach((k,i,a)=>g.addColorStop(i/(a.length-1),k));x.fillStyle=g;x.fillRect(0,0,4,256);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t})();
  if(!o.alpha)S.background=sky;/* 空は光の設定に影響されない */
  if(o.fog)S.fog=new T.Fog(o.fog,o.fogNear||26,o.fogFar||60);
  /* 映り込み */
  try{const pm=new T.PMREMGenerator(R),es=new T.Scene();es.background=new T.Color('#56657c');
    const pl=(c,i,x,y,z,w,h)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);es.add(m)};
    pl('#ffffff',3.2,0,9,2,9,5);pl('#cfe6ff',1.6,-9,4,0,5,8);pl('#ffe2c4',1.4,9,3,3,5,7);pl('#3b4456',1,0,-8,0,30,30);
    S.environment=pm.fromScene(es,.04).texture;pm.dispose()}catch(e){}
  const hemi=new T.HemisphereLight(o.hemi||'#eaf4ff',o.hemiG||'#8a7a66',o.hemiI==null?.7:o.hemiI);S.add(hemi);
  const sun=new T.DirectionalLight(o.sun||'#fff3dd',o.sunI==null?2.35:o.sunI);const cx=AW/2*U,cz=side?0:AH/2*U,cy=side?AH*.3*U:0;
  sun.position.set(cx-5,cy+14,cz+(side?9:5));sun.target.position.set(cx,cy,cz);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.radius=4;sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;
  const sp=o.shadow||Math.max(AW,AH)*U*.78;const sunOff=sun.position.clone().sub(sun.target.position);Object.assign(sun.shadow.camera,{left:-sp,right:sp,top:sp,bottom:-sp,near:1,far:o.shadow?70:44});S.add(sun,sun.target);

  const cam=new T.PerspectiveCamera(o.fov||32,1,o.near||.5,o.far||200);
  const std=(color,r=.55,m=0,x)=>new T.MeshStandardMaterial(Object.assign({color,roughness:r,metalness:m},x));
  const mesh=(g,m,cast=true,recv=true)=>{const q=new T.Mesh(g,m);q.castShadow=cast;q.receiveShadow=recv;return q};
  const K={T,scene:S,cam,sun,hemi,cv,U,std,mesh,renderer:R,AW,AH};
  K.glow=o.glow||0;/* 1 で夜の光り方 */K.add=(...a)=>{S.add(...a);return a[0]};
  /* 位置を決める：上から見るゲーム (x,y,高さ)、横から見るゲーム (x,y,奥行き) */
  K.put=(q,x,y,h=0)=>{if(side)q.position.set(x*U,(AH-y)*U,h*U);else q.position.set(x*U,h*U,y*U);return q};
  K.gy=y=>(AH-y)*U;
  K.tex=(w,h,paint,rep)=>{const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;if(rep){t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rep[0],rep[1])}return t};
  /* 角の丸い板 */
  K.slab=(w,h,d,r,mat,bev=.06)=>{const s=new T.Shape(),x=-w/2,y=-h/2;r=Math.min(r,w/2,h/2);s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);
    const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:bev>0,bevelSize:bev,bevelThickness:bev,bevelSegments:3,curveSegments:8});g.rotateX(-Math.PI/2);return mesh(g,mat)};
  /* 床：絵を描いた板。w,h はゲーム単位 */
  K.floor=(paint,x=o.fx||0)=>{const px=1024/Math.max(AW,AH);const t=K.tex(Math.round(AW*px),Math.round(AH*px),(c,w,h)=>{c.scale(w/AW,h/AH);paint(c)});const m=mesh(new T.PlaneGeometry(AW*U,AH*U),std('#fff',.72,0,{map:t}),false,true);m.rotation.x=-Math.PI/2;m.position.set(AW/2*U,.012,AH/2*U);S.add(m);return m};
  K.ground=(color,y=-.02,paint,rep)=>{const m=mesh(new T.CircleGeometry(90,48),std(color,.95,0,paint?{map:K.tex(256,256,paint,rep||[40,40])}:{}),false,true);m.rotation.x=-Math.PI/2;m.position.set(AW/2*U,y,side?0:AH/2*U);S.add(m);return m};
  /* 外わく（上から見る盤） */
  K.frame=(mat,h=.5,t=.35,pad=0)=>{const g=new T.Group(),w=AW*U+pad*2,d=AH*U+pad*2;for(const [x,z,a,b] of [[0,-d/2-t/2,w+t*2,t],[0,d/2+t/2,w+t*2,t],[-w/2-t/2,0,t,d],[w/2+t/2,0,t,d]]){const m=K.slab(a,b,h,.1,mat,.05);m.position.set(x,0,z);g.add(m)}g.position.set(AW/2*U,0,AH/2*U);S.add(g);return g};
  /* 人形：丸い体・目・足。dir は進む向き */
  K.pawn=(color,s=1,opt={})=>{const g=new T.Group(),b=new T.Group();g.add(b);const mat=std(color,.42,.02);
    const body=mesh(new T.SphereGeometry(1,28,22),mat);body.scale.set(.92,1.08,.86);body.position.y=1.12;b.add(body);
    const belly=mesh(new T.SphereGeometry(.72,20,16),std(new T.Color(color).lerp(new T.Color('#fff'),.62),.6),false);belly.scale.set(.9,.95,.5);belly.position.set(0,.98,.47);b.add(belly);
    const eyes=[];for(const x of [-.33,.33]){const e=mesh(new T.SphereGeometry(.24,16,12),std('#fff',.25),false);e.scale.set(.9,1.15,.55);e.position.set(x,1.5,.62);const p=mesh(new T.SphereGeometry(.135,12,10),std('#15151c',.15),false);p.scale.set(.95,1.15,.6);p.position.set(x*.94,1.5,.76);const hl=mesh(new T.SphereGeometry(.045,8,6),new T.MeshBasicMaterial({color:'#fff'}),false,false);hl.position.set(x*.94+.05,1.58,.85);b.add(e,p,hl);eyes.push(e,p,hl)}
    const ck=std('#ff8aa5',.7,0,{transparent:true,opacity:.75});for(const x of [-.56,.56]){const c=mesh(new T.SphereGeometry(.13,10,8),ck,false,false);c.scale.set(1,.6,.4);c.position.set(x,1.22,.6);b.add(c)}
    const feet=[],arms=[];const dk=std(new T.Color(color).multiplyScalar(.62),.5);for(const x of [-.38,.38]){const f=mesh(new T.SphereGeometry(.3,14,10),dk);f.scale.set(.85,.6,1.2);f.position.set(x,.16,.08);g.add(f);feet.push(f);
      const a=mesh(new T.SphereGeometry(.24,12,10),mat);a.position.set(x*2.45,1.05,.2);b.add(a);arms.push(a)}
    if(opt.band){const h=mesh(new T.TorusGeometry(.84,.1,8,28),std(opt.band,.6));h.rotation.x=Math.PI/2;h.position.y=1.78;h.scale.set(.86,.8,1);b.add(h)}
    g.scale.setScalar(s);S.add(g);
    let ph=0,sq=0,hop=0,yaw=opt.yaw||0;const me={g,body:b,mat,arms,feet,eyes,
      /* v 速さ(0..1)、dir 向き(ラジアン・+z が 0) */
      pose(dt,v,dir,extra={}){ph+=dt*(6+v*16);if(dir!=null){let d=dir-yaw;d=Math.atan2(Math.sin(d),Math.cos(d));yaw+=d*Math.min(1,dt*14)}g.rotation.y=yaw;
        const w=Math.min(1,v*1.6);sq+=(0-sq)*Math.min(1,dt*9);hop=Math.max(0,hop-dt*3);const bob=Math.abs(Math.sin(ph))*.2*w+Math.sin(ph*.35)*.02,h=hop>0?Math.sin(hop*Math.PI)*1.1:0;
        b.position.y=bob+h;const st=1+Math.sin(ph*2)*.045*w+sq;b.scale.set(1-sq*.5,st,1-sq*.5);b.rotation.x=.24*w+(extra.lean||0);b.rotation.z=Math.sin(ph)*.09*w+(extra.roll||0);
        feet[0].position.z=.08+Math.sin(ph)*.42*w;feet[1].position.z=.08-Math.sin(ph)*.42*w;feet[0].position.y=.16+Math.max(0,Math.cos(ph))*.24*w+h;feet[1].position.y=.16+Math.max(0,-Math.cos(ph))*.24*w+h;
        const up=extra.arms||0;arms[0].position.set(-.94,1.05+up*.7,.2+Math.sin(ph)*-.3*w+up*.3);arms[1].position.set(.94,1.05+up*.7,.2+Math.sin(ph)*.3*w+up*.3)},
      squash(k=.3){sq=-k},jump(){hop=1},get yaw(){return yaw},
      ghost(on){g.traverse(q=>{if(q.isMesh){if(!q.userData.m)q.userData.m=q.material;if(on){if(!q.userData.gm){q.userData.gm=q.material.clone();q.userData.gm.transparent=true;q.userData.gm.opacity=.28}q.material=q.userData.gm;q.castShadow=false}else{q.material=q.userData.m;q.castShadow=true}}})}};
    if(opt.me)setTimeout(()=>K.dress(me,K.myAv()));
    return me};
  /* 着せかえ：Kit.AV の番号 'ぼうし.顔.背中' を人形に付ける。付けかえも可 */
  K.dress=(w,code)=>{code=String(code||'0.0.0');if(w.av===code)return;w.av=code;if(w.gear)w.body.remove(w.gear);const [h,f,k]=code.split('.').map(Number),g=w.gear=new T.Group(),M=(c,r=.5,m=0,x)=>std(c,r,m,x),
    P=(geo,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0,s)=>{const q=mesh(geo,mat);q.position.set(x,y,z);q.rotation.set(rx,ry,rz);if(s)q.scale.set(...s);g.add(q);return q},cyl=(a,b,c,n=24)=>new T.CylinderGeometry(a,b,c,n),sph=(r,a=18,b=14)=>new T.SphereGeometry(r,a,b),dome=r=>new T.SphereGeometry(r,24,12,0,6.284,0,1.571),tor=(r,t)=>new T.TorusGeometry(r,t,8,28);
    const gold=M('#ffc62e',.25,.7),blk=M('#20222c',.5),wh=M('#ffffff',.7);
    if(h===1){P(dome(.8),M('#ff4a5c',.6),0,1.72,0,-.12);P(cyl(.62,.66,.07),M('#d92f44',.6),0,1.78,.62,.08,0,0,[1,1,.8]);P(sph(.09),wh,0,2.5,-.06)}
    if(h===2){P(dome(.83),M('#2fa9d6',.9),0,1.74,0,-.1,0,0,[1,1.05,1]);P(tor(.78,.16),wh,0,1.8,0,1.47);P(sph(.24),wh,0,2.68,-.08)}
    if(h===3){P(new T.ConeGeometry(.48,1.15,24),M('#ff5fa0',.5),.12,2.62,0,0,0,-.16);for(let i=0;i<7;i++){const a=i*2.1,y=2.2+i*.12,r=.4-(i*.045);P(sph(.075,8,6),[gold,wh,M('#5fe0ff')][i%3],.08+Math.cos(a)*r+(y-2.1)*.13,y,Math.sin(a)*r)}P(sph(.18),gold,.24,3.2,0)}
    if(h===4)for(const x of [-.5,.5]){P(new T.ConeGeometry(.3,.6,4),w.mat,x,2.2,0,0,.78,-x*.5);P(new T.ConeGeometry(.17,.4,4),M('#ffb0c4',.7),x,2.18,.12,0,.78,-x*.5)}
    if(h===5){P(cyl(1.28,1.32,.07,32),M('#f0cf7a',.95),0,1.94,0,-.08);P(cyl(.6,.74,.46,28),M('#f0cf7a',.95),0,2.16,-.02,-.08);P(cyl(.75,.77,.13,28),M('#e04a4a',.7),0,2.02,-.01,-.08)}
    if(h===6){P(cyl(1.02,1.02,.08,32),blk,0,1.98,0,-.06);P(cyl(.66,.6,1,28),blk,0,2.5,-.03,-.06);P(cyl(.63,.62,.18,28),M('#b03a5a',.5),0,2.14,-.01,-.06)}
    if(h===7){P(cyl(.6,.6,.5,28),wh,0,2.2,0);for(let i=0;i<6;i++)P(sph(.36),wh,Math.cos(i*1.047)*.42,2.62,Math.sin(i*1.047)*.42);P(sph(.45),wh,0,2.72,0)}
    if(h===8)for(const x of [-.32,.32]){P(new T.CapsuleGeometry(.17,.85,6,14),w.mat,x,2.72,-.05,-.1,0,-x*.5);P(new T.CapsuleGeometry(.09,.65,5,10),M('#ffb0c4',.7),x,2.72,.07,-.1,0,-x*.5)}
    if(h===9){P(cyl(1.2,1.24,.07,32),M('#5a3fd0',.7),0,1.95,0,-.06);P(new T.ConeGeometry(.68,1.6,28),M('#5a3fd0',.7),0,2.72,-.12,-.16);P(cyl(.7,.72,.15,28),gold,0,2.06,-.01,-.06);P(new T.OctahedronGeometry(.18),gold,0,2.55,.42)}
    if(h===10)for(const x of [-1,1]){P(new T.TorusGeometry(.42,.15,10,16,2),M('#f4ead2',.5),x*.98,2.2,0,0,0,x>0?-1.9:3.05)}
    if(h===11){const v=mesh(sph(1.02,28,20),M('#cfeaff',.05,.1,{transparent:true,opacity:.28}),false,false);v.position.set(0,1.55,.02);g.add(v);P(tor(.86,.13),wh,0,.86,.02,1.57);P(cyl(.05,.05,.4,8),wh,.5,2.55,0,0,0,-.3);P(sph(.12),M('#ff5a4a',.4,0,{emissive:'#ff3a2a',emissiveIntensity:.8}),.57,2.78,0)}
    if(h===12)P(tor(.56,.09),M('#ffe58a',.3,0,{emissive:'#ffcf4a',emissiveIntensity:1}),0,2.66,-.05,1.45);
    if(h===13){P(cyl(.66,.6,.36,28,1),gold,0,2.16,0,-.05);for(let i=0;i<6;i++){const a=i*1.047,x=Math.cos(a)*.6,z=Math.sin(a)*.6;P(new T.ConeGeometry(.2,.42,4),gold,x,2.5,z);P(sph(.09),M(['#ff4a6a','#4ab4ff','#5fe08a'][i%3],.15,.2),x,2.75,z)}}
    if(f===1||f===2||f===5){const c=f===1?blk:f===2?blk:M('#ff8a2a',.4),l=f===1?M('#dff3ff',.05,.1,{transparent:true,opacity:.35}):f===2?M('#14151c',.08,.4):M('#6fe0ff',.05,.5);for(const x of [-.33,.33]){P(tor(.29,f===5?.09:.05),c,x,1.5,.8,0,x*.55);const q=P(cyl(.27,.27,.04,20),l,x,1.5,.81,1.571,0,-x*.55);if(f===1)q.castShadow=false}P(cyl(.04,.04,.16,8),c,0,1.53,.86,0,0,1.571);if(f===5)P(tor(.9,.08),blk,0,1.52,-.02,1.571)}
    if(f===3)for(const x of [-1,1])P(sph(.2),M('#5a3826',.9),x*.2,1.14,.88,0,0,x*-.35,[1.25,.5,.5]);
    if(f===4){const q=P(sph(.92,28,16),blk,0,1.5,.055,0,0,0,[1,.3,.92]);q.castShadow=false}
    if(f===6){P(tor(.3,.05),gold,.33,1.5,.82,0,.18);P(cyl(.012,.012,.7,6),gold,.6,1.15,.75,0,0,.1)}
    if(k===1){const t=new T.CylinderGeometry(.62,1.12,1.65,24,1,true,Math.PI*.62,Math.PI*.76);P(t,M('#e0304a',.7,0,{side:T.DoubleSide}),0,1.02,-.2);P(tor(.62,.09),gold,0,1.78,-.08,1.4)}
    if(k===2){P(new T.CapsuleGeometry(.42,.5,6,14),M('#ff9a2e',.7),0,1.2,-.98,0,0,0,[1.1,1,.7]);P(sph(.3),M('#e07f1a',.7),0,.98,-1.25,0,0,0,[1,.7,.5]);for(const x of [-.5,.5])P(tor(.4,.07),M('#8a5a2a',.7),x,1.35,-.35,0,1.571)}
    if(k===3||k===6)for(const x of [-1,1]){const c=k===3?wh:M('#b06aff',.4,0,{emissive:'#6a2ad0',emissiveIntensity:.35});for(let i=0;i<3;i++)P(sph(.42),k===6&&i===2?M('#ffcf4a',.4):c,x*(.78+i*.26),1.62-i*.3,-.86-i*.04,0,x*.35,x*(-.7+i*.35),k===3?[1.25-i*.2,.36,.2]:[1-i*.12,.85-i*.12,.14])}
    if(k===4){let x=0,y=.6,z=-.85;for(let i=0;i<7;i++){P(sph(.2-i*.008),i>4?wh:w.mat,x,y,z);z-=.2-i*.03;y+=.03+i*.05;x+=Math.sin(i*.8)*.05}}
    if(k===5){for(const x of [-.32,.32]){P(new T.CapsuleGeometry(.24,.75,6,14),M('#c9d3e2',.25,.6),x,1.2,-.98);P(new T.ConeGeometry(.24,.34,16),M('#ff5a3a',.4),x,1.88,-.98);P(new T.ConeGeometry(.16,.5,12),M('#ffb02e',.4,0,{emissive:'#ff7a1a',emissiveIntensity:1.6}),x,.38,-.98,Math.PI)}}
    w.body.add(g)};
  K.myAv=()=>window.Kit&&Kit.AV?Kit.AV.mine():'0.0.0';
  /* 頭の上の文字（versus.js が重ねて描く） */
  K.labels=[];K.label=(x,y,h,text,color,size)=>K.labels.push({x,y,h,text,color,size});
  /* 参加者の人形をまとめて動かす。each(人形, p, i, 速さ, dt) が追加のしぐさを返す */
  K.team=(colors,scale,each,opt={})=>{const L=[];let me0=null;return(S,me,dt,local)=>{
    if(!me0)me0=K.ring(scale*1.5,'#ffffff');
    while(L.length<S.p.length){const i=L.length,w=K.pawn(colors[i%4],scale,{band:opt.band?opt.band(i):null,yaw:side?(i%2?-1:1)*1.15:(i%2?0:Math.PI)});L.push({w,x:null,y:null,v:0,gone:0})}
    L.forEach((q,i)=>{const p=S.p[i];q.w.g.visible=!!p;if(!p)return;if(K.seatAv&&K.seatAv[i]!==q.w.av)K.dress(q.w,K.seatAv[i]);const px=opt.pos?opt.pos(p,i,S):[p.x,p.y];const [x,y]=px;
      if(q.x==null){q.x=x;q.y=y}const dx=x-q.x,dy=y-q.y,d=Math.hypot(dx,dy);q.x=x;q.y=y;const jump=d>.2;const sp=jump||dt<=0?0:d/dt/.5;q.v+=(Math.min(1.4,sp)-q.v)*Math.min(1,dt*14);
      const ex=each?each(q.w,p,i,q.v,dt,S,q)||{}:{};let dir=ex.dir;if(dir==null&&!side&&q.v>.12&&d>1e-5&&!jump)dir=Math.atan2(dx,dy);
      if(!ex.hold)K.put(q.w.g,x,y,ex.h||0);q.w.pose(dt,ex.v==null?q.v:ex.v,dir==null?null:dir,ex);
      if(i===me&&!local&&!ex.noRing){me0.visible=true;if(side)me0.visible=false;else K.put(me0,x,y,.004)}});
    if(local||!S.p[me])me0.visible=false}};
  /* 自分の足もとの輪 */
  K.ring=(r,color='#fff')=>{const m=new T.Mesh(new T.RingGeometry(r*.86,r,40),new T.MeshBasicMaterial({color,transparent:true,opacity:.95,depthWrite:false,side:T.DoubleSide}));m.rotation.x=-Math.PI/2;m.renderOrder=2;S.add(m);return m};
  /* 転がる玉 */
  K.ball=(r,mat,paint)=>{const m=mesh(new T.SphereGeometry(r,32,24),mat||std('#fff',.35,0,paint?{map:K.tex(256,128,paint)}:{}));S.add(m);let px=null,pz=null;const q=new T.Quaternion(),ax=new T.Vector3();
    m.roll=(x,y,h)=>{K.put(m,x,y,h);if(px!=null){const dx=m.position.x-px,dz=m.position.z-pz,d=Math.hypot(dx,dz);if(d>1e-4&&d<4){ax.set(dz/d,0,-dx/d);q.setFromAxisAngle(ax,d/r);m.quaternion.premultiply(q)}}px=m.position.x;pz=m.position.z};return m};
  /* 尾を引く */
  K.trail=(n,r,color)=>{const im=new T.InstancedMesh(new T.SphereGeometry(r,12,8),new T.MeshBasicMaterial({color,transparent:true,opacity:.3,depthWrite:false}),n);im.frustumCulled=false;S.add(im);const pts=[],M=new T.Matrix4();
    return{push(v,on=true){pts.unshift(on?v.clone():null);if(pts.length>n)pts.pop();for(let i=0;i<n;i++){const p=pts[i],k=p?1-(i+1)/(n+1):0;M.makeScale(k,k,k);if(p)M.setPosition(p.x,p.y,p.z);im.setMatrixAt(i,M)}im.instanceMatrix.needsUpdate=true},clear(){pts.length=0},m:im}};
  /* 粒 */
  const PN=260,pm=new T.InstancedMesh(new T.BoxGeometry(.2,.2,.2),new T.MeshBasicMaterial({}),PN);pm.frustumCulled=false;pm.instanceColor=new T.InstancedBufferAttribute(new Float32Array(PN*3).fill(1),3);S.add(pm);const PS=[];let pi=0;const M4=new T.Matrix4(),Q4=new T.Quaternion(),V1=new T.Vector3(),V2=new T.Vector3(),E1=new T.Euler();
  for(let i=0;i<PN;i++){PS.push({t:1,l:1});pm.setMatrixAt(i,M4.makeScale(0,0,0))}
  K.sparks=(x,y,h,color,n=12,sp=5,g=14)=>{const c=new T.Color();const v=K.put(new T.Object3D(),x,y,h).position;for(let i=0;i<n;i++){const p=PS[pi];p.i=pi;pi=(pi+1)%PN;const a=Math.random()*6.283,e=Math.random()*1.3,s=sp*(.4+Math.random()*.8);Object.assign(p,{x:v.x,y:v.y,z:v.z,vx:Math.cos(a)*Math.cos(e)*s,vy:Math.sin(e)*s+sp*.3,vz:Math.sin(a)*Math.cos(e)*s,t:0,l:.35+Math.random()*.4,g,r:Math.random()*6,s:.5+Math.random()*.9});c.set(Array.isArray(color)?color[i%color.length]:color);pm.setColorAt(p.i,c)}pm.instanceColor.needsUpdate=true};
  function stepSparks(dt){for(let i=0;i<PN;i++){const p=PS[i];if(p.t>=p.l)continue;p.t+=dt;if(p.t>=p.l){pm.setMatrixAt(i,M4.makeScale(0,0,0));continue}p.vy-=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.y<.08&&!o.noFloor){p.y=.08;p.vy*=-.4}const s=p.s*(1-p.t/p.l);E1.set(p.r+p.t*8,p.r+p.t*6,0);M4.compose(V1.set(p.x,p.y,p.z),Q4.setFromEuler(E1),V2.set(s,s,s));pm.setMatrixAt(i,M4)}pm.instanceMatrix.needsUpdate=true}
  /* 衝撃の輪 */
  const waves=[];K.wave=(x,y,color='#fff',r=2)=>{const m=new T.Mesh(new T.RingGeometry(.82,1,40),new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,side:T.DoubleSide}));if(!side)m.rotation.x=-Math.PI/2;K.put(m,x,y,.008);S.add(m);waves.push({m,t:0,r})};
  /* 景色 */
  K.tree=(x,z,s=1,c='#3f9b4b')=>{const g=new T.Group();const t=mesh(new T.CylinderGeometry(.14,.2,1,8),std('#7d5533',.9));t.position.y=.5;g.add(t);for(const [dx,y,dz,r] of [[0,1.6,0,.85],[.42,1.25,.2,.6],[-.4,1.3,-.15,.62]]){const l=mesh(new T.IcosahedronGeometry(r,1),std(c,.9,0,{flatShading:true}));l.position.set(dx,y,dz);g.add(l)}g.scale.setScalar(s);g.position.set(x,0,z);S.add(g);return g};
  /* 観客：人の形の列。rows=[[x0,z0,x1,z1,高さ],...] */
  K.crowd=(rows,n=22)=>{const cols=['#c2473d','#d3aa4c','#3a5f9f','#43805f','#7c5c94','#c67f4f','#e9e9e4','#2c3140','#9fb0c6'],sk=['#f0c8a0','#d9a87c','#a9744d','#f6d6b4','#6e4a33'],hr=['#1d1512','#3a261a','#6a4526','#0e0b0a','#b98a4a'];n=Math.round(n*1.25);const N=rows.length*n,mk=(g,m)=>{const im=new T.InstancedMesh(g,m,N);im.frustumCulled=false;S.add(im);return im};const tg=new T.CylinderGeometry(.27,.22,.62,8);tg.scale(1,1,.62);tg.translate(0,-.12,0);const hg=new T.SphereGeometry(.17,10,8);hg.scale(.9,1.12,1);hg.translate(0,.4,0);const rg=new T.SphereGeometry(.18,10,6,0,6.3,0,1.7);rg.scale(.95,1.1,1.05);rg.translate(0,.43,-.02);const ag=new T.BoxGeometry(.09,.46,.1);const L=[mk(tg,std('#fff',.85)),mk(hg,std('#fff',.7)),mk(rg,std('#fff',.8)),mk(ag,std('#fff',.85)),mk(ag,std('#fff',.85))];L[0].castShadow=true;const c=new T.Color(),B=[];rows.forEach((r,k)=>{for(let i=0;i<n;i++){const f=(i+.5+(Math.random()-.5)*.3)/n,j=k*n+i;B.push([r[0]+(r[2]-r[0])*f,r[4]+.3,r[1]+(r[3]-r[1])*f,Math.random()*6,.92+Math.random()*.2]);const cc=cols[Math.floor(Math.random()*cols.length)];L[0].setColorAt(j,c.set(cc));L[3].setColorAt(j,c);L[4].setColorAt(j,c);L[1].setColorAt(j,c.set(sk[Math.floor(Math.random()*5)]));L[2].setColorAt(j,c.set(hr[Math.floor(Math.random()*5)]))}});let ex=0,tt=0;const e1=new T.Euler(),q=new T.Quaternion(),a=new T.Vector3(),b=new T.Vector3();
    const go=dt=>{tt+=dt;ex=Math.max(0,ex-dt);const e=Math.min(1,ex*2);B.forEach((p,j)=>{const y=p[1]+Math.abs(Math.sin(tt*(e>0?8:1.6)+p[3]))*(.03+.32*e),s=p[4];q.identity();M4.compose(a.set(p[0],y,p[2]),q,b.set(s,s,s));L[0].setMatrixAt(j,M4);L[1].setMatrixAt(j,M4);L[2].setMatrixAt(j,M4);for(const d of [-1,1]){const up=e*(.7+.3*Math.sin(tt*9+p[3]+d));q.setFromEuler(e1.set(-.5*(1-up),0,d*(.12-up*.3)));M4.compose(a.set(p[0]+d*.29*s,y+(-.1+up*.62)*s,p[2]+.08),q,b.set(s,s,s));L[d<0?3:4].setMatrixAt(j,M4)}});for(const m of L)m.instanceMatrix.needsUpdate=true};go(0);let sk2=0;tick.push(dt=>{if(ex<=0&&(sk2=!sk2)){tt+=dt;return}go(dt)});return{cheer(t=1.6){ex=t}}};
  const tick=K.ticks=[];

  /* カメラ：盤の四すみ（と高さ）が画面に入るいちばん近い位置を探す */
  let W=0,H=0,rot=0,flat=false,shake=0;const base=new T.Vector3(),look=new T.Vector3(),v=new T.Vector3();
  const pad=o.pad||[0,0,0,0];/* 左右・手前・奥の余白（ゲーム単位） */
  function corners(){const c=[];const x0=-pad[0],x1=AW+pad[1];
    if(side){for(const x of [x0,x1])for(const y of [o.y0==null?0:o.y0,o.y1==null?AH:o.y1])c.push(new T.Vector3(x*U,(AH-y)*U,0))}
    else for(const x of [x0,x1])for(const y of [-pad[3],AH+pad[2]])for(const h of [0,o.tall||0])c.push(new T.Vector3(x*U,h*U,y*U));return c}
  let roll=0;const home={p:new T.Vector3(),l:new T.Vector3()};
  function fit(){if(!W||!H)return;cam.aspect=W/H;cam.updateProjectionMatrix();if(o.free){K.w=W;K.h=H;K.onfit&&K.onfit(W,H);return}
    const el=flat?1.553:(o.tilt||.98);const d=new T.Vector3();
    if(side)d.set(0,Math.sin(o.tilt==null?.16:o.tilt),Math.cos(o.tilt==null?.16:o.tilt)*(rot?-1:1));
    else{d.set(0,Math.sin(el),Math.cos(el));d.applyAxisAngle(new T.Vector3(0,1,0),rot)}
    if(flat&&!side)cam.up.set(0,0,-1);else cam.up.set(0,1,0);
    const cs=corners(),c=new T.Vector3();cs.forEach(q=>c.add(q));c.divideScalar(cs.length);
    let lo=2,hi=120;const m=o.margin||.95;
    for(let it=0;it<3;it++){lo=2;hi=140;
      for(let k=0;k<22;k++){const r=(lo+hi)/2;cam.position.copy(c).addScaledVector(d,r);cam.lookAt(c);cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
        let ok=true;for(const q of cs){v.copy(q).project(cam);if(Math.abs(v.x)>m||Math.abs(v.y)>(o.marginY||.93)||v.z>1){ok=false;break}}ok?hi=r:lo=r}
      cam.position.copy(c).addScaledVector(d,hi);cam.lookAt(c);cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      /* 上下の中央に寄せる */
      let a=9,b=-9;for(const q of cs){v.copy(q).project(cam);a=Math.min(a,v.y);b=Math.max(b,v.y)}const mid=(a+b)/2-(o.shiftY||0);const dy=mid*hi*Math.tan(cam.fov*Math.PI/360);const up=new T.Vector3(0,1,0).applyQuaternion(cam.quaternion);c.addScaledVector(up,dy)}
    cam.position.copy(c).addScaledVector(d,hi);look.copy(c);cam.lookAt(c);base.copy(cam.position);home.p.copy(base);home.l.copy(look)}
  K.zoom=k=>{const f=(o.fov||32)*k;if(Math.abs(cam.fov-f)<.01)return;cam.fov=f;cam.updateProjectionMatrix()};
  /* 寄って追うカメラ：盤全体の画角から、(x,y) のまわりへ k 倍まで寄る（stick で動かすゲーム用） */
  const fo={x:null,y:0,h:0,k:1};K.focus=(x,y,k,dt=.016,h=0)=>{const e=fo.x==null?1:1-Math.exp(-dt*4);if(fo.x==null){fo.x=x;fo.y=y;fo.h=h;fo.k=k}fo.x+=(x-fo.x)*e;fo.y+=(y-fo.y)*e;fo.h+=(h-fo.h)*e;fo.k+=(k-fo.k)*e;const o2=K.put(fo.o||(fo.o=new T.Object3D()),fo.x,fo.y,fo.h).position;look.copy(o2);base.copy(home.p).sub(home.l).multiplyScalar(1/fo.k).add(o2);cam.position.copy(base);cam.lookAt(look);cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert()};
  K.view=(r,f)=>{if(r===rot&&f===flat)return;rot=r;flat=f;fit()};
  /* free:true のときはゲームがカメラを決める（座標は 3D の実寸）。太陽の影は sunAt の周りだけ計算する */
  K.setCam=(px,py,pz,lx,ly,lz,r=0)=>{base.set(px,py,pz);look.set(lx,ly,lz);roll=r;cam.position.copy(base);cam.lookAt(look);if(roll)cam.rotateZ(roll);cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert()};
  K.sunAt=(x,y,z)=>{sun.target.position.set(x,y,z);sun.position.copy(sun.target.position).add(sunOff);sun.target.updateMatrixWorld()};
  K.xyz=(x,y,z)=>{v.set(x,y,z).project(cam);return[(v.x+1)/2*W,(1-v.y)/2*H,v.z<1]};
  K.burst=(x,y,z,...a)=>side?K.sparks(x/U,AH-y/U,z/U,...a):K.sparks(x/U,z/U,y/U,...a);
  K.pickY=(px,py,y)=>{nd.set(px/W*2-1,1-py/H*2);ray.setFromCamera(nd,cam);const q=ray.ray,t=(y-q.origin.y)/q.direction.y;return[q.origin.x+q.direction.x*t,q.origin.z+q.direction.z*t]};
  const ro=new ResizeObserver(()=>{const r=host.getBoundingClientRect();W=r.width;H=r.height;if(!W||!H)return;size();fit()});ro.observe(host);
  const ray=new T.Raycaster(),nd=new T.Vector2(),pl=side?new T.Plane(new T.Vector3(0,0,1),0):new T.Plane(new T.Vector3(0,1,0),0),hitp=new T.Vector3();
  K.pick=(px,py)=>{nd.set(px/W*2-1,1-py/H*2);cam.position.copy(base);cam.lookAt(look);cam.updateMatrixWorld();ray.setFromCamera(nd,cam);if(!ray.ray.intersectPlane(pl,hitp))return[AW/2,AH/2];return side?[hitp.x/U,AH-hitp.y/U]:[hitp.x/U,hitp.z/U]};
  const tmp=new T.Object3D();K.proj=(x,y,h=0)=>{K.put(tmp,x,y,h);v.copy(tmp.position).project(cam);return[(v.x+1)/2*W,(1-v.y)/2*H]};
  K.shake=(a=.25)=>{shake=Math.max(shake,a)};
  /* 画質の自動調整：重いときだけ 1 段ずつ下げ、次に開くゲームにも引き継ぐ。
     下げても速くならない（省電力で 30 コマに制限されている等）ときは、元の画質に戻して調整をやめる */
  const LV=[[2,1,2048],[1.6,1,2048],[1.6,0,2048],[1.25,0,1024],[1,0,1024]];let q=0,q0=0,fail=0,lock=0,ema=16,cnt=0,was=0,tl=0;
  try{const m=(localStorage.getItem('arcade-quality')||'').split('/');if(m[0]===new Date().toDateString())q=q0=Math.max(0,Math.min(4,+m[1]||0))}catch(e){}
  function size(){const l=LV[q];R.setPixelRatio(Math.min(devicePixelRatio||1,o.maxDpr||2,l[0]));R.setSize(W,H,false);if(sun.shadow.mapSize.x!==l[2]){sun.shadow.mapSize.set(l[2],l[2]);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}}
  function setQ(n){q=n;size();cnt=0;try{localStorage.setItem('arcade-quality',new Date().toDateString()+'/'+q)}catch(e){}}
  function adapt(){const n=performance.now(),d=n-tl;tl=n;if(d>400||lock)return;ema+=(d-ema)*.06;if(++cnt<70)return;
    if(was&&cnt===70){if(ema>was*.9)fail++;else fail=0;was=0;if(fail>=2){lock=1;setQ(Math.min(q0,q));return}}
    if(ema>23&&q<4){was=ema;setQ(q+1)}}
  K.render=dt=>{if(!W)return;for(const f of tick)f(dt);stepSparks(dt);
    for(let i=waves.length-1;i>=0;i--){const w=waves[i];w.t+=dt*2.6;const s=w.r*(1-Math.pow(1-Math.min(1,w.t),3))+.2;w.m.scale.set(s,s,s);w.m.material.opacity=Math.max(0,.85*(1-w.t));if(w.t>=1){S.remove(w.m);w.m.geometry.dispose();w.m.material.dispose();waves.splice(i,1)}}
    shake=Math.max(0,shake-dt*1.4);cam.position.copy(base);if(shake>0&&!K.calm){cam.position.x+=(Math.random()-.5)*shake;cam.position.y+=(Math.random()-.5)*shake}cam.lookAt(look);if(roll)cam.rotateZ(roll);
    if(LV[q][1]&&POST)POST.render(S,cam,K.glow);else R.render(S,cam);
    if(dt>0)adapt()};
  try{K.calm=matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){}
  return K}
window.Stage3D={make,supported(){try{const c=document.createElement('canvas');return !!(c.getContext('webgl2')||c.getContext('webgl'))}catch(e){return false}}};
})();
