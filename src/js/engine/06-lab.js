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
