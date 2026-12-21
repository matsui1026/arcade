/* Arcade 1 対 1 の直接対戦（打ち合い・投げ合い）用の通信。kit.js・net.js の後に読む。
   ホストもゲストも同じ形で、2 種類のものを送り合う。
    Link.send(m)   出来事（打った・投げた・点が入った など）。番号つきで送り、相手は順に 1 回ずつ受け取る。
    Link.live(o)   いまの様子（ラケットの位置など）。最新だけが届けばよいもの。
   遅れ対策：速い球は「次に打つ側（受ける側）」の端末だけで判定し、結果を出来事として送る。
   受ける側は届いた打球を自分の画面で最初から動かすので、通信の遅れがあっても打つタイミングはずれない。

   Link.init({game, title, options, onStart(info), onMsg(m, info), onPeers(info), onLobby(), onLeave()})
   Link.on   対戦中か / Link.me  0=ホスト 1=ゲスト / Link.names [ホスト, ゲスト] / Link.peer() 相手の最新の様子
   Link.rematch()  ホスト：同じ二人でもう一度 / Link.open() 部屋のシート
*/
(function(){
let cfg=null,info=null,g=0,seq=0,q=[],lv=null,seen=0,peerLive=null,timer=0,lastSent=0,running=false;
const L={get on(){return running},get me(){return info?Math.max(0,info.me):0},get host(){return !!(info&&info.host)},
  get names(){return info?info.seats.map(s=>s.n||'相手'):['','']},get info(){return info}};
window.Link=L;
function pkt(){return{g,q:q.slice(-16),l:lv}}
function flush(){timer=0;if(!running||!info)return;lastSent=Date.now();const p=pkt();if(info.host)Net.state(p);else Net.input(p)}
function soon(now){if(timer)return;const w=now?0:Math.max(0,45-(Date.now()-lastSent));timer=setTimeout(flush,w)}
function recv(p){if(!running||!p||typeof p!=='object'||p.g!==g)return;if(p.l!==undefined)peerLive=p.l;
  if(Array.isArray(p.q))for(const e of p.q){if(Array.isArray(e)&&typeof e[0]==='number'&&e[0]>seen){seen=e[0];try{cfg.onMsg&&cfg.onMsg(e[1],info)}catch(x){console.error(x)}}}}
function poll(){if(running&&info&&info.host){const ins=Net.inputs();recv(ins[1])}}
setInterval(poll,25);
L.send=m=>{if(!running)return;q.push([++seq,m]);if(q.length>32)q.splice(0,q.length-32);soon(true)};
L.live=o=>{if(!running)return;lv=o;soon(false)};
L.peer=()=>peerLive;
L.rematch=()=>{try{Net.rematch()}catch(e){}};
L.open=()=>Net.open();
L.init=o=>{cfg=o;
  Net.init({game:o.game,title:o.title,min:2,max:2,mode:'live',options:o.options||[],
    onStart(i){info=i;g=i.g;seq=0;q=[];lv=null;seen=0;peerLive=null;running=true;try{cfg.onStart&&cfg.onStart(i)}catch(e){console.error(e)}soon(true)},
    onState(s,i){info=i;recv(s)},
    onPeers(i){info=i;try{cfg.onPeers&&cfg.onPeers(i)}catch(e){console.error(e)}},
    onLobby(){running=false;try{cfg.onLobby&&cfg.onLobby()}catch(e){console.error(e)}},
    onLeave(){running=false;info=null;try{cfg.onLeave&&cfg.onLeave()}catch(e){console.error(e)}}})};
})();
