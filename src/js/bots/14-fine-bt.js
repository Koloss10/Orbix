/* ---------- «Точний бектест (1 хв)»: ті самі сигнали, рівні угоди — за хвилинними свічками (06-fine.js) ----------
   Хвилини завантажуються лише для свічок, де ціна зачепила рівень; після кожного завантаження розрахунок повторюється,
   бо інший вихід змінює й наступні угоди. Невдалі запити не повторюються: така свічка рахується як звичайно. */
const FNR=8,FNQ=900,FNP=3;
let FNT=0;
const fineBox=g=>gridOn(g)?'<p class="mu" style="margin-top:10px">Точний бектест за хвилинами працює лише для DCA-ботів, для грід-ботів його немає.</p>':`<div class="card" id="fnb" style="margin-top:12px"><h2>Точний бектест</h2><p class="mu">Якщо в одній свічці були й тейк, і стоп, звичайний бектест рахує обережно, бо не знає порядку. Точний перевіряє такі свічки за хвилинами.</p><button class="b sm p" id="fngo">Точний бектест (1 хв)</button><div id="fnr" aria-live="polite"></div></div>`;
function fineWire(c,run){const b=$('#fngo');if(b)b.onclick=()=>fineGo(c,run,b)}
/* біржа обмежила запити (429, 418, 403) — далі не просимо, щоб не заблокувала */
const fineErr=e=>{const m=e&&e.message||String(e);return/HTTP (429|418|403)/.test(m)?'біржа тимчасово обмежила запити, спробуйте за кілька хвилин':/fetch|network|load failed|abort/i.test(m)?'немає зв’язку з біржею':m};
/* run(F) → результат бектесту; повертає {F, R, fail} або null, якщо запущено новий бектест */
async function fineCalc(c,run,say,alive){const key=p=>dk({...c.g,pair:p}),bad=new Set(),pid=q=>q.pair+'|'+q.s,open=new Set();let F,R,left=FNQ,err='',stop=0;
for(const p of psOn(c.g)?psOf(c.g):[c.g.pair]){await m1Open(key(p));open.add(p)}
for(let n=0;;n++){F=fineNew((p,t,W)=>m1Get(key(p),t,W));R=run(F);if(n>=FNR||stop)break;
const q=finePlan(F.miss.values()).filter(x=>!bad.has(pid(x))).slice(0,left);if(!q.length)break;left-=q.length;let i=0;const all=q.length;
await Promise.all(Array.from({length:FNP},async()=>{for(let x=q.shift();x&&!stop&&alive();x=q.shift()){try{await m1Load(key(x.pair),x.s,x.e)}catch(e){err=fineErr(e);if(/обмежила/.test(err))stop=1}
if(!m1Get(key(x.pair),x.s,x.e-x.s))bad.add(pid(x));say(`Завантажую хвилини: ${++i} з ${all}${n?` (уточнення ${n})`:''}…`)}}));
if(!alive())return null;await new Promise(r=>setTimeout(r,0))}
for(const p of open)m1Save(key(p));return{F,R,err}}
async function fineGo(c,run,btn){const el=$('#fnr'),my=++FNT,alive=()=>my===FNT&&el.isConnected,say=t=>{if(alive())el.innerHTML=`<p class="mu">${t}</p>`};
if(MD.mode!=='live'){el.innerHTML='<p class="dn">Потрібні справжні дані біржі, а зараз показано демо-історію. Перевірте інтернет і оновіть сторінку.</p>';return}
btn.disabled=true;say('Рахую…');try{await new Promise(r=>setTimeout(r,30));const o=await fineCalc(c,run,say,alive);if(!o||!alive())return;el.innerHTML=fineHtml(c,run(null),o)}
catch(e){if(alive())el.innerHTML=`<p class="dn">Не вдалося порахувати: ${esc(e.message||String(e))}</p>`}finally{btn.disabled=false}}
const fnEnd=t=>t?`${fineKind(t)} <span class="${cls(t.pnl)}">${f(t.pnl)}</span>`:'немає';
function fineHtml(c,A,{F,R,err}){const a=summ(A,c.dep),b=summ(R,c.dep),D=fineDiff(A.b.tr,R.b.tr),sh=F.all?Math.floor(F.hit/F.all*100):100,N=30,m=psOn(c.g);
const row=(t,x,y,k)=>`<tr><td>${t}</td><td${k?` class="${cls(x)}"`:''}>${k?f(x):x}</td><td${k?` class="${cls(y)}"`:''}>${k?f(y):y}</td></tr>`;
return`<div class="rptw" style="margin-top:12px"><table class="pst"><thead><tr><th>Показник</th><th>Звичайний</th><th>Точний</th></tr></thead><tbody>${row('Угод',a.n,b.n)}${row('Win rate',a.wr.toFixed(0)+' %',b.wr.toFixed(0)+' %')}${row('PnL, USDT',a.pnl,b.pnl,1)}${row('Макс. просадка',a.dd,b.dd,1)}${row('Профіт-фактор',pf(a),pf(b))}${row('Ліквідацій',a.liq,b.liq)}</tbody></table></div>
<p class="${sh<90?'dn':'mu'}">${F.all?`Перевірено за хвилинами: ${sh} % свічок, де ціна зачепила рівень (${F.hit} з ${F.all}).${F.hit<F.all?' Решту пораховано як у звичайному бектесті: хвилин для них немає'+(err?' ('+esc(err)+')':'')+'.':''}`:'Ціна не зачепила жодного рівня угоди, тож хвилини не потрібні.'}</p>
<p class="mu">Однакових угод: ${D.same}. Той самий результат, але інша година виходу: ${D.time}. Інший результат: ${D.L.length}.</p>
${D.L.length?`<details><summary><b>Угоди з іншим результатом</b></summary><div class="rptw"><table class="pst"><thead><tr><th>Вхід</th><th>Звичайний</th><th>Точний</th></tr></thead><tbody>${D.L.slice(0,N).map(x=>`<tr><td>${tm(x.t)}${m&&x.pr?'<br>'+esc(x.pr):''}</td><td>${fnEnd(x.a)}</td><td>${fnEnd(x.b)}</td></tr>`).join('')}</tbody></table></div>${D.L.length>N?`<p class="mu">Показано перші ${N}.</p>`:''}</details>`:''}
<p class="mu">Усередині однієї хвилини порядок теж невідомий, тож там діють обережні правила звичайного бектесту.</p>`}
