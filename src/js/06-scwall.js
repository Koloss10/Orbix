/* ---------- Скальп від плотності (v53): чиста логіка рішень і автопідбору ----------
   Налаштування c: wq — мінімальна якість плотності (0–1), wa — мінімальний вік, с, wd — найдальша відстань до плотності, %,
   off — на скільки тіків стати перед плотністю, slb — на скільки тіків стоп за плотністю, tp — тейк, %, eta — найменший час з'їдання, с,
   dir — напрям (0 обидва, 1 лише Long, −1 лише Short). Плотність покупців (s = 1) — вхід Long перед нею, продавців — Short.
   Комісії Bybit за коло: вхід лімітом (maker 0,02 %) + вихід тейком чи стопом ринком (taker 0,055 %). */
const SCW_FEE=.00075;
const scwNet=tp=>tp/100-SCW_FEE;
const scwF=(x,d)=>(+x).toLocaleString('uk-UA',{minimumFractionDigits:d,maximumFractionDigits:d});
/* найкраща плотність для входу або причина, чому немає: [{r, sc, eta, dist}] → {w} | {why} */
function scwPick(c,D,V,T,now,o=DN_DEF){let best=null,why='немає плотності поруч';
for(const r of D.w.values()){const d=r.s;if(c.dir&&+c.dir!==d)continue;const dist=d*(V.mid-r.p)/V.mid*100;if(dist<=0||dist>c.wd)continue;
const sc=dnScore(r,now,o);if(sc.tag==='підставна?'){why='плотність схожа на підставну';continue}if(sc.q<c.wq){why='плотність ще слабка';continue}if(sc.age<c.wa){why='плотність ще нова';continue}
const eta=dnEta(r,T,now);if(eta<c.eta){why='плотність швидко з\'їдають';continue}const k=sc.q-dist/(c.wd*4);if(!best||k>best.k)best={r,sc,eta,dist,k}}return best?{w:best}:{why}}
/* план лімітки: ціна на off тіків перед плотністю (але не далі найкращої ціни свого боку, щоб не входити ринком), стоп — на slb тіків за нею,
   тейк — tp % від входу; null — перед плотністю немає місця (вона й є найкращою ціною) */
function scwPlan(c,w,V,tick){const r=w.r,d=r.s,raw=r.p+d*c.off*tick,px=+(d>0?Math.min(raw,V.bb):Math.max(raw,V.ba)).toPrecision(12),sl=+(r.p-d*c.slb*tick).toPrecision(12),tp=+(px*(1+d*c.tp/100)).toPrecision(12);
if(d*(px-r.p)<=0)return null;return{d,px,sl,tp,key:dnKey(r.s,r.p)}}
/* чи тримати виставлену лімітку: '' — так, інакше причина зняти */
function scwKeep(c,ord,D,V,now,o=DN_DEF){const r=D.w.get(ord.key);if(!r)return'плотність зникла';const sc=dnScore(r,now,o);
if(sc.tag==='підставна?')return'плотність схожа на підставну';if(sc.q<c.wq-.1)return'плотність ослабла';if(r.q<r.pk*.5)return'плотність швидко з\'їдають';
if(Math.abs(V.mid-ord.px)/V.mid*100>c.wd*2)return'ціна пішла далеко';return''}
/* автопідбір під пару: з глибини стакану, коливань за хвилину й частки відскоків; повертає налаштування і пояснення why */
function scwAuto(V,D,L,tick,now){if(!(V.mid>0)||!(tick>0))return null;const why=[],U=[...V.bids,...V.asks].map(([p,q])=>p*q).sort((x,y)=>x-y);
const p95=U[Math.floor(U.length*.95)]||0,nice=x=>{const m=10**Math.floor(Math.log10(x));return Math.round(x/m)*m},mn=Math.max(1e4,nice(p95*3||1e4));
why.push(`плотність від ${scwF(mn,0)} $: утричі більше за 95 % рівнів стакану`);
const R=[];for(let t=now-15*6e4;t<now;t+=6e4){let lo=Infinity,hi=0;for(const x of L)if(x.t>=t&&x.t<t+6e4){lo=Math.min(lo,x.p);hi=Math.max(hi,x.p)}if(hi>0)R.push((hi-lo)/V.mid)}
const r1=R.length>=3?obMed(R.map(x=>x||1e-9)):0;const tp=+Math.min(1,Math.max(.12,r1*100*.5||.15)).toFixed(2);
why.push(R.length>=3?`тейк ${scwF(tp,2)} %: половина звичайного руху ціни за хвилину (${scwF(r1*100,3)} %)`:`тейк ${scwF(tp,2)} %: ще мало угод для оцінки руху, взято обережний`);
const slb=Math.min(50,Math.max(2,Math.round(tp/100*V.mid*.5/tick))),off=Math.min(10,Math.max(1,Math.round(slb/3))),wd=+Math.min(1,Math.max(.1,tp*1.5)).toFixed(2);
why.push(`стоп за ${slb} тік. від плотності, вхід за ${off} тік. перед нею, плотності не далі ${scwF(wd,2)} %`);
const b=dnBounce(D);let wq=.6,wa=20;if(b!=null&&b<.4){wq=.7;wa=30;why.push(`відскоків лише ${Math.round(b*100)} % — суворіші вимоги до плотності`)}
else if(b!=null&&b>.6){wq=.55;wa=15;why.push(`відскоків ${Math.round(b*100)} % — можна входити раніше`)}else why.push('вимоги до плотності — середні');
return{mn,tp,slb,off,wd,wq,wa,eta:20,why}}
