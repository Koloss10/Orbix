/* ---------- гнучкі індикатори ----------
   Набір умов (CS) — масив груп; група — масив фільтрів. Набір виконано, якщо виконана БУДЬ-ЯКА група (АБО);
   група виконана, якщо виконані ВСІ її фільтри (І).
   Фільтр: {a, op, b}. Операнд: {t:'f', i, tf, p:[…]} — індикатор (FI) на таймфреймі tf (год; 0 — таймфрейм бота),
   або {t:'n', v} — число. op: '<', '>', 'xu' (перетинає вгору), 'xd' (перетинає вниз).
   Сигнальний фільтр: {a:{t:'s', i, tf}} — готовий сигнал (SIG) у напрямку угоди; op і b не потрібні.
   Значення — лише на закритих свічках (старший таймфрейм — остання закрита свічка, як ocTf).
   Дзеркало для Short нейтрального бота: осцилятор → f(x), рівень ціни → −x і парний рівень (верхня ↔ нижня смуга),
   число поряд із рівнем ціни → −v. Для бота Long або Short умови пишуться як є (без дзеркала). */
const FIC={i:'Індикатори',l:'Рівні ціни',t:'Час',s:'Сигнали'};
function smma(c,n){const o=[];let a=c[0];for(let i=0;i<c.length;i++){a=i?(a*(n-1)+c[i])/n:c[0];o.push(a)}return o}
function lsma(c,n){return c.map((_,i)=>{if(i<n-1)return c[i];let sx=0,sy=0,sxy=0,sxx=0;for(let j=0;j<n;j++){const y=c[i-n+1+j];sx+=j;sy+=y;sxy+=j*y;sxx+=j*j}const b=(n*sxy-sx*sy)/(n*sxx-sx*sx||1);return(sy-b*sx)/n+b*(n-1)})}
function alma(c,n,off=.85,sg=6){const m=off*(n-1),s=n/sg,w=[];let ws=0;for(let j=0;j<n;j++){const x=Math.exp(-((j-m)**2)/(2*s*s));w.push(x);ws+=x}
return c.map((_,i)=>{if(i<n-1)return c[i];let t=0;for(let j=0;j<n;j++)t+=w[j]*c[i-n+1+j];return t/ws})}
function vwma(A,n){const o=[];let pv=0,v=0;for(let i=0;i<A.length;i++){const x=A[i],q=+x.v||0;pv+=x.c*q;v+=q;if(i>=n){const y=A[i-n],r=+y.v||0;pv-=y.c*r;v-=r}o.push(v>0?pv/v:x.c)}return o}
function ehlers(c,n){const a=Math.exp(-1.414*Math.PI/n),b=2*a*Math.cos(1.414*Math.PI/n),c2=b,c3=-a*a,c1=1-c2-c3,o=[];
for(let i=0;i<c.length;i++)o.push(i<2?c[i]:c1*(c[i]+c[i-1])/2+c2*o[i-1]+c3*o[i-2]);return o}
function stdA(c,n){return c.map((_,i)=>{if(i<n-1)return 0;let s=0,q=0;for(let j=i-n+1;j<=i;j++){s+=c[j];q+=c[j]*c[j]}const m=s/n;return Math.sqrt(Math.max(q/n-m*m,0))})}
function rviA(c,n){const sd=stdA(c,10),u=[],d=[];for(let i=0;i<c.length;i++){const x=i?c[i]-c[i-1]:0;u.push(x>0?sd[i]:0);d.push(x<0?sd[i]:0)}
const U=ema(u,n),D=ema(d,n);return U.map((x,i)=>x+D[i]>0?100*x/(x+D[i]):50)}
function cmoA(c,n){return c.map((_,i)=>{if(i<n)return 0;let u=0,d=0;for(let j=i-n+1;j<=i;j++){const x=c[j]-c[j-1];if(x>0)u+=x;else d-=x}return u+d>0?100*(u-d)/(u+d):0})}
function stLine(A,n,m){const T=atr(A,n),o=[];let up=0,dn=0,dir=1;for(let i=0;i<A.length;i++){const x=A[i],mid=(x.h+x.l)/2,bu=mid+m*T[i],bl=mid-m*T[i];
if(!i){up=bu;dn=bl;o.push(bl);continue}const pc=A[i-1].c;up=bu<up||pc>up?bu:up;dn=bl>dn||pc<dn?bl:dn;if(dir>0&&x.c<dn)dir=-1;else if(dir<0&&x.c>up)dir=1;o.push(dir>0?dn:up)}return o}
function sarLine(A,st=.02,mx=.2){if(!A.length)return[];const o=[A[0].l];let up=true,sar=A[0].l,ep=A[0].h,af=st;
for(let i=1;i<A.length;i++){const x=A[i],p=A[i-1];sar=sar+af*(ep-sar);if(up){sar=Math.min(sar,p.l,i>1?A[i-2].l:p.l);if(x.l<sar){up=false;sar=ep;ep=x.l;af=st}else if(x.h>ep){ep=x.h;af=Math.min(mx,af+st)}}
else{sar=Math.max(sar,p.h,i>1?A[i-2].h:p.h);if(x.h>sar){up=true;sar=ep;ep=x.h;af=st}else if(x.l<ep){ep=x.l;af=Math.min(mx,af+st)}}o.push(sar)}return o}
function vortexA(A,n,plus){return A.map((x,i)=>{if(i<n)return 1;let vp=0,vm=0,tr=0;for(let j=i-n+1;j<=i;j++){const y=A[j],p=A[j-1];vp+=Math.abs(y.h-p.l);vm+=Math.abs(y.l-p.h);tr+=Math.max(y.h-y.l,Math.abs(y.h-p.c),Math.abs(y.l-p.c))}return tr>0?(plus?vp:vm)/tr:1})}
const donA=(A,n,k,sh)=>A.map((_,i)=>{const e=i-(sh?1:0);if(e<0)return k==='h'?A[i].h:A[i].l;return k==='h'?hhv(A,e,n,'h'):llv(A,e,n,'l')});
const ichA=(A,k)=>{const mid=(i,n)=>(hhv(A,i,n)+llv(A,i,n))/2;return A.map((x,i)=>{const j=Math.max(0,i-26);return k==='t'?mid(i,9):k==='k'?mid(i,26):k==='a'?(mid(j,9)+mid(j,26))/2:mid(j,52)})};
const mfvA=(A,n)=>smaA(A.map(x=>x.h>x.l?(x.c-x.o)/(x.h-x.l)*150:0),n);
const chaikin=(A,f,s)=>{let ad=0;const L=A.map(x=>{ad+=x.h>x.l?((x.c-x.l)-(x.h-x.c))/(x.h-x.l)*(+x.v||0):0;return ad});const a=ema(L,f),b=ema(L,s);return a.map((x,i)=>x-b[i])};
const aoA=A=>{const m=A.map(x=>(x.h+x.l)/2),a=smaA(m,5),b=smaA(m,34);return a.map((x,i)=>x-b[i])};
const macdL=(c,f,s)=>{const a=ema(c,f),b=ema(c,s);return a.map((x,i)=>x-b[i])};
/* реєстр: id → [назва, категорія, вид, параметри [[ключ, назва, типове]], обчислення (B, P) → масив, розігрів (P) → свічок, пара для дзеркала]
   вид: 'o' — осцилятор (дзеркало m), 'l' — рівень ціни, 'a' — без дзеркала; m — функція дзеркала осцилятора */
const N_=(k,n,v)=>[k,n,v];
/* дельта свічки: обсяг агресивних покупок (bv, свічки Binance) мінус продажів; без bv — оцінка за тілом свічки (позначено в підказці) */
const dqOf=x=>{const v=+x.v||0;return x.bv!=null?2*x.bv-v:x.h>x.l?v*(x.c-x.o)/(x.h-x.l):0};
const dltOf=x=>{const v=+x.v||0;return v>0?dqOf(x)/v*100:0};
/* фандинг і відкритий інтерес пари для поточного розрахунку умов (csEval ставить їх з A._fr/A._oi або з даних браузера) */
let FRX=null,OIX=null;
const FI={
vol:['Обсяг (базовий)','i','a',[],B=>B.map(x=>+x.v||0),()=>0],
volq:['Обсяг (номінальний), USDT','i','a',[],B=>B.map(x=>(+x.v||0)*x.c),()=>0],
dlt:['Дельта обсягу, % (покупці − продавці)','i','o',[N_('n','Згладжування, свічок',1)],(B,P)=>{const D=B.map(dltOf);return P.n>1?ema(D,P.n):D},P=>P.n,null,x=>-x],
cvd:['CVD — накопичена дельта за n свічок, % обсягу','i','o',[N_('n','Свічок',24)],(B,P)=>{const o=[];let sd=0,sv=0;for(let i=0;i<B.length;i++){const x=B[i],v=+x.v||0;sd+=dqOf(x);sv+=v;if(i>=P.n){const y=B[i-P.n];sd-=dqOf(y);sv-=+y.v||0}o.push(sv>0?sd/sv*100:0)}return o},P=>P.n,null,x=>-x],
fr:['Фандинг, % за 8 год','i','o',[],B=>{const F=FRX;if(!F||!F.length)return B.map(()=>0);let k=0;return B.map(x=>{while(k<F.length&&F[k].t<=x.t)k++;return k?F[k-1].r*100:0})},()=>0,null,x=>-x],
oi:['Відкритий інтерес: зміна за n свічок, %','i','a',[N_('n','Свічок',24)],(B,P)=>{const O=OIX;if(!O||!O.length)return B.map(()=>0);let k=0;const v=B.map(x=>{while(k<O.length&&O[k].t<=x.t)k++;return k?O[k-1].v:0});return v.map((x,i)=>i>=P.n&&v[i-P.n]>0&&x>0?(x/v[i-P.n]-1)*100:0)},P=>P.n],
vsp:['Детектор стрибків обсягу (× середнього)','i','a',[N_('n','Період',20)],(B,P)=>{const v=B.map(x=>+x.v||0),m=smaA(v,P.n);return v.map((x,i)=>m[i]>0?x/m[i]:1)},P=>P.n],
rsi:['RSI','i','o',[N_('n','Період',14)],(B,P)=>rsi(cl(B),P.n),P=>P.n*2,null,x=>100-x],
rvi:['RVI','i','o',[N_('n','Період',14)],(B,P)=>rviA(cl(B),P.n),P=>P.n*2+10,null,x=>100-x],
cci:['CCI','i','o',[N_('n','Період',20)],(B,P)=>cci(B,P.n),P=>P.n,null,x=>-x],
mfi:['MFI','i','o',[N_('n','Період',14)],(B,P)=>mfi(B,P.n),P=>P.n+1,null,x=>100-x],
cmo:['CMO','i','o',[N_('n','Період',14)],(B,P)=>cmoA(cl(B),P.n),P=>P.n+1,null,x=>-x],
wr:['Williams %R','i','o',[N_('n','Період',14)],(B,P)=>willr(B,P.n),P=>P.n,null,x=>-100-x],
stk:['Stochastic %K','i','o',[N_('n','Період',14)],(B,P)=>stoch(B,P.n),P=>P.n,null,x=>100-x],
std:['Stochastic %D (3)','i','o',[N_('n','Період',14)],(B,P)=>smaA(stoch(B,P.n),3),P=>P.n+3,null,x=>100-x],
srs:['Stochastic RSI','i','o',[N_('n','Період',14)],(B,P)=>stochRsi(cl(B),P.n),P=>P.n*2+3,null,x=>100-x],
crsi:['RSI Коннорса','i','o',[],B=>crsi(cl(B)),()=>101,null,x=>100-x],
adx:['ADX — сила тренду','i','a',[N_('n','Період',14)],(B,P)=>adx(B,P.n),P=>P.n*2],
vip:['Vortex VI+','i','a',[N_('n','Період',14)],(B,P)=>vortexA(B,P.n,1),P=>P.n+1,'vim'],
vim:['Vortex VI−','i','a',[N_('n','Період',14)],(B,P)=>vortexA(B,P.n,0),P=>P.n+1,'vip'],
atr:['ATR (у ціні)','i','a',[N_('n','Період',14)],(B,P)=>atr(B,P.n),P=>P.n*2],
atrp:['ATR%','i','a',[N_('n','Період',14)],(B,P)=>{const T=atr(B,P.n);return B.map((x,j)=>T[j]/x.c*100)},P=>P.n*2],
roc:['ROC — зміна ціни, %','i','o',[N_('n','Період',9)],(B,P)=>rocA(cl(B),P.n),P=>P.n+1,null,x=>-x],
pch:['% зміни ціни за N свічок','i','o',[N_('n','Свічок',24)],(B,P)=>rocA(cl(B),P.n),P=>P.n+1,null,x=>-x],
pcc:['% зміни свічки','i','o',[],B=>B.map(x=>x.o>0?(x.c/x.o-1)*100:0),()=>1,null,x=>-x],
bbw:['Ширина смуг Боллінджера, %','i','a',[N_('n','Період',20),N_('k','Відхилень',2)],(B,P)=>{const c=cl(B),[L,U]=bbands(c,P.n,P.k),m=smaA(c,P.n);return B.map((x,j)=>isFinite(L[j])&&m[j]>0?(U[j]-L[j])/m[j]*100:NaN)},P=>P.n],
bbp:['Bollinger %B (0 — нижня, 100 — верхня)','i','o',[N_('n','Період',20),N_('k','Відхилень',2)],(B,P)=>{const[L,U]=bbands(cl(B),P.n,P.k);return B.map((x,j)=>U[j]>L[j]&&isFinite(L[j])?(x.c-L[j])/(U[j]-L[j])*100:50)},P=>P.n,null,x=>100-x],
macd:['MACD — лінія','i','o',[N_('f','Швидка',12),N_('s','Повільна',26)],(B,P)=>macdL(cl(B),P.f,P.s),P=>P.s*2,null,x=>-x],
macs:['MACD — сигнальна (9)','i','o',[N_('f','Швидка',12),N_('s','Повільна',26)],(B,P)=>ema(macdL(cl(B),P.f,P.s),9),P=>P.s*2+9,null,x=>-x],
mach:['MACD — гістограма','i','o',[N_('f','Швидка',12),N_('s','Повільна',26)],(B,P)=>{const m=macdL(cl(B),P.f,P.s),g=ema(m,9);return m.map((x,i)=>x-g[i])},P=>P.s*2+9,null,x=>-x],
ao:['Чудовий осцилятор (AO)','i','o',[],B=>aoA(B),()=>34,null,x=>-x],
cho:['Осцилятор Чайкіна','i','o',[N_('f','Швидка',3),N_('s','Повільна',10)],(B,P)=>chaikin(B,P.f,P.s),P=>P.s*3,null,x=>-x],
wt:['VMC WaveTrend','i','o',[N_('a','Канал',10),N_('b','Середня',21)],(B,P)=>waveTrend(B,P.a,P.b)[0],P=>P.a+P.b*2,null,x=>-x],
mfv:['VMC Money Flow','i','o',[N_('n','Період',60)],(B,P)=>mfvA(B,P.n),P=>P.n,null,x=>-x],
c:['Ціна закриття','l','l',[],B=>cl(B),()=>0],o:['Ціна відкриття','l','l',[],B=>B.map(x=>x.o),()=>0],
h:['Максимум свічки','l','l',[],B=>B.map(x=>x.h),()=>0,'l'],l:['Мінімум свічки','l','l',[],B=>B.map(x=>x.l),()=>0,'h'],
ema:['EMA','l','l',[N_('n','Період',50)],(B,P)=>ema(cl(B),P.n),P=>P.n*2],sma:['SMA','l','l',[N_('n','Період',50)],(B,P)=>smaA(cl(B),P.n),P=>P.n],
wma:['WMA','l','l',[N_('n','Період',50)],(B,P)=>wma(cl(B),P.n),P=>P.n],hma:['Ковзне середнє Халла (HMA)','l','l',[N_('n','Період',55)],(B,P)=>hma(cl(B),P.n),P=>P.n+8],
smma:['SMMA','l','l',[N_('n','Період',50)],(B,P)=>smma(cl(B),P.n),P=>P.n*2],lsma:['LSMA','l','l',[N_('n','Період',25)],(B,P)=>lsma(cl(B),P.n),P=>P.n],
alma:['ALMA','l','l',[N_('n','Період',9)],(B,P)=>alma(cl(B),P.n),P=>P.n],vwma:['VWMA','l','l',[N_('n','Період',20)],(B,P)=>vwma(B,P.n),P=>P.n],
ess:['Ehlers SuperSmoother','l','l',[N_('n','Період',10)],(B,P)=>ehlers(cl(B),P.n),P=>P.n*3],
bbu:['Боллінджер — верхня','l','l',[N_('n','Період',20),N_('k','Відхилень',2)],(B,P)=>bbands(cl(B),P.n,P.k)[1],P=>P.n,'bbl'],
bbm:['Боллінджер — середня','l','l',[N_('n','Період',20)],(B,P)=>smaA(cl(B),P.n),P=>P.n],
bbl:['Боллінджер — нижня','l','l',[N_('n','Період',20),N_('k','Відхилень',2)],(B,P)=>bbands(cl(B),P.n,P.k)[0],P=>P.n,'bbu'],
kcu:['Канал Кельтнера — верхня','l','l',[N_('n','Період',20),N_('m','× ATR',2)],(B,P)=>{const e=ema(cl(B),P.n),T=atr(B,P.n);return e.map((x,j)=>x+P.m*T[j])},P=>P.n*2,'kcl'],
kcl:['Канал Кельтнера — нижня','l','l',[N_('n','Період',20),N_('m','× ATR',2)],(B,P)=>{const e=ema(cl(B),P.n),T=atr(B,P.n);return e.map((x,j)=>x-P.m*T[j])},P=>P.n*2,'kcu'],
dcu:['Канал Дончиана — верхня','l','l',[N_('n','Період',20)],(B,P)=>donA(B,P.n,'h',0),P=>P.n,'dcl'],
dcl:['Канал Дончиана — нижня','l','l',[N_('n','Період',20)],(B,P)=>donA(B,P.n,'l',0),P=>P.n,'dcu'],
tzu:['Turtle Zone (Upper)','l','l',[N_('n','Період',20)],(B,P)=>donA(B,P.n,'h',1),P=>P.n+1,'tzl'],
tzl:['Turtle Zone (Lower)','l','l',[N_('n','Період',20)],(B,P)=>donA(B,P.n,'l',1),P=>P.n+1,'tzu'],
stl:['SuperTrend — лінія','l','l',[N_('n','Період ATR',10),N_('m','Множник',3)],(B,P)=>stLine(B,P.n,P.m),P=>P.n*2],
sar:['Parabolic SAR','l','l',[],B=>sarLine(B),()=>10],
ten:['Ichimoku — Tenkan','l','l',[],B=>ichA(B,'t'),()=>9],kij:['Ichimoku — Kijun','l','l',[],B=>ichA(B,'k'),()=>26],
spa:['Ichimoku — Span A','l','l',[],B=>ichA(B,'a'),()=>52,'spb'],spb:['Ichimoku — Span B','l','l',[],B=>ichA(B,'b'),()=>78,'spa'],
ctr:['Тренд свічок (поспіль зелених + / червоних −)','i','o',[],B=>{let k=0;return B.map(x=>{k=x.c>x.o?(k>0?k+1:1):x.c<x.o?(k<0?k-1:-1):0;return k})},()=>0,null,x=>-x],
mru:['Канал Mean reversion — верхня','l','l',[N_('n','Період',50),N_('m','× ATR (1 — слабкі, 2 — середні, 3 — сильні)',2)],(B,P)=>{const s=smaA(cl(B),P.n),T=atr(B,P.n);return s.map((x,j)=>x+P.m*T[j])},P=>P.n*2,'mrl'],
mrl:['Канал Mean reversion — нижня','l','l',[N_('n','Період',50),N_('m','× ATR (1 — слабкі, 2 — середні, 3 — сильні)',2)],(B,P)=>{const s=smaA(cl(B),P.n),T=atr(B,P.n);return s.map((x,j)=>x-P.m*T[j])},P=>P.n*2,'mru'],
dow:['День тижня (1 — пн … 7 — нд)','t','a',[],B=>B.map(x=>(new Date(x.t).getUTCDay()+6)%7+1),()=>0],
dom:['День місяця','t','a',[],B=>B.map(x=>new Date(x.t).getUTCDate()),()=>0],
hod:['Година доби (UTC)','t','a',[],B=>B.map(x=>new Date(x.t).getUTCHours()),()=>0]};
const fiP=(id,p)=>{const d=FI[id]?FI[id][3]:[],o={};d.forEach(([k,,v],j)=>{const x=Array.isArray(p)?+p[j]:NaN;o[k]=isFinite(x)&&x>0?x:v});return o};
const csOn=cs=>Array.isArray(cs)&&cs.some(gr=>Array.isArray(gr)&&gr.length>0);
const csIsNew=C=>Array.isArray(C)&&C.length>0&&Array.isArray(C[0]);
/* серія операнда, вирівняна по свічках бота (NaN — розігрів або ще немає закритої свічки старшого ТФ) */
function fiSeries(A,tfb,o,mir){const F=FI[o.i];if(!F)return A.map(()=>NaN);const id=mir&&F[6]?F[6]:o.i,G=FI[id],P=fiP(id,o.p),H=Math.max(+o.tf||tfb,tfb),wu=G[5](P),
key='fi'+id+'|'+H+'|'+JSON.stringify(P),base=memo(A,key,()=>{if(H<=tfb){const v=G[4](A,P);return A.map((_,j)=>j>=wu?v[j]:NaN)}
const T=memo(A,'oct'+H,()=>ocTf(A,H,tfb)),v=G[4](T.B,P);return T.m.map(j=>j>=wu?v[j]:NaN)});if(!mir)return base;
return G[2]==='o'?base.map(G[7]):G[2]==='l'?base.map(x=>-x):base}
function sigSeries(A,tfb,o){const H=Math.max(+o.tf||tfb,tfb),f=SIG[o.i];if(!f)return A.map(()=>0);
return memo(A,'fs'+o.i+'|'+H,()=>{if(H<=tfb){const s=f(A,DEF);return A.map((_,j)=>j>=60?s[j]:0)}const T=memo(A,'oct'+H,()=>ocTf(A,H,tfb)),s=f(T.B,DEF);return T.m.map(j=>j>=60?s[j]:0)})}
/* набір умов → масив true/false по свічках A; d — напрям угоди, mir — дзеркало для Short нейтрального бота */
function csEval(A,g,cs,d=1,mir=false){const n=A.length,tfb=g.tf||1,out=new Array(n).fill(false);if(!csOn(cs))return out;{const pp=g.pair?pairOf(g.pair):'';FRX=A._fr||frOf(pp);OIX=A._oi||oiOf(pp)}
for(const gr of cs){if(!Array.isArray(gr)||!gr.length)continue;const parts=[];let bad=false;
for(const f of gr){if(!f||!f.a){bad=true;break}
if(f.a.t==='s'){const s=sigSeries(A,tfb,f.a);parts.push(i=>s[i]===d);continue}
if(f.a.t!=='f'||!FI[f.a.i]){bad=true;break}const ka=FI[f.a.i][2],a=fiSeries(A,tfb,f.a,mir);
let b;if(f.b&&f.b.t==='f'&&FI[f.b.i])b=fiSeries(A,tfb,f.b,mir);else{let v=f.b?+f.b.v:NaN;if(!isFinite(v)){bad=true;break}if(mir&&ka==='l')v=-v;b=v}
const B=typeof b==='number'?()=>b:i=>b[i],op=f.op;
parts.push(op==='>'?i=>a[i]>B(i):op==='xu'?i=>i>0&&a[i]>B(i)&&a[i-1]<=B(i-1):op==='xd'?i=>i>0&&a[i]<B(i)&&a[i-1]>=B(i-1):i=>a[i]<B(i))}
if(bad)continue;for(let i=0;i<n;i++)if(!out[i]&&parts.every(p=>p(i)))out[i]=true}return out}
/* свічок таймфрейму бота, потрібних набору умов (для сервера: біржа дає до 1000) */
function csNeed(g,cs){if(!csOn(cs))return 0;const tfb=g.tf||1;let n=0;const op=o=>{if(!o)return;const H=Math.max(+o.tf||tfb,tfb);
const w=o.t==='f'&&FI[o.i]?FI[o.i][5](fiP(o.i,o.p)):o.t==='s'?60:0;n=Math.max(n,Math.ceil((w*2+3)*H/tfb))};for(const gr of cs)if(Array.isArray(gr))for(const f of gr)if(f){op(f.a);op(f.b)}return n}
const flexNeed=g=>{let n=0;for(const cs of[g.fe,g.fes,g.fx,g.fsl])n=Math.max(n,csNeed(g,cs));if(Array.isArray(g.oc))for(const C of g.oc)if(csIsNew(C))n=Math.max(n,csNeed(g,C));return n};
/* перевірка набору умов: '' — гаразд, інакше текст помилки */
function csBad(g,cs,what){if(!Array.isArray(cs))return'';const tfb=g.tf||1;
for(const gr of cs)for(const f of gr||[]){if(!f||!f.a)return`${what}: порожній фільтр.`;const chk=o=>{if(o.t==='f'&&!FI[o.i]||o.t==='s'&&!SIG[o.i])return`${what}: невідомий індикатор.`;if(o.tf&&o.tf<tfb)return`${what}: інтервал фільтра не може бути меншим за таймфрейм бота (${typeof tfl==='function'?tfl(tfb):tfb+' год'}).`;return''};
let e=chk(f.a);if(e)return e;if(f.a.t==='s')continue;if(!['<','>','xu','xd'].includes(f.op))return`${what}: не вибрано порівняння.`;
if(f.b&&f.b.t==='f'){e=chk(f.b);if(e)return e}else if(!f.b||!isFinite(+f.b.v))return`${what}: вкажіть число для порівняння.`}return''}
/* ---------- Orbix Pilot: гнучкі набори з заданою кількістю фільтрів ----------
   Шаблони фільтрів для Long (R — генератор випадкових чисел, H — старший інтервал або 0). Для Short бот отримує
   віддзеркалений набір (csMirror), для нейтрального — Long-набір (Short дзеркалиться в рушії). */
const FT=[['fr',R=>({a:{t:'f',i:'fr',tf:0,p:[]},op:'<',b:{t:'n',v:pick(R,[0,.003,.005,.008])}})],
['cvd',(R,H)=>({a:{t:'f',i:'cvd',tf:H,p:[pick(R,[12,24,48])]},op:'<',b:{t:'n',v:pick(R,[-4,-2,0])}})],
['rsi',(R,H)=>({a:{t:'f',i:'rsi',tf:H,p:[pick(R,[7,14])]},op:'<',b:{t:'n',v:pick(R,[25,30,35,40])}})],
['wr',R=>({a:{t:'f',i:'wr',tf:0,p:[14]},op:'<',b:{t:'n',v:pick(R,[-80,-85,-90])}})],
['stk',R=>({a:{t:'f',i:'stk',tf:0,p:[14]},op:'<',b:{t:'n',v:pick(R,[15,20,25])}})],
['cci',R=>({a:{t:'f',i:'cci',tf:0,p:[20]},op:'<',b:{t:'n',v:pick(R,[-100,-150])}})],
['mfi',R=>({a:{t:'f',i:'mfi',tf:0,p:[14]},op:'<',b:{t:'n',v:pick(R,[20,25,30])}})],
['cmo',R=>({a:{t:'f',i:'cmo',tf:0,p:[14]},op:'<',b:{t:'n',v:pick(R,[-30,-40,-50])}})],
['roc',(R,H)=>({a:{t:'f',i:'roc',tf:H,p:[9]},op:'<',b:{t:'n',v:pick(R,[-1,-2,-3,-5])}})],
['pch',R=>({a:{t:'f',i:'pch',tf:0,p:[24]},op:'<',b:{t:'n',v:pick(R,[-3,-5,-8])}})],
['bb',R=>({a:{t:'f',i:'c',tf:0,p:[]},op:'<',b:{t:'f',i:'bbl',tf:0,p:[20,pick(R,[2,2.5])]}})],
['kc',R=>({a:{t:'f',i:'c',tf:0,p:[]},op:'<',b:{t:'f',i:'kcl',tf:0,p:[20,pick(R,[1.5,2])]}})],
['tz',R=>({a:{t:'f',i:'c',tf:0,p:[]},op:'<',b:{t:'f',i:'tzl',tf:0,p:[pick(R,[10,20])]}})],
['mr',R=>({a:{t:'f',i:'c',tf:0,p:[]},op:'<',b:{t:'f',i:'mrl',tf:0,p:[50,pick(R,[1,2,3])]}})],
['emaT',(R,H)=>({a:{t:'f',i:'c',tf:H,p:[]},op:'>',b:{t:'f',i:'ema',tf:H,p:[pick(R,[50,100,200])]}})],
['emaX',R=>({a:{t:'f',i:'c',tf:0,p:[]},op:'xu',b:{t:'f',i:'ema',tf:0,p:[pick(R,[9,20,50])]}})],
['st',(R,H)=>({a:{t:'f',i:'c',tf:H,p:[]},op:'>',b:{t:'f',i:'stl',tf:H,p:[10,3]}})],
['adxT',R=>({a:{t:'f',i:'adx',tf:0,p:[14]},op:'>',b:{t:'n',v:pick(R,[20,25,30])}})],
['adxR',R=>({a:{t:'f',i:'adx',tf:0,p:[14]},op:'<',b:{t:'n',v:pick(R,[20,25])}})],
['atr',R=>({a:{t:'f',i:'atrp',tf:0,p:[14]},op:'>',b:{t:'n',v:pick(R,[.3,.5,1])}})],
['vsp',R=>({a:{t:'f',i:'vsp',tf:0,p:[20]},op:'>',b:{t:'n',v:pick(R,[1.5,2,3])}})],
['mach',R=>({a:{t:'f',i:'mach',tf:0,p:[12,26]},op:'xu',b:{t:'n',v:0}})],
['ao',R=>({a:{t:'f',i:'ao',tf:0,p:[]},op:'xu',b:{t:'n',v:0}})],
['wt',R=>({a:{t:'f',i:'wt',tf:0,p:[10,21]},op:'<',b:{t:'n',v:pick(R,[-40,-53,-60])}})],
['vip',R=>({a:{t:'f',i:'vip',tf:0,p:[14]},op:'xu',b:{t:'f',i:'vim',tf:0,p:[14]}})],
['sig',R=>({a:{t:'s',i:pick(R,['psar','st','macd','ema','rsi','bb','sqz','wt']),tf:0}})]];
/* старший інтервал для фільтрів тренду: ×4 від таймфрейму бота (не більше доби), інакше — ТФ бота */
const ftH=tf=>tf<1?1:tf<4?4:tf<24?24:0;
function flexPick(R,n,tf){const ids=FT.map(x=>x[0]),out=[],used=new Set;let guard=0;
while(out.length<n&&guard++<200){const j=R()*FT.length|0,id=ids[j];if(used.has(id)||(id.startsWith('adx')&&(used.has('adxT')||used.has('adxR'))))continue;used.add(id);
const H=R()<.35?ftH(tf):0;out.push(FT[j][1](R,H))}return[out]}
/* мутація: змінити поріг / параметр одного фільтра або замінити фільтр іншим шаблоном */
function flexMut(R,cs,tf){const G=JSON.parse(JSON.stringify(cs)),gr=G[0],j=R()*gr.length|0;
if(R()<.5){const ids=new Set(gr.map(f=>f.a.t==='s'?'sig':f.b&&f.b.t==='f'?f.b.i:f.a.i));for(let t=0;t<20;t++){const k=R()*FT.length|0,f=FT[k][1](R,R()<.35?ftH(tf):0),key=f.a.t==='s'?'sig':f.b&&f.b.t==='f'?f.b.i:f.a.i;if(!ids.has(key)){gr[j]=f;break}}}
else{const f=gr[j];if(f.b&&f.b.t==='n'&&f.b.v!==0)f.b.v=+(f.b.v*(R()<.5?.85:1.15)).toFixed(3);else if(f.a.t==='f'&&f.a.p&&f.a.p.length)f.a.p[0]=Math.max(2,Math.round(f.a.p[0]*(R()<.5?.75:1.3)))}return G}
/* дзеркальний набір для бота Short (умови як є): осцилятор — f(v) і протилежне порівняння; рівні ціни — парний рівень і протилежне порівняння */
function csMirror(cs){const fl={'<':'>','>':'<',xu:'xd',xd:'xu'};return(cs||[]).map(gr=>(gr||[]).map(f=>{if(!f.a||f.a.t==='s')return f;const A=FI[f.a.i];if(!A)return f;
const sw=o=>o&&o.t==='f'&&FI[o.i]&&FI[o.i][6]?{...o,i:FI[o.i][6]}:o;
if(A[2]==='o'&&f.b&&f.b.t==='n')return{...f,op:fl[f.op],b:{t:'n',v:+A[7](+f.b.v).toFixed(6)}};
if(A[2]==='l')return{...f,a:sw(f.a),op:fl[f.op],b:f.b&&f.b.t==='f'?sw(f.b):f.b};
if(A[2]==='a'&&A[6])return{...f,a:sw(f.a),b:f.b&&f.b.t==='f'?sw(f.b):f.b};return f}))}
const csName=cs=>(cs&&cs[0]||[]).map(f=>f.a.t==='s'?(SGN[f.a.i]||f.a.i):`${(FI[f.a.i]||[f.a.i])[0].split(' — ')[0].split(' (')[0]}${f.a.tf?'·'+(typeof tfl==='function'?tfl(f.a.tf):f.a.tf+'г'):''} ${({'<':'<','>':'>',xu:'↗',xd:'↘'})[f.op]} ${f.b&&f.b.t==='f'?(FI[f.b.i]||[f.b.i])[0].split(' — ')[0]:f.b?f.b.v:''}`).join(' · ');
/* «Розрахувати» в конструкторі: підбір порогів і періодів наявних гнучких фільтрів входу (індикатори не змінюються).
   Як в Orbix Pilot: навчання — перша половина періоду, відбір — до 70 %, останні 30 % не використовуються.
   Повертає {g, before, after} або null, якщо даних замало. */
function flexTune(g,per,iters=60,seed=1){if(!csOn(g.fe))return null;const tf=g.tf||1,A=aggC(hist(dk(g)),tf),k=Math.min(A.length,Math.floor(per/tf));if(k<200)return null;
const R=rng(seed*7919+k),cs=A.slice(-k),o={c:{amt:0},A,cs,off:(A.length-k)*tf,t1:Math.floor(k*.5),tr:Math.floor(k*.7),k};
const ev=gg=>{const e=entry(A,gg).slice(-k),q={...o,g:gg,e},r=amEval(q,gg);if(!r)return null;Object.assign(q,r);amRob(q);return q};
const tweak=fe=>{const G=JSON.parse(JSON.stringify(fe)),all=G.flat(),f=all[R()*all.length|0];if(!f||f.a.t==='s')return G;
if(f.b&&f.b.t==='n'&&isFinite(+f.b.v)){const v=+f.b.v;f.b.v=+(v===0?(R()<.5?-1:1)*.5:v*(R()<.5?1-.1-.15*R():1+.1+.15*R())).toFixed(4)}
else{const o2=R()<.5||!(f.b&&f.b.t==='f')?f.a:f.b,P=FI[o2.i]?FI[o2.i][3]:[];if(P.length){const j=R()*P.length|0,cur=fiP(o2.i,o2.p),key=P[j][0],nv=Math.max(2,Math.round(cur[key]*(R()<.5?.75:1.3)));o2.p=P.map(([kk])=>kk===key?nv:cur[kk])}}return G};
const b0=ev(g);let best=b0;for(let t=0;t<iters;t++){const gg={...g,fe:tweak((best||b0||{g}).g.fe)},q=ev(gg);if(q&&q.ok&&(!best||q.rob>best.rob)&&(!b0||q.v.pnl>=b0.v.pnl))best=q} // краще — стійкіше й не менш прибуткове на відборі
return{g:best?best.g:g,before:b0,after:best}}
