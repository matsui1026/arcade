// 対戦 11 本：開始 → 4 秒後の画面。引数: outdir ids [local]
const {chromium}=require('playwright');const fs=require('fs');const D='/home/user/matsui1026/arcade/games/',O=process.argv[2];fs.mkdirSync(O,{recursive:true});
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const g=process.argv[3].split(',');const loc=process.argv[4]==='local';
await Promise.all([0,1,2].map(async k=>{for(let i=k;i<g.length;i+=3){const p=await b.newPage({viewport:{width:390,height:844}});const seen=new Set();const say=t=>{if(!seen.has(t)){seen.add(t);console.log(g[i],t.slice(0,300))}};
p.on('pageerror',e=>say(e.stack||e.message));p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU stall|GL Driver/.test(m.text()))say(m.text())});
await p.addInitScript(([l,id])=>{if(l)localStorage.setItem('arcade-'+id+'-way','local');const s=setInterval(()=>{window.Stage3D&&clearInterval(s)},10)},[loc,g[i]]);
await p.goto('file://'+D+g[i]+'.html');await p.waitForTimeout(500);const go=await p.$('#kit-sh-go');await go.click();await p.waitForTimeout(+process.env.W||6500);
const x=await (await p.$('.board')).boundingBox();await p.mouse.move(x.x+x.width*.5,x.y+x.height*.7);await p.mouse.down();await p.mouse.move(x.x+x.width*.6,x.y+x.height*.62,{steps:3});await p.waitForTimeout(500);
await p.screenshot({path:O+'/'+g[i]+'.png'});await p.close()}}));await b.close()})();
