/* ---------- Робочі обсяги в монетах («лоти»): чиста логіка без мережі й DOM ----------
   Для кожної пари окремо: {on — рахувати в монетах, v — 5 обсягів}. Кількість — завжди вниз до кроку біржі.
   F — правила біржі для пари {step, minQty, minN}; межі суми ті самі, що й у режимі USDT (LOT_USD). */
const LOT_USD=[5,5000],LOT_N=5;
const lotDec=step=>step>0?Math.max(0,-Math.floor(Math.log10(step)+1e-9)):8;
const lotFloor=(q,step)=>step>0?+(Math.floor(q/step+1e-9)*step).toFixed(lotDec(step)):q;
const lotCeil=(q,step)=>step>0?+(Math.ceil(q/step-1e-9)*step).toFixed(lotDec(step)):q;
const lotFmt=q=>String(+(+q).toPrecision(12)).replace('.',',');
/* збережене для однієї пари; зіпсовані значення — 0 (обсяг не задано) */
function lotSan(j){const o=j&&typeof j==='object'?j:{},v=Array.isArray(o.v)?o.v:[];return{on:o.on?1:0,v:Array.from({length:LOT_N},(_,i)=>+v[i]>0&&+v[i]<1e12?+v[i]:0)}}
function lotStore(raw){let j=raw;if(typeof raw==='string'){try{j=JSON.parse(raw||'{}')}catch(e){j={}}}return Object.fromEntries(Object.entries(j&&typeof j==='object'&&!Array.isArray(j)?j:{}).filter(([p])=>/^[A-Z0-9]{1,20}\/USDT$/.test(p)).map(([p,x])=>[p,lotSan(x)]))}
/* найменша кількість, яку приймуть і біржа, і Okavo за ціною px */
const lotMin=(px,F)=>F&&px>0?lotCeil(Math.max(F.minQty||0,(F.minN||0)/px,LOT_USD[0]/px),F.step):0;
/* перше ввімкнення: ті самі обсяги, що були в USDT, але в монетах (не менше мінімуму біржі) */
const lotFrom=(usd,px,F)=>usd.map(u=>Math.max(lotMin(px,F),lotFloor(u/px,F.step)));
/* обсяг q монет за ціною px → {qty, usd} або {error} людською мовою */
function lotCheck(q,px,F){if(!F||!(F.step>0))return{error:'Правила біржі для цієї пари ще не завантажено — спробуйте за кілька секунд або перейдіть на USDT.'};
if(!(px>0))return{error:'Немає поточної ціни.'};if(!(q>0))return{error:'Обсяг не задано.'};
const qty=lotFloor(q,F.step),usd=qty*px,mn=lotMin(px,F);if(qty<mn)return{error:`Замало: мінімум ${lotFmt(mn)} (≈ ${Math.ceil(mn*px*100)/100} USDT).`.replace(/(\d)\.(\d)/g,'$1,$2')};
if(usd>LOT_USD[1])return{error:`Забагато: більше ${LOT_USD[1]} USDT на ордер.`};return{qty,usd:+usd.toFixed(2)}}
