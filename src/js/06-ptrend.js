/* ---------- Портфельний тренд (v59): часовий імпульс на кошику монет з розміром за волатильністю ----------
   Як у фондів, що слідують за трендом (CTA): щодня для кожної монети сигнал = середнє sign(дохідність за H днів) по кількох горизонтах
   (−1…1; лише Long — 0…1), вага ∝ сигнал / волатильність монети (60 днів), потім увесь портфель масштабується до цільової річної
   волатильності tv за коваріацією 60 днів; сумарне плече ≤ cap. Комісія тейкера — на обіг при щоденній перебудові.
   Параметри стандартні, без підбору під історію: на реальних даних (20 монет, 4 роки) результат стійкий до вибору горизонтів.
   S — {pair: [{t, c}]} денні закриття; повертає щоденну дохідність, криву капіталу, статистику, ваги на останній день. */
const PT_DEF={hz:[7,14,28,56],tv:.25,cap:2,lo:0,fee:.00055,vl:60};
function ptAlign(S){const K=Object.keys(S).filter(k=>S[k]&&S[k].length>70);if(!K.length)return{K,T:[],C:{}};let T=S[K[0]].map(x=>x.t);
for(const k of K.slice(1)){const s=new Set(S[k].map(x=>x.t));T=T.filter(t=>s.has(t))}const C={};for(const k of K){const m=new Map(S[k].map(x=>[x.t,x.c]));C[k]=T.map(t=>m.get(t))}return{K,T,C}}
function ptWeights(C,K,t,o){const r=(k,i)=>C[k][i]/C[k][i-1]-1,w={},V=o.vl;
for(const k of K){let s=0;for(const h of o.hz)s+=Math.sign(C[k][t]/C[k][t-h]-1);s/=o.hz.length;if(o.lo)s=Math.max(0,s);let v=0;for(let i=t-V+1;i<=t;i++)v+=r(k,i)**2;v=Math.sqrt(v/V);w[k]=v>0?s/v:0}
let pv=0;for(const a of K)for(const b of K){if(!w[a]||!w[b])continue;let c=0;for(let i=t-V+1;i<=t;i++)c+=r(a,i)*r(b,i);pv+=w[a]*w[b]*c/V}
const sc=pv>0?o.tv/Math.sqrt(365)/Math.sqrt(pv):0;let g=0;for(const k of K){w[k]*=sc;g+=Math.abs(w[k])}if(g>o.cap)for(const k of K)w[k]*=o.cap/g;return w}
function ptRun(S,opt={}){const o={...PT_DEF,...opt},{K,T,C}=ptAlign(S),st=Math.max(...o.hz,o.vl)+1,R=[],E=[],D=[];let eq=1,pk=1,dd=0,w0={},fee=0,last={};
for(let t=st;t<T.length-1;t++){const w=ptWeights(C,K,t,o);let x=0,turn=0;for(const k of K){x+=w[k]*(C[k][t+1]/C[k][t]-1);turn+=Math.abs(w[k]-(w0[k]||0))}const fx=turn*o.fee;x-=fx;fee+=fx*eq;w0=w;
eq*=1+x;R.push(x);E.push(eq);D.push(T[t+1]);if(eq>pk)pk=eq;dd=Math.min(dd,eq/pk-1)}
if(T.length>st)last=ptWeights(C,K,T.length-1,o);const m=R.length?R.reduce((a,b)=>a+b,0)/R.length:0,sd=R.length?Math.sqrt(R.reduce((a,b)=>a+(b-m)**2,0)/R.length):0;
const Y={};R.forEach((v,i)=>{const y=new Date(D[i]).getUTCFullYear();Y[y]=(Y[y]||1)*(1+v)});
return{K,R,E,D,ret:eq-1,sharpe:sd>0?m/sd*Math.sqrt(365):0,dd,fee,years:Object.fromEntries(Object.entries(Y).map(([y,v])=>[y,v-1])),w:last,days:R.length}}
