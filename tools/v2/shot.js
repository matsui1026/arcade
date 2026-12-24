/* node shot.js id t1,t2,.. [seat=both] [solo]  : CPU どうしを早送りして、その秒の画面を撮る */
const {chromium}=require('playwright');const [,,id,ts,op='']=process.argv;(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage({viewport:{width:390,height:760}});p.on('pageerror',e=>console.log('ERR',e.stack.slice(0,400)));p.on('console',m=>/error|warn/.test(m.type())&&!/GL Driver|CONTEXT/.test(m.text())&&console.log(m.text().slice(0,400)));
await p.goto('http://localhost:8123/arcade/games/'+id+'.html');await p.waitForTimeout(700);const vs=await p.evaluate(()=>!!window.Versus);
const T=ts.split(',').map(Number);let k=0;
if(vs){await p.evaluate(([id,op])=>{const o=window['__'+id];o.start();const S=o.S;S.ph='play';window.__o=o;window.__t=0;if(op)eval(op);window.__adv=t=>{const S=o.S,G=o.G;while(window.__t<t&&!G.result(S)){G.step(S,S.p.map((_,i)=>G.cpu(S,i,1,Math.random)),1/60,n=>{G.on3d&&G.on3d[n]&&0});window.__t+=1/60}S.ph='wait'}},[id,op])}
else await p.evaluate(()=>{World.go(0);window.__t=0;window.__adv=t=>{const g=World.g;while(window.__t<t){g.dbg&&g.dbg.auto&&g.dbg.auto();g.step(1/60);if((window.__t*60|0)%4===0)g.frame&&g.frame(1/15,true);window.__t+=1/60}}});
for(const t of T){await p.evaluate(t=>window.__adv(t-.25),t);if(vs)await p.evaluate(()=>{window.__o.S.ph='wait'});
 /* 見た目を追いつかせるため、最後の少しは実時間で */await p.evaluate(async t=>{for(let i=0;i<5;i++){window.__adv(t-.25+(i+1)*.05);await new Promise(r=>setTimeout(r,70))}},t);await p.waitForTimeout(+(process.env.W||500));await (await p.$('.board')).screenshot({path:'s_'+id+(k++)+'.png'})}
console.log(await p.evaluate(()=>window.__o?JSON.stringify(window.__o.S).slice(0,300):''));await b.close();
require('child_process').execSync(`python3 -c "
from PIL import Image
L=[Image.open('s_${id}%d.png'%i) for i in range(${T.length})];w=sum(x.width for x in L);W=Image.new('RGB',(w,L[0].height));x=0
for i in L: W.paste(i,(x,0));x+=i.width
W.save('s_${id}.png')"`)})()
