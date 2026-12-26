/* ---------- Вкладки з наборами стаканів і зв'язані групи: чиста логіка без мережі й DOM ----------
   Вкладка — {n: назва, m: головна пара, x: додаткові пари}; T = {c: номер поточної, L: вкладки}. Функції повертають нове T.
   Група (1–4) належить парі: у зв'язаних панелей спільні таймфрейм, стиснення й масштаб. Ордери не зв'язуються ніколи. */
const OBT_MAX=8,OBT_X=9,OBT_NL=24,LK_N=4;
const obPairOk=p=>typeof p==='string'&&/^[A-Z0-9]{1,20}\/USDT$/.test(p);
const obtCfg=(m,x)=>({m,x:[...new Set((Array.isArray(x)?x:[]).filter(p=>obPairOk(p)&&p!==m))].slice(0,OBT_X)});
const obtNm=(n,d)=>(typeof n==='string'&&n.trim().slice(0,OBT_NL))||d;
/* збережене + те, що зараз на екрані: поточна вкладка завжди дорівнює екрану */
function obtSan(raw,m,x){let j=raw;if(typeof raw==='string'){try{j=JSON.parse(raw||'{}')}catch(e){j={}}}
const L=(j&&Array.isArray(j.L)?j.L:[]).filter(t=>t&&obPairOk(t.m)).slice(0,OBT_MAX).map((t,i)=>({n:obtNm(t.n,'Набір '+(i+1)),...obtCfg(t.m,t.x)}));
if(!L.length)return{c:0,L:[{n:'Основні',...obtCfg(m,x)}]};const c=Math.min(L.length-1,Math.max(0,Math.round(+j.c)||0));return obtPut({c,L},m,x)}
const obtPut=(T,m,x)=>({c:T.c,L:T.L.map((t,i)=>i===T.c?{n:t.n,...obtCfg(m,x)}:t)});
/* нова вкладка — копія поточного набору, одразу стає поточною */
function obtAdd(T){if(T.L.length>=OBT_MAX)return T;const U=new Set(T.L.map(t=>t.n));let k=T.L.length+1;while(U.has('Набір '+k))k++;const t=T.L[T.c];return{c:T.L.length,L:[...T.L,{n:'Набір '+k,...obtCfg(t.m,t.x)}]}}
function obtDel(T,i){if(T.L.length<2||!T.L[i])return T;return{c:Math.min(T.L.length-2,i<T.c||(i===T.c&&i===T.L.length-1)?T.c-1:T.c),L:T.L.filter((_,j)=>j!==i)}}
const obtRen=(T,i,n)=>({c:T.c,L:T.L.map((t,j)=>j===i?{...t,n:obtNm(n,t.n)}:t)});
/* групи: {пара: 1…4}; без групи — ключа немає */
function lkSan(raw){let j=raw;if(typeof raw==='string'){try{j=JSON.parse(raw||'{}')}catch(e){j={}}}return Object.fromEntries(Object.entries(j&&typeof j==='object'&&!Array.isArray(j)?j:{}).filter(([p,g])=>obPairOk(p)&&Number.isInteger(g)&&g>=1&&g<=LK_N))}
const lkMates=(G,pairs,pair)=>G[pair]?pairs.filter(p=>p!==pair&&G[p]===G[pair]):[];
