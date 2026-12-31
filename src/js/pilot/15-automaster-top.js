/* ---------- Okavo Pilot ---------- */
const AWP=[[168,'1 тиждень'],[720,'1 місяць'],[4380,'6 місяців'],[8760,'1 рік'],[17520,'2 роки'],[26208,'3 роки']];
$('#awf').innerHTML=sel('awgt','Тип бота',[[0,'DCA'],[1,'Грід (сітка в діапазоні)'],[2,'Тренд (пробій і вихід за ATR)']],0)+sel('awe','Біржа',[])+sel('awp','Пара',PK.map(k=>[k,k]),'BTC/USDT')+'<label>Депозит, USDT (0 = підібрати)<input id="awa" type="number" inputmode="decimal" step="any" value="1000"></label>'+sel('awr2','Період бектесту',AWP,8760)+sel('awt','Таймфрейм свічок',[[0,'Авто (1г, 4г, 12г, 1д, 1т)'],...TFS])+sel('awd','Напрямок',[[0,'Авто'],[1,'Long'],[-1,'Short'],[9,'Нейтральний']])+sel('awnf','Фільтри входу',[[-2,'Підібрати самостійно'],[0,'Лише готові стратегії']],-2)+sel('awnf2','Скільки фільтрів додати',[[0,'Визначить сам'],[1,'1'],[2,'2'],[3,'3'],[4,'4'],[5,'5']],0)+sel('awsm','Стоп-лос',[[0,'Авто: порівняти'],[1,'Зі стопом'],[2,'Без стопу']],0)+sel('awrv','Реінвестування прибутку',[[0,'Вимкнено'],[.25,'25 %'],[.5,'50 %'],[1,'100 %']],0)+sel('awtr','Лише за денним трендом',[[1,'Так — менше угод, менше збитків'],[0,'Ні']])+sel('awm','Ринок',[[1,'Futures'],[0,'Spot']])+sel('awl','Плече',[[0,'Авто (за характером)'],[1,'1×'],[2,'2×'],[3,'3×'],[5,'5×'],[10,'10×']])
+sel('awo','Ордерів у сітці',[[0,'Самостійно (2–12)'],...[1,2,3,4,5,6,8,10,12,15,20,25].map(n=>[n,'Рівно '+n])],0)
+sel('awrr','Стоп / тейк',[[0,'Авто — класичний DCA'],[3,'1 : 3 — тейк утричі більший'],[4,'1 : 4'],[5,'1 : 5']],0)
+sel('awch','Характер бота',[[2,'Збалансований'],[1,'Обережний'],[3,'Агресивний']],2)+sel('awrg','Режим ринку',[[1,'Авто (рекомендовано)'],[2,'Входи лише у флеті'],[0,'Без фільтра режиму']],1)
+sel('aweo','Вхід з відступом',[[1,'Перевірити й вибрати'],[0,'Ні — вхід ринком']],1)
+sel('awmt','Мінімум угод на тиждень',[[0,'Без вимоги'],[1,'1'],[2,'2'],[3,'3'],[5,'5'],[7,'7 (щодня)']],0)
+sel('awp2','Перевірити ще на парі',[['','Ні'],...PK.map(k=>[k,k])],'');
let AW={r:[],c:null},awi=0;
/* walk-forward у фоні: крок за кроком, щоб не блокувати екран */
function awWF(c){const tok=AW.tok={},plan=wfPlan(c);if(!plan){AW.wf={err:'Замало історії для walk-forward перевірки: потрібно щонайменше кілька тижнів даних.'};wfR();return}
const F=[];let i=0;const step=()=>{if(AW.tok!==tok)return;if(i>=plan.P.length){AW.wf=wfSum(F,plan);AW.wfp='';wfR();return}
AW.wfp=`Перевіряю крок ${i+1} з ${plan.P.length}…`;wfR();setTimeout(()=>{if(AW.tok!==tok)return;try{F.push(wfFold(c,plan.P[i++]))}catch(e){AW.wf={err:'Помилка розрахунку: '+e.message};wfR();return}step()},15)};step()}
function wfR(){const el=$('#awwf');if(el)el.innerHTML=wfHtml(AW.wf,AW.wfp)}
const WFV={'стабільна':['up','Стабільна','Підбір дає прибуток на даних, яких не бачив, у більшості кроків.'],'сумнівна':['','Сумнівна','Частина кроків у мінусі або результати поза підбором помітно гірші за навчання. Запускайте з меншою сумою й стежте.'],'нестабільна':['dn','Нестабільна','Поза навчальними даними підбір на цій парі не заробляє. Запускати такого бота не варто.'],'мало':['','Замало даних','Замало кроків з угодами, щоб зробити висновок.']};
const dd2=t=>new Date(t).toLocaleDateString('uk-UA',{day:'2-digit',month:'2-digit'});
function wfHtml(r,prog){const head='<h2>Walk-forward перевірка</h2>',ex=`<p class="mu" style="margin-top:10px">Перевіряється не одна конфігурація, а сам спосіб підбору. Період ділиться на кроки: параметри підбираються на вікні навчання, а найкращий варіант торгує наступне вікно, якого підбір не бачив. Потім усе зсувається вперед. WFE — відношення темпу прибутку на тестах до темпу на навчанні: від 0,5 і вище вважається нормою.</p>`;
if(!r)return head+`<p class="mu">${prog||'Готую перевірку…'}</p>`+ex;if(r.err)return head+`<p class="dn">${esc(r.err)}</p>`;
const v=WFV[r.verdict]||WFV['мало'];
return head+`<p style="margin:0 0 10px"><b class="${v[0]}">${v[1]}.</b> <span class="mu">${v[2]}</span></p><div class="k">${K('Кроків у плюсі',r.pos+' з '+r.n,r.pos/Math.max(1,r.n)>=.6?'up':r.pos/Math.max(1,r.n)<.4?'dn':'')}${K('Дохідність тестів, сума',f(r.oos,1)+'%',cls(r.oos))}${K('Найгірший крок',f(r.worst,1)+'%',cls(r.worst))}${K('WFE',r.wfe==null?'—':n2(r.wfe,2),r.wfe!=null&&r.wfe>=.5?'up':r.wfe!=null&&r.wfe<0?'dn':'')}</div>
<p class="mu" style="margin-top:10px">Навчання ${n2(r.trH/24,0)} дн., кожен тест ≈ ${n2(r.teH/24,0)} дн.${r.liq?` Ліквідацій на тестах: ${r.liq}.`:''}</p>
<div class="sc"><table><tr><th>Тест</th><th>Підібрано</th><th>Угод</th><th>Навчання</th><th>Тест</th><th>Просадка</th></tr>${r.F.map(x=>`<tr><td class="mono">${dd2(x.trE)}–${dd2(x.teE-1)}</td><td>${x.none?'<span class="mu">нічого не знайдено</span>':esc(x.g.name.split(':')[0])+'<div class="mu">'+tfl(x.g.tf)+', '+dir(x.g)+', '+x.g.lev+'×</div>'}</td><td>${x.n}</td><td class="mono ${x.none?'':cls(x.is.roi)}">${x.none?'—':f(x.is.roi,1)+'%'}</td><td class="mono ${cls(x.roi)}">${x.none?'—':f(x.roi,1)+'%'}</td><td class="mono ${cls(x.ddp)}">${x.none?'—':f(x.ddp,1)+'%'}</td></tr>`).join('')}</table></div>`+ex}
/* вихід підібраного бота коротко: TP / кілька тейків / за сигналом, трейлінг */
function awExit(g){const p=v=>n2(v*100,1)+'%',L=[];if(tpsOn(g))L.push('тейки '+g.tps.map(([a,b])=>p(a)+' ('+n2(b*100,0)+' %)').join(', '));else if(g.tp<5)L.push('TP '+p(g.tp));
if(g.flx&&csOn(g.fx))L.push('за сигналом '+esc(csName(g.fx))+' (від '+p(g.xmin||0)+')');if(g.trail>0)L.push('трейлінг '+p(g.trail));return L.join(' · ')||'—'}
/* довіра до результату: що більше угод на перевірці (останні 30 %, підбір їх не бачив), то менше випадковості */
function awTrust(t){const lv=t.n>=15?['hi','Висока']:t.n>=5?['md','Середня']:['lo','Низька'],why=t.n>=15?'угод достатньо, результат перевірки показовий':t.n>=5?'угод небагато, результат орієнтовний':'замало угод — результат може бути випадковим';
return `<div class="trust ${lv[0]}" role="note"><b>Довіра до результату: ${lv[1]}</b><span>Перевірка на останніх 30 % періоду, яких підбір не бачив: угод ${t.n}, PnL ${f(t.pnl,0)} USDT (${f(t.roi,1)}%) — ${why}.</span></div>`}
function awP2Html(E,c){const x=E.p2;if(!c.p2||!x)return'';if(x.err)return`<div class="card"><h2>Перевірка на ${esc(c.p2)}</h2><p class="dn">Не вдалося порахувати: ${esc(x.err)}</p></div>`;
const ok=x.pnl>0&&!x.liq;return`<div class="card"><h2>Перевірка на ${esc(c.p2)}</h2><p style="margin:0 0 8px"><b class="${ok?'up':'dn'}">${ok?'Працює і на цій парі.':'На цій парі в мінусі.'}</b> <span class="mu">Ті самі налаштування на іншій монеті за весь період — тут нічого не підбиралось. ${ok?'Менше шансів, що результат — випадковий збіг.':'Результат на основній парі може бути підгонкою — запускайте з меншою сумою.'}</span></p>
<div class="k">${K('Угод',x.n)}${K('PnL',f(x.pnl,0)+' USDT',cls(x.pnl))}${K('Дохідність',f(x.roi,1)+'%',cls(x.roi))}${K('Макс. просадка',f(x.ddp,1)+'%',cls(x.ddp))}</div></div>`}
/* «Що перевірено»: кожна стратегія × таймфрейм × напрям на однакових стартових сітках (навчальна частина) */
function awScrHtml(){const S=AW.scr;if(!S||!S.length)return'';const best={};for(const r of S){const k=r.name;if(!best[k]||r.sc>best[k].sc)best[k]=r}
const L=Object.values(best).sort((a,b)=>b.sc-a.sc),ok=S.filter(r=>r.ok).length;
return`<div class="card"><h2>Що перевірено</h2><p class="mu" style="margin-bottom:8px">Стратегій і таймфреймів: ${S.length} варіантів (${ok} з достатньою кількістю угод), розрахунків бектесту: ${AW.nev||'—'}. ${AW.c&&AW.c.grd?'Спершу кожен напрям гріда проганяється на однакових стартових варіантах (діапазон і рівні), далі для найкращих повністю перебираються межі, кількість рівнів, тип рівнів, стоп, перезапуск і плече.':'Спершу кожна стратегія проганяється на однакових стартових сітках — так їх чесно порівняно між собою. Далі для 12 найкращих повністю перебираються параметри: ордери, крок, мартингейл, тейк, стоп, плече, відступ входу.'} Нижче — найкращий результат кожної стратегії на навчальній частині історії.</p>
<div class="sc" tabindex="0" role="region" aria-label="Таблиця, гортайте вбік"><table><tr><th>Стратегія</th><th>ТФ</th><th>Напрям</th><th>Угод</th><th>Дохідність</th><th>Просадка</th></tr>${L.slice(0,15).map(r=>`<tr><td>${esc(r.name)}</td><td>${tfl(r.tf)}</td><td>${r.d>0?'Long':r.d<0?'Short':'Нейтр.'}</td><td>${r.ok?r.n:'<span class="mu">мало</span>'}</td><td class="mono ${r.ok?cls(r.roi):''}">${r.ok?f(r.roi,1)+'%':'—'}</td><td class="mono">${r.ok?f(r.ddp,1)+'%':'—'}</td></tr>`).join('')}</table></div></div>`}
function awGridKV(g,E){const pc=v=>n2(v*100,v<.01?2:1)+' %';return KV('Тип','Грід · '+(g.d>0?'Long':g.d<0?'Short':'нейтральний'))+KV('Діапазон від ціни запуску','−'+pc(g.qlo)+' … +'+pc(g.qhi))+KV('Рівні',`${g.qn} · ${+g.qg?'геометричні':'арифметичні'} · крок ≈ ${pc(gridStep(g))}`)
+KV('Плече',g.lev+'×')+KV('Сума бота (маржа)',n2(g.base,2)+' USDT')+KV('Стоп за діапазоном',g.qsl>0?pc(g.qsl):'немає')+KV('Вихід з діапазону',+g.qrs?'перезапуск сітки від нової ціни':'зупинка')+KV('Фундаментальний бал пари (демо)',E.fund+'/100')}
function awShow(i){const E=AW.r[i],c=AW.c,g=E.g,s=E.sf,t=E.st,need=E.need;
const sx=E.sx.map(r=>`<tr><td>${r.n}</td><td>${r.dca}</td><td class="mono ${cls(r.mn)}">${f(r.mn,0)}</td><td>${r.liq?'ліквідація':r.sl?'SL':'—'}</td></tr>`).join('');
$('#awr').innerHTML=`<div class="card"><h2>Підібрана конфігурація</h2><div class="row" style="margin-bottom:12px">${AW.r.map((_,j)=>`<button class="b tg" data-v="${j}" aria-pressed="${j===i}">Варіант ${j+1}</button>`).join('')}</div>`
+(E.weak?'<p class="dn" style="margin:0 0 8px">Стійкого варіанта не знайдено: на відборі (50–70 % періоду) жоден варіант не був у плюсі. Показано найкращий з навчання — запускайте лише як paper-бота й стежте.</p>':'')+(gridOn(g)?awGridKV(g,E):KV('Стратегія',g.name)+KV('Сигнали входу',g.flx&&csOn(g.fe)?esc(g.fe.map(gr=>csName([gr])).join(' або ')):g.sg.map(k=>SGN[k]).join(', ')+', мін. '+g.k)+KV('Таймфрейм, напрямок',tfl(g.tf)+', '+dir(g))+KV('Плече',g.lev+'× (макс. '+maxLev(g.pair,g.ex)+'×)')
+KV('Ордерів DCA',g.orders)+KV('Перший ордер',n2(g.base,2)+' USDT')+KV('Мартингейл (множник ордера)',g.mult)+KV('Крок, множник кроку',(g.step*100).toFixed(1)+'%, '+g.smul)+KV('Вихід',awExit(g))+KV('Stop-Loss',g.sl>=NOSL?'без стопу — перехресна маржа, баланс '+n2(g.cb,0)+' USDT':n2(g.sl*100,g.sl<.02?1:0)+'%')+(g.sl<NOSL&&g.tp<5&&!tpsOn(g)?KV('Стоп / тейк','1 : '+n2(g.tp/g.sl,g.tp/g.sl<1?2:1)+(g.tp<g.sl?' — класичний DCA: часті малі тейки, рідкий стоп':'')):'')+KV('Вхід',g.eo>0?'лімітний, на '+n2(g.eo*100,1)+' % '+(g.d<0?'вище':'нижче')+' ціни сигналу (чекає '+(g.ew||3)+' свічки)':'ринком')+(g.rv>0?KV('Реінвестування',n2(g.rv*100,0)+' % прибутку'):'')+KV('Фундаментальний бал пари (демо)',E.fund+'/100'))+`</div>
<div class="card"><h2>Депозит і страховка</h2>${KV('Маржа сітки ордерів',n2(E.M,0)+' USDT')}${KV('Страховий запас',n2(E.reserve,0)+' USDT')}${KV('Оптимальний депозит',n2(need,0)+' USDT')}${c.amt>0?KV('Ваш депозит',n2(c.amt,0)+' USDT, '+(c.amt>=need?'достатньо':'бракує '+n2(need-c.amt,0)+' USDT')):'<p class="mu" style="margin-top:6px">Розрахунок для першого ордера 10 USDT. Для іншого розміру збільшіть усе пропорційно.</p>'}<p class="mu" style="margin-top:6px">Страховий запас: більше з двох значень, 1,5 від найгіршої історичної просадки або найгірший збиток у стрес-сценаріях.</p></div>
<div class="card"><h2>Бектест, ${perl(c.per)}</h2><p class="mu" style="margin-bottom:8px">Період включає 70% даних, на яких підбирались параметри, тому цифри завищені. Чесна оцінка — перевірка поза підбором нижче.</p><div class="k">${K('Угод',s.n)}${K('Win rate',s.wr.toFixed(0)+'%')}${K('PnL з відкритою позицією',f(s.pnl),cls(s.pnl))}${K('Дохідність на депозит',f(s.roi,1)+'%',cls(s.roi))}${K('Макс. просадка',f(s.dd,0)+' ('+f(s.ddp,1)+'%)',cls(s.dd))}${K('Профіт-фактор',pf(s))}</div><div style="margin:14px 0">${chart(s.cur)}</div>${awTrust(t)}</div>
${c.per>=720&&!gridOn(g)?'<div class="card" id="awpt">'+awPtHtml()+'</div>':''}${awP2Html(E,c)}<div class="card" id="awwf">${wfHtml(AW.wf,AW.wfp)}</div>${awScrHtml()}
<div class="card"><h2>Стрес-сценарії</h2><div class="sc" tabindex="0" role="region" aria-label="Таблиця, гортайте вбік"><table><tr><th>Сценарій</th><th>Ордерів</th><th>Мін. капітал</th><th>Результат</th></tr>${sx}</table></div></div>
<div class="card"><div class="row"><button class="b p" data-a="a">Додати paper-бота</button><button class="b" data-a="o">Відкрити в конструкторі</button><button class="b" data-a="f">У топові</button></div><p class="mu" style="margin-top:10px">Підбір виконано на ${hsrc()}. Кращий бектест не гарантує прибуток.</p></div>`;if(c.per>=720&&!gridOn(g))awPtGo(c,t)}
/* «Рівно N ордерів»: сума має покривати N ордерів не менших за мінімальний ордер біржі */
function awOrdFit(c){if(!(c.on>0)||!(c.amt>0))return'';const L=c.fut===0?1:c.lev||(c.ch===3?5:3),mn=minN(c)*1.05,a=c.amt*(c.sm===2?.5:1)*L,k=Math.floor(a/mn);
return k>=c.on?'':`З депозитом ${n2(c.amt,0)} USDT${L>1?' і плечем до '+L+'×':''} ${c.on} ордерів не вмістяться: кожен ордер має бути щонайменше ${n2(mn,1)} USDT (мінімум біржі). Влізе до ${Math.max(0,k)} ордерів — зменште кількість або збільште суму.`}
function awNone(c){const L=['Не знайшлося конфігурації з достатньою кількістю угод.'];if(c.rr>0)L.push(`Зі стопом, меншим за тейк у ${c.rr} рази, на цій парі не знайшлося стійкого варіанта — така стратегія ловить рідкі сильні рухи. Спробуйте «Стоп / тейк: авто», інший таймфрейм або довший період.`);
if(c.rg===2&&!c.grd)L.push('Фільтр «входи лише у флеті» відсіює багато сигналів — спробуйте «Без фільтра режиму» або довший період.');if(c.trd)L.push('Трендовий бот торгує рідко (лише на пробоях): візьміть довший період (6–12 місяців) або таймфрейм 1 год.');if(c.mt>0)L.push(`Вимога «щонайменше ${c.mt} угод на тиждень» відсіяла всі варіанти — зменште її.`);if(c.on>0)L.push(`Сітка рівно з ${c.on} ордерів не дала результату — спробуйте «Самостійно».`);L.push('Можна також збільшити період або суму (мінімальний ордер ~5 USDT).');return L.join(' ')}
/* друга пара для перевірки: дані вантажаться до підбору */
function awWith2(c,o,fn){if(!c.p2)return fn();withData(dk({...c,pair:c.p2}),o,fn,c.per+300)}
/* перевірка підібраних ботів на другій парі (параметри на ній не підбирались — увесь період поза підбором) */
function awP2(c){for(const E of AW.r){try{const g={...E.g,pair:c.p2},dep=E.dep,s=summ(bt(g,c.per,dep,0),dep);E.p2={n:s.n,pnl:s.pnl,roi:s.roi,ddp:s.ddp,liq:s.liq}}catch(e){E.p2={err:e.message}}}
AW.r.sort((a,b)=>((b.p2&&b.p2.pnl>0)-(a.p2&&a.p2.pnl>0)))}
function awRun(c){const o=$('#awr');if(!PAIRS[c.pair]||!c.ex||!listed(c.pair,c.ex))return o.innerHTML='<p class="dn">Оберіть пару зі списку, яка торгується на вибраній біржі.</p>';
if(c.dr<0&&!c.fut)return o.innerHTML='<p class="dn">Short доступний лише на Futures.</p>';
if(c.tf&&Math.floor(c.per/c.tf)<60)return o.innerHTML='<p class="dn">Для цього таймфрейму період замалий: потрібно щонайменше 60 свічок.</p>';
{const m=awOrdFit(c);if(m)return o.innerHTML='<p class="dn">'+m+'</p>'}
if(c.p2&&(c.p2===c.pair||!PAIRS[c.p2]||!listed(c.p2,c.ex)))c.p2='';
withData(dk(c),o,()=>awWith2(c,o,()=>{o.innerHTML='<p class="mu">Підбираю конфігурацію…</p>';
const done=t=>{if(!t.length)return o.innerHTML='<p class="dn">'+awNone(c)+'</p>';
AW={r:t.map(x=>({...evalC(x,c),weak:x.sc<-1e8})),c,wf:null,wfp:'',scr:t.scr||null,nev:t.nev||0};if(c.p2)awP2(c);awi=0;if(c.grd||c.trd)AW.wf={err:'Walk-forward поки рахується лише для DCA. Для гріда орієнтуйтесь на перевірку поза підбором (останні 30 % періоду) і стрес-сценарії.'};awShow(0);if(!c.grd&&!c.trd)awWF(c)},fail=e=>{o.innerHTML='<p class="dn">Помилка розрахунку: '+esc(e.message)+'</p>'};
const tok0=AW.tok={},keys=[dk(c),...(c.p2?[dk({...c,pair:c.p2})]:[])],bar=x=>{if(AW.tok!==tok0)return;o.innerHTML=`<p class="mu">${esc(x.t)}</p><div class="pbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(x.p*100)}"><i style="width:${Math.round(x.p*100)}%"></i></div>`};
/* підбір у фоновому потоці — екран не зависає; без Worker — як раніше, у головному потоці */
const bg=oxRun('pilot',{c},keys,[c.pair],bar);if(bg){bar({p:.02,t:c.trd?'Підбираю трендовий бот: канали, вихід за ATR, стоп…':c.grd?'Підбираю грід: напрями, діапазон, рівні…':'Порівнюю стратегії й таймфрейми на однакових сітках…'});
bg.then(r=>{if(AW.tok!==tok0)return;done(Object.assign(r.list,{scr:r.scr,nev:r.nev}))},e=>{if(AW.tok===tok0)fail(e)});return}
if(c.grd)return setTimeout(()=>{try{done(gridAuto(c))}catch(e){fail(e)}},30);if(c.trd)return setTimeout(()=>{try{done(trendAuto(c))}catch(e){fail(e)}},30);
if(c.nf!==-2)return setTimeout(()=>{try{done(auto(c,0))}catch(e){fail(e)}},30);
/* самостійний підбір: крок за кроком із прогресом, щоб екран не зависав */
const tok=AW.tok={},it=autoSelG(c,0),tick=()=>{if(AW.tok!==tok)return;try{const x=it.next().value;if(!x)return;if(x.done)return done(x.done);
o.innerHTML=`<p class="mu">${esc(x.t)}</p><div class="pbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(x.p*100)}"><i style="width:${Math.round(x.p*100)}%"></i></div>`;setTimeout(tick,15)}catch(e){fail(e)}};setTimeout(tick,30)}),c.per+300)}
/* налаштування Pilot з форми (pair — з поля пари або заданий) */
function awCfg(pair){let p=pair||$('#awp').value.trim().toUpperCase();if(!p.includes('/'))p+='/USDT';return{pair:p,ex:$('#awe').value,amt:+$('#awa').value||0,per:+$('#awr2').value,tf:+$('#awt').value,dr:+$('#awd').value,trend:+$('#awtr').value,nf:+$('#awnf').value,nf2:+$('#awnf2').value,sm:+$('#awrr').value>0?1:+$('#awsm').value,rv:+$('#awrv').value,fut:+$('#awm').value,lev:+$('#awl').value,grd:+$('#awgt').value===1?1:0,trd:+$('#awgt').value===2?1:0,on:+$('#awo').value,rr:+$('#awrr').value,ch:+$('#awch').value,rg:+$('#awrg').value,eo:+$('#aweo').value?undefined:0,mt:+$('#awmt').value,p2:$('#awp2').value}}
$('#awb').onclick=()=>awRun(awCfg());
$('#awr').onclick=e=>{const t=e.target.closest('button');if(!t)return;if(t.dataset.v!=null){awi=+t.dataset.v;awShow(awi);return}
const E=AW.r[awi],c=AW.c;if(t.dataset.a==='a'){withData(dk(E.g),null,()=>{mk({...E.g,_bx:bxFor(E,c.per)},c.ex);sbots();lst();go(VARIANT===2?'bots':'ov')})}else if(t.dataset.a==='f'){addFav(E,c.ex);t.textContent='Додано в топові'}else{fill(E.g,c.ex);$('#fper').value=c.per;$('#fdp').value=Math.round(c.amt||E.need);go('bd')}};
$('#awg').onclick=()=>go('aw');
/* «Скільки фільтрів додати» — лише для самостійного підбору */
const AWD=['awnf','awnf2','awsm','awrr','awo','aweo','awtr','awrv'];
const awTg=()=>{const gr=+$('#awgt').value>0;for(const id of AWD)$('#'+id).closest('label').hidden=gr;if(!gr){$('#awnf2').closest('label').hidden=+$('#awnf').value!==-2;$('#awsm').closest('label').hidden=+$('#awrr').value>0}};
for(const id of ['awnf','awrr','awgt'])$('#'+id).addEventListener('change',awTg);awTg();

/* ---------- топові боти: щонеділі перераховує Okavo Pilot ---------- */
let TOP=ld('ztop',{ts:0,at:0,list:[]}),topBusy=0;if(!TOP.v||TOP.v<5)TOP={ts:0,at:0,list:[],v:5};
const TPER=[[24,'День'],[168,'Тиждень'],[720,'Місяць'],[8760,'Рік']];
let TF=ld('ztf',{per:8760,by:'roi',dep:0,d:0,tf:0,dd:0,ex:''});
const lastSun=()=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-d.getDay());return +d};
const fmtd=t=>new Date(t).toLocaleDateString('uk-UA',{day:'2-digit',month:'2-digit'});
function pstats(g,dep){const p={};for(const[per]of TPER){const s=summ(bt(g,per,dep,0),dep);p[per]={pnl:s.pnl,roi:s.roi,n:s.n,wr:s.wr,ddp:s.ddp}}return p}
function pack(E,ex){return{ex,g:E.g,need:E.need,M:E.M,res:E.reserve,troi:E.st.roi,tdd:E.st.ddp,tn:E.st.n,fund:E.fund,liq:E.sf.liq,p:pstats(E.g,E.need)}}
function addFav(E,ex){TOP.list=[pack(E,ex),...TOP.list.filter(x=>x.g.pair!==E.g.pair||x.g.tf!==E.g.tf||x.g.d!==E.g.d||x.g.name!==E.g.name)].slice(0,40);sv('ztop',TOP);favs()}
function topJob(force){const ws=lastSun();if(topBusy||MD.mode==='init'||(!force&&TOP.ts>=ws&&TOP.m===MD.mode))return;topBusy=1;const pairs=PK.slice(0,12),res=[];let i=0,skipped=0;favs();
const step=async()=>{if(i>=pairs.length){/* рейтинг — лише за перевіркою поза підбором (останні 30% періоду), щоб не винагороджувати підгонку */
res.sort((a,b)=>((b.wf&&b.wf.v==='стабільна')-(a.wf&&a.wf.v==='стабільна'))||(b.troi+(b.tdd||0))-(a.troi+(a.tdd||0)));TOP={ts:ws,at:Date.now(),list:res.slice(0,30),v:5,m:MD.mode,skip:skipped,np:pairs.length};sv('ztop',TOP);topBusy=0;favs();seed();return}
const p=pairs[i++];$('#tops').textContent=`Okavo Pilot оновлює топ на ${hsrc()} і робить walk-forward перевірку: ${i} з ${pairs.length}…`;
try{await need(dk({pair:p,fut:1}));const ex=cx.find(e=>listed(p,e));if(ex){const c={pair:p,ex,amt:0,per:8760,tf:0,dr:0,fut:1,lev:0};
/* у фоновому потоці: головний потік вільний (боти, вкладки, прокрутка) */
const bg=oxRun('top',{c,salt:ws%997,tper:TPER},[dk(c)],[p]);if(bg){const r=await bg;if(r.wf&&(r.wf.v==='стабільна'||r.wf.v==='сумнівна'))for(const x of r.items)res.push({ex,...x,wf:r.wf});else skipped++}else{const t=auto(c,ws%997);
/* у топ потрапляють лише пари, де підбір пройшов walk-forward перевірку */
const w=wfo(c,{folds:8,ns:4}),wf=w&&{v:w.verdict,pos:w.pos,n:w.n,oos:w.oos,wfe:w.wfe};if(wf&&(wf.v==='стабільна'||wf.v==='сумнівна'))for(const o of t){const E=evalC(o,c);if(E.st.n>=5&&E.st.pnl>0&&!E.sf.liq)res.push({...pack(E,ex),wf})}else skipped++}}}catch(e){}
setTimeout(step,20)};step()}
function tfilter(){$('#tfl').innerHTML=sel('tf-per','Період',TPER,TF.per)+sel('tf-by','Сортувати за',[['roi','Дохідність, %'],['pnl','PnL, USDT'],['wr','Win rate'],['n','Кількість угод'],['dd','Найменша просадка']],TF.by)+sel('tf-dep','Депозит до',[[0,'Будь-який'],[100,'100 USDT'],[300,'300 USDT'],[500,'500 USDT'],[1000,'1 000 USDT'],[3000,'3 000 USDT']],TF.dep)+sel('tf-d','Напрямок',[[0,'Усі'],[1,'Long'],[-1,'Short']],TF.d)+sel('tf-tf','Таймфрейм',[[0,'Усі'],...TFS],TF.tf)+sel('tf-bg','Рівень',[[0,'Усі'],[1,'Для новачків']],TF.bg||0)+sel('tf-dd','Просадка до',[[0,'Будь-яка'],[5,'5%'],[10,'10%'],[20,'20%'],[35,'35%']],TF.dd)+sel('tf-ex','Біржа',[['','Усі'],...cx.map(e=>[e,e])],TF.ex);
$('#tfl').onchange=()=>{TF={per:+$('#tf-per').value,by:$('#tf-by').value,dep:+$('#tf-dep').value,d:+$('#tf-d').value,tf:+$('#tf-tf').value,dd:+$('#tf-dd').value,ex:$('#tf-ex').value,bg:+$('#tf-bg').value};sv('ztf',TF);favs()}}
/* єдиний список «Топ Боти»: готові стратегії Okavo (Supabase) + результати Okavo Pilot */
let FAVT=ld('zfavt',{}),ITEMS={};
const tkey=x=>'t:'+x.g.pair+'|'+x.g.tf+'|'+x.g.d+'|'+(x.g.name||'')+'|'+x.ex;
function topItems(){const o=[];for(const p of PRE){if(!p._p)continue;o.push({k:'p:'+p.id,src:'pre',pid:p.id,ex:p.exchange,g:{...DEF,...p.config,name:p.name},need:p._dep,res:0,troi:null,p:p._p,title:p.name,desc:p.description||'',risk:p.risk_level})}
for(const x of TOP.list)o.push({...x,k:tkey(x),src:'top',title:x.g.pair,desc:x.g.name||'Власні налаштування'});return o}
const isFav=it=>it.src==='pre'?FAVP.has(it.pid):!!FAVT[it.k];
/* «для новачків»: помірне плече, невелика просадка, стабільний win rate і достатньо угод за обраний період */
const tBeg=(g,s)=>(g.lev||1)<=3&&s.n>=10&&s.wr>=60&&s.ddp>-15;
function tcard(it,r,per){const s=it.p&&it.p[per]||{pnl:0,roi:0,n:0,wr:0,ddp:0},fv=isFav(it),g=it.g;ITEMS[it.k]=it;
const pn=TPER.find(t=>t[0]===per)[1].toLowerCase(),oos=it.troi!=null,tuned=it.src==='top'&&per===8760;
return`<div class="card tc"><div class="tch"><div><b>${r?'#'+r+' ':''}${esc(it.title)}</b><span class="mu">${it.src==='pre'?g.pair+' · ':''}${dir(g)} ${g.lev||1}× · ${tfl(g.tf)} · ${esc(it.ex)}</span></div><button class="b sm tg" data-a="f" data-k="${esc(it.k)}" aria-pressed="${fv}" aria-label="${fv?'Прибрати з обраних':'Додати в обрані'}">${fv?'★':'☆'}</button></div>
${tBeg(g,s)?'<p><span class="chip" title="Плече до 3×, просадка менша за 15 %, win rate від 60 %, щонайменше 10 угод за період">для новачків</span></p>':''}<div class="tct">${oos?`<div><span class="mu">Поза підбором</span><b class="mono ${cls(it.troi)}">${f(it.troi,0)}%</b></div>`:''}<div class="${oos?'sec':''}"><span class="mu">${tuned?'За рік із підбором':'За '+pn}</span><b class="mono ${oos?'':cls(s.roi)}">${f(s.roi,1)}%</b></div></div>
${it.wf?`<div class="tck"><span>Перевірка: ${it.wf.pos} з ${it.wf.n}, ${it.wf.v}</span><span class="wf" aria-hidden="true">${Array.from({length:it.wf.n},(_,i)=>`<i class="${i<it.wf.pos?'':'no'}"></i>`).join('')}</span></div>`:''}<div class="tck"><span>Просадка</span><b class="mono">${f(s.ddp,1)}%</b></div><div class="tck"><span>Угод · у плюсі</span><b class="mono">${s.n} · ${s.wr.toFixed(0)}%</b></div><div class="tck"><span>PnL, USDT</span><b class="mono ${cls(s.pnl)}">${f(s.pnl,0)}</b></div><div class="tck"><span>Депозит від</span><b class="mono">${n2(it.need,0)} USDT</b></div>
<details class="how"><summary>Подробиці</summary><p class="mu">${it.src==='pre'?'Okavo: ':'Okavo Pilot: '}${esc(it.desc)}${it.risk?'. Ризик '+(RISK[it.risk]||esc(it.risk)):''}${it.res?'. Страховка '+n2(it.res,0)+' USDT':''}.${tuned?' Рік включає період підбору параметрів — орієнтуйтесь на тест поза підбором.':''}${it.wf?' «Перевірка» — кроки walk-forward у плюсі.':''}</p></details>
<div class="row"><button class="b p" data-k="${esc(it.k)}" data-a="r">Запустити</button><button class="b" data-k="${esc(it.k)}" data-a="o">Відкрити</button></div></div>`}
function favs(){const all=topItems(),per=TF.per;
$('#tops').textContent=(topBusy?'':TOP.at?`Okavo Pilot: ${fmtd(TOP.at)}, наступне оновлення в неділю.${TOP.skip?` Не пройшли walk-forward: ${TOP.skip} з ${TOP.np} пар.`:''} `:'Okavo Pilot ще не рахував топ. ')+(PRE.length?`Стратегій Okavo: ${PRE.length}. `:'')+`Відсотки — бектест на ${hsrc()}, а не обіцянка прибутку.`;
const L=all.map(x=>({x,s:x.p&&x.p[per]||{pnl:0,roi:0,n:0,wr:0,ddp:0}})).filter(({x,s})=>(!TF.dep||x.need<=TF.dep)&&(!TF.d||x.g.d===TF.d)&&(!TF.tf||x.g.tf===TF.tf)&&(!TF.dd||-s.ddp<=TF.dd)&&(!TF.ex||x.ex===TF.ex)&&(!TF.bg||tBeg(x.g,s)));
L.sort((a,b)=>TF.by==='dd'?b.s.ddp-a.s.ddp:b.s[TF.by]-a.s[TF.by]);
$('#fav').innerHTML=L.length?L.slice(0,10).map(({x},r)=>tcard(x,r+1,per)).join(''):(topBusy||MD.mode==='init'?'<p class="mu">Рахую…</p>':'<p class="mu">За цим фільтром ботів немає. Змініть фільтр або натисніть «Оновити».</p>');
const F=[...all.filter(isFav),...Object.values(FAVT).filter(x=>!all.some(y=>y.k===x.k))];
$('#favp').innerHTML=F.length?F.map(x=>tcard(x,0,per)).join(''):'<p class="mu">Натисніть ☆ на картці топ-бота, щоб додати його в Обрані.</p>'}
function topClick(e){const t=e.target.closest('[data-k]');if(!t)return;const it=ITEMS[t.dataset.k];if(!it)return;const a=t.dataset.a;
if(a==='f'){if(it.src==='pre'){const on=!FAVP.has(it.pid);on?FAVP.add(it.pid):FAVP.delete(it.pid);sv('zfavp',[...FAVP]);
if(CLOUD.u&&SB){const q=on?SB.from('favorite_presets').upsert({user_id:CLOUD.u.id,preset_id:it.pid},{onConflict:'user_id,preset_id',ignoreDuplicates:true}):SB.from('favorite_presets').delete().eq('preset_id',it.pid).eq('user_id',CLOUD.u.id);q.then(r=>{if(r.error)cloudFail(r.error)})}}
else{if(FAVT[it.k])delete FAVT[it.k];else{const{k,src,title,desc,...rest}=it;FAVT[it.k]={...rest,k,src,title,desc}}sv('zfavt',FAVT)}favs();return}
if(!PAIRS[it.g.pair])return toast('Пара '+it.g.pair+' зараз недоступна');
if(a==='r'){withData(dk(it.g),null,()=>{const x=mk(it.g,it.ex);if(it.pid)x.pid=it.pid;sbots();lst();toast('Бот '+it.title+' запущено в paper-режимі')});t.textContent='Додано';setTimeout(()=>t.textContent='Запустити',1500);return}
fill(it.g,it.ex);$('#fdp').value=Math.round(it.need||1000);go('bd')}
$('#fav').onclick=topClick;$('#favp').onclick=topClick;
$('#tfb').onclick=()=>{const p=$('#tfp'),o=p.hidden;p.hidden=!o;$('#tfb').setAttribute('aria-expanded',o)};
$('#topr').onclick=()=>topJob(1);
/* демо-боти для нового відвідувача без акаунта: позначені demo, в акаунт не переносяться й у хмару не зберігаються;
   якщо в браузері вже є вхід (сесія Supabase), демо-ботів не створюємо */
const hasSess=()=>{try{return!!localStorage.getItem('sb-krmnaypaitruhqgaxkfw-auth-token')}catch(e){return false}};
function seed(){if(ld('zseed',0)||bots.length||!TOP.list.length||CLOUD.u||CLOUD.pend||hasSess())return;TOP.list.slice(0,3).forEach(x=>{mk(x.g,x.ex).demo=1});sv('zseed',1);sbots();lst()}

