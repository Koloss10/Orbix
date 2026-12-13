/* ---------- Плотності для скальп-бота (v53): чиста логіка без мережі й DOM ----------
   Плотність — рівень стакану, обсяг якого в $ ≥ o.min і ≥ o.k × медіани видимих рівнів (обох боків).
   Трекер пам'ятає кожну плотність: коли з'явилась (f), найбільший обсяг (pk), скільки з неї з'їли угодами (eat),
   скільки зняли заявками (cx) і скільки зняли саме тоді, коли ціна була поруч (cxn) — так видно підставні.
   Дотик ціни й результат (відскок bn / пробій br) рахуються для статистики пари — нею користуються стратегія й автопідбір.
   V — вигляд стакану з obView (bids за спаданням, asks за зростанням), T — угоди {t, s: 1 купівля / −1 продаж, v, p}. */
const DN_DEF={min:50000,k:6,near:.003,touch:.0005,bnc:.0015,young:10,old:30,spoof:.5,keep:300};
const dnNew=()=>({w:new Map(),h:[],st:{bn:0,br:0},t:0});
const dnKey=(s,p)=>(s>0?'b':'a')+p;
/* медіана обсягу рівнів у $ (обидва боки) */
function dnMed(V){return obMed([...V.bids,...V.asks].map(([p,q])=>p*q))}
/* кандидати в плотності: [{s, p, q, u (у $), x (у скільки разів більша за медіану)}] */
function dnFind(V,o=DN_DEF){const m=dnMed(V);if(!(m>0))return[];const out=[];
for(const [s,L] of [[1,V.bids],[-1,V.asks]])for(const [p,q] of L){const u=p*q;if(u>=o.min&&u>=o.k*m)out.push({s,p,q,u,x:u/m})}return out}
/* угоди по ціні плотності: агресивний продаж «їсть» плотність покупців, купівля — продавців */
function dnTrades(D,list){for(const x of list||[])for(const r of D.w.values())if(r.p===x.p&&x.s===-r.s){r.eat+=x.v;r.pend+=x.v;r.le=x.t||r.le}return D}
/* зникла чи зменшилась: частина, яку не пояснюють угоди, — знято заявкою. Зміна стакану буває раніше за угоду,
   тож «знято» підтверджується на наступному кроці (pcx): угоди, що прийшли із запізненням, його зменшують */
const dnFlush=r=>{if(r.pcx){r.cx+=r.pcx;if(r.pcn)r.cxn+=r.pcx}r.pcx=0;r.pcn=0};
function dnDrop(r,q,mid,o){if(r.pcx){const late=Math.min(r.pcx,r.pend);r.pend-=late;r.pcx-=late;dnFlush(r)}
const d=r.q-q;if(d<=0){r.pend=0;return}const tr=Math.min(d,r.pend);r.pend=0;r.pcx=d-tr;r.pcn=Math.abs(mid-r.p)/mid<=o.near?1:0}
/* дотик і результат: ціна підійшла на o.touch → чекаємо відскоку на o.bnc від плотності, поки вона стоїть */
function dnTouch(D,r,mid,o){const dist=r.s*(mid-r.p)/mid;if(dist<=o.touch){if(!r.tc)r.tc=1;return}
if(r.tc&&dist>=o.bnc){r.tc=0;r.bn++;D.st.bn++}}
/* закрити запис: причина — пробили (ціна пройшла крізь рівень), з'їли, зняли, поза стаканом */
function dnEnd(D,r,mid,inView,now,o){dnFlush(r);let why;if(r.s*(mid-r.p)<0){why='пробили';if(r.tc){D.st.br++;r.br++}}
else if(!inView)why='поза стаканом';else why=r.cx>r.eat?'зняли':'з\'їли';
D.w.delete(dnKey(r.s,r.p));D.h.unshift({...r,why,end:now});const cut=now-o.keep*1e3;D.h=D.h.filter((x,i)=>i<200&&x.end>=cut)}
/* «переставили»: щойно знята плотність того ж боку схожого розміру з'явилась на іншій ціні */
function dnMoved(D,c,now){const h=D.h.find(x=>x.s===c.s&&x.why==='зняли'&&now-x.end<3000&&Math.abs(x.pk-c.q)<=.3*x.pk);return h?(h.mv||0)+1:0}
/* оновити трекер новим виглядом стакану */
function dnTrack(D,V,now,o=DN_DEF){if(!(V.mid>0))return D;const mid=V.mid,cand=dnFind(V,o),bk=new Map(V.bids),ak=new Map(V.asks);
const lo=V.bids.length?V.bids[V.bids.length-1][0]:mid,hi=V.asks.length?V.asks[V.asks.length-1][0]:mid;
for(const r of [...D.w.values()]){const q=(r.s>0?bk:ak).get(r.p)||0,inView=r.p>=lo&&r.p<=hi;if(!inView){dnEnd(D,r,mid,0,now,o);continue}dnDrop(r,q,mid,o);r.q=q;
if(q*r.p<o.min*.5){dnEnd(D,r,mid,inView,now,o);continue}r.u=q*r.p;r.pk=Math.max(r.pk,q);r.l=now;dnTouch(D,r,mid,o)}
for(const c of cand){const k=dnKey(c.s,c.p),r=D.w.get(k);if(r){r.x=c.x;continue}
const n={s:c.s,p:c.p,q:c.q,u:c.u,x:c.x,pk:c.q,f:now,l:now,eat:0,pend:0,pcx:0,pcn:0,cx:0,cxn:0,le:0,tc:0,bn:0,br:0,mv:dnMoved(D,c,now)};
/* та сама ціна: щойно знята й поставлена знову плотність не починає з чистого аркуша */
const h=D.h.find(x=>x.s===c.s&&x.p===c.p&&x.why==='зняли'&&now-x.end<6e4);if(h){n.cx=h.cx;n.cxn=h.cxn;n.mv=Math.max(n.mv,(h.mv||0)+1);n.pk=Math.max(h.pk,c.q)}D.w.set(k,n);dnTouch(D,n,mid,o)}
D.t=now;return D}
/* оцінка плотності: q — якість 0…1 (вища — більше схожа на справжню), tag — коротко для людини */
function dnScore(r,now,o=DN_DEF){const age=(now-r.f)/1e3,cxn=r.pk>0?r.cxn/r.pk:0,ice=r.eat>=r.pk,eatNow=r.le&&now-r.le<5e3;
let q=.4+Math.min(.3,age/(o.old*4))+(r.eat>0?.1:0)+(ice?.2:0)+Math.min(.2,r.bn*.07)-Math.min(.6,cxn*1.2)-Math.min(.3,r.mv*.15);q=Math.max(0,Math.min(1,q));
const tag=cxn>=o.spoof||r.mv>=2?'підставна?':ice?'айсберг':eatNow?'їдять':age<o.young?'нова':age>=o.old?'стоїть':'нова';return{q,tag,age}}
/* за скільки секунд з'їдять: обсяг плотності / швидкість агресивних угод у її бік за останні ms (Infinity — угод немає) */
function dnEta(r,T,now,ms=6e4){let v=0;for(const x of T){if(now-x.t>ms)break;if(x.s===-r.s)v+=x.v}const rate=v/(ms/1e3);return rate>0?r.q/rate:Infinity}
/* частка відскоків від плотностей пари після дотику (null — ще мало дотиків) */
function dnBounce(D,min=3){const n=D.st.bn+D.st.br;return n>=min?D.st.bn/n:null}
/* крок ціни стакану: найменша різниця сусідніх рівнів */
function obTick(V){let t=Infinity;for(const L of [V.bids,V.asks])for(let i=1;i<L.length;i++){const d=Math.abs(L[i][0]-L[i-1][0]);if(d>0&&d<t)t=d}return Number.isFinite(t)?+t.toPrecision(6):0}
/* групування рівнів у рядки кроку step: покупці — вниз (floor), продавці — вгору (ceil), щоб не перехрестились через середину */
const obRow=(p,step,up)=>{const k=p/step,r=up?Math.ceil(k-1e-9):Math.floor(k+1e-9);return+(r*step).toPrecision(12)};
function obGroup(L,step,up){const M=new Map();for(const [p,q] of L){const r=obRow(p,step,up);M.set(r,(M.get(r)||0)+q)}return[...M].sort((x,y)=>up?x[0]-y[0]:y[0]-x[0])}
/* довга стрічка для кластерів: угоди по часу (старі спереду), лише за keep мс і не більше max */
function tlAdd(L,list,now,keep=9e5,max=6e4){for(const x of list||[]){const v=+x.v,p=+x.p;if(v>0&&p>0)L.push({t:+x.T||now,s:x.S==='Sell'?-1:1,v,p})}
let i=0;while(i<L.length&&(now-L[i].t>keep||L.length-i>max))i++;if(i)L.splice(0,i);return L}
/* кластери: обсяг купівель (b) і продажів (s) по рядках кроку step за останні ms */
function clBuild(L,now,ms,step){const M=new Map();for(let i=L.length-1;i>=0;i--){const x=L[i];if(now-x.t>ms)break;const r=+(Math.round(x.p/step)*step).toPrecision(12),c=M.get(r)||{b:0,s:0};if(x.s>0)c.b+=x.v;else c.s+=x.v;M.set(r,c)}return M}
