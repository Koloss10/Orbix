/* ---------- Портфельний тренд (v59): перевірка на кошику монет за денними свічками ф'ючерсів ----------
   Дані — денні свічки біржі (Binance або Bybit, до ~4 років); без мережі (демо) — з годинних свічок, що вже є в браузері. */
const PTD='BTC, ETH, SOL, XRP, DOGE, ADA, LINK, AVAX, DOT, LTC, BCH, TRX, ATOM, NEAR, FIL, UNI, ETC, XLM, AAVE, BNB';
const PT={busy:0,r:null,dd:{}};
/* випуск стейблкоїнів (v63) для фільтра «без Short під час припливу»: DefiLlama напряму, резерв — збирач Okavo (public.mkt_intel) */
let STC=null;
async function stcLoad(){if(STC)return STC;try{const a=await jget('https://stablecoins.llama.fi/stablecoincharts/all');STC=a.map(x=>[+x.date*1000,Math.round(+x.totalCirculatingUSD.peggedUSD/1e6)]).filter(x=>x[1]>0);if(STC.length)return STC}catch(e){}
try{if(typeof SB!=='undefined'&&SB){const r=await SB.from('mkt_intel').select('t,v').eq('src','stable').eq('k','total').order('t',{ascending:false}).limit(1000);if(!r.error&&r.data&&r.data.length){STC=r.data.map(x=>[Date.parse(x.t),+x.v]).reverse();return STC}}}catch(e){}STC=null;return null}
async function ptDaily(p){if(PT.dd[p])return PT.dd[p];const s=sym(p);let L=null;
try{if(MD.mode!=='demo'){if(MD.fk==='by'){const j=await jget(`${MD.fbase}/v5/market/kline?category=linear&symbol=${s}&interval=D&limit=1000`);if(!j.retCode)L=(j.result.list||[]).map(r=>({t:+r[0],c:+r[4]})).reverse()}
else{const j=await jget(`${MD.fbase}/fapi/v1/klines?symbol=${s}&interval=1d&limit=1500`);L=j.map(r=>({t:+r[0],c:+r[4]}))}}}catch(e){L=null}
if(!L||L.length<80){const h=DT[p+FK]||DT[p];if(h&&h.length)L=aggC(h,24).map(x=>({t:x.t,c:x.c}))}
if(L&&L.length)L=L.slice(0,-1);PT.dd[p]=L||[];return PT.dd[p]}  /* без останньої незакритої свічки */
function ptR(){const el=$('#ptv');if(!el)return;const r=PT.r,pc=v=>(v>0?'+':'')+n2(v*100,1)+' %';
const head=`<p class="mu pfh">Як у фондів, що слідують за трендом: щодня кожна монета отримує вагу за трендом на кількох періодах, розмір — за волатильністю, увесь портфель — до цільової річної волатильності. Спокійний варіант (14, 28 і 56 днів, 15 %) за 2022–2026 роки: +14 % на рік, просадка −17 %. Далі — цифри для 7, 14, 28 і 56 днів і 25 %. На 20 монетах за 4 роки: Long/Short ≈ +83 % (Sharpe 0,7, просадка −31 %), у 2026 +34 % на ринку, що падав. Що більше монет (15–20), то стабільніше: на 6 монетах — +32 % і просадка −45 %. Фільтр стейблкоїнів: поки загальний випуск стейблкоїнів за тиждень росте (нові гроші заходять у крипту), портфель не відкриває Short — на тих самих 20 монетах +186 % замість +83 %, Sharpe 1,13.</p>
<label class="blf"><span class="mu">Монети через кому</span><input id="ptp" value="${esc(localStorage.getItem('ox_ptp')||PTD)}" autocomplete="off"></label>
<div class="row" style="gap:8px;margin:8px 0;flex-wrap:wrap"><label class="blf"><span class="mu">Напрям</span><select id="ptlo"><option value="0">Long і Short</option><option value="1">Лише Long</option></select></label>
<label class="blf"><span class="mu">Цільова волатильність за рік</span><select id="pttv"><option value=".15" selected>15 % (спокійно)</option><option value=".25">25 %</option><option value=".35">35 % (агресивно)</option></select></label>
<label class="blf"><span class="mu">Періоди тренду, днів</span><select id="pthz"><option value="14,28,56" selected>14, 28, 56 (спокійно)</option><option value="7,14,28,56">7, 14, 28, 56</option></select></label>
<label style="display:flex;align-items:center;gap:6px"><input type="checkbox" id="ptsf" ${localStorage.getItem('ox_ptsf')==='0'?'':'checked'}> Фільтр стейблкоїнів</label><button class="b p" data-pt="1" ${PT.busy?'disabled':''}>${PT.busy?'Рахую…':'Перевірити'}</button></div>`;
if(!r){el.innerHTML=head;return}if(r.err){el.innerHTML=head+`<p class="dn">${esc(r.err)}</p>`;return}
const W=Object.entries(r.w).filter(([,v])=>Math.abs(v)>.005).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
el.innerHTML=head+`<div class="k">${K('Результат',pc(r.ret),cls(r.ret))}${K('Sharpe',n2(r.sharpe,2))}${K('Найбільша просадка',pc(r.dd),'dn')}${K('Днів',r.days)}</div>
${r.sfm===-1?'<p class="dn">Дані стейблкоїнів недоступні — пораховано без фільтра.</p>':r.sfm===1?'<p class="mu">З фільтром стейблкоїнів.</p>':''}<p class="mu">По роках: ${Object.entries(r.years).map(([y,v])=>`${y}: <b class="${cls(v)}">${pc(v)}</b>`).join(' · ')}</p>
${W.length?`<h3>Позиції на сьогодні (частка депозиту)</h3><div class="rptw"><table><thead><tr><th>Монета</th><th>Напрям</th><th>Частка</th></tr></thead><tbody>${W.map(([k,v])=>`<tr><td>${esc(k.replace('/USDT',''))}</td><td class="${v>0?'up':'dn'}">${v>0?'Long':'Short'}</td><td>${n2(Math.abs(v)*100,1)} %</td></tr>`).join('')}</tbody></table></div><p class="mu pfh">Сума часток може бути більшою за 100 % — це плече (не більше 2×). Перебудова — раз на добу.</p>`:'<p class="mu">Сьогодні тренду немає — портфель у USDT.</p>'}`}
async function ptGo(){const L=[...new Set(String($('#ptp').value||'').toUpperCase().split(/[\s,;]+/).filter(Boolean).map(x=>x.includes('/')?x:x.replace(/USDT$/,'')+'/USDT'))].filter(p=>PAIRS[p]).slice(0,30);
const lo=+$('#ptlo').value,tv=+$('#pttv').value,hz=$('#pthz').value,sf=$('#ptsf').checked;try{localStorage.setItem('ox_ptp',$('#ptp').value);localStorage.setItem('ox_ptsf',sf?'1':'0')}catch(e){}
if(L.length<3){PT.r={err:'Потрібно щонайменше 3 монети зі списку пар Okavo.'};ptR();return}PT.busy=1;ptR();
try{const S={};for(const p of L){S[p]=await ptDaily(p)}const stc=sf?await stcLoad():null,r=ptRun(S,{lo,tv,hz:hz.split(',').map(Number),sf:sf&&stc?1:0,stc});if(!r.days)throw new Error('замало спільної історії (потрібно понад 70 днів)');r.sfm=sf?(stc?1:-1):0;PT.r=r}catch(e){PT.r={err:'Не вдалося: '+(e.message||e)}}
PT.busy=0;ptR();try{$('#ptlo').value=String(lo);$('#pttv').value=String(tv).replace(/^0/,'');$('#pthz').value=hz;$('#ptsf').checked=sf}catch(e){}}
document.addEventListener('click',e=>{if(e.target.closest('[data-pt]')&&!PT.busy)ptGo()});
/* Pilot (v60): порівняння підібраного бота з портфельним трендом на тих самих днях перевірки (останні 30 % періоду, яких підбір не бачив).
   Кошик — 20 монет за замовчуванням, Long і Short, 25 %; результат кешується на сесію */
let PTB=null;
async function ptBase(){if(PTB)return PTB;const L=PTD.split(/,\s*/).map(x=>x+'/USDT').filter(p=>PAIRS[p]),S={};for(const p of L)S[p]=await ptDaily(p);const stc=await stcLoad(),r=ptRun(S,{sf:stc?1:0,stc});if(!r.days)throw new Error('замало історії монет кошика');PTB=r;return r}
function awPtHtml(x){const h='<h2>Порівняння з портфельним трендом</h2>';if(!x)return h+'<p class="mu">Рахую портфельний тренд на тих самих днях перевірки…</p>';if(x.err)return h+`<p class="mu">Не вдалося порівняти: ${esc(x.err)}</p>`;
const pc=v=>(v>0?'+':'')+n2(v*100,1)+' %',better=x.p.ret*100>x.t.roi+1&&x.p.dd*100>=-Math.max(5,x.t.ddp?Math.abs(x.t.ddp):0)*1.5;
return h+`<p class="mu" style="margin-bottom:8px">Днів перевірки, яких підбір не бачив: ${x.p.days}. Портфельний тренд — 20 монет, параметри без підбору.${x.p.days<60?' Відрізок короткий — порівняння орієнтовне; для чесного висновку візьміть період 6 місяців або рік.':''}</p><div class="k">${K('Підібраний бот',f(x.t.roi,1)+'%',cls(x.t.roi))}${K('Портфельний тренд',pc(x.p.ret),cls(x.p.ret))}${K('Просадка тренду',pc(x.p.dd),'dn')}</div>
<p class="${better?'up':'mu'}" style="margin-top:8px">${better?'На цьому відрізку портфельний тренд був кращим. Його можна перевірити детальніше нижче, у блоці «Портфельний тренд».':'Підібраний бот не гірший за портфельний тренд на цьому відрізку.'}</p>`}
async function awPtGo(c,t){const el=()=>$('#awpt');if(!el())return;const t0=Date.now()-c.per*.3*3600e3;
try{const r=await ptBase(),p=ptSlice(r,t0);if(p.days<5)throw new Error('замало днів перевірки для денних даних');if(el())el().innerHTML=awPtHtml({p,t})}catch(e){if(el())el().innerHTML=awPtHtml({err:e.message||String(e)})}}
/* ---------- Бот «Портфельний тренд» на сервері (v61, таблиця pt_bots, runner/ptrend.js) ----------
   Один бот на акаунт. Створюється в режимі «лише розрахунок» (модель без ордерів); ордери на Bybit Demo — окремим перемикачем з підтвердженням.
   Сервер перебудовує портфель раз на добу після закриття денної свічки (UTC); «Закрити все» — reduceOnly за ринком і пауза. */
const PTS={b:null,ld:0,err:''};
function ptsForm(){const L=[...new Set(String(($('#ptp')||{}).value||PTD).toUpperCase().split(/[\s,;]+/).filter(Boolean).map(x=>x.includes('/')?x:x.replace(/USDT$/,'')+'/USDT'))].filter(p=>PAIRS[p]).slice(0,30);
return{pairs:L,tv:+(($('#pttv')||{}).value||.15),hz:($('#pthz')||{}).value||'14,28,56',lo:+(($('#ptlo')||{}).value||0)===1,sf:!$('#ptsf')||$('#ptsf').checked,dep:+(($('#ptdep')||{}).value||0)}}
async function ptsLoad(){if(!SB||!CLOUD.u){PTS.b=null;ptsR();return}try{const r=await SB.from('pt_bots').select('*').maybeSingle();if(r.error)throw new Error(r.error.message);PTS.b=r.data;PTS.err=''}catch(e){PTS.err=e.message}PTS.ld=1;ptsR()}
function ptsR(){const el=$('#pts');if(!el)return;const h='<h3>Бот на сервері 24/7</h3>';
if(!SB||!CLOUD.u){el.innerHTML=h+'<p class="mu">Щоб портфельний тренд працював на сервері, увійдіть в акаунт.</p>';return}
if(PTS.err){el.innerHTML=h+`<p class="dn">Не вдалося завантажити бота: ${esc(PTS.err)}</p>`;return}
const b=PTS.b;if(!b){el.innerHTML=h+`<p class="mu pfh">Бот бере монети, напрям і волатильність з форми вище. Спершу він лише рахує модель без ордерів — так видно, як він поводиться наживо. Ордери на Bybit Demo вмикаються окремо. Перебудова — раз на добу після закриття денної свічки (02:00–02:05 за Києвом).</p>
<label class="blf"><span class="mu">Сума для портфеля, USDT (без плеча)</span><input id="ptdep" type="number" min="50" step="10" value="1000" inputmode="decimal"></label>
<div class="row" style="margin-top:8px"><button class="b p" data-pts="new">Створити бота (лише розрахунок)</button></div>`;return}
const st=b.state||{},pc=v=>(v>0?'+':'')+n2(v*100,1)+' %',W=Object.entries(st.w||{}).filter(([,v])=>Math.abs(v)>.005).sort((a,c)=>Math.abs(c[1])-Math.abs(a[1]));
const ERR={keys:'немає ключа Bybit Demo з правом торгівлі',order:'перебудову не завершено — сервер повторить',history:'замало історії монет',server:'помилка сервера'};
el.innerHTML=h+`<div class="k">${K('Стан',b.status==='running'?'Працює':'Пауза',b.status==='running'?'up':'')}${K('Режим',b.live?'Ордери на Bybit Demo':'Лише розрахунок')}${K('Модель',st.eq?pc(st.eq-1):'—',cls((st.eq||1)-1))}${K('Сума',n2(+b.dep,0)+' USDT')}</div>
<p class="mu">Монет: ${(b.pairs||[]).length} · ${b.lo?'лише Long':'Long і Short'} · волатильність ${n2(b.tv*100,0)} % · періоди ${String(b.hz||'7,14,28,56').replace(/,/g,', ')} днів${b.sf===false?'':' · фільтр стейблкоїнів'} · перебудова: ${st.day?new Date(st.day+864e5).toLocaleDateString('uk-UA'):'ще не було'}${st.err?` · <b class="dn">${esc(ERR[st.err]||st.err)}</b>`:''}${b.cmd?' · <b>закриваю позиції…</b>':''}</p>
${W.length?`<p class="mu">Частки зараз: ${W.slice(0,8).map(([k,v])=>`<b class="${v>0?'up':'dn'}">${esc(k.replace('/USDT',''))} ${v>0?'L':'S'} ${n2(Math.abs(v)*100,0)} %</b>`).join(' · ')}${W.length>8?' …':''}</p>`:''}
${(st.ev||[]).length?`<details><summary class="mu">Журнал бота</summary>${st.ev.slice(0,8).map(e=>`<p class="mu" style="margin:4px 0">${tm(e.t)} — ${esc(e.m)}</p>`).join('')}</details>`:''}
<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button class="b sm" data-pts="tog">${b.status==='running'?'Пауза':'Запустити'}</button><button class="b sm ${b.live?'':'p'}" data-pts="live">${b.live?'Вимкнути ордери':'Увімкнути ордери на Bybit Demo'}</button><button class="b sm" data-pts="upd">Взяти налаштування з форми</button><button class="b sm" data-pts="close">Закрити все</button><button class="b sm" data-pts="del">Видалити</button></div>
<p class="mu pfh">Пауза зупиняє перебудову, позиції лишаються. «Закрити все» закриває позиції бота за ринком і ставить на паузу. Монети, на яких уже торгує інший ваш бот на Bybit Demo, портфель не чіпає.</p>`}
async function ptsAct(a){const b=PTS.b;try{let r;
if(a==='new'){const f=ptsForm();if(f.pairs.length<3)return toast('Потрібно щонайменше 3 монети зі списку пар Okavo.');if(!(f.dep>=50))return toast('Сума — щонайменше 50 USDT.');
r=await SB.from('pt_bots').insert({pairs:f.pairs,dep:f.dep,tv:f.tv,hz:f.hz,lo:f.lo,sf:f.sf,live:false})}
else if(!b)return;
else if(a==='tog')r=await SB.from('pt_bots').update({status:b.status==='running'?'paused':'running'}).eq('id',b.id);
else if(a==='live'){if(!b.live&&!confirm(`Увімкнути ордери на Bybit Demo?\n\nЩодня після закриття денної свічки сервер виставлятиме ринкові ордери на ${(b.pairs||[]).length} монетах (сума ${n2(+b.dep,0)} USDT, плече до 2× на портфель, на кожній монеті ставиться плече 3×). Потрібен ключ Bybit Demo з правом торгівлі.`))return;
r=await SB.from('pt_bots').update({live:!b.live}).eq('id',b.id)}
else if(a==='upd'){const f=ptsForm();if(f.pairs.length<3)return toast('Потрібно щонайменше 3 монети.');if(!confirm(`Оновити бота: ${f.pairs.length} монет, ${f.lo?'лише Long':'Long і Short'}, волатильність ${n2(f.tv*100,0)} %, періоди ${f.hz.replace(/,/g,', ')} днів, фільтр стейблкоїнів ${f.sf?'увімкнено':'вимкнено'}? Монети, прибрані з кошика, закриються на наступній перебудові.`))return;
r=await SB.from('pt_bots').update({pairs:f.pairs,tv:f.tv,hz:f.hz,lo:f.lo,sf:f.sf}).eq('id',b.id)}
else if(a==='close'){if(!confirm(b.live?'Закрити всі позиції портфельного бота на Bybit Demo за ринком і поставити його на паузу?':'Зупинити бота (позицій на біржі в нього немає)?'))return;r=await SB.from('pt_bots').update({cmd:'close'}).eq('id',b.id)}
else if(a==='del'){if(!confirm(Object.keys((b.state||{}).w||{}).length&&b.live?'У бота можуть бути позиції на Bybit Demo. Видалення їх НЕ закриває — спершу натисніть «Закрити все». Видалити все одно?':'Видалити портфельного бота?'))return;r=await SB.from('pt_bots').delete().eq('id',b.id)}
if(r&&r.error)throw new Error(r.error.message);toast(a==='close'?'Команду надіслано: сервер закриє позиції під час найближчого запуску (до 5 хв).':a==='new'?'Бота створено. Перший розрахунок — під час найближчого запуску сервера.':'Готово.');ptsLoad()}
catch(e){toast('Не вдалося: '+e.message)}}
document.addEventListener('click',e=>{const t=e.target.closest('[data-pts]');if(t)ptsAct(t.dataset.pts)});
