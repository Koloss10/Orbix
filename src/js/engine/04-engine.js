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
/* базові комісії бірж (без знижок): ф'ючерси — тейкер/мейкер, спот — 0,1 % обидві. Bybit USDT-перпетуали: тейкер 0,055 %;
   Binance і OKX — 0,05 %. Біржа — g.ex (налаштування бота, автопідбір); без неї — Binance */
const FEES={Bybit:[.00055,.0002]},feeOf=g=>g.fut?FEES[g.ex]||[.0005,.0002]:[.001,.001];
const normG=g=>{if(+g.tf>0&&+g.tf<1)g.tf=Math.round(g.tf*60)/60;if(g.ftk==null){[g.ftk,g.fmk]=feeOf(g)}return g};
const lbT=(F,t)=>{let lo=0,hi=F.length;while(lo<hi){const m=(lo+hi)>>1;if(F[m].t<t)lo=m+1;else hi=m}return lo};
/* бектест (this.bt, ставить run): ринкові виконання з прослизанням g.slip, лімітний ордер виконується лише тоді, коли
   ціна пройшла його рівень на тік (без правил біржі — на LPEN від ціни): торкання ще не означає, що черга дійшла до ордера.
   Живий бот на сервері й паперові боти рахують за фактом (торкання — виконання), тому там це вимкнено */
const LPEN=1e-4;
/* this.sub — точний бектест (06-fine.js): 1 — крок на хвилинній свічці, 2 — рішення на закритті свічки таймфрейму */
class Bot{constructor(g,fr,flt){this.g=g;this.bt=0;this.F=flt!==undefined?flt:(typeof fltOf==='function'?fltOf(g):null);this.pos=null;this.tr=[];this.cd=0;this.cum=0;this.nd=0;this.ft=g.ftk!=null?g.ftk:g.fee;this.fmk=g.fmk!=null?g.fmk:g.fee;
this.fr=fr!==undefined?fr:(g.fut&&typeof frOf==='function'?frOf(g.pair):null)}
/* реінвест: множник розміру нової угоди — частка g.rv накопиченого прибутку додається до маржі сітки (без зменшення після збитків) */
bf(){return reinvestFactor(this.g,this.cum)*(this.vf||1)}
/* кількість за сумою й ціною з урахуванням кроку, мін. кількості й мін. ордера; 0 — біржа не прийме ордер */
qty(s,px){const F=this.F;if(!F)return s/px;const q=rnd(s/px,F.step,'floor');return q>0&&q>=(F.minQty||0)&&q*px>=(F.minN||0)-1e-9?q:0}
mkt(px,d,out){return this.bt?px*(1+(out?-d:d)*(this.g.slip||0)):px}
pen(x){return this.bt?(this.F&&this.F.tick>0?this.F.tick:x*LPEN):0}
lp(x,up){const F=this.F;return F&&F.tick?rnd(x,F.tick,up?'ceil':'floor'):x}
eqv(r){const g=this.g,p=this.pos;if(!p)return this.cum;const v=p.q*r.c;return this.cum+p.real+dOf(g,p)*(v-p.cost)-this.ft*v}
/* найгірший капітал усередині свічки: позиція за low (Long) чи high (Short). Лімітні докупівлі вище low до нього вже виконані,
   тож оцінка чесна. Вхід ринковим на закритті цієї свічки — після екстремуму, його не рахуємо */
eqw(r){const p=this.pos;if(!p||p.f[0].t===r.t&&p.f[0].lo==null)return this.eqv(r);return this.eqv({c:dOf(this.g,p)>0?r.l:r.h})}
fund(r){const p=this.pos,F=this.fr;if(!p||!F||!F.length||r.t==null||this.sub===2)return;const W=this.sub?6e4:tfMs(this.g.tf||1);let k=lbT(F,r.t);
for(;k<F.length&&F[k].t<r.t+W;k++){const px=F[k].t-r.t<6e4?r.o:r.c,a=dOf(this.g,p)*F[k].r*p.q*px*(this.g.frx!=null?this.g.frx:1);p.real-=a;p.fd+=a}}
step(i,r,en,h=i,xs=false,oc=null,ss=false){const g=this.g,p=this.pos,d=p?dOf(g,p):g.d||(en<0?-1:1),L=g.lev||1,fv=x=>d>0?r.h>=x:r.l<=x,ad=x=>d>0?r.l<=x:r.h>=x,adm=x=>d>0?(r.ml!=null?r.ml:r.l)<=x:(r.mh!=null?r.mh:r.h)>=x,fvL=x=>d>0?r.h>=x+this.pen(x):r.l<=x-this.pen(x),adL=x=>d>0?r.l<=x-this.pen(x):r.h>=x+this.pen(x);
/* вхід з відступом (g.eo — частка, g.ew — свічок чекати): сигнал ставить лімітний ордер на eo нижче закриття (Short — вище);
   виконується, коли ціна свічки його торкнулась (за ціною ордера, комісія мейкера), не виконався за ew свічок — знімається.
   this.po — ордер, що чекає (зберігається в стані сервера); вхід з нього — pos.f[0].lo = час створення ордера (ідентифікатор на біржі) */
if(!p){const po=this.po;
if(po){if(i>po.exp){this.po=null;this.pox=po.t}else{const d0=po.d,hit=d0>0?r.l<=po.px-this.pen(po.px):r.h>=po.px+this.pen(po.px);
if(hit){this.po=null;const L0=g.lev||1,bf=po.bf||1,q0=this.qty(g.base*L0*bf,po.px);if(!q0)return;const s0=q0*po.px;
this.pos={q:q0,bf,cost:s0,n:1,last:po.px,first:po.px,peak:po.px,real:-this.fmk*s0,fee:this.fmk*s0,fd:0,t1:0,...((sb=>sb?{sb}:{})(slFix(g.d?g:gOf(g,{d:d0}),po.px,g.d||d0))),f:[{t:r.t,p:po.px,k:'e',lo:po.t}],...(g.bz>0?{lots:[q0]}:{}),...(g.d?{}:{d:d0})}}return}}
if(en&&i>=this.cd&&!(g.maxd>0&&this.nd>=g.maxd)&&!(g.sls&&this.hs)&&!this.wp){const bf=this.bf();
if(g.eo>0){const px=this.lp(r.c*(1-d*g.eo),d<0);if(px>0)this.po={px,d,t:r.t,exp:i+Math.max(1,Math.round(g.ew||3)),bf};return}
const pe=this.mkt(r.c,d),q0=this.qty(g.base*L*bf,pe);if(!q0)return;const s0=q0*pe;this.pos={q:q0,bf,cost:s0,n:1,last:pe,first:pe,peak:pe,real:-this.ft*s0,fee:this.ft*s0,fd:0,t1:0,...((sb=>sb?{sb}:{})(slFix(g.d?g:gOf(g,{d}),pe,g.d||d))),f:[{t:r.t,p:pe,k:'e'}],...(g.bz>0?{lots:[q0]}:{}),...(g.d?{}:{d})}}return}
this.fund(r);
let avg,x=0,lq=0,slp,lqp,stop=0,filled=0,tk=0;
/* активний трейлінг-стоп, якщо свічка відкрилась по прибутковий бік від нього: шлях до докупівлі чи SL, що лежать далі,
   неминуче проходить через стоп, тож він спрацьовує першим (так закриває й біржа) */
const tst=g.trail&&p.ta&&(d>0?r.o>p.peak*(1-g.trail):r.o<p.peak*(1+g.trail))?p.peak*(1-d*g.trail):0;
for(;;){avg=p.cost/p.q;slp=p.t1&&p.be?p.be:p.sb>0?p.sb:avg*(1-d*g.sl);lqp=liqPx(g,p.cost,p.q,p.real,this.cum,p.bf,d);
const lqF=lqp&&(d>0?lqp>slp:lqp<slp),lim=lqF?lqp:slp;
const nx=!p.t1&&!p.dx&&p.n<g.orders&&!ocOf(g,p.n)?this.lp(p.last*(1-d*stepAt(g,p.n)),d<0):0;
if(tst&&!filled&&(d>0?tst>lim:tst<lim)&&!(nx&&(d>0?nx>=tst:nx<=tst))&&ad(tst))break; // вихід за трейлінгом нижче
if(nx&&(d>0?nx>lim:nx<lim)&&adL(nx)){const qn=this.qty(g.base*L*(p.bf||1)*volAt(g,p.n),nx);if(!qn){p.dx=1;continue}const s=qn*nx;p.q+=qn;p.cost+=s;p.real-=this.fmk*s;p.fee=(p.fee||0)+this.fmk*s;p.n++;p.last=nx;p.f.push({t:r.t,p:nx,k:'e'});if(p.lots)p.lots.push(qn);filled=1;continue}
const hitL=lqp&&adm(lqp),hitS=ad(slp);
if(lqF?hitL:(!hitS&&hitL)){x=lqp;lq=1;stop=1}else if(hitS){x=slp*(1-d*(g.slip||0));stop=1;tk=1}break}
/* закриття в беззбиток (g.bz — кількість останніх ордерів): коли виконано більше за bz ордерів і ціна повертається до
   беззбитку всієї позиції (з урахуванням комісій), останні bz ордерів закриваються лімітним ордером; решта йде до TP.
   Їхні рівні знову в сітці (p.last — ціна останнього ордера, що лишився): нова просадка — нові докупівлі на тих самих рівнях */
if(!stop&&!filled&&g.bz>0&&!p.t1&&p.n>g.bz&&p.lots&&p.lots.length===p.n){const qs=p.lots.slice(-g.bz).reduce((a,b)=>a+b,0);
if(qs<p.q){const px=this.lp((d*p.cost-p.real)/(d*p.q-this.fmk*qs),d>0);if(fvL(px)){const v=qs*px,c=avg*qs;p.real+=d*(v-c)-this.fmk*v;p.fee=(p.fee||0)+this.fmk*v;p.q-=qs;p.cost-=c;p.n-=g.bz;p.lots=p.lots.slice(0,-g.bz);
const fe=p.f.filter(e=>e.k==='e');p.last=fe[p.n-1]?fe[p.n-1].p:p.last;p.f.push({t:r.t,p:px,k:'b'});p.nbz=(p.nbz||0)+1;return}}}
if(!stop&&!filled&&tpsOn(g)){const T=g.tps,b0=p.a1||avg;let k=p.tk||0;
for(;k<T.length;k++){const t=this.lp(b0*(1+d*T[k][0]),d>0);if(!fvL(t))break;if(!p.t1){p.t1=1;p.a1=avg;p.q0=p.q;p.be=g.be==1?avg:g.be==2?t:0}
const qc=this.F?rnd(p.q0*T[k][1],this.F.step,'floor'):p.q0*T[k][1];if(k===T.length-1||qc>=p.q-1e-12){x=t;break}
if(qc>0){const sh=qc/p.q,v=qc*t,c=p.cost*sh;p.real+=d*(v-c)-this.fmk*v;p.fee=(p.fee||0)+this.fmk*v;p.q-=qc;p.cost-=c;p.f.push({t:r.t,p:t,k:'x'})}}p.tk=k}
else if(!stop&&!filled){const t=this.lp(p.t1?p.a1*(1+d*g.tp2):avg*(1+d*g.tp),d>0);
if(g.s1>0&&!p.t1){if(fvL(t)){const sh=this.F?rnd(p.q*g.s1,this.F.step,'floor')/p.q:g.s1;if(sh<=0||sh>=1){x=t}else{const v=p.q*sh*t,c=p.cost*sh;p.real+=d*(v-c)-this.fmk*v;p.fee=(p.fee||0)+this.fmk*v;p.q*=1-sh;p.cost*=1-sh;p.t1=1;p.f.push({t:r.t,p:t,k:'x'});p.a1=avg;p.be=g.be==1?avg:g.be==2?t:0}}}
/* трейлінг: активується при досягненні TP і далі діє на кожній свічці; стоп рахується від піку
   попередніх свічок, бо порядок high/low усередині свічки невідомий. У свічці активації пік — сам рівень
   активації (як activePrice на біржі), а не екстремум свічки: невідомо, чи ціна дійшла до екстремуму раніше,
   ніж відкотилась на відстань трейлінгу. Якщо свічка закрилась за стопом від рівня активації, біржа вже закрила б
   позицію не гірше за цей стоп — вихід за ним. */
else if(g.trail){if(p.ta){const st=p.peak*(1-d*g.trail);if(ad(st)){x=st;tk=1}else p.peak=d>0?Math.max(p.peak,r.h):Math.min(p.peak,r.l)}else if(fv(t)){p.ta=1;p.peak=t;const st=t*(1-d*g.trail);if(d>0?r.c<=st:r.c>=st){x=st;tk=1}}}
else if(fvL(t))x=t}
/* докупівля з умовами: за закриттям свічки, якщо ціна дійшла до рівня, лишилась до SL і ліквідації, а умови виконані */
if(!x&&!stop&&!filled&&!p.t1&&!p.dx&&p.n<g.orders&&ocOf(g,p.n)&&oc&&oc(d,p.n)){const lvl=p.last*(1-d*stepAt(g,p.n)),lqF=lqp&&(d>0?lqp>slp:lqp<slp),lim=lqF?lqp:slp;
if((d>0?r.c<=lvl:r.c>=lvl)&&(d>0?r.c>lim:r.c<lim)){const pm=this.mkt(r.c,d),qn=this.qty(g.base*L*(p.bf||1)*volAt(g,p.n),pm);if(!qn)p.dx=1;else{const s=qn*pm;p.q+=qn;p.cost+=s;p.real-=this.ft*s;p.fee=(p.fee||0)+this.ft*s;p.n++;p.last=pm;p.f.push({t:r.t,p:pm,k:'e',m:1});if(p.lots)p.lots.push(qn);return}}}
/* підтяжка сітки: поки виконано лише вхід, сітка йде за ціною — орієнтир докупівель не далі pu від закриття свічки */
if(!x&&!stop&&!filled&&this.sub!==1&&+g.pu>0&&p.n===1&&!p.t1){const a=r.c*(1-d*g.pu);if(d>0?a>p.last:a<p.last)p.last=a}
if(!x&&(xs===true||xs===-d)&&this.pos&&d*(r.c-p.cost/p.q)/(p.cost/p.q)>=(g.xmin||0)){x=r.c;tk=1;p.xsig=1}
/* стоп за сигналом: набір умов g.fsl виконано на закритті свічки, угода в мінусі — закриття ринковим */
if(!x&&(ss===true||ss===-d)&&this.pos&&d*(r.c-p.cost/p.q)<0){x=r.c;tk=1;p.ssig=1}
if(x&&tk&&!stop)x=this.mkt(x,d,1); // ринковий вихід (трейлінг, сигнал); стоп уже з прослизанням
if(x){let pnl;if(lq&&g.mg!=='c')pnl=p.real-p.cost/L;else{const v=p.q*x,fx=(tk?this.ft:this.fmk)*v;pnl=p.real+d*(v-p.cost)-fx;p.fee=(p.fee||0)+fx}this.cum+=pnl;
if(stop||p.ssig)this.hs=1;if(lq&&g.mg==='c')this.wp=1; // перехресна маржа: ліквідація з'їдає рахунок — нових угод немає // «зупинити бота після стопу» (g.sls)
this.tr.push({i:h,ts:r.t,pnl,n:p.n,fee:p.fee||0,...(p.d?{d:p.d}:{}),liq:lq,sl:stop&&!lq,...(p.xsig?{xs:1}:{}),...(p.ssig?{ss:1}:{}),fd:p.fd,f:p.f.concat({t:r.t,p:x,k:'x'})});this.pos=null;this.nd++;this.cd=i+g.cd+1}}}
function run(A,e,g,off=0,keep=0,dep=0,fine=null){const b=mkBot(g);b.bt=1;const tf=g.tf||1,M=dep?g.base*ladder(g):0,eq=keep?[]:null,VF=+g.vs?volF(A):null;let pk=0,dd=0,v=0,broke=0;for(let i=0;i<A.length;i++){const ok=!dep||dep+v>=M;if(!ok)broke=1;if(VF)b.vf=VF[i];const X=[i,A[i],ok?e[i]:false,off+i*tf,e.x&&e.x[i],ocAt(e,i),e.s&&e.s[i]],fw=fine?fineStep(b,fine,...X):(b.step(...X),null);v=b.eqv(A[i]);const w=fw!=null?Math.min(fw,v):b.eqw?b.eqw(A[i]):v;if(w-pk<dd)dd=w-pk;if(v>pk)pk=v;if(v-pk<dd)dd=v-pk;if(keep)eq.push(v)}return{b,dd,last:v,eq,broke,pk}}
function summ(R,dep){const tr=R.b.tr;let w=0,gp=0,gl=0,o=0;for(const t of tr){if(t.pnl>0){w++;gp+=t.pnl}else gl-=t.pnl;o+=t.n}const n=tr.length,s=R.eq?Math.ceil(R.eq.length/240):1;
return{n,wr:n?w/n*100:0,pnl:R.last,real:R.b.cum,unr:R.last-R.b.cum,dd:R.dd,ddp:R.dd/dep*100,roi:R.last/dep*100,pf:gl?gp/gl:gp?Infinity:0,avg:n?R.b.cum/n:0,ao:n?o/n:0,liq:tr.filter(t=>t.liq).length,fund:tr.reduce((a,t)=>a+(t.fd||0),0)+(R.b.pos?R.b.pos.fd||0:0),broke:R.broke,cur:R.eq?R.eq.filter((_,i)=>i%s===0):[]}}
const ladder=g=>{if(g&&+g.grd)return 1;let u=0;for(let k=0;k<g.orders;k++)u+=volAt(g,k);return u};
function bt(g,per,dep,keep=1,fine=null){normG(g);const tf=g.tf||1,A=aggC(hist(dk(g)),tf),k=Math.min(A.length,Math.floor(per/tf)),e=entry(A,g);return run(A.slice(-k),e.slice(-k),g,(A.length-k)*tf,keep,dep,fine)}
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



