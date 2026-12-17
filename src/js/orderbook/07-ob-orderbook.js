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
/* ---------- Скальп-бот (v52): рішення про вхід за стаканом і стрічкою ----------
   S — знімок ринку {mid, d1 (дельта 1 хв, −1…1), v1 (обсяг угод за 1 хв), im (перекіс ±0,5 %), wb/wa (найближча стіна покупців / продавців,
   відстань від ціни у частках, 0 — немає)}; c — налаштування; st — стан {pos, last, n:[часи входів], day, dl (збиток за добу), ls (поспіль збиткових)}.
   Long: покупці агресивні (d1 ≥ c.dt), у стакані перевага покупців (im ≥ c.it), а якщо c.ww — стіна покупців не далі c.ww нижче ціни. Short — дзеркально.
   Блоки: позиція вже є, пауза після угоди c.cd с, більше c.mh входів за годину, збиток за добу ≥ c.ml, c.mls збиткових поспіль. */
function scBlock(c,st,now){if(st.pos)return'позиція відкрита';if(now-(st.last||0)<(c.cd||60)*1e3)return'пауза після угоди';
const h=(st.n||[]).filter(t=>now-t<36e5).length;if(c.mh>0&&h>=c.mh)return'ліміт угод за годину';if(c.ml>0&&(st.dl||0)>=c.ml)return'ліміт збитку за добу';if(c.mls>0&&(st.ls||0)>=c.mls)return'збиткові угоди поспіль';return''}
function scDecide(c,S,st,now){const b=scBlock(c,st,now);if(b)return{d:0,why:b};if(!(S.mid>0)||!(S.v1>0))return{d:0,why:'мало даних'};
const L=c.dir!==-1&&S.d1>=c.dt&&S.im>=c.it&&(!c.ww||(S.wb>0&&S.wb<=c.ww)),Sh=c.dir!==1&&S.d1<=-c.dt&&S.im<=-c.it&&(!c.ww||(S.wa>0&&S.wa<=c.ww));
return L&&!Sh?{d:1,why:'покупці сильніші'}:Sh&&!L?{d:-1,why:'продавці сильніші'}:{d:0,why:'немає сигналу'}}
/* найближча стіна з кожного боку: відстань від середини у частках (0 — немає) */
function scWalls(V,W){const nb=W.b.length?Math.max(...W.b.map(x=>x.p)):0,na=W.a.length?Math.min(...W.a.map(x=>x.p)):0;return{wb:nb&&V.mid?(V.mid-nb)/V.mid:0,wa:na&&V.mid?(na-V.mid)/V.mid:0}}
