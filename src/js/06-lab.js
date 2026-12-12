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
