/* ---------- Боти на сервері 24/7 ----------
   Бот із позначкою «Сервер 24/7» (config._srv) торгує на сервері: Edge Function `runner` кожні 5 хвилин
   проганяє той самий рушій і зберігає стан у bot_state, події — у bot_events. Браузер лише показує цей стан
   і не дублює угод та сповіщень такого бота. */
let SRV={busy:0,seen:new Set(),t:null};
/* чи веде сервер угоди цього бота на демо-біржі */
const srvLive=x=>!!(x.srv&&x.tn&&x.g.fut&&x.rid&&CLOUD.u&&SB);
/* зняти лімітні ордери пари й закрити позицію бота на демо-біржі (видалення, зупинка, повернення в браузер) */
async function srvFlat(x){const ex=x.srvEx||'bybit',nm=ex==='bybit'?'Bybit Demo':'Binance Testnet';try{const r=await SB.functions.invoke('exchange',{body:{exchange:ex,action:'flat',symbol:sym(x.g.pair),...(x.rid?{botId:x.rid}:{})}});let d=r.data;if(r.error){try{d=await r.error.context.json()}catch(e){}throw new Error(d&&d.error||r.error.message)}
FEED.unshift({t:now(),m:nm+': '+x.g.pair+' — '+(d&&d.closed?'позицію закрито, ордери знято':'позиції не було, ордери знято')})}catch(e){FEED.unshift({t:now(),m:nm+': не вдалося закрити '+x.g.pair+' — '+e.message+'. Перевірте позицію на біржі вручну.'});toast('Не вдалося закрити позицію '+x.g.pair+' на біржі: '+e.message)}sv('zfeed',FEED);feedR()}
const FLATQ=p=>'Закрити також позицію та лімітні ордери '+p+' на демо-біржі?\n\nОК — закрити зараз.\nСкасувати — лишити: позиція залишиться на біржі зі своїм стопом, сервер нею більше не керуватиме.';
function srvToggle(x){if(x.srv&&psOn(x.g))return toast('Бот на кілька пар працює лише на сервері. Щоб зупинити його, поставте на паузу.');if(!CLOUD.u)return toast('Увійдіть в акаунт, щоб запустити бота на сервері.');if(!x.rid){cloudQ();return toast('Зачекайте кілька секунд: бот ще синхронізується з хмарою.')}
if(!x.srv&&x.b.pos&&!confirm('У бота '+x.g.pair+' зараз відкрита позиція в браузері. Сервер почне з нуля — ця позиція (і її копія на демо-біржі, якщо увімкнено «Тестнет») далі не супроводжуватиметься. Перенести бота на сервер?'))return;
if(x.srv&&srvLive(x)&&confirm(FLATQ(x.g.pair)))srvFlat(x);
x.srv=!x.srv;if(x.srv)x.srvEx=TN.ex||'bybit';else{x.srvSt=0;x.srvAt=null}sbots();lst();
toast(x.srv?'Бот '+x.g.pair+' переходить на сервер (до 5 хвилин). Сервер торгує з цього моменту, навіть коли застосунок закритий.'+(x.tn?rkWarn(x):''):'Бот '+x.g.pair+' знову працює лише в браузері.')}
async function srvLoad(){if(!SB||!CLOUD.u||SRV.busy)return;const L=bots.filter(x=>x.srv&&x.rid);if(!L.length)return;SRV.busy=1;try{
const ids=L.map(x=>x.rid),s=await SB.from('bot_state').select('bot_id,state,updated_at').in('bot_id',ids);
if(!s.error)for(const r of s.data||[]){const x=L.find(y=>y.rid===r.bot_id),st=r.state||{};if(!x||!st.b)continue;try{await psSync(x,st)}catch(e){continue}
const b=mkBot(x.g);b.pos=st.b.pos||null;if(st.b.gs)b.gs=st.b.gs;if(st.b.gn)b.gn=st.b.gn;b.lc=st.b.lc||0;x.srvGq=st.fl&&st.fl.gq||null;b.tr=Array.isArray(st.b.tr)?st.b.tr:[];b.cd=st.b.cd||0;b.cum=st.b.cum||0;b.nd=st.b.nd!=null?st.b.nd:b.tr.length;b.hs=st.b.hs?1:0;b.wp=st.b.wp?1:0;x.b=b;x.pk=st.pk||0;x.dd=st.dd||0;x.lt=st.lt||x.lt;x.srvSt=1;x.srvAt=Date.parse(r.updated_at);x.srvMis=st.fl&&st.fl.mis||null;x.srvRl=st.fl&&st.fl.rl||null;x.srvXs=st.xs;x.srvXe=st.xe||null;x.srvXr=st.xr||null;x.srvPend=Array.isArray(st.pend)?st.pend.length:0;x.srvSa=!!(st.fl&&st.fl.sa);x.srvSad=!!(st.fl&&st.fl.sad);x.srvTrd=!!(st.fl&&st.fl.trd);x.srvTrw=!!(st.fl&&st.fl.trw);x.srvMc=!!(st.fl&&st.fl.mc)}
const e=await SB.from('bot_events').select('id,bot_id,level,message,created_at').in('bot_id',ids).order('created_at',{ascending:false}).limit(30);
if(!e.error){let add=0;for(const r of (e.data||[]).slice().reverse()){if(SRV.seen.has(r.id))continue;SRV.seen.add(r.id);FEED.unshift({t:new Date(r.created_at).toLocaleTimeString('uk-UA',{hour:'2-digit',minute:'2-digit'}),m:'☁ '+r.message});add++}
if(add){FEED=FEED.slice(0,60);sv('zfeed',FEED);feedR()}}
lst();upd();if(CUR==='mon')monR()}catch(er){}finally{SRV.busy=0}}
/* статус «Помилка»: свіжа помилка біржі (state.xe, до години) або тривожна розбіжність з біржею (fl.mis.on);
   кнопка «Перезапустити угоду» — команда resync (runner/commands.js) */
const ERR_TTL=36e5;
const srvErr=x=>{if(!x.srv||!x.on||!x.srvSt)return null;const e=x.srvXe;if(e&&e.m&&Date.now()-e.at<ERR_TTL)return{t:'Помилка біржі: '+e.m,at:e.at,xe:1};
const m=x.srvMis;return m&&m.on&&m.t?{t:'Розбіжність з біржею: '+m.t}:null};
const errLine=x=>{const e=srvErr(x);if(!e)return'';
return`${e.xe?`<p class="dn" style="margin:0">⚠ ${esc(e.t)} · ${ago(e.at)}</p>`:''}<div class="ac"><button class="b sm p" data-a="cmd" data-k="resync" data-id="${x.id}">${x.b.pos?'Перезапустити угоду':'Скинути помилку'}</button><button class="b sm" data-a="mon" data-id="${x.id}">Деталі</button></div>`};
const srvMisL=x=>{const m=x.srvMis;if(!x.tn||!m||!m.t||(m.k!=='xc'&&!m.on))return'';return`<p class="${m.k==='xc'?'mu':'dn'}" style="margin:0">${m.k==='xc'?'ℹ':'⚠'} Звірка з біржею: ${esc(m.t)}${m.k==='orphan'?' — перевірте позицію в Bybit Demo':''}</p>`};
const srvRlL=x=>x.srv&&x.tn&&x.srvRl&&x.srvRl.t?`<p class="dn" style="margin:0">⏸ Нові угоди призупинено лімітом ризику: ${esc(x.srvRl.t)}</p>`:'';
const srvSaL=x=>x.srv&&x.srvSa?x.srvSad?`<p class="dn" style="margin:0">⏸ Бот відстає від бектесту — сервер призупинив нові угоди${x.b.pos?', поточну доведе до кінця':''}. Перевірте його в Pilot або «⋯» → «Відновити нові угоди».</p>`:`<p class="dn" style="margin:0">⏸ Пауза до кінця угоди: нових угод бот не відкриватиме${x.b.pos?', поточну доведе до кінця':''}. Відновити — «⋯» → «Відновити нові угоди».</p>`:'';
/* пробний запуск (v62): до кінця періоду угоди лише в моделі; далі сервер вмикає ордери, якщо бот не відстає від бектесту */
const trialOn=x=>!!(x.srv&&x.tn&&x.g._tr&&!x.srvTrd);
const srvTrL=x=>trialOn(x)?`<p class="mu" style="margin:0">🧪 Пробний запуск${Date.now()<x.g._tr?' до '+new Date(x.g._tr).toLocaleDateString('uk-UA'):''}: угоди лише в моделі, без ордерів на біржі${x.srvTrw?' — бот відстає від бектесту, ордери не ввімкнено':'. Потім сервер увімкне ордери, якщо бот не гірший за бектест'}.</p>`:'';
const srvLine=x=>x.srv?srvTrL(x)+srvMisL(x)+srvRlL(x)+srvSaL(x)+(x.srvMc?`<p class="mu" style="margin:0">⏳ Угода закривається за ринком…</p>`:'')+(x.srvSt&&x.srvAt?'':`<p class="mu" style="margin:0">☁ Сервер підхопить бота протягом 5 хвилин</p>`):'';
/* коротка позначка в шапці картки; повний опис — у підказці */
const srvTag=x=>x.srv?` · <span title="${esc('Працює на сервері 24/7'+(x.srvAt?', оновлено '+tm(x.srvAt):'')+(x.tn?((x.srvEx||'bybit')==='bybit'?'. Угоди на Bybit Demo: докупівлі, TP і SL стоять на самій біржі':'. Угоди дублюються на Binance Testnet (TP/SL — з сервера після закриття свічки)'):''))}">☁ 24/7</span>`:'';

/* ---------- Моніторинг серверних ботів ----------
   Для кожного бота «Сервер 24/7»: коли сервер востаннє його обробляв, позиція моделі, стан на демо-біржі
   (знімок state.xs, який сервер зберігає після звірки: позиція, SL/TP/трейлінг, лімітні ордери бота),
   помилка біржі (state.xe), розбіжність (fl.mis) і помилки/попередження за 24 год із журналу bot_events. */
const MON={ev:{},at:0,busy:0},STALE=12*60e3;
const ago=ts=>{if(!ts)return'—';const m=Math.round((Date.now()-ts)/60e3);return m<1?'щойно':m<60?m+' хв тому':m<1440?Math.floor(m/60)+' год '+(m%60)+' хв тому':Math.floor(m/1440)+' дн тому'};
async function monEv(){const L=bots.filter(x=>x.srv&&x.rid);if(!SB||!CLOUD.u||!L.length||MON.busy)return;MON.busy=1;try{
const r=await SB.from('bot_events').select('bot_id,level,message,created_at').in('bot_id',L.map(x=>x.rid)).in('level',['error','warn']).gte('created_at',new Date(Date.now()-864e5).toISOString()).order('created_at',{ascending:false}).limit(500);
if(!r.error){const E={};for(const e of r.data||[]){if(e.level==='warn'&&/Stop-Loss/.test(e.message))continue;const o=E[e.bot_id]||(E[e.bot_id]={err:0,warn:0,last:null});o[e.level==='error'?'err':'warn']++;if(!o.last)o.last=e}MON.ev=E;MON.at=Date.now()}}catch(e){}finally{MON.busy=0}}
const ROW=(a,b,k='')=>`<div class="tr"><span>${a}</span><span class="mono ${k}" style="text-align:right">${b}</span></div>`;
function monBot(x){const on=x.on,st=on&&x.srvAt&&Date.now()-x.srvAt>STALE,p=x.b.pos,s=x.srvXs,ev=MON.ev[x.rid]||{err:0,warn:0,last:null},m=x.srvMis,exn=(x.srvEx||'bybit')==='bybit'?'Bybit Demo':'Binance Testnet';
let srv=!x.srvSt?'ще не підхопив (до 5 хв)':on?ago(x.srvAt):'на паузі · '+ago(x.srvAt);
const mdl=p?`${dir(x.g)} ${+p.q.toPrecision(6)} за ${px(p.cost/p.q)} · ордерів ${p.n}/${x.g.orders}${p.t1?' · TP1 зафіксовано':''}`:'позиції немає';
let exl,exk='';if(!x.tn)exl='угоди не дублюються (лише модель)';else if(exn!=='Bybit Demo')exl='стан позиції показується лише для Bybit Demo';else if(s===undefined)exl='даних ще немає — з\'являться після наступного запуску';else if(!s)exl='позиції немає';
else{exl=`${s.amt>0?'Long':'Short'} ${Math.abs(s.amt)} за ${px(s.entry)} · SL ${s.sl?px(s.sl):'<span class="dn">немає</span>'}${s.ts?' · трейлінг '+px(s.ts):s.tp?' · TP '+px(s.tp):''} · докупівель ${s.ord}`;if(!s.sl)exk='dn'}
const bad=st||x.srvXe||(m&&m.on)||ev.err;
/* Demo проти моделі: закриття на біржі (PnL за даними Bybit) і угоди моделі з того самого моменту; прослизання входу (+ — гірше за модель) */
/* обидві сторони рахуються від першого входу, записаного в облік: угода, відкрита раніше, не потрапляє ні в біржу, ні в модель */
let cmp='';const xr=x.srvXr;if(xr&&x.tn){const s0=xr.en.length?xr.en[0].t:null;if(s0==null)cmp=ROW('Demo проти моделі','облік почнеться з наступного входу');else{
const W=tfMs(x.g.tf||1),mt=x.b.tr.filter(t=>t.f&&t.f[0]&&t.f[0].t+W>=s0),xl=xr.l.filter(r=>r.t>=s0),mpl=mt.reduce((a,t)=>a+t.pnl,0),xpl=xl.reduce((a,t)=>a+t.pnl,0),sl=xr.en.map(e=>(e.d||x.g.d||1)*(e.x-e.m)/e.m*100),sa=sl.reduce((a,v)=>a+v,0)/sl.length;
const d0=new Date(s0).toLocaleString('uk-UA',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
cmp=ROW(`PnL на Demo з ${d0}`,`<span class="${cls(xpl)}">${f(xpl)}</span> · закриттів: ${xl.length}`)+ROW(`PnL моделі з ${d0}`,`<span class="${cls(mpl)}">${f(mpl)}</span> · угод: ${mt.length}`)+ROW('Прослизання входу',`${f(sa,3)}&nbsp;% · входів: ${sl.length}`,sa>.1?'dn':'')}}
return`<div class="bc ${bad?'off':'on'}" style="${bad?'--st:var(--dn);opacity:1':''}"><div class="bh"><b>${psName(x)}</b><span class="mu">${dir(x.g)} · ${tfl(x.g.tf)} · ${x.g.lev}× · ${x.tn?exn:'без біржі'}</span><span class="st" style="margin-left:auto">${bad?'Увага':on?'Працює':'Пауза'}</span></div>
${ROW('Сервер',srv,st?'dn':'')}${st?`<p class="dn" style="margin:0">Сервер не обробляв бота понад 12 хв — перевірте розклад (orbix-runner).</p>`:''}
${ROW('Модель бота',mdl)}${ROW(x.tn?exn:'Біржа',exl,exk)}
${cmp}${x.srvPend?ROW('Черга дій для біржі',x.srvPend+' (сервер повторить)','dn'):''}
${x.srvXe?ROW('Помилка біржі',esc(x.srvXe.m)+' · '+ago(x.srvXe.at),'dn'):''}
${m&&m.t&&(m.on||m.k==='xc')?ROW('Звірка',(m.k==='xc'?'ℹ ':'⚠ ')+esc(m.t),m.on?'dn':''):on&&x.tn&&s!==undefined&&!x.srvXe&&!x.srvPend?ROW('Звірка','модель і біржа збігаються','up'):''}
${x.tn&&x.srvRl&&x.srvRl.t?ROW('Ліміт ризику','⏸ нові угоди призупинено: '+esc(x.srvRl.t),'dn'):''}
<button class="ghost sm" data-mbt="${x.rid}" style="margin:6px 0">Факт проти бектесту</button><div class="mbt"></div>${ROW('За 24 год',ev.err||ev.warn?`помилок ${ev.err}, попереджень ${ev.warn}`:'без помилок',ev.err?'dn':'')}${ev.last?`<p class="mu" style="margin:0">Останнє: ${esc(ev.last.message)} · ${ago(Date.parse(ev.last.created_at))}</p>`:''}</div>`}
/* «Факт проти бектесту»: угоди моделі на сервері (з першого входу) проти бектесту тих самих налаштувань за той самий період.
   Розбіжність — не обов'язково помилка: паузи, ліміти ризику, ручні команди, зміна налаштувань і пропуски запусків рушій сервера враховує, бектест — ні. */
function btFact(x,R){const tr=x.b.tr.filter(t=>t.f&&t.f[0]);if(!tr.length)return null;const s0=tr[0].f[0].t,W=tfMs(x.g.tf||1),bt=R.b.tr.filter(t=>t.f&&t.f[0]&&t.f[0].t>=s0-W/2);
const sum=a=>a.reduce((v,t)=>v+t.pnl,0),same=tr.filter(t=>bt.some(u=>Math.abs(u.f[0].t-t.f[0].t)<=W&&(!u.pr||!t.pr||u.pr===t.pr))).length;
return{s0,n:tr.length,pnl:sum(tr),w:tr.filter(t=>t.pnl>0).length,bn:bt.length,bpnl:sum(bt),bw:bt.filter(t=>t.pnl>0).length,same,match:tr.length?same/Math.max(tr.length,bt.length):0}}
function monBt(x,el){if(!x.b.tr.length){el.innerHTML='<p class="mu" style="margin:0">Закритих угод ще немає — порівнювати поки нічого.</p>';return}
const s0=x.b.tr.find(t=>t.f&&t.f[0]).f[0].t,per=Math.ceil((Date.now()-s0)/36e5)+Math.ceil(x.g.tf||1)*2,g={...x.g};
(psOn(g)?(_k,_e,fn)=>{el.innerHTML='<p class="mu" style="margin:0">Завантажую історію пар…</p>';psNeed(g,per).then(fn)}:withData)(dk(g),el,()=>{try{const R=psOn(g)?runMulti(g,psOf(g),per):bt(g,per,undefined,1),r=btFact(x,R);if(!r)return el.innerHTML='<p class="mu" style="margin:0">Немає даних для порівняння.</p>';
const d0=new Date(r.s0).toLocaleDateString('uk-UA',{day:'2-digit',month:'2-digit'}),ok=r.match>=.7&&Math.abs(r.pnl-r.bpnl)<=Math.max(5,Math.abs(r.bpnl)*.3);
el.innerHTML=ROW(`Сервер з ${d0}`,`угод ${r.n} · у плюсі ${r.w} · <span class="${cls(r.pnl)}">${f(r.pnl)}</span>`)+ROW('Бектест того ж періоду',`угод ${r.bn} · у плюсі ${r.bw} · <span class="${cls(r.bpnl)}">${f(r.bpnl)}</span>`)+ROW('Збіг входів',`${Math.round(r.match*100)} % (${r.same} з ${Math.max(r.n,r.bn)})`,ok?'up':'dn')+
`<p class="mu" style="margin:0">${ok?'Сервер торгує так само, як бектест.':'Є розбіжність. Можливі причини: паузи бота, ліміти ризику, ручні команди, зміна налаштувань після запуску, пропущені запуски сервера. Якщо нічого з цього не було — напишіть у «Відгук».'}</p>`}catch(e){el.innerHTML='<p class="dn" style="margin:0">Не вдалося порахувати: '+esc(e.message)+'</p>'}})}
async function monR(load){const el=$('#mon');if(!el)return;
if(!CLOUD.u){el.innerHTML='<div class="card"><h2>Моніторинг</h2><p class="mu">Увійдіть в акаунт (Профіль), щоб бачити ботів, які працюють на сервері 24/7.</p></div>';return}
const L=bots.filter(x=>x.srv&&x.rid);
if(load){if(Date.now()-MON.at>60e3)await monEv();if(!SRV.busy)srvLoad()}
if(!L.length){el.innerHTML='<div class="card"><h2>Моніторинг</h2><p class="mu">На сервері 24/7 ще немає ботів. Увімкніть «Сервер 24/7» на картці бота.</p></div>';return}
const run=L.filter(x=>x.on),last=Math.max(0,...run.map(x=>x.srvAt||0)),late=last&&Date.now()-last>STALE,
pos=L.filter(x=>x.srvXs).length,alarm=L.filter(x=>(x.on&&x.srvAt&&Date.now()-x.srvAt>STALE)||x.srvXe||(x.srvMis&&x.srvMis.on)).length,errs=L.reduce((a,x)=>a+((MON.ev[x.rid]||{}).err||0),0);
el.innerHTML=`<div class="k">${K('Ботів на сервері',`${run.length} <span class="mu">/ ${L.length}</span>`)}${K('Останній запуск сервера',run.length?ago(last):'—',late?'dn':'')}${K('Позицій на біржі',pos)}${K('Тривоги',alarm,alarm?'dn':'up')}${K('Помилок за 24 год',errs,errs?'dn':'')}</div>
<div class="card" style="margin-top:12px"><div class="bh"><h2 style="margin:0">Сервер 24/7 і біржа</h2><button class="b sm" id="monr" style="margin-left:auto">Оновити</button></div>
<p class="mu" style="margin-top:6px">Сервер обробляє ботів кожні 5 хвилин. Стан біржі — знімок після останньої звірки сервера. Боти, що працюють лише в браузері, тут не показані. «PnL на Demo» — закриті угоди на Bybit Demo (PnL за даними біржі, з її комісіями) поруч із «PnL моделі» — угодами моделі бота тієї ж логіки, що й у бектесті, обидва від першого входу після ввімкнення обліку; прослизання входу — наскільки ціна входу на біржі гірша (+) чи краща (−) за ціну закриття свічки в моделі.${late?' <span class="dn">Сервер не запускався понад 12 хв.</span>':''}</p>
${[...L].sort((a,b)=>(b.on-a.on)||a.g.pair.localeCompare(b.g.pair)).map(monBot).join('')}</div>`;
$('#monr').onclick=()=>{MON.at=0;monR(1)};
for(const b of document.querySelectorAll('#v-mon [data-mbt]'))b.onclick=()=>{const x=L.find(y=>y.rid===b.dataset.mbt);if(x)monBt(x,b.nextElementSibling)}}
setInterval(()=>{if(document.hidden)return;srvLoad();if(CUR==='mon'&&Date.now()-MON.at>60e3)monEv().then(()=>monR())},60000);

/* ---------- Ручні команди серверного бота (меню «⋯» на картці) ----------
   Браузер лише записує команду в public.bot_commands; сервер (runner) виконує її за кілька секунд
   у тому ж порядку, що й сигнали: спершу стан, потім біржа. Знімаються лише ордери цього бота. */
const CMDQ={
  close:p=>`Закрити угоду ${p} за ринком зараз?\n\nСервер зніме лімітні докупівлі бота й закриє позицію ринковим ордером. Після цього бот, як завжди, шукатиме новий вхід.`,
  cancel:p=>`Скасувати угоду ${p}?\n\nБот перестане її вести: зніме свої лімітні докупівлі, а позиція ЛИШИТЬСЯ на біржі — закрийте її вручну на біржі. Нова угода бота на цій парі додалася б до неї, тож краще закрити позицію до наступного входу.`,
  stop_after:p=>`Пауза до кінця угоди ${p}?\n\nПоточну угоду бот доведе до кінця (TP, SL, докупівлі), а нових не відкриватиме, доки ви не натиснете «Відновити нові угоди».`,
  resume:null,
  resync:p=>`Перезапустити угоду ${p}?\n\nСервер перевірить біржу, поставить відсутні лімітні ордери бота, оновить TP/SL і скине помилку. Позиція й угода лишаються як є.`,
  add:null,
  go:null,
  adopt:p=>`Підхопити позицію ${p} з Bybit Demo?\n\nЯкщо на біржі вже є позиція цієї пари в напрямку бота, сервер візьме її під керування: середня ціна й кількість — як на біржі, далі сітка докупівель, TP і SL бота. Якщо позиції немає — нічого не станеться.`};
const CMDN={close:'Закрити за ринком',cancel:'Скасувати угоду',stop_after:'Пауза до кінця угоди',resume:'Відновити нові угоди',add:'Докупити зараз',resync:'Перезапустити угоду',go:'Почати угоду зараз',adopt:'Підхопити позицію з біржі'};
function srvCmdBtns(x){if(!x.srv||!x.rid||!x.on||!x.srvSt||!CLOUD.u||gridOn(x.g))return'';const p=x.b&&x.b.pos,B=(k,c='')=>`<button class="b sm ${c}" data-a="cmd" data-k="${k}" data-id="${x.id}">${CMDN[k]}</button>`;
return(p?'':B('go','p')+(x.srvEx!=='binance'&&!psOn(x.g)?B('adopt'):''))+(psOn(x.g)?'':`<button class="b sm" data-a="tv" data-id="${x.id}">TradingView</button>`)+(p&&!p.t1?B('add'):'')+(p?B('close','d')+B('cancel'):'')+(x.srvSa?B('resume','p'):B('stop_after'))}
/* сигнали TradingView (v55): адреса вебхука з токеном бота (токен показується лише один раз; у базі — його SHA-256) */
const TVURL=t=>`https://krmnaypaitruhqgaxkfw.supabase.co/functions/v1/tv-hook?t=${t}`;
async function tvOpen(x){if(!SB||!CLOUD.u||!x.rid)return;let info=null;try{const r=await SB.rpc('tv_token_info',{p_bot:x.rid});info=r.data&&r.data[0]||null}catch(e){}
const d=x.g.d,ex=d>0?'buy — відкрити Long, sell або close — закрити':d<0?'sell — відкрити Short, buy або close — закрити':'buy — Long, sell — Short, close — закрити';
const m=info?`Сигнали TradingView для ${x.g.pair} увімкнено${info.last_at?` · останній: ${info.last_act} о ${new Date(info.last_at).toLocaleString('uk-UA')}`:''}.\n\nСтворити нову адресу (стара перестане працювати)? «Скасувати» — залишити як є.`:`Увімкнути сигнали TradingView для ${x.g.pair}?\n\nOkavo дасть адресу вебхука для сповіщення TradingView. Текст сповіщення: ${ex}. Бот виконує сигнал як кнопку на картці: ліміти ризику діють, не частіше раз на 10 с. Вебхуки є лише в платних тарифах TradingView.`;
if(!confirm(m))return;try{const r=await SB.rpc('tv_token_new',{p_bot:x.rid});if(r.error)throw r.error;const u=TVURL(r.data);try{await navigator.clipboard.writeText(u)}catch(e){}
prompt(`Адреса вебхука (скопійовано; показується лише зараз — збережіть її в сповіщенні TradingView → Сповіщення → Webhook URL).\nТекст сповіщення: ${ex}.`,u)}catch(e){toast('Не вдалося: '+(e.message||e))}}
/* «Почати угоду зараз»: Long/Short — підтвердження; нейтральний — вибір напряму (1 / −1) */
function goAsk(x){if(x.g.d)return confirm(`Почати угоду ${x.g.pair} ${x.g.d>0?'Long':'Short'} зараз, не чекаючи сигналу?\n\nСервер відкриє угоду на найближчій закритій свічці (протягом кількох хвилин) з усіма налаштуваннями бота: сітка, TP, SL. Ліміти ризику діють.`)?0:null;
const v=prompt(`Почати угоду ${x.g.pair} зараз, не чекаючи сигналу.\n\nНапрям: L — Long, S — Short`,'L');if(v==null)return null;const t=String(v).trim().toUpperCase();if(t!=='L'&&t!=='S'){toast('Введіть L або S.');return null}return t==='S'?-1:1}
/* «Докупити зараз»: сума маржі (USDT); з плечем позиція зросте на суму × плече */
function addAsk(x){const L=x.g.lev||1,v=prompt(`Докупити ${x.g.pair} зараз за ринком.\n\nСума маржі, USDT${L>1?` (з плечем ${L}× позиція зросте на суму × ${L})`:''}:`,String(x.g.base||10));if(v==null)return null;
const n=+String(v).replace(',','.').trim();if(!(n>0&&n<=1e6)){toast('Сума має бути числом від 0 до 1 000 000 USDT.');return null}
return confirm(`Докупити ${x.g.pair} на ${n} USDT маржі${L>1?` (${+(n*L).toFixed(2)} USDT з плечем)`:''} ринковим ордером?\n\nЛімітні докупівлі бота лишаються на своїх місцях, TP і SL перерахуються від нової середньої ціни.`)?n:null}
async function srvCmd(x,k){if(!CMDN[k]||!SB||!CLOUD.u||!x.rid)return;if(CMDQ[k]&&!confirm(CMDQ[k](x.g.pair)))return;const n=k==='add'?addAsk(x):k==='go'?goAsk(x):null;if((k==='add'||k==='go')&&n==null)return;
try{const r=await SB.from('bot_commands').insert(k==='add'||(k==='go'&&n)?{bot_id:x.rid,kind:k,amount:n}:{bot_id:x.rid,kind:k}).select('id').single();
if(r.error){if(r.error.code==='23505')return toast('Попередня команда для '+x.g.pair+' ще виконується — зачекайте кілька секунд.');throw new Error(r.error.message)}
toast(CMDN[k]+': команду надіслано на сервер ('+x.g.pair+'). Виконання — за кілька секунд.');srvCmdWait(x,r.data.id,0)}
catch(e){toast('Не вдалося надіслати команду: '+e.message)}}
/* дочекатися результату команди (до ~2 хв) і показати його */
async function srvCmdWait(x,id,n){await new Promise(r=>setTimeout(r,n?10000:6000));try{const r=await SB.from('bot_commands').select('status,result').eq('id',id).single();
if(!r.error&&r.data&&r.data.status!=='new'){toast(x.g.pair+': '+(r.data.status==='done'?'✓ ':'Не виконано: ')+(r.data.result||'готово'));srvLoad();return}}catch(e){}
if(n<12)srvCmdWait(x,id,n+1);else toast(x.g.pair+': сервер ще не виконав команду — він підхопить її під час найближчого запуску (до 5 хв).')}
