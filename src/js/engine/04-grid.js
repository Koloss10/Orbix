/* ---------- Грід-бот (g.grd = 1) ----------
   Діапазон від ціни запуску: qlo нижче, qhi вище (частки), qn рівнів (2…200), арифметичні або геометричні (qg).
   Комірка i — між рівнями L[i] і L[i+1], однакова кількість q на комірку (сума бота × плече ÷ кількість комірок ÷ середній рівень).
   Комірка «тримається» (h[i] = 1), коли куплено на L[i] і чекає продажу на L[i+1]: ціна вниз до L[i] — купівля, вгору до L[i+1] — продаж.
   Позиція = q × (Σh − K): Long — K = 0 (завжди ≥ 0), Short — K = кількість комірок (завжди ≤ 0), нейтральний — K = Σh на старті (0 на старті).
   Старт: комірки вище ціни запуску тримаються (Long купує їх ринком, Short — продає решту ринком, нейтральний — без позиції).
   Угода (запис tr) — повний оберт комірки: повернення до стартового стану (прибуток ≈ q × крок мінус комісії мейкера); стоп — окремий запис.
   Бектест (run): стартова позиція ринком — з прослизанням g.slip, рівні виконуються лише після проходу на тік (як у DCA-бота).
   Свічка: бича — open → low → high → close, ведмежа — open → high → low → close; кожна комірка — не більше одного виконання за свічку
   (сервер ставить зустрічний ордер лише після виконання, раз на 5 хв — модель не рахує обертів усередині свічки).
   qsl — стоп за межею діапазону (Long — нижче нижньої, Short — вище верхньої, нейтральний — обидва боки), закриття ринком.
   qrs — перезапуск: Long — коли ціна вийшла вище діапазону (усе продано), Short — нижче, а також після стопу (через паузу g.cd). */
const gridOn=g=>!!(g&&+g.grd);
const QMAX=200;
/* рівні від ціни запуску p0; lp — округлення до кроку ціни біржі */
/* g.qa > 0 — крок сітки за волатильністю: крок ≈ qa × ATR(14) %, діапазон по обидва боки = крок × qn / 2 (не більше 30 %); ap — ATR у частках ціни */
const gridW=(g,ap)=>+g.qa>0&&ap>0?Math.min(.3,+g.qa*ap*Math.max(2,Math.round(+g.qn||2))/2):0;
/* ATR(14) за Вайлдером у частках останньої ціни — та сама формула, що gatr у бота (для показу сітки до старту) */
function gridAp(A){let at=0,pc=0;for(const r of A||[]){const tr=pc>0?Math.max(r.h-r.l,Math.abs(r.h-pc),Math.abs(r.l-pc)):r.h-r.l;at=at>0?(at*13+tr)/14:tr;pc=r.c}return A&&A.length>=14&&pc>0?at/pc:0}
function gridLv(g,p0,lp=x=>x,ap=0){const n=Math.max(2,Math.min(QMAX,Math.round(+g.qn||2))),w=gridW(g,ap),lo=p0*(1-(w||+g.qlo||0)),hi=p0*(1+(w||+g.qhi||0)),L=[];
if(!(lo>0&&hi>lo))return[];for(let k=0;k<=n;k++)L.push(lp(+g.qg?lo*(hi/lo)**(k/n):lo+(hi-lo)*k/n));for(let k=1;k<L.length;k++)if(!(L[k]>L[k-1]))return[];return L}
/* кількість на комірку: уся сума бота з плечем розподілена між комірками */
function gridQ(g,L,qty){const n=L.length-1;if(n<1)return 0;let s=0;for(let k=0;k<n;k++)s+=L[k];return qty(g.base*(g.lev||1)/n,s/n)}
class GridBot extends Bot{
constructor(g,fr,flt){super(g,fr,flt);this.gs=null;this.lc=0;this.at=0;this.pc=0;this.an=0}
/* ATR(14) за Вайлдером по закритих свічках — для кроку сітки за волатильністю (g.qa); зберігається в стані сервера (at, pc) */
gatr(r){const tr=this.pc>0?Math.max(r.h-r.l,Math.abs(r.h-this.pc),Math.abs(r.l-this.pc)):r.h-r.l;this.at=this.at>0?(this.at*13+tr)/14:tr;this.pc=r.c;this.an=(this.an||0)+1}
/* виконання ордера: dq > 0 купівля, < 0 продаж; середня ціна позиції й реалізований результат (у cum), комісія fr */
gfill(dq,x,fr){const s=this.gs,P=s.P,a=Math.abs(dq),sg=Math.sign(dq);let A=s.A;if(!a)return;
if(!P||Math.sign(P)===sg)A=(A*Math.abs(P)+x*a)/(Math.abs(P)+a);else{const c=Math.min(a,Math.abs(P));this.cum+=c*(x-A)*Math.sign(P);if(a>Math.abs(P)+1e-12)A=x}
this.cum-=fr*x*a;s.P=P+dq;if(Math.abs(s.P)<1e-12){s.P=0;A=0}s.A=A}
/* виконання комірки: ±1 до Σh; позиція — точно q × (Σh − K), без накопичення похибки */
gcell(sg,x){const s=this.gs;s.c+=sg;this.gfill(sg*s.q,x,this.fmk);s.P=s.q*(s.c-s.K);if(!s.P)s.A=0}
gstart(i,r,h){const g=this.g;if(+g.qa>0&&!(this.an>=14&&this.at>0))return;const L=gridLv(g,r.c,x=>this.lp(x,false),this.at/r.c);if(L.length<3)return;const q=gridQ(g,L,(s,px)=>this.qty(s,px));if(!q)return;
const n=L.length-1,H=L.slice(0,n).map((_,k)=>L[k+1]>r.c?1:0),c0=H.reduce((a,b)=>a+b,0),d=g.d,K=d>0?0:d<0?n:c0;
this.gs={L,q,h:H,b:d>0?H.map(()=>0):d<0?H.map(()=>1):H.slice(),e:H.map(()=>r.c),et:H.map(()=>r.t),c:0,K,P:0,A:0,p0:r.c,t0:r.t,i0:h,c0,r0:this.cum};
/* стартова позиція ринком: Long — комірки вище ціни, Short — нижче */
const s=this.gs,P0=q*(c0-K);s.c=c0;if(P0){this.gfill(P0,this.mkt(r.c,Math.sign(P0)),this.ft);s.P=P0}this.lc=r.c;this.nd++;this.gpos(r)}
/* модельна «позиція» для показу й еквіті (eqv рушія) */
gpos(r){const s=this.gs;if(!s||!s.P){this.pos=null;return}const q=Math.abs(s.P);let n=0;for(let k=0;k<s.h.length;k++)n+=s.h[k]!==s.b[k];
this.pos={q,cost:q*s.A,real:0,fd:this.pos&&this.pos.fd||0,d:Math.sign(s.P),n,first:s.p0,last:r?r.c:s.p0,peak:s.p0,t1:0,f:[{t:s.t0,p:s.p0,k:'e'}],gr:1,L:s.L}}
gclose(x,r,h,kind){const s=this.gs,r0=this.cum,dd=Math.sign(s.P)||(this.g.d||1);if(s.P)this.gfill(-s.P,x,this.ft);s.P=0;
this.tr.push({i:h,ts:r.t,pnl:this.cum-r0,n:1,d:dd,liq:kind==='liq'?1:0,sl:kind==='sl'?1:0,...(kind==='rg'?{rg:1}:{}),fd:0,gr:1,f:[{t:s.t0,p:s.p0,k:'e'},{t:r.t,p:x,k:'x'}]});
if(kind==='sl'||kind==='liq')this.hs=1;this.gs=null;this.pos=null}
step(i,r,en,h=i){const g=this.g;this.gatr(r);
if(!this.gs){if(!en||i<this.cd||(g.sls&&this.hs)||this.wp||(g.maxd>0&&this.nd>=g.maxd))return;if(this.hs&&!+g.qrs)return;this.gstart(i,r,h);return}
/* режим ринку змінився на недозволений (g.rgx): сітку закрити ринком */
if(+g.rgx&&+g.rgm>0&&!en){this.gclose(r.c*(1-Math.sign(this.gs.P||0)*(g.slip||0)),r,h,'rg');this.cd=i+1;return}
if(this.pos){this.fund(r);this.cum+=this.pos.real;this.pos.real=0}
const s=this.gs,L=s.L,n=L.length-1,d=g.d,lo=L[0],hi=L[n],sl=+g.qsl>0?+g.qsl:0,slLo=sl&&d>=0?lo*(1-sl):0,slHi=sl&&d<=0?hi*(1+sl):0,mv=new Uint8Array(n),mrg=g.mg==='c'?+g.cb||g.base:g.base;
const up=r.c>=r.o,path=[r.o,...(up?[r.l,r.h]:[r.h,r.l]),r.c];let cur=this.lc||r.o;
/* у бектесті (this.bt) рівень виконується, коли ціна пройшла його на тік (pen рушія); живий бот — від торкання */
const pb=k=>L[k]-this.pen(L[k]),ps=k=>L[k+1]+this.pen(L[k+1]);
const done=(k,x)=>{/* оберт комірки завершено: повернулась до стартового стану */const dir=s.b[k]?-1:1,pnl=dir*(x-s.e[k])*s.q-this.fmk*(x+s.e[k])*s.q;
this.tr.push({i:h,ts:r.t,pnl,n:1,d:dir,liq:0,sl:0,fd:0,gr:1,f:[{t:s.et[k],p:s.e[k],k:'e'},{t:r.t,p:x,k:'x'}]})};
for(const x of path){
if(x<cur){for(let k=n-1;k>=0;k--){if(mv[k]||s.h[k]||pb(k)<x||pb(k)>=cur)continue;s.h[k]=1;mv[k]=1;this.gcell(1,L[k]);if(s.h[k]===s.b[k])done(k,L[k]);else{s.e[k]=L[k];s.et[k]=r.t}}}
else if(x>cur){for(let k=0;k<n;k++){if(mv[k]||!s.h[k]||ps(k)>x||ps(k)<=cur)continue;s.h[k]=0;mv[k]=1;this.gcell(-1,L[k+1]);if(s.h[k]===s.b[k])done(k,L[k+1]);else{s.e[k]=L[k+1];s.et[k]=r.t}}}
cur=x;
/* стоп за межею діапазону — ринком з прослизанням */
if(slLo&&x<=slLo){this.gclose(slLo*(1-(g.slip||0)),r,h,'sl');this.cd=i+g.cd+1;return}
if(slHi&&x>=slHi){this.gclose(slHi*(1+(g.slip||0)),r,h,'sl');this.cd=i+g.cd+1;return}
/* ліквідація: збиток сітки досяг маржі (ізольована — сума бота, перехресна — баланс cb) */
if(s.P){const u=this.cum-s.r0+s.P*(x-s.A);if(u<=-mrg*.95){this.gclose(x,r,h,'liq');this.tr[this.tr.length-1].pnl=Math.min(this.tr[this.tr.length-1].pnl,-mrg);if(g.mg==='c')this.wp=1;this.cd=i+g.cd+1;return}}}
this.lc=r.c;
/* перезапуск: Long — ціна вище діапазону (усе продано), Short — нижче; нейтральний — лише через стоп */
if(+g.qrs&&((d>0&&r.c>hi&&!s.P)||(d<0&&r.c<lo&&!s.P))){this.gs=null;this.pos=null;if(en)this.gstart(i,r,h);return}
this.gpos(r)}
eqv(r){const s=this.gs;if(!s||!s.P)return this.cum;const v=Math.abs(s.P)*r.c;return this.cum+s.P*(r.c-s.A)-this.ft*v}}
/* бот за типом налаштувань: грід або DCA */
const mkBot=(g,fr,flt)=>gridOn(g)?new GridBot(g,fr,flt):new Bot(g,fr,flt);
/* перевірка налаштувань гріда для форми: діапазон, рівні, крок проти комісій, мінімальний ордер біржі */
function gridBad(g,px){if(+g.qa>0){if(!(g.qa>=.1&&g.qa<=5))return'Крок за волатильністю: від 0,1 до 5 ATR.';if(!(g.qn>=2&&g.qn<=QMAX))return'Кількість рівнів: від 2 до '+QMAX+'.';return''}
if(!(g.qlo>0&&g.qlo<.95))return'Нижня межа: від 0 до 95 % нижче ціни.';if(!(g.qhi>0&&g.qhi<=5))return'Верхня межа: більше 0 %.';
if(!(g.qn>=2&&g.qn<=QMAX))return'Кількість рівнів: від 2 до '+QMAX+'.';const fm=g.fmk!=null?g.fmk:g.fut?.0002:.001,st=g.qg?((1+g.qhi)/(1-g.qlo))**(1/g.qn)-1:(g.qlo+g.qhi)/g.qn/(1-g.qlo);
if(st<=2*fm*1.5)return`Крок сітки ${(st*100).toFixed(3)} % майже не покриває комісії (${(2*fm*100).toFixed(2)} % за оберт). Зменште кількість рівнів або розширте діапазон.`;
if(typeof fltOf==='function'&&px>0){const b=new Bot(g),L=gridLv(g,px,x=>b.lp(x,false)),q=gridQ(g,L,(s,p)=>b.qty(s,p));if(!q)return`Сума ${g.base} USDT замала для ${g.qn} рівнів: ордер на рівень менший за мінімум біржі. Зменште кількість рівнів або збільште суму.`}return''}
/* крок сітки (частка) — для підказки у формі */
const gridStep=g=>g.qg?((1+g.qhi)/(1-g.qlo))**(1/g.qn)-1:(g.qlo+g.qhi)/g.qn;
/* ---------- Okavo Pilot для гріда: напрям, діапазон, рівні, стоп, плече ----------
   Ті самі частини історії, що й для DCA: навчання 0–50 %, відбір 50–70 %, перевірка 70–100 % (підбір її не бачить).
   1) однакові стартові варіанти для кожного напряму (таблиця scr); 2) для 6 найкращих — повний перебір параметрів (два проходи);
   3) вибір за стійкістю (amRob, amPick). Грід не має сигналу входу — сітка запускається одразу. */
const QAM={qa:[0,.25,.5,1],qlo:[.03,.05,.08,.12,.2,.3],qhi:[.03,.05,.08,.12,.2,.3],qn:[10,20,30,40,60,80,120,160,200],qg:[0,1],qsl:[0,.03,.06,.1],qrs:[1,0]};
function gridAuto(c){const tf=c.tf||1,H=hist(dk(c)),A=aggC(H,tf),k=Math.floor(c.per/tf);if(k<60||k>A.length)return Object.assign([],{scr:[],nev:0});
const t1=Math.floor(k*.5),tr=Math.floor(k*.7),cs=A.slice(-k),off=(A.length-k)*tf,nev={n:0},RG=[amRg(c)],mxL=c.fut===0?1:maxLev(c.pair,c.ex),LV=c.lev?[Math.min(c.lev,mxL)]:(c.ch===1?[1,2]:c.ch===3?[1,2,3,5]:[1,2,3]).filter(x=>x<=mxL),e=cs.map(()=>true),scr=[],cand=[];
const C={...c,rr:0,on:0,trend:0},base=g=>{const b=c.amt>0?c.amt*(c.ch===1?.6:c.ch===3?.9:.75):100;return b>=5?b:0};
const T=cs.map(()=>true),ev=(o,g)=>{if(gridBad(g,cs[0].c))return null;const e=+g.rgm>0?rgF(cs,g):T,x=amEval({...o,e},g);if(x)x.e=e;return x};
for(const d of c.fut===0?[1]:c.dr===9?[0]:c.dr?[c.dr]:[1,-1,0]){const o={c:C,A:cs,cs,off:0,t1,tr,k,nev,e};let best=null;
for(const r of [.05,.1,.2])for(const qn of [20,60,120]){const g=normG({...DEF,pair:c.pair,ex:c.ex,grd:1,d,tf,rgm:amRg(c),fut:c.fut,lev:LV[(LV.length-1)>>1],qlo:r,qhi:r,qn,qg:0,qsl:.06,qrs:1,name:'Грід '+(d>0?'Long':d<0?'Short':'нейтральний')});g.base=base(g);if(!g.base)continue;
const x=ev(o,g);if(x&&(!best||x.sc>best.sc))best=x}
scr.push({name:'Грід '+(d>0?'Long':d<0?'Short':'нейтральний'),tf,d,ok:!!best,n:best?best.s.n:0,roi:best?best.s.roi:0,ddp:best?best.s.ddp:0,sc:best?best.sc:-1e9});if(best)cand.push({...o,...best,e:best.e})}
for(const o of cand){for(let pass=0;pass<2;pass++){let mv=0;for(const [p,V] of [...Object.entries(QAM),['lev',LV],['rgm',RG],['rgx',[0,1]]]){if(p==='lev'&&!o.g.fut)continue;if(p==='rgx'&&!(o.g.rgm>0))continue;for(const v of V){if(o.g[p]===v)continue;const g={...o.g,[p]:v},x=ev(o,g);nev.n++;if(x&&x.sc>o.sc){o.g=g;o.s=x.s;o.sc=x.sc;o.e=x.e;mv=1}}}if(!mv)break}amRob(o)}
const out=amPick(C,cand).map(x=>({...x,off}));out.scr=scr;out.nev=nev.n;return out}
/* стоп за діапазоном (ціни) для показу: Long — нижче нижньої межі, Short — вище верхньої, нейтральний — обидва */
function gridStops(g,L){const sl=+g.qsl>0?+g.qsl:0,d=g.d;return{lo:sl&&d>=0?L[0]*(1-sl):0,hi:sl&&d<=0?L[L.length-1]*(1+sl):0}}
/* ---------- Okavo Pilot для трендового бота ----------
   Один вхід за ансамблем Дончіана (dne), вихід — Chandelier за ATR (xs = chx) або жорсткий стоп; тейку немає (тренд не обрізається).
   Перебір: період ансамблю, множник ATR виходу, стоп, плече; ті самі частини історії й вибір за стійкістю, що й для DCA. */
const TAM={dnp:[10,15,20,30,40,55],chk:[2,2.5,3,4,5],sl:[.03,.05,.08,.12]};
function trendAuto(c){const tf0=c.tf?[c.tf]:[1,4,12,24],nev={n:0},scr=[],cand=[],mxL=c.fut===0?1:maxLev(c.pair,c.ex),LV=c.lev?[Math.min(c.lev,mxL)]:(c.ch===1?[1,2]:c.ch===3?[1,2,3,5]:[1,2,3]).filter(x=>x<=mxL),H=hist(dk(c));
for(const tf of tf0){const A=aggC(H,tf),k=Math.floor(c.per/tf);if(k<160||k>A.length)continue;const t1=Math.floor(k*.5),tr=Math.floor(k*.7),cs=A.slice(-k),off=(A.length-k)*tf;
for(const d of c.fut===0?[1]:c.dr===9?[0]:c.dr?[c.dr]:[1,-1,0]){const name='Тренд (Дончіан) '+(d>0?'Long':d<0?'Short':'нейтральний');let best=null;
const mk=p=>{const g=normG({...DEF,pair:c.pair,ex:c.ex,trd:1,sg:['dne'],k:1,d,tf,fut:c.fut,orders:1,tp:10,trail:0,xs:'chx',rgm:0,vs:c.vs?1:0,name,lev:LV[(LV.length-1)>>1],...p});g.base=amBase(c,g);return g.base?g:null};
const ev=g=>{const o={c:{...c,rr:0,on:0,mn:5},A,cs,off,t1,tr,k,nev,e:entry(A,g).slice(-k)},x=amEval(o,g);return x?{...o,...x}:null};
for(const dnp of [20,40])for(const chk of [3,4]){const g=mk({dnp,chk,sl:.08});if(!g)continue;const x=ev(g);if(x&&(!best||x.sc>best.sc))best=x}
scr.push({name,tf,d,ok:!!best,n:best?best.s.n:0,roi:best?best.s.roi:0,ddp:best?best.s.ddp:0,sc:best?best.sc:-1e9});if(best)cand.push(best)}}
cand.sort((a,b)=>b.sc-a.sc);const top=cand.slice(0,6);
for(const o of top){for(let pass=0;pass<2;pass++){let mv=0;for(const [p,V] of [...Object.entries(TAM),['lev',LV]]){if(p==='lev'&&!o.g.fut)continue;for(const v of V){if(o.g[p]===v)continue;const g={...o.g,[p]:v};g.base=amBase(c,g);if(!g.base)continue;
const e=p==='dnp'?entry(o.A,g).slice(-o.k):o.e,x=amEval({...o,e},g);if(x&&x.sc>o.sc){o.g=g;o.s=x.s;o.sc=x.sc;o.e=e;mv=1}}}if(!mv)break}amRob(o)}
const out=amPick({...c,trend:0},top);out.scr=scr;out.nev=nev.n;return out}
