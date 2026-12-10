/* ---------- Стакан і стрічка угод (v51): чиста логіка без мережі й DOM ----------
   Повідомлення Bybit V5 (публічний WebSocket): orderbook.<глибина>.<символ> — snapshot / delta (обсяг "0" — рівень зник;
   u = 1 — повний знімок після перезапуску сервісу біржі), publicTrade.<символ> — угоди {T, S: Buy | Sell, v, p}.
   Ціни й обсяги — числа; рівні зберігаються в Map, відсортований вигляд будує obView. */
function obNew(){return{b:new Map(),a:new Map(),u:0,seq:0,t:0}}
function obApply(B,m){const d=m&&m.data;if(!d)return B;const snap=m.type==='snapshot'||d.u===1;if(snap){B.b.clear();B.a.clear()}
for(const [s,L] of [['b',d.b],['a',d.a]])for(const [p,v] of L||[]){const px=+p,q=+v;if(!(px>0))continue;if(q>0)B[s].set(px,q);else B[s].delete(px)}
B.u=d.u||0;B.seq=d.seq||0;B.t=m.cts||m.ts||0;return B}
/* n кращих рівнів з кожного боку: bids — за спаданням ціни, asks — за зростанням; mid, спред (частка) */
function obView(B,n=20){const bids=[...B.b].sort((x,y)=>y[0]-x[0]).slice(0,n),asks=[...B.a].sort((x,y)=>x[0]-y[0]).slice(0,n),bb=bids[0]?bids[0][0]:0,ba=asks[0]?asks[0][0]:0;
return{bids,asks,bb,ba,mid:bb&&ba?(bb+ba)/2:bb||ba,spr:bb&&ba?(ba-bb)/((bb+ba)/2):0}}
const obMed=a=>{const s=a.filter(x=>x>0).sort((x,y)=>x-y);return s.length?s[s.length>>1]:0};
/* стіни: рівні, обсяг яких ≥ k × медіани видимих рівнів (обох боків) */
function obWalls(V,k=5){const m=obMed([...V.bids,...V.asks].map(x=>x[1]));if(!(m>0))return{m:0,b:[],a:[]};const w=L=>L.filter(x=>x[1]>=k*m).map(x=>({p:x[0],v:x[1],x:x[1]/m}));return{m,b:w(V.bids),a:w(V.asks)}}
/* перекіс стакана в межах pct від середини: (покупці − продавці) / сума, −1…1 */
function obImb(V,pct=.005){if(!(V.mid>0))return 0;const lo=V.mid*(1-pct),hi=V.mid*(1+pct);let b=0,a=0;for(const [p,v] of V.bids)if(p>=lo)b+=v;for(const [p,v] of V.asks)if(p<=hi)a+=v;return b+a>0?(b-a)/(b+a):0}
/* стрічка: останні max угод (нові спереду); дельта за вікно ms — агресивні покупки мінус продажі (у базовій монеті й частка обсягу) */
function tpAdd(T,list,max=300){for(const x of list||[]){const v=+x.v,p=+x.p;if(!(v>0&&p>0))continue;T.unshift({t:+x.T||0,s:x.S==='Sell'?-1:1,v,p})}if(T.length>max)T.length=max;return T}
function tpDelta(T,now,ms){let b=0,s=0;for(const x of T){if(now-x.t>ms)break;if(x.s>0)b+=x.v;else s+=x.v}return{d:b-s,v:b+s,r:b+s>0?(b-s)/(b+s):0}}
/* великі угоди: обсяг ≥ k × медіани угод у стрічці */
function tpBig(T,k=5){const m=obMed(T.map(x=>x.v));return m>0?T.filter(x=>x.v>=k*m):[]}
