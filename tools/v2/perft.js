const s=require('fs').readFileSync('src/gambit.js','utf8');const i=s.indexOf('const ENG='),j=s.indexOf('const E=ENG()');const E=eval(s.slice(i,j)+';ENG()');
const P=(p,d)=>{if(!d)return 1;let n=0;for(const m of E.legal(p)){const u=E.mk(p,m);n+=P(p,d-1);E.un(p,u)}return n};console.log([1,2,3,4].map(d=>P(E.init(),d)).join(' '),'(20 400 8902 197281)');
const fen=(f,t,cr)=>{const b=[];for(const c of f)if(c==='/')continue;else if(/\d/.test(c))for(let k=0;k<+c;k++)b.push(0);else{const v=' pnbrqk'.indexOf(c.toLowerCase());b.push(c===c.toLowerCase()?-v:v)}return{b,t,cr,ep:-1,h:0}};const K=fen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R',0,15);console.log([1,2,3].map(d=>P(K,d)).join(' '),'(48 2039 97862)');
const Q=fen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8',0,0);console.log([1,2,3,4].map(d=>P(Q,d)).join(' '),'(14 191 2812 43238)');
const m=fen('6k1/5ppp/8/8/8/8/5PPP/3R2K1',0,0);const t=Date.now(),x=E.think(m,{d:5,ms:1000,noise:1});console.log('詰み',x&63,x>>6&63,Date.now()-t+'ms');
