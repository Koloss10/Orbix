/* ---------- розрахунок «простої» сітки й копіювання фільтрів докупівель (без DOM; tests/grid-calc.test.js) ---------- */
const LOGF=[.1,3],MINGAP=.0005; // межі логарифмічного коефіцієнта; найменша відстань між сусідніми ордерами — 0,05 %
/* рівні від входу до глибини перекриття ov %; обсяги ростуть на мартингейл mm %.
   lf — логарифмічний коефіцієнт: частка глибини ордера k = (k/(n−1))^lf. 1 — рівномірно; понад 1 — густіше біля входу, менше 1 — густіше внизу
   (та сама формула, що у Veles: звірено з його попереднім розрахунком 25.12.2026) */
function gridSimple(n,ov,mm,lf=1){const gs=[],gv=[];let prev=1;for(let k=0;k<n;k++){gv.push(+(100*(1+mm/100)**k).toFixed(6));if(!k)continue;const L=1-ov/100*(k/(n-1))**lf;gs.push(1-L/prev);prev=L}return{gs,gv}}
function gridLogBad(g){if(!g.glf)return'';if(!(g.glf>=LOGF[0]&&g.glf<=LOGF[1]))return'Логарифмічний коефіцієнт: від 0,1 до 3.';
return g.gs.some(x=>x<MINGAP)?'Логарифмічна сітка: сусідні ордери ближче ніж за 0,05 % один від одного. Зменште коефіцієнт чи кількість ордерів або збільште перекриття.':''}
/* справжні відступи докупівель від входу, частка (для Short — угору), за тією самою формулою, що й рушій */
function gridOffs(g){const d=g.d<0?-1:1,o=[];let p=1;for(let k=1;k<(g.orders||1);k++){p*=1-d*stepAt(g,k);o.push(Math.abs(p-1))}return o}
/* фільтри ордера k+1 — на всі докупівлі (окремими копіями, щоб далі їх можна було міняти поодинці) */
function ocAll(oc,k,n){return Array.from({length:n},(_,j)=>j&&csOn(oc[k])?JSON.parse(JSON.stringify(oc[k])):[])}
/* скільки докупівель мають фільтри: [з фільтрами, усього] */
function ocCount(g){let c=0;const n=Math.max(0,(g.orders||1)-1);for(let k=1;k<=n;k++)if(Array.isArray(g.oc)&&csOn(g.oc[k]))c++;return[c,n]}
