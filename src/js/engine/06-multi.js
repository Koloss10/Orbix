/* ---------- Один бот на кілька пар (g._ps): список пар і спільний бектест ----------
   Та сама логіка, що на сервері (runner/multi.js): поки угоди немає, бот чекає сигнал на всіх парах; за однакового часу — вища у списку;
   одна угода за раз, спільні PnL, пауза після угоди й ліміт угод. Для однієї пари результат такий самий, як у run(). */
const PS_MAX=20;
const psOf=g=>g&&Array.isArray(g._ps)&&!gridOn(g)?[...new Set([g._ps[0]||g.pair,...g._ps])].filter(p=>typeof p==='string'&&PAIRS[p]).slice(0,PS_MAX):[];
const psOn=g=>psOf(g).length>1;
function runMulti(g,pairs,per,dep=0,keep=1,fine=null){const tf=g.tf||1,W=tfMs(tf),n=Math.floor(per/tf),S=[];
for(const pair of pairs){const gp=normG({...g,pair});let A;try{A=aggC(hist(dk(gp)),tf)}catch(e){continue}if(!A||!A.length)continue;const e=entry(A,gp);
S.push({gp,A,e,VF:+g.vs?volF(A):null,B:mkBot(gp),ix:new Map(A.map((c,i)=>[c.t,i]))})}
if(!S.length)return null;
const T=[...new Set(S.flatMap(s=>s.A.slice(-n).map(c=>c.t)))].sort((a,b)=>a-b).slice(-n),b=mkBot(S[0].gp),M=dep?g.base*ladder(g):0,eq=keep?[]:null;b.bt=1;
let cur=S[0],fw=null,pk=0,dd=0,v=0,broke=0;const use=s=>{cur=s;b.g=s.gp;b.F=s.B.F;b.fr=s.B.fr};
for(const t of T){const i0=Math.floor(t/W),h=i0*tf;
const step=(s,i,en)=>{if(s.VF)b.vf=s.VF[i];const k=b.tr.length,X=[i0,s.A[i],en,h,s.e.x&&s.e.x[i],ocAt(s.e,i),s.e.s&&s.e.s[i]];fw=fine?fineStep(b,fine,...X):(b.step(...X),null);for(let j=k;j<b.tr.length;j++)b.tr[j].pr=s.gp.pair};
const ok=!dep||dep+v>=M;if(!ok)broke=1;let c=null;fw=null;
if(b.pos||b.po){const i=cur.ix.get(t);if(i!=null){c=cur.A[i];step(cur,i,false)}}
else if(ok)for(const s of S){const i=s.ix.get(t);if(i==null||!s.e[i])continue;use(s);step(s,i,s.e[i]);if(b.pos||b.po){c=s.A[i];break}}
if(c||!b.pos){v=c?b.eqv(c):b.cum;const w=c&&fw!=null?Math.min(fw,v):c&&b.pos?b.eqw(c):v;if(w-pk<dd)dd=w-pk;if(v>pk)pk=v;if(v-pk<dd)dd=v-pk}if(keep)eq.push(v)}
return{b,dd,last:v,eq,broke,pk,pair:cur.gp.pair,used:S.map(s=>s.gp.pair)}}
/* внесок кожної пари: угоди, вінрейт, PnL закритих угод */
function multiBy(R,pairs){return pairs.map(p=>{const T=R.b.tr.filter(t=>t.pr===p);return{p,n:T.length,w:T.filter(t=>t.pnl>0).length,pnl:T.reduce((a,t)=>a+t.pnl,0),ok:R.used.includes(p)}}).sort((a,b)=>b.pnl-a.pnl||b.n-a.n)}
