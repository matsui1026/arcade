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
/* 仕上げの画像処理：物の接する所の影（SSAO）、明るい所の光のにじみ、フィルム調の階調 */
function post(T,R){if(!R.capabilities.isWebGL2)return null;try{
  const tri=new T.BufferGeometry();tri.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));tri.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,0,2],2));
  const vs='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';const sm=(f,u)=>new T.ShaderMaterial({vertexShader:vs,fragmentShader:'varying vec2 v;'+f,uniforms:u,depthTest:false,depthWrite:false});
  const dt=new T.DepthTexture(4,4,T.UnsignedIntType);const half={type:T.HalfFloatType,depthBuffer:false},main=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:4,depthTexture:dt}),ao=new T.WebGLRenderTarget(4,4,{depthBuffer:false}),b=[0,1,2,3].map(()=>new T.WebGLRenderTarget(4,4,half));
  const occ=sm(`uniform sampler2D d;uniform vec4 c;uniform vec2 px;uniform float rd;
    float Z(vec2 u){float k=texture2D(d,u).r;return c.x*c.y/(c.y-k*(c.y-c.x));}vec3 P(vec2 u){float z=Z(u);return vec3((u*2.-1.)*c.zw*z,-z);}
    void main(){float k=texture2D(d,v).r;if(k>.99999){gl_FragColor=vec4(1.);return;}vec3 p=P(v);vec3 a=P(v+vec2(px.x,0.))-p,b=p-P(v-vec2(px.x,0.)),e=P(v+vec2(0.,px.y))-p,f=p-P(v-vec2(0.,px.y));
      vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(e.z)<abs(f.z)?e:f));float z=-p.z,r=rd*2.*c.w*z,s=0.;vec2 q=mod(floor(gl_FragCoord.xy),4.);float t=(q.x*4.+q.y)*.3927+mod(q.x+q.y*2.,4.)*1.571;
      for(int i=0;i<10;i++){float m=(float(i)+.5)/10.,g=t+float(i)*2.4;vec2 o=vec2(cos(g)*c.w/c.z,sin(g))*rd*m;vec3 w=P(v+o)-p;float l=dot(w,w);s+=max(0.,dot(w,n)-.0035*z)*r/(l+r*r*.02)*smoothstep(r*r*2.2,r*r*.5,l);}
      gl_FragColor=vec4(vec3(clamp(1.-s*.19,0.,1.)),1.);}`,{d:{value:dt},c:{value:new T.Vector4()},px:{value:new T.Vector2()},rd:{value:.03}});
  const pick=sm('uniform sampler2D t;uniform vec2 p;uniform float h;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,mod(float(i),2.)<.5?-1.:1.);vec3 s=min(texture2D(t,v+o*p).rgb,vec3(6.));float m=max(s.r,max(s.g,s.b)),n=min(s.r,min(s.g,s.b)),k=(m-n)/max(m,.01);c+=s*mix(smoothstep(2.6,5.,m)*.4,smoothstep(1.02,1.9,m)+k*.55*smoothstep(.82,1.15,m),h);}gl_FragColor=vec4(c*.25,1.);}',{t:{value:null},p:{value:new T.Vector2()},h:{value:0}});
  const blur=sm('uniform sampler2D t;uniform vec2 p;void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+p*1.385).rgb+texture2D(t,v-p*1.385).rgb)*.316;c+=(texture2D(t,v+p*3.231).rgb+texture2D(t,v-p*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}',{t:{value:null},p:{value:new T.Vector2()}});
  const fin=sm(`uniform sampler2D t,a,b,o;uniform float e,g,k;uniform vec2 q;vec3 S(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(.41667))-.055,step(.0031308,c));}
    /* 色を保ったまま明るい所だけをなだらかに丸める */
    vec3 N(vec3 c){float x=min(c.r,min(c.g,c.b)),f=x<.08?x-6.25*x*x:.04;c-=f;float p=max(c.r,max(c.g,c.b));if(p<.72)return c;float d=.28,n=1.-d*d/(p+d-.72);c*=n/p;return mix(c,vec3(n),1.-1./(.15*(p-n)+1.));}
    void main(){vec3 c=texture2D(t,v).rgb;if(k>0.){float s=0.;for(int i=0;i<4;i++)s+=texture2D(o,v+q*vec2(i<2?-1.:1.,mod(float(i),2.)<.5?-1.:1.)).r;s*=.25;float l=dot(c,vec3(.3,.6,.1));s=mix(s,1.,smoothstep(1.2,3.,l));c*=mix(vec3(1.),mix(vec3(s*s*.12+s*.88)*vec3(1.,1.,1.),vec3(s),.6),k);}
      c+=(texture2D(a,v).rgb*.5+texture2D(b,v).rgb*.7)*g;c=N(c*e);c=S(clamp(c,0.,1.));c=mix(c,c*c*(3.-2.*c),.16);vec2 d=v-.5;c*=1.-dot(d,d)*.26;c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.;gl_FragColor=vec4(c,1.);}`,{t:{value:main.texture},a:{value:b[1].texture},b:{value:b[3].texture},o:{value:ao.texture},q:{value:new T.Vector2()},k:{value:1},e:{value:1},g:{value:1}});
  const sc=new T.Scene(),cm=new T.OrthographicCamera(-1,1,1,-1,0,1),q=new T.Mesh(tri,fin);q.frustumCulled=false;sc.add(q);const sz=new T.Vector2();let w=0,h=0;
  const run=(m,to)=>{q.material=m;R.setRenderTarget(to);R.render(sc,cm)};
  return{render(S,cam,g,ak=1,rd=.03){R.getDrawingBufferSize(sz);if(sz.x!==w||sz.y!==h){w=sz.x;h=sz.y;main.setSize(w,h);ao.setSize(Math.max(2,w>>1),Math.max(2,h>>1));const a=Math.max(2,w>>2),c=Math.max(2,h>>2);b[0].setSize(a,c);b[1].setSize(a,c);b[2].setSize(a>>1||1,c>>1||1);b[3].setSize(a>>1||1,c>>1||1)}
    R.setRenderTarget(main);R.render(S,cam);const sh=R.shadowMap.autoUpdate;R.shadowMap.autoUpdate=false;pick.uniforms.t.value=main.texture;
    if(ak>0){const t=Math.tan(cam.fov*Math.PI/360);occ.uniforms.c.value.set(cam.near,cam.far,t*cam.aspect,t);occ.uniforms.px.value.set(1/w,1/h);occ.uniforms.rd.value=rd;run(occ,ao)}
    const bl=(from,to,x,y)=>{blur.uniforms.t.value=from.texture;blur.uniforms.p.value.set(x/from.width,y/from.height);run(blur,to)};
    pick.uniforms.p.value.set(1/w,1/h);pick.uniforms.h.value=g;run(pick,b[0]);bl(b[0],b[1],1,0);bl(b[1],b[0],0,1);bl(b[0],b[1],1,0);bl(b[1],b[2],1,0);bl(b[2],b[3],0,1);bl(b[3],b[2],1.6,0);bl(b[2],b[3],0,1.6);bl(b[1],b[0],0,1);
    const f=fin.uniforms;f.a.value=b[0].texture;f.e.value=R.toneMappingExposure;f.g.value=1;f.k.value=ak;f.q.value.set(1/ao.width,1/ao.height);run(fin,null);R.shadowMap.autoUpdate=sh}}}catch(e){console.warn(e);return null}}
/* ---- 写真の素材（assets/tex, assets/sky。どれも CC0。出典は assets/CREDITS.md） ---- */
const BASE=(()=>{const c=document.currentScript;return c&&c.src?c.src.replace(/shared\/stage3d\.js.*$/,''):'../'})();
const AVG={"grass":[0.0604,0.1091,0.0226],"wild":[0.1269,0.1613,0.0343],"dirt":[0.1048,0.0563,0.0377],"clay":[0.2069,0.1304,0.0693],"mud":[0.1271,0.0876,0.0461],"sand":[0.7056,0.5162,0.313],"gravel":[0.1533,0.1138,0.0761],"snow":[0.7274,0.8552,0.9712],"asphalt":[0.0531,0.0556,0.0647],"concrete":[0.2432,0.2432,0.2432],"plaster":[0.3255,0.3444,0.3683],"brick":[0.2413,0.1776,0.1436],"rock":[0.0706,0.0745,0.0849],"planks":[0.0965,0.0624,0.0379],"floor":[0.3389,0.223,0.1344],"wood":[0.3514,0.2196,0.1234],"dark":[0.077,0.0486,0.0325],"fabric":[0.5474,0.5332,0.5043],"leather":[0.1233,0.0676,0.0301],"metal":[0.2888,0.2992,0.3139],"paving":[0.1152,0.1128,0.0998],"bark":[0.2637,0.2029,0.0901],"facade":[0.2496,0.2716,0.2719]};
/* 1 枚が覆う長さ（メートル） */const SIZE={grass:1.7,wild:2.6,dirt:2.4,clay:3,mud:3,sand:4,gravel:2.6,snow:5,asphalt:2.2,concrete:3,plaster:3,brick:2.2,rock:4,planks:2.4,floor:2.6,wood:1.6,dark:1.6,fabric:.5,leather:1.2,metal:1.4,paving:2.4,bark:1.2,facade:14};
/* 空の表：az 太陽の位置, env 環境光の強さ, sun 日ざしの倍率, hemi 補助光の倍率, bg 背景の明るさ */
const SKYS={day:{az:.5955,env:.52,sun:1.18,hemi:.3,bg:1},dusk:{az:.532,env:.85,sun:1.2,hemi:.45,bg:1.15},night:{az:.6355,env:2,sun:1,hemi:.8,bg:1.3,tint:'#93abff'},snow:{az:.5994,env:.62,sun:1.15,hemi:.35,bg:1.5},sea:{az:.5945,env:.55,sun:1.15,hemi:.3,bg:1},beach:{az:.051,env:.55,sun:1.2,hemi:.35,bg:1},sunset:{az:.5994,env:.9,sun:1.15,hemi:.5,bg:1.25},track:{az:.5999,env:.5,sun:1.2,hemi:.3,bg:1},desert:{az:.6072,env:.4,sun:1.2,hemi:.3,bg:1},hall:{az:.8503,env:.62,sun:1,hemi:.45,bg:.4},room:{az:.6189,env:.5,sun:1,hemi:.5,bg:.6}};
const TEX={};/* 名前 → {c,n}：読みこむまでは平均の色の 1 画素 */
function photoTex(T,name){if(TEX[name])return TEX[name];const a=AVG[name],e=v=>Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055)),mk=(px,srgb)=>{const t=new T.DataTexture(new Uint8Array([...px,255]),1,1);if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t},o=TEX[name]={c:{value:mk(a.map(e),1)},n:{value:mk([128,128,150])}};
  const L=new T.TextureLoader(),ld=(f,k,srgb)=>L.load(BASE+'assets/tex/'+f+'.webp',t=>{t.wrapS=t.wrapT=T.RepeatWrapping;if(srgb)t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;o[k].value=t});ld(name,'c',1);ld(name+'_n','n');return o}
/* 色から素材の種類を推しはかる */
function guess(T,color,o={}){const h={};new T.Color(color).getHSL(h,T.SRGBColorSpace);const d=h.h*360,r=o.rough==null?.8:o.rough;if(o.metalness>.45)return'metal';if(h.s<.13)return h.l>.72?(o.snow&&o.ground?'snow':'paint'):h.l<.3&&o.ground?'asphalt':'concrete';if(d>62&&d<175)return(r>=.68||o.ground)&&h.s>.18?'wild':'paint';if(d>=175&&d<300)return o.snow&&h.l>.7&&o.ground?'snow':'paint';if(d>=12&&d<=62){if(o.ground)return h.l>.66?'sand':h.l<.3?'mud':'clay';if(r>=.88&&h.l<.62)return'dirt';if(r>=.88&&h.l>.7)return'sand';return h.s>.2&&h.s<.7&&h.l<.66&&d<48?'planks':'paint'}return o.ground?'dirt':'paint'}
/* 素材に写真の質感を重ねる。色はもとの色のまま、明暗と凹凸だけを写真から取る。
   s 1 枚の長さ, amt 色の効き, nrm 凹凸の効き, obj 物といっしょに動く, tri 3 方向から貼る, hue 色みも写真に寄せる */
function photo(T,m,name,{s=SIZE[name],amt=1,nrm=1,obj=0,tri=1,hue=.0,mix2=0,alt=null,only=0}={}){const t=photoTex(T,name),u={pC:t.c,pN:t.n},t2=alt&&photoTex(T,alt);if(t2)Object.assign(u,{pC2:t2.c,pN2:t2.n});const a2=alt?AVG[alt].map(v=>(+v).toFixed(4)).join(','):'',f=v=>(+v).toFixed(4),av=AVG[name].map(f).join(',');const prev=m.onBeforeCompile;
  m.onBeforeCompile=(q,r)=>{prev&&prev(q,r);Object.assign(q.uniforms,u);
    q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 pP;varying vec3 pW;').replace('#include <project_vertex>',`#include <project_vertex>
{mat4 pm=modelMatrix;
#ifdef USE_INSTANCING
pm=pm*instanceMatrix;
#endif
${obj?'pP=position*vec3(length(pm[0].xyz),length(pm[1].xyz),length(pm[2].xyz));pW=normal;':'pP=(pm*vec4(transformed,1.)).xyz;pW=normalize(mat3(pm)*objectNormal);'}}`);
    const smp=(uv,w)=>alt?`{vec2 u=${uv};pc+=mix(texture2D(pC2,u*.55).rgb/vec3(${a2})*vec3(${av}),texture2D(pC,u).rgb,pG)*${w};pn+=(mix(texture2D(pN2,u*.55).xyz,texture2D(pN,u).xyz,pG)-.5)*${w};}`:mix2?`{vec2 u=${uv};pc+=mix(texture2D(pC,u).rgb,texture2D(pC,u.yx*.31+.37).rgb,.42)*${w};pn+=(mix(texture2D(pN,u).xyz,texture2D(pN,u.yx*.31+.37).xyz,.25)-.5)*${w};}`:`{vec2 u=${uv};pc+=texture2D(pC,u).rgb*${w};pn+=(texture2D(pN,u).xyz-.5)*${w};}`;
    q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 pP;varying vec3 pW;uniform sampler2D pC,pN;'+(alt?'uniform sampler2D pC2,pN2;float pG;':'')+(obj?'uniform mat3 normalMatrix;':'')+'vec3 pBump;float pR;').replace('#include <color_fragment>',`#include <color_fragment>
{float gk=1.;${alt?'pG=smoothstep(-.02,.05,diffuseColor.g-max(diffuseColor.r,diffuseColor.b*1.1));':''}vec3 pc=vec3(0.),pn=vec3(0.),q=pP*${f(1/s)};${tri?`vec3 w=pow(abs(normalize(pW)),vec3(5.));w/=w.x+w.y+w.z;if(w.y>.03)${smp('q.xz','w.y')}if(w.x>.03)${smp('q.zy','w.x')}if(w.z>.03)${smp('q.xy','w.z')}pBump=vec3(pn.x*(w.y+w.z),pn.y*(w.x+w.z),-pn.y*w.y+pn.x*w.x);`:`${smp('q.xz','1.')}pBump=vec3(pn.x,0.,-pn.y);`}
vec3 d=pc/vec3(${av});float l=dot(pc,vec3(.3,.59,.11))/dot(vec3(${av}),vec3(.3,.59,.11));d=mix(vec3(l),d,${f(hue)});${name==='grass'||name==='wild'?`{vec3 e=diffuseColor.rgb;gk=smoothstep(0.,.06,e.g-max(e.r,e.b*1.15));${only?'gk*=smoothstep(.12,.3,(e.g-max(e.r,e.b))/max(e.g,.01));pBump*=gk;':''}vec3 na=vec3(${av});float gl=dot(e,vec3(.3,.59,.11));diffuseColor.rgb=mix(e,min(gl,.1+gl*.42)*na/dot(na,vec3(.3,.59,.11)),gk*.86);}`:''}diffuseColor.rgb*=mix(vec3(1.),clamp(d,0.,2.6),${f(amt)}${only?'*gk':''});pR=pn.z${only?'*gk':''};}`)
     .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*(1.+pR*.55),.04,1.);')
     .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\nnormal=normalize(normal+(${obj?'vec4(normalMatrix*pBump,0.)':'viewMatrix*vec4(pBump,0.)'}).xyz*${f(1.5*nrm)});`)};
  const pk=m.customProgramCacheKey?m.customProgramCacheKey.bind(m):null,hp=prev?String(pk&&m.hasOwnProperty('customProgramCacheKey')?pk():''):'';m.customProgramCacheKey=()=>'ph'+[name,s,amt,nrm,obj,tri,hue,mix2,alt,only].join('_')+hp;m.userData.photo=name;return m}
/* 水面：波の細かな傾きと、空の映り込み。色は浅い所の色 */
const WT={value:0};function waterize(T,m,amp=.16){const c=m.color.clone(),h={};c.getHSL(h);m.roughness=.07;m.metalness=0;m.envMapIntensity=1.25;m.color.copy(c.lerp(new T.Color('#1d6f86'),.5)).multiplyScalar(.75);const dp=m.color.clone().multiplyScalar(.32);m.userData.water=1;
  m.onBeforeCompile=s=>{s.uniforms.uW=WT;s.uniforms.uD={value:dp};s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>','#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vWp;uniform float uW;uniform vec3 uD;float wn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.,0.),vec2(127.1,311.7)),dot(i+vec2(0.,1.),vec2(127.1,311.7)),dot(i+vec2(1.,1.),vec2(127.1,311.7))))*43758.5453);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
float wh(vec2 p){return wn2(p*.5+uW*.3)*.5+wn2(p*1.4-vec2(uW*.6,uW*.2))*.3+wn2(p*3.6+vec2(uW*.8,-uW))*.14+wn2(p*8.+uW*1.3)*.06;}`).replace('#include <normal_fragment_maps>',`{vec2 p=vWp.xz;float e=.07;float h0=wh(p);vec3 w=normalize(vec3((h0-wh(p+vec2(e,0.)))/e*${amp.toFixed(3)},1.,(h0-wh(p+vec2(0.,e)))/e*${amp.toFixed(3)}));float ff=clamp(1.-length(vViewPosition)/140.,.15,1.);normal=normalize(mix(normal,normalize((viewMatrix*vec4(w,0.)).xyz),ff));float fr=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);diffuseColor.rgb=mix(uD,diffuseColor.rgb,clamp(h0*.85+fr*.35,0.,1.));}`)};m.customProgramCacheKey=()=>'water'+amp;return m}
/* 絵本のような塗り：明るい所と影をはっきり分ける（stage の toon:1） */
/* 絵柄の選び分け：ふつうはポップ調。ここに書いたゲームと、暗い中で光るゲームだけ、質感を細かく描く */
const PID=location.pathname.split('/').pop().replace('.html',''),LOOK=(/[?&]look=(pop|real)/.exec(location.search)||[])[1];
const REAL=new Set('osho riichi koikoi gambit stones five flip checkers drop'.split(' '));
const NZ=`float zh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float zn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(zh(i),zh(i+vec2(1.,0.)),f.x),mix(zh(i+vec2(0.,1.)),zh(i+vec2(1.,1.)),f.x),f.y);}float zb(vec2 p){return zn(p)*.62+zn(p*2.3+7.)*.38;}`;
/* 地面や壁の模様（ポップ調）。u は面に沿った位置（メートル）。c の明るさだけを変える */
const PAT={grass:'float a=smoothstep(.5,.53,zb(u*.16)),b=smoothstep(.62,.66,zb(u*.42+9.));c*=1.+a*.1+b*.07;vec2 i=floor(u*1.1),f=fract(u*1.1)-.5-vec2(zh(i)-.5,zh(i+3.)-.5)*.6;float e=step(.72,zh(i+7.));f.x=abs(f.x);c*=1.-e*.13*smoothstep(.035,.02,abs(f.x-.07-f.y*.45))*step(-.11,f.y)*step(f.y,.1);',
  sand:'float a=smoothstep(.5,.54,zb(u*.2));c*=1.+a*.06;float sw=sin(u.y*5.+zn(u*.5)*7.);c*=1.-smoothstep(.93,.98,sw)*.06*smoothstep(.45,.6,zb(u*.3+4.));',
  snow:'float a=smoothstep(.5,.55,zb(u*.18));c*=mix(vec3(.93,.965,1.),vec3(1.),a);',
  dirt:'float a=smoothstep(.5,.53,zb(u*.35));c*=1.-a*.08;vec2 i=floor(u*1.6),f=fract(u*1.6)-.5-vec2(zh(i)-.5,zh(i+3.)-.5)*.6;c*=1.-step(.8,zh(i+5.))*.14*smoothstep(.11,.08,length(f));',
  road:'float a=smoothstep(.52,.56,zb(u*.3));c*=1.+a*.05;vec2 i=floor(u*2.4),f=fract(u*2.4)-.5-vec2(zh(i)-.5,zh(i+3.)-.5)*.6;c*=1.+step(.86,zh(i+5.))*.12*smoothstep(.09,.06,length(f));',
  tile:'vec2 q=u*1.15;q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),f=abs(fract(q)-.5);float d=length(max(f-.36,0.))-.09;c*=mix(.86,1.+(zh(i)-.5)*.12,smoothstep(.015,-.015,d));',
  wood:'vec2 q=vec2(u.x*3.2,u.y*.42);q.y+=zh(vec2(floor(q.x),1.));vec2 i=floor(q),f=fract(q);c*=1.+(zh(i)-.5)*.14;c*=1.-.22*(1.-smoothstep(.015,.04,min(f.x,1.-f.x))*smoothstep(.004,.01,min(f.y,1.-f.y)));c*=1.-.05*smoothstep(.85,.95,sin(u.x*42.+zn(vec2(u.x*3.,u.y*1.4))*6.));',
  brick:'vec2 q=u*vec2(2.1,4.2);q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),f=abs(fract(q)-.5);float d=max(f.x-.46,f.y-.42);c*=mix(1.22,1.+(zh(i)-.5)*.16,smoothstep(.02,-.02,d));',
  none:''};
const KIND={grass:'grass',wild:'grass',sand:'sand',snow:'snow',dirt:'dirt',mud:'dirt',clay:'dirt',gravel:'dirt',rock:'dirt',asphalt:'road',concrete:'road',plaster:'none',planks:'wood',floor:'wood',wood:'wood',dark:'wood',bark:'none',paving:'tile',brick:'brick',fabric:'none',leather:'none',metal:'none',facade:'none'};
/* ポップ調の素材：影を 3 段に分け、くすんだ色をあざやかに直し、模様を重ねる */
function pop(T,m,name,{grade=1,s=1}={}){const pt=PAT[KIND[name]||'none']||'';m.userData.pop=1;m.metalness=Math.min(m.metalness||0,.25);m.roughness=Math.max(m.roughness==null?.6:m.roughness,.32);m.onBeforeCompile=q=>{
  if(pt)q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 zP,zN;').replace('#include <project_vertex>',`#include <project_vertex>
{mat4 pm=modelMatrix;
#ifdef USE_INSTANCING
pm=pm*instanceMatrix;
#endif
zP=(pm*vec4(transformed,1.)).xyz;zN=mat3(pm)*objectNormal;}`);
  q.fragmentShader=q.fragmentShader.replace('#include <lights_physical_pars_fragment>',T.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance *','float tl=dot(geometryNormal,directLight.direction);reflectedLight.directDiffuse += (smoothstep(-.02,.1,tl)*.6+smoothstep(.3,.46,tl)*.38)*directLight.color *'))
   .replace('#include <common>','#include <common>\n'+(pt?'varying vec3 zP,zN;'+NZ:''))
   .replace('#include <color_fragment>',`#include <color_fragment>
{vec3 c=diffuseColor.rgb;${grade?'float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,1.32),0.);float mx=max(c.r,max(c.g,c.b));c*=pow(max(mx,.0005),.72)/max(mx,.0005);{float gd=smoothstep(.02,.2,c.g-max(c.r,c.b));float gl=dot(c,vec3(.3,.59,.11));c=mix(c,vec3(.5,1.24,.32)*gl,gd*.6);c*=1.-gd*.1;}':''}${pt?`{vec3 w=abs(zN);vec2 u=(w.y>max(w.x,w.z)?zP.xz:w.x>w.z?zP.zy:zP.xy)*${(1/s).toFixed(4)};${pt}}`:''}diffuseColor.rgb=c;}`)};
  m.customProgramCacheKey=()=>'pop'+grade+(KIND[name]||'none')+s;return m}
/* ポップ調の水：明るい色と、ゆれる白い線 */
function popWater(T,m){const h={};m.color.getHSL(h);m.color.setHSL(h.s>.2?h.h*.35+.54*.65:.54,.72,Math.max(.46,Math.min(.6,h.l+.16)));m.roughness=.5;m.metalness=0;m.userData.water=1;m.userData.pop=1;
  m.onBeforeCompile=q=>{q.uniforms.uW=WT;q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 zP;').replace('#include <project_vertex>','#include <project_vertex>\nzP=(modelMatrix*vec4(transformed,1.)).xyz;');q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 zP;uniform float uW;'+NZ).replace('#include <color_fragment>',`#include <color_fragment>
{vec2 u=zP.xz;float fd=clamp(1.-length(vViewPosition)/70.,0.,1.);float n=zn(u*.45+vec2(uW*.22,uW*.1))+zn(u*.9-vec2(uW*.15,uW*.25))*.5;float g=abs(fract(n*1.6)-.5);float ln=smoothstep(.055,.03,g)*smoothstep(.35,.6,zn(u*.25-uW*.05));diffuseColor.rgb*=1.+.12*smoothstep(.7,.74,n)-.08*smoothstep(.45,.41,n);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),ln*.6*fd);}`)};m.customProgramCacheKey=()=>'popw';return m}
/* ポップ調の空：はっきりした色の移り変わり、丸い雲、丘 */
const PSKY={day:['#2b9bff','#7fd0ff','#d8f4ff'],dusk:['#5b5bd6','#ff8fb0','#ffd9a0'],sunset:['#ff7a59','#ffb26b','#ffe9b0'],night:['#141a4a','#2b2f7e','#6a5ac8'],snow:['#5cb4ff','#b4e1ff','#f2fbff'],sea:['#1f9dff','#74d3ff','#e2fbff'],beach:['#1fa6ff','#86dcff','#fff3d6'],track:['#2b9bff','#7fd0ff','#d8f4ff'],desert:['#38a9f0','#ffdf9e','#ffe9c4'],hall:['#3a3f78','#4d549a','#666fbb'],room:['#ffd9b0','#ffe9cc','#fff4e2']},
 HILL={day:['#8fdc7a','#63c25c'],track:['#8fdc7a','#63c25c'],dusk:['#8a6fd0','#6a56b4'],sunset:['#e0875f','#c56a55'],night:['#2b2c70','#20215a'],snow:['#dff0ff','#c3e0f8'],desert:['#f0c27a','#e0a75c']};
const popSkyC={};function popSky(T,kind,K){if(popSkyC[kind]&&popSkyC[kind].K===K)return popSkyC[kind].t;const g0=PSKY[kind]||PSKY.day,r=(a=>()=>(a=(a*16807)%2147483647)/2147483647)(kind.length*7919+31),W=2048,H=1024;const t=K.tex(W,H,c=>{const g=c.createLinearGradient(0,0,0,H*.52);g0.forEach((k,i)=>g.addColorStop(i/(g0.length-1),k));c.fillStyle=g;c.fillRect(0,0,W,H);
   if(kind==='night')for(let i=0;i<170;i++){c.fillStyle='rgba(255,255,255,'+(.4+r()*.6)+')';c.beginPath();c.arc(r()*W,r()*H*.44,.9+r()*1.8,0,7);c.fill()}
   if(!/hall|room/.test(kind)){const cc=kind==='night'?['#3b3f92','#4a4fa8']:kind==='dusk'?['#ffb6c4','#ffd6d6']:kind==='sunset'?['#ffd0a0','#ffe6c8']:['#d3ecff','#ffffff'];for(let i=0;i<15;i++){const x=(i+r()*.8)/15*W,y=H*(.3+r()*.145),w=(46+r()*70)*(.6+y/H);const L=[];for(let k=0;k<6;k++){const u=k/5*2-1;L.push([x+u*w,y-(1-u*u)*w*.42*(.7+r()*.6),w*(.2+.24*(1-u*u))])}for(const [j,col] of [[0,cc[0]],[1,cc[1]]]){c.save();c.beginPath();c.rect(0,0,W,y+w*.1);c.clip();c.fillStyle=col;for(const o of [0,-W,W])for(const [a,b,q] of L){c.beginPath();c.arc(a+o,b-(j?w*.07:0),q*(j?.94:1),0,7);c.fill()}c.restore()}}}
   const hl=HILL[kind];if(hl){for(const [b,a,f,col] of [[.5,.05,4,hl[0]],[.512,.03,7,hl[1]]]){c.fillStyle=col;c.beginPath();c.moveTo(0,H);for(let x=0;x<=W;x+=4){const q=x/W*6.28318;c.lineTo(x,H*(b-a*(.55+.35*Math.sin(q*f)+.1*Math.sin(q*f*2+1))))}c.lineTo(W,H);c.fill()}}else{c.fillStyle=g0[2];c.fillRect(0,H*.515,W,H*.5)}});
  t.mapping=T.EquirectangularReflectionMapping;popSkyC[kind]={K,t};return t}
function ramp(T,m){m.userData.pop=1;m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <lights_physical_pars_fragment>',T.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance *','float tl=dot(geometryNormal,directLight.direction);reflectedLight.directDiffuse += (smoothstep(-.02,.1,tl)*.6+smoothstep(.3,.46,tl)*.38)*directLight.color *'))};m.customProgramCacheKey=()=>'ramp';return m}
/* ポップ調の木の葉：丸いかたまり、または 3 段の丸いとんがり */
function popLeaf(T,k,r,h){const P=[],N=[],I=[],add=(g,x,y,z,sx,sy)=>{const b=P.length/3,p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){P.push(p.getX(i)*sx+x,p.getY(i)*sy+y,p.getZ(i)*sx+z);N.push(n.getX(i),n.getY(i),n.getZ(i))}if(g.index)for(const i of g.index.array)I.push(b+i);else for(let i=0;i<p.count;i++)I.push(b+i);g.dispose()};
  if(k==='pine'){for(let i=0;i<3;i++){const g=new T.LatheGeometry([[0,.5],[.16,.36],[.62,-.3],[.7,-.44],[.55,-.5],[0,-.42]].map(q=>new T.Vector2(q[0],q[1])),14);g.computeVertexNormals();add(g,0,h*(-.28+i*.27),0,r*(1.25-i*.3),h*.5)}}
  else for(const [x,y,z,q] of [[0,.08,0,.82],[.5,-.2,.16,.55],[-.5,-.16,-.1,.58],[.08,-.24,-.48,.52],[-.1,-.2,.46,.54]])add(new T.IcosahedronGeometry(1,2),x*r,y*r,z*r,q*r,q*r);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(P.length/3*2),2));g.setIndex(I);return g}
function make(host,o){
  /* 指定がなければポップ調にする（auto）。色は pop() の中で明るく直す */const auto=!o.alpha&&o.toon==null&&LOOK!=='real'&&(LOOK==='pop'||!REAL.has(PID)&&(o.glow||0)<.55);if(auto)o=Object.assign({hemiI:1.15,sunI:2.4},o,{toon:1,plain:1,noAO:1});
  /* toon:1 写真の素材や空を使わず、はっきりした色と影で描く */else if(o.toon)o=Object.assign({env:null,plain:1,hemiI:1.25,sunI:2.5,noAO:1},o);
  const T=window.THREE;const AW=o.aw,AH=o.ah,side=!!o.side;
  const cv=document.createElement('canvas');cv.className='gl';cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block';
  const R=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:!!o.alpha,powerPreference:'high-performance'});const POST=o.alpha?null:post(T,R);
  R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.toneMapping=T.LinearToneMapping;if(o.toon){/* 仕上げの処理を通らない時（画面を分ける時・軽い設定の時）も、同じ階調にする */const k='tonemapping_pars_fragment',a='vec3 CustomToneMapping( vec3 color ) { return color; }',c=T.ShaderChunk[k];if(c.includes(a))T.ShaderChunk[k]=c.replace(a,'vec3 CustomToneMapping(vec3 c){c*=toneMappingExposure;float x=min(c.r,min(c.g,c.b)),f=x<.08?x-6.25*x*x:.04;c-=f;float p=max(c.r,max(c.g,c.b));if(p<.72)return c;float d=.28,n=1.-d*d/(p+d-.72);c*=n/p;return mix(c,vec3(n),1.-1./(.15*(p-n)+1.));}');if(T.ShaderChunk[k]!==c||!c.includes(a))R.toneMapping=T.CustomToneMapping}R.toneMappingExposure=(o.exposure||1.12)*.92;
  host.insertBefore(cv,host.firstChild);
  const S=new T.Scene();
  /* 空：上下のグラデーション */
  const sky=(()=>{const c=document.createElement('canvas');c.width=4;c.height=256;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,256);(o.sky||['#6db9f7','#dff1ff']).forEach((k,i,a)=>g.addColorStop(i/(a.length-1),k));x.fillStyle=g;x.fillRect(0,0,4,256);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t})();
  const sky0=sky;if(!o.alpha)S.background=sky;/* 写真の空を読みこむまでの下地 */
  if(o.fog)S.fog=new T.Fog(o.fog,o.fogNear||26,o.fogFar||60);
  /* 映り込み（写真の空が届くまでの仮のもの） */
  try{const pm=new T.PMREMGenerator(R),es=new T.Scene();es.background=new T.Color('#56657c');
    const pl=(c,i,x,y,z,w,h)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);es.add(m)};
    pl('#ffffff',3.2,0,9,2,9,5);pl('#cfe6ff',1.6,-9,4,0,5,8);pl('#ffe2c4',1.4,9,3,3,5,7);pl('#3b4456',1,0,-8,0,30,30);
    S.environment=pm.fromScene(es,.04).texture;pm.dispose()}catch(e){}
  const hemi=new T.HemisphereLight(o.hemi||'#eaf4ff',o.hemiG||'#8a7a66',o.hemiI==null?.7:o.hemiI);S.add(hemi);
  const sun=new T.DirectionalLight(o.sun||'#fff3dd',o.sunI==null?2.35:o.sunI);const cx=AW/2*U,cz=side?0:AH/2*U,cy=side?AH*.3*U:0;
  sun.position.set(cx-5,cy+14,cz+(side?9:5));sun.target.position.set(cx,cy,cz);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.radius=4;sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;
  const sp=o.shadow||Math.max(AW,AH)*U*.78;const sunOff=sun.position.clone().sub(sun.target.position);Object.assign(sun.shadow.camera,{left:-sp,right:sp,top:sp,bottom:-sp,near:1,far:o.shadow?70:44});S.add(sun,sun.target);

  const cam=new T.PerspectiveCamera(o.fov||32,1,o.near||.5,o.far||200);
  let K;const std=(color,r=.55,m=0,x)=>{const tx=x&&x.tex;if(tx){x=Object.assign({},x);delete x.tex}const q=new T.MeshStandardMaterial(Object.assign({color,roughness:r,metalness:m},x));if(auto)return pop(T,q,tx||'none');if(o.toon)return ramp(T,q);
    /* 絵のない不透明な面には、色に合う写真の質感を自動で重ねる */
    if(!o.plain&&x&&x.map&&!x.plain&&!x.transparent&&!x.emissive&&r>=.35&&(o.glow||0)<.55)return photo(T,q,'grass',{s:1.5*(o.free||o.far>250?1.2:1),amt:.85,nrm:.7,hue:.6,mix2:1,only:1});
    if(o.plain||x&&(x.map||x.plain||x.transparent||x.emissive&&x.emissiveIntensity!==0||x.vertexColors)||q.color.r>1||q.color.g>1)return q;const n=tx||guess(T,color,{metalness:m,rough:r});if(r<.3&&m<.4)return q;if(n==='paint'){if(r<.5)return q;return photo(T,q,'concrete',{obj:1,s:2.2,amt:.22,nrm:.16})}return photo(T,q,n,{obj:1,s:SIZE[n]*(K.unit||(o.free||o.far>250?1:1.6)),amt:n==='metal'?.6:n==='plaster'?.55:n==='wild'?.75:.8,nrm:r>.7?.9:.45})};
  const wet=(g,m)=>{if(o.toon&&!auto)return false;const q=g.parameters||{},w=Math.max(q.width||0,(q.radius||0)*2);if(w<14||!m.color||m.map||m.vertexColors||m.userData.water||m.transparent||!/Plane|Circle/.test(g.type)||!m.isMeshStandardMaterial)return false;const h={};m.color.getHSL(h);const d=h.h*360;if(d>184&&d<236&&h.s>.4&&(o.glow||0)<.55){auto?popWater(T,m):waterize(T,m);return true}if(auto&&!m.userData.pat){const h0=h.l;m.userData.pat=1;pop(T,m,guess(T,m.color,{ground:1}))}return false};const mesh=(g,m,cast=true,recv=true)=>{wet(g,m);const q=new T.Mesh(g,m);q.castShadow=cast;q.receiveShadow=recv;return q};
  K={T,toon:!!o.toon,auto,water:(m,a)=>auto?popWater(T,m):waterize(T,m,a),photo:(m,n,p)=>auto?pop(T,m,n,{s:p&&p.s&&p.s<SIZE[n]?.6:1}):o.toon?ramp(T,m):photo(T,m,n,p),guess:(c,p)=>guess(T,c,Object.assign({snow:K.skyKind==='snow'},p)),scene:S,cam,sun,hemi,cv,U,std,mesh,renderer:R,AW,AH};
  K.glow=o.glow||0;/* 1 で夜の光り方 */K.add=(...a)=>{S.add(...a);return a[0]};
  /* 写真の空。kind は SKYS の名前。空の写真から環境光も作る。opt {bg 明るさ, env, rot, keep 背景は変えない, sun, hemi} */
  let dome=null,skN=0;K.env=(kind,p={})=>{if(o.alpha)return;if(o.toon&&!auto){K.envReady=1;return}if(auto){K.skyKind=kind;K.skyD={};if(p.keep)return;S.background=popSky(T,kind,K);K.ownBg=S.background;if(!o.free&&!side&&!K.lawn&&o.lawn!==0&&/^(day|dusk|sunset|track|snow|desert|beach)$/.test(kind)){const c={snow:'#eef7ff',desert:'#f2cf8c',beach:'#ffe3a6',dusk:'#7fb86a',sunset:'#a9bd5a'}[kind]||'#7ed063';K.lawn=mesh(new T.PlaneGeometry(160,160),pop(T,new T.MeshStandardMaterial({color:c,roughness:1}),kind==='snow'?'snow':/desert|beach/.test(kind)?'sand':'grass',{grade:0}),false,true);K.lawn.rotation.x=-Math.PI/2;K.lawn.position.set(5,-(o.lawn||4.5),5.5);S.add(K.lawn)}K.envReady=1;return}const d=Object.assign({},SKYS[kind],p),my=++skN;K.skyKind=kind;K.skyD=d;const h0=K.hemi.intensity,s0=K.sun.intensity;
    new T.TextureLoader().load(BASE+'assets/sky/'+kind+'.webp',t=>{if(my!==skN)return;t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;t.generateMipmaps=false;t.minFilter=T.LinearFilter;
      const az=(Math.atan2(sun.position.z-sun.target.position.z,sun.position.x-sun.target.position.x)/6.28318+.5),rot=d.rot==null?d.az-az:d.rot,FS='varying vec3 D;uniform sampler2D t;uniform float r,k,mx,up;uniform vec3 tn;uniform vec4 fg;void main(){vec3 n=normalize(normalize(D)+vec3(0.,up,0.));vec2 u=vec2(atan(n.z,n.x)/6.28318+.5+r,asin(clamp(n.y,-1.,1.))/3.14159+.5);vec3 e=textureLod(t,u,0.).rgb,c=min(e/(1.004-e),vec3(mx))*k*tn;c=mix(c,fg.rgb,fg.a*smoothstep(.16,-.01,n.y));gl_FragColor=vec4(c,1.);}',U=(k,mx,up=0)=>({t:{value:t},up:{value:up},r:{value:rot},k:{value:k},mx:{value:mx},tn:{value:new T.Color(d.tint||'#fff')},fg:{value:new T.Vector4(0,0,0,0)}}),VS='varying vec3 D;void main(){D=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*10.,1.);gl_Position=p.xyww;}';
      const mk=(k,mx,up)=>{const m=new T.Mesh(new T.SphereGeometry(1,48,24),new T.ShaderMaterial({vertexShader:VS,fragmentShader:FS,uniforms:U(k,mx,up),side:T.BackSide,depthWrite:false,fog:false}));m.frustumCulled=false;m.renderOrder=-1000;return m};
      try{const pm=new T.PMREMGenerator(R),es=new T.Scene(),q=mk(d.env,5);es.add(q);const tm=R.toneMapping;R.toneMapping=T.NoToneMapping;const old=S.environment;S.environment=pm.fromScene(es,0,.1,100).texture;R.toneMapping=tm;pm.dispose();q.geometry.dispose();q.material.dispose();if(old&&old.dispose)old.dispose()}catch(e){console.warn(e)}
      if(K.hemi.intensity===h0)K.hemi.intensity=h0*d.hemi;if(K.sun.intensity===s0)K.sun.intensity=s0*d.sun;
      if(dome){S.remove(dome);dome.geometry.dispose();dome.material.uniforms.t.value.dispose();dome.material.dispose();dome=null}
      if(!d.keep){dome=mk(d.bg,12,d.up!=null?d.up:o.up!=null?o.up:side?.2:0);if((!o.free||o.lawn)&&!side&&!K.lawn&&o.lawn!==0&&/^(day|dusk|sunset|track)$/.test(kind)){/* 見下ろす画面では、写真の地面がぼやけるので、本物の細かさの芝を敷く */K.lawn=mesh(new T.PlaneGeometry(160,160),photo(T,new T.MeshStandardMaterial({color:'#5f7a3a',roughness:1}),'grass',{s:1.05,tri:1,mix2:1,hue:.6}),false,true);K.lawn.rotation.x=-Math.PI/2;K.lawn.position.set(o.free?0:5,-(o.lawn||4.5),o.free?0:5.5);S.add(K.lawn)}S.add(dome);if(!K.ownBg||S.background===K.ownBg)S.background=null}else t.dispose();K.envReady=1})};
  /* 空の 2〜3 色から、いちばん近い写真を選ぶ */
  K.guessSky=c=>{const L=c.map(k=>new T.Color(k)),l=q=>q.r*.3+q.g*.59+q.b*.11,a=L[0],b=L[L.length-1],m=(l(a)+l(b))/2;if(m<.1)return a.r>a.b*1.15?'room':'night';if(b.r>b.b*1.25)return l(a)>.45&&a.r>a.b?'desert':'dusk';return a.r>a.b*1.2?'room':'day'};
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
  let pn=0;const hpawn=(color,s,opt)=>{const H=window.Human,Z=2.05,i=pn++,g=new T.Group(),c=new T.Color(color),dk=c.clone().lerp(new T.Color('#181b26'),.78),css=q=>'#'+q.getHexString();
    const h=H.make(K,H.look(opt.look==null?i:opt.look,{lod:opt.lod!=null?opt.lod:opt.me?0:i<4?0:1,kind:opt.kind||'mini',scale:Z,hat:opt.band?'band':null,faceHi:opt.faceHi,hatC:opt.band||css(c),kit:{shirt:css(c),shorts:css(dk),pants:i%2,socks:'#f0f0f0',shoes:'#f4f4f6',trim:css(c.clone().multiplyScalar(.7)),num:opt.num}}));g.add(h.g);g.scale.setScalar(s);S.add(g);const b=new T.Group();g.add(b);
    let sq=0,hop=0,yaw=opt.yaw||0;h.yaw=yaw;const me={g,h,body:b,mat:h.mat,arms:[],feet:[],eyes:[],
      pose(dt,v,dir,ex={}){if(dir!=null){let d=dir-yaw;d=Math.atan2(Math.sin(d),Math.cos(d));yaw+=d*Math.min(1,dt*14)}const up=Math.max(0,Math.min(1,ex.arms||0));sq+=(0-sq)*Math.min(1,dt*7);hop=Math.max(0,hop-dt*3);const hh=hop>0?Math.sin(hop*Math.PI)*.62:0,mv=v>.08,q={all:[ex.lean||0,0,ex.roll||0],lift:hh,hip:[0,-.02-sq*.7-(hh>0?.05:0),0],sp:[.05+sq*.6,0,0]};if(up>.02){q.lh=[.24,-.3+up*.72,.3+.06*Math.sin(up*3)];q.rh=[-.24,-.3+up*.72,.3]}if(hh>.05){q.lf=[.13,.1,.12];q.rf=[-.13,.16,-.14]}
        h.g.rotation.y=yaw;h.yaw=yaw;const sp=mv?Math.min(1.3,v)*4.4*Z:0;h.run(dt,Math.sin(yaw)*sp,Math.cos(yaw)*sp,yaw,{ready:H.pose(q),arms:up>.02?.15:1});h.update(dt);b.rotation.y=yaw;b.position.y=hh*Z},
      squash(k=.3){sq=k},jump(){hop=1},get yaw(){return yaw},
      ghost(on){h.g.traverse(q=>{if(q.isMesh&&q.userData.line)q.visible=!on;else if(q.isMesh){if(!q.userData.m)q.userData.m=q.material;if(on){if(!q.userData.gm){const f=m=>{const n=m.clone();n.onBeforeCompile=m.onBeforeCompile;n.customProgramCacheKey=m.customProgramCacheKey;n.transparent=true;n.opacity=.28;return n};q.userData.gm=Array.isArray(q.userData.m)?q.userData.m.map(f):f(q.userData.m)}q.material=q.userData.gm;q.castShadow=false}else{q.material=q.userData.m;q.castShadow=true}}})}};
    if(opt.me)setTimeout(()=>K.dress(me,K.myAv()));else if(!opt.band&&opt.hat!==null)K.dress(me,'1.0.0');me.pose(0,0,yaw);return me};
  K.pawn=(color,s=1,opt={})=>{if(window.Human&&!opt.round)return hpawn(color,s,opt);const g=new T.Group(),b=new T.Group();g.add(b);const mat=std(color,.42,.02);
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
  K.dress=(w,code)=>{if(w.h)return window.Human.dress(K,w.h,code);code=String(code||'0.0.0');if(w.av===code)return;w.av=code;if(w.gear)w.body.remove(w.gear);const [h,f,k]=code.split('.').map(Number),g=w.gear=new T.Group(),M=(c,r=.5,m=0,x)=>std(c,r,m,x),
    P=(geo,mat,x=0,y=0,z=0,rx=0,ry=0,rz=0,s)=>{const q=mesh(geo,mat);q.position.set(x,y,z);q.rotation.set(rx,ry,rz);if(s)q.scale.set(...s);g.add(q);return q},cyl=(a,b,c,n=24)=>new T.CylinderGeometry(a,b,c,n),sph=(r,a=18,b=14)=>new T.SphereGeometry(r,a,b),dome=r=>new T.SphereGeometry(r,24,12,0,6.284,0,1.571),tor=(r,t)=>new T.TorusGeometry(r,t,8,28);
    const gold=M('#ffc62e',.25,.7),blk=M('#20222c',.5),wh=M('#ffffff',.7);
    if(h===1){const d2=M(w.mat.color.clone().multiplyScalar(.7),.6);P(dome(.8),w.mat,0,1.72,0,-.12);P(cyl(.62,.66,.07),d2,0,1.78,.62,.08,0,0,[1,1,.8]);P(sph(.09),wh,0,2.5,-.06)}
    if(h===2){P(dome(.83),w.mat,0,1.74,0,-.1,0,0,[1,1.05,1]);P(tor(.78,.16),wh,0,1.8,0,1.47);P(sph(.24),wh,0,2.68,-.08)}
    if(h===3){P(new T.ConeGeometry(.48,1.15,24),M('#ff5fa0',.5),.12,2.62,0,0,0,-.16);for(let i=0;i<7;i++){const a=i*2.1,y=2.2+i*.12,r=.4-(i*.045);P(sph(.075,8,6),[gold,wh,M('#5fe0ff')][i%3],.08+Math.cos(a)*r+(y-2.1)*.13,y,Math.sin(a)*r)}P(sph(.18),gold,.24,3.2,0)}
    if(h===4)for(const x of [-.5,.5]){P(new T.ConeGeometry(.3,.6,4),w.mat,x,2.2,0,0,.78,-x*.5);P(new T.ConeGeometry(.17,.4,4),M('#ffb0c4',.7),x,2.18,.12,0,.78,-x*.5)}
    if(h===5){P(cyl(1.28,1.32,.07,32),M('#f0cf7a',.95),0,1.94,0,-.08);P(cyl(.6,.74,.46,28),M('#f0cf7a',.95),0,2.16,-.02,-.08);P(cyl(.75,.77,.13,28),w.mat,0,2.02,-.01,-.08)}
    if(h===6){P(cyl(1.02,1.02,.08,32),blk,0,1.98,0,-.06);P(cyl(.66,.6,1,28),blk,0,2.5,-.03,-.06);P(cyl(.63,.62,.18,28),w.mat,0,2.14,-.01,-.06)}
    if(h===7){P(cyl(.6,.6,.5,28),wh,0,2.2,0);for(let i=0;i<6;i++)P(sph(.36),wh,Math.cos(i*1.047)*.42,2.62,Math.sin(i*1.047)*.42);P(sph(.45),wh,0,2.72,0)}
    if(h===8)for(const x of [-.32,.32]){P(new T.CapsuleGeometry(.17,.85,6,14),w.mat,x,2.72,-.05,-.1,0,-x*.5);P(new T.CapsuleGeometry(.09,.65,5,10),M('#ffb0c4',.7),x,2.72,.07,-.1,0,-x*.5)}
    if(h===9){P(cyl(1.2,1.24,.07,32),M('#5a3fd0',.7),0,1.95,0,-.06);P(new T.ConeGeometry(.68,1.6,28),M('#5a3fd0',.7),0,2.72,-.12,-.16);P(cyl(.7,.72,.15,28),gold,0,2.06,-.01,-.06);P(new T.OctahedronGeometry(.18),gold,0,2.55,.42)}
    if(h===10)for(const x of [-1,1]){P(new T.TorusGeometry(.42,.15,10,16,2),M('#f4ead2',.5),x*.98,2.2,0,0,0,x>0?-1.9:3.05)}
    if(h===11){const v=mesh(sph(1.02,28,20),M('#cfeaff',.05,.1,{transparent:true,opacity:.17}),false,false);v.position.set(0,1.55,.02);g.add(v);P(tor(.86,.13),wh,0,.86,.02,1.57);P(cyl(.05,.05,.4,8),wh,.5,2.55,0,0,0,-.3);P(sph(.12),M('#ff5a4a',.4,0,{emissive:'#ff3a2a',emissiveIntensity:.8}),.57,2.78,0)}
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
  K.labels=[];K.label=(x,y,h,text,color,size)=>K.labels.push({x,y,h:h+(window.Human?.035:0)/* 頭が大きいぶん上へ */,text,color,size});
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
  const PN=260,pmm=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:K.tex(64,64,(c,w)=>{c.clearRect(0,0,w,w);const g=c.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.45,'rgba(255,255,255,.85)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,w,w)})});pmm.onBeforeCompile=q=>{q.vertexShader=q.vertexShader.replace('#include <project_vertex>','vec4 mvPosition=viewMatrix*modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);mvPosition.xy+=position.xy*length(instanceMatrix[0].xyz);gl_Position=projectionMatrix*mvPosition;')};const pm=new T.InstancedMesh(new T.PlaneGeometry(.27,.27),pmm,PN);pm.frustumCulled=false;pm.instanceColor=new T.InstancedBufferAttribute(new Float32Array(PN*3).fill(1),3);S.add(pm);const PS=[];let pi=0;const M4=new T.Matrix4(),Q4=new T.Quaternion(),V1=new T.Vector3(),V2=new T.Vector3(),E1=new T.Euler();
  for(let i=0;i<PN;i++){PS.push({t:1,l:1});pm.setMatrixAt(i,M4.makeScale(0,0,0))}
  K.sparks=(x,y,h,color,n=12,sp=5,g=14)=>{const c=new T.Color();const v=K.put(new T.Object3D(),x,y,h).position;for(let i=0;i<n;i++){const p=PS[pi];p.i=pi;pi=(pi+1)%PN;const a=Math.random()*6.283,e=Math.random()*1.3,s=sp*(.4+Math.random()*.8);Object.assign(p,{x:v.x,y:v.y,z:v.z,vx:Math.cos(a)*Math.cos(e)*s,vy:Math.sin(e)*s+sp*.3,vz:Math.sin(a)*Math.cos(e)*s,t:0,l:.35+Math.random()*.4,g,r:Math.random()*6,s:.5+Math.random()*.9});c.set(Array.isArray(color)?color[i%color.length]:color);pm.setColorAt(p.i,c)}pm.instanceColor.needsUpdate=true};
  function stepSparks(dt){for(let i=0;i<PN;i++){const p=PS[i];if(p.t>=p.l)continue;p.t+=dt;if(p.t>=p.l){pm.setMatrixAt(i,M4.makeScale(0,0,0));continue}p.vy-=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.y<.08&&!o.noFloor){p.y=.08;p.vy*=-.4}const s=p.s*(1-p.t/p.l);E1.set(p.r+p.t*8,p.r+p.t*6,0);M4.compose(V1.set(p.x,p.y,p.z),Q4.setFromEuler(E1),V2.set(s,s,s));pm.setMatrixAt(i,M4)}pm.instanceMatrix.needsUpdate=true}
  /* 衝撃の輪 */
  const waves=[];K.wave=(x,y,color='#fff',r=2)=>{const m=new T.Mesh(new T.RingGeometry(.82,1,40),new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,side:T.DoubleSide}));if(!side)m.rotation.x=-Math.PI/2;K.put(m,x,y,.008);S.add(m);waves.push({m,t:0,r})};
  /* 景色 */
  /* 葉：枝ぶりの絵を貼った札を重ねる。leaf('pine',半径,高さ) は円すいの代わり、leaf('oak',半径) は丸い茂みの代わり */
  const LT={};const leafTex=k=>LT[k]||(LT[k]=K.tex(256,256,(c,w)=>{c.clearRect(0,0,w,w);const r=Kit.rng(k);if(k==='pine'){c.lineCap='round';const tw=(x,y,a,l,d)=>{const x2=x+Math.sin(a)*l,y2=y-Math.cos(a)*l;c.strokeStyle='rgb(92,70,48)';c.lineWidth=d?1.6:3.4;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();const n=l/2.1;for(let i=0;i<n;i++){const t=i/n,px=x+(x2-x)*t,py=y+(y2-y)*t;for(const s of [-1,1]){const b=a+s*(.75+r()*.35),q=9+r()*7,v=105+r()*120;c.strokeStyle=`rgb(${v*.93|0},${v|0},${v*.86|0})`;c.lineWidth=1.7;c.beginPath();c.moveTo(px,py);c.lineTo(px+Math.sin(b)*q,py-Math.cos(b)*q);c.stroke()}}};tw(128,254,0,236,0);for(let i=0;i<13;i++){const y=236-i*17,l=(1-i/14)*104+14;for(const s of [-1,1])tw(128,y,s*(1.02-r()*.12),l,1)}}
    else{for(let i=0;i<330;i++){const a=r()*6.283,d=Math.sqrt(r())*108,x=128+Math.cos(a)*d,y=128+Math.sin(a)*d,s=8+r()*7,v=95+r()*110+(108-y*.5)*.35;c.save();c.translate(x,y);c.rotate(r()*6.3);const g=`rgb(${v*.95|0},${v|0},${v*.82|0})`;c.fillStyle=g;c.beginPath();c.moveTo(0,-s);c.quadraticCurveTo(s*.62,-s*.2,0,s);c.quadraticCurveTo(-s*.62,-s*.2,0,-s);c.fill();c.strokeStyle='rgba(40,50,30,.35)';c.lineWidth=.8;c.beginPath();c.moveTo(0,-s);c.lineTo(0,s);c.stroke();c.restore()}}}));
  /* 絵本風の雲：[x,y,z,大きさ] を並べる。返り値の drift(dt) で流れる */
  K.clouds=(L,color='#ffffff')=>{const m=std(color,1,0,{emissive:color,emissiveIntensity:.35}),g=new T.IcosahedronGeometry(1,3),A=L.map(([x,y,z,s])=>{const q=new T.Group();for(const [i,j,k] of [[0,0,1],[1.05,-.2,.7],[-1.05,-.22,.72],[.4,.45,.7],[-.45,.35,.6]]){const c=mesh(g,m,false,false);c.position.set(i,j,0);c.scale.set(k,k*.86,k*.8);q.add(c)}q.position.set(x,y,z);q.scale.setScalar(s);S.add(q);return q});return{A,drift(dt,v=.2,x0=-12,x1=22){A.forEach((q,i)=>{q.position.x+=dt*v*(.7+(i%3)*.3);if(q.position.x>x1)q.position.x=x0})}}};
  K.leafMat=(k,color='#fff')=>{if(auto)return pop(T,new T.MeshStandardMaterial({color:/^#f/i.test(color)&&!/^#f[0-9a-e]/i.test(color)?(k==='pine'?'#2f9a5a':'#5cbf4a'):color,roughness:.9}),'none');const m=new T.MeshStandardMaterial({color,map:leafTex(k),alphaTest:.42,side:T.DoubleSide,roughness:.85,envMapIntensity:.7});m.onBeforeCompile=q=>{q.fragmentShader=q.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
{vec3 e=diffuseColor.rgb;float g=smoothstep(0.,.05,e.g-max(e.r,e.b));diffuseColor.rgb=mix(e,dot(e,vec3(.3,.59,.11))*vec3(.82,1.12,.42),g*.6)*1.5;}`).replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);')};m.customProgramCacheKey=()=>'leaf';return m};
  K.leaf=(k,r=1,h=2,n)=>{if(auto)return popLeaf(T,k,r,h);const P=[],N=[],U=[],I=[],R0=Kit.rng(k+r+h),q=(a,b,c,d,nn)=>{const i=P.length/3;P.push(...a,...b,...c,...d);for(let j=0;j<4;j++)N.push(...nn[j]);U.push(0,0,1,0,1,1,0,1);I.push(i,i+1,i+2,i,i+2,i+3)},u=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)};
    if(k==='pine'){const tiers=n||3;for(let t=0;t<tiers;t++){const f=t/tiers,y0=-h/2+h*(f+.36/tiers*1.6),len=r*(1-f*.93)*1.12,m=Math.max(5,Math.round(9-f*4));for(let i=0;i<m;i++){const a=(i+R0()*.5+t*.5)/m*6.283,x=Math.sin(a),z=Math.cos(a),w=len*.5,dr=h/tiers*(.42+R0()*.2),px=z*w,pz=-x*w,y1=y0-dr;const nn=[u([x*.3,1,z*.3]),u([x*.3,1,z*.3]),u([x,.55,z]),u([x,.55,z])];q([-px*.8,y0,-pz*.8],[px*.8,y0,pz*.8],[x*len+px*.8,y1,z*len+pz*.8],[x*len-px*.8,y1,z*len-pz*.8],nn)}}
      for(let i=0;i<3;i++){const a=i*1.05,x=Math.sin(a)*r*.2,z=Math.cos(a)*r*.2;const nn=[[0,.6,.8],[0,.6,.8],[0,1,0],[0,1,0]];q([-x,h*.1,-z],[x,h*.1,z],[x,h*.56,z],[-x,h*.56,-z],nn)}}
    else{const m=n||34;for(let i=0;i<m;i++){const y=1-(i+.5)/m*1.85,a=i*2.4,s=Math.sqrt(Math.max(0,1-y*y)),d=[Math.cos(a)*s,y,Math.sin(a)*s],c=d.map(v=>v*r*(.56+R0()*.26)),w=r*(.5+R0()*.16),e=u([R0()-.5,R0()-.5,R0()-.5]),x=u([d[1]*e[2]-d[2]*e[1],d[2]*e[0]-d[0]*e[2],d[0]*e[1]-d[1]*e[0]]),mm=u([d[0]+e[0]*.9,d[1]+e[1]*.9,d[2]+e[2]*.9]),z=u([mm[1]*x[2]-mm[2]*x[1],mm[2]*x[0]-mm[0]*x[2],mm[0]*x[1]-mm[1]*x[0]]),p=(i1,j)=>c.map((v,b)=>v+(x[b]*i1+z[b]*j)*w),nn=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i1,j])=>u(p(i1,j).map((v,b)=>v+(b===1?r*.35:0))));q(p(-1,-1),p(1,-1),p(1,1),p(-1,1),nn)}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);return g};
  /* 山：尾根と谷のある岩山。高い所は雪 */
  K.peak=(r,h,color='#7d7a72',seed=1,snow=.72)=>{const n=44,m=20,P=[],C=[],I=[],R0=Kit.rng('pk'+seed),oX=R0()*90,oY=R0()*90,c0=new T.Color(color).lerp(new T.Color('#77756f'),.45),c1=new T.Color('#f3f7fb'),c2=new T.Color('#4f6138'),c=new T.Color(),hs=(x,y)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v)},vn=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return(hs(i,j)*(1-a)+hs(i+1,j)*a)*(1-b)+(hs(i,j+1)*(1-a)+hs(i+1,j+1)*a)*b},rd=(x,y)=>{let t=0,w=.55,q=1;for(let k=0;k<4;k++){const v=1-Math.abs(vn(x+oX,y+oY)*2-1);t+=v*v*w*q;q=.35+v*.65;x=x*2.07+3;y=y*2.07+5;w*=.5}return t};
    for(let i=0;i<=m;i++){const f=i/m;for(let j=0;j<=n;j++){const a=j/n*6.28319,x=Math.sin(a)*f,z=Math.cos(a)*f,rg=rd(x*2.1,z*2.1),y=Math.pow(1-f,1.05)*(.42+.85*rg)*(1-.25*f);P.push(x*r,(y-.5)*h,z*r);const sn=smth(snow-.22,snow-.04,y+.1*rg);c.copy(c0).multiplyScalar(.62+.6*rg).lerp(c2,(1-smth(.05,.32,y))*.7).lerp(c1,snow<1?sn:0);C.push(c.r,c.g,c.b)}}for(let i=0;i<m;i++)for(let j=0;j<n;j++){const a=i*(n+1)+j,b=a+n+1;I.push(a,b,a+1,a+1,b,b+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.setIndex(I);g.computeVertexNormals();return g};const smth=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)};
  /* 雲：ふちが溶ける、やわらかなかたまり */
  let cm=null;K.cloudMat=()=>{if(cm)return cm;if(auto)return cm=ramp(T,new T.MeshStandardMaterial({color:'#fff',roughness:1,emissive:'#bcd8ff',emissiveIntensity:.35}));cm=new T.MeshBasicMaterial({color:'#fff',transparent:true,depthWrite:false});cm.onBeforeCompile=q=>{q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 cN,cV,cP;').replace('#include <project_vertex>',`#include <project_vertex>
mat4 cm=modelMatrix;
#ifdef USE_INSTANCING
cm=cm*instanceMatrix;
#endif
vec4 cw=cm*vec4(transformed,1.);cP=cw.xyz;cN=normalize(mat3(cm)*normal);cV=normalize(cameraPosition-cw.xyz);`);q.fragmentShader=q.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 cN,cV,cP;float ch(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.72)))*43758.5453);}float cn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(ch(i),ch(i+vec3(1,0,0)),f.x),mix(ch(i+vec3(0,1,0)),ch(i+vec3(1,1,0)),f.x),f.y),mix(mix(ch(i+vec3(0,0,1)),ch(i+vec3(1,0,1)),f.x),mix(ch(i+vec3(0,1,1)),ch(i+vec3(1,1,1)),f.x),f.y),f.z);}`).replace('#include <color_fragment>',`#include <color_fragment>
{float d=abs(dot(normalize(cN),normalize(cV))),n=cn(cP*1.7)*.5+cn(cP*4.1)*.32+cn(cP*9.3)*.18;diffuseColor.a*=smoothstep(.18,.95,d*(.55+n*.95))*.9;diffuseColor.rgb=mix(vec3(.66,.72,.82),vec3(1.12),smoothstep(-.7,.8,normalize(cN).y+(n-.5)*.7));}`)};cm.customProgramCacheKey=()=>'cloud';return cm};
  /* 古い簡単な形（円すいの木・丸い木・かたまりの雲・平らな海・とがった山）を、写実的な形に差し替える */
  const gC={},gk=(k,f)=>gC[k]||(gC[k]=f());const lm0={};K.upgrade=q=>{if(auto&&q.isMesh&&!q.userData.up){q.userData.up=1;for(const m of Array.isArray(q.material)?q.material:[q.material])if(m&&m.isMeshStandardMaterial&&!m.userData.pop&&!m.transparent&&!m.hasOwnProperty('onBeforeCompile')){pop(T,m,'none');m.needsUpdate=true}return}if(o.toon||!q.isMesh||q.userData.up)return;q.userData.up=1;const g=q.geometry,m=q.material,p=g.parameters||{};if(!m||Array.isArray(m)||!m.isMeshStandardMaterial||m.map||(o.glow||0)>=.55)return;const inst=q.isInstancedMesh,c=m.color,wh=Math.min(c.r,c.g,c.b)>.72,ro=m.roughness;
    if(/Icosahedron|Sphere/.test(g.type)&&wh&&ro===1&&(p.radius>=.8||q.scale.x>.8)){if(g.type[0]==='I')q.geometry=gk('c'+p.radius,()=>new T.SphereGeometry(p.radius*1.18,20,14));q.material=K.cloudMat();q.castShadow=q.receiveShadow=false;return}
    if(inst&&g.type==='IcosahedronGeometry'&&p.detail>=1&&ro>=.88){const hx=c.getHexString();if(wh&&hx!=='ffffff')return;q.geometry=gk('o'+p.radius,()=>K.leaf('oak',p.radius*1.1,0,20));q.material=lm0['o'+hx]||(lm0['o'+hx]=wh?K.leafMat('oak'):K.leafMat('oak','#'+hx));return}
    if(inst&&g.type==='ConeGeometry'&&ro>=.88&&p.radialSegments<=8){q.geometry=gk('p'+p.radius+p.height,()=>K.leaf('pine',p.radius*1.1,p.height*1.06,Math.max(3,Math.min(7,Math.round(p.height/p.radius*1.6)))));const hx=c.getHexString();q.material=lm0['p'+hx]||(lm0['p'+hx]=wh?K.leafMat('pine'):K.leafMat('pine','#'+hx));return}
    if(!inst&&g.type==='ConeGeometry'&&p.height>.5&&p.radialSegments<=9&&p.radialSegments>4&&ro>=.85){if(c.g>c.r*1.25&&c.g>c.b*1.2&&p.height<4){q.geometry=gk('q'+p.radius+p.height,()=>K.leaf('pine',p.radius*1.25,p.height*1.1,4));q.material=lm0[c.getHexString()]||(lm0[c.getHexString()]=K.leafMat('pine','#'+c.getHexString()));return}q.geometry=K.peak(p.radius*1.6,p.height,'#'+c.getHexString(),q.id,p.height>13?.7:2);q.material=photo(T,new T.MeshStandardMaterial({vertexColors:true,roughness:.95,fog:m.fog}),'rock',{obj:1,s:p.radius>5?9:2.5,amt:.8,nrm:1.2});return}
    if(!inst)wet(g,m)&&(m.needsUpdate=true)};
  const treeC={};K.tree=(x,z,s=1,c='#3f9b4b')=>{if(o.toon){const g=new T.Group(),m=treeC[c]||(treeC[c]=std(c,.9)),t=mesh(treeC.t||(treeC.t=new T.CylinderGeometry(.12,.2,1.2,8)),treeC.m||(treeC.m=std('#8a5a38',.9)));t.position.y=.5;g.add(t);for(const [dx,y,dz,r] of [[0,1.75,0,.86],[.5,1.35,.2,.56],[-.5,1.4,-.1,.58]]){const l=mesh(treeC.o||(treeC.o=new T.IcosahedronGeometry(1,3)),m);l.scale.setScalar(r);l.position.set(dx,y,dz);g.add(l)}g.rotation.y=(x*7.3+z*3.1)%6.28;g.scale.setScalar(s);g.position.set(x,0,z);S.add(g);return g}const g=new T.Group(),pine=/^#(cf|2f)/.test(c),t=mesh(treeC.t||(treeC.t=(()=>{const q=new T.CylinderGeometry(.085,.17,1.5,9,4),p=q.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i)+.75;p.setX(i,p.getX(i)*(1+.5*Math.max(0,.2-y)/.2)+Math.sin(y*3)*.03);p.setZ(i,p.getZ(i)*(1+.5*Math.max(0,.2-y)/.2))}q.computeVertexNormals();return q})()),treeC.m||(treeC.m=photo(T,new T.MeshStandardMaterial({color:'#6b5442',roughness:.95}),'bark',{obj:1,s:.8})));t.position.y=.75;g.add(t);const lm=treeC[c]||(treeC[c]=K.leafMat(pine?'pine':'oak',c));
    if(pine){const l=mesh(treeC.p||(treeC.p=K.leaf('pine',.95,2.7,6)),lm);l.position.y=1.75;g.add(l)}else for(const [i,[dx,y,dz,r]] of [[0,1.72,0,.86],[.45,1.32,.2,.6],[-.42,1.38,-.16,.62]].entries()){const l=mesh(treeC['o'+i]||(treeC['o'+i]=K.leaf('oak',r,0,i?20:34)),lm);l.position.set(dx,y,dz);g.add(l)}g.rotation.y=(x*7.3+z*3.1)%6.28;g.scale.setScalar(s);g.position.set(x,0,z);S.add(g);return g};
  /* 観客：人の形の列。rows=[[x0,z0,x1,z1,高さ],...] */
  K.crowd=(rows,n=22)=>{if(window.Human){const P=[];n=Math.round(n*1.25);for(const r of rows)for(let i=0;i<n;i++){const f=(i+.5+(Math.random()-.5)*.4)/n;P.push([r[0]+(r[2]-r[0])*f,r[4]-.35,r[1]+(r[3]-r[1])*f,0,.94+Math.random()*.14])}const F=window.Human.fans(K,P).U;let ex=0;K.ticks.push(dt=>{ex=Math.max(0,ex-dt);F.uEx.value+=((ex>0?1:.06)-F.uEx.value)*Math.min(1,dt*(ex>0?7:1.6))});return{update(dt,on){if(on)ex=Math.max(ex,.25)},cheer(t=2){ex=t}}}const cols=['#c2473d','#d3aa4c','#3a5f9f','#43805f','#7c5c94','#c67f4f','#e9e9e4','#2c3140','#9fb0c6'],sk=['#f0c8a0','#d9a87c','#a9744d','#f6d6b4','#6e4a33'],hr=['#1d1512','#3a261a','#6a4526','#0e0b0a','#b98a4a'];n=Math.round(n*1.25);const N=rows.length*n,mk=(g,m)=>{const im=new T.InstancedMesh(g,m,N);im.frustumCulled=false;S.add(im);return im};const tg=new T.CylinderGeometry(.27,.22,.62,8);tg.scale(1,1,.62);tg.translate(0,-.12,0);const hg=new T.SphereGeometry(.17,10,8);hg.scale(.9,1.12,1);hg.translate(0,.4,0);const rg=new T.SphereGeometry(.18,10,6,0,6.3,0,1.7);rg.scale(.95,1.1,1.05);rg.translate(0,.43,-.02);const ag=new T.BoxGeometry(.09,.46,.1);const L=[mk(tg,std('#fff',.85)),mk(hg,std('#fff',.7)),mk(rg,std('#fff',.8)),mk(ag,std('#fff',.85)),mk(ag,std('#fff',.85))];L[0].castShadow=true;const c=new T.Color(),B=[];rows.forEach((r,k)=>{for(let i=0;i<n;i++){const f=(i+.5+(Math.random()-.5)*.3)/n,j=k*n+i;B.push([r[0]+(r[2]-r[0])*f,r[4]+.3,r[1]+(r[3]-r[1])*f,Math.random()*6,.92+Math.random()*.2]);const cc=cols[Math.floor(Math.random()*cols.length)];L[0].setColorAt(j,c.set(cc));L[3].setColorAt(j,c);L[4].setColorAt(j,c);L[1].setColorAt(j,c.set(sk[Math.floor(Math.random()*5)]));L[2].setColorAt(j,c.set(hr[Math.floor(Math.random()*5)]))}});let ex=0,tt=0;const e1=new T.Euler(),q=new T.Quaternion(),a=new T.Vector3(),b=new T.Vector3();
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
  let sc0=0;K.render=dt=>{if(!W)return;if(sc0++%24===0)S.traverse(K.upgrade);for(const f of tick)f(dt);stepSparks(dt);
    for(let i=waves.length-1;i>=0;i--){const w=waves[i];w.t+=dt*2.6;const s=w.r*(1-Math.pow(1-Math.min(1,w.t),3))+.2;w.m.scale.set(s,s,s);w.m.material.opacity=Math.max(0,.85*(1-w.t));if(w.t>=1){S.remove(w.m);w.m.geometry.dispose();w.m.material.dispose();waves.splice(i,1)}}
    shake=Math.max(0,shake-dt*1.4);cam.position.copy(base);if(shake>0&&!K.calm){cam.position.x+=(Math.random()-.5)*shake;cam.position.y+=(Math.random()-.5)*shake}cam.lookAt(look);if(roll)cam.rotateZ(roll);
    WT.value=(WT.value+Math.min(.05,dt||.016))%600;if(dome){dome.visible=!S.background;const f=dome.material.uniforms.fg.value;if(S.fog){f.set(S.fog.color.r,S.fog.color.g,S.fog.color.b,.85)}else f.w=0}
    if(K.views){/* 画面を上下に分けて 2 人分を描く。views=[手前の人のカメラ, 奥の人のカメラ] */const h2=Math.floor(H/2);R.setScissorTest(true);K.views.forEach((f,i)=>{cam.aspect=W/h2;cam.updateProjectionMatrix();f(W,h2);const y=i?H-h2:0;R.setViewport(0,y,W,h2);R.setScissor(0,y,W,h2);R.render(S,cam)});R.setScissorTest(false);R.setViewport(0,0,W,H);if(dt>0)adapt();return}
    if(LV[q][1]&&POST)POST.render(S,cam,K.glow,q<1&&!o.noAO?(K.ao==null?.9:K.ao):0,K.aoR||.03);else R.render(S,cam);
    if(dt>0)adapt()};
  /* 空の指定があり、光る世界（宇宙・水中など）でなければ写真の空にする */
  if(!o.alpha&&o.env!==null){const k=o.env||(o.sky?K.guessSky(o.sky):null);if(k)K.env(k,(o.glow||0)>=.55&&!o.env?{keep:1,hemi:.8,sun:1}:{})}
  try{K.calm=matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){}
  return K}
window.Stage3D={make,supported(){try{const c=document.createElement('canvas');return !!(c.getContext('webgl2')||c.getContext('webgl'))}catch(e){return false}}};
})();
