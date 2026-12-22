/* Arcade 同時プレイの通信（GitHub Pages 版）。net.js が必要になったときに読み込む。
   PeerJS（WebRTC）で端末どうしを直接つなぐ。つなぐ相手を探す手伝い（シグナリング）だけ
   PeerJS の公開サーバー（0.peerjs.com）を使う。アカウントや鍵は要らない。
   部屋ごとに 1 台が「まとめ役（hub）」になり、決まった ID（ID_PREFIX + 部屋名）を名乗る。
   ほかの端末はまとめ役につなぎ、まとめ役が全員の presence（いまの状態）を配る。
   まとめ役が抜けたら、残った人のうち一番早く入った人が同じ ID を名乗り直して引き継ぐ。

   API（Claude の room capability と同じ形。net.js はこれだけを使う）
     ArcRoom.join(name, {create}) -> Promise<room>   create:false でまだ誰もいなければ code:'not_found' で失敗
     ArcRoom.onPeers(cb) / ArcRoom.presence(v)        ロビー（募集中の部屋の一覧）。この版では何もしない
     room.presence(patch) -> Promise                  自分の presence に patch を重ねて全員に配る（値 null はキーを消す）
     room.peers() -> [{peer, presence, sameTab}]      自分も含む（自分は sameTab:true）
     room.onPeers(cb, onError) / room.onConnection(cb(on)) / room.connected() / room.leave()
*/
(function(){
'use strict';
const ID_PREFIX='mx1026-arcade-';
const PING_MS=2000, LOST_MS=9000, CONNECT_MS=9000, MIGRATE_STEP_MS=1200, MIGRATE_GIVEUP_MS=60000;
const now=()=>Date.now();

function peerOpts(){
  const o=typeof window!=='undefined'&&window.__arcPeer;/* 開発用：手元のシグナリングサーバーで試す */
  return Object.assign({debug:0,config:{iceServers:[
    {urls:'stun:stun.l.google.com:19302'},
    {urls:'stun:stun1.l.google.com:19302'},
    {urls:'stun:stun.cloudflare.com:3478'},
    /* 直接つながらない回線のための中継（PeerJS が公開しているもの） */
    {urls:['turn:eu-0.turn.peerjs.com:3478','turn:us-0.turn.peerjs.com:3478'],username:'peerjs',credential:'peerjsp'}
  ]}},o||{});
}
/* PeerJS の ID は英数字と、間にはさむ - _ だけ */
function hubIdOf(name){
  const s=String(name||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,48);
  return ID_PREFIX+s;
}
function err(code,msg){const e=new Error(msg||code);e.code=code;return e}
function merge(base,patch){
  const o=Object.assign({},base||{});
  if(patch&&typeof patch==='object')for(const k in patch){if(patch[k]===null||patch[k]===undefined)delete o[k];else o[k]=patch[k]}
  return o;
}
function safe(fn){return function(){try{return fn.apply(this,arguments)}catch(e){console.error(e)}}}
function Lib(){return (typeof window!=='undefined'&&window.Peer)||null}

function makeRoom(name,opts){
  const hubId=hubIdOf(name);
  const create=!!(opts&&opts.create);
  const j=now();
  let mode='init';           /* 'hub' | 'client' | 'dead' */
  let peer=null;              /* 自分の Peer */
  let myPeerId='';
  let mine={};                /* 自分の presence */
  let remote=new Map();       /* peerId -> {presence, j} （自分以外） */
  /* hub だけが使う */
  const conns=new Map();      /* peerId -> {conn, seen} */
  /* client だけが使う */
  let hubConn=null, hubSeen=0;
  let isConn=false, closed=false, migrating=0, migrateStart=0;
  const peerCbs=[], errCbs=[], connCbs=[];
  let pingT=0, notifyT=0;

  const emitPeers=()=>{if(notifyT)return;notifyT=setTimeout(()=>{notifyT=0;for(const f of peerCbs)safe(f)()},0)};
  const setConn=v=>{if(isConn===v)return;isConn=v;for(const f of connCbs)safe(f)(v)};
  const fatal=e=>{if(closed)return;for(const f of errCbs)safe(f)(e);api.leave()};

  /* ---------- hub ---------- */
  function hubSend(conn,msg){try{if(conn.open)conn.send(msg)}catch(e){}}
  function hubBroadcast(msg,except){for(const [id,c] of conns)if(id!==except)hubSend(c.conn,msg)}
  function hubSnapshot(){
    const list=[{peer:myPeerId,j,presence:mine}];
    for(const [id,r] of remote)list.push({peer:id,j:r.j,presence:r.presence});
    return {t:'all',d:list};
  }
  function hubDrop(id){
    const c=conns.get(id);if(c){conns.delete(id);try{c.conn.close()}catch(e){}}
    if(remote.delete(id)){hubBroadcast({t:'x',peer:id});emitPeers()}
  }
  function hubAccept(conn){
    const id=conn.peer;
    conn.on('open',safe(()=>{conns.set(id,{conn,seen:now()});hubSend(conn,hubSnapshot())}));
    conn.on('data',safe(m=>{
      const c=conns.get(id);if(c)c.seen=now();
      if(!m||typeof m!=='object')return;
      if(m.t==='hi'){const r=remote.get(id)||{presence:{},j:+m.j||now()};r.j=+m.j||r.j;r.presence=merge(r.presence,m.d);remote.set(id,r);
        hubBroadcast({t:'u',peer:id,j:r.j,presence:r.presence},id);emitPeers();return}
      if(m.t==='p'){const r=remote.get(id)||{presence:{},j:now()};r.presence=merge(r.presence,m.d);remote.set(id,r);
        hubBroadcast({t:'u',peer:id,j:r.j,presence:r.presence},id);emitPeers();return}
      if(m.t==='bye'){hubDrop(id);return}
    }));
    conn.on('close',safe(()=>hubDrop(id)));
    conn.on('error',safe(()=>hubDrop(id)));
  }
  function becomeHub(p){
    mode='hub';peer=p;myPeerId=p.id;migrating=0;hubConn=null;
    p.on('connection',safe(hubAccept));
    p.on('disconnected',safe(()=>{if(!closed&&!p.destroyed){try{p.reconnect()}catch(e){}}}));
    /* 引き継いだときは、前から知っている人を残しておく（つなぎ直してくれば上書きされる） */
    setConn(true);emitPeers();
    hubBroadcast(hubSnapshot());
    /* しばらくしてもつなぎ直してこない人は、もう抜けたものとして消す */
    setTimeout(safe(()=>{if(closed||mode!=='hub'||peer!==p)return;
      for(const id of [...remote.keys()])if(!conns.has(id)){remote.delete(id);hubBroadcast({t:'x',peer:id});emitPeers()}}),LOST_MS+4000);
  }

  /* ---------- client ---------- */
  function clientAttach(conn){
    hubConn=conn;
    conn.on('open',safe(()=>{if(hubConn!==conn)return;hubSeen=now();migrating=0;
      conn.send({t:'hi',j,d:mine});setConn(true)}));
    conn.on('data',safe(m=>{if(hubConn!==conn||!m||typeof m!=='object')return;hubSeen=now();
      if(m.t==='all'&&Array.isArray(m.d)){remote=new Map();for(const e of m.d){if(!e||e.peer===myPeerId)continue;remote.set(e.peer,{presence:e.presence||{},j:+e.j||0})}emitPeers();return}
      if(m.t==='u'&&m.peer&&m.peer!==myPeerId){remote.set(m.peer,{presence:m.presence||{},j:+m.j||0});emitPeers();return}
      if(m.t==='x'&&m.peer){if(remote.delete(m.peer))emitPeers();return}
      if(m.t==='bye'){lostHub(m.peer||conn.peer);return}
    }));
    conn.on('close',safe(()=>{if(hubConn===conn)lostHub(conn.peer)}));
    conn.on('error',safe(()=>{if(hubConn===conn)lostHub(conn.peer)}));
  }
  /* まとめ役が抜けた：残った人のうち入った順で順番に名乗り出る */
  function lostHub(oldHubPeer){
    if(closed||mode!=='client')return;
    const c=hubConn;hubConn=null;try{c&&c.close()}catch(e){}
    setConn(false);
    if(oldHubPeer&&remote.delete(oldHubPeer))emitPeers();
    if(!migrating){migrating=1;migrateStart=now()}
    const order=[{peer:myPeerId,j}].concat([...remote].map(([id,r])=>({peer:id,j:r.j}))).sort((a,b)=>a.j-b.j||(a.peer<b.peer?-1:1));
    const rank=Math.max(0,order.findIndex(x=>x.peer===myPeerId));
    setTimeout(()=>migrateTry(rank),rank*MIGRATE_STEP_MS+Math.random()*300);
  }
  function migrateTry(rank){
    if(closed||mode!=='client'||hubConn&&hubConn.open)return;
    if(now()-migrateStart>MIGRATE_GIVEUP_MS){fatal(err('lost','部屋との接続が切れました'));return}
    if(rank===0){
      /* 一番手：まとめ役の ID を名乗る。取れなければ（もう誰かが名乗った／古い ID がまだ残る）つなぎにいく */
      claimHub().then(p=>{
        if(closed){try{p.destroy()}catch(e){}return}
        const old=peer;becomeHub(p);try{old&&old!==p&&old.destroy()}catch(e){}
      },()=>{connectHub().catch(()=>setTimeout(()=>migrateTry(0),1500))});
    }else{
      connectHub().catch(()=>setTimeout(()=>migrateTry(Math.max(0,rank-1)),MIGRATE_STEP_MS));
    }
  }
  /* 今の Peer からまとめ役へつなぐ。CONNECT_MS で開かなければ失敗 */
  function connectHub(){
    return new Promise((res,rej)=>{
      if(!peer||peer.destroyed||closed){rej(err('closed'));return}
      let done=false;
      const conn=peer.connect(hubId,{reliable:true});
      if(!conn){rej(err('connect'));return}
      const fin=(ok,e)=>{if(done)return;done=true;clearTimeout(t);peer.off&&peer.off('error',onErr);ok?res(conn):(rej(e||err('connect')),hubConn===conn&&(hubConn=null),setTimeout(()=>{try{conn.close()}catch(x){}},0))};
      const onErr=e=>{if(e&&e.type==='peer-unavailable')fin(false,err('not_found','その部屋は見つかりませんでした'))};
      peer.on('error',onErr);
      const t=setTimeout(()=>fin(false,err('timeout','部屋につながりませんでした')),CONNECT_MS);
      conn.on('open',()=>fin(true));
      clientAttach(conn);
    });
  }
  /* まとめ役の ID で新しい Peer を開く */
  function claimHub(){
    return new Promise((res,rej)=>{
      const P=Lib();if(!P){rej(err('nolib'));return}
      let p;try{p=new P(hubId,peerOpts())}catch(e){rej(err('nolib'));return}
      let done=false;
      const t=setTimeout(()=>{if(!done){done=true;try{p.destroy()}catch(e){}rej(err('timeout'))}},CONNECT_MS);
      p.on('open',()=>{if(done)return;done=true;clearTimeout(t);res(p)});
      p.on('error',e=>{if(done)return;done=true;clearTimeout(t);try{p.destroy()}catch(x){}rej(err(e&&e.type==='unavailable-id'?'taken':'peer',e&&e.type))});
    });
  }
  /* 番号なしの Peer を開く（client として使う） */
  function openPlain(){
    return new Promise((res,rej)=>{
      const P=Lib();if(!P){rej(err('nolib','通信の部品を読み込めませんでした'));return}
      let p;try{p=new P(peerOpts())}catch(e){rej(err('nolib'));return}
      let done=false;
      const t=setTimeout(()=>{if(!done){done=true;try{p.destroy()}catch(e){}rej(err('server','つなぐためのサーバーに届きませんでした'))}},CONNECT_MS+3000);
      p.on('open',()=>{if(done)return;done=true;clearTimeout(t);res(p)});
      p.on('error',e=>{if(done)return;done=true;clearTimeout(t);try{p.destroy()}catch(x){}rej(err('server',(e&&e.type)||'server'))});
      p.on('disconnected',safe(()=>{if(!closed&&!p.destroyed){try{p.reconnect()}catch(e){}}}));
    });
  }
  function startPing(){
    pingT=setInterval(safe(()=>{
      if(closed)return;const t=now();
      if(mode==='hub'){for(const [id,c] of conns){if(t-c.seen>LOST_MS)hubDrop(id);else hubSend(c.conn,{t:'k'})}}
      else if(mode==='client'&&hubConn&&hubConn.open){if(t-hubSeen>LOST_MS)lostHub(hubConn.peer);else{try{hubConn.send({t:'k'})}catch(e){}}}
    }),PING_MS);
  }

  const api={
    presence(patch){
      if(closed)return Promise.reject(err('closed'));
      mine=merge(mine,patch);
      if(mode==='hub'){hubBroadcast({t:'u',peer:myPeerId,j,presence:mine});emitPeers()}
      else if(mode==='client'&&hubConn&&hubConn.open){try{hubConn.send({t:'p',d:patch})}catch(e){}emitPeers()}
      else emitPeers();
      return Promise.resolve();
    },
    peers(){
      const out=[{peer:myPeerId||'me',presence:mine,sameTab:true}];
      for(const [id,r] of remote)out.push({peer:id,presence:r.presence,sameTab:false});
      return out;
    },
    onPeers(cb,onErr){if(typeof cb==='function')peerCbs.push(cb);if(typeof onErr==='function')errCbs.push(onErr)},
    onConnection(cb){if(typeof cb==='function')connCbs.push(cb)},
    connected(){return isConn},
    get isHub(){return mode==='hub'},
    leave(){
      if(closed)return;closed=true;clearInterval(pingT);
      const bye={t:'bye',peer:myPeerId};
      try{if(mode==='hub')hubBroadcast(bye);else if(hubConn&&hubConn.open)hubConn.send(bye)}catch(e){}
      mode='dead';setConn(false);
      const p=peer;setTimeout(()=>{try{p&&p.destroy()}catch(e){}},150);
    }
  };

  const ready=(async()=>{
    if(create){
      try{const p=await claimHub();becomeHub(p);startPing();return api}
      catch(e){if(e.code!=='taken')throw e}
      /* 同じ部屋名がもう使われていた：そこに入る */
    }
    const p=await openPlain();
    if(closed){try{p.destroy()}catch(e){}throw err('closed')}
    peer=p;myPeerId=p.id;mode='client';
    try{await connectHub()}catch(e){try{p.destroy()}catch(x){}mode='dead';throw e}
    startPing();return api;
  })();
  return ready;
}

/* ロビー：PeerJS の公開サーバーでは部屋の一覧を出せないので、何もしない */
const lobby={
  onPeers(){},
  presence(){return Promise.resolve()},
  join(name,opts){return makeRoom(name,opts)},
  _hubIdOf:hubIdOf
};
window.ArcRoom=lobby;
})();
