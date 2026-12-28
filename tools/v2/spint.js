// 本物のタッチで卓球。0.25 秒おくれて輪の所へ指を運び、来たら前へはらう
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',(e.message+' '+e.stack).slice(0,400)));await p.goto('http://localhost:8123/arcade/games/spin.html');await p.waitForTimeout(900);await p.click('#kit-sh-go');const cd=await c.newCDPSession(p);await p.waitForFunction(()=>window.__spin.S&&window.__spin.S.ph==='play',null,{timeout:40000});const bb=await (await p.$('.board')).boundingBox();
const T=(type,x,y)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x:bb.x+bb.width*x,y:bb.y+bb.height*y,id:0}]});const get=()=>p.evaluate(()=>{const S=__spin.S;if(window.__spin.end){}return S&&{st:S.st,to:S.to,srv:S.srv,t:S.t,gx:S.gx,gt:S.gt,r:S.rally,pt:S.pt.join('-'),msg:S.msg,rx:S.p[0].rx,rz:S.p[0].rz,last:S.last,gi:S.gi,b:S.b}});
let x=.5,y=.84,dn=0,ns=0,hits=0,lr=0,out=[];const t0=Date.now();while(Date.now()-t0<42000){const s=await get();if(!s)break;if(!dn){await T('touchStart',x,y);dn=1}
 if(s.r!==lr){if(s.last===0&&s.r>1)hits++;lr=s.r}
 let tx=.5,ty=.84;if(s.st==='serve'&&s.srv===0&&s.t>.9)ty=.6;else if(s.st==='rally'&&s.to===0&&s.gi>12&&s.gt>0){tx=.5+s.gx/1.78;if(s.gt<.16)ty=.62}
 x+=Math.max(-.12,Math.min(.12,tx-x));y+=Math.max(-.1,Math.min(.1,ty-y));await T('touchMove',x,y);
 if(ns<3&&s.st==='rally'&&s.to===0&&s.gt>0&&s.gt<[.5,.25,.12][ns]){await p.screenshot({path:'sp'+ns+'.png'});ns++}
 await p.waitForTimeout(15)}
console.log('打ち返した',hits,JSON.stringify(await get()));await b.close()})()
