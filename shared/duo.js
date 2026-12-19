/* Arcade 既存ゲームの「みんなで」（live モード）用の小さな道具。net.js の後に読む。
   ホストが試合を動かして状態を送り、ほかの人は届いた状態を少し遅らせてなめらかに描く。
   Duo.pack(s)      送る前に小数を丸める
   Duo.buffer()     {push(s), get(), clear(), last()}  get() は 110ms 前の時点を前後の状態から補間して返す
   Duo.lerp(a,b,k)  数どうしを補間（整数どうし・大きく飛んだ値は新しい方）
*/
(function(){
const r3=v=>Math.round(v*1000)/1000;
function pack(o){if(typeof o==='number')return Number.isInteger(o)?o:r3(o);if(Array.isArray(o))return o.map(pack);if(o&&typeof o==='object'){const r={};for(const k in o)r[k]=pack(o[k]);return r}return o}
function lerp(a,b,k){
  if(typeof a==='number'&&typeof b==='number'){if(Number.isInteger(a)&&Number.isInteger(b))return b;if(Math.abs(b-a)>.3)return b;return a+(b-a)*k}
  if(Array.isArray(a)&&Array.isArray(b)){if(a.length!==b.length)return b;return b.map((v,i)=>lerp(a[i],v,k))}
  if(a&&b&&typeof a==='object'&&typeof b==='object'){const r={};for(const k2 in b)r[k2]=(k2 in a)?lerp(a[k2],b[k2],k):b[k2];return r}
  return b}
function buffer(delay){const D=delay||110;const b=[];
  return{push(s){b.push({t:performance.now(),s});if(b.length>6)b.shift()},clear(){b.length=0},last(){return b.length?b[b.length-1].s:null},
    get(){if(!b.length)return null;const t=performance.now()-D;let i=b.length-1;while(i>0&&b[i-1].t>t)i--;
      if(i===0||b[i].t<=t)return b[b.length-1].s;const x=b[i-1],y=b[i];if(x.s.g!==y.s.g)return y.s;
      const k=Math.max(0,Math.min(1,(t-x.t)/((y.t-x.t)||1)));return lerp(x.s,y.s,k)}}}
window.Duo={pack,lerp,buffer};
})();
