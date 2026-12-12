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
