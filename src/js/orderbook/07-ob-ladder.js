/* ---------- Драбина стакану в стилі скальп-терміналів (v54): чиста логіка без мережі й DOM ----------
   Суцільна драбина: кожен крок ціни, навіть порожній; стрічка угод кружечками й кластери кількома стовпчиками часу біля своїх цін.
   Налаштування стакану (LD_DEF) зберігаються окремо для кожної пари, базові — для нових пар. */
const LD_DEF={st:1,dp:200,n:20,auto:1,b1:0,b2:0,mn:50000,vu:1,kk:1,dg:2,tm:0,ta:0,cw:1,cn:3};
/* межі налаштувань: st — крок у тіках, n — рядків з кожного боку від центру, vu — обсяг у $ (1) або в монетах (0),
   kk — скорочувати тисячі (1K, 1M), dg — знаків після коми в обсязі, tm — стрічка: угоди від, $; ta — склеювати угоди за, мс;
   cw — хвилин в одному стовпчику кластерів, cn — скільки стовпчиків */
const LD_LIM={st:[1,1000],dp:[200,1000],n:[8,40],auto:[0,1],b1:[0,1e12],b2:[0,1e12],mn:[0,1e12],vu:[0,1],kk:[0,1],dg:[0,8],tm:[0,1e9],ta:[0,5000],cw:[1,60],cn:[1,8]};
function ldSan(s){const o={...LD_DEF};for(const k in LD_DEF){const v=+(s||{})[k],[lo,hi]=LD_LIM[k];if(Number.isFinite(v))o[k]=Math.min(hi,Math.max(lo,v))}
for(const k of ['st','n','dg','cn','cw','auto','vu','kk'])o[k]=Math.round(o[k]);o.dp=o.dp>=1000?1000:200;return o}
/* сховище: {b: базові, p: {пара: свої}}; старий плоский формат (v53) стає базовим */
function ldStore(raw){let j=raw;if(typeof raw==='string'){try{j=JSON.parse(raw||'{}')}catch(e){j={}}}j=j&&typeof j==='object'?j:{};
return j.b||j.p?{b:ldSan(j.b),p:Object.fromEntries(Object.entries(j.p||{}).map(([k,v])=>[k,ldSan(v)]))}:{b:ldSan(j),p:{}}}
const ldFor=(S,pair)=>({...(S.p[pair]||S.b)});
/* центр драбини (індекс кроку): перший раз — на ціні; з автоцентром — повертається, коли ціна відійшла на третину висоти */
function ldCenter(ci,mid,step,n,auto){const mi=Math.round(mid/step);if(!ci||!Number.isFinite(ci))return mi;return auto&&Math.abs(mi-ci)>n/3?mi:ci}
/* рядки від ci+n до ci−n кроків (згори вниз): обсяг продавців a і покупців b, сторона sd: a — продавці, b — покупці, s — спред */
function ldRows(V,step,ci,n){const A=new Map(obGroup(V.asks,step,true)),B=new Map(obGroup(V.bids,step,false)),ka=V.ba?obRow(V.ba,step,true):Infinity,kb=V.bb?obRow(V.bb,step,false):-Infinity,R=[];
for(let i=n;i>=-n;i--){const p=+((ci+i)*step).toPrecision(12);R.push({p,a:A.get(p)||0,b:B.get(p)||0,sd:p>=ka?'a':p<=kb?'b':'s'})}return R}
const ldKey=(p,step)=>+(Math.round(p/step)*step).toPrecision(12);
/* кластери стовпчиками: [0] — поточний (від початку хвилини/періоду), далі старіші; у кожному Map ціна → {b, s} */
function ldCols(L,now,colMs,cn,step){const t0=Math.floor(now/colMs)*colMs,C=Array.from({length:cn},()=>new Map());
for(let i=L.length-1;i>=0;i--){const x=L[i],j=x.t>=t0?0:Math.floor((t0-1-x.t)/colMs)+1;if(j>=cn)break;const k=ldKey(x.p,step),c=C[j].get(k)||{b:0,s:0};if(x.s>0)c.b+=x.v;else c.s+=x.v;C[j].set(k,c)}
return C.map((M,j)=>({t:t0-j*colMs,M}))}
/* стрічка-кружечки: угоди за win мс (T — нові спереду); підряд угоди однієї сторони за тією ж ціною в межах ta мс склеюються;
   лишаються ті, що від min $; результат — нові спереду */
function ldTape(T,now,{min=0,ta=0,win=6e4}={}){const out=[];for(let i=T.length-1;i>=0;i--){const x=T[i];if(now-x.t>win)continue;const l=out[out.length-1];
if(l&&ta>0&&l.s===x.s&&l.p===x.p&&x.t-l.t0<=ta){l.v+=x.v;l.t=x.t;l.n++}else out.push({p:x.p,s:x.s,v:x.v,t:x.t,t0:x.t,n:1})}
return out.filter(x=>x.v*x.p>=min).reverse()}
/* формат обсягу: kk — скорочення тисяч (1,5K, 2,3M), інакше dg знаків після коми */
function ldFmt(x,kk,dg){if(!(x>0))return'';if(kk){const u=x>=1e9?[1e9,'B']:x>=1e6?[1e6,'M']:x>=1e3?[1e3,'K']:null;if(u){const v=x/u[0];return String(+v.toFixed(v>=100?0:v>=10?1:2))+u[1]}}
const d=x>=100?Math.min(dg,0):x>=1?Math.min(dg,2):dg;return String(+x.toFixed(Math.max(0,d)))}
/* лінійка: відстань ціни p від спреду у частках (вище — від кращого продавця, нижче — від кращого покупця) */
function ldRuler(p,V){if(!(V.mid>0))return 0;const ref=V.ba&&p>=V.ba?V.ba:V.bb&&p<=V.bb?V.bb:V.mid;return(p-ref)/ref}
/* ---------- Ручна торгівля зі стакану (лише Bybit Demo): сторона кліку й тейк / стоп за відсотками ---------- */
/* клік по ціні: нижче спреду (або нижня половина спреду) — купити лімітом, вище — продати */
function mnSide(p,V){if(!(V.mid>0))return'';return p<V.mid||(p===V.mid&&V.bb&&p<=V.bb)?'BUY':p>V.mid?'SELL':''}
const mnRound=(x,t)=>{if(!(t>0))return x;const d=Math.max(0,-Math.floor(Math.log10(t)+1e-9));return+(Math.round(x/t)*t).toFixed(d)};
/* tp/sl у відсотках (0 — без них) → ціни, округлені до тіку */
function mnPlan(side,px,tpP,slP,tick){const k=side==='BUY'?1:-1;return{tp:tpP>0?mnRound(px*(1+k*tpP/100),tick):0,sl:slP>0?mnRound(px*(1-k*slP/100),tick):0}}
/* лімітка, що одразу зіграє як ринкова: купівля вище кращого продавця чи продаж нижче кращого покупця */
function mnCross(side,p,V){return side==='BUY'?!!V.ba&&p>V.ba:side==='SELL'?!!V.bb&&p<V.bb:false}
/* режим тейку чи стопу (клавіші T / L, кнопки на телефоні): клік по ціні ставить тейк або стоп позиції, друге значення лишається як було.
   mark — поточна ціна; сервер перевіряє ще раз за марк-ціною біржі */
function mnStopPick(mode,p,pos,mark){const amt=+(pos&&pos.amt)||0;if(!amt)return{error:'Позиції немає — тейк чи стоп ставити нема до чого.'};
if(!(p>0)||!(mark>0))return{error:'Немає поточної ціни.'};const L=amt>0,k=L?1:-1;
if(mode==='tp')return k*(p-mark)>0?{tp:p,sl:+pos.sl||0}:{error:L?'Тейк для Long — вище ринку.':'Тейк для Short — нижче ринку.'};
if(mode==='sl')return k*(mark-p)>0?{tp:+pos.tp||0,sl:p}:{error:L?'Стоп для Long — нижче ринку.':'Стоп для Short — вище ринку.'};
return{error:'Невідомий режим.'}}
/* переворот позиції (клавіша R): протилежна сторона на той самий обсяг, у USDT за ціною входу */
function mnRevPlan(pos){const amt=+(pos&&pos.amt)||0,e=+(pos&&pos.entry)||0;if(!amt||!(e>0))return null;return{side:amt>0?'SELL':'BUY',notional:+(Math.abs(amt)*e).toFixed(2),qty:Math.abs(amt)}}
/* стоп-заявка (Shift + клік): вище ринку — купівля на пробій угору, нижче — продаж на пробій униз (дзеркально до лімітки) */
function mnTrigSide(p,V){if(!(V.mid>0)||!(p>0))return'';return p>V.mid?'BUY':p<V.mid?'SELL':''}
/* трейлінг (клавіша N): увімкнути на tr % від ціни або вимкнути, якщо вже стоїть; ts — відстань у ціні */
function mnTrailPlan(pos,mark,tr,tick){if(!pos||!+pos.amt)return{error:'Позиції немає — трейлінг ставити нема до чого.'};if(+pos.ts>0)return{ts:0};
if(!(mark>0)||!(tr>=0.05&&tr<=20))return{error:'Трейлінг: від 0,05 до 20 %.'};const ts=mnRound(mark*tr/100,tick);return ts>0?{ts}:{error:'Трейлінг замалий для кроку ціни.'}}
