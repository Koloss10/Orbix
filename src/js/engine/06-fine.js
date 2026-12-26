/* ---------- Точний бектест: рівні угоди за хвилинними свічками ----------
   Сигнали лишаються на таймфреймі бота. Хвилини потрібні лише для свічок, у яких ціна зачепила рівень угоди (докупівля, TP, SL,
   трейлінг, ліквідація, лімітний вхід): на решті звичайний розрахунок уже точний. Немає хвилин — свічка рахується як звичайно
   й потрапляє в F.miss. F = {get(pair, t, W) → масив хвилин | null, miss: Map, hit, all}. Усередині однієї хвилини діють ті самі
   обережні правила, що й у звичайному бектесті. Час виконань — свічка таймфрейму (t), точна хвилина — mt. */
const M1=6e4;
const fineNew=get=>({get,miss:new Map(),hit:0,all:0});
/* чи зачепила свічка рівень: пробний крок на копії бота, без сигналів закриття свічки */
function fineTouch(b,i,r,h){const p=b.pos,q=Object.assign(Object.create(Object.getPrototypeOf(b)),b);q.tr=[];if(p)q.pos={...p,f:p.f.slice(),...(p.lots?{lots:p.lots.slice()}:{})};
q.step(i,r,false,h);const z=q.pos;if(!p)return!!z;if(!z||z.f.length!==p.f.length||!!z.ta!==!!p.ta)return true;
const d=dOf(b.g,p),T=+b.g.trail;if(p.ta&&T){const pk=d>0?Math.max(p.peak,r.h):Math.min(p.peak,r.l),st=pk*(1-d*T);return d>0?r.l<=st:r.h>=st}return false}
/* крок бота на свічці r; повертає найгірший капітал усередині свічки (null — рахувати, як завжди, через eqw) */
function fineStep(b,F,i,r,en,h,xs,oc,ss){const coarse=()=>{b.step(i,r,en,h,xs,oc,ss);return null};
if(!b.pos&&!b.po||!fineTouch(b,i,r,h))return coarse();
const g=b.g,W=tfMs(g.tf||1),m=F.get(g.pair,r.t,W);F.all++;if(!m||m.length!==W/M1){F.miss.set(g.pair+'|'+r.t,{pair:g.pair,t:r.t,W});return coarse()}
F.hit++;const n0=b.pos?b.pos.f.length:0,k0=b.tr.length;let w=Infinity;
try{b.sub=1;for(const c of m){b.step(i,c,false,h);w=Math.min(w,b.eqw(c));if(b.tr.length>k0)break}
if(b.pos){b.sub=2;b.step(i,{t:r.t,o:r.c,h:r.c,l:r.c,c:r.c},false,h,xs,oc,ss)}}finally{b.sub=0}
const fix=f=>f.map((x,j)=>j<n0?x:{...x,t:r.t,mt:x.t});if(b.pos)b.pos.f=fix(b.pos.f);
for(let j=k0;j<b.tr.length;j++){const t=b.tr[j];b.tr[j]={...t,mt:t.ts,ts:r.t,f:fix(t.f)}}return w}
/* порівняння звичайного (a) і точного (b) бектестів: L — угоди з іншим результатом або лише в одному з двох; time — той самий результат, але вихід на іншій свічці */
const fineKind=t=>t.liq?'ліквідація':t.sl?'SL':t.xs||t.ss?'сигнал':t.pnl>=0?'TP':'вихід';
function fineDiff(a,b){const id=t=>(t.pr||'')+'|'+t.f[0].t,B=new Map(b.map(t=>[id(t),t])),L=[];let same=0,time=0;
for(const t of a){const u=B.get(id(t));B.delete(id(t));if(!u){L.push({t:t.f[0].t,pr:t.pr,a:t,b:null});continue}
if(fineKind(t)===fineKind(u)&&Math.abs(t.pnl-u.pnl)<=Math.max(.01,Math.abs(t.pnl)*.02)){if(t.ts===u.ts)same++;else time++}else L.push({t:t.f[0].t,pr:t.pr,a:t,b:u})}
for(const u of B.values())L.push({t:u.f[0].t,pr:u.pr,a:null,b:u});return{same,time,L:L.sort((x,y)=>x.t-y.t)}}
/* свічки, яким бракує хвилин → запити до біржі: сусідні свічки однієї пари — одним запитом, не більше lim хвилин */
function finePlan(miss,lim=480){const o=[];for(const x of[...miss].sort((a,b)=>a.pair<b.pair?-1:a.pair>b.pair?1:a.t-b.t)){const q=o[o.length-1],e=x.t+x.W;
if(q&&q.pair===x.pair&&e-q.s<=lim*M1)q.e=e;else for(let s=x.t;s<e;s+=1000*M1)o.push({pair:x.pair,s,e:Math.min(e,s+1000*M1)})}return o}
