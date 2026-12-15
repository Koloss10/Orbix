// ЗГЕНЕРОВАНО tools/build.js з src/js/01-config-pairs.js, 02-market-data.js, 03-indicators.js, 04-engine.js, 04-flex.js, 04-grid.js, 04-gzones.js, 04-msel.js, 05-walkforward.js, 06-chart.js, 06-density.js, 06-lab.js, 06-ladder.js, 06-orderbook.js, 06-portfolio.js, 06-pset.js, 06-ptrend.js, 06-quality.js, 06-scwall.js — не редагуйте вручну.
// Торговий рушій Okavo для сервера (той самий код, що й у браузері).

const VARIANT=2;

const N=26208,DEPTH=9000,PAIRS={},EXS={Binance:[125,100],Bybit:[100,100],OKX:[100,95],Bitget:[125,92],'Gate.io':[100,100],KuCoin:[100,90],MEXC:[200,100],BingX:[150,96],HTX:[100,85],BitMEX:[100,30]};
function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function gs(R){let u=0;for(let i=0;i<6;i++)u+=R();return(u-3)*1.414}
function nextC(P,R){const o=P.c;if(R()<1/400)P.m=gs(R)*.0004;if(R()<1/3000)P.a*=1+gs(R)*.07;P.a*=1+P.v*.3*gs(R)+(P.m||0);const c=o*(1+P.v*gs(R)+.04*(P.a-o)/o),w=Math.abs(P.v*gs(R))*.6;P.c=c;const v=(P.vb||(P.vb=2e6/P.p))*(0.6+Math.abs(c/o-1)/P.v*0.9+Math.abs(gs(R))*0.5);return{o,h:Math.max(o,c)*(1+w),l:Math.min(o,c)*(1-w),c,v}}
[['BTC',60000,.006],['ETH',3000,.008],['SOL',150,.011],['BNB',580,.007],['XRP',.55,.01],['DOGE',.12,.014],['ADA',.45,.011],['AVAX',35,.012],['LINK',14,.011],['TON',6,.012],['DOT',7,.011],['LTC',80,.009]].forEach(([k,p,v],i)=>PAIRS[k+'/USDT']={p,v,s:i+1,f:95-i*3});
{const R=rng(7);'UNI,ETC,FIL,NEAR,APT,ARB,OP,INJ,SUI,SEI,TIA,RUNE,AAVE,MKR,SNX,CRV,LDO,ATOM,XLM,ALGO,VET,HBAR,ICP,EGLD,FTM,SAND,MANA,AXS,GALA,APE,CHZ,ENJ,FLOW,KAVA,ZIL,ONE,QTUM,IOTA,NEO,EOS,XTZ,THETA,GRT,1INCH,COMP,YFI,SUSHI,BAT,ZRX,KSM,WAVES,DASH,ZEC,XMR,BCH,BSV,TRX,SHIB,PEPE,FLOKI,BONK,WIF,JUP,PYTH,STRK,DYM,ORDI,WLD,RNDR,FET,AGIX,OCEAN,STX,IMX,GMX,DYDX,PENDLE,ENS,LRC,ANKR,CELO,ROSE,MINA,CFX,BLUR,JTO,MEME,ETHFI'.split(',').forEach((k,i)=>PAIRS[k+'/USDT']={p:+(10**(R()*4-1.5)).toPrecision(3),v:.007+R()*.02,s:i+100,f:Math.round(25+R()*50)})}
let PK=Object.keys(PAIRS);
/* ---------- ринкові дані: реальні свічки з бірж, демо як запасний варіант ---------- */
const H1=36e5,SYN={};
function synth(k){if(SYN[k])return SYN[k];const P=PAIRS[pairOf(k)],R=rng(P.s+(isM(k)?7:0)),S=stepK(k);P.c=P.a=P.p;const a=Array.from({length:N},()=>nextC(P,R)),b=Math.floor(Date.now()/S)*S-N*S;a.forEach((c,i)=>c.t=b+i*S);return SYN[k]=a}
const DT={},MD={xflt:{},flt:{},flterr:'',mode:'init',src:'',base:'',tk:{},live:{},load:{},err:'',fut:0,fsrc:'',fbase:'',fk:'',ftk:{},fset:null,fr:{},ferr:''};
const D=new Proxy(DT,{get(t,k){if(typeof k!=='string'||!PAIRS[pairOf(k)])return t[k];if(t[k])return t[k];if(MD.mode==='demo')return t[k]=synth(k);need(k).then(()=>onData(k)).catch(()=>{});return synth(k)}});
const ready=p=>MD.mode==='demo'||!!DT[p];
const hist=p=>{const a=D[p];if(!a)throw new Error('невідома пара '+p);return a};
const SRCS=[{n:'Binance',b:'https://api.binance.com',k:'bn'},{n:'Binance',b:'https://data-api.binance.vision',k:'bn'},{n:'Bybit',b:'https://api.bybit.com',k:'by'}];
/* ф'ючерси USDⓈ-M / linear: свічки, mark price, funding */
const FSRCS=[{n:'Binance Futures',b:'https://fapi.binance.com',k:'bn'},{n:'Bybit',b:'https://api.bybit.com',k:'by'}];
async function jget(u,ms=15000){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(u,{signal:c.signal});if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(t)}}
const sym=p=>p.replace('/','');
/* ключ даних: 'BTC/USDT' — спот, 'BTC/USDT@F' — ф'ючерс (якщо ф'ючерсні дані доступні для пари) */
/* хвилинні дані (таймфрейми 5 і 15 хв): ключ із суфіксом '~m5' — свічки 5 хв, з них збираються 15 хв */
const FK='@F',MK='~m5',isM=k=>typeof k==='string'&&k.endsWith(MK),isF=k=>typeof k==='string'&&k.replace(MK,'').endsWith(FK),pairOf=k=>String(k).replace(MK,'').replace(FK,'');
const stepK=k=>isM(k)?3e5:H1,depthK=k=>isM(k)?26000:DEPTH;
const dk=g=>{if(!g)return g;const b=g.fut&&MD.fut&&MD.fset&&MD.fset.has(g.pair)?g.pair+FK:g.pair;return(+g.tf||1)<1?b+MK:b};
const mkLbl=k=>isF(k)?'ф\'ючерси '+MD.fsrc:'спот '+(MD.src||'');
const withMark=(c,m)=>{if(m){c.ml=+m[3];c.mh=+m[2]}return c};
/* свічки 1г (або 5 хв для ключа '~m5') у порядку зростання; lim до 1000; end — час відкриття останньої потрібної свічки */
async function kl(k,{end,start,lim=1000}={}){const s=sym(pairOf(k)),by=isM(k)?'5':'60',bn=isM(k)?'5m':'1h',bc=r=>{const c={t:+r[0],o:+r[1],h:+r[2],l:+r[3],c:+r[4],v:+r[5]};if(r.length>9&&isFinite(+r[9]))c.bv=+r[9];if(r.length>9&&isFinite(+r[8]))c.nt=+r[8];return c};
if(isF(k)){if(MD.fk==='by'){const q=`category=linear&symbol=${s}&interval=${by}&limit=${lim}${end?'&end='+end:''}${start?'&start='+start:''}`;
const[j,m]=await Promise.all([jget(`${MD.fbase}/v5/market/kline?${q}`),jget(`${MD.fbase}/v5/market/mark-price-kline?${q}`).catch(()=>null)]);if(j.retCode)throw new Error(j.retMsg||'Bybit');
const mm=new Map((m&&m.result&&m.result.list||[]).map(r=>[+r[0],r]));return(j.result.list||[]).map(r=>withMark(bc(r),mm.get(+r[0]))).reverse()}
const q=`symbol=${s}&interval=${bn}&limit=${lim}${end?'&endTime='+end:''}${start?'&startTime='+start:''}`;
const[j,m]=await Promise.all([jget(`${MD.fbase}/fapi/v1/klines?${q}`),jget(`${MD.fbase}/fapi/v1/markPriceKlines?${q}`).catch(()=>null)]);
const mm=new Map((m||[]).map(r=>[+r[0],r]));return j.map(r=>withMark(bc(r),mm.get(+r[0])))}
if(MD.k==='by'){const j=await jget(`${MD.base}/v5/market/kline?category=spot&symbol=${s}&interval=${by}&limit=${lim}${end?'&end='+end:''}${start?'&start='+start:''}`);if(j.retCode)throw new Error(j.retMsg||'Bybit');return(j.result.list||[]).map(bc).reverse()}
const j=await jget(`${MD.base}/api/v3/klines?symbol=${s}&interval=${bn}&limit=${lim}${end?'&endTime='+end:''}${start?'&startTime='+start:''}`);return j.map(bc)}
/* відкритий інтерес пари (Bybit, 1 год): перше завантаження — 90 днів, далі дозавантаження; {t, v} у базовій монеті */
const oiOf=p=>MD.oi&&MD.oi[p]||null;
/* сервер (runner): фандинг і відкритий інтерес пари для умов рушія — ті самі дані, що в браузері дають frLoad/oiLoad */
function setMx(p,fr,oi){MD.fr=MD.fr||{};MD.oi=MD.oi||{};if(fr)MD.fr[p]=fr;if(oi)MD.oi[p]=oi}
async function oiLoad(p){if(!MD.fut)return;MD.oi=MD.oi||{};const key='oi:'+p,s=sym(p),now=Date.now();let O=MD.oi[p]||(await IDB.get(key))||[];
const from=O.length?O[O.length-1].t+1:now-90*864e5,seen=new Set(O.map(x=>x.t));let end=now;
for(let g=0;g<12;g++){const j=await jget(`https://api.bybit.com/v5/market/open-interest?category=linear&symbol=${s}&intervalTime=1h&limit=200&endTime=${end}`);const L=(j.result&&j.result.list||[]).map(r=>({t:+r.timestamp,v:+r.openInterest}));
for(const x of L)if(x.t>=from&&isFinite(x.v)&&!seen.has(x.t)){O.push(x);seen.add(x.t)}if(L.length<200||L[L.length-1].t<=from)break;end=L[L.length-1].t-1}
O.sort((a,b)=>a.t-b.t);MD.oi[p]=O;IDB.set(key,O);return O}
/* історія funding rate пари (події кожні 8 год) */
const frOf=p=>MD.fr&&MD.fr[p]||null;
async function frLoad(p){if(!MD.fut)return;const key='fr:'+MD.fk+':'+p,s=sym(p),now=Date.now();let F=MD.fr[p]||(await IDB.get(key))||[];
const from=F.length?F[F.length-1].t+1:now-420*864e5,seen=new Set(F.map(x=>x.t)),add=a=>{for(const x of a)if(isFinite(x.r)&&!seen.has(x.t)){F.push(x);seen.add(x.t)}};
if(MD.fk==='by'){let end=now;for(let g=0;g<15;g++){const j=await jget(`${MD.fbase}/v5/market/funding/history?category=linear&symbol=${s}&limit=200&endTime=${end}`);const L=(j.result&&j.result.list||[]).map(r=>({t:+r.fundingRateTimestamp,r:+r.fundingRate}));add(L.filter(x=>x.t>=from));if(L.length<200||L[L.length-1].t<=from)break;end=L[L.length-1].t-1}}
else{let st=from;for(let g=0;g<15;g++){const j=await jget(`${MD.fbase}/fapi/v1/fundingRate?symbol=${s}&startTime=${st}&limit=1000`);const L=j.map(r=>({t:+r.fundingTime,r:+r.fundingRate}));add(L);if(L.length<1000)break;st=L[L.length-1].t+1}}
F.sort((a,b)=>a.t-b.t);MD.fr[p]=F;IDB.set(key,F);return F}
const IDB=(()=>{let db=null;const open=()=>db||(db=new Promise((res,rej)=>{const r=indexedDB.open('orbix-md',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
return{get:async k=>{try{const d=await open();return await new Promise(r=>{const q=d.transaction('k').objectStore('k').get(k);q.onsuccess=()=>r(q.result||null);q.onerror=()=>r(null)})}catch(e){return null}},
set:async(k,v)=>{try{const d=await open();d.transaction('k','readwrite').objectStore('k').put(v,k)}catch(e){}}}})();
const pack1=a=>({t:a.map(c=>c.t),o:a.map(c=>c.o),h:a.map(c=>c.h),l:a.map(c=>c.l),c:a.map(c=>c.c),v:a.map(c=>c.v),ml:a.map(c=>c.ml),mh:a.map(c=>c.mh),bv:a.map(c=>c.bv),nt:a.map(c=>c.nt)});
const unpack1=s=>s&&s.t?s.t.map((t,i)=>{const c={t,o:s.o[i],h:s.h[i],l:s.l[i],c:s.c[i],v:s.v[i]};if(s.ml&&s.ml[i]!=null){c.ml=s.ml[i];c.mh=s.mh[i]}if(s.bv&&s.bv[i]!=null)c.bv=s.bv[i];if(s.nt&&s.nt[i]!=null)c.nt=s.nt[i];return c}):[];
/* розділяє закриті свічки й поточну (незакриту) */
function split(p,a){const now=Date.now();if(a.length&&a[a.length-1].t+stepK(p)>now)MD.live[p]=a.pop();return a}
async function load1(p,hours){const key=(isF(p)?'f'+MD.fk:MD.k)+':'+p,S=stepK(p);let a=DT[p]?DT[p].slice():unpack1(await IDB.get(key));
if(a.length){for(let g=0;g<40;g++){const b=split(p,await kl(p,{start:a[a.length-1].t+S}));const nw=b.filter(c=>c.t>a[a.length-1].t);a.push(...nw);if(b.length<999||!nw.length)break}}
else a=split(p,await kl(p));
for(let g=0;g<40&&a.length&&a.length<hours;g++){const b=(await kl(p,{end:a[0].t-S})).filter(c=>c.t<a[0].t);if(!b.length)break;a=b.concat(a);if(b.length<999)break}
if(a.length<60)throw new Error('замало історії для '+p);
if(isF(p)){try{await frLoad(pairOf(p))}catch(e){}try{await oiLoad(pairOf(p))}catch(e){}}
DT[p]=a;IDB.set(key,pack1(a.length>30000?a.slice(-30000):a));return a}
function need(p,hours=depthK(p)){if(MD.mode==='init')return MD.ip.then(()=>need(p,hours));if(MD.mode!=='live')return Promise.resolve();if(!PAIRS[pairOf(p)])return Promise.reject(new Error('невідома пара '+p));
const h=DT[p];if(h&&(h.length>=hours||h._full))return Promise.resolve();const q=MD.load[p];if(q&&q.h>=hours)return q;
const pr=(q||Promise.resolve()).catch(()=>{}).then(()=>load1(p,hours)).then(a=>{if(a.length<hours)a._full=1}).finally(()=>{if(MD.load[p]===pr)delete MD.load[p]});pr.h=hours;return MD.load[p]=pr}
const needAll=async(ps,hours)=>{for(const p of ps)await need(p,hours)};
/* скільки годин історії потрібно, щоб відтворити бота від запуску (з запасом на індикатори) */
const hrsFor=(t0,tf)=>{const S=(tf||1)<1?3e5:36e5,b=Math.max(1,Math.round((tf||1)*36e5/S));return Math.min(30000,Math.max(S<36e5?26000:DEPTH,Math.ceil((Date.now()-(+t0||Date.now()))/S)+300*b))};
function withData(p,el,fn,hours=depthK(p)){const h=DT[p];if(MD.mode==='demo'||(h&&(h.length>=hours||h._full)))return fn();
if(el)el.innerHTML=`<p class="mu">Завантажую історію ${esc(pairOf(p))} (${mkLbl(p)})…</p>`;need(p,hours).then(fn).catch(e=>{if(el)el.innerHTML=`<p class="dn">Не вдалося завантажити дані ${esc(pairOf(p))}: ${esc(e.message)}</p>`})}
const tkSpot=async b=>{if(MD.k==='by'){const j=await jget(b+'/v5/market/tickers?category=spot',10000);if(j.retCode)throw new Error(j.retMsg);return j.result.list.map(r=>[r.symbol,+r.lastPrice,+r.prevPrice24h,+r.turnover24h,+r.highPrice24h,+r.lowPrice24h])}
const j=await jget(b+'/api/v3/ticker/24hr?type=MINI',10000);return j.map(r=>[r.symbol,+r.lastPrice,+r.openPrice,+r.quoteVolume,+r.highPrice,+r.lowPrice])};
const tkFut=async(b,k)=>{if(k==='by'){const j=await jget(b+'/v5/market/tickers?category=linear',10000);if(j.retCode)throw new Error(j.retMsg);return j.result.list.map(r=>[r.symbol,+r.lastPrice,+r.prevPrice24h,+r.turnover24h,+r.highPrice24h,+r.lowPrice24h,+r.fundingRate])}
const[j,pi]=await Promise.all([jget(b+'/fapi/v1/ticker/24hr',10000),jget(b+'/fapi/v1/premiumIndex',10000).catch(()=>[])]),fm=new Map((pi||[]).map(r=>[r.symbol,+r.lastFundingRate]));return j.map(r=>[r.symbol,+r.lastPrice,+r.openPrice,+r.quoteVolume,+r.highPrice,+r.lowPrice,fm.get(r.symbol)])};
const tkMap=L=>{const m={};for(const[k,c,o,q,h,l,fr]of L)m[k]={c,o,q,h,l,fr};return m};
async function mdInit(){for(const s of SRCS){try{MD.k=s.k;const m=tkMap(await tkSpot(s.b)),ok=PK.filter(p=>m[sym(p)]&&m[sym(p)].c>0);if(ok.length<5)throw new Error('мало пар');
MD.mode='live';MD.src=s.n;MD.base=s.b;MD.tk=m;PK=ok;for(const k of Object.keys(PAIRS))if(!ok.includes(k))delete PAIRS[k];await futInit();await fltInit();return}catch(e){MD.err=e.message}}
MD.mode='demo'}
async function futInit(){for(const s of FSRCS){try{const m=tkMap(await tkFut(s.b,s.k)),set=new Set(PK.filter(p=>m[sym(p)]&&m[sym(p)].c>0));if(set.size<3)throw new Error('мало ф\'ючерсних пар');
MD.fut=1;MD.fsrc=s.n;MD.fbase=s.b;MD.fk=s.k;MD.ftk=m;MD.fset=set;return}catch(e){MD.ferr=e.message}}MD.fut=0}
/* ---------- правила бірж для пар: крок ціни, крок кількості, мінімальний ордер, макс. плече ----------
   Spot: Binance exchangeInfo / Bybit instruments-info (spot). Futures: Binance fapi exchangeInfo / Bybit linear.
   Ключ — той самий ключ даних ('BTC/USDT' або 'BTC/USDT@F'). Кеш у IndexedDB на добу. */
const fnum=x=>{const v=+x;return isFinite(v)&&v>0?v:0};
function fBn(L){const o={};for(const x of L){const F={};for(const f of x.filters||[])F[f.filterType]=f;const pf=F.PRICE_FILTER||{},ls=F.LOT_SIZE||{},mn=F.NOTIONAL||F.MIN_NOTIONAL||{};
o[x.symbol]={tick:fnum(pf.tickSize),step:fnum(ls.stepSize),minQty:fnum(ls.minQty),minN:fnum(mn.minNotional||mn.notional)}}return o}
function fBy(L,lin){const o={};for(const x of L){const pf=x.priceFilter||{},ls=x.lotSizeFilter||{},lf=x.leverageFilter||{};
o[x.symbol]=lin?{tick:fnum(pf.tickSize),step:fnum(ls.qtyStep),minQty:fnum(ls.minOrderQty),minN:fnum(ls.minNotionalValue),maxLev:fnum(lf.maxLeverage)}:{tick:fnum(pf.tickSize),step:fnum(ls.basePrecision),minQty:fnum(ls.minOrderQty),minN:fnum(ls.minOrderAmt)}}return o}
async function fltLoad(fut){const k=fut?'f'+MD.fk:MD.k,key='flt:'+k,c=await IDB.get(key);if(c&&Date.now()-c.at<864e5)return c.m;let m;
if(fut){if(MD.fk==='by'){const j=await jget(MD.fbase+'/v5/market/instruments-info?category=linear&limit=1000');m=fBy(j.result.list||[],1)}else{const j=await jget(MD.fbase+'/fapi/v1/exchangeInfo');m=fBn(j.symbols||[])}}
else{if(MD.k==='by'){const j=await jget(MD.base+'/v5/market/instruments-info?category=spot');m=fBy(j.result.list||[],0)}else{const j=await jget(MD.base+'/api/v3/exchangeInfo?symbols='+encodeURIComponent(JSON.stringify(PK.map(sym))));m=fBn(j.symbols||[])}}
IDB.set(key,{at:Date.now(),m});return m}
async function fltInit(){if(MD.mode!=='live')return;try{const m=await fltLoad(0);for(const p of PK)if(m[sym(p)])MD.flt[p]=m[sym(p)]}catch(e){MD.flterr=e.message}
if(MD.fut)try{const m=await fltLoad(1);for(const p of PK)if(m[sym(p)]&&MD.fset.has(p))MD.flt[p+FK]=m[sym(p)]}catch(e){MD.flterr=e.message}}
const fltOf=g=>g&&MD.flt?MD.flt[dk(g)]||null:null;
/* правила ф'ючерсів демо-бірж, на яких торгують боти з «Тестнет» (Bybit Demo — правила Bybit linear, Binance Testnet —
   правила USDⓈ-M): крок кількості для попередження про округлення. Публічні дані, кеш на добу; помилка — без попередження. */
const XRU={bybit:['https://api.bybit.com/v5/market/instruments-info?category=linear&limit=1000',j=>fBy((j.result&&j.result.list)||[],1)],binance:['https://fapi.binance.com/fapi/v1/exchangeInfo',j=>fBn(j.symbols||[])]};
async function xRules(ex){if(MD.xflt[ex])return MD.xflt[ex];const R=XRU[ex];if(!R)return null;const key='flt:x'+ex,c=await IDB.get(key).catch(()=>null);
if(c&&Date.now()-c.at<864e5)return MD.xflt[ex]=c.m;try{const m=R[1](await jget(R[0]));if(Object.keys(m).length){IDB.set(key,{at:Date.now(),m});MD.xflt[ex]=m}}catch(e){}return MD.xflt[ex]||null}
async function tkRefresh(){if(MD.mode!=='live')return;try{Object.assign(MD.tk,tkMap(await tkSpot(MD.base)))}catch(e){}if(MD.fut)try{Object.assign(MD.ftk,tkMap(await tkFut(MD.fbase,MD.fk)))}catch(e){}}
/* остання ціна за ключем даних: поточна свічка або остання закрита */
const lastC=p=>MD.live[p]||D[p][D[p].length-1];
const listed=(p,e)=>PK.indexOf(p)<EXS[e][1];
const maxLev=(p,e)=>{const i=PK.indexOf(p),F=MD.flt&&MD.flt[p+FK];return Math.min(F&&F.maxLev?F.maxLev:i<2?125:i<10?75:i<30?25:10,EXS[e][0])};
function agg(cs,k){if(k===1)return cs;const o=[];for(let i=0;i+k<=cs.length;i+=k){let h=-1/0,l=1/0,v=0,bv=0,nb=0,nt=0,nn=0;for(let j=i;j<i+k;j++){if(cs[j].h>h)h=cs[j].h;if(cs[j].l<l)l=cs[j].l;v+=cs[j].v||0;if(cs[j].bv!=null){bv+=cs[j].bv;nb++}if(cs[j].nt!=null){nt+=cs[j].nt;nn++}}const x={t:cs[i].t,o:cs[i].o,h,l,c:cs[i+k-1].c,v};if(nb===k)x.bv=bv;if(nn===k)x.nt=nt;o.push(x)}return o}
/* свічки старших таймфреймів вирівняні за UTC, як на біржах (тиждень — з понеділка 00:00 UTC);
   неповна перша група й ще не закрита остання відкидаються */
const tfOff=tf=>tf===168?4*864e5:0,tfMs=tf=>Math.round(tf*36e5);
/* крок базових свічок масиву (1 год або 5 хв): найменший проміжок серед перших свічок */
const stepA=a=>{let s=Infinity;for(let i=1;i<Math.min(a.length,6);i++){const d=a[i].t-a[i-1].t;if(d>0&&d<s)s=d}return isFinite(s)?s:36e5};
function aggT(cs,tf){const B=stepA(cs);if(tfMs(tf)<=B)return cs;const o=[],W=tfMs(tf),off=tfOff(tf);let cur=null,key=null;
for(const c of cs){const k=Math.floor((c.t-off)/W);if(k!==key){if(cur)o.push(cur);key=k;cur={t:k*W+off,o:c.o,h:c.h,l:c.l,c:c.c,v:c.v||0,_s:c.t};if(c.bv!=null)cur.bv=c.bv;else cur._nb=1;if(c.nt!=null)cur.nt=c.nt;else cur._nn=1;if(c.ml!=null){cur.ml=c.ml;cur.mh=c.mh}}else{if(c.h>cur.h)cur.h=c.h;if(c.l<cur.l)cur.l=c.l;cur.c=c.c;cur.v+=c.v||0;if(c.bv!=null&&!cur._nb)cur.bv+=c.bv;else{cur._nb=1;delete cur.bv}if(c.nt!=null&&!cur._nn)cur.nt+=c.nt;else{cur._nn=1;delete cur.nt}if(c.ml!=null){cur.ml=cur.ml==null?c.ml:Math.min(cur.ml,c.ml);cur.mh=cur.mh==null?c.mh:Math.max(cur.mh,c.mh)}}}
if(cur)o.push(cur);if(o.length&&o[0]._s!==o[0].t)o.shift();const L=cs[cs.length-1];if(o.length&&L&&L.t+B<o[o.length-1].t+W)o.pop();return o}
/* чи щойно закрилась свічка таймфрейму tf (за останньою годинною свічкою) */
const closedTf=(cs,tf)=>{const L=cs[cs.length-1];if(!L)return false;const B=stepA(cs);return tfMs(tf)<=B||(L.t+B-tfOff(tf))%tfMs(tf)===0};
const aggC=(a,k)=>{if(a.length>1&&a[0].t!=null?tfMs(k)<=stepA(a):k===1)return a;const c=a._g||(a._g={}),e=c[k];if(e&&e.n===a.length&&e.t===a[0].t)return e.A;const A=a.length&&a[0].t!=null?aggT(a,k):agg(a,k);c[k]={n:a.length,t:a.length?a[0].t:0,A};return A};
const memo=(A,k,f)=>{const c=A._m||(A._m={}),e=c[k];if(e&&e.n===A.length)return e.v;return(c[k]={n:A.length,v:f()}).v};
const cl=A=>A.map(x=>x.c);
function ema(c,n){const a=2/(n+1),o=[c[0]];for(let i=1;i<c.length;i++)o.push(o[i-1]+a*(c[i]-o[i-1]));return o}
function rsi(c,n){const o=[50],a=1/n;let u=0,d=0;for(let i=1;i<c.length;i++){const x=c[i]-c[i-1];u=u*(1-a)+Math.max(x,0)*a;d=d*(1-a)+Math.max(-x,0)*a;o.push(d?100-100/(1+u/d):100)}return o}
function bbands(c,n,k){const L=[],U=[];for(let i=0;i<c.length;i++){if(i<n-1){L.push(-1/0);U.push(1/0);continue}let m=0;for(let j=i-n+1;j<=i;j++)m+=c[j];m/=n;let v=0;for(let j=i-n+1;j<=i;j++)v+=(c[j]-m)**2;const sd=Math.sqrt(v/(n-1));L.push(m-k*sd);U.push(m+k*sd)}return[L,U]}
function cci(A,n){const t=A.map(x=>(x.h+x.l+x.c)/3),o=[];for(let i=0;i<t.length;i++){if(i<n-1){o.push(0);continue}let m=0;for(let j=i-n+1;j<=i;j++)m+=t[j];m/=n;let md=0;for(let j=i-n+1;j<=i;j++)md+=Math.abs(t[j]-m);md/=n;o.push(md?(t[i]-m)/(.015*md):0)}return o}
function stoch(A,n=14){return A.map((_,i)=>{if(i<n-1)return 50;let hh=-1/0,ll=1/0;for(let j=i-n+1;j<=i;j++){hh=Math.max(hh,A[j].h);ll=Math.min(ll,A[j].l)}return hh>ll?(A[i].c-ll)/(hh-ll)*100:50})}
/* ATR (Wilder), WMA/HMA, SuperTrend, Parabolic SAR — класичні формули */
function atr(A,n){const o=[];let a=0;for(let i=0;i<A.length;i++){const x=A[i],tr=i?Math.max(x.h-x.l,Math.abs(x.h-A[i-1].c),Math.abs(x.l-A[i-1].c)):x.h-x.l;a=i<n?(a*i+tr)/(i+1):(a*(n-1)+tr)/n;o.push(a)}return o}
function wma(c,n){const o=[],d=n*(n+1)/2;for(let i=0;i<c.length;i++){if(i<n-1){o.push(c[i]);continue}let s=0;for(let j=0;j<n;j++)s+=c[i-j]*(n-j);o.push(s/d)}return o}
function hma(c,n){const a=wma(c,Math.max(1,Math.round(n/2))),b=wma(c,n);return wma(a.map((x,i)=>2*x-b[i]),Math.max(1,Math.round(Math.sqrt(n))))}
function supertrend(A,n=10,m=3){const T=atr(A,n),o=[];let up=0,dn=0,dir=1;for(let i=0;i<A.length;i++){const x=A[i],mid=(x.h+x.l)/2,bu=mid+m*T[i],bl=mid-m*T[i];
if(!i){up=bu;dn=bl;o.push(1);continue}const pc=A[i-1].c;up=bu<up||pc>up?bu:up;dn=bl>dn||pc<dn?bl:dn;if(dir>0&&x.c<dn)dir=-1;else if(dir<0&&x.c>up)dir=1;o.push(dir)}return o}
function psar(A,st=.02,mx=.2){const o=[1];if(!A.length)return[];let up=true,sar=A[0].l,ep=A[0].h,af=st;
for(let i=1;i<A.length;i++){const x=A[i],p=A[i-1];sar=sar+af*(ep-sar);if(up){sar=Math.min(sar,p.l,i>1?A[i-2].l:p.l);if(x.l<sar){up=false;sar=ep;ep=x.l;af=st}else if(x.h>ep){ep=x.h;af=Math.min(mx,af+st)}}
else{sar=Math.max(sar,p.h,i>1?A[i-2].h:p.h);if(x.h>sar){up=true;sar=ep;ep=x.h;af=st}else if(x.l<ep){ep=x.l;af=Math.min(mx,af+st)}}o.push(up?1:-1)}return o}
function macdH(c){const f=ema(c,12),s=ema(c,26),m=f.map((x,i)=>x-s[i]),g=ema(m,9);return m.map((x,i)=>x-g[i])}
/* ---------- додаткові індикатори (TradingView та інші) (усі лише за закритими свічками ≤ i, без зазирання вперед) ---------- */
const smaA=(a,n)=>{const o=[];let s=0;for(let i=0;i<a.length;i++){s+=a[i];if(i>=n)s-=a[i-n];o.push(i>=n-1?s/n:a[i])}return o};
const hhv=(A,i,n,k='h')=>{let m=-1/0;for(let j=Math.max(0,i-n+1);j<=i;j++)m=Math.max(m,A[j][k]);return m};
const llv=(A,i,n,k='l')=>{let m=1/0;for(let j=Math.max(0,i-n+1);j<=i;j++)m=Math.min(m,A[j][k]);return m};
/* Money Flow Index: RSI, зважений об'ємом (типова ціна × об'єм) */
function mfi(A,n=14){const o=new Array(A.length).fill(50);let p=0,q=0;const tp=A.map(x=>(x.h+x.l+x.c)/3),f=A.map((x,i)=>i?tp[i]*(+x.v||0)*(tp[i]>tp[i-1]?1:tp[i]<tp[i-1]?-1:0):0);
for(let i=1;i<A.length;i++){if(f[i]>0)p+=f[i];else q-=f[i];if(i>n){const z=f[i-n];if(z>0)p-=z;else q+=z}if(i>=n)o[i]=p+q>0?100*p/(p+q):50}return o}
/* Williams %R: −100…0 */
const willr=(A,n=14)=>A.map((x,i)=>{if(i<n-1)return-50;const h=hhv(A,i,n),l=llv(A,i,n);return h>l?(h-x.c)/(h-l)*-100:-50});
/* Stochastic RSI (14, 14, %K = SMA 3) */
function stochRsi(c,n=14){const r=rsi(c,n),k=r.map((x,i)=>{if(i<2*n)return 50;let h=-1/0,l=1/0;for(let j=i-n+1;j<=i;j++){h=Math.max(h,r[j]);l=Math.min(l,r[j])}return h>l?(x-l)/(h-l)*100:50});return smaA(k,3)}
/* Connors RSI: (RSI(3) + RSI серії зростань/падінь (2) + процентний ранг зміни за 100) / 3 */
function crsi(c){const st=[0];for(let i=1;i<c.length;i++){const p=st[i-1];st.push(c[i]>c[i-1]?(p>0?p+1:1):c[i]<c[i-1]?(p<0?p-1:-1):0)}
const r3=rsi(c,3),rs=rsi(st,2),rc=c.map((x,i)=>i?x/c[i-1]-1:0);return c.map((_,i)=>{if(i<101)return 50;let k=0;for(let j=i-100;j<i;j++)if(rc[j]<rc[i])k++;return(r3[i]+rs[i]+k)/3})}
/* WaveTrend (LazyBear, основа VuManChu Cipher B): [wt1, wt2] */
function waveTrend(A,n1=10,n2=21){const ap=A.map(x=>(x.h+x.l+x.c)/3),es=ema(ap,n1),d=ema(ap.map((x,i)=>Math.abs(x-es[i])),n1),ci=ap.map((x,i)=>d[i]?(x-es[i])/(.015*d[i]):0),w1=ema(ci,n2);return[w1,smaA(w1,4)]}
/* Squeeze Momentum (LazyBear): стиснення — Bollinger (20, 2) усередині Keltner (20, 1,5 × середній діапазон); імпульс — лінійна регресія */
function squeeze(A,n=20){const c=cl(A),B=bbands(c,n,2),m=smaA(c,n),rg=smaA(A.map((x,i)=>i?Math.max(x.h-x.l,Math.abs(x.h-A[i-1].c),Math.abs(x.l-A[i-1].c)):x.h-x.l),n);
const on=A.map((_,i)=>i>=n&&B[0][i]>m[i]-1.5*rg[i]&&B[1][i]<m[i]+1.5*rg[i]),dv=A.map((x,i)=>x.c-((hhv(A,i,n)+llv(A,i,n))/2+m[i])/2);
const val=A.map((_,i)=>{if(i<2*n)return 0;let sx=0,sy=0,sxy=0,sxx=0;for(let k=0;k<n;k++){const y=dv[i-n+1+k];sx+=k;sy+=y;sxy+=k*y;sxx+=k*k}const b=(n*sxy-sx*sy)/(n*sxx-sx*sx);return(sy-b*sx)/n+b*(n-1)});return{on,val}}
/* Ichimoku: tenkan 9, kijun 26, хмара (senkou A/B) зсунута на 26 вперед — на свічці i беремо значення з i − 26 */
function ichimoku(A){const mid=(i,n)=>(hhv(A,i,n)+llv(A,i,n))/2;return A.map((x,i)=>{if(i<78)return 0;const t=mid(i,9),k=mid(i,26),j=i-26,a=(mid(j,9)+mid(j,26))/2,b=mid(j,52),top=Math.max(a,b),bot=Math.min(a,b);
return x.c>top&&t>k?1:x.c<bot&&t<k?-1:0})}
/* ADX (Wilder, 14): сила тренду */
function adx(A,n=14){const o=new Array(A.length).fill(0);let tr=0,pd=0,md=0,ax=0;for(let i=1;i<A.length;i++){const x=A[i],p=A[i-1],up=x.h-p.h,dn=p.l-x.l,t=Math.max(x.h-x.l,Math.abs(x.h-p.c),Math.abs(x.l-p.c));
tr=tr-tr/n+t;pd=pd-pd/n+(up>dn&&up>0?up:0);md=md-md/n+(dn>up&&dn>0?dn:0);const pi=tr?100*pd/tr:0,mi=tr?100*md/tr:0,dx=pi+mi?100*Math.abs(pi-mi)/(pi+mi):0;ax=i<=n?dx:(ax*(n-1)+dx)/n;o[i]=i>=2*n?ax:0}return o}
const SIG={
rsi:(A,g)=>memo(A,'r'+g.rp,()=>rsi(cl(A),g.rp)).map(x=>x<g.rm?1:x>100-g.rm?-1:0),
bb:(A,g)=>{const B=memo(A,'b'+g.bn+'_'+g.bk,()=>bbands(cl(A),g.bn,g.bk));return A.map((x,i)=>x.c<B[0][i]?1:x.c>B[1][i]?-1:0)},
cci:(A,g)=>memo(A,'c'+g.cn,()=>cci(A,g.cn)).map(x=>x<-g.cv?1:x>g.cv?-1:0),
macd:A=>{const M=memo(A,'m',()=>macdH(cl(A)));return M.map((x,i)=>i&&x<0&&x>M[i-1]?1:i&&x>0&&x<M[i-1]?-1:0)},
stoch:A=>memo(A,'s',()=>stoch(A)).map(x=>x<20?1:x>80?-1:0),
ema:A=>{const E=memo(A,'e100',()=>ema(cl(A),100));return A.map((x,i)=>x.c>E[i]?1:-1)},
pat:A=>A.map((x,i)=>{if(!i)return 0;const p=A[i-1],b=Math.abs(x.c-x.o),r=x.h-x.l||1e-9,lo=Math.min(x.o,x.c)-x.l,up=x.h-Math.max(x.o,x.c);
if(p.c<p.o&&x.c>x.o&&x.c>=p.o&&x.o<=p.c)return 1;if(p.c>p.o&&x.c<x.o&&x.c<=p.o&&x.o>=p.c)return -1;
if(lo>2*b&&up<b&&b/r>.05)return 1;if(up>2*b&&lo<b&&b/r>.05)return -1;return 0}),
fib:A=>memo(A,'fib',()=>A.map((x,i)=>{const n=50;if(i<n)return 0;let hi=-1/0,lo=1/0,hj=0,lj=0;for(let j=i-n;j<i;j++){if(A[j].h>hi){hi=A[j].h;hj=j}if(A[j].l<lo){lo=A[j].l;lj=j}}const rg=hi-lo;if(rg<=0)return 0;const t=lj<hj?hi-rg*.618:lo+rg*.618;return Math.abs(x.c-t)/x.c<.004?(lj<hj?1:-1):0})),
lvl:A=>memo(A,'lvl',()=>A.map((x,i)=>{const n=100;if(i<n)return 0;let hi=-1/0,lo=1/0;for(let j=i-n;j<i;j++){hi=Math.max(hi,A[j].h);lo=Math.min(lo,A[j].l)}return x.c<=lo*1.005?1:x.c>=hi*.995?-1:0})),
st:A=>memo(A,'st',()=>supertrend(A,10,3)),
kc:A=>{const E=memo(A,'e20',()=>ema(cl(A),20)),T=memo(A,'atr10',()=>atr(A,10));return A.map((x,i)=>x.c<E[i]-2*T[i]?1:x.c>E[i]+2*T[i]?-1:0)},
psar:A=>memo(A,'psar',()=>psar(A)),
hma:A=>{const H=memo(A,'h50',()=>hma(cl(A),50));return A.map((x,i)=>i&&H[i]>H[i-1]?1:i&&H[i]<H[i-1]?-1:0)},
pc:A=>A.map((x,i)=>{if(i<24)return 0;const r=x.c/A[i-24].c-1;return r<=-.03?1:r>=.03?-1:0}),
mfi:A=>memo(A,'mfi',()=>mfi(A,14)).map(x=>x<20?1:x>80?-1:0),
wr:A=>memo(A,'wr',()=>willr(A,14)).map(x=>x<-80?1:x>-20?-1:0),
srsi:A=>memo(A,'srsi',()=>stochRsi(cl(A),14)).map(x=>x<20?1:x>80?-1:0),
crsi:A=>memo(A,'crsi',()=>crsi(cl(A))).map(x=>x<10?1:x>90?-1:0),
wt:A=>{const[a,b]=memo(A,'wt',()=>waveTrend(A));return A.map((_,i)=>i<40?0:a[i]>b[i]&&a[i-1]<=b[i-1]&&a[i]<-53?1:a[i]<b[i]&&a[i-1]>=b[i-1]&&a[i]>53?-1:0)},
sqz:A=>{const S=memo(A,'sqz',()=>squeeze(A));return A.map((_,i)=>i<41||!S.on[i-1]||S.on[i]?0:S.val[i]>0&&S.val[i]>S.val[i-1]?1:S.val[i]<0&&S.val[i]<S.val[i-1]?-1:0)},
ichi:A=>memo(A,'ichi',()=>ichimoku(A)),
roc:A=>{const R=memo(A,'roc9',()=>rocA(cl(A),9));return A.map((x,i)=>i<10?0:R[i]>0&&R[i-1]<=0?1:R[i]<0&&R[i-1]>=0?-1:0)},
don:A=>A.map((x,i)=>{if(i<21)return 0;const h=hhv(A,i-1,20),l=llv(A,i-1,20);return x.c>h?1:x.c<l?-1:0}),
/* ансамбль Дончіана (трендовий бот): три канали — p, 2,75p, 5p свічок (g.dnp, за замовчуванням 20); кожен «у Long» після закриття вище
   максимуму свого каналу, «у Short» — нижче мінімуму; сигнал — коли щонайменше 2 з 3 в одному боці */
dne:(A,g)=>{const p=Math.max(5,Math.round(+g.dnp||20));return memo(A,'dne'+p,()=>{const P=[p,Math.round(p*2.75),p*5],st=[0,0,0],o=new Array(A.length).fill(0);
for(let i=1;i<A.length;i++){for(let j=0;j<3;j++){const n=P[j];if(i>n){const h=hhv(A,i-1,n),l=llv(A,i-1,n);if(A[i].c>h)st[j]=1;else if(A[i].c<l)st[j]=-1}}const up=(st[0]>0)+(st[1]>0)+(st[2]>0),dn=(st[0]<0)+(st[1]<0)+(st[2]<0);o[i]=i>P[2]?(up>=2?1:dn>=2?-1:0):0}return o})},
/* вихід Chandelier: Long — закриття нижче максимуму 22 свічок мінус k × ATR(22) (g.chk, за замовчуванням 3) → −1; Short — дзеркально → +1 */
chx:(A,g)=>{const k=+g.chk>0?+g.chk:3;return memo(A,'chx'+k,()=>{const T=memo(A,'atr22',()=>atr(A,22));return A.map((x,i)=>{if(i<23)return 0;const h=hhv(A,i,22),l=llv(A,i,22);return x.c<h-k*T[i]?-1:x.c>l+k*T[i]?1:0})})},
ta:A=>{const c=cl(A),R=memo(A,'r14',()=>rsi(c,14)),S=memo(A,'s',()=>stoch(A)),C=memo(A,'c20',()=>cci(A,20)),M=memo(A,'m',()=>macdH(c)),E1=memo(A,'e20',()=>ema(c,20)),E2=memo(A,'e50',()=>ema(c,50));
return A.map((x,i)=>{const v=(R[i]<30?1:R[i]>70?-1:0)+(S[i]<20?1:S[i]>80?-1:0)+(C[i]<-100?1:C[i]>100?-1:0)+(M[i]>0?1:-1)+(x.c>E1[i]?1:-1)+(E1[i]>E2[i]?1:-1);return v>=3?1:v<=-3?-1:0})}};
const SGN={rsi:'RSI',bb:'Bollinger',cci:'CCI',macd:'MACD',stoch:'Stochastic',ema:'EMA-тренд',pat:'Свічкові патерни',fib:'Fibonacci 0.618',lvl:'Рівні підтримки й опору',ta:'TA-рейтинг',st:'SuperTrend',kc:'Keltner Channel',psar:'Parabolic SAR',hma:'Hull MA',pc:'% зміни ціни',mfi:'Money Flow Index',wr:'Williams %R',srsi:'Stochastic RSI',crsi:'Connors RSI',wt:'WaveTrend (VuManChu)',sqz:'Squeeze Momentum',ichi:'Ichimoku',don:'Donchian (пробій)',dne:'Donchian-ансамбль (тренд)',chx:'Chandelier — вихід за ATR',roc:'ROC — розворот імпульсу'};
const DEF={slb:0,qa:0,dnp:20,chk:3,rgm:0,vs:0,rgx:0,grd:0,qlo:.1,qhi:.1,qn:40,qg:0,qsl:.05,qrs:1,eo:0,ew:3,tf:1,d:1,fut:1,lev:1,sg:['rsi','bb'],k:2,rp:14,rm:35,bn:20,bk:2,cn:20,cv:100,base:100,orders:5,step:.015,smul:1,mult:1.3,tp:.01,s1:0,tp2:.02,be:0,trail:0,sl:.04,cd:0,maxd:0,rv:0,bz:0,adx:0,adxm:1,avl:0,avh:0,xs:'',xmin:0,fm:0,wk:0,wn:0,wb:.6,lq:0,lqt:.003,lqn:2,lqd:.03,ak:0,lk:0,htf:0,hte:50,live:0,pu:0,tps:[],sls:0,mg:'i',cb:0,gs:[],gv:[],oc:[],flx:0,fe:[],fes:[],fx:[],fsl:[],fee:.001,slip:.0005};
/* Фільтр китів (сплеск об'єму): свічка i — «кит», якщо її об'єм ≥ wk × середнього за попередні WHL свічок,
   оборот (об'єм × ціна) ≥ wn USDT і переважають покупці (Long) чи продавці (Short): частка taker-buy об'єму
   ≥ wb (Long) або ≤ 1 − wb (Short). Якщо біржа не дає taker-buy об'єму (Bybit, демо-дані), напрям — за кольором свічки.
   Вхід дозволено, якщо кит був на одній з останніх WHW свічок (включно з поточною). wk = 0 — фільтр вимкнено. */
const WHL=20,WHW=3;
function whale(A,g){const n=A.length,o=new Array(n).fill(false),k=+g.wk||0;if(!(k>0))return o.fill(true);const wn=+g.wn||0,wb=g.wb==null?.6:+g.wb,d=g.d<0?-1:1;let s=0;const hit=new Array(n).fill(false);
for(let i=0;i<n;i++){const c=A[i],v=+c.v||0;if(i>=WHL){const avg=s/WHL;if(avg>0&&v>=k*avg&&v*c.c>=wn){let ok;if(c.bv!=null&&v>0){const sh=c.bv/v;ok=d>0?sh>=wb-1e-12:sh<=1-wb+1e-12}else ok=d>0?c.c>c.o:c.c<c.o;hit[i]=ok}}
s+=v;if(i>=WHL)s-=+A[i-WHL].v||0;let w=false;for(let j=Math.max(0,i-WHW+1);j<=i;j++)if(hit[j]){w=true;break}o[i]=w}return o}
/* ---------- ліквідність, сплеск активності, каскад ліквідацій (лише закриті свічки, без зазирання вперед) ----------
   Свінг-мінімум на свічці j: l[j] строго найменший серед j−SWP…j+SWP; відомий лише після закриття свічки j+SWP.
   Зона ліквідності — скупчення ≥ lqn свінгів за останні LQL свічок у межах допуску lqt; рівень — крайній свінг
   скупчення (за ним стоять стопи). Зона знята, якщо після останнього свінгу ціна вже пройшла рівень.
   Вхід дозволено, якщо умова фільтра виконалась на одній з останніх FLW свічок (як у фільтра китів). */
const SWP=3,LQL=100,FLW=3,AVN=20;
function swings(A){const n=A.length,lo=[],hi=[];for(let j=SWP;j+SWP<n;j++){let L=true,H=true;
for(let q=j-SWP;q<=j+SWP&&(L||H);q++){if(q===j)continue;if(A[q].l<=A[j].l)L=false;if(A[q].h>=A[j].h)H=false}
if(L)lo.push({j,at:j+SWP,p:A[j].l});if(H)hi.push({j,at:j+SWP,p:A[j].h})}return{lo,hi}}
/* незняті зони на момент свічки i: side 'lo' — зони мінімумів (стопи під ними), 'hi' — максимумів; upto — до якої свічки
   включно перевіряти, що рівень ще не пройдено (i−1 — для розвороту на свічці i, i — для руху до ліквідності) */
function liqZones(A,i,sw,g,side,upto){const tol=+g.lqt>0?+g.lqt:.003,need=Math.max(2,Math.round(+g.lqn||2)),src=side==='lo'?sw.lo:sw.hi;
const P=src.filter(s=>s.at<=i&&s.j>=i-LQL).sort((a,b)=>a.p-b.p),Z=[];
for(let s=0;s<P.length;){let e=s;while(e+1<P.length&&P[e+1].p<=P[s].p*(1+tol))e++;
if(e-s+1>=need){const grp=P.slice(s,e+1),lvl=side==='lo'?grp[0].p:grp[grp.length-1].p,jl=Math.max(...grp.map(x=>x.j));let ok=true;
for(let q=jl+1;q<=upto;q++)if(side==='lo'?A[q].l<lvl:A[q].h>lvl){ok=false;break}if(ok)Z.push({lvl,j:jl,n:grp.length});s=e+1}else s++}return Z}
const winOf=(hit,n)=>{const o=new Array(n).fill(false);for(let i=0;i<n;i++)for(let j=Math.max(0,i-FLW+1);j<=i;j++)if(hit[j]){o[i]=true;break}return o};
/* 1. Ліквідність: lq 1 — розворот після зняття стопів, 2 — рух до ліквідності */
function liq(A,g){const n=A.length,m=Math.round(+g.lq||0);if(!m)return new Array(n).fill(true);const sw=swings(A),d=g.d<0?-1:1,hit=new Array(n).fill(false),dist=+g.lqd>0?+g.lqd:.03;
for(let i=SWP*2;i<n;i++){const c=A[i];
if(m===1){const Z=liqZones(A,i,sw,g,d>0?'lo':'hi',i-1);hit[i]=Z.some(z=>d>0?c.l<z.lvl&&c.c>z.lvl:c.h>z.lvl&&c.c<z.lvl)}
else{const Z=liqZones(A,i,sw,g,d>0?'hi':'lo',i);hit[i]=Z.some(z=>d>0?z.lvl>c.c&&z.lvl/c.c-1<=dist+1e-12:z.lvl<c.c&&1-z.lvl/c.c<=dist+1e-12)}}
return winOf(hit,n)}
/* 2. Сплеск активності, проти свічки: розмах ≥ ak× середнього за AVN свічок і кількість угод (без неї — об'єм) ≥ ak× середнього;
   після червоної свічки — Long, після зеленої — Short */
function act(A,g){const n=A.length,k=+g.ak||0;if(!(k>0))return new Array(n).fill(true);const d=g.d<0?-1:1,hit=new Array(n).fill(false);
for(let i=AVN;i<n;i++){let r=0,v=0,t=0,tn=0;for(let q=i-AVN;q<i;q++){r+=A[q].h-A[q].l;v+=+A[q].v||0;if(A[q].nt!=null){t+=A[q].nt;tn++}}
const c=A[i],useT=tn===AVN&&c.nt!=null,act=useT?c.nt>=k*t/AVN-1e-9:(+c.v||0)>=k*v/AVN-1e-9;
hit[i]=r>0&&c.h-c.l>=k*r/AVN-1e-12&&act&&(d>0?c.c<c.o:c.c>c.o)}return winOf(hit,n)}
/* 3. Каскад ліквідацій через свічки: новий мінімум за AVN свічок, об'єм ≥ lk× середнього, закриття у верхній половині
   розмаху (довга нижня тінь — ліквідації викуплено) — Long; дзеркально — Short */
function casc(A,g){const n=A.length,k=+g.lk||0;if(!(k>0))return new Array(n).fill(true);const d=g.d<0?-1:1,hit=new Array(n).fill(false);
for(let i=AVN;i<n;i++){let v=0,lo=Infinity,hi=-Infinity;for(let q=i-AVN;q<i;q++){v+=+A[q].v||0;if(A[q].l<lo)lo=A[q].l;if(A[q].h>hi)hi=A[q].h}
const c=A[i],rg=c.h-c.l;if(!(rg>0)||!((+c.v||0)>=k*v/AVN-1e-9))continue;const pos=(c.c-c.l)/rg;
hit[i]=d>0?c.l<lo&&pos>=.5:c.h>hi&&pos<=.5}return winOf(hit,n)}
/* 4. Тренд старшого таймфрейму: htf — старший таймфрейм у годинах (4, 12, 24, 168), hte — період EMA за його свічками.
   Свічки старшого ТФ складаються з закритих свічок бота; свічка старшого ТФ враховується лише тоді, коли закрилась
   остання свічка бота в ній (без зазирання вперед). Неповна перша група відкидається. Long — закриття останньої
   закритої свічки старшого ТФ не нижче EMA (тренд не спадний), Short — не вище. Поки EMA не набрала hte свічок — вхід заборонено. */
const htfNeed=g=>{const H=+g.htf||0;return H>0?Math.ceil((Math.max(2,Math.round(+g.hte||50))+2)*H/(+g.tf||1)):0};
function htf(A,g){const n=A.length,H=+g.htf||0,o=new Array(n).fill(false);if(!(H>0))return o.fill(true);
const W=tfMs(H),off=tfOff(H),Wb=tfMs(+g.tf||1),p=Math.max(2,Math.round(+g.hte||50)),d=g.d<0?-1:1,a=2/(p+1);if(W<=Wb)return o.fill(true);
let key=null,full=false,ema=null,cnt=0,last=null;
for(let i=0;i<n;i++){const t=A[i].t,k=Math.floor((t-off)/W);if(k!==key){key=k;full=t===k*W+off}
if(full&&t+Wb===(k+1)*W+off){const c=A[i].c;cnt++;ema=cnt===1?c:ema+(c-ema)*a;last=c;full=false}
o[i]=cnt>=p&&(d>0?last>=ema-1e-12:last<=ema+1e-12)}return o}
/* ---------- сітка вручну й умови докупівлі ----------
   g.gs — відступи кожної докупівлі від попереднього ордера (частки; довжина orders−1), g.gv — обсяги ордерів (пропорції;
   довжина orders, перший ордер = base). Порожні — крок step·smul^k і мартингейл mult^k.
   g.oc[k] — умови для ордера k+1 (k ≥ 1): [{i, tf, op, v}] — індикатор i на таймфреймі tf (год, не менше таймфрейму бота;
   0 — таймфрейм бота) порівнюється з v (op '<' або '>'). Умови задаються для Long; для Short індикатор віддзеркалюється
   (RSI → 100−RSI, ROC → −ROC тощо), ATR і ADX — без змін. Ордер з умовами не лежить лімітним: він виконується за
   закриттям свічки, коли ціна дійшла до рівня й усі умови виконані (ринковий ордер, комісія тейкера). */
const /* стоп від останнього ордера сітки (g.slb): рівень фіксується на вході — ціна останнього запланованого ордера ± g.sl */
slFix=(g,p0,d)=>{if(!(+g.slb&&g.sl>0&&g.sl<NOSL))return 0;let p=p0;for(let k=1;k<(g.orders||1);k++)p*=1-d*stepAt(g,k);return p*(1-d*g.sl)},
stepAt=(g,n)=>Array.isArray(g.gs)&&g.gs.length&&g.gs.every(x=>+x>0&&+x<1)?+g.gs[Math.min(n,g.gs.length)-1]:g.step*(g.smul||1)**(n-1);
const volAt=(g,k)=>Array.isArray(g.gv)&&g.gv.length&&+g.gv[0]>0?(+g.gv[Math.min(k,g.gv.length-1)])/(+g.gv[0]):(g.mult||1)**k;
const ocOf=(g,k)=>Array.isArray(g.oc)&&Array.isArray(g.oc[k])&&g.oc[k].length?g.oc[k]:null;
/* докупівлі ринковими із сервера (без лімітної драбини на біржі): умови ордерів або підтяжка сітки */
const mktDca=g=>ocOn(g)||+g.pu>0;
/* кілька тейків: g.tps = [[прибуток від середньої, частка початкової позиції], …], частки разом 1 */
/* ціна ліквідації. Ізольована маржа ('i'): маржа угоди = вартість / плече. Перехресна ('c'): угоду тримає весь баланс рахунку
   (g.cb; 0 — сума бота з реінвестом) разом із прибутком бота (cum) і поточними комісіями (real); підтримувальна маржа 0,5 %.
   0 — ліквідації немає (спот, плече 1 при ізольованій, або балансу вистачає до нуля ціни). */
const liqPx=(g,cost,q,real=0,cum=0,bf=1,d=g.d||1)=>{const L=g.fut?g.lev||1:1;if(!(q>0))return 0;
if(g.mg==='c'&&g.fut){const B=(+g.cb>0?+g.cb:g.base*ladder(g)*(bf||1))+cum+real,P=d>0?(cost-B)/(q*(1-.005)):(cost+B)/(q*(1+.005));return P>0&&isFinite(P)?P:0}
return L>1?cost/q*(1-d*Math.max(1/L-.005,0)):0};
const tpsOn=g=>Array.isArray(g.tps)&&g.tps.length>1;
const ocOn=g=>Array.isArray(g.oc)&&g.oc.some((c,k)=>k>0&&k<(g.orders||1)&&Array.isArray(c)&&c.length>0);
function rocA(c,n){return c.map((x,i)=>i>=n&&c[i-n]>0?(x/c[i-n]-1)*100:0)}
/* індикатори умов: [назва, розігрів (свічок), віддзеркалення для Short] */
const OCI={rsi:['RSI (14)',28,x=>100-x],roc:['ROC (9) — зміна ціни, %',10,x=>-x],atr:['ATR (14) — волатильність, % від ціни',28,x=>x],adx:['ADX (14) — сила тренду',28,x=>x],
wr:['Williams %R (14)',14,x=>-100-x],bbp:['Bollinger %B (0 — нижня смуга, 100 — верхня)',20,x=>100-x],cci:['CCI (20)',20,x=>-x],stoch:['Stochastic %K (14)',14,x=>100-x],mfi:['MFI (14)',15,x=>100-x]};
function ocSeries(B,i){const c=cl(B);switch(i){case'rsi':return rsi(c,14);case'roc':return rocA(c,9);case'atr':{const T=atr(B,14);return B.map((x,j)=>T[j]/x.c*100)}
case'adx':return adx(B,14);case'wr':return willr(B,14);case'bbp':{const[L,U]=bbands(c,20,2);return B.map((x,j)=>U[j]>L[j]&&isFinite(L[j])?(x.c-L[j])/(U[j]-L[j])*100:50)}
case'cci':return cci(B,20);case'stoch':return stoch(B,14);case'mfi':return mfi(B,14)}return B.map(()=>NaN)}
/* свічки старшого таймфрейму H з закритих свічок бота: m[i] — індекс останньої ЗАКРИТОЇ свічки H на закритті свічки i (−1 — ще немає) */
function ocTf(A,H,tfb){const W=tfMs(H),off=tfOff(H),Wb=tfMs(tfb),B=[],m=new Array(A.length).fill(-1);let key=null,cur=null;
for(let i=0;i<A.length;i++){const x=A[i],t=x.t!=null?x.t:i*Wb,k=Math.floor((t-off)/W);if(k!==key){key=k;cur=t===k*W+off?{t:k*W+off,o:x.o,h:x.h,l:x.l,c:x.c,v:+x.v||0}:null}
else if(cur){cur.h=Math.max(cur.h,x.h);cur.l=Math.min(cur.l,x.l);cur.c=x.c;cur.v+=+x.v||0}
if(cur&&t+Wb===(k+1)*W+off){B.push(cur);cur=null}m[i]=B.length-1}return{B,m}}
/* масиви умов: o[k][i] — умови ордера k+1 виконані на закритті свічки i (напрям d) */
function ocArr(A,g,d){if(!ocOn(g))return null;const tfb=g.tf||1,o=[],S={};
const val=(i,H)=>{const key=i+'|'+H;if(S[key])return S[key];let r;if(H<=tfb){const v=memo(A,'oc_'+i,()=>ocSeries(A,i));r=A.map((_,j)=>j>=OCI[i][1]?v[j]:NaN)}
else{const T=memo(A,'oct'+H,()=>ocTf(A,H,tfb)),v=ocSeries(T.B,i);r=T.m.map(j=>j>=OCI[i][1]?v[j]:NaN)}return S[key]=r};
for(let k=0;k<(g.orders||1);k++){const C=k?ocOf(g,k):null;if(!C){o.push(null);continue}
if(csIsNew(C)){o.push(csEval(A,g,C,d,!!(g._nm||!g.d)&&d<0));continue} // гнучкі умови ордера: для бота Long/Short — як написано
if(C.some(c=>!OCI[c.i]||!isFinite(+c.v))){o.push(A.map(()=>false));continue} // зіпсована умова — ордер не виконується (а не без умови)
const V=C.map(c=>({v:val(c.i,Math.max(+c.tf||tfb,tfb)),f:d<0?OCI[c.i][2]:x=>x,op:c.op,t:+c.v}));
o.push(A.map((_,j)=>V.every(c=>{const x=c.v[j];if(!isFinite(x))return false;const y=c.f(x);return c.op==='>'?y>c.t:y<c.t})))}return o}
/* свічок таймфрейму бота, потрібних умовам (для сервера: біржа дає до 1000) */
const ocNeed=g=>{if(!ocOn(g))return 0;const tfb=g.tf||1;let n=0;for(const C of g.oc)if(Array.isArray(C)&&!csIsNew(C))for(const c of C){const H=Math.max(+c.tf||tfb,tfb),w=OCI[c.i]?OCI[c.i][1]:30;n=Math.max(n,Math.ceil((w*2+3)*H/tfb))}return n};
const needOf=g=>Math.max(htfNeed(g),ocNeed(g),flexNeed(g),rgNeed(g),Array.isArray(g.sg)&&g.sg.includes('dne')?5*Math.max(5,Math.round(+g.dnp||20))+10:0);
/* умови на свічці i для кроку рушія: (d, k) → чи виконані умови ордера k+1 */
const ocAt=(e,i)=>e&&e.oc?(d,k)=>{const O=e.oc[d<0?-1:1];return!!(O&&O[k]&&O[k][i])}:null;
/* масив входів із додатковим масивом виходів за сигналом (.x); зріз зберігає .x — без нього e.slice() у бектестах втратив би виходи */
function withX(o,X,OC,SS){if(X)Object.defineProperty(o,'x',{value:X});if(OC)Object.defineProperty(o,'oc',{value:OC});if(SS)Object.defineProperty(o,'s',{value:SS});
Object.defineProperty(o,'slice',{value:function(a,b){const oc=this.oc?Object.fromEntries(Object.entries(this.oc).map(([d,L])=>[d,L&&L.map(x=>x&&x.slice(a,b))])):null;
return withX(Array.prototype.slice.call(this,a,b),this.x?this.x.slice(a,b):null,oc,this.s?this.s.slice(a,b):null)}});return o}
const hasXs=g=>typeof g.xs==='string'&&Object.prototype.hasOwnProperty.call(SIG,g.xs);
/* вихід за сигналом: протилежний сигнал обраного індикатора на закритій свічці (для Long — «Short»-сигнал, і навпаки) */
function exitArr(A,g,w){const S=SIG[g.xs](A,g),W=Math.max(w,g.xs==='ema'||g.xs==='lvl'?100:g.xs==='fib'?50:60),o=new Array(A.length).fill(false);for(let i=W;i<A.length;i++)o[i]=S[i]===-g.d;return o}
/* реінвест: множник розміру нової угоди = 1 + частка прибутку / маржа сітки (не менше 1). Спільна для рушія й ліміту ризику (runner/risk.js) */
function reinvestFactor(g,cum){if(!(g.rv>0)||!(cum>0))return 1;const M=g.base*ladder(g);return M>0?1+g.rv*cum/M:1}
/* Нейтральний бот (g.d = 0): напрям обирається на вході — сигнали й фільтри рахуються для Long і для Short,
   вхід лише туди, куди сходяться; суперечливі сигнали — без входу. Напрям угоди — pos.d; gOf дає налаштування угоди. */
const dOf=(g,p)=>p&&p.d||g.d||1;
const gOf=(g,p)=>!g.d&&p&&p.d?{...g,d:p.d}:g;
/* Режим ринку (як у професійного трейдера): ADX (14) — adxm 1: лише боковик (ADX < adx), 2: лише тренд (ADX > adx);
   ATR (14) у % від ціни в межах [avl, avh] (0 — без межі): не входити, коли ринок завмер чи надто «дикий» */
/* режим ринку за закритими свічками: 1 — тренд вгору, 2 — флет, 4 — тренд вниз, 8 — висока волатильність.
   Висока волатильність — ATR% (14) понад 1,8 × середнього ATR% за 100 свічок; тренд — ADX(14) ≥ 25, ціна по той бік EMA50 і EMA50 росте/падає 5 свічок; решта — флет.
   g.rgm — сума дозволених режимів (бітова маска); 0 — без фільтра. Short нейтрального бота — дзеркало (вгору ↔ вниз). */
const RGN=120,RGH=1.8;
function regime(A){return memo(A,'rgm',()=>{const X=memo(A,'adx',()=>adx(A,14)),T=memo(A,'atr14',()=>atr(A,14)),C=A.map(x=>x.c),E=ema(C,50),n=A.length,o=new Int8Array(n);let s=0;
for(let i=0;i<n;i++){const ap=T[i]/C[i];s+=ap;if(i>=100)s-=T[i-100]/C[i-100];if(i<RGN)continue;const m=s/100;
o[i]=ap>RGH*m?8:X[i]>=25&&C[i]>E[i]&&E[i]>E[i-5]?1:X[i]>=25&&C[i]<E[i]&&E[i]<E[i-5]?4:2}return o})}
function rgF(A,g){const R=regime(A),m=+g.rgm,mir=!!(g._nm&&g.d<0);return Array.from(R,r=>!!r&&!!(m&(mir?(r===1?4:r===4?1:r):r)))}
/* розмір від волатильності (g.vs): множник суми угоди = середній ATR% за 100 свічок ÷ поточний ATR%, у межах 0,5…1,5 */
function volF(A){return memo(A,'volf',()=>{const T=memo(A,'atr14',()=>atr(A,14)),n=A.length,o=new Float64Array(n).fill(1);let s=0;
for(let i=0;i<n;i++){const ap=T[i]/A[i].c;s+=ap;if(i>=100)s-=T[i-100]/A[i-100].c;if(i>=100&&ap>0)o[i]=Math.max(.5,Math.min(1.5,s/100/ap))}return o})}
const rgNeed=g=>+g.rgm>0||+g.vs?RGN+10:0;
function adxF(A,g){const X=memo(A,'adx',()=>adx(A,14)),t=+g.adx,m=+g.adxm===2?2:1;return X.map((x,i)=>i>=28&&(m===1?x<t:x>t))}
function atrF(A,g){const T=memo(A,'atr14',()=>atr(A,14)),lo=+g.avl||0,hi=+g.avh||0;return A.map((x,i)=>{if(i<14)return false;const p=T[i]/x.c*100;return(!lo||p>=lo)&&(!hi||p<=hi)})}
function entry(A,g){if(gridOn(g))return +g.rgm>0?rgF(A,g):A.map(()=>true);if(!g.d){const L=entry(A,{...g,d:1,_nm:1}),S=entry(A,{...g,d:-1,_nm:1}),o=L.map((v,i)=>v&&!S[i]?1:S[i]&&!v?-1:0);
const oc=ocOn(g)?{1:ocArr(A,g,1),'-1':ocArr(A,g,-1)}:null,sx=(P,Q)=>P.map((v,i)=>v?-1:Q[i]?1:0);
return L.x||L.s||oc?withX(o,L.x?sx(L.x,S.x):null,oc,L.s?sx(L.s,S.s):null):o}
/* гнучкі індикатори: набір входу/виходу для напрямку угоди. Нейтральний бот: Long — як написано, Short — окремий набір (fes) або дзеркало */
const fxMir=g=>!!(g._nm&&g.d<0),fxEnt=g=>g.flx&&csOn(g.fe),fxOn=g=>!!g.flx&&csOn(g.fx);
const S=g.sg.map(k=>SIG[k](A,g)),n=A.length,o=new Array(n).fill(false),f=PAIRS[g.pair],
w=Math.max(g.rp,g.bn,g.cn,30,g.sg.includes('ema')?100:0,g.sg.includes('lvl')?100:0,g.sg.includes('fib')?50:0,g.sg.includes('hma')||g.sg.includes('kc')||g.sg.includes('st')?60:0,g.sg.some(k=>k==='crsi'||k==='ichi'||k==='sqz')?101:g.sg.some(k=>k==='wt'||k==='srsi')?45:0),k=Math.min(g.k||S.length,S.length);
if(fxEnt(g)){const sh=g._nm&&g.d<0&&csOn(g.fes),E=csEval(A,g,sh?g.fes:g.fe,g.d,fxMir(g)&&!sh);for(let i=0;i<n;i++)o[i]=E[i]}
else if(!S.length||(g.fm&&f&&f.f<g.fm))return o;const WH=+g.wk>0?whale(A,g):null,FL=[+g.lq>0?liq(A,g):null,+g.ak>0?act(A,g):null,+g.lk>0?casc(A,g):null,+g.htf>0?htf(A,g):null,+g.adx>0?adxF(A,g):null,+g.avl>0||+g.avh>0?atrF(A,g):null,+g.rgm>0?rgF(A,g):null].filter(Boolean);
const FX=fxEnt(g);if(FX)for(let i=0;i<n;i++)o[i]=o[i]&&(!WH||WH[i])&&FL.every(F=>F[i]);else for(let i=Math.max(w,WH?WHL:0,FL.length?AVN:0);i<n;i++){let c=0;for(const s of S)if(s[i]===g.d)c++;o[i]=c>=k&&(!WH||WH[i])&&FL.every(F=>F[i])}
const oc=ocOn(g)?{[g.d<0?-1:1]:ocArr(A,g,g.d)}:null,X=fxOn(g)?csEval(A,g,g.fx,g.d,fxMir(g)):hasXs(g)?exitArr(A,g,w):null,SS=csOn(g.fsl)?csEval(A,g,g.fsl,g.d,fxMir(g)):null;
return X||oc||SS?withX(o,X,oc,SS):o}
/* Комісії: ftk — тейкер (ринковий вхід, стоп, трейлінг, ліквідація), fmk — мейкер (лімітні DCA і TP).
   Funding: події fr={t,r}; при r>0 Long платить, Short отримує, сума = r·кількість·ціна.
   g.frx — множник funding для перевірки якості (за замовчуванням 1; 0 — без funding, 2 — подвоєний).
   Ліквідація перевіряється за mark price (ml/mh свічки), якщо вона є, інакше за ціною угод. */
/* округлення під правила біржі: кількість — вниз до кроку, ціна лімітного ордера — у бік гіршого виконання */
const decs=x=>{const s=String(x);if(s.includes('e-'))return+s.split('e-')[1];const i=s.indexOf('.');return i<0?0:s.length-i-1};
const rnd=(v,st,m)=>st>0?+(Math[m](v/st+(m==='floor'?1e-9:-1e-9))*st).toFixed(decs(st)):v;
const normG=g=>{if(+g.tf>0&&+g.tf<1)g.tf=Math.round(g.tf*60)/60;if(g.ftk==null){g.ftk=g.fut?.0005:.001;g.fmk=g.fut?.0002:.001}return g};
const lbT=(F,t)=>{let lo=0,hi=F.length;while(lo<hi){const m=(lo+hi)>>1;if(F[m].t<t)lo=m+1;else hi=m}return lo};
class Bot{constructor(g,fr,flt){this.g=g;this.F=flt!==undefined?flt:(typeof fltOf==='function'?fltOf(g):null);this.pos=null;this.tr=[];this.cd=0;this.cum=0;this.nd=0;this.ft=g.ftk!=null?g.ftk:g.fee;this.fmk=g.fmk!=null?g.fmk:g.fee;
this.fr=fr!==undefined?fr:(g.fut&&typeof frOf==='function'?frOf(g.pair):null)}
/* реінвест: множник розміру нової угоди — частка g.rv накопиченого прибутку додається до маржі сітки (без зменшення після збитків) */
bf(){return reinvestFactor(this.g,this.cum)*(this.vf||1)}
/* кількість за сумою й ціною з урахуванням кроку, мін. кількості й мін. ордера; 0 — біржа не прийме ордер */
qty(s,px){const F=this.F;if(!F)return s/px;const q=rnd(s/px,F.step,'floor');return q>0&&q>=(F.minQty||0)&&q*px>=(F.minN||0)-1e-9?q:0}
lp(x,up){const F=this.F;return F&&F.tick?rnd(x,F.tick,up?'ceil':'floor'):x}
eqv(r){const g=this.g,p=this.pos;if(!p)return this.cum;const v=p.q*r.c;return this.cum+p.real+dOf(g,p)*(v-p.cost)-this.ft*v}
fund(r){const p=this.pos,F=this.fr;if(!p||!F||!F.length||r.t==null)return;const W=tfMs(this.g.tf||1);let k=lbT(F,r.t);
for(;k<F.length&&F[k].t<r.t+W;k++){const px=F[k].t-r.t<6e4?r.o:r.c,a=dOf(this.g,p)*F[k].r*p.q*px*(this.g.frx!=null?this.g.frx:1);p.real-=a;p.fd+=a}}
step(i,r,en,h=i,xs=false,oc=null,ss=false){const g=this.g,p=this.pos,d=p?dOf(g,p):g.d||(en<0?-1:1),L=g.lev||1,fv=x=>d>0?r.h>=x:r.l<=x,ad=x=>d>0?r.l<=x:r.h>=x,adm=x=>d>0?(r.ml!=null?r.ml:r.l)<=x:(r.mh!=null?r.mh:r.h)>=x;
/* вхід з відступом (g.eo — частка, g.ew — свічок чекати): сигнал ставить лімітний ордер на eo нижче закриття (Short — вище);
   виконується, коли ціна свічки його торкнулась (за ціною ордера, комісія мейкера), не виконався за ew свічок — знімається.
   this.po — ордер, що чекає (зберігається в стані сервера); вхід з нього — pos.f[0].lo = час створення ордера (ідентифікатор на біржі) */
if(!p){const po=this.po;
if(po){if(i>po.exp){this.po=null;this.pox=po.t}else{const d0=po.d,hit=d0>0?r.l<=po.px:r.h>=po.px;
if(hit){this.po=null;const L0=g.lev||1,bf=po.bf||1,q0=this.qty(g.base*L0*bf,po.px);if(!q0)return;const s0=q0*po.px;
this.pos={q:q0,bf,cost:s0,n:1,last:po.px,first:po.px,peak:po.px,real:-this.fmk*s0,fee:this.fmk*s0,fd:0,t1:0,...((sb=>sb?{sb}:{})(slFix(g.d?g:gOf(g,{d:d0}),po.px,g.d||d0))),f:[{t:r.t,p:po.px,k:'e',lo:po.t}],...(g.bz>0?{lots:[q0]}:{}),...(g.d?{}:{d:d0})}}return}}
if(en&&i>=this.cd&&!(g.maxd>0&&this.nd>=g.maxd)&&!(g.sls&&this.hs)&&!this.wp){const bf=this.bf();
if(g.eo>0){const px=this.lp(r.c*(1-d*g.eo),d<0);if(px>0)this.po={px,d,t:r.t,exp:i+Math.max(1,Math.round(g.ew||3)),bf};return}
const q0=this.qty(g.base*L*bf,r.c);if(!q0)return;const s0=q0*r.c;this.pos={q:q0,bf,cost:s0,n:1,last:r.c,first:r.c,peak:r.c,real:-this.ft*s0,fee:this.ft*s0,fd:0,t1:0,...((sb=>sb?{sb}:{})(slFix(g.d?g:gOf(g,{d}),r.c,g.d||d))),f:[{t:r.t,p:r.c,k:'e'}],...(g.bz>0?{lots:[q0]}:{}),...(g.d?{}:{d})}}return}
this.fund(r);
let avg,x=0,lq=0,slp,lqp,stop=0,filled=0,tk=0;
/* активний трейлінг-стоп, якщо свічка відкрилась по прибутковий бік від нього: шлях до докупівлі чи SL, що лежать далі,
   неминуче проходить через стоп, тож він спрацьовує першим (так закриває й біржа) */
const tst=g.trail&&p.ta&&(d>0?r.o>p.peak*(1-g.trail):r.o<p.peak*(1+g.trail))?p.peak*(1-d*g.trail):0;
for(;;){avg=p.cost/p.q;slp=p.t1&&p.be?p.be:p.sb>0?p.sb:avg*(1-d*g.sl);lqp=liqPx(g,p.cost,p.q,p.real,this.cum,p.bf,d);
const lqF=lqp&&(d>0?lqp>slp:lqp<slp),lim=lqF?lqp:slp;
const nx=!p.t1&&!p.dx&&p.n<g.orders&&!ocOf(g,p.n)?this.lp(p.last*(1-d*stepAt(g,p.n)),d<0):0;
if(tst&&!filled&&(d>0?tst>lim:tst<lim)&&!(nx&&(d>0?nx>=tst:nx<=tst))&&ad(tst))break; // вихід за трейлінгом нижче
if(nx&&(d>0?nx>lim:nx<lim)&&ad(nx)){const qn=this.qty(g.base*L*(p.bf||1)*volAt(g,p.n),nx);if(!qn){p.dx=1;continue}const s=qn*nx;p.q+=qn;p.cost+=s;p.real-=this.fmk*s;p.fee=(p.fee||0)+this.fmk*s;p.n++;p.last=nx;p.f.push({t:r.t,p:nx,k:'e'});if(p.lots)p.lots.push(qn);filled=1;continue}
const hitL=lqp&&adm(lqp),hitS=ad(slp);
if(lqF?hitL:(!hitS&&hitL)){x=lqp;lq=1;stop=1}else if(hitS){x=slp*(1-d*(g.slip||0));stop=1;tk=1}break}
/* закриття в беззбиток (g.bz — кількість останніх ордерів): коли виконано більше за bz ордерів і ціна повертається до
   беззбитку всієї позиції (з урахуванням комісій), останні bz ордерів закриваються лімітним ордером; решта йде до TP.
   Їхні рівні знову в сітці (p.last — ціна останнього ордера, що лишився): нова просадка — нові докупівлі на тих самих рівнях */
if(!stop&&!filled&&g.bz>0&&!p.t1&&p.n>g.bz&&p.lots&&p.lots.length===p.n){const qs=p.lots.slice(-g.bz).reduce((a,b)=>a+b,0);
if(qs<p.q){const px=this.lp((d*p.cost-p.real)/(d*p.q-this.fmk*qs),d>0);if(fv(px)){const v=qs*px,c=avg*qs;p.real+=d*(v-c)-this.fmk*v;p.fee=(p.fee||0)+this.fmk*v;p.q-=qs;p.cost-=c;p.n-=g.bz;p.lots=p.lots.slice(0,-g.bz);
const fe=p.f.filter(e=>e.k==='e');p.last=fe[p.n-1]?fe[p.n-1].p:p.last;p.f.push({t:r.t,p:px,k:'b'});p.nbz=(p.nbz||0)+1;return}}}
if(!stop&&!filled&&tpsOn(g)){const T=g.tps,b0=p.a1||avg;let k=p.tk||0;
for(;k<T.length;k++){const t=this.lp(b0*(1+d*T[k][0]),d>0);if(!fv(t))break;if(!p.t1){p.t1=1;p.a1=avg;p.q0=p.q;p.be=g.be==1?avg:g.be==2?t:0}
const qc=this.F?rnd(p.q0*T[k][1],this.F.step,'floor'):p.q0*T[k][1];if(k===T.length-1||qc>=p.q-1e-12){x=t;break}
if(qc>0){const sh=qc/p.q,v=qc*t,c=p.cost*sh;p.real+=d*(v-c)-this.fmk*v;p.fee=(p.fee||0)+this.fmk*v;p.q-=qc;p.cost-=c;p.f.push({t:r.t,p:t,k:'x'})}}p.tk=k}
else if(!stop&&!filled){const t=this.lp(p.t1?p.a1*(1+d*g.tp2):avg*(1+d*g.tp),d>0);
if(g.s1>0&&!p.t1){if(fv(t)){const sh=this.F?rnd(p.q*g.s1,this.F.step,'floor')/p.q:g.s1;if(sh<=0||sh>=1){x=t}else{const v=p.q*sh*t,c=p.cost*sh;p.real+=d*(v-c)-this.fmk*v;p.fee=(p.fee||0)+this.fmk*v;p.q*=1-sh;p.cost*=1-sh;p.t1=1;p.f.push({t:r.t,p:t,k:'x'});p.a1=avg;p.be=g.be==1?avg:g.be==2?t:0}}}
/* трейлінг: активується при досягненні TP і далі діє на кожній свічці; стоп рахується від піку
   попередніх свічок, бо порядок high/low усередині свічки невідомий. У свічці активації пік — сам рівень
   активації (як activePrice на біржі), а не екстремум свічки: невідомо, чи ціна дійшла до екстремуму раніше,
   ніж відкотилась на відстань трейлінгу. Якщо свічка закрилась за стопом від рівня активації, біржа вже закрила б
   позицію не гірше за цей стоп — вихід за ним. */
else if(g.trail){if(p.ta){const st=p.peak*(1-d*g.trail);if(ad(st)){x=st;tk=1}else p.peak=d>0?Math.max(p.peak,r.h):Math.min(p.peak,r.l)}else if(fv(t)){p.ta=1;p.peak=t;const st=t*(1-d*g.trail);if(d>0?r.c<=st:r.c>=st){x=st;tk=1}}}
else if(fv(t))x=t}
/* докупівля з умовами: за закриттям свічки, якщо ціна дійшла до рівня, лишилась до SL і ліквідації, а умови виконані */
if(!x&&!stop&&!filled&&!p.t1&&!p.dx&&p.n<g.orders&&ocOf(g,p.n)&&oc&&oc(d,p.n)){const lvl=p.last*(1-d*stepAt(g,p.n)),lqF=lqp&&(d>0?lqp>slp:lqp<slp),lim=lqF?lqp:slp;
if((d>0?r.c<=lvl:r.c>=lvl)&&(d>0?r.c>lim:r.c<lim)){const qn=this.qty(g.base*L*(p.bf||1)*volAt(g,p.n),r.c);if(!qn)p.dx=1;else{const s=qn*r.c;p.q+=qn;p.cost+=s;p.real-=this.ft*s;p.fee=(p.fee||0)+this.ft*s;p.n++;p.last=r.c;p.f.push({t:r.t,p:r.c,k:'e',m:1});if(p.lots)p.lots.push(qn);return}}}
/* підтяжка сітки: поки виконано лише вхід, сітка йде за ціною — орієнтир докупівель не далі pu від закриття свічки */
if(!x&&!stop&&!filled&&+g.pu>0&&p.n===1&&!p.t1){const a=r.c*(1-d*g.pu);if(d>0?a>p.last:a<p.last)p.last=a}
if(!x&&(xs===true||xs===-d)&&this.pos&&d*(r.c-p.cost/p.q)/(p.cost/p.q)>=(g.xmin||0)){x=r.c;tk=1;p.xsig=1}
/* стоп за сигналом: набір умов g.fsl виконано на закритті свічки, угода в мінусі — закриття ринковим */
if(!x&&(ss===true||ss===-d)&&this.pos&&d*(r.c-p.cost/p.q)<0){x=r.c;tk=1;p.ssig=1}
if(x){let pnl;if(lq&&g.mg!=='c')pnl=p.real-p.cost/L;else{const v=p.q*x,fx=(tk?this.ft:this.fmk)*v;pnl=p.real+d*(v-p.cost)-fx;p.fee=(p.fee||0)+fx}this.cum+=pnl;
if(stop||p.ssig)this.hs=1;if(lq&&g.mg==='c')this.wp=1; // перехресна маржа: ліквідація з'їдає рахунок — нових угод немає // «зупинити бота після стопу» (g.sls)
this.tr.push({i:h,ts:r.t,pnl,n:p.n,fee:p.fee||0,...(p.d?{d:p.d}:{}),liq:lq,sl:stop&&!lq,...(p.xsig?{xs:1}:{}),...(p.ssig?{ss:1}:{}),fd:p.fd,f:p.f.concat({t:r.t,p:x,k:'x'})});this.pos=null;this.nd++;this.cd=i+g.cd+1}}}
function run(A,e,g,off=0,keep=0,dep=0){const b=mkBot(g),tf=g.tf||1,M=dep?g.base*ladder(g):0,eq=keep?[]:null,VF=+g.vs?volF(A):null;let pk=0,dd=0,v=0,broke=0;for(let i=0;i<A.length;i++){const ok=!dep||dep+v>=M;if(!ok)broke=1;if(VF)b.vf=VF[i];b.step(i,A[i],ok?e[i]:false,off+i*tf,e.x&&e.x[i],ocAt(e,i),e.s&&e.s[i]);v=b.eqv(A[i]);if(v>pk)pk=v;if(v-pk<dd)dd=v-pk;if(keep)eq.push(v)}return{b,dd,last:v,eq,broke,pk}}
function summ(R,dep){const tr=R.b.tr;let w=0,gp=0,gl=0,o=0;for(const t of tr){if(t.pnl>0){w++;gp+=t.pnl}else gl-=t.pnl;o+=t.n}const n=tr.length,s=R.eq?Math.ceil(R.eq.length/240):1;
return{n,wr:n?w/n*100:0,pnl:R.last,real:R.b.cum,unr:R.last-R.b.cum,dd:R.dd,ddp:R.dd/dep*100,roi:R.last/dep*100,pf:gl?gp/gl:gp?Infinity:0,avg:n?R.b.cum/n:0,ao:n?o/n:0,liq:tr.filter(t=>t.liq).length,fund:tr.reduce((a,t)=>a+(t.fd||0),0)+(R.b.pos?R.b.pos.fd||0:0),broke:R.broke,cur:R.eq?R.eq.filter((_,i)=>i%s===0):[]}}
const ladder=g=>{if(g&&+g.grd)return 1;let u=0;for(let k=0;k<g.orders;k++)u+=volAt(g,k);return u};
function bt(g,per,dep,keep=1){normG(g);const tf=g.tf||1,A=aggC(hist(dk(g)),tf),k=Math.min(A.length,Math.floor(per/tf)),e=entry(A,g);return run(A.slice(-k),e.slice(-k),g,(A.length-k)*tf,keep,dep)}
function lv(g,p0,F){if(!g.d)g={...g,d:1};const L=[];let p=p0,q=0,c=0;const B=new Bot(g,null,F===undefined?null:F);for(let k=0;k<g.orders;k++){if(k)p=B.lp(p*(1-g.d*stepAt(g,k)),g.d<0);const qq=B.qty(g.base*(g.lev||1)*volAt(g,k),p);if(!qq)break;const s=qq*p;L.push({p,s});q+=qq;c+=s}const avg=c/q,Lv=g.lev||1;return{L,avg,tp:avg*(1+g.d*g.tp),sl:+g.slb&&L.length?L[L.length-1].p*(1-g.d*g.sl):avg*(1-g.d*g.sl),liq:Lv>1?avg*(1-g.d*Math.max(1/Lv-.005,0)):0}}
const SC=[{n:'Різкий обвал −20% за годину',d:()=>0,v:.004,j:-.2},{n:'Повільне падіння −35% за 30 днів',d:()=>-.35/720,v:.0004,j:0},{n:'Обвал −40% за добу',d:i=>i<=24?-.4/24:0,v:.001,j:0},{n:'Різкий стрибок +20% за годину',d:()=>0,v:.004,j:.2},{n:'Pump +40% за 30 днів',d:()=>.4/720,v:.0004,j:0},{n:'Бічний ринок, висока волатильність',d:()=>0,v:.02,j:0},{n:'Волатильність ×3',d:()=>0,v:.018,j:0}];
function stress(g){const tf=g.tf||1,g2={...g,slip:.02};return SC.map(s=>{const R=rng(99);let c=100;const cs=[];for(let i=0;i<tf;i++)cs.push({o:100,h:100,l:100,c:100});for(let i=1;i<=720;i++){const r=(i===1?s.j:0)+s.d(i)+s.v*gs(R),n=c*(1+r),w=Math.abs(s.v*gs(R))*.6;cs.push({o:c,h:Math.max(c,n)*(1+w),l:Math.min(c,n)*(1-w),c:n});c=n}
const A=agg(cs,tf),b=new Bot(g2,null,(F=>F?{minN:F.minN}:null)(fltOf(g)));let mn=0,dca=0;A.forEach((r,i)=>{b.step(i,r,i===0);mn=Math.min(mn,b.eqv(r));if(b.pos)dca=Math.max(dca,b.pos.n)});dca=Math.max(dca,...b.tr.map(t=>t.n));
return{n:s.n,mn,dca,end:b.eqv(A[A.length-1]),liq:b.tr.some(t=>t.liq),sl:b.tr.filter(t=>t.sl).length,k:b.tr.length}})}
const STR=[['Mean reversion: RSI + Bollinger',['rsi','bb'],2],['Осцилятори: RSI, CCI, Stochastic (2 з 3)',['rsi','cci','stoch'],2],['Тренд + відкат: EMA, RSI, MACD',['ema','rsi','macd'],3],['Патерн + рівень підтримки',['pat','lvl'],2],['Fibonacci + RSI',['fib','rsi'],2],['TA-консенсус + Bollinger',['ta','bb'],2],['MACD + Stochastic',['macd','stoch'],2],
['SuperTrend + RSI',['st','rsi'],2],['Keltner + RSI',['kc','rsi'],2],['Parabolic SAR + MACD',['psar','macd'],2],['Hull MA + Stochastic',['hma','stoch'],2],['% зміни ціни + Bollinger',['pc','bb'],2]];
const pick=(R,a)=>a[R()*a.length|0];
/* Okavo Pilot. Історія періоду ділиться на навчання (0–50 %), відбір (50–70 %) і перевірку (70–100 %, лише показ у evalC).
   1) широкий пошук: таймфрейм × стратегія × напрям × випадкові параметри — оцінка на навчанні;
   2) доведення: найкращі кандидати — сусідні значення по одному параметру;
   3) фільтри й вихід за сигналом: кожен варіант лишається, лише якщо покращує оцінку на навчанні;
   4) відбір за навчанням і відбором разом (темп на годину, обидва мають бути в плюсі), перевірку підбір не бачить. */
const AMG={orders:[2,3,4,5,6,8,10,12],mult:[1,1.1,1.2,1.3,1.5,1.7],step:[.006,.008,.012,.016,.022,.03,.04],smul:[1,1.2,1.5],tp:[.004,.005,.008,.012,.018,.025],sl:[.03,.04,.06,.08,.1,.12],trail:[0,.005,.01],eo:[0,.002,.004,.007]};
/* співвідношення стоп/тейк (c.rr = 3…5): тейк щонайменше в rr разів більший за стоп, уся сітка — до стопу */
const AMR={orders:[1,2,3,4],step:[.002,.003,.005,.008],tp:[.015,.02,.03,.04,.06,.08,.12],sl:[.004,.006,.008,.01,.015,.02,.03]};
/* режим ринку в Pilot (c.rg): 2 — входи лише у флеті, 0 — без фільтра, 1 / не задано — авто: «лише флет» для готових стратегій і гріда,
   без фільтра для «Підібрати самостійно» (там фільтр погіршив результат: −3,25 % замість +3,22 % на 18 вікнах). Не підбирається перебором:
   на реальних свічках Bybit (6 пар × 8 вікон) перебір режиму погіршив результат поза підбором (підгонка), а фіксоване правило
   «лише флет» для DCA покращило: середня дохідність +1,14 % замість −0,25 %, у плюсі 31 з 48 замість 28 */
const amRg=c=>!c||c.rg===2?2:c.rg===0?0:c.nf===-2||c._sel?0:2;
/* характер бота (c.ch): 1 — обережний (просадка важить удвічі більше, мартингейл до 1,3), 2 — збалансований, 3 — агресивний */
/* «Стоп-лос: авто» порівнює варіант без стопу лише для агресивного характеру: на реальних свічках (6 пар, 8 вікон по 100 днів)
   саме він давав найгірші просадки (−58…−78 %) */
const amNoStopOk=c=>!c.sm&&!(c.rr>0)&&c.ch===3;
const amW=c=>c&&c.ch===1?4:c&&c.ch===3?1:2;
const amSc=(s,c)=>s.roi+amW(c)*s.ddp-(s.liq?500:0)-(s.broke?500:0)-(s.pf<1?20:0);
/* глибина сітки: відстань від першого ордера до останнього (частка) */
const amDepth=g=>{let x=1;for(let k=1;k<(g.orders|0);k++)x*=1-stepAt(g,k);return 1-x};
/* значення параметра k, з яких вибирає Pilot, з урахуванням налаштувань c */
function amDom(c,k,LV){const rr=c.rr>0;if(k==='lev')return LV;if(k==='orders')return c.on>0?[c.on]:rr?AMR.orders:AMG.orders;
if(k==='mult')return c.ch===1?[1,1.1,1.2,1.3]:c.ch===3?[1.2,1.3,1.5,1.7,2]:AMG.mult;if(k==='rgm')return[amRg(c)];if(k==='vs')return[c.vs?1:0];if(k==='eo')return c.eo===0?[0]:AMG.eo;
if(rr&&AMR[k])return AMR[k];if(rr&&k==='trail')return[0];return AMG[k]}
/* умови з налаштувань Pilot: стоп/тейк, мінімум угод на тиждень */
function amFits(c,g){if(!c)return true;if(c.rr>0){if(g.sl>=NOSL||g.tp<c.rr*g.sl-1e-9||amDepth(g)>=g.sl*.9||tpsOn(g))return false}return true}
/* узгодити параметри з умовами: у режимі стоп/тейк тейк підтягується до rr × стоп */
const amFix=(c,g)=>c&&c.rr>0&&g.tp<c.rr*g.sl?{...g,tp:+(c.rr*g.sl).toFixed(4)}:g;
function amBase(c,g){const lev=g.lev,U=ladder(g),mnN=minN(c),base=c.amt>0?c.amt*(c.sm===2?.5:1)/U:Math.max(10,Math.ceil(mnN/(c.fut===0?1:lev)*1.05));return base<5||base*(c.fut===0?1:lev)<mnN?0:base}
function amRun(o,g,a,b){const dep=o.c.amt>0?o.c.amt:Math.max(2*g.base*ladder(g),g.mg==='c'?+g.cb||0:0),s=summ(run(o.cs.slice(a,b),o.e.slice(a,b),g,o.off+a*g.tf,0,dep),dep);return s}
const amWk=(o,a,b)=>Math.max(1e-9,(b-a)*o.g.tf/168); // тижнів у частині історії
/* на навчанні (половина періоду) щонайменше 10 угод: інакше на перевірці (30 %) їх майже не буде; c.mt — мінімум угод на тиждень */
/* оцінка — гірша з двох половин навчання (темп на годину): параметри, що працюють лише в одному відрізку, програють.
   Так повний перебір параметрів не підганяється під одну вдалу ділянку історії */
function amEval(o,g){const c=o.c;if(!amFits(c,g))return null;const h=o.t1>>1,a=amRun(o,g,0,h);if(a.n<(c&&c.mn?2:4))return null;const b=amRun(o,g,h,o.t1),n=a.n+b.n;
if(n<(c&&c.mn||10)||(c&&c.mt>0&&n/Math.max(1e-9,o.t1*g.tf/168)<c.mt))return null;if(o.nev)o.nev.n++;const s={...b,n,pnl:a.pnl+b.pnl,roi:a.roi+b.roi,ddp:Math.min(a.ddp,b.ddp),liq:a.liq||b.liq,broke:a.broke||b.broke};
return{g,s,sc:Math.min(amSc(a,c)/h,amSc(b,c)/(o.t1-h))*100}}
/* стійкість: темп і на навчанні, і на відборі (гірший з двох); відбір у мінусі чи з 1–2 угодами — кандидат відкидається.
   Фільтри оцінюються саме так: їхня користь — у зміні ринку, якої навчання може не містити */
function amRob(o){const h=o.t1>>1,a=amRun(o,o.g,0,h),b=amRun(o,o.g,h,o.t1),v=amRun(o,o.g,o.t1,o.tr),T=o.g.tf,c=o.c,mt=c&&c.mt>0?c.mt*.5:0;o.v=v;o.ok=v.n>=3&&v.pnl>0&&a.pnl>0&&b.pnl>0&&(!mt||v.n/((o.tr-o.t1)*T/168)>=mt);o.rob=!o.ok?-1e9+amSc(v,c):Math.min(amSc(a,c)/(h*T),amSc(b,c)/((o.t1-h)*T),amSc(v,c)/((o.tr-o.t1)*T))*1e3}
/* повний перебір по одному параметру: кожне значення з amDom, найкраще лишається; два проходи (параметри впливають один на одного) */
const AMK=['orders','step','mult','tp','sl','smul','trail','lev','eo'];
function amSweep(o,c,LV){for(let pass=0;pass<2;pass++){let moved=0;for(const k of AMK){if(k==='sl'&&o.g.sl>=NOSL)continue;if(k==='lev'&&!o.g.fut)continue;
for(const v of amDom(c,k,LV)){if(o.g[k]===v)continue;let g=amFix(c,{...o.g,[k]:v,...(k==='eo'?{ew:3}:{})});g.base=amBase(c,g);if(!g.base)continue;g=amStopFix(c,g);
/* режим ринку змінює сигнали входу — перерахувати їх для цього варіанта */const e=k==='rgm'?entry(o.A,g).slice(-o.k):o.e,r=amEval(k==='rgm'?{...o,e}:o,g);if(r&&r.sc>o.sc){o.g=g;o.s=r.s;o.sc=r.sc;o.e=e;moved=1}}}if(!moved)break}}
function amFlt(g){const V=[],H=g.tf<4?4:g.tf<24?24:g.tf<168?168:0;if(H)V.push({htf:H,hte:50});V.push({wk:2.5,wn:0,wb:.6},{ak:2},{lk:2},...(g.flx?[]:[{xs:g.sg[0]}]),{avl:.3,avh:3});if(!g.adx)V.push({adx:25,adxm:1},{adx:20,adxm:2});return V}
/* напрями пошуку: c.dr = 1 / −1 — лише він, 9 — лише нейтральний, 0 — Long і Short (на споті лише Long) */
/* «Лише за денним трендом» (c.trend, за замовчуванням увімкнено): підібраному боту на таймфреймі до 12 год додається
   фільтр денного тренду (EMA 50) — угоди лише в бік тренду. Реальні свічки Bybit (10 пар, рік), непобачена перевірка:
   Long/Short — 68 % ботів у плюсі замість 53 %, нейтральні — 75 % замість 50 %, великих збитків 0 замість 5; угод удвічі менше */
function amTrend(c,o){if(c.trend===0||o.g.tf>=24||o.g.htf)return o;const g={...o.g,htf:24,hte:50};return{...o,g,e:entry(o.A,g).slice(-o.k)}}
const amDirs=c=>c.dr===9?(c.fut===0?[]:[0]):c.dr?[c.dr]:c.fut===0?[1]:[1,-1];
/* стартові сітки для порівняння стратегій: однакові для всіх (порівняння чесне), без випадковості */
function amPresets(c,LV){const D=k=>amDom(c,k,LV),mid=L=>L[(L.length-1)>>1],lv=mid(LV),P=[];
if(c.rr>0){for(const n of D('orders').slice(0,3))for(const sl of [.008,.015,.03])P.push({orders:n,step:.003,smul:1,mult:1,sl,tp:c.rr*sl,trail:0,lev:lv});return P}
const O=c.on>0?[c.on]:[3,5,8];for(const n of O)for(const st of [.008,.016,.03])for(const tp of [.008,.012])P.push({orders:n,step:st,smul:1.2,mult:n>=8?1.1:mid(D('mult')),tp,sl:.06,trail:0,lev:lv});return P}
/* етапи Okavo Pilot: 1) кожна стратегія × таймфрейм × напрям на однакових стартових сітках (scr — таблиця «що перевірено»),
   2) 12 найкращих — повний перебір параметрів (amSweep), 3) фільтри й вихід, 4) вибір за стійкістю */
function amCands(c,salt){const H=hist(dk(c)),R=rng((c.amt|0)*7+c.pair.length*7919+salt),cand=[],scr=[],nev={n:0},mxL=c.fut===0?1:maxLev(c.pair,c.ex),LV=c.lev?[Math.min(c.lev,mxL)]:(c.ch===1?[1,2]:c.ch===3?[1,2,3,5]:[1,2,3]).filter(x=>x<=mxL),nf=c.nf>0||c.nf===-1?c.nf:0,PR=amPresets(c,LV);
for(const tf of c.tf?[c.tf]:[1,4,12,24,168]){const A=aggC(H,tf),k=Math.floor(c.per/tf);if(k<60||k>A.length)continue;const t1=Math.floor(k*.5),tr=Math.floor(k*.7),cs=A.slice(-k),off=(A.length-k)*tf;
/* гнучкі набори (c.nf — кількість фільтрів; −1 — від 2 до 6): випадкові комбінації шаблонів FT замість готових стратегій */
const SETS=nf?Array.from({length:36},()=>{const n=nf>0?nf:2+(R()*5|0);return['',null,1,null,flexPick(R,n,tf)]}):STR;
for(const [name0,sg0,kk,fx,FL] of SETS)for(const d of amDirs(c)){const fe=FL?(d<0?csMirror(FL):FL):null,name=FL?'Гнучкі: '+csName(fe):name0,sg=FL?['rsi']:sg0;
const g0=normG({...DEF,pair:c.pair,ex:c.ex,sg,k:kk,d,tf,rm:35,fut:c.fut,rv:c.rv||0,name,rgm:amRg(c),vs:c.vs?1:0,...(fx||{}),...(FL?{flx:1,fe}:{})}),o={c,A,cs,off,t1,tr,k,nev,e:entry(A,g0).slice(-k)};let best=null;
for(const p of PR){let g=amFix(c,{...g0,...p});g.base=amBase(c,g);if(!g.base)continue;const gx=amStopFix(c,g);
const r=amEval(o,gx);if(r&&(!best||r.sc>best.sc))best=r}
scr.push({name,tf,d,ok:!!best,n:best?best.s.n:0,roi:best?best.s.roi:0,ddp:best?best.s.ddp:0,sc:best?best.sc:-1e9});if(best)cand.push({...o,...best})}}
cand.sort((a,b)=>b.sc-a.sc);return{top:cand.slice(0,12),R,LV,scr,nev}}
function amRefine(o,c,R,LV){if(o.g.flx)for(let j=0;j<8;j++){const fe=flexMut(R,o.g.fe,o.g.tf),g={...o.g,fe,name:'Гнучкі: '+csName(fe)},e=entry(o.A,g).slice(-o.k),r=amEval({...o,e},g);if(r&&r.sc>o.sc){o.g=g;o.e=e;o.s=r.s;o.sc=r.sc}}
amSweep(o,c,LV);amRob(o);for(const f of [...amFlt(o.g),...(amNoStopOk(c)&&o.g.fut?[amNoStop(c,o.g)]:[])])amTry(o,f)}
/* варіант f лишається, лише якщо стійкість (навчання + відбір) росте */
function amTry(o,f,gain=1){const g={...o.g,...f},e=entry(o.A,g).slice(-o.k),q={...o,e},r=amEval(q,g);if(!r)return 0;Object.assign(q,r);amRob(q);if(q.rob>o.rob+gain){o.g=g;o.e=e;o.s=r.s;o.sc=r.sc;o.v=q.v;o.ok=q.ok;o.rob=q.rob;return 1}return 0}
function amPick(c,top){top.sort((a,b)=>b.rob-a.rob);const good=top.filter(o=>o.ok),seen={},out=[];for(const o of good.length?good:top.slice(0,1)){const key=o.g.name+o.g.tf+o.g.d;if(seen[key])continue;seen[key]=1;out.push(amTrend(c,{g:o.g,cs:o.cs,e:o.e,tr:o.tr,off:o.off,sc:o.rob,A:o.A,k:o.k}));if(out.length==3)break}return out}
function auto(c,salt=0){if(c.nf===-2)return autoSel(c,salt);const{top,R,LV,scr,nev}=amCands(c,salt);for(const o of top)amRefine(o,c,R,LV);const out=amPick(c,top);out.scr=scr;out.nev=nev.n;return out}
function evalC(o,c){const g=o.g,M=g.base*ladder(g),d0=c.amt>0?c.amt:Math.max(2*M,g.mg==='c'?+g.cb||0:0),Rf=run(o.cs,o.e,g,o.off,1,d0),Rt=run(o.cs.slice(o.tr),o.e.slice(o.tr),g,o.off+o.tr*g.tf,0,d0),sx=stress(g),worst=Math.min(...sx.map(x=>x.mn)),sf0=summ(Rf,d0),reserve=Math.max(1.5*-sf0.dd,-worst),need=M+reserve,dep=c.amt>0?c.amt:Math.max(need,g.mg==='c'?+g.cb||0:0),sf=summ(Rf,dep),st=summ(Rt,dep);
return{g,sf,st,sx,M,dep,reserve,need,fund:PAIRS[g.pair].f}}



/* ---------- гнучкі індикатори ----------
   Набір умов (CS) — масив груп; група — масив фільтрів. Набір виконано, якщо виконана БУДЬ-ЯКА група (АБО);
   група виконана, якщо виконані ВСІ її фільтри (І).
   Фільтр: {a, op, b}. Операнд: {t:'f', i, tf, p:[…]} — індикатор (FI) на таймфреймі tf (год; 0 — таймфрейм бота),
   або {t:'n', v} — число. op: '<', '>', 'xu' (перетинає вгору), 'xd' (перетинає вниз).
   Сигнальний фільтр: {a:{t:'s', i, tf}} — готовий сигнал (SIG) у напрямку угоди; op і b не потрібні.
   Значення — лише на закритих свічках (старший таймфрейм — остання закрита свічка, як ocTf).
   Дзеркало для Short нейтрального бота: осцилятор → f(x), рівень ціни → −x і парний рівень (верхня ↔ нижня смуга),
   число поряд із рівнем ціни → −v. Для бота Long або Short умови пишуться як є (без дзеркала). */
const FIC={i:'Індикатори',l:'Рівні ціни',t:'Час',s:'Сигнали'};
function smma(c,n){const o=[];let a=c[0];for(let i=0;i<c.length;i++){a=i?(a*(n-1)+c[i])/n:c[0];o.push(a)}return o}
function lsma(c,n){return c.map((_,i)=>{if(i<n-1)return c[i];let sx=0,sy=0,sxy=0,sxx=0;for(let j=0;j<n;j++){const y=c[i-n+1+j];sx+=j;sy+=y;sxy+=j*y;sxx+=j*j}const b=(n*sxy-sx*sy)/(n*sxx-sx*sx||1);return(sy-b*sx)/n+b*(n-1)})}
function alma(c,n,off=.85,sg=6){const m=off*(n-1),s=n/sg,w=[];let ws=0;for(let j=0;j<n;j++){const x=Math.exp(-((j-m)**2)/(2*s*s));w.push(x);ws+=x}
return c.map((_,i)=>{if(i<n-1)return c[i];let t=0;for(let j=0;j<n;j++)t+=w[j]*c[i-n+1+j];return t/ws})}
function vwma(A,n){const o=[];let pv=0,v=0;for(let i=0;i<A.length;i++){const x=A[i],q=+x.v||0;pv+=x.c*q;v+=q;if(i>=n){const y=A[i-n],r=+y.v||0;pv-=y.c*r;v-=r}o.push(v>0?pv/v:x.c)}return o}
function ehlers(c,n){const a=Math.exp(-1.414*Math.PI/n),b=2*a*Math.cos(1.414*Math.PI/n),c2=b,c3=-a*a,c1=1-c2-c3,o=[];
for(let i=0;i<c.length;i++)o.push(i<2?c[i]:c1*(c[i]+c[i-1])/2+c2*o[i-1]+c3*o[i-2]);return o}
function stdA(c,n){return c.map((_,i)=>{if(i<n-1)return 0;let s=0,q=0;for(let j=i-n+1;j<=i;j++){s+=c[j];q+=c[j]*c[j]}const m=s/n;return Math.sqrt(Math.max(q/n-m*m,0))})}
function rviA(c,n){const sd=stdA(c,10),u=[],d=[];for(let i=0;i<c.length;i++){const x=i?c[i]-c[i-1]:0;u.push(x>0?sd[i]:0);d.push(x<0?sd[i]:0)}
const U=ema(u,n),D=ema(d,n);return U.map((x,i)=>x+D[i]>0?100*x/(x+D[i]):50)}
function cmoA(c,n){return c.map((_,i)=>{if(i<n)return 0;let u=0,d=0;for(let j=i-n+1;j<=i;j++){const x=c[j]-c[j-1];if(x>0)u+=x;else d-=x}return u+d>0?100*(u-d)/(u+d):0})}
function stLine(A,n,m){const T=atr(A,n),o=[];let up=0,dn=0,dir=1;for(let i=0;i<A.length;i++){const x=A[i],mid=(x.h+x.l)/2,bu=mid+m*T[i],bl=mid-m*T[i];
if(!i){up=bu;dn=bl;o.push(bl);continue}const pc=A[i-1].c;up=bu<up||pc>up?bu:up;dn=bl>dn||pc<dn?bl:dn;if(dir>0&&x.c<dn)dir=-1;else if(dir<0&&x.c>up)dir=1;o.push(dir>0?dn:up)}return o}
function sarLine(A,st=.02,mx=.2){if(!A.length)return[];const o=[A[0].l];let up=true,sar=A[0].l,ep=A[0].h,af=st;
for(let i=1;i<A.length;i++){const x=A[i],p=A[i-1];sar=sar+af*(ep-sar);if(up){sar=Math.min(sar,p.l,i>1?A[i-2].l:p.l);if(x.l<sar){up=false;sar=ep;ep=x.l;af=st}else if(x.h>ep){ep=x.h;af=Math.min(mx,af+st)}}
else{sar=Math.max(sar,p.h,i>1?A[i-2].h:p.h);if(x.h>sar){up=true;sar=ep;ep=x.h;af=st}else if(x.l<ep){ep=x.l;af=Math.min(mx,af+st)}}o.push(sar)}return o}
function vortexA(A,n,plus){return A.map((x,i)=>{if(i<n)return 1;let vp=0,vm=0,tr=0;for(let j=i-n+1;j<=i;j++){const y=A[j],p=A[j-1];vp+=Math.abs(y.h-p.l);vm+=Math.abs(y.l-p.h);tr+=Math.max(y.h-y.l,Math.abs(y.h-p.c),Math.abs(y.l-p.c))}return tr>0?(plus?vp:vm)/tr:1})}
const donA=(A,n,k,sh)=>A.map((_,i)=>{const e=i-(sh?1:0);if(e<0)return k==='h'?A[i].h:A[i].l;return k==='h'?hhv(A,e,n,'h'):llv(A,e,n,'l')});
const ichA=(A,k)=>{const mid=(i,n)=>(hhv(A,i,n)+llv(A,i,n))/2;return A.map((x,i)=>{const j=Math.max(0,i-26);return k==='t'?mid(i,9):k==='k'?mid(i,26):k==='a'?(mid(j,9)+mid(j,26))/2:mid(j,52)})};
const mfvA=(A,n)=>smaA(A.map(x=>x.h>x.l?(x.c-x.o)/(x.h-x.l)*150:0),n);
const chaikin=(A,f,s)=>{let ad=0;const L=A.map(x=>{ad+=x.h>x.l?((x.c-x.l)-(x.h-x.c))/(x.h-x.l)*(+x.v||0):0;return ad});const a=ema(L,f),b=ema(L,s);return a.map((x,i)=>x-b[i])};
const aoA=A=>{const m=A.map(x=>(x.h+x.l)/2),a=smaA(m,5),b=smaA(m,34);return a.map((x,i)=>x-b[i])};
const macdL=(c,f,s)=>{const a=ema(c,f),b=ema(c,s);return a.map((x,i)=>x-b[i])};
/* реєстр: id → [назва, категорія, вид, параметри [[ключ, назва, типове]], обчислення (B, P) → масив, розігрів (P) → свічок, пара для дзеркала]
   вид: 'o' — осцилятор (дзеркало m), 'l' — рівень ціни, 'a' — без дзеркала; m — функція дзеркала осцилятора */
const N_=(k,n,v)=>[k,n,v];
/* дельта свічки: обсяг агресивних покупок (bv, свічки Binance) мінус продажів; без bv — оцінка за тілом свічки (позначено в підказці) */
const dqOf=x=>{const v=+x.v||0;return x.bv!=null?2*x.bv-v:x.h>x.l?v*(x.c-x.o)/(x.h-x.l):0};
const dltOf=x=>{const v=+x.v||0;return v>0?dqOf(x)/v*100:0};
/* фандинг і відкритий інтерес пари для поточного розрахунку умов (csEval ставить їх з A._fr/A._oi або з даних браузера) */
let FRX=null,OIX=null;
const FI={
vol:['Обсяг (базовий)','i','a',[],B=>B.map(x=>+x.v||0),()=>0],
volq:['Обсяг (номінальний), USDT','i','a',[],B=>B.map(x=>(+x.v||0)*x.c),()=>0],
dlt:['Дельта обсягу, % (покупці − продавці)','i','o',[N_('n','Згладжування, свічок',1)],(B,P)=>{const D=B.map(dltOf);return P.n>1?ema(D,P.n):D},P=>P.n,null,x=>-x],
cvd:['CVD — накопичена дельта за n свічок, % обсягу','i','o',[N_('n','Свічок',24)],(B,P)=>{const o=[];let sd=0,sv=0;for(let i=0;i<B.length;i++){const x=B[i],v=+x.v||0;sd+=dqOf(x);sv+=v;if(i>=P.n){const y=B[i-P.n];sd-=dqOf(y);sv-=+y.v||0}o.push(sv>0?sd/sv*100:0)}return o},P=>P.n,null,x=>-x],
fr:['Фандинг, % за 8 год','i','o',[],B=>{const F=FRX;if(!F||!F.length)return B.map(()=>0);let k=0;return B.map(x=>{while(k<F.length&&F[k].t<=x.t)k++;return k?F[k-1].r*100:0})},()=>0,null,x=>-x],
oi:['Відкритий інтерес: зміна за n свічок, %','i','a',[N_('n','Свічок',24)],(B,P)=>{const O=OIX;if(!O||!O.length)return B.map(()=>0);let k=0;const v=B.map(x=>{while(k<O.length&&O[k].t<=x.t)k++;return k?O[k-1].v:0});return v.map((x,i)=>i>=P.n&&v[i-P.n]>0&&x>0?(x/v[i-P.n]-1)*100:0)},P=>P.n],
vsp:['Детектор стрибків обсягу (× середнього)','i','a',[N_('n','Період',20)],(B,P)=>{const v=B.map(x=>+x.v||0),m=smaA(v,P.n);return v.map((x,i)=>m[i]>0?x/m[i]:1)},P=>P.n],
rsi:['RSI','i','o',[N_('n','Період',14)],(B,P)=>rsi(cl(B),P.n),P=>P.n*2,null,x=>100-x],
rvi:['RVI','i','o',[N_('n','Період',14)],(B,P)=>rviA(cl(B),P.n),P=>P.n*2+10,null,x=>100-x],
cci:['CCI','i','o',[N_('n','Період',20)],(B,P)=>cci(B,P.n),P=>P.n,null,x=>-x],
mfi:['MFI','i','o',[N_('n','Період',14)],(B,P)=>mfi(B,P.n),P=>P.n+1,null,x=>100-x],
cmo:['CMO','i','o',[N_('n','Період',14)],(B,P)=>cmoA(cl(B),P.n),P=>P.n+1,null,x=>-x],
wr:['Williams %R','i','o',[N_('n','Період',14)],(B,P)=>willr(B,P.n),P=>P.n,null,x=>-100-x],
stk:['Stochastic %K','i','o',[N_('n','Період',14)],(B,P)=>stoch(B,P.n),P=>P.n,null,x=>100-x],
std:['Stochastic %D (3)','i','o',[N_('n','Період',14)],(B,P)=>smaA(stoch(B,P.n),3),P=>P.n+3,null,x=>100-x],
srs:['Stochastic RSI','i','o',[N_('n','Період',14)],(B,P)=>stochRsi(cl(B),P.n),P=>P.n*2+3,null,x=>100-x],
crsi:['RSI Коннорса','i','o',[],B=>crsi(cl(B)),()=>101,null,x=>100-x],
adx:['ADX — сила тренду','i','a',[N_('n','Період',14)],(B,P)=>adx(B,P.n),P=>P.n*2],
vip:['Vortex VI+','i','a',[N_('n','Період',14)],(B,P)=>vortexA(B,P.n,1),P=>P.n+1,'vim'],
vim:['Vortex VI−','i','a',[N_('n','Період',14)],(B,P)=>vortexA(B,P.n,0),P=>P.n+1,'vip'],
atr:['ATR (у ціні)','i','a',[N_('n','Період',14)],(B,P)=>atr(B,P.n),P=>P.n*2],
atrp:['ATR%','i','a',[N_('n','Період',14)],(B,P)=>{const T=atr(B,P.n);return B.map((x,j)=>T[j]/x.c*100)},P=>P.n*2],
roc:['ROC — зміна ціни, %','i','o',[N_('n','Період',9)],(B,P)=>rocA(cl(B),P.n),P=>P.n+1,null,x=>-x],
pch:['% зміни ціни за N свічок','i','o',[N_('n','Свічок',24)],(B,P)=>rocA(cl(B),P.n),P=>P.n+1,null,x=>-x],
pcc:['% зміни свічки','i','o',[],B=>B.map(x=>x.o>0?(x.c/x.o-1)*100:0),()=>1,null,x=>-x],
bbw:['Ширина смуг Боллінджера, %','i','a',[N_('n','Період',20),N_('k','Відхилень',2)],(B,P)=>{const c=cl(B),[L,U]=bbands(c,P.n,P.k),m=smaA(c,P.n);return B.map((x,j)=>isFinite(L[j])&&m[j]>0?(U[j]-L[j])/m[j]*100:NaN)},P=>P.n],
bbp:['Bollinger %B (0 — нижня, 100 — верхня)','i','o',[N_('n','Період',20),N_('k','Відхилень',2)],(B,P)=>{const[L,U]=bbands(cl(B),P.n,P.k);return B.map((x,j)=>U[j]>L[j]&&isFinite(L[j])?(x.c-L[j])/(U[j]-L[j])*100:50)},P=>P.n,null,x=>100-x],
macd:['MACD — лінія','i','o',[N_('f','Швидка',12),N_('s','Повільна',26)],(B,P)=>macdL(cl(B),P.f,P.s),P=>P.s*2,null,x=>-x],
macs:['MACD — сигнальна (9)','i','o',[N_('f','Швидка',12),N_('s','Повільна',26)],(B,P)=>ema(macdL(cl(B),P.f,P.s),9),P=>P.s*2+9,null,x=>-x],
mach:['MACD — гістограма','i','o',[N_('f','Швидка',12),N_('s','Повільна',26)],(B,P)=>{const m=macdL(cl(B),P.f,P.s),g=ema(m,9);return m.map((x,i)=>x-g[i])},P=>P.s*2+9,null,x=>-x],
ao:['Чудовий осцилятор (AO)','i','o',[],B=>aoA(B),()=>34,null,x=>-x],
cho:['Осцилятор Чайкіна','i','o',[N_('f','Швидка',3),N_('s','Повільна',10)],(B,P)=>chaikin(B,P.f,P.s),P=>P.s*3,null,x=>-x],
wt:['VMC WaveTrend','i','o',[N_('a','Канал',10),N_('b','Середня',21)],(B,P)=>waveTrend(B,P.a,P.b)[0],P=>P.a+P.b*2,null,x=>-x],
mfv:['VMC Money Flow','i','o',[N_('n','Період',60)],(B,P)=>mfvA(B,P.n),P=>P.n,null,x=>-x],
c:['Ціна закриття','l','l',[],B=>cl(B),()=>0],o:['Ціна відкриття','l','l',[],B=>B.map(x=>x.o),()=>0],
h:['Максимум свічки','l','l',[],B=>B.map(x=>x.h),()=>0,'l'],l:['Мінімум свічки','l','l',[],B=>B.map(x=>x.l),()=>0,'h'],
ema:['EMA','l','l',[N_('n','Період',50)],(B,P)=>ema(cl(B),P.n),P=>P.n*2],sma:['SMA','l','l',[N_('n','Період',50)],(B,P)=>smaA(cl(B),P.n),P=>P.n],
wma:['WMA','l','l',[N_('n','Період',50)],(B,P)=>wma(cl(B),P.n),P=>P.n],hma:['Ковзне середнє Халла (HMA)','l','l',[N_('n','Період',55)],(B,P)=>hma(cl(B),P.n),P=>P.n+8],
smma:['SMMA','l','l',[N_('n','Період',50)],(B,P)=>smma(cl(B),P.n),P=>P.n*2],lsma:['LSMA','l','l',[N_('n','Період',25)],(B,P)=>lsma(cl(B),P.n),P=>P.n],
alma:['ALMA','l','l',[N_('n','Період',9)],(B,P)=>alma(cl(B),P.n),P=>P.n],vwma:['VWMA','l','l',[N_('n','Період',20)],(B,P)=>vwma(B,P.n),P=>P.n],
ess:['Ehlers SuperSmoother','l','l',[N_('n','Період',10)],(B,P)=>ehlers(cl(B),P.n),P=>P.n*3],
bbu:['Боллінджер — верхня','l','l',[N_('n','Період',20),N_('k','Відхилень',2)],(B,P)=>bbands(cl(B),P.n,P.k)[1],P=>P.n,'bbl'],
bbm:['Боллінджер — середня','l','l',[N_('n','Період',20)],(B,P)=>smaA(cl(B),P.n),P=>P.n],
bbl:['Боллінджер — нижня','l','l',[N_('n','Період',20),N_('k','Відхилень',2)],(B,P)=>bbands(cl(B),P.n,P.k)[0],P=>P.n,'bbu'],
kcu:['Канал Кельтнера — верхня','l','l',[N_('n','Період',20),N_('m','× ATR',2)],(B,P)=>{const e=ema(cl(B),P.n),T=atr(B,P.n);return e.map((x,j)=>x+P.m*T[j])},P=>P.n*2,'kcl'],
kcl:['Канал Кельтнера — нижня','l','l',[N_('n','Період',20),N_('m','× ATR',2)],(B,P)=>{const e=ema(cl(B),P.n),T=atr(B,P.n);return e.map((x,j)=>x-P.m*T[j])},P=>P.n*2,'kcu'],
dcu:['Канал Дончиана — верхня','l','l',[N_('n','Період',20)],(B,P)=>donA(B,P.n,'h',0),P=>P.n,'dcl'],
dcl:['Канал Дончиана — нижня','l','l',[N_('n','Період',20)],(B,P)=>donA(B,P.n,'l',0),P=>P.n,'dcu'],
tzu:['Turtle Zone (Upper)','l','l',[N_('n','Період',20)],(B,P)=>donA(B,P.n,'h',1),P=>P.n+1,'tzl'],
tzl:['Turtle Zone (Lower)','l','l',[N_('n','Період',20)],(B,P)=>donA(B,P.n,'l',1),P=>P.n+1,'tzu'],
stl:['SuperTrend — лінія','l','l',[N_('n','Період ATR',10),N_('m','Множник',3)],(B,P)=>stLine(B,P.n,P.m),P=>P.n*2],
sar:['Parabolic SAR','l','l',[],B=>sarLine(B),()=>10],
ten:['Ichimoku — Tenkan','l','l',[],B=>ichA(B,'t'),()=>9],kij:['Ichimoku — Kijun','l','l',[],B=>ichA(B,'k'),()=>26],
spa:['Ichimoku — Span A','l','l',[],B=>ichA(B,'a'),()=>52,'spb'],spb:['Ichimoku — Span B','l','l',[],B=>ichA(B,'b'),()=>78,'spa'],
ctr:['Тренд свічок (поспіль зелених + / червоних −)','i','o',[],B=>{let k=0;return B.map(x=>{k=x.c>x.o?(k>0?k+1:1):x.c<x.o?(k<0?k-1:-1):0;return k})},()=>0,null,x=>-x],
mru:['Канал Mean reversion — верхня','l','l',[N_('n','Період',50),N_('m','× ATR (1 — слабкі, 2 — середні, 3 — сильні)',2)],(B,P)=>{const s=smaA(cl(B),P.n),T=atr(B,P.n);return s.map((x,j)=>x+P.m*T[j])},P=>P.n*2,'mrl'],
mrl:['Канал Mean reversion — нижня','l','l',[N_('n','Період',50),N_('m','× ATR (1 — слабкі, 2 — середні, 3 — сильні)',2)],(B,P)=>{const s=smaA(cl(B),P.n),T=atr(B,P.n);return s.map((x,j)=>x-P.m*T[j])},P=>P.n*2,'mru'],
dow:['День тижня (1 — пн … 7 — нд)','t','a',[],B=>B.map(x=>(new Date(x.t).getUTCDay()+6)%7+1),()=>0],
dom:['День місяця','t','a',[],B=>B.map(x=>new Date(x.t).getUTCDate()),()=>0],
hod:['Година доби (UTC)','t','a',[],B=>B.map(x=>new Date(x.t).getUTCHours()),()=>0]};
const fiP=(id,p)=>{const d=FI[id]?FI[id][3]:[],o={};d.forEach(([k,,v],j)=>{const x=Array.isArray(p)?+p[j]:NaN;o[k]=isFinite(x)&&x>0?x:v});return o};
const csOn=cs=>Array.isArray(cs)&&cs.some(gr=>Array.isArray(gr)&&gr.length>0);
const csIsNew=C=>Array.isArray(C)&&C.length>0&&Array.isArray(C[0]);
/* серія операнда, вирівняна по свічках бота (NaN — розігрів або ще немає закритої свічки старшого ТФ) */
function fiSeries(A,tfb,o,mir){const F=FI[o.i];if(!F)return A.map(()=>NaN);const id=mir&&F[6]?F[6]:o.i,G=FI[id],P=fiP(id,o.p),H=Math.max(+o.tf||tfb,tfb),wu=G[5](P),
key='fi'+id+'|'+H+'|'+JSON.stringify(P),base=memo(A,key,()=>{if(H<=tfb){const v=G[4](A,P);return A.map((_,j)=>j>=wu?v[j]:NaN)}
const T=memo(A,'oct'+H,()=>ocTf(A,H,tfb)),v=G[4](T.B,P);return T.m.map(j=>j>=wu?v[j]:NaN)});if(!mir)return base;
return G[2]==='o'?base.map(G[7]):G[2]==='l'?base.map(x=>-x):base}
function sigSeries(A,tfb,o){const H=Math.max(+o.tf||tfb,tfb),f=SIG[o.i];if(!f)return A.map(()=>0);
return memo(A,'fs'+o.i+'|'+H,()=>{if(H<=tfb){const s=f(A,DEF);return A.map((_,j)=>j>=60?s[j]:0)}const T=memo(A,'oct'+H,()=>ocTf(A,H,tfb)),s=f(T.B,DEF);return T.m.map(j=>j>=60?s[j]:0)})}
/* набір умов → масив true/false по свічках A; d — напрям угоди, mir — дзеркало для Short нейтрального бота */
function csEval(A,g,cs,d=1,mir=false){const n=A.length,tfb=g.tf||1,out=new Array(n).fill(false);if(!csOn(cs))return out;{const pp=g.pair?pairOf(g.pair):'';FRX=A._fr||frOf(pp);OIX=A._oi||oiOf(pp)}
for(const gr of cs){if(!Array.isArray(gr)||!gr.length)continue;const parts=[];let bad=false;
for(const f of gr){if(!f||!f.a){bad=true;break}
if(f.a.t==='s'){const s=sigSeries(A,tfb,f.a);parts.push(i=>s[i]===d);continue}
if(f.a.t!=='f'||!FI[f.a.i]){bad=true;break}const ka=FI[f.a.i][2],a=fiSeries(A,tfb,f.a,mir);
let b;if(f.b&&f.b.t==='f'&&FI[f.b.i])b=fiSeries(A,tfb,f.b,mir);else{let v=f.b?+f.b.v:NaN;if(!isFinite(v)){bad=true;break}if(mir&&ka==='l')v=-v;b=v}
const B=typeof b==='number'?()=>b:i=>b[i],op=f.op;
parts.push(op==='>'?i=>a[i]>B(i):op==='xu'?i=>i>0&&a[i]>B(i)&&a[i-1]<=B(i-1):op==='xd'?i=>i>0&&a[i]<B(i)&&a[i-1]>=B(i-1):i=>a[i]<B(i))}
if(bad)continue;for(let i=0;i<n;i++)if(!out[i]&&parts.every(p=>p(i)))out[i]=true}return out}
/* свічок таймфрейму бота, потрібних набору умов (для сервера: біржа дає до 1000) */
function csNeed(g,cs){if(!csOn(cs))return 0;const tfb=g.tf||1;let n=0;const op=o=>{if(!o)return;const H=Math.max(+o.tf||tfb,tfb);
const w=o.t==='f'&&FI[o.i]?FI[o.i][5](fiP(o.i,o.p)):o.t==='s'?60:0;n=Math.max(n,Math.ceil((w*2+3)*H/tfb))};for(const gr of cs)if(Array.isArray(gr))for(const f of gr)if(f){op(f.a);op(f.b)}return n}
const flexNeed=g=>{let n=0;for(const cs of[g.fe,g.fes,g.fx,g.fsl])n=Math.max(n,csNeed(g,cs));if(Array.isArray(g.oc))for(const C of g.oc)if(csIsNew(C))n=Math.max(n,csNeed(g,C));return n};
/* перевірка набору умов: '' — гаразд, інакше текст помилки */
function csBad(g,cs,what){if(!Array.isArray(cs))return'';const tfb=g.tf||1;
for(const gr of cs)for(const f of gr||[]){if(!f||!f.a)return`${what}: порожній фільтр.`;const chk=o=>{if(o.t==='f'&&!FI[o.i]||o.t==='s'&&!SIG[o.i])return`${what}: невідомий індикатор.`;if(o.tf&&o.tf<tfb)return`${what}: інтервал фільтра не може бути меншим за таймфрейм бота (${typeof tfl==='function'?tfl(tfb):tfb+' год'}).`;return''};
let e=chk(f.a);if(e)return e;if(f.a.t==='s')continue;if(!['<','>','xu','xd'].includes(f.op))return`${what}: не вибрано порівняння.`;
if(f.b&&f.b.t==='f'){e=chk(f.b);if(e)return e}else if(!f.b||!isFinite(+f.b.v))return`${what}: вкажіть число для порівняння.`}return''}
/* ---------- Okavo Pilot: гнучкі набори з заданою кількістю фільтрів ----------
   Шаблони фільтрів для Long (R — генератор випадкових чисел, H — старший інтервал або 0). Для Short бот отримує
   віддзеркалений набір (csMirror), для нейтрального — Long-набір (Short дзеркалиться в рушії). */
const FT=[['fr',R=>({a:{t:'f',i:'fr',tf:0,p:[]},op:'<',b:{t:'n',v:pick(R,[0,.003,.005,.008])}})],
['cvd',(R,H)=>({a:{t:'f',i:'cvd',tf:H,p:[pick(R,[12,24,48])]},op:'<',b:{t:'n',v:pick(R,[-4,-2,0])}})],
['rsi',(R,H)=>({a:{t:'f',i:'rsi',tf:H,p:[pick(R,[7,14])]},op:'<',b:{t:'n',v:pick(R,[25,30,35,40])}})],
['wr',R=>({a:{t:'f',i:'wr',tf:0,p:[14]},op:'<',b:{t:'n',v:pick(R,[-80,-85,-90])}})],
['stk',R=>({a:{t:'f',i:'stk',tf:0,p:[14]},op:'<',b:{t:'n',v:pick(R,[15,20,25])}})],
['cci',R=>({a:{t:'f',i:'cci',tf:0,p:[20]},op:'<',b:{t:'n',v:pick(R,[-100,-150])}})],
['mfi',R=>({a:{t:'f',i:'mfi',tf:0,p:[14]},op:'<',b:{t:'n',v:pick(R,[20,25,30])}})],
['cmo',R=>({a:{t:'f',i:'cmo',tf:0,p:[14]},op:'<',b:{t:'n',v:pick(R,[-30,-40,-50])}})],
['roc',(R,H)=>({a:{t:'f',i:'roc',tf:H,p:[9]},op:'<',b:{t:'n',v:pick(R,[-1,-2,-3,-5])}})],
['pch',R=>({a:{t:'f',i:'pch',tf:0,p:[24]},op:'<',b:{t:'n',v:pick(R,[-3,-5,-8])}})],
['bb',R=>({a:{t:'f',i:'c',tf:0,p:[]},op:'<',b:{t:'f',i:'bbl',tf:0,p:[20,pick(R,[2,2.5])]}})],
['kc',R=>({a:{t:'f',i:'c',tf:0,p:[]},op:'<',b:{t:'f',i:'kcl',tf:0,p:[20,pick(R,[1.5,2])]}})],
['tz',R=>({a:{t:'f',i:'c',tf:0,p:[]},op:'<',b:{t:'f',i:'tzl',tf:0,p:[pick(R,[10,20])]}})],
['mr',R=>({a:{t:'f',i:'c',tf:0,p:[]},op:'<',b:{t:'f',i:'mrl',tf:0,p:[50,pick(R,[1,2,3])]}})],
['emaT',(R,H)=>({a:{t:'f',i:'c',tf:H,p:[]},op:'>',b:{t:'f',i:'ema',tf:H,p:[pick(R,[50,100,200])]}})],
['emaX',R=>({a:{t:'f',i:'c',tf:0,p:[]},op:'xu',b:{t:'f',i:'ema',tf:0,p:[pick(R,[9,20,50])]}})],
['st',(R,H)=>({a:{t:'f',i:'c',tf:H,p:[]},op:'>',b:{t:'f',i:'stl',tf:H,p:[10,3]}})],
['adxT',R=>({a:{t:'f',i:'adx',tf:0,p:[14]},op:'>',b:{t:'n',v:pick(R,[20,25,30])}})],
['adxR',R=>({a:{t:'f',i:'adx',tf:0,p:[14]},op:'<',b:{t:'n',v:pick(R,[20,25])}})],
['atr',R=>({a:{t:'f',i:'atrp',tf:0,p:[14]},op:'>',b:{t:'n',v:pick(R,[.3,.5,1])}})],
['vsp',R=>({a:{t:'f',i:'vsp',tf:0,p:[20]},op:'>',b:{t:'n',v:pick(R,[1.5,2,3])}})],
['mach',R=>({a:{t:'f',i:'mach',tf:0,p:[12,26]},op:'xu',b:{t:'n',v:0}})],
['ao',R=>({a:{t:'f',i:'ao',tf:0,p:[]},op:'xu',b:{t:'n',v:0}})],
['wt',R=>({a:{t:'f',i:'wt',tf:0,p:[10,21]},op:'<',b:{t:'n',v:pick(R,[-40,-53,-60])}})],
['vip',R=>({a:{t:'f',i:'vip',tf:0,p:[14]},op:'xu',b:{t:'f',i:'vim',tf:0,p:[14]}})],
['sig',R=>({a:{t:'s',i:pick(R,['psar','st','macd','ema','rsi','bb','sqz','wt']),tf:0}})]];
/* старший інтервал для фільтрів тренду: ×4 від таймфрейму бота (не більше доби), інакше — ТФ бота */
const ftH=tf=>tf<1?1:tf<4?4:tf<24?24:0;
function flexPick(R,n,tf){const ids=FT.map(x=>x[0]),out=[],used=new Set;let guard=0;
while(out.length<n&&guard++<200){const j=R()*FT.length|0,id=ids[j];if(used.has(id)||(id.startsWith('adx')&&(used.has('adxT')||used.has('adxR'))))continue;used.add(id);
const H=R()<.35?ftH(tf):0;out.push(FT[j][1](R,H))}return[out]}
/* мутація: змінити поріг / параметр одного фільтра або замінити фільтр іншим шаблоном */
function flexMut(R,cs,tf){const G=JSON.parse(JSON.stringify(cs)),gr=G[0],j=R()*gr.length|0;
if(R()<.5){const ids=new Set(gr.map(f=>f.a.t==='s'?'sig':f.b&&f.b.t==='f'?f.b.i:f.a.i));for(let t=0;t<20;t++){const k=R()*FT.length|0,f=FT[k][1](R,R()<.35?ftH(tf):0),key=f.a.t==='s'?'sig':f.b&&f.b.t==='f'?f.b.i:f.a.i;if(!ids.has(key)){gr[j]=f;break}}}
else{const f=gr[j];if(f.b&&f.b.t==='n'&&f.b.v!==0)f.b.v=+(f.b.v*(R()<.5?.85:1.15)).toFixed(3);else if(f.a.t==='f'&&f.a.p&&f.a.p.length)f.a.p[0]=Math.max(2,Math.round(f.a.p[0]*(R()<.5?.75:1.3)))}return G}
/* дзеркальний набір для бота Short (умови як є): осцилятор — f(v) і протилежне порівняння; рівні ціни — парний рівень і протилежне порівняння */
function csMirror(cs){const fl={'<':'>','>':'<',xu:'xd',xd:'xu'};return(cs||[]).map(gr=>(gr||[]).map(f=>{if(!f.a||f.a.t==='s')return f;const A=FI[f.a.i];if(!A)return f;
const sw=o=>o&&o.t==='f'&&FI[o.i]&&FI[o.i][6]?{...o,i:FI[o.i][6]}:o;
if(A[2]==='o'&&f.b&&f.b.t==='n')return{...f,op:fl[f.op],b:{t:'n',v:+A[7](+f.b.v).toFixed(6)}};
if(A[2]==='l')return{...f,a:sw(f.a),op:fl[f.op],b:f.b&&f.b.t==='f'?sw(f.b):f.b};
if(A[2]==='a'&&A[6])return{...f,a:sw(f.a),b:f.b&&f.b.t==='f'?sw(f.b):f.b};return f}))}
const csName=cs=>(cs&&cs[0]||[]).map(f=>f.a.t==='s'?(SGN[f.a.i]||f.a.i):`${(FI[f.a.i]||[f.a.i])[0].split(' — ')[0].split(' (')[0]}${f.a.tf?'·'+(typeof tfl==='function'?tfl(f.a.tf):f.a.tf+'г'):''} ${({'<':'<','>':'>',xu:'↗',xd:'↘'})[f.op]} ${f.b&&f.b.t==='f'?(FI[f.b.i]||[f.b.i])[0].split(' — ')[0]:f.b?f.b.v:''}`).join(' · ');
/* «Розрахувати» в конструкторі: підбір порогів і періодів наявних гнучких фільтрів входу (індикатори не змінюються).
   Як в Okavo Pilot: навчання — перша половина періоду, відбір — до 70 %, останні 30 % не використовуються.
   Повертає {g, before, after} або null, якщо даних замало. */
function flexTune(g,per,iters=60,seed=1){if(!csOn(g.fe))return null;const tf=g.tf||1,A=aggC(hist(dk(g)),tf),k=Math.min(A.length,Math.floor(per/tf));if(k<200)return null;
const R=rng(seed*7919+k),cs=A.slice(-k),o={c:{amt:0},A,cs,off:(A.length-k)*tf,t1:Math.floor(k*.5),tr:Math.floor(k*.7),k};
const ev=gg=>{const e=entry(A,gg).slice(-k),q={...o,g:gg,e},r=amEval(q,gg);if(!r)return null;Object.assign(q,r);amRob(q);return q};
const tweak=fe=>{const G=JSON.parse(JSON.stringify(fe)),all=G.flat(),f=all[R()*all.length|0];if(!f||f.a.t==='s')return G;
if(f.b&&f.b.t==='n'&&isFinite(+f.b.v)){const v=+f.b.v;f.b.v=+(v===0?(R()<.5?-1:1)*.5:v*(R()<.5?1-.1-.15*R():1+.1+.15*R())).toFixed(4)}
else{const o2=R()<.5||!(f.b&&f.b.t==='f')?f.a:f.b,P=FI[o2.i]?FI[o2.i][3]:[];if(P.length){const j=R()*P.length|0,cur=fiP(o2.i,o2.p),key=P[j][0],nv=Math.max(2,Math.round(cur[key]*(R()<.5?.75:1.3)));o2.p=P.map(([kk])=>kk===key?nv:cur[kk])}}return G};
const b0=ev(g);let best=b0;for(let t=0;t<iters;t++){const gg={...g,fe:tweak((best||b0||{g}).g.fe)},q=ev(gg);if(q&&q.ok&&(!best||q.rob>best.rob)&&(!b0||q.v.pnl>=b0.v.pnl))best=q} // краще — стійкіше й не менш прибуткове на відборі
return{g:best?best.g:g,before:b0,after:best}}
/* ---------- Грід-бот (g.grd = 1) ----------
   Діапазон від ціни запуску: qlo нижче, qhi вище (частки), qn рівнів (2…200), арифметичні або геометричні (qg).
   Комірка i — між рівнями L[i] і L[i+1], однакова кількість q на комірку (сума бота × плече ÷ кількість комірок ÷ середній рівень).
   Комірка «тримається» (h[i] = 1), коли куплено на L[i] і чекає продажу на L[i+1]: ціна вниз до L[i] — купівля, вгору до L[i+1] — продаж.
   Позиція = q × (Σh − K): Long — K = 0 (завжди ≥ 0), Short — K = кількість комірок (завжди ≤ 0), нейтральний — K = Σh на старті (0 на старті).
   Старт: комірки вище ціни запуску тримаються (Long купує їх ринком, Short — продає решту ринком, нейтральний — без позиції).
   Угода (запис tr) — повний оберт комірки: повернення до стартового стану (прибуток ≈ q × крок мінус комісії мейкера); стоп — окремий запис.
   Свічка: бича — open → low → high → close, ведмежа — open → high → low → close; кожна комірка — не більше одного виконання за свічку
   (сервер ставить зустрічний ордер лише після виконання, раз на 5 хв — модель не рахує обертів усередині свічки).
   qsl — стоп за межею діапазону (Long — нижче нижньої, Short — вище верхньої, нейтральний — обидва боки), закриття ринком.
   qrs — перезапуск: Long — коли ціна вийшла вище діапазону (усе продано), Short — нижче, а також після стопу (через паузу g.cd). */
const gridOn=g=>!!(g&&+g.grd);
const QMAX=200;
/* рівні від ціни запуску p0; lp — округлення до кроку ціни біржі */
/* g.qa > 0 — крок сітки за волатильністю: крок ≈ qa × ATR(14) %, діапазон по обидва боки = крок × qn / 2 (не більше 30 %); ap — ATR у частках ціни */
const gridW=(g,ap)=>+g.qa>0&&ap>0?Math.min(.3,+g.qa*ap*Math.max(2,Math.round(+g.qn||2))/2):0;
/* ATR(14) за Вайлдером у частках останньої ціни — та сама формула, що gatr у бота (для показу сітки до старту) */
function gridAp(A){let at=0,pc=0;for(const r of A||[]){const tr=pc>0?Math.max(r.h-r.l,Math.abs(r.h-pc),Math.abs(r.l-pc)):r.h-r.l;at=at>0?(at*13+tr)/14:tr;pc=r.c}return A&&A.length>=14&&pc>0?at/pc:0}
function gridLv(g,p0,lp=x=>x,ap=0){const n=Math.max(2,Math.min(QMAX,Math.round(+g.qn||2))),w=gridW(g,ap),lo=p0*(1-(w||+g.qlo||0)),hi=p0*(1+(w||+g.qhi||0)),L=[];
if(!(lo>0&&hi>lo))return[];for(let k=0;k<=n;k++)L.push(lp(+g.qg?lo*(hi/lo)**(k/n):lo+(hi-lo)*k/n));for(let k=1;k<L.length;k++)if(!(L[k]>L[k-1]))return[];return L}
/* кількість на комірку: уся сума бота з плечем розподілена між комірками */
function gridQ(g,L,qty){const n=L.length-1;if(n<1)return 0;let s=0;for(let k=0;k<n;k++)s+=L[k];return qty(g.base*(g.lev||1)/n,s/n)}
class GridBot extends Bot{
constructor(g,fr,flt){super(g,fr,flt);this.gs=null;this.lc=0;this.at=0;this.pc=0;this.an=0}
/* ATR(14) за Вайлдером по закритих свічках — для кроку сітки за волатильністю (g.qa); зберігається в стані сервера (at, pc) */
gatr(r){const tr=this.pc>0?Math.max(r.h-r.l,Math.abs(r.h-this.pc),Math.abs(r.l-this.pc)):r.h-r.l;this.at=this.at>0?(this.at*13+tr)/14:tr;this.pc=r.c;this.an=(this.an||0)+1}
/* виконання ордера: dq > 0 купівля, < 0 продаж; середня ціна позиції й реалізований результат (у cum), комісія fr */
gfill(dq,x,fr){const s=this.gs,P=s.P,a=Math.abs(dq),sg=Math.sign(dq);let A=s.A;if(!a)return;
if(!P||Math.sign(P)===sg)A=(A*Math.abs(P)+x*a)/(Math.abs(P)+a);else{const c=Math.min(a,Math.abs(P));this.cum+=c*(x-A)*Math.sign(P);if(a>Math.abs(P)+1e-12)A=x}
this.cum-=fr*x*a;s.P=P+dq;if(Math.abs(s.P)<1e-12){s.P=0;A=0}s.A=A}
/* виконання комірки: ±1 до Σh; позиція — точно q × (Σh − K), без накопичення похибки */
gcell(sg,x){const s=this.gs;s.c+=sg;this.gfill(sg*s.q,x,this.fmk);s.P=s.q*(s.c-s.K);if(!s.P)s.A=0}
gstart(i,r,h){const g=this.g;if(+g.qa>0&&!(this.an>=14&&this.at>0))return;const L=gridLv(g,r.c,x=>this.lp(x,false),this.at/r.c);if(L.length<3)return;const q=gridQ(g,L,(s,px)=>this.qty(s,px));if(!q)return;
const n=L.length-1,H=L.slice(0,n).map((_,k)=>L[k+1]>r.c?1:0),c0=H.reduce((a,b)=>a+b,0),d=g.d,K=d>0?0:d<0?n:c0;
this.gs={L,q,h:H,b:d>0?H.map(()=>0):d<0?H.map(()=>1):H.slice(),e:H.map(()=>r.c),et:H.map(()=>r.t),c:0,K,P:0,A:0,p0:r.c,t0:r.t,i0:h,c0,r0:this.cum};
/* стартова позиція ринком: Long — комірки вище ціни, Short — нижче */
const s=this.gs,P0=q*(c0-K);s.c=c0;if(P0){this.gfill(P0,r.c,this.ft);s.P=P0}this.lc=r.c;this.nd++;this.gpos(r)}
/* модельна «позиція» для показу й еквіті (eqv рушія) */
gpos(r){const s=this.gs;if(!s||!s.P){this.pos=null;return}const q=Math.abs(s.P);let n=0;for(let k=0;k<s.h.length;k++)n+=s.h[k]!==s.b[k];
this.pos={q,cost:q*s.A,real:0,fd:this.pos&&this.pos.fd||0,d:Math.sign(s.P),n,first:s.p0,last:r?r.c:s.p0,peak:s.p0,t1:0,f:[{t:s.t0,p:s.p0,k:'e'}],gr:1,L:s.L}}
gclose(x,r,h,kind){const s=this.gs,r0=this.cum,dd=Math.sign(s.P)||(this.g.d||1);if(s.P)this.gfill(-s.P,x,this.ft);s.P=0;
this.tr.push({i:h,ts:r.t,pnl:this.cum-r0,n:1,d:dd,liq:kind==='liq'?1:0,sl:kind==='sl'?1:0,...(kind==='rg'?{rg:1}:{}),fd:0,gr:1,f:[{t:s.t0,p:s.p0,k:'e'},{t:r.t,p:x,k:'x'}]});
if(kind==='sl'||kind==='liq')this.hs=1;this.gs=null;this.pos=null}
step(i,r,en,h=i){const g=this.g;this.gatr(r);
if(!this.gs){if(!en||i<this.cd||(g.sls&&this.hs)||this.wp||(g.maxd>0&&this.nd>=g.maxd))return;if(this.hs&&!+g.qrs)return;this.gstart(i,r,h);return}
/* режим ринку змінився на недозволений (g.rgx): сітку закрити ринком */
if(+g.rgx&&+g.rgm>0&&!en){this.gclose(r.c*(1-Math.sign(this.gs.P||0)*(g.slip||0)),r,h,'rg');this.cd=i+1;return}
if(this.pos){this.fund(r);this.cum+=this.pos.real;this.pos.real=0}
const s=this.gs,L=s.L,n=L.length-1,d=g.d,lo=L[0],hi=L[n],sl=+g.qsl>0?+g.qsl:0,slLo=sl&&d>=0?lo*(1-sl):0,slHi=sl&&d<=0?hi*(1+sl):0,mv=new Uint8Array(n),mrg=g.mg==='c'?+g.cb||g.base:g.base;
const up=r.c>=r.o,path=[r.o,...(up?[r.l,r.h]:[r.h,r.l]),r.c];let cur=this.lc||r.o;
const done=(k,x)=>{/* оберт комірки завершено: повернулась до стартового стану */const dir=s.b[k]?-1:1,pnl=dir*(x-s.e[k])*s.q-this.fmk*(x+s.e[k])*s.q;
this.tr.push({i:h,ts:r.t,pnl,n:1,d:dir,liq:0,sl:0,fd:0,gr:1,f:[{t:s.et[k],p:s.e[k],k:'e'},{t:r.t,p:x,k:'x'}]})};
for(const x of path){
if(x<cur){for(let k=n-1;k>=0;k--){if(mv[k]||s.h[k]||L[k]<x||L[k]>=cur)continue;s.h[k]=1;mv[k]=1;this.gcell(1,L[k]);if(s.h[k]===s.b[k])done(k,L[k]);else{s.e[k]=L[k];s.et[k]=r.t}}}
else if(x>cur){for(let k=0;k<n;k++){if(mv[k]||!s.h[k]||L[k+1]>x||L[k+1]<=cur)continue;s.h[k]=0;mv[k]=1;this.gcell(-1,L[k+1]);if(s.h[k]===s.b[k])done(k,L[k+1]);else{s.e[k]=L[k+1];s.et[k]=r.t}}}
cur=x;
/* стоп за межею діапазону — ринком з прослизанням */
if(slLo&&x<=slLo){this.gclose(slLo*(1-(g.slip||0)),r,h,'sl');this.cd=i+g.cd+1;return}
if(slHi&&x>=slHi){this.gclose(slHi*(1+(g.slip||0)),r,h,'sl');this.cd=i+g.cd+1;return}
/* ліквідація: збиток сітки досяг маржі (ізольована — сума бота, перехресна — баланс cb) */
if(s.P){const u=this.cum-s.r0+s.P*(x-s.A);if(u<=-mrg*.95){this.gclose(x,r,h,'liq');this.tr[this.tr.length-1].pnl=Math.min(this.tr[this.tr.length-1].pnl,-mrg);if(g.mg==='c')this.wp=1;this.cd=i+g.cd+1;return}}}
this.lc=r.c;
/* перезапуск: Long — ціна вище діапазону (усе продано), Short — нижче; нейтральний — лише через стоп */
if(+g.qrs&&((d>0&&r.c>hi&&!s.P)||(d<0&&r.c<lo&&!s.P))){this.gs=null;this.pos=null;if(en)this.gstart(i,r,h);return}
this.gpos(r)}
eqv(r){const s=this.gs;if(!s||!s.P)return this.cum;const v=Math.abs(s.P)*r.c;return this.cum+s.P*(r.c-s.A)-this.ft*v}}
/* бот за типом налаштувань: грід або DCA */
const mkBot=(g,fr,flt)=>gridOn(g)?new GridBot(g,fr,flt):new Bot(g,fr,flt);
/* перевірка налаштувань гріда для форми: діапазон, рівні, крок проти комісій, мінімальний ордер біржі */
function gridBad(g,px){if(+g.qa>0){if(!(g.qa>=.1&&g.qa<=5))return'Крок за волатильністю: від 0,1 до 5 ATR.';if(!(g.qn>=2&&g.qn<=QMAX))return'Кількість рівнів: від 2 до '+QMAX+'.';return''}
if(!(g.qlo>0&&g.qlo<.95))return'Нижня межа: від 0 до 95 % нижче ціни.';if(!(g.qhi>0&&g.qhi<=5))return'Верхня межа: більше 0 %.';
if(!(g.qn>=2&&g.qn<=QMAX))return'Кількість рівнів: від 2 до '+QMAX+'.';const fm=g.fmk!=null?g.fmk:g.fut?.0002:.001,st=g.qg?((1+g.qhi)/(1-g.qlo))**(1/g.qn)-1:(g.qlo+g.qhi)/g.qn/(1-g.qlo);
if(st<=2*fm*1.5)return`Крок сітки ${(st*100).toFixed(3)} % майже не покриває комісії (${(2*fm*100).toFixed(2)} % за оберт). Зменште кількість рівнів або розширте діапазон.`;
if(typeof fltOf==='function'&&px>0){const b=new Bot(g),L=gridLv(g,px,x=>b.lp(x,false)),q=gridQ(g,L,(s,p)=>b.qty(s,p));if(!q)return`Сума ${g.base} USDT замала для ${g.qn} рівнів: ордер на рівень менший за мінімум біржі. Зменште кількість рівнів або збільште суму.`}return''}
/* крок сітки (частка) — для підказки у формі */
const gridStep=g=>g.qg?((1+g.qhi)/(1-g.qlo))**(1/g.qn)-1:(g.qlo+g.qhi)/g.qn;
/* ---------- Okavo Pilot для гріда: напрям, діапазон, рівні, стоп, плече ----------
   Ті самі частини історії, що й для DCA: навчання 0–50 %, відбір 50–70 %, перевірка 70–100 % (підбір її не бачить).
   1) однакові стартові варіанти для кожного напряму (таблиця scr); 2) для 6 найкращих — повний перебір параметрів (два проходи);
   3) вибір за стійкістю (amRob, amPick). Грід не має сигналу входу — сітка запускається одразу. */
const QAM={qa:[0,.25,.5,1],qlo:[.03,.05,.08,.12,.2,.3],qhi:[.03,.05,.08,.12,.2,.3],qn:[10,20,30,40,60,80,120,160,200],qg:[0,1],qsl:[0,.03,.06,.1],qrs:[1,0]};
function gridAuto(c){const tf=c.tf||1,H=hist(dk(c)),A=aggC(H,tf),k=Math.floor(c.per/tf);if(k<60||k>A.length)return Object.assign([],{scr:[],nev:0});
const t1=Math.floor(k*.5),tr=Math.floor(k*.7),cs=A.slice(-k),off=(A.length-k)*tf,nev={n:0},RG=[amRg(c)],mxL=c.fut===0?1:maxLev(c.pair,c.ex),LV=c.lev?[Math.min(c.lev,mxL)]:(c.ch===1?[1,2]:c.ch===3?[1,2,3,5]:[1,2,3]).filter(x=>x<=mxL),e=cs.map(()=>true),scr=[],cand=[];
const C={...c,rr:0,on:0,trend:0},base=g=>{const b=c.amt>0?c.amt*(c.ch===1?.6:c.ch===3?.9:.75):100;return b>=5?b:0};
const T=cs.map(()=>true),ev=(o,g)=>{if(gridBad(g,cs[0].c))return null;const e=+g.rgm>0?rgF(cs,g):T,x=amEval({...o,e},g);if(x)x.e=e;return x};
for(const d of c.fut===0?[1]:c.dr===9?[0]:c.dr?[c.dr]:[1,-1,0]){const o={c:C,A:cs,cs,off:0,t1,tr,k,nev,e};let best=null;
for(const r of [.05,.1,.2])for(const qn of [20,60,120]){const g=normG({...DEF,pair:c.pair,ex:c.ex,grd:1,d,tf,rgm:amRg(c),fut:c.fut,lev:LV[(LV.length-1)>>1],qlo:r,qhi:r,qn,qg:0,qsl:.06,qrs:1,name:'Грід '+(d>0?'Long':d<0?'Short':'нейтральний')});g.base=base(g);if(!g.base)continue;
const x=ev(o,g);if(x&&(!best||x.sc>best.sc))best=x}
scr.push({name:'Грід '+(d>0?'Long':d<0?'Short':'нейтральний'),tf,d,ok:!!best,n:best?best.s.n:0,roi:best?best.s.roi:0,ddp:best?best.s.ddp:0,sc:best?best.sc:-1e9});if(best)cand.push({...o,...best,e:best.e})}
for(const o of cand){for(let pass=0;pass<2;pass++){let mv=0;for(const [p,V] of [...Object.entries(QAM),['lev',LV],['rgm',RG],['rgx',[0,1]]]){if(p==='lev'&&!o.g.fut)continue;if(p==='rgx'&&!(o.g.rgm>0))continue;for(const v of V){if(o.g[p]===v)continue;const g={...o.g,[p]:v},x=ev(o,g);nev.n++;if(x&&x.sc>o.sc){o.g=g;o.s=x.s;o.sc=x.sc;o.e=x.e;mv=1}}}if(!mv)break}amRob(o)}
const out=amPick(C,cand).map(x=>({...x,off}));out.scr=scr;out.nev=nev.n;return out}
/* стоп за діапазоном (ціни) для показу: Long — нижче нижньої межі, Short — вище верхньої, нейтральний — обидва */
function gridStops(g,L){const sl=+g.qsl>0?+g.qsl:0,d=g.d;return{lo:sl&&d>=0?L[0]*(1-sl):0,hi:sl&&d<=0?L[L.length-1]*(1+sl):0}}
/* ---------- Okavo Pilot для трендового бота ----------
   Один вхід за ансамблем Дончіана (dne), вихід — Chandelier за ATR (xs = chx) або жорсткий стоп; тейку немає (тренд не обрізається).
   Перебір: період ансамблю, множник ATR виходу, стоп, плече; ті самі частини історії й вибір за стійкістю, що й для DCA. */
const TAM={dnp:[10,15,20,30,40,55],chk:[2,2.5,3,4,5],sl:[.03,.05,.08,.12]};
function trendAuto(c){const tf0=c.tf?[c.tf]:[1,4,12,24],nev={n:0},scr=[],cand=[],mxL=c.fut===0?1:maxLev(c.pair,c.ex),LV=c.lev?[Math.min(c.lev,mxL)]:(c.ch===1?[1,2]:c.ch===3?[1,2,3,5]:[1,2,3]).filter(x=>x<=mxL),H=hist(dk(c));
for(const tf of tf0){const A=aggC(H,tf),k=Math.floor(c.per/tf);if(k<160||k>A.length)continue;const t1=Math.floor(k*.5),tr=Math.floor(k*.7),cs=A.slice(-k),off=(A.length-k)*tf;
for(const d of c.fut===0?[1]:c.dr===9?[0]:c.dr?[c.dr]:[1,-1,0]){const name='Тренд (Дончіан) '+(d>0?'Long':d<0?'Short':'нейтральний');let best=null;
const mk=p=>{const g=normG({...DEF,pair:c.pair,ex:c.ex,trd:1,sg:['dne'],k:1,d,tf,fut:c.fut,orders:1,tp:10,trail:0,xs:'chx',rgm:0,vs:c.vs?1:0,name,lev:LV[(LV.length-1)>>1],...p});g.base=amBase(c,g);return g.base?g:null};
const ev=g=>{const o={c:{...c,rr:0,on:0,mn:5},A,cs,off,t1,tr,k,nev,e:entry(A,g).slice(-k)},x=amEval(o,g);return x?{...o,...x}:null};
for(const dnp of [20,40])for(const chk of [3,4]){const g=mk({dnp,chk,sl:.08});if(!g)continue;const x=ev(g);if(x&&(!best||x.sc>best.sc))best=x}
scr.push({name,tf,d,ok:!!best,n:best?best.s.n:0,roi:best?best.s.roi:0,ddp:best?best.s.ddp:0,sc:best?best.sc:-1e9});if(best)cand.push(best)}}
cand.sort((a,b)=>b.sc-a.sc);const top=cand.slice(0,6);
for(const o of top){for(let pass=0;pass<2;pass++){let mv=0;for(const [p,V] of [...Object.entries(TAM),['lev',LV]]){if(p==='lev'&&!o.g.fut)continue;for(const v of V){if(o.g[p]===v)continue;const g={...o.g,[p]:v};g.base=amBase(c,g);if(!g.base)continue;
const e=p==='dnp'?entry(o.A,g).slice(-o.k):o.e,x=amEval({...o,e},g);if(x&&x.sc>o.sc){o.g=g;o.s=x.s;o.sc=x.sc;o.e=e;mv=1}}}if(!mv)break}amRob(o)}
const out=amPick({...c,trend:0},top);out.scr=scr;out.nev=nev.n;return out}
/* ---------- зони покупців і продавців, зони ліквідацій, хвилі Елліотта ----------
   Усе рахується лише за закритими свічками: зона чи хвиля з'являється на свічці, яка її підтверджує, і не раніше.
   Для Short — дзеркально (на перевернутих свічках або парним індикатором, FI[id][6]).
   1) Зона покупців: база з 1–4 «нудних» свічок (тіло ≤ половини діапазону або діапазон ≤ 0,8 ATR), після якої імпульсна свічка (тіло ≥ m×ATR)
      закривається вище бази. Зона — від мінімуму до максимуму бази, діє n свічок; пробита (закриття нижче) або двічі
      протестована — більше не діє. Реакція — свічка торкнулась свіжої зони й закрилась у ній або вище.
   2) Зони ліквідацій — оцінка без даних біржі (як у «теплових картах»): позиції, відкриті біля кожного свінгу,
      ліквідуються при плечі 10/25/50/100× на ціні e×(1 ∓ 1/L ± 0,5 %). Вага — об'єм свінг-свічки до середнього.
      Рівень знято, коли ціна його пройшла. Відстань, коли зони немає, — 100 %. Зона — скупчення рівнів у смузі 0,5 % з вагою ≥ w.
   3) Хвилі Елліотта — строга автоматична розмітка за зигзагом (розворот ≥ m×ATR):
      хвиля 2 не нижче початку 1-ї й відкат 38–89 %; хвиля 3 вища за вершину 1-ї й не найкоротша;
      хвиля 4 не заходить у зону 1-ї; корекція A-B-C: B нижче за початок, C нижче за кінець A. */
const ZFAR=100,ZBASE=4,ZBR=.8,ZMM=.005,ZLEV=[10,25,50,100],ZBAND=.005,ZSW=3;
/* перевернуті свічки: Short-логіка = Long-логіка на них (ціни зі знаком мінус) */
/* базова («нудна») свічка: тіло не більше половини діапазону або діапазон ≤ 0,8 ATR */
const zBase=(y,t)=>Math.abs(y.c-y.o)<=.5*(y.h-y.l)||y.h-y.l<=ZBR*t;
const invC=A=>memo(A,'inv',()=>A.map(x=>({t:x.t,o:-x.o,h:-x.l,l:-x.h,c:-x.c,v:x.v})));
/* зони покупців: {in, dist, Z} — реакція (1/0), відстань до найближчої свіжої зони нижче, % (0 — ціна в зоні), список зон */
function sdZones(A,m,n){const T=atr(A,14),N=A.length,inn=new Array(N).fill(0),dist=new Array(N).fill(ZFAR),Z=[];let act=[];
for(let i=0;i<N;i++){const x=A[i];
/* 1. дія наявних зон на свічці i (зони, створені раніше) */
let hit=0;const nx=[];for(const z of act){if(i-z.at>n){z.e=i;continue}
if(x.l<=z.hi){if(x.c>=z.lo&&z.t<2)hit=1;if(!z.ins){z.t++;z.ins=1}}else z.ins=0;
if(x.c<z.lo||z.t>=2&&!z.ins){z.e=i;continue}nx.push(z)}act=nx;inn[i]=hit;
/* 2. нова зона: імпульс на свічці i після бази */
if(i>ZBASE+14&&x.c>x.o&&x.c-x.o>=m*T[i-1]){let j=i-1,lo=Infinity,hi=-Infinity;while(j>=i-ZBASE&&zBase(A[j],T[j])){lo=Math.min(lo,A[j].l);hi=Math.max(hi,A[j].h);j--}
if(j<i-1&&x.c>hi){const z={s:j+1,at:i,lo,hi,t:0,ins:0,e:-1};act.push(z);Z.push(z)}}
let best=ZFAR;for(const z of act){const d=x.c<=z.hi?0:(x.c-z.hi)/Math.abs(x.c)*100;if(d<best)best=d}dist[i]=best}
return{in:inn,dist,Z}}
const sdOf=(A,m,n,s)=>memo(A,'sd'+s+'|'+m+'|'+n,()=>sdZones(s<0?invC(A):A,m,n));
/* рівні ліквідацій від свінгів: side 1 — Long (нижче ціни), −1 — Short (вище); {sw, dist, L}:
   sw — вага рівнів, знятих на свічці i; dist — відстань до найближчої зони (скупчення ≥ w) з того боку, %; L — рівні */
function liqLevels(A,side,w){const N=A.length,v=A.map(x=>+x.v||0),av=smaA(v,50),sw=new Array(N).fill(0),dist=new Array(N).fill(ZFAR),L=[];let act=[];
const piv=[];for(let j=ZSW;j+ZSW<N;j++){let lo=true,hi=true;for(let q=j-ZSW;q<=j+ZSW&&(lo||hi);q++){if(q===j)continue;if(A[q].l<=A[j].l)lo=false;if(A[q].h>=A[j].h)hi=false}
if(lo)piv.push({at:j+ZSW,e:A[j].l,j});if(hi)piv.push({at:j+ZSW,e:A[j].h,j})}piv.sort((a,b)=>a.at-b.at);let pi=0;
for(let i=0;i<N;i++){const x=A[i];let s=0;const nx=[];
for(const l of act){if(i-l.at>400){l.e=i;continue}if(side>0?x.l<=l.p:x.h>=l.p){s+=l.w;l.e=i;continue}nx.push(l)}act=nx;sw[i]=s;
while(pi<piv.length&&piv[pi].at<=i){const p=piv[pi++],k=av[p.j]>0?Math.min(3,Math.max(.5,v[p.j]/av[p.j])):1;
for(const Lv of ZLEV){const lv={p:p.e*(1-side*(1/Lv-ZMM)),w:k,at:i,L:Lv,e:-1};if(side>0?lv.p<x.c:lv.p>x.c){act.push(lv);L.push(lv)}}}
/* найближче скупчення з вагою ≥ w (смуга ZBAND від найближчого рівня) */
const ls=act.slice().sort((a,b)=>side>0?b.p-a.p:a.p-b.p);
for(let a=0;a<ls.length;a++){let t=0;for(let b=a;b<ls.length&&Math.abs(ls[b].p/ls[a].p-1)<=ZBAND;b++)t+=ls[b].w;if(t>=w){dist[i]=Math.abs(ls[a].p/x.c-1)*100;break}}}
return{sw,dist,L}}
const lqOf=(A,s,w)=>memo(A,'lq'+s+'|'+w,()=>liqLevels(A,s,w));
/* «ліквідації щойно зняті»: за останні 3 свічки знято вагу ≥ w і свічка закрилась назад за знятий рівень (розворот) */
function liqSweep(A,s,w){const q=lqOf(A,s,w),N=A.length,o=new Array(N).fill(0);for(let i=0;i<N;i++){let t=0;for(let k=Math.max(0,i-2);k<=i;k++)t+=q.sw[k];
const x=A[i];o[i]=t>=w&&(s>0?x.c>(x.h+x.l)/2:x.c<(x.h+x.l)/2)?1:0}return o}
/* зигзаг: точки розвороту, підтверджені на свічці at (ціна відійшла від екстремуму на m×ATR) */
function zigzag(A,m){const T=atr(A,14),P=[];let dir=0,ei=0,ep=0,hi=0,lo=0;
for(let i=0;i<A.length;i++){const x=A[i],th=m*T[i];
if(!dir){if(x.h>=A[hi].h)hi=i;if(x.l<=A[lo].l)lo=i;
if(A[hi].h-x.c>=th&&hi<i){P.push({j:hi,p:A[hi].h,k:'H',at:i});dir=-1;ei=hi+1;ep=A[ei].l;for(let k=ei;k<=i;k++)if(A[k].l<=ep){ep=A[k].l;ei=k}}
else if(x.c-A[lo].l>=th&&lo<i){P.push({j:lo,p:A[lo].l,k:'L',at:i});dir=1;ei=lo+1;ep=A[ei].h;for(let k=ei;k<=i;k++)if(A[k].h>=ep){ep=A[k].h;ei=k}}continue}
if(dir>0){if(x.h>=ep){ep=x.h;ei=i}else if(ep-x.c>=th){P.push({j:ei,p:ep,k:'H',at:i});dir=-1;ep=x.l;ei=i}}
else{if(x.l<=ep){ep=x.l;ei=i}else if(x.c-ep>=th){P.push({j:ei,p:ep,k:'L',at:i});dir=1;ep=x.h;ei=i}}}return P}
/* хвилі Елліотта на свічках A (Long; для Short — ті самі правила на перевернутих свічках):
   w3 — 1, поки йде хвиля 3 (після підтвердженої хвилі 2, ціна не нижче її дна); c — 1 після завершеної корекції A-B-C
   (до нового розвороту або падіння нижче C); w5 — 1, поки йде або щойно завершилась хвиля 5; W — розмітка для графіка */
function elliott(A,m){const N=A.length,P=zigzag(A,m),w3=new Array(N).fill(0),c=new Array(N).fill(0),w5=new Array(N).fill(0),W=[];
const imp=(p)=>{const[a,b,d,e,f]=p,w1=b.p-a.p,w3=e.p-d.p;return a.k==='L'&&d.p>a.p&&(b.p-d.p)/w1<=.886&&e.p>b.p&&w3>=w1*.618&&(!f||f.p>b.p)};
let st=null;
for(let q=0;q<P.length;q++){const p=P[q],from=p.at,to=q+1<P.length?P[q+1].at:N,S=P.slice(Math.max(0,q-5),q+1),k=S.length,g=i=>S[k-1-i];st=null;
if(p.k==='L'&&k>=3){const[a,b,d]=[g(2),g(1),g(0)],r=(b.p-d.p)/(b.p-a.p);if(d.p>a.p&&r>=.382&&r<=.886)st={t:'w3',lo:d.p,mk:[[a,'0'],[b,'1'],[d,'2']]}}
if(p.k==='L'&&k>=5){const s=[g(4),g(3),g(2),g(1),g(0)];if(s[0].k==='L'&&imp([s[0],s[1],s[2],s[3]])&&s[4].p>s[1].p)st={t:'w5',mk:s.map((x,j)=>[x,''+j])}}
if(p.k==='H'&&k>=6){const s=[g(5),g(4),g(3),g(2),g(1),g(0)],w1=s[1].p-s[0].p,w3=s[3].p-s[2].p,w5=s[5].p-s[4].p;
if(s[0].k==='L'&&imp(s.slice(0,5))&&s[4].p>s[1].p&&!(w3<w1&&w3<w5))st={t:'w5',mk:s.map((x,j)=>[x,''+j])}}
if(p.k==='L'&&k>=4){const[h0,a,b,cc]=[g(3),g(2),g(1),g(0)];if(h0.k==='H'&&b.p<h0.p&&cc.p<a.p&&(h0.p-a.p)>0&&(b.p-cc.p)/(h0.p-a.p)>=.618&&(b.p-cc.p)/(h0.p-a.p)<=2.618&&(!st||st.t!=='w5'))st={t:'c',lo:cc.p,mk:[[h0,'0'],[a,'A'],[b,'B'],[cc,'C']]}}
if(!st)continue;W.push({...st,at:from});
for(let i=from;i<to;i++){if(st.lo!=null&&A[i].c<st.lo)break;(st.t==='w3'?w3:st.t==='c'?c:w5)[i]=1}}
return{w3,c,w5,W,P}}
const ewOf=(A,m,s)=>memo(A,'ew'+s+'|'+m,()=>elliott(s<0?invC(A):A,m));
/* реєстр (категорія 'z'): кожен індикатор має парний для дзеркала Short */
FIC.z='Зони й хвилі';
const ZP=[N_('m','Імпульс, × ATR',1.2),N_('n','Діє свічок',300)],LP=[N_('w','Мін. вага зони',3)],EP=[N_('m','Розворот зигзага, × ATR',3)];
Object.assign(FI,{
dzin:['Зона покупців: реакція (1/0)','z','a',ZP,(B,P)=>sdOf(B,P.m,P.n,1).in,P=>60,'szin'],
szin:['Зона продавців: реакція (1/0)','z','a',ZP,(B,P)=>sdOf(B,P.m,P.n,-1).in,P=>60,'dzin'],
dzd:['Відстань до зони покупців нижче, %','z','a',ZP,(B,P)=>sdOf(B,P.m,P.n,1).dist,P=>60,'szd'],
szd:['Відстань до зони продавців вище, %','z','a',ZP,(B,P)=>sdOf(B,P.m,P.n,-1).dist,P=>60,'dzd'],
lxl:['Ліквідації Long щойно зняті (1/0)','z','a',LP,(B,P)=>liqSweep(B,1,P.w),P=>60,'lxs'],
lxs:['Ліквідації Short щойно зняті (1/0)','z','a',LP,(B,P)=>liqSweep(B,-1,P.w),P=>60,'lxl'],
ldu:['Відстань до зони ліквідацій Short вище, %','z','a',LP,(B,P)=>lqOf(B,-1,P.w).dist,P=>60,'ldd'],
ldd:['Відстань до зони ліквідацій Long нижче, %','z','a',LP,(B,P)=>lqOf(B,1,P.w).dist,P=>60,'ldu'],
ew3:['Елліотт: іде хвиля 3 вгору (1/0)','z','a',EP,(B,P)=>ewOf(B,P.m,1).w3,P=>60,'ew3s'],
ew3s:['Елліотт: іде хвиля 3 вниз (1/0)','z','a',EP,(B,P)=>ewOf(B,P.m,-1).w3,P=>60,'ew3'],
ewc:['Елліотт: завершена корекція A-B-C вниз (1/0)','z','a',EP,(B,P)=>ewOf(B,P.m,1).c,P=>60,'ewcs'],
ewcs:['Елліотт: завершена корекція A-B-C вгору (1/0)','z','a',EP,(B,P)=>ewOf(B,P.m,-1).c,P=>60,'ewc'],
ew5:['Елліотт: хвиля 5 вгору (1/0)','z','a',EP,(B,P)=>ewOf(B,P.m,1).w5,P=>60,'ew5s'],
ew5s:['Елліотт: хвиля 5 вниз (1/0)','z','a',EP,(B,P)=>ewOf(B,P.m,-1).w5,P=>60,'ew5']});
/* шаблони для Okavo Pilot (вхід Long; для Short — дзеркало) */
const zf=(i,p,op,v)=>({a:{t:'f',i,tf:0,p},op,b:{t:'n',v}});
FT.push(['dz',R=>zf('dzin',[pick(R,[1,1.2,1.5]),300],'>',.5)],['dzd',R=>zf('dzd',[1.2,300],'<',pick(R,[.5,1,2]))],
['lx',R=>zf('lxl',[pick(R,[2,3,5])],'>',.5)],['ld',R=>zf('ldu',[pick(R,[2,3])],'<',pick(R,[1,2,3]))],
['ew3',R=>zf('ew3',[pick(R,[2,3,4])],'>',.5)],['ewc',R=>zf('ewc',[pick(R,[2,3,4])],'>',.5)],['ew5',R=>zf('ew5',[pick(R,[2,3,4])],'<',.5)]);
/* для графіка: свіжі зони покупців і продавців, найближчі зони ліквідацій, остання розмітка хвиль (індекс свічки й мітка) */
function gzView(A,o={}){const n=A.length,out={sd:[],lq:[],ew:[]};if(n<60)return out;const m=o.m||1.2,last=A[n-1];
for(const s of [1,-1]){const Z=sdOf(A,m,300,s).Z.filter(z=>z.e<0).slice(-3);for(const z of Z)out.sd.push(s>0?{s,lo:z.lo,hi:z.hi}:{s,lo:-z.hi,hi:-z.lo})}
for(const s of [1,-1]){const L=lqOf(A,s,3).L.filter(l=>l.e<0),cl=[];L.sort((a,b)=>s>0?b.p-a.p:a.p-b.p);
for(let a=0;a<L.length&&cl.length<3;a++){let w=0,b=a;for(;b<L.length&&Math.abs(L[b].p/L[a].p-1)<=ZBAND;b++)w+=L[b].w;if(w>=3){const sl=L.slice(a,b);cl.push({s,p:sl.reduce((x,l)=>x+l.p*l.w,0)/w,w,L:[...new Set(sl.map(l=>l.L))].sort((x,y)=>x-y)});a=b-1}}out.lq.push(...cl)}
for(const s of [1,-1]){const E=ewOf(A,o.em||3,s).W.slice(-1)[0];if(E&&E.at>n-150)out.ew.push({s,at:E.at,t:E.t,mk:E.mk.map(([p,l])=>({j:p.j,p:s>0?p.p:-p.p,l}))})}
out.ew.sort((a,b)=>b.at-a.at);out.ew=out.ew.slice(0,1);out.c=last.c;return out}
/* ---------- Okavo Pilot: самостійний підбір фільтрів під пару (c.nf === −2) ----------
   Ті самі частини історії, що й в auto(): навчання 0–50 %, відбір 50–70 %, перевірка 70–100 % (підбір її не бачить).
   1) основа — звичайний пошук auto(): таймфрейм, напрям, готова стратегія, сітка (amCands, amRefine);
   2) до кожного з 12 кандидатів по одному додаються фільтри бібліотеки: спершу бектест кожного варіанта шаблонів FT,
      далі лише 12 найкращих; фільтр лишається, якщо стійкість (навчання + відбір) росте щонайменше на 25 %
      (c.nf2 > 0 — рівно стільки фільтрів);
   2а) окремо — найкращий фільтр бібліотеки як самостійний сигнал входу на сітці кандидата (selSolo);
   кандидати з менш ніж SELMV угодами на відборі не пропонуються (результат за 1–2 угоди — випадковість);
   3) порівнюються варіанти виходу: трейлінг, кілька тейків, вихід за сигналом, без стопу (якщо стоп «авто»).
   Реальні свічки (10 пар, рік, перевірка поза підбором): у плюсі 67 % ботів проти 68 % у готових стратегій — фільтри
   додаються не гірше, але й чуда не роблять; без стопу — 83 % у плюсі, проте найгірша просадка −52 % замість −23 %.
   Генератор віддає прогрес ({p: 0…1, t: текст}), результат — останнім ({done: [...]}). autoSel() — синхронна обгортка. */
const NOSL=.95,SELMV=8; // SELMV — мінімум угод на відборі (50–70 %) для самостійного підбору
 // «без стопу»: стоп так далеко, що на практиці не спрацьовує; страхує перехресна маржа з балансом
/* налаштування стопу Okavo Pilot: c.sm 0 — авто (порівняти зі стопом і без), 1 — завжди зі стопом, 2 — без стопу */
function amNoStop(c,g){const base=c.amt>0?amBase({...c,sm:2},g)||g.base:g.base,M=base*ladder(g);return{sl:NOSL,mg:'c',base,cb:c.amt>0?c.amt:Math.round(3*M)}}
function amStopFix(c,g){return c.sm===2?{...g,...amNoStop(c,g)}:g}
/* усі варіанти шаблонів FT для таймфрейму tf (детерміновано): кожен шаблон із різними порогами й інтервалами */
function ftAll(tf){const seen=new Set,out=[],H=ftH(tf);for(const [id,fn] of FT)for(let s=1;s<=40;s++)for(const h of [0,H]){const f=fn(rng(s*977+(h?13:0)),h),k=JSON.stringify(f);if(seen.has(k))continue;seen.add(k);out.push({id,f})}return out}
const ftKey=x=>x.id.startsWith('adx')?'adx':x.id;
/* готова стратегія як набір: k з n сигналів → групи з усіх поєднань по k */
function strCS(sg,k){const out=[],rec=(i,a)=>{if(a.length===k){out.push(a.map(x=>({a:{t:'s',i:x,tf:0}})));return}for(let j=i;j<sg.length;j++)rec(j+1,[...a,sg[j]])};rec(0,[]);return out}
/* варіанти виходу для набору: вихід за сигналом — віддзеркалений вхідний шаблон (перекупленість для Long) */
const XT=[[{a:{t:'f',i:'rsi',tf:0,p:[14]},op:'>',b:{t:'n',v:65}}],[{a:{t:'f',i:'rsi',tf:0,p:[14]},op:'>',b:{t:'n',v:72}}],[{a:{t:'f',i:'stk',tf:0,p:[14]},op:'>',b:{t:'n',v:80}}],
[{a:{t:'f',i:'c',tf:0,p:[]},op:'>',b:{t:'f',i:'bbu',tf:0,p:[20,2]}}]];
function selExits(c,g){const rr=c.rr>0,V=rr?[]:[{trail:.005},{trail:.01},{tps:[[g.tp,.5],[g.tp*2,.5]]},{tps:[[g.tp,.3],[g.tp*2,.3],[g.tp*3.5,.4]]}];
/* стоп/тейк (c.rr): вихід за сигналом лише з прибутком не менше тейку — співвідношення не порушується */
for(const x of XT){const fx=g.d<0?csMirror([x]):[x];if(!rr)V.push({fx,xmin:g.tp*.5});V.push({fx,xmin:g.tp,tp:10})}
if(amNoStopOk(c)&&g.fut)V.push(amNoStop(c,g));return V}
/* додати фільтр бібліотеки до бота: до кожної групи входу (готова стратегія стає набором сигналів), для Short — дзеркально */
function selAdd(g,f){const ff=g.d<0?csMirror([[f]])[0][0]:f,G=g.flx&&csOn(g.fe)?g.fe:strCS(g.sg,g.k),n0=g.n0||g.name;
return{...g,flx:1,fe:G.map(gr=>[...gr,ff]),sg:['rsi'],k:1,n0,name:g.name+' + '+csName([[ff]])}}
/* жадібне додавання фільтрів до кандидата: спершу кожен варіант бібліотеки, далі — лише 12 найкращих */
function selBoost(o,c,ALL){const nf=c.nf2>0?c.nf2:0,MX=nf||5,used=new Set;let pool=ALL,added=0;
while(added<MX){const R=[];for(const x of pool){if(used.has(ftKey(x)))continue;const g=selAdd(o.g,x.f),e=entry(o.A,g).slice(-o.k),q={...o,e},r=amEval(q,g);if(!r)continue;Object.assign(q,r);amRob(q);R.push({x,q})}
if(!R.length)break;R.sort((a,b)=>b.q.rob-a.q.rob);if(pool===ALL)pool=R.slice(0,12).map(y=>y.x);const b=R[0];
if(!nf&&!(b.q.ok&&b.q.v.n>=Math.max(SELMV,o.v.n*.6)&&b.q.rob>o.rob+Math.max(1,Math.abs(o.rob)*.25)))break;
Object.assign(o,{g:b.q.g,e:b.q.e,s:b.q.s,sc:b.q.sc,v:b.q.v,ok:b.q.ok,rob:b.q.rob});used.add(ftKey(b.x));added++}
return added}
/* фільтр бібліотеки як самостійний сигнал входу на сітці кандидата o: найкращий за стійкістю, з активністю на відборі */
function selSolo(o,c,lib){let best=null;for(const x of lib){const ff=o.g.d<0?csMirror([[x.f]])[0][0]:x.f,g={...o.g,flx:1,fe:[[ff]],sg:['rsi'],k:1,n0:'',name:'Фільтр: '+csName([[ff]])},e=entry(o.A,g).slice(-o.k),q={...o,e},r=amEval(q,g);
if(!r)continue;Object.assign(q,r);amRob(q);if(q.ok&&q.v.n>=SELMV&&(!best||q.rob>best.rob))best=q}return best}
function* autoSelG(c,salt=0){yield{p:.02,t:'Порівнюю стратегії й таймфрейми на однакових сітках…'};const{top,R,LV,scr,nev}=amCands({...c,nf:0,_sel:1},salt),ALL={},solo=[];
for(let i=0;i<top.length;i++){const o=top[i],lib=ALL[o.g.tf]||(ALL[o.g.tf]=ftAll(o.g.tf));yield{p:.05+.9*i/top.length,t:`Підбираю параметри й фільтри для варіанта ${i+1} з ${top.length} (${tfl0(o.g.tf)}, ${o.g.d>0?'Long':o.g.d<0?'Short':'нейтральний'})…`};
amRefine(o,c,R,LV);if(!c.nf2){const q=selSolo(o,c,lib);if(q){for(const f of selExits(c,q.g))amTry(q,f);solo.push(q)}}
selBoost(o,c,lib);for(const f of selExits(c,o.g))amTry(o,f)}
/* мінімальна активність: на відборі щонайменше SELMV угод (якщо таких кандидатів немає — усі) */
const pool=[...top,...solo],act=pool.filter(o=>o.v&&o.v.n>=SELMV),out=amPick(c,act.length?act:pool);out.scr=scr;out.nev=nev.n;yield{p:1,done:out,solo}}
const tfl0=tf=>typeof tfl==='function'?tfl(tf):tf+' год';
function autoSel(c,salt=0){let r=null;for(const x of autoSelG(c,salt))if(x.done)r=x.done;return r||[]}
/* ---------- Walk-forward: перевірка самого процесу підбору ----------
   Період ділиться на кроки. На кожному кроці параметри підбираються на вікні навчання (1/3 періоду),
   а найкраща конфігурація перевіряється на наступному вікні, якого підбір не бачив; потім усе зсувається.
   Тестові вікна йдуть одне за одним без перекриття й разом покривають останні 2/3 періоду. */
const minN=c=>{const F=fltOf({pair:c.pair,fut:c.fut});return F&&F.minN||5};
function sampleG(R,g0,c,LV){const orders=3+(R()*6|0),mult=pick(R,[1,1.1,1.2,1.3,1.5,1.7]),lev=pick(R,LV),U=ladder({orders,mult}),mnN=minN(c),base=c.amt>0?c.amt/U:Math.max(10,Math.ceil(mnN/(c.fut===0?1:lev)*1.05));if(base<5||base*(c.fut===0?1:lev)<mnN)return null;
return{g:{...g0,orders,mult,lev,base,step:pick(R,[.008,.012,.016,.022,.03]),smul:pick(R,[1,1.2,1.5]),tp:pick(R,[.005,.008,.012,.018]),sl:pick(R,[.04,.06,.08,.1]),trail:pick(R,[0,.005,.01])},dep:c.amt>0?c.amt:2*base*U}}
/* найкраща конфігурація на вікні [tS, tE): використовуються лише свічки, що закрились до tE */
function searchWin(c,tS,tE,salt,o={}){const H=hist(dk(c)),R=rng((c.amt|0)*7+c.pair.length*7919+salt*101+13),mxL=c.fut===0?1:maxLev(c.pair,c.ex),LV=c.lev?[Math.min(c.lev,mxL)]:[1,2,3].filter(x=>x<=mxL);let top=null;
for(const tf of c.tf?[c.tf]:[1,4,12,24,168]){const A=aggC(H,tf),W=tfMs(tf),i0=lbT(A,tS);let i1=i0;while(i1<A.length&&A[i1].t+W<=tE)i1++;if(i1-i0<60)continue;
for(const[name,sg,kk]of STR)for(const d of c.dr?[c.dr]:[1,-1]){if(d<0&&c.fut===0)continue;const g0=normG({...DEF,pair:c.pair,ex:c.ex,sg,k:kk,d,tf,rm:pick(R,[30,35,40]),fut:c.fut,name}),e=entry(A,g0);
for(let j=0;j<(o.ns||8);j++){const q=sampleG(R,g0,c,LV);if(!q)continue;const Rn=run(A.slice(i0,i1),e.slice(i0,i1),q.g,0,0,q.dep),s=summ(Rn,q.dep);if(s.n<(o.mn||5))continue;
const sc=s.roi+2*s.ddp-(s.liq?500:0)-(s.broke?500:0);if(!top||sc>top.sc)top={g:q.g,dep:q.dep,sc,s}}}}return top}
/* межі кроків walk-forward */
function wfPlan(c,o={}){const H=hist(dk(c));if(!H.length)return null;const folds=o.folds||8,end=H[H.length-1].t+H1,start=Math.max(H[0].t,end-c.per*H1),span=Math.floor((end-start)/H1),trH=Math.floor(span/3),teH=Math.floor((span-trH)/folds);
if(teH<24)return null;const P=[];for(let f=0;f<folds;f++){const trS=start+f*teH*H1,trE=trS+trH*H1,teE=f===folds-1?end:trE+teH*H1;P.push({f,trS,trE,teE})}return{P,trH,teH,folds}}
/* один крок: підбір на навчанні, перевірка на тесті */
function wfFold(c,p,o={}){const b=searchWin(c,p.trS,p.trE,p.f,o);if(!b)return{...p,none:1,pnl:0,roi:0,n:0,dd:0,ddp:0};
const H=hist(dk(c)),g=b.g,A=aggC(H,g.tf),W=tfMs(g.tf),j0=lbT(A,p.trE);let j1=j0;while(j1<A.length&&A[j1].t+W<=p.teE)j1++;
const e=entry(A,g),s=summ(run(A.slice(j0,j1),e.slice(j0,j1),g,0,0,b.dep),b.dep);
return{...p,g,dep:b.dep,is:{roi:b.s.roi,n:b.s.n,ddp:b.s.ddp},pnl:s.pnl,roi:s.roi,n:s.n,dd:s.dd,ddp:s.ddp,liq:s.liq}}
/* підсумок: частка прибуткових тестів, сумарна дохідність тестів, WFE = темп тестів / темп навчання */
function wfSum(F,plan){const D2=F.filter(x=>!x.none),n=D2.length,pos=D2.filter(x=>x.pnl>0).length,oos=D2.reduce((a,x)=>a+x.roi,0);
const hrs=x=>(x.teE-x.trE)/H1,isR=n?D2.reduce((a,x)=>a+x.is.roi,0)/n/plan.trH:0,ooR=n?D2.reduce((a,x)=>a+x.roi/hrs(x),0)/n:0,wfe=isR>0?ooR/isR:null;
const worst=n?Math.min(...D2.map(x=>x.roi)):0,liq=D2.reduce((a,x)=>a+(x.liq||0),0);
const verdict=n<3?'мало':oos>0&&pos/n>=.6&&wfe!=null&&wfe>=.5&&!liq?'стабільна':oos<=0||pos/n<.4?'нестабільна':'сумнівна';
return{F,n,pos,folds:F.length,oos,wfe,worst,liq,verdict,trH:plan.trH,teH:plan.teH}}
function wfo(c,o={}){const plan=wfPlan(c,o);if(!plan)return null;return wfSum(plan.P.map(p=>wfFold(c,p,o)),plan)}


/* ---------- Міні-графік біля стакану (v55): чиста логіка без мережі й DOM ----------
   Свічки K: [{t,o,h,l,c,v}] за зростанням часу. Зони підтримки й опору — з розворотів (локальних максимумів і мінімумів),
   рівні дня — з денних свічок, теплокарта — заявки стакану по рядках ціни, ліквідації — з потоку allLiquidation Bybit,
   малюнки користувача — горизонтальні рівні (h), похилі лінії (t) і зони (z). */
const CH_TF={1:6e4,5:3e5,15:9e5,30:18e5,60:36e5,240:144e5,D:864e5};
/* свічка з потоку kline Bybit → {t,o,h,l,c,v}; оновлення останньої або нова в кінці; не більше max */
function kRow(x){return{t:+x.start,o:+x.open,h:+x.high,l:+x.low,c:+x.close,v:+x.volume}}
function kAdd(K,k,max=600){if(!(k&&k.t>0&&k.h>0))return K;const l=K[K.length-1];if(l&&l.t===k.t)K[K.length-1]=k;else if(!l||k.t>l.t){K.push(k);if(K.length>max)K.splice(0,K.length-max)}return K}
/* середній діапазон свічки (ATR без гепів) за n останніх */
function chAtr(K,n=14){const L=K.slice(-n);return L.length?L.reduce((s,k)=>s+(k.h-k.l),0)/L.length:0}
/* зони підтримки й опору: розвороти (вершина вища за w свічок з обох боків), злиті в межах tol;
   лишаються зони з n ≥ minN дотиків, найсильніші першими; k — 'r' (опір, вище ціни) або 's' (підтримка) */
function chSR(K,{w=3,tol=0,minN=2,max=6}={}){if(K.length<2*w+3)return[];const last=K[K.length-1].c,tl=tol||Math.max(last*.0015,chAtr(K)*.6),P=[];
for(let i=w;i<K.length-w;i++){let hi=1,lo=1;for(let j=i-w;j<=i+w;j++){if(j===i)continue;if(K[j].h>K[i].h)hi=0;if(K[j].l<K[i].l)lo=0}if(hi)P.push(K[i].h);if(lo)P.push(K[i].l)}
P.sort((a,b)=>a-b);const G=[];for(const p of P){const g=G[G.length-1];if(g&&p-g.hi<=tl){g.hi=p;g.s+=p;g.n++}else G.push({lo:p,hi:p,s:p,n:1})}
return G.filter(g=>g.n>=minN).map(g=>{const p=g.s/g.n,pad=tl*.25;return{p,lo:g.lo-pad,hi:g.hi+pad,n:g.n,k:p>=last?'r':'s'}}).sort((a,b)=>b.n-a.n||Math.abs(a.p-last)-Math.abs(b.p-last)).slice(0,max)}
/* рівні дня з денних свічок (D — за зростанням часу: …, вчора, сьогодні) */
function chDay(D){const L=[],t=D[D.length-1],y=D[D.length-2];if(t){L.push({p:t.o,t:'Відкриття дня'},{p:t.h,t:'Максимум дня'},{p:t.l,t:'Мінімум дня'})}
if(y){L.push({p:y.h,t:'Максимум учора'},{p:y.l,t:'Мінімум учора'})}return L.filter(x=>x.p>0)}
/* теплокарта ліквідності: заявки стакану V в діапазоні [lo, hi], розкладені на rows рядків (згори вниз), у $ */
function chHeat(V,lo,hi,rows){const H=new Array(rows).fill(0);if(!(hi>lo)||rows<1)return H;const k=rows/(hi-lo);
for(const [p,q] of [...V.bids,...V.asks]){if(p<lo||p>hi)continue;const i=Math.min(rows-1,Math.floor((hi-p)*k));H[i]+=p*q}return H}
/* ліквідації з потоку: S='Buy' — ліквідували лонг (примусовий продаж), 'Sell' — шорт; L — за зростанням часу */
function chLiq(L,list,now,keep=864e5,max=2000){for(const x of list||[]){const v=+x.v,p=+x.p;if(v>0&&p>0)L.push({t:+x.T||now,s:x.S==='Buy'?1:-1,v,p,u:v*p})}
let i=0;while(i<L.length&&(now-L[i].t>keep||L.length-i>max))i++;if(i)L.splice(0,i);return L}
/* малюнки користувача: лише відомі види й скінченні числа; не більше max */
function chDrSan(L,max=60){return(Array.isArray(L)?L:[]).filter(d=>d&&(d.k==='h'?d.p>0:(d.k==='t'||d.k==='z')&&[d.t1,d.t2,d.p1,d.p2].every(Number.isFinite)&&d.p1>0&&d.p2>0)).slice(-max)
.map(d=>d.k==='h'?{k:'h',p:+d.p}:{k:d.k,t1:+d.t1,p1:+d.p1,t2:+d.t2,p2:+d.p2})}
/* відстань від точки (x, y) до малюнка в пікселях; X(t), Y(p) — перетворення в координати полотна */
function chHit(d,x,y,X,Y){if(d.k==='h')return Math.abs(Y(d.p)-y);const x1=X(d.t1),y1=Y(d.p1),x2=X(d.t2),y2=Y(d.p2);
if(d.k==='z'){const l=Math.min(x1,x2),r=Math.max(x1,x2),t=Math.min(y1,y2),b=Math.max(y1,y2);return x>=l&&x<=r&&y>=t&&y<=b?0:Math.hypot(Math.max(l-x,0,x-r),Math.max(t-y,0,y-b))}
const dx=x2-x1,dy=y2-y1,L2=dx*dx+dy*dy,u=L2?Math.max(0,Math.min(1,((x-x1)*dx+(y-y1)*dy)/L2)):0;return Math.hypot(x-(x1+u*dx),y-(y1+u*dy))}
/* найближчий малюнок у межах tol пікселів: індекс або -1 */
function chPick(L,x,y,X,Y,tol=6){let b=-1,bd=tol;L.forEach((d,i)=>{const s=chHit(d,x,y,X,Y);if(s<=bd){bd=s;b=i}});return b}
/* межі шкали ціни: свічки плюс поточна ціна, з полями pad */
function chRange(K,extra=[],pad=.08){const P=[...K.flatMap(k=>[k.h,k.l]),...extra].filter(x=>x>0);if(!P.length)return null;let lo=Math.min(...P),hi=Math.max(...P);
if(hi===lo){hi*=1.001;lo*=.999}const d=(hi-lo)*pad;return{lo:lo-d,hi:hi+d}}
/* рівні для драбини: ціни ліній користувача, межі зон, автоматичні зони й рівні дня → [{p,k:'u'|'a',t}] */
function chLevels(dr,sr,day){const L=[];for(const d of dr||[])if(d.k==='h')L.push({p:d.p,k:'u',t:'ваш рівень'});else if(d.k==='z')L.push({p:Math.max(d.p1,d.p2),k:'u',t:'ваша зона'},{p:Math.min(d.p1,d.p2),k:'u',t:'ваша зона'});
for(const z of sr||[])L.push({p:z.p,k:'a',t:z.k==='r'?'опір':'підтримка'});for(const x of day||[])L.push({p:x.p,k:'a',t:x.t.toLowerCase()});return L}
/* ---------- масштаб і рух (v56), як у TradingView ----------
   cw — ширина свічки в пікселях, off — на скільки свічок відгорнули в минуле (0 — живий край, rp порожніх місць справа),
   pw — ширина області свічок. Індекси свічок рахуються від останньої (n − 1). */
const CH_CW=[2,48];
const chZoom=(cw,k)=>Math.min(CH_CW[1],Math.max(CH_CW[0],cw*k));
/* x-координата центру свічки i і зворотне: індекс (дробовий) під x */
const chXi=(i,n,pw,cw,off,rp=2)=>pw-cw/2-(n-1+rp-off-i)*cw;
const chIx=(x,n,pw,cw,off,rp=2)=>n-1+rp-off-(pw-cw/2-x)/cw;
/* видимі індекси [i0, i1] */
function chVis(n,pw,cw,off,rp=2){if(!n)return[0,-1];const a=Math.floor(chIx(0,n,pw,cw,off,rp)),b=Math.ceil(chIx(pw,n,pw,cw,off,rp));return[Math.max(0,a),Math.min(n-1,b)]}
/* новий off після зміни ширини свічки, щоб свічка під x лишилась на місці */
function chAnchor(off,cw0,cw1,x,pw,rp=2){const rel=rp-off-(pw-cw0/2-x)/cw0;return rp-rel-(pw-cw1/2-x)/cw1}
/* межі off: у минуле — поки видно хоч 5 свічок, у майбутнє — не більше ніж на 80 % ширини */
const chClampOff=(off,n,pw,cw)=>Math.min(Math.max(0,n-5),Math.max(-.8*pw/cw,off));
/* шкала цін: розтягнути / стиснути навколо середини (k > 1 — більший діапазон, графік стискається) і зсунути на dy пікселів */
function chPScale(lo,hi,k){const m=(lo+hi)/2,h=(hi-lo)/2*Math.min(50,Math.max(.02,k));return{lo:m-h,hi:m+h}}
function chPShift(lo,hi,dy,H){const d=dy/H*(hi-lo);return{lo:lo+d,hi:hi+d}}
/* позначки шкали часу: «круглий» крок (хвилини, кратний таймфрейму) не дрібніший за gap пікселів; tzo — зсув місцевого часу в мс */
const CH_TST=[1,2,5,10,15,30,60,120,180,240,360,720,1440,2880,10080,20160,43200];
function chTicks(K,i0,i1,cw,tfm,gap=80,tzo=0){const tm=tfm/6e4,need=gap/cw*tm,st=(CH_TST.find(m=>m>=need&&m%tm===0)||Math.ceil(need/tm)*tm)*6e4,L=[];
for(let i=Math.max(0,i0);i<=i1&&i<K.length;i++)if((K[i].t+tzo)%st===0)L.push(i);return L}
/* ---------- Плотності для скальп-бота (v53): чиста логіка без мережі й DOM ----------
   Плотність — рівень стакану, обсяг якого в $ ≥ o.min і ≥ o.k × медіани видимих рівнів (обох боків).
   Трекер пам'ятає кожну плотність: коли з'явилась (f), найбільший обсяг (pk), скільки з неї з'їли угодами (eat),
   скільки зняли заявками (cx) і скільки зняли саме тоді, коли ціна була поруч (cxn) — так видно підставні.
   Дотик ціни й результат (відскок bn / пробій br) рахуються для статистики пари — нею користуються стратегія й автопідбір.
   V — вигляд стакану з obView (bids за спаданням, asks за зростанням), T — угоди {t, s: 1 купівля / −1 продаж, v, p}. */
const DN_DEF={min:50000,k:6,near:.003,touch:.0005,bnc:.0015,young:10,old:30,spoof:.5,keep:300};
const dnNew=()=>({w:new Map(),h:[],st:{bn:0,br:0},t:0});
const dnKey=(s,p)=>(s>0?'b':'a')+p;
/* медіана обсягу рівнів у $ (обидва боки) */
function dnMed(V){return obMed([...V.bids,...V.asks].map(([p,q])=>p*q))}
/* кандидати в плотності: [{s, p, q, u (у $), x (у скільки разів більша за медіану)}] */
function dnFind(V,o=DN_DEF){const m=dnMed(V);if(!(m>0))return[];const out=[];
for(const [s,L] of [[1,V.bids],[-1,V.asks]])for(const [p,q] of L){const u=p*q;if(u>=o.min&&u>=o.k*m)out.push({s,p,q,u,x:u/m})}return out}
/* угоди по ціні плотності: агресивний продаж «їсть» плотність покупців, купівля — продавців */
function dnTrades(D,list){for(const x of list||[])for(const r of D.w.values())if(r.p===x.p&&x.s===-r.s){r.eat+=x.v;r.pend+=x.v;r.le=x.t||r.le}return D}
/* зникла чи зменшилась: частина, яку не пояснюють угоди, — знято заявкою. Зміна стакану буває раніше за угоду,
   тож «знято» підтверджується на наступному кроці (pcx): угоди, що прийшли із запізненням, його зменшують */
const dnFlush=r=>{if(r.pcx){r.cx+=r.pcx;if(r.pcn)r.cxn+=r.pcx}r.pcx=0;r.pcn=0};
function dnDrop(r,q,mid,o){if(r.pcx){const late=Math.min(r.pcx,r.pend);r.pend-=late;r.pcx-=late;dnFlush(r)}
const d=r.q-q;if(d<=0){r.pend=0;return}const tr=Math.min(d,r.pend);r.pend=0;r.pcx=d-tr;r.pcn=Math.abs(mid-r.p)/mid<=o.near?1:0}
/* дотик і результат: ціна підійшла на o.touch → чекаємо відскоку на o.bnc від плотності, поки вона стоїть */
function dnTouch(D,r,mid,o){const dist=r.s*(mid-r.p)/mid;if(dist<=o.touch){if(!r.tc)r.tc=1;return}
if(r.tc&&dist>=o.bnc){r.tc=0;r.bn++;D.st.bn++}}
/* закрити запис: причина — пробили (ціна пройшла крізь рівень), з'їли, зняли, поза стаканом */
function dnEnd(D,r,mid,inView,now,o){dnFlush(r);let why;if(r.s*(mid-r.p)<0){why='пробили';if(r.tc){D.st.br++;r.br++}}
else if(!inView)why='поза стаканом';else why=r.cx>r.eat?'зняли':'з\'їли';
D.w.delete(dnKey(r.s,r.p));D.h.unshift({...r,why,end:now});const cut=now-o.keep*1e3;D.h=D.h.filter((x,i)=>i<200&&x.end>=cut)}
/* «переставили»: щойно знята плотність того ж боку схожого розміру з'явилась на іншій ціні */
function dnMoved(D,c,now){const h=D.h.find(x=>x.s===c.s&&x.why==='зняли'&&now-x.end<3000&&Math.abs(x.pk-c.q)<=.3*x.pk);return h?(h.mv||0)+1:0}
/* оновити трекер новим виглядом стакану */
function dnTrack(D,V,now,o=DN_DEF){if(!(V.mid>0))return D;const mid=V.mid,cand=dnFind(V,o),bk=new Map(V.bids),ak=new Map(V.asks);
const lo=V.bids.length?V.bids[V.bids.length-1][0]:mid,hi=V.asks.length?V.asks[V.asks.length-1][0]:mid;
for(const r of [...D.w.values()]){const q=(r.s>0?bk:ak).get(r.p)||0,inView=r.p>=lo&&r.p<=hi;if(!inView){dnEnd(D,r,mid,0,now,o);continue}dnDrop(r,q,mid,o);r.q=q;
if(q*r.p<o.min*.5){dnEnd(D,r,mid,inView,now,o);continue}r.u=q*r.p;r.pk=Math.max(r.pk,q);r.l=now;dnTouch(D,r,mid,o)}
for(const c of cand){const k=dnKey(c.s,c.p),r=D.w.get(k);if(r){r.x=c.x;continue}
const n={s:c.s,p:c.p,q:c.q,u:c.u,x:c.x,pk:c.q,f:now,l:now,eat:0,pend:0,pcx:0,pcn:0,cx:0,cxn:0,le:0,tc:0,bn:0,br:0,mv:dnMoved(D,c,now)};
/* та сама ціна: щойно знята й поставлена знову плотність не починає з чистого аркуша */
const h=D.h.find(x=>x.s===c.s&&x.p===c.p&&x.why==='зняли'&&now-x.end<6e4);if(h){n.cx=h.cx;n.cxn=h.cxn;n.mv=Math.max(n.mv,(h.mv||0)+1);n.pk=Math.max(h.pk,c.q)}D.w.set(k,n);dnTouch(D,n,mid,o)}
D.t=now;return D}
/* оцінка плотності: q — якість 0…1 (вища — більше схожа на справжню), tag — коротко для людини */
function dnScore(r,now,o=DN_DEF){const age=(now-r.f)/1e3,cxn=r.pk>0?r.cxn/r.pk:0,ice=r.eat>=r.pk,eatNow=r.le&&now-r.le<5e3;
let q=.4+Math.min(.3,age/(o.old*4))+(r.eat>0?.1:0)+(ice?.2:0)+Math.min(.2,r.bn*.07)-Math.min(.6,cxn*1.2)-Math.min(.3,r.mv*.15);q=Math.max(0,Math.min(1,q));
const tag=cxn>=o.spoof||r.mv>=2?'підставна?':ice?'айсберг':eatNow?'їдять':age<o.young?'нова':age>=o.old?'стоїть':'нова';return{q,tag,age}}
/* за скільки секунд з'їдять: обсяг плотності / швидкість агресивних угод у її бік за останні ms (Infinity — угод немає) */
function dnEta(r,T,now,ms=6e4){let v=0;for(const x of T){if(now-x.t>ms)break;if(x.s===-r.s)v+=x.v}const rate=v/(ms/1e3);return rate>0?r.q/rate:Infinity}
/* частка відскоків від плотностей пари після дотику (null — ще мало дотиків) */
function dnBounce(D,min=3){const n=D.st.bn+D.st.br;return n>=min?D.st.bn/n:null}
/* крок ціни стакану: найменша різниця сусідніх рівнів */
function obTick(V){let t=Infinity;for(const L of [V.bids,V.asks])for(let i=1;i<L.length;i++){const d=Math.abs(L[i][0]-L[i-1][0]);if(d>0&&d<t)t=d}return Number.isFinite(t)?+t.toPrecision(6):0}
/* групування рівнів у рядки кроку step: покупці — вниз (floor), продавці — вгору (ceil), щоб не перехрестились через середину */
const obRow=(p,step,up)=>{const k=p/step,r=up?Math.ceil(k-1e-9):Math.floor(k+1e-9);return+(r*step).toPrecision(12)};
function obGroup(L,step,up){const M=new Map();for(const [p,q] of L){const r=obRow(p,step,up);M.set(r,(M.get(r)||0)+q)}return[...M].sort((x,y)=>up?x[0]-y[0]:y[0]-x[0])}
/* довга стрічка для кластерів: угоди по часу (старі спереду), лише за keep мс і не більше max */
function tlAdd(L,list,now,keep=9e5,max=6e4){for(const x of list||[]){const v=+x.v,p=+x.p;if(v>0&&p>0)L.push({t:+x.T||now,s:x.S==='Sell'?-1:1,v,p})}
let i=0;while(i<L.length&&(now-L[i].t>keep||L.length-i>max))i++;if(i)L.splice(0,i);return L}
/* кластери: обсяг купівель (b) і продажів (s) по рядках кроку step за останні ms */
function clBuild(L,now,ms,step){const M=new Map();for(let i=L.length-1;i>=0;i--){const x=L[i];if(now-x.t>ms)break;const r=+(Math.round(x.p/step)*step).toPrecision(12),c=M.get(r)||{b:0,s:0};if(x.s>0)c.b+=x.v;else c.s+=x.v;M.set(r,c)}return M}
/* ---------- Лабораторія чесності (v58): чи дає вхід стратегії перевагу над випадковим входом ----------
   Той самий бот (сітка, тейк, стоп, виходи за сигналом, умови докупівель), але вхід — випадковий з тією самою частотою сигналів.
   Якщо результат стратегії не кращий за більшість випадкових прогонів, перевага — від сітки й ринку, а не від індикаторів входу.
   Детермінований генератор (mulberry32): однаковий seed — однаковий результат у браузері, фоновому потоці й тестах. */
function labRng(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296}}
/* випадкові входи з тією самою щільністю, що й e (нейтральний бот — ±1 з тією самою часткою Long/Short); виходи e.x/e.s/e.oc — як у стратегії */
function labRand(e,seed){const n=e.length,r=labRng(seed);let k=0,kl=0;for(let i=0;i<n;i++)if(e[i]){k++;if(e[i]===1||e[i]===true)kl++}
const p=n?k/n:0,pl=k?kl/k:1,num=e.some(v=>v===-1),o=new Array(n);for(let i=0;i<n;i++){const hit=r()<p;o[i]=hit?(num?(r()<pl?1:-1):true):(num?0:false)}
return withX(o,e.x||null,e.oc||null,e.s||null)}
/* N прогонів: розподіл ROI (%) випадкового входу й місце стратегії (pct — частка прогонів, гірших за стратегію, 0…100) */
function labBench(A,e,g,dep,N=100,seed=1){const S=summ(run(A,e,g,0,0,dep),dep),R=[];
for(let j=0;j<N;j++){const s=summ(run(A,labRand(e,seed+j*7919),g,0,0,dep),dep);R.push(s.roi)}R.sort((a,b)=>a-b);
const below=R.filter(v=>v<S.roi).length+R.filter(v=>v===S.roi).length/2,q=k=>R[Math.min(R.length-1,Math.max(0,Math.round(k*(R.length-1))))];
return{roi:S.roi,n:S.n,pct:N?below/N*100:0,med:q(.5),p10:q(.1),p90:q(.9),N}}
/* вердикт для людини: ≥ 90 — вхід справді допомагає; 70–90 — можливо; < 70 — не кращий за випадковий */
const labVerdict=pct=>pct>=90?{k:2,t:'вхід дає перевагу'}:pct>=70?{k:1,t:'можлива перевага, але слабка'}:{k:0,t:'не кращий за випадковий вхід'};
/* лабораторія для бектесту з форми: той самий відрізок історії, що й bt(g, per, dep) */
function labBt(g,per,dep,N=60,seed=1){normG(g);const tf=g.tf||1,A=aggC(hist(dk(g)),tf),k=Math.min(A.length,Math.floor(per/tf)),e=entry(A,g);return labBench(A.slice(-k),e.slice(-k),g,dep,N,seed)}
/* комісії за угодами бота: fee — сума, gross — прибуток до комісій, sh — частка валового прибутку, яку забрали комісії (null, якщо прибутку до комісій немає).
   Старі угоди без поля fee не враховуються; без жодної угоди з fee — null */
function feeStat(tr){const T=(tr||[]).filter(t=>t&&typeof t.fee==='number');if(!T.length)return null;let fee=0,net=0;for(const t of T){fee+=t.fee;net+=t.pnl||0}
const gross=net+fee;return{n:T.length,fee,gross,sh:gross>0?fee/gross:null}}
/* ---------- Сторож розриву «бектест / наживо» (v62) ----------
   bxOf — очікування з перевірки Pilot (останні 30 % періоду, яких підбір не бачив): pd — PnL USDT за день, wr — вінрейт, tw — угод за тиждень.
   driftOf — порівняння з угодами наживо за останні до 21 днів роботи (не раніше старту t0): відповідь лише після 14 днів.
   warn: (a) щонайменше 5 угод, сумарно в мінусі, а бектест був у плюсі, і вінрейт нижчий на 15+ пунктів;
         (b) бектест чекав щонайменше 6 угод, а наживо — жодної. */
const DRIFT={win:21,min:14,n:5,wr:15,quiet:6};
function bxOf(st,days,at){if(!st||!(days>0))return null;return{pd:+(st.pnl/days).toFixed(4),wr:Math.round(st.wr||0),tw:+((st.n||0)/days*7).toFixed(2),at:at||0}}
function driftOf(bx,tr,t0,now){if(!bx)return{st:'na'};const from=Math.max(+t0||0,now-DRIFT.win*864e5),days=(now-from)/864e5;if(days<DRIFT.min)return{st:'na',days};
const T=(tr||[]).filter(t=>t&&t.ts>=from),n=T.length,pnl=T.reduce((a,t)=>a+(+t.pnl||0),0),wr=n?T.filter(t=>t.pnl>0).length/n*100:0,exp=bx.tw*days/7,r={days,n,pnl,pd:pnl/days,wr,exp};
if(n>=DRIFT.n&&pnl<0&&bx.pd>0&&wr<bx.wr-DRIFT.wr)return{...r,st:'warn',why:`за ${Math.round(days)} дн. ${n} угод у мінусі (${pnl.toFixed(2)} USDT), вінрейт ${Math.round(wr)} % проти ${bx.wr} % у бектесті`};
if(!n&&exp>=DRIFT.quiet)return{...r,st:'warn',why:`за ${Math.round(days)} дн. жодної угоди, хоча бектест очікував близько ${Math.round(exp)}`};
return{...r,st:'ok'}}
/* відбиток налаштувань для очікування: якщо бота відредагували (крім суми й службових полів «_»), очікування з бектесту вже не про нього */
function bxSig(g){const o={};for(const k of Object.keys(g||{}).sort())if(k[0]!=='_'&&k!=='base'&&k!=='name')o[k]=g[k];const s=JSON.stringify(o);let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return(h>>>0).toString(36)}
/* очікування для бота, створеного з Pilot: E — результат evalC, per — період підбору (год) */
const bxFor=(E,per)=>{const b=bxOf(E.st,per*.3/24,Date.now());return b?{...b,k:bxSig(normG({...DEF,...E.g})),b:+E.g.base||0}:null};
/* очікування дійсне, лише якщо налаштування бота не змінювались після підбору */
const bxLive=g=>g&&g._bx&&g._bx.k===bxSig(g)?g._bx:null;
/* ---------- Драбина стакану в стилі скальп-терміналів (v54): чиста логіка без мережі й DOM ----------
   Суцільна драбина: кожен крок ціни, навіть порожній; стрічка угод кружечками й кластери кількома стовпчиками часу біля своїх цін.
   Налаштування стакану (LD_DEF) зберігаються окремо для кожної пари, базові — для нових пар. */
const LD_DEF={st:1,dp:200,n:20,auto:1,b1:0,b2:0,mn:50000,vu:1,kk:1,dg:2,tm:0,ta:0,cw:1,cn:3};
/* межі налаштувань: st — крок у тіках, n — рядків з кожного боку від центру, vu — обсяг у $ (1) або в монетах (0),
   kk — скорочувати тисячі (1K, 1M), dg — знаків після коми в обсязі, tm — стрічка: угоди від, $; ta — склеювати угоди за, мс;
   cw — хвилин в одному стовпчику кластерів, cn — скільки стовпчиків */
const LD_LIM={st:[1,1000],dp:[200,1000],n:[8,40],auto:[0,1],b1:[0,1e12],b2:[0,1e12],mn:[0,1e12],vu:[0,1],kk:[0,1],dg:[0,8],tm:[0,1e9],ta:[0,5000],cw:[1,60],cn:[1,8]};
function ldSan(s){const o={...LD_DEF};for(const k in LD_DEF){const v=+(s||{})[k],[lo,hi]=LD_LIM[k];if(Number.isFinite(v))o[k]=Math.min(hi,Math.max(lo,v))}
for(const k of ['st','n','dg','cn','cw','auto','vu','kk'])o[k]=Math.round(o[k]);o.dp=o.dp>=1000?1000:200;return o}
/* сховище: {b: базові, p: {пара: свої}}; старий плоский формат (v53) стає базовим */
function ldStore(raw){let j=raw;if(typeof raw==='string'){try{j=JSON.parse(raw||'{}')}catch(e){j={}}}j=j&&typeof j==='object'?j:{};
return j.b||j.p?{b:ldSan(j.b),p:Object.fromEntries(Object.entries(j.p||{}).map(([k,v])=>[k,ldSan(v)]))}:{b:ldSan(j),p:{}}}
const ldFor=(S,pair)=>({...(S.p[pair]||S.b)});
/* центр драбини (індекс кроку): перший раз — на ціні; з автоцентром — повертається, коли ціна відійшла на третину висоти */
function ldCenter(ci,mid,step,n,auto){const mi=Math.round(mid/step);if(!ci||!Number.isFinite(ci))return mi;return auto&&Math.abs(mi-ci)>n/3?mi:ci}
/* рядки від ci+n до ci−n кроків (згори вниз): обсяг продавців a і покупців b, сторона sd: a — продавці, b — покупці, s — спред */
function ldRows(V,step,ci,n){const A=new Map(obGroup(V.asks,step,true)),B=new Map(obGroup(V.bids,step,false)),ka=V.ba?obRow(V.ba,step,true):Infinity,kb=V.bb?obRow(V.bb,step,false):-Infinity,R=[];
for(let i=n;i>=-n;i--){const p=+((ci+i)*step).toPrecision(12);R.push({p,a:A.get(p)||0,b:B.get(p)||0,sd:p>=ka?'a':p<=kb?'b':'s'})}return R}
const ldKey=(p,step)=>+(Math.round(p/step)*step).toPrecision(12);
/* кластери стовпчиками: [0] — поточний (від початку хвилини/періоду), далі старіші; у кожному Map ціна → {b, s} */
function ldCols(L,now,colMs,cn,step){const t0=Math.floor(now/colMs)*colMs,C=Array.from({length:cn},()=>new Map());
for(let i=L.length-1;i>=0;i--){const x=L[i],j=x.t>=t0?0:Math.floor((t0-1-x.t)/colMs)+1;if(j>=cn)break;const k=ldKey(x.p,step),c=C[j].get(k)||{b:0,s:0};if(x.s>0)c.b+=x.v;else c.s+=x.v;C[j].set(k,c)}
return C.map((M,j)=>({t:t0-j*colMs,M}))}
/* стрічка-кружечки: угоди за win мс (T — нові спереду); підряд угоди однієї сторони за тією ж ціною в межах ta мс склеюються;
   лишаються ті, що від min $; результат — нові спереду */
function ldTape(T,now,{min=0,ta=0,win=6e4}={}){const out=[];for(let i=T.length-1;i>=0;i--){const x=T[i];if(now-x.t>win)continue;const l=out[out.length-1];
if(l&&ta>0&&l.s===x.s&&l.p===x.p&&x.t-l.t0<=ta){l.v+=x.v;l.t=x.t;l.n++}else out.push({p:x.p,s:x.s,v:x.v,t:x.t,t0:x.t,n:1})}
return out.filter(x=>x.v*x.p>=min).reverse()}
/* формат обсягу: kk — скорочення тисяч (1,5K, 2,3M), інакше dg знаків після коми */
function ldFmt(x,kk,dg){if(!(x>0))return'';if(kk){const u=x>=1e9?[1e9,'B']:x>=1e6?[1e6,'M']:x>=1e3?[1e3,'K']:null;if(u){const v=x/u[0];return String(+v.toFixed(v>=100?0:v>=10?1:2))+u[1]}}
const d=x>=100?Math.min(dg,0):x>=1?Math.min(dg,2):dg;return String(+x.toFixed(Math.max(0,d)))}
/* лінійка: відстань ціни p від спреду у частках (вище — від кращого продавця, нижче — від кращого покупця) */
function ldRuler(p,V){if(!(V.mid>0))return 0;const ref=V.ba&&p>=V.ba?V.ba:V.bb&&p<=V.bb?V.bb:V.mid;return(p-ref)/ref}
/* ---------- Ручна торгівля зі стакану (лише Bybit Demo): сторона кліку й тейк / стоп за відсотками ---------- */
/* клік по ціні: нижче спреду (або нижня половина спреду) — купити лімітом, вище — продати */
function mnSide(p,V){if(!(V.mid>0))return'';return p<V.mid||(p===V.mid&&V.bb&&p<=V.bb)?'BUY':p>V.mid?'SELL':''}
const mnRound=(x,t)=>{if(!(t>0))return x;const d=Math.max(0,-Math.floor(Math.log10(t)+1e-9));return+(Math.round(x/t)*t).toFixed(d)};
/* tp/sl у відсотках (0 — без них) → ціни, округлені до тіку */
function mnPlan(side,px,tpP,slP,tick){const k=side==='BUY'?1:-1;return{tp:tpP>0?mnRound(px*(1+k*tpP/100),tick):0,sl:slP>0?mnRound(px*(1-k*slP/100),tick):0}}
/* лімітка, що одразу зіграє як ринкова: купівля вище кращого продавця чи продаж нижче кращого покупця */
function mnCross(side,p,V){return side==='BUY'?!!V.ba&&p>V.ba:side==='SELL'?!!V.bb&&p<V.bb:false}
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
/* ---------- Ризик портфеля (v50): кореляції пар і загальний ризик відкритих позицій ----------
   P — позиції [{pair, v}] (v — вартість у USDT зі знаком: Long > 0, Short < 0; одна пара може повторюватись),
   S — годинні свічки пар {pair: [{t, c}]}; рахується за останні n годин спільної історії (лише закриті свічки).
   Повертає: денний VaR 95 % з урахуванням кореляцій (var) і без них — якби все впало разом (sum), кореляції пар (cr),
   чисту ставку на ринок у BTC-еквіваленті (beta: Σ v × β до BTC) і пари без історії (miss). */
const PF_Z=1.645,PF_H=720;
function pfRet(A,T){const m=new Map(A.map(x=>[x.t,x.c])),r=[];for(let k=1;k<T.length;k++){const a=m.get(T[k-1]),b=m.get(T[k]);r.push(a>0&&b>0?Math.log(b/a):0)}return r}
function pfCov(x,y){const n=x.length;if(n<2)return 0;let mx=0,my=0;for(let i=0;i<n;i++){mx+=x[i];my+=y[i]}mx/=n;my/=n;let s=0;for(let i=0;i<n;i++)s+=(x[i]-mx)*(y[i]-my);return s/(n-1)}
function pfRisk(P,S,n=PF_H,btc='BTC/USDT'){const W={},miss=[];for(const p of P||[]){if(!(Math.abs(+p.v)>0))continue;if(!S[p.pair]||S[p.pair].length<48){if(!miss.includes(p.pair))miss.push(p.pair);continue}W[p.pair]=(W[p.pair]||0)+ +p.v}
const K=Object.keys(W);if(!K.length)return{var:0,sum:0,cr:[],beta:0,miss,n:0,pairs:[]};
/* спільні години: перетин часу всіх пар, останні n */
let T=S[K[0]].map(x=>x.t);for(const k of K.slice(1)){const s=new Set(S[k].map(x=>x.t));T=T.filter(t=>s.has(t))}T=T.slice(-(n+1));
const R=K.map(k=>pfRet(S[k],T)),m=R[0]?R[0].length:0,C=K.map((_,i)=>K.map((_,j)=>pfCov(R[i],R[j])));
let v2=0,sum=0;for(let i=0;i<K.length;i++){sum+=Math.abs(W[K[i]])*Math.sqrt(Math.max(0,C[i][i]));for(let j=0;j<K.length;j++)v2+=W[K[i]]*W[K[j]]*C[i][j]}
const d=Math.sqrt(24)*PF_Z,cr=[];for(let i=0;i<K.length;i++)for(let j=i+1;j<K.length;j++){const s=Math.sqrt(C[i][i]*C[j][j]);cr.push({a:K[i],b:K[j],r:s>0?C[i][j]/s:0})}cr.sort((x,y)=>y.r-x.r);
/* β до BTC: за спільними годинами BTC (якщо його історія є) */let beta=0;const B=S[btc]&&S[btc].length>=48?S[btc]:null;
if(B){const s=new Set(B.map(x=>x.t)),Tb=T.filter(t=>s.has(t)),rb=pfRet(B,Tb),vb=pfCov(rb,rb);if(vb>0)for(const k of K)beta+=W[k]*pfCov(pfRet(S[k],Tb),rb)/vb}
return{var:Math.sqrt(Math.max(0,v2))*d,sum:sum*d,cr,beta,miss,n:m,pairs:K.map((k,i)=>({pair:k,v:W[k],vol:Math.sqrt(Math.max(0,C[i][i]))*Math.sqrt(24)}))}}
/* ---------- Набір ботів Pilot (v62): вибір пар і розподіл суми за ризиком ----------
   Відбір лише за тим, що підбір бачив до перевірки: варіант не «слабкий» (на відборі в плюсі), кореляція цін до перевірки
   з уже взятою парою не вища за mc (інакше це той самий ризик двічі). Частка суми ∝ 1 / ризик бота (запас на просадку / депозит). */
function setCorr(A,B){const m=new Map(B.map(x=>[x.t,x.c])),a=[],b=[];let pa=null,pb=null;
for(const x of A){const y=m.get(x.t);if(y==null)continue;if(pa!=null){a.push(Math.log(x.c/pa));b.push(Math.log(y/pb))}pa=x.c;pb=y}
const n=a.length;if(n<30)return 0;const ma=a.reduce((s,v)=>s+v,0)/n,mb=b.reduce((s,v)=>s+v,0)/n;let c=0,va=0,vb=0;
for(let i=0;i<n;i++){c+=(a[i]-ma)*(b[i]-mb);va+=(a[i]-ma)**2;vb+=(b[i]-mb)**2}return va>0&&vb>0?c/Math.sqrt(va*vb):0}
/* L — [{p, sc (оцінка відбору), risk (частка депозиту на просадку), roi (перевірка, %), weak, cl ([{t,c}] до перевірки)}] */
function setPick(L,mc=.9){const keep=[],drop=[];for(const x of [...L].sort((a,b)=>b.sc-a.sc)){
if(x.weak){drop.push({p:x.p,why:'на відборі не було стійкого варіанта'});continue}
const tw=keep.find(k=>setCorr(k.cl,x.cl)>mc);if(tw){drop.push({p:x.p,why:'рухається майже як '+tw.p});continue}keep.push(x)}
const iv=keep.map(x=>1/Math.max(+x.risk||0,.02)),S=iv.reduce((a,v)=>a+v,0)||1,N=L.length||1;
const K=keep.map((x,i)=>({p:x.p,w:iv[i]/S,f:iv[i]/S*N,roi:x.roi}));
return{keep:K,drop,roi:K.reduce((a,x)=>a+x.w*x.roi,0)}}
/* ---------- Портфельний тренд (v59): часовий імпульс на кошику монет з розміром за волатильністю ----------
   Як у фондів, що слідують за трендом (CTA): щодня для кожної монети сигнал = середнє sign(дохідність за H днів) по кількох горизонтах
   (−1…1; лише Long — 0…1), вага ∝ сигнал / волатильність монети (60 днів), потім увесь портфель масштабується до цільової річної
   волатильності tv за коваріацією 60 днів; сумарне плече ≤ cap. Комісія тейкера — на обіг при щоденній перебудові.
   Параметри стандартні, без підбору під історію: на реальних даних (20 монет, 4 роки) результат стійкий до вибору горизонтів.
   S — {pair: [{t, c}]} денні закриття; повертає щоденну дохідність, криву капіталу, статистику, ваги на останній день. */
const PT_DEF={hz:[7,14,28,56],tv:.25,cap:2,lo:0,fee:.00055,vl:60,sf:0,stc:null};
/* фільтр стейблкоїнів (v63): загальний випуск стейблкоїнів (DefiLlama, млн USD за днями) за 7 днів зріс — нові гроші заходять у крипту,
   Short не відкривати. Правило задане наперед; на 20 монетах за 4 роки: +83 % → +181 %, Sharpe 0,71 → 1,10, стійке для вікон 3–14 днів.
   stc — [[t (мс, 00:00 UTC), сума]]; рішення на кінець дня T — лише з даних до дня T−1 (запас на публікацію). 1 — приплив, −1 — відтік, 0 — немає даних */
const STCW=7;
function stcSig(stc,T){if(!stc||!stc.length)return 0;const d=Math.floor(T/864e5);let a=null,b=null;
for(let i=stc.length-1;i>=0;i--){const k=Math.floor(stc[i][0]/864e5);if(a==null&&k<=d-1&&k>=d-3)a=stc[i][1];if(k<=d-1-STCW&&k>=d-3-STCW){b=stc[i][1];break}if(k<d-3-STCW)break}
return a!=null&&b!=null?(a>b?1:a<b?-1:0):0}
const ptGate=(w,s)=>{if(s!==1)return w;const o={};for(const k in w)o[k]=Math.max(0,w[k]);return o};
function ptAlign(S){const K=Object.keys(S).filter(k=>S[k]&&S[k].length>70);if(!K.length)return{K,T:[],C:{}};let T=S[K[0]].map(x=>x.t);
for(const k of K.slice(1)){const s=new Set(S[k].map(x=>x.t));T=T.filter(t=>s.has(t))}const C={};for(const k of K){const m=new Map(S[k].map(x=>[x.t,x.c]));C[k]=T.map(t=>m.get(t))}return{K,T,C}}
function ptWeights(C,K,t,o){const r=(k,i)=>C[k][i]/C[k][i-1]-1,w={},V=o.vl;
for(const k of K){let s=0;for(const h of o.hz)s+=Math.sign(C[k][t]/C[k][t-h]-1);s/=o.hz.length;if(o.lo)s=Math.max(0,s);let v=0;for(let i=t-V+1;i<=t;i++)v+=r(k,i)**2;v=Math.sqrt(v/V);w[k]=v>0?s/v:0}
let pv=0;for(const a of K)for(const b of K){if(!w[a]||!w[b])continue;let c=0;for(let i=t-V+1;i<=t;i++)c+=r(a,i)*r(b,i);pv+=w[a]*w[b]*c/V}
const sc=pv>0?o.tv/Math.sqrt(365)/Math.sqrt(pv):0;let g=0;for(const k of K){w[k]*=sc;g+=Math.abs(w[k])}if(g>o.cap)for(const k of K)w[k]*=o.cap/g;return w}
function ptRun(S,opt={}){const o={...PT_DEF,...opt},{K,T,C}=ptAlign(S),st=Math.max(...o.hz,o.vl)+1,R=[],E=[],D=[];let eq=1,pk=1,dd=0,w0={},fee=0,last={};
for(let t=st;t<T.length-1;t++){const w=o.sf?ptGate(ptWeights(C,K,t,o),stcSig(o.stc,T[t])):ptWeights(C,K,t,o);let x=0,turn=0;for(const k of K){x+=w[k]*(C[k][t+1]/C[k][t]-1);turn+=Math.abs(w[k]-(w0[k]||0))}const fx=turn*o.fee;x-=fx;fee+=fx*eq;w0=w;
eq*=1+x;R.push(x);E.push(eq);D.push(T[t+1]);if(eq>pk)pk=eq;dd=Math.min(dd,eq/pk-1)}
if(T.length>st)last=o.sf?ptGate(ptWeights(C,K,T.length-1,o),stcSig(o.stc,T[T.length-1])):ptWeights(C,K,T.length-1,o);const m=R.length?R.reduce((a,b)=>a+b,0)/R.length:0,sd=R.length?Math.sqrt(R.reduce((a,b)=>a+(b-m)**2,0)/R.length):0;
const Y={};R.forEach((v,i)=>{const y=new Date(D[i]).getUTCFullYear();Y[y]=(Y[y]||1)*(1+v)});
return{K,R,E,D,ret:eq-1,sharpe:sd>0?m/sd*Math.sqrt(365):0,dd,fee,years:Object.fromEntries(Object.entries(Y).map(([y,v])=>[y,v-1])),w:last,days:R.length}}
/* відрізок результату ptRun від часу t0 (мс): дохідність і найбільша просадка лише за ці дні — для порівняння з перевіркою Pilot */
function ptSlice(r,t0){let eq=1,pk=1,dd=0,n=0;for(let i=0;i<r.R.length;i++){if(r.D[i]<t0)continue;eq*=1+r.R[i];n++;if(eq>pk)pk=eq;dd=Math.min(dd,eq/pk-1)}return{ret:eq-1,dd,days:n}}
/* цільові ваги на останній закритий день (для сервера): S — {pair: [{t, c}]} лише закриті денні свічки.
   Повертає {t — час останньої свічки, w — {pair: частка депозиту зі знаком}, px — {pair: закриття}, r1 — {pair: дохідність останнього дня}} або null, якщо історії замало */
function ptTarget(S,opt={}){const o={...PT_DEF,...opt},{K,T,C}=ptAlign(S),i=T.length-1;if(i<Math.max(...o.hz,o.vl)+1)return null;
const sg=o.sf?stcSig(o.stc,T[i]):0,w=o.sf?ptGate(ptWeights(C,K,i,o),sg):ptWeights(C,K,i,o),px={},r1={};for(const k of K){px[k]=C[k][i];r1[k]=C[k][i]/C[k][i-1]-1}return{t:T[i],w,px,r1,K,sg}}
/* план перебудови: цільова кількість = w × dep / ціна; угоди лише на різницю, більшу за поріг band (частка dep) і мінімум біржі.
   pos — {pair: кількість зі знаком}, F — {pair: {step, minQty, minN}}. Повертає [{pair, side, qty, ro}] — спершу зменшення (reduceOnly), потім нарощування */
function ptOrders({w,px,pos,F,dep,band=.02,skip=[]}){const R=[],A=[],fl=(x,s)=>s>0?Math.floor(x/s+1e-9)*s:x,fx=v=>+v.toFixed(10);
for(const k of Object.keys({...w,...pos})){if(skip.includes(k)||!(px[k]>0))continue;const f=F[k]||{step:0,minQty:0,minN:0},cur=+pos[k]||0,tq=(+w[k]||0)*dep/px[k];
const full=cur&&(!tq||Math.sign(tq)!==Math.sign(cur));                         // закрити повністю (ціль 0 або протилежний бік)
if(!full&&Math.abs(tq-cur)*px[k]<Math.max(band*dep,f.minN||0,5))continue;          // різниця замала — без обігу
if(cur&&(full||Math.abs(tq)<Math.abs(cur))){const q=full?Math.abs(cur):fx(fl(Math.abs(cur)-Math.abs(tq),f.step));if(q>0&&(full||q>=f.minQty))R.push({pair:k,side:cur>0?'SELL':'BUY',qty:q,ro:1})}
const add=full?tq:(Math.abs(tq)>Math.abs(cur)?tq-cur:0);if(add){const q=fx(fl(Math.abs(add),f.step));if(q>0&&q>=f.minQty&&q*px[k]>=Math.max(f.minN||0,5))A.push({pair:k,side:add>0?'BUY':'SELL',qty:q,ro:0})}}
return R.concat(A)}
/* ---------- Якість стратегії: витрати, ринкові режими, стабільність ----------
   Та сама конфігурація проганяється кілька разів:
   - з витратами бектесту (комісії біржі, funding, прослизання стопу);
   - без витрат — валовий результат, щоб побачити, скільки забирають витрати;
   - з подвоєними витратами: комісії ×2, ще 0,1 % прослизання на кожне ринкове виконання (вхід, стоп, трейлінг),
     прослизання стопу щонайменше 0,2 %, funding ×2;
   - окремо на вікнах (30 днів, для коротких періодів — 7 днів), кожне вікно — новий бот із нуля.
     Вікно класифікується за ринком: ріст / падіння / бічний (зміна ціни за вікно) і висока / звичайна волатильність;
   - окремо на першій і другій половині періоду (чи не зникає перевага з часом).
   Висновок: стабільна / сумнівна / нестабільна / збиткова / мало угод, з переліком причин. */
const QREG={up:'ріст',dn:'падіння',fl:'бічний'};
const median=a=>{const b=[...a].sort((x,y)=>x-y),n=b.length;return n?n%2?b[n>>1]:(b[n/2-1]+b[n/2])/2:0};
/* ринок на відрізку свічок: зміна ціни, денна волатильність, режим (поріг тренду ±8 % за 30 днів, масштаб √часу) */
function qMarket(A,tf,W){const r=[];for(let i=1;i<A.length;i++)r.push(Math.log(A[i].c/A[i-1].c));const m=r.reduce((a,x)=>a+x,0)/(r.length||1),
sd=Math.sqrt(r.reduce((a,x)=>a+(x-m)**2,0)/(r.length||1)),vol=sd*Math.sqrt(24/tf),ret=A.length?A[A.length-1].c/A[0].o-1:0,thr=.08*Math.sqrt(W/720);
return{ret,vol,reg:ret>thr?'up':ret<-thr?'dn':'fl'}}
/* A — свічки таймфрейму бота, e — сигнали входу для них, k — скільки останніх свічок аналізувати */
function qualityA(A,e,g,dep,k=A.length){normG(g);const tf=g.tf||1,off=A.length-k,cs=A.slice(off),es=e.slice(off),hrs=k*tf;
const R=(gg,a=0,b=cs.length)=>summ(run(cs.slice(a,b),es.slice(a,b),gg,(off+a)*tf,0,dep),dep);
const base=R(g),gross=R({...g,ftk:0,fmk:0,slip:0,frx:0}),hard=R({...g,ftk:g.ftk*2+.001,fmk:g.fmk*2,slip:Math.max(.002,(g.slip||0)*2),frx:2});
const cost=gross.pnl-base.pnl,costShare=gross.pnl>0?cost/gross.pnl:null;
/* вікна */
const W=hrs>=2160?720:hrs>=336?168:0,wn=W?Math.round(W/tf):0,wins=[];
if(wn>=10)for(let a=cs.length-Math.floor(cs.length/wn)*wn;a+wn<=cs.length;a+=wn){const s=R(g,a,a+wn),mk=qMarket(cs.slice(a,a+wn),tf,W);wins.push({t:cs[a].t,n:s.n,pnl:s.pnl,roi:s.roi,liq:s.liq,...mk})}
const vm=median(wins.map(w=>w.vol));wins.forEach(w=>w.hv=w.vol>vm*1.25);
const act=wins.filter(w=>w.n>0||Math.abs(w.pnl)>1e-9),pos=act.filter(w=>w.pnl>0).length,posShare=act.length?pos/act.length:null,
tot=act.reduce((a,w)=>a+w.pnl,0),best=act.length?Math.max(...act.map(w=>w.pnl)):0,conc=tot>0&&act.length>=4?best/tot:null;
const reg={};for(const w of wins){const o=reg[w.reg]||(reg[w.reg]={n:0,pos:0,pnl:0,tr:0});o.n++;o.pnl+=w.pnl;o.tr+=w.n;if(w.pnl>0)o.pos++}
const hv=wins.filter(w=>w.hv),lv=wins.filter(w=>!w.hv),vol={hi:{n:hv.length,pnl:hv.reduce((a,w)=>a+w.pnl,0)},lo:{n:lv.length,pnl:lv.reduce((a,w)=>a+w.pnl,0)}};
/* половини періоду: дохідність за 30 днів */
const hm=cs.length>>1,h1=R(g,0,hm),h2=R(g,hm),m30=s=>s.roi/(hm*tf/720),h1m=m30(h1),h2m=m30(h2);
/* причини */
const F=[],add=(t,sev)=>F.push({t,sev});
if(base.liq)add(`Ліквідацій: ${base.liq}`,1);
/* частка витрат окремою причиною не є: якщо витрати забирають понад половину валового прибутку, подвоєні вже дають збиток */
if(base.pnl>0&&hard.pnl<=0)add('Збиткова при подвоєних витратах (комісії, прослизання, funding)',1);
if(posShare!=null&&act.length>=3&&posShare<.5)add(`Прибуткових лише ${pos} з ${act.length} вікон`,1);
if(conc!=null&&conc>.6)add(`${Math.round(conc*100)} % прибутку дало одне вікно`,0);
for(const[r,o]of Object.entries(reg))if(o.n>=2&&o.tr>0&&o.pnl<0)add(`Збиткова на ринку «${QREG[r]}» (${o.n} вікон, ${o.pnl.toFixed(2).replace('-','−')} USDT)`,0);
if(h1.n>=3&&h2.n>=1&&h1m>0&&h2m<=0)add('Друга половина періоду збиткова: перевага зникає',1);
const verdict=base.pnl<=0?'збиткова':base.n<10?'мало угод':F.some(x=>x.sev)?'нестабільна':F.length?'сумнівна':'стабільна';
return{base,gross,hard,cost,costShare,W,wins,act:act.length,pos,posShare,conc,reg,vol,h1,h2,h1m,h2m,flags:F,verdict,hrs}}
function quality(g,per,dep){normG(g);const A=aggC(hist(dk(g)),g.tf||1);return qualityA(A,entry(A,g),g,dep,Math.min(A.length,Math.floor(per/(g.tf||1))))}
/* walk-forward підбору для пари з тими самими таймфреймом, напрямком і плечем; mine — ці параметри на тестових вікнах */
function qualityWF(g,ex,per,o={folds:6,ns:4}){normG(g);const c={pair:g.pair,ex,fut:g.fut,per,amt:g.base*ladder(g),tf:g.tf||1,dr:g.d,lev:g.lev||1},w=wfo(c,o);if(!w)return null;
const tS=w.F[0].trE,A=aggC(hist(dk(g)),g.tf||1),e=entry(A,g),j0=lbT(A,tS),dep=g.base*ladder(g),s=summ(run(A.slice(j0),e.slice(j0),g,0,0,dep),dep);
return{...w,mine:s.roi,dep}}
/* ---------- Скальп від плотності (v53): чиста логіка рішень і автопідбору ----------
   Налаштування c: wq — мінімальна якість плотності (0–1), wa — мінімальний вік, с, wd — найдальша відстань до плотності, %,
   ofp — на скільки % від ціни плотності стати перед нею, slp — на скільки % стоп за плотністю (обидва — щонайменше 1 тік), tp — тейк, %, eta — найменший час з'їдання, с,
   dir — напрям (0 обидва, 1 лише Long, −1 лише Short). Плотність покупців (s = 1) — вхід Long перед нею, продавців — Short.
   Комісії Bybit за коло: вхід лімітом (maker 0,02 %) + вихід тейком чи стопом ринком (taker 0,055 %). */
const SCW_FEE=.00075;
const scwNet=tp=>tp/100-SCW_FEE;
const scwF=(x,d)=>(+x).toLocaleString('uk-UA',{minimumFractionDigits:d,maximumFractionDigits:d});
/* найкраща плотність для входу або причина, чому немає: [{r, sc, eta, dist}] → {w} | {why} */
function scwPick(c,D,V,T,now,o=DN_DEF){let best=null,why='немає плотності поруч';
for(const r of D.w.values()){const d=r.s;if(c.dir&&+c.dir!==d)continue;const dist=d*(V.mid-r.p)/V.mid*100;if(dist<=0||dist>c.wd)continue;
const sc=dnScore(r,now,o);if(sc.tag==='підставна?'){why='плотність схожа на підставну';continue}if(sc.q<c.wq){why='плотність ще слабка';continue}if(sc.age<c.wa){why='плотність ще нова';continue}
const eta=dnEta(r,T,now);if(eta<c.eta){why='плотність швидко з\'їдають';continue}const k=sc.q-dist/(c.wd*4);if(!best||k>best.k)best={r,sc,eta,dist,k}}return best?{w:best}:{why}}
/* план лімітки: ціна на ofp % перед плотністю (але не далі найкращої ціни свого боку, щоб не входити ринком), стоп — на slp % за нею,
   тейк — tp % від входу; null — перед плотністю немає місця (вона й є найкращою ціною) */
function scwPlan(c,w,V,tick){const r=w.r,d=r.s,tk=x=>Math.max(tick,Math.round(x/tick)*tick),raw=r.p+d*tk(r.p*c.ofp/100),px=+(d>0?Math.min(raw,V.bb):Math.max(raw,V.ba)).toPrecision(12),sl=+(r.p-d*tk(r.p*c.slp/100)).toPrecision(12),tp=+(px*(1+d*c.tp/100)).toPrecision(12);
if(d*(px-r.p)<=0)return null;return{d,px,sl,tp,key:dnKey(r.s,r.p)}}
/* чи тримати виставлену лімітку: '' — так, інакше причина зняти */
function scwKeep(c,ord,D,V,now,o=DN_DEF){const r=D.w.get(ord.key);if(!r)return'плотність зникла';const sc=dnScore(r,now,o);
if(sc.tag==='підставна?')return'плотність схожа на підставну';if(sc.q<c.wq-.1)return'плотність ослабла';if(r.q<r.pk*.5)return'плотність швидко з\'їдають';
if(Math.abs(V.mid-ord.px)/V.mid*100>c.wd*2)return'ціна пішла далеко';return''}
/* автопідбір під пару: з глибини стакану, коливань за хвилину й частки відскоків; повертає налаштування і пояснення why */
function scwAuto(V,D,L,tick,now){if(!(V.mid>0)||!(tick>0))return null;const why=[],U=[...V.bids,...V.asks].map(([p,q])=>p*q).sort((x,y)=>x-y);
const p95=U[Math.floor(U.length*.95)]||0,nice=x=>{const m=10**Math.floor(Math.log10(x));return Math.round(x/m)*m},mn=Math.max(1e4,nice(p95*3||1e4));
why.push(`плотність від ${scwF(mn,0)} $: утричі більше за 95 % рівнів стакану`);
const R=[];for(let t=now-15*6e4;t<now;t+=6e4){let lo=Infinity,hi=0;for(const x of L)if(x.t>=t&&x.t<t+6e4){lo=Math.min(lo,x.p);hi=Math.max(hi,x.p)}if(hi>0)R.push((hi-lo)/V.mid)}
const r1=R.length>=3?obMed(R.map(x=>x||1e-9)):0;const tp=+Math.min(1,Math.max(.12,r1*100*.5||.15)).toFixed(2);
why.push(R.length>=3?`тейк ${scwF(tp,2)} %: половина звичайного руху ціни за хвилину (${scwF(r1*100,3)} %)`:`тейк ${scwF(tp,2)} %: ще мало угод для оцінки руху, взято обережний`);
const slp=+Math.min(2,Math.max(.02,tp*.5)).toFixed(3),ofp=+Math.max(.005,slp/4).toFixed(3),wd=+Math.min(1,Math.max(.1,tp*1.5)).toFixed(2);
why.push(`стоп ${scwF(slp,3)} % за плотністю, вхід ${scwF(ofp,3)} % перед нею, плотності не далі ${scwF(wd,2)} %`);
const b=dnBounce(D);let wq=.6,wa=20;if(b!=null&&b<.4){wq=.7;wa=30;why.push(`відскоків лише ${Math.round(b*100)} % — суворіші вимоги до плотності`)}
else if(b!=null&&b>.6){wq=.55;wa=15;why.push(`відскоків ${Math.round(b*100)} % — можна входити раніше`)}else why.push('вимоги до плотності — середні');
return{mn,tp,slp,ofp,wd,wq,wa,eta:20,why}}

export { stcSig, ptGate, bxSig, bxFor, bxLive, bxOf, driftOf, DRIFT, setCorr, setPick, feeStat, ptSlice, ptTarget, ptOrders, ptRun, ptWeights, PT_DEF, labBt, labRng, labRand, labBench, labVerdict, setMx, pairOf, volF, regime, GridBot, mkBot, gridOn, gridLv, QMAX, Bot, entry, aggT, aggC, normG, tfMs, tfOff, DEF, rnd, lbT, lv, htfNeed, needOf, ocOn, mktDca, tpsOn, liqPx, ocAt, volAt, stepAt, ladder, OCI, reinvestFactor, SIG, SGN, ema, rsi, bbands, cci, stoch, macdH, whale, liq, act, casc, htf, WHL };
