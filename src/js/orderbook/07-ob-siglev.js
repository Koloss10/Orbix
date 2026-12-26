/* ---------- Сигнальні рівні стакану: чиста логіка без мережі й DOM ----------
   Рівень: {p — ціна, d — звідки чекаємо (1: ціна має піднятись до p, −1: опуститись), h — коли спрацював (0 — чекає)}.
   Сховище — {пара: рівні}. Рівень спрацьовує один раз. Функції повертають нові списки. */
const SG_MAX=20,SG_FL=3e4;
function sgSan(L){return(Array.isArray(L)?L:[]).filter(x=>x&&Number.isFinite(x.p)&&x.p>0&&(x.d===1||x.d===-1)).slice(-SG_MAX).map(x=>({p:x.p,d:x.d,h:x.h>0?+x.h:0}))}
function sgStore(raw){let j=raw;if(typeof raw==='string'){try{j=JSON.parse(raw||'{}')}catch(e){j={}}}return Object.fromEntries(Object.entries(j&&typeof j==='object'&&!Array.isArray(j)?j:{}).filter(([p])=>obPairOk(p)).map(([p,L])=>[p,sgSan(L)]).filter(([,L])=>L.length))}
/* поставити рівень на ціну p або зняти, якщо в цьому рядку (±пів кроку) він уже є */
function sgToggle(L,p,mid,step){if(!(p>0)||!(mid>0))return{L,error:'Немає поточної ціни.'};const near=x=>Math.abs(x.p-p)<=(step||0)/2+p*1e-9;
if(L.some(near))return{L:L.filter(x=>!near(x)),off:1};if(p===mid)return{L,error:'Ціна вже на цьому рівні.'};
if(L.length>=SG_MAX)return{L,error:`Не більше ${SG_MAX} рівнів на пару — зніміть зайві.`};return{L:[...L,{p,d:p>mid?1:-1,h:0}],on:1}}
/* угоди пройшли діапазон lo…hi: які рівні спрацювали */
function sgCheck(L,lo,hi,now){if(!(lo>0)||!(hi>0))return{L,fired:[]};const hit=x=>!x.h&&(x.d>0?hi>=x.p:lo<=x.p),fired=L.filter(hit);return fired.length?{L:L.map(x=>hit(x)?{...x,h:now}:x),fired}:{L,fired}}
