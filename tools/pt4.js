const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const {PeerServer}=require('./npm/node_modules/peer');
const ROOT='/home/user/matsui1026/arcade';const T={html:'text/html',js:'text/javascript',css:'text/css',jpg:'image/jpeg'};
http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':T[f.split('.').pop()]||'text/plain'});r.end(d)})}).listen(8125);
PeerServer({port:9125,host:'0.0.0.0',path:'/'});
const U='http://localhost:8125/';const t0=Date.now(),log=(...a)=>console.log(((Date.now()-t0)/1000).toFixed(1),...a);
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-features=WebRtcHideLocalIpsWithMdns']});
const mk=async(n)=>{const c=await b.newContext({viewport:{width:390,height:844}});await c.addInitScript(n=>{window.__arcPeer={host:'localhost',port:9125,path:'/',secure:false,config:{iceServers:[]}};if(!localStorage.getItem('arcnet-nick'))localStorage.setItem('arcnet-nick',n)},n);const p=await c.newPage();p.on('pageerror',e=>log('ERR',n,(e.stack||e.message).slice(0,400)));p.on('console',m=>{if(m.type()==='error'&&!/404|favicon/.test(m.text()))log('CON',n,m.text().slice(0,300))});return p};
const fr=p=>p.frames().find(f=>/games\//.test(f.url()));const st=async p=>{const f=fr(p);if(!f)return 'hub';return f.evaluate(()=>({g:location.pathname.split('/').pop(),on:Net.on,me:Net.info&&Net.info.me,n:Net.info&&Net.info.n,bar:document.querySelector('#netBar')&&document.querySelector('#netBar').innerText.replace(/\s+/g,' '),stats:document.querySelector('.stats').innerText.replace(/\s+/g,' ')})).catch(e=>'x')};
const until=async(f,ms=15000)=>{const e=Date.now()+ms;while(Date.now()<e){if(await f())return true;await new Promise(r=>setTimeout(r,200))}return false};
const mode=process.argv[2];
const A=await mk('あおい'),B=await mk('みどり');
if(mode==='party'){
 await A.goto(U);await A.click('#partyBtn');await A.screenshot({path:'pt0.png'});await A.click('[data-p=create]');await A.waitForSelector('.pt-code');const code=(await A.innerText('.pt-code')).trim();log('code',code);
 const C=await mk('そら');await B.goto(U+'#join='+code);await C.goto(U);await C.click('#partyBtn');await C.fill('#ptCode',code);await C.click('[data-p=join]');
 log('3人',await until(async()=>(await A.locator('.pt-mem div').count())===3));await A.waitForTimeout(500);await A.screenshot({path:'pt1.png'});
 await B.click('[data-p=game][data-v=grab]');log('全員開始',await until(async()=>{const s=await Promise.all([A,B,C].map(st));return s.every(x=>x.on)}));log(JSON.stringify(await Promise.all([A,B,C].map(st))));
 await A.waitForTimeout(6000);const pos=()=>Promise.all([A,B].map(p=>fr(p).evaluate(()=>document.querySelector('.stats').innerText.replace(/\s+/g,' '))));
 const x=await (await fr(B).$('.board')).boundingBox();await B.mouse.move(x.x+150,x.y+300);await B.mouse.down();await B.mouse.move(x.x+190,x.y+260,{steps:4});await B.waitForTimeout(3500);await B.mouse.move(x.x+110,x.y+300,{steps:4});await B.waitForTimeout(2500);await B.mouse.up();log(await pos());await B.screenshot({path:'pt2.png'});await C.screenshot({path:'pt3.png'});
 await fr(A).evaluate(()=>Net.change());log('全員ホームへ',await until(async()=>[A,B,C].every(p=>!fr(p))||false,6000));
 await A.click('[data-p=game][data-v=five]');log('五目(2人用に3人)',await until(async()=>(await Promise.all([A,B,C].map(st))).every(x=>x.on)));log(JSON.stringify(await Promise.all([A,B,C].map(st))));
 await A.close();log('ホスト退出後',await until(async()=>(await B.evaluate(()=>ArcParty.isHost))||(await C.evaluate(()=>ArcParty.isHost)),20000));log(await B.evaluate(()=>ArcParty.count),await C.evaluate(()=>ArcParty.count));
}else{
 await A.goto(U);await A.click('#partyBtn');await A.click('[data-p=match]');await A.waitForSelector('text=相手をさがしています');await A.waitForTimeout(1200);await A.screenshot({path:'qm1.png'});await A.click('[data-p=solo]');await A.waitForTimeout(800);log('練習',JSON.stringify(await st(A)));
 await B.goto(U);await B.click('#partyBtn');await B.click('[data-p=match]');await B.waitForTimeout(2500);await B.screenshot({path:'qm2.png'});log('成立',await until(async()=>(await Promise.all([A,B].map(st))).every(x=>x&&x.on)));await A.waitForTimeout(1500);log(JSON.stringify(await Promise.all([A,B].map(st))));await A.screenshot({path:'qm3.png'});
 // 1 対 1 のリンク型とスコア型
 for(const g of (process.argv[3]||'').split(',')){await fr(A).evaluate(()=>Net.change());await until(async()=>!fr(A)&&!fr(B),6000);await A.waitForTimeout(700);await A.click('[data-p=game][data-v='+g+']');log(g,await until(async()=>(await Promise.all([A,B].map(st))).every(x=>x&&x.on)),JSON.stringify(await st(B)))}
}
await b.close();process.exit(0)})().catch(e=>{console.log('FAIL',e.message.slice(0,600));process.exit(1)});
