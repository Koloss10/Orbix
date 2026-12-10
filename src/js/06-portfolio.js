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
