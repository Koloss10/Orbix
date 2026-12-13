/* ---------- Скальп від плотності (v53): робота бота на екрані «Стакан» ----------
   Лімітка на кілька тіків перед справжньою плотністю, тейк і стоп — на самому ордері на Bybit Demo (дія exchange: sclimit).
   Кожні 3 с бот звіряється з біржею (scstate): лімітку виконано → позиція з TP/SL; плотність зникла чи ослабла → лімітку знято (sccancel).
   Логіка рішень — 06-scwall.js, плотності — 06-density.js. */
const obDp=()=>+OB.s.dp===1000?1000:200;
const scwC=()=>{const c=SCB.c;return{...c,wq:(+c.wq||0)/100,dir:+c.dir||0}};
/* виставити план як лімітку */
async function scwPlace(pl,w,now){const c=SCB.c,st=SCB.st,sc=dnScore(w.r,now,dnOpt());
const r=await scCall({action:'sclimit',symbol:sym(OB.pair),side:pl.d>0?'BUY':'SELL',notional:+c.amt,leverage:+c.lev,price:pl.px,tp:pl.tp,sl:pl.sl}),o=r.order||{};
st.ord={...pl,px:+o.price||pl.px,q:+o.qty||0,tp:+r.tp||pl.tp,sl:+r.sl||pl.sl,link:o.link||'',t:Date.now(),ck:Date.now()};const dg=obDg(pl.px);
scLog(`Лімітка ${pl.d>0?'Buy':'Sell'} ${n2(st.ord.px,dg)} перед плотністю ${obUsd(w.r.u)} $ (${sc.tag}, ${Math.round(sc.q*100)}%); TP ${n2(st.ord.tp,dg)}, SL ${n2(st.ord.sl,dg)}`)}
/* звірка лімітки з біржею: виконана — позиція, зникла — забути, треба зняти — зняти */
async function scwCheck(why){const st=SCB.st,s=sym(OB.pair),o0=st.ord;if(!o0)return;const r=await scCall({action:'scstate',symbol:s,link:o0.link||'',since:o0.t});if(!st.ord)return;st.ord.ck=Date.now();
if(r.position){const p=r.position,o=st.ord;st.pos={d:p.amt>0?1:-1,px:+p.entry||o.px,q:Math.abs(+p.amt),tp:+p.tp||o.tp,sl:+p.sl||o.sl,t:Date.now(),ck:Date.now()};st.ord=null;st.n.push(Date.now());
if((r.orders||[]).length)await scCall({action:'sccancel',symbol:s});scLog(`Лімітку виконано за ${n2(st.pos.px,obDg(st.pos.px))}: позиція ${st.pos.d>0?'Long':'Short'} з TP і SL на біржі`);return}
if(!(r.orders||[]).length){st.ord=null;st.last=Date.now();if(r.fill&&+r.fill.qty>0)scwDone(r,o0);else scLog('Лімітки більше немає на біржі (скасована)');return}
if(why){await scCall({action:'sccancel',symbol:s});st.ord=null;scLog('Лімітку знято: '+why)}}
/* лімітку виконано й позицію вже закрито тейком або стопом між перевірками: результат — за даними біржі, рахується в ліміти збитку */
function scwDone(r,o){const st=SCB.st,pnl=(r.closed||[]).filter(x=>x.t>=o.t).reduce((a,x)=>a+x.pnl,0);st.n.push(Date.now());if(pnl<0){st.dl-=pnl;st.ls++}else st.ls=0;
scLog(`Лімітку виконано й позицію вже закрито (TP або SL): результат ${f(pnl)} USDT`)}
/* один крок бота в режимі «від плотності» (позицію веде scTick) */
async function scwTick(now){const c=SCB.c,st=SCB.st,V=obView(OB.B,obDp()),o=dnOpt(),C=scwC();
if(!OB.tk||now-OB.D.t>3000){SCB.why='немає свіжих даних стакану';if(st.ord){SCB.busy=1;try{await scwCheck('немає свіжих даних стакану')}catch(e){SCB.why=e.message}finally{SCB.busy=0}}return}
if(+c.au&&!st.ord&&now-(SCB.aut||0)>6e5)scwAutoApply(V,now,1);
if(st.ord){const why=scwKeep(C,st.ord,OB.D,V,now,o);if(!why&&now-(st.ord.ck||0)<3000){SCB.why='лімітка стоїть перед плотністю';return}
SCB.busy=1;try{await scwCheck(why)}catch(e){SCB.why=e.message}finally{SCB.busy=0}return}
const b=scBlock(c,st,now);if(b){SCB.why=b;return}
const P=scwPick(C,OB.D,V,OB.T,now,o);if(!P.w){SCB.why=P.why;return}
const pl=scwPlan(C,P.w,V,OB.tk);if(!pl){SCB.why='ціна вже біля плотності — вхід був би ринковим';return}
SCB.busy=1;try{await scwPlace(pl,P.w,now)}catch(e){scStop('Зупинено: '+e.message)}finally{SCB.busy=0}}
/* автопідбір: налаштування під пару з того, що бот бачить у стакані й стрічці */
function scwAutoApply(V,now,quiet){const a=scwAuto(V,OB.D,OB.TL,OB.tk,now);if(!a){SCB.aw=['Ще немає даних стакану — зачекайте кілька секунд.'];return}
Object.assign(SCB.c,{tp:a.tp,slp:a.slp,ofp:a.ofp,wd:a.wd,wq:Math.round(a.wq*100),wa:a.wa,eta:a.eta});OB.s.mn=a.mn;obsSave();SCB.aut=now;SCB.aw=a.why;
try{localStorage.setItem('ox_sc',JSON.stringify(SCB.c))}catch(e){}if(quiet)scLog('Автопідбір: тейк '+n2(a.tp,2)+' %, плотність від '+obUsd(a.mn)+' $');obSetR()}
/* перевірка налаштувань режиму «від плотності» */
function scwBad(c){if(!(c.tp>=.1&&c.tp<=5))return'Тейк: від 0,1 до 5 % (менший тейк з\'їдять комісії біржі).';
if(!(c.wq>=0&&c.wq<=100))return'Якість плотності: від 0 до 100 %.';if(!(c.wa>=0&&c.wa<=3600))return'Вік плотності: від 0 до 3600 с.';
if(!(c.wd>0&&c.wd<=3))return'Відстань до плотності: від 0,01 до 3 %.';if(!(c.ofp>=0&&c.ofp<=1&&c.slp>=.01&&c.slp<=3))return'Відступи: вхід перед плотністю 0–1 %, стоп за плотністю 0,01–3 %.';
if(!(c.eta>=0))return'Час з\'їдання: від 0 с.';return''}
/* утримати екран увімкненим, поки бот працює (телефон не засне) */
async function scWake(on){try{if(on&&navigator.wakeLock&&!SCB.wl){SCB.wl=await navigator.wakeLock.request('screen');SCB.wl.addEventListener('release',()=>{SCB.wl=null})}
if(!on&&SCB.wl){await SCB.wl.release();SCB.wl=null}}catch(e){SCB.wl=null}}
/* вкладку згорнули: стакан ніхто не бачить — лімітку знімаємо (позицію з TP/SL веде біржа) */
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&SCB.on)scWake(1);if(document.hidden&&SCB.on&&SCB.st.ord&&!SCB.busy){SCB.busy=1;scwCheck('вкладку згорнуто').catch(e=>{SCB.why=e.message}).finally(()=>{SCB.busy=0;scR()})}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-scw]');if(!b)return;if(b.dataset.scw==='auto'){scwAutoApply(obView(OB.B,obDp()),Date.now());scR()}});
