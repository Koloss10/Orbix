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
/* шаблони для Авто-майстра (вхід Long; для Short — дзеркало) */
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
