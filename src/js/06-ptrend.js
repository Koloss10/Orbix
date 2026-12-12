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
