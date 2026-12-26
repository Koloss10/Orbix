/* ---------- Ручна торгівля зі стакану (v54): Bybit Demo або Binance Testnet (v73), лише поки відкритий екран «Стакан» ----------
   ПК: лівий клік по ціні — лімітка (нижче ціни — купівля, вище — продаж), правий — протилежна сторона, клік по своєму ордеру — зняти;
   клавіші B / S — ринком, C — зняти мої ордери, X — закрити позицію, R — переворот, T / L і клік — тейк / стоп позиції, N — трейлінг, Shift + клік — стоп-заявка, пробіл — центр, стрілки — прокрутка, + / − — стиснення, 1–5 — робочий обсяг.
   Телефон: торкнулися ціни — знизу панель «Купити / Продати лімітом». Логіка сторони й TP/SL — 07-ob-ladder.js, перевірки — на сервері (exchange). */
const MN_DEF={v:[50,100,250,500,1000],vi:1,tr:0.5,lev:5,tp:0,sl:0};
function mnLoad(){let j={};try{j=JSON.parse(localStorage.getItem('ox_mn')||'{}')||{}}catch(e){}const cl=(x,lo,hi,d)=>{x=+x;return Number.isFinite(x)?Math.min(hi,Math.max(lo,x)):d};
/* старий формат — 3 обсяги: решта береться з типових */
const v=MN_DEF.v.map((d,i)=>cl(Array.isArray(j.v)?j.v[i]:d,5,5000,d));
return{v,vi:Math.round(cl(j.vi,0,MN_DEF.v.length-1,1)),lev:Math.round(cl(j.lev,1,20,5)),tp:cl(j.tp,0,20,0),sl:cl(j.sl,0,20,0),tr:cl(j.tr,0.05,20,0.5)}}
const MN={on:0,arm:0,md:'',c:mnLoad(),st:{},busy:0,msg:'',tm:null,ok:0,rr:0,lot:(()=>{try{return lotStore(localStorage.getItem('ox_lot'))}catch(e){return{}}})()};
/* стан пари на біржі: позиція й відкриті ордери (окремо для кожної пари — панелей може бути кілька) */
/* біржа ручної торгівлі: стакан завжди показує Bybit, а Binance Testnet — окремий тестовий ринок зі своєю ціною */
const MN_EX={bybit:'Bybit Demo',binance:'Binance Testnet'};let mnX=(()=>{try{return localStorage.getItem('ox_mnx')==='binance'?'binance':'bybit'}catch(e){return'bybit'}})();
const mnBn=()=>mnX==='binance',mnXN=()=>MN_EX[mnX];
function mnExSet(x){if(MN.on||MN.busy||!MN_EX[x])return;mnX=x;try{localStorage.setItem('ox_mnx',x)}catch(e){}MN.arm=0;MN.st={};MN.msg='';mnR(1);mnSheet()}
/* ціна тестового ринку відносно стакану, % (null — ще невідомо) */
const mnGap=()=>{const m=mnS().mark,v=(PQ.V||{}).mid;return mnBn()&&m>0&&v>0?(m/v-1)*100:null};
const mnS=(pair=PQ.pair)=>MN.st[pair]||{pos:null,ord:[],stp:[]};
const mnSave=()=>{try{localStorage.setItem('ox_mn',JSON.stringify(MN.c))}catch(e){}};
const mnVol=()=>+MN.c.v[MN.c.vi]||MN_DEF.v[1];
/* обсяг у монетах («лоти», 07-ob-lots.js): вмикається для кожної пари окремо; правила біржі — xRules (кеш на добу) */
const mnLot=(pair=PQ.pair)=>MN.lot[pair]||null,mnLotOn=()=>!!(mnLot()&&mnLot().on);
const mnCoin=()=>PQ.pair.split('/')[0],mnRule=()=>((MD.xflt||{})[mnX]||{})[sym(PQ.pair)]||null;
const mnLotSave=()=>{try{localStorage.setItem('ox_lot',JSON.stringify(MN.lot))}catch(e){}};
/* робочий обсяг за ціною px: {body — що піде на сервер, t — підпис} або {error} */
function mnAmt(px){if(!mnLotOn())return{body:{notional:mnVol()},t:mnVol()+' USDT'};
const r=lotCheck(mnLot().v[MN.c.vi],px,mnRule());return r.error?r:{body:{qty:r.qty,notional:r.usd},t:`${lotFmt(r.qty)} ${mnCoin()} (≈ ${n2(r.usd,2)} USDT)`}}
async function mnLotSet(on){const px=(PQ.V||{}).mid,pair=PQ.pair;if(on){MN.msg='Завантажую правила біржі…';mnR();await xRules(mnX);if(PQ.pair!==pair)return;const F=mnRule(),was=mnLot();
if(!F||!(px>0)){MN.msg=F?'Чекаю на ціну — спробуйте ще раз.':'Не вдалося завантажити правила біржі для цієї пари. Обсяг лишився в USDT.';mnR();return}
MN.lot={...MN.lot,[pair]:{on:1,v:was&&was.v.some(x=>x>0)?was.v:lotFrom(MN.c.v,px,F)}};MN.msg=`Обсяг — у ${mnCoin()}. Крок біржі ${lotFmt(F.step)}, мінімум ${lotFmt(lotMin(px,F))}.`}
else{MN.lot={...MN.lot,[pair]:{...lotSan(mnLot()),on:0}};MN.msg='Обсяг — в USDT.'}mnLotSave();mnR(1);mnSheet()}
/* чому зараз не можна торгувати вручну ('' — можна) */
function mnBlock(){if(typeof CLOUD==='undefined'||!CLOUD.u)return`Увійдіть в акаунт і підключіть ${mnXN()} (Профіль → Демо-торгівля).`;
if(typeof SCB!=='undefined'&&SCB.on)return'Спершу зупиніть скальп-бот: ручні ордери й бот на одній парі змішаються.';
if(typeof bots!=='undefined'&&bots.some(x=>x.srv&&x.g.pair===PQ.pair))return'На цій парі працює ваш серверний бот — оберіть іншу пару, щоб угоди не змішались.';return''}
/* помилки сервера — людською мовою */
function mnErr(m){const s=String(m||'');const M=[['price further than 10%','Ціна далі ніж 10 % від ринку — оберіть ближчу.'],['tp/sl on wrong side of market','Стоп чи тейк уже по інший бік ринку — для беззбитку позиція має бути в плюсі.'],
['tp/sl on wrong side','Тейк чи стоп з неправильного боку від ціни входу.'],['tp/sl further','Тейк чи стоп задалеко від ціни.'],['order too small','Замало для біржі: '+s.replace(/.*min\s*/,'мінімум ')],['no position','Позиції немає.'],
['symbol not on testnet',`Цієї пари немає на ${mnXN()}.`],['keys not configured',`Спершу збережіть ключі ${mnXN()}: Профіль → Демо-торгівля.`],['protection lost','Старий стоп чи тейк знято, а новий біржа не прийняла — позиція без захисту. Поставте його ще раз.'],['immediately trigger','Ціна біржі вже за цим рівнем — оберіть інший.'],['trailing 0.1%','На Binance трейлінг — від 0,1 % до 20 %.'],['Unknown error','Біржа перевантажена, ордер міг пройти. Перевірте список ордерів і позицію, перш ніж повторювати.'],['position exists','На парі вже є позиція — ринковий вхід із TP/SL не додаю, щоб не змішати.']];for(const [k,v] of M)if(s.includes(k))return v;return s}
async function mnCall(body,ok){if(MN.busy)return null;const b=mnBlock();if(b){MN.msg=b;mnR();return null}MN.busy=1;MN.msg='Надсилаю…';mnR();
try{const r=await scCall({exchange:mnX,symbol:sym(PQ.pair),...body});MN.msg=ok?ok(r):'Готово';return r}catch(e){MN.msg='Помилка: '+mnErr(e.message);return null}finally{MN.busy=0;await mnPoll(1);mnR()}}
/* стан пари на біржі: позиція й усі відкриті ордери */
async function mnPoll(force,q=PQ){if(!MN.on||!q||(!force&&(MN.busy||CUR!=='ob'||document.hidden)))return;try{const r=await scCall({exchange:mnX,action:'mstate',symbol:sym(q.pair)});MN.st[q.pair]={pos:r.position||null,ord:r.orders||[],stp:r.stops||[],mark:+r.mark||0};MN.ok=Date.now()}catch(e){MN.msg='Не вдалося оновити стан: '+mnErr(e.message)}if(!force)mnR()}
/* кожні 2 с — активна панель і по черзі ще одна з решти */
function mnTick(){mnPoll(0);const L=obPs().filter(q=>q!==PQ);if(L.length){MN.rr=(MN.rr+1)%L.length;mnPoll(0,L[MN.rr])}}
function mnSet(on){clearInterval(MN.tm);MN.tm=null;MN.on=on?1:0;MN.arm=0;MN.st={};for(const q of obPs())q.pin=null;if(on){MN.msg='Увімкнено. Клік по ціні ставить лімітку.';mnPoll(1).then(mnR);MN.tm=setInterval(mnTick,2000)}else MN.msg='Вимкнено. Ордери й позиція на біржі лишаються як є.';mnSheet();mnR()}
/* дії */
function mnSay(t){MN.msg=t;mnR();if(obMob())toast(t)}
function mnLimit(side,p){const V=PQ.V;if(!MN.on||!V||!V.mid||!side)return;const px=mnRound(p,PQ.tk),pl=mnS().pos||mnBn()?{tp:0,sl:0}:mnPlan(side,px,MN.c.tp,MN.c.sl,PQ.tk),cr=mnCross(side,px,V),am=mnAmt(px);if(am.error)return mnSay(am.error);
return mnCall({action:'mlimit',side,price:px,...am.body,leverage:MN.c.lev,tp:pl.tp,sl:pl.sl},()=>`${side==='BUY'?'Купівля':'Продаж'} лімітом ${n2(px,obDg(px))} на ${am.t}${cr?' — ціна за спредом, виконається одразу як ринкова':''}${pl.tp||pl.sl?` · TP ${pl.tp?n2(pl.tp,obDg(pl.tp)):'—'}, SL ${pl.sl?n2(pl.sl,obDg(pl.sl)):'—'}`:''}`)}
function mnMarket(side){if(!MN.on)return;const pr=!mnS().pos&&MN.c.tp>0&&MN.c.sl>0,am=mnAmt((PQ.V||{}).mid);if(am.error)return mnSay(am.error);
return mnCall({action:'order',mn:1,side,...am.body,leverage:MN.c.lev,...(pr?{tpPct:MN.c.tp/100,slPct:MN.c.sl/100}:{})},r=>`${side==='BUY'?'Купівля':'Продаж'} ринком на ${am.t}${r&&r.order&&r.order.price?' за '+n2(+r.order.price,obDg(+r.order.price)):''}${pr?' з TP і SL на біржі':''}`)}
const mnCancel=id=>MN.on&&mnCall({action:'mcancel',id},()=>'Ордер знято');
const mnCancelAll=()=>MN.on&&mnCall({action:'mcancel',all:true},r=>`Знято моїх ордерів: ${r&&r.cancelled||0}`);
const mnClose=()=>MN.on&&mnCall({action:'close',mn:1},r=>r&&r.closed?'Позицію закрито ринком':'Позиції не було');
function mnBE(){const p=mnS().pos;if(!MN.on||!p){MN.msg='Позиції немає.';mnR();return}return mnCall({action:'mstop',tp:+p.tp||0,sl:+p.entry},()=>`Стоп перенесено в беззбиток: ${n2(+p.entry,obDg(+p.entry))}`)}
/* режим тейку чи стопу: наступний клік по ціні ставить тейк (tp) або стоп (sl) позиції */
function mnMode(m){if(!MN.on)return;if(!mnS().pos){MN.md='';MN.msg='Позиції немає — тейк чи стоп ставити нема до чого.';mnR();return}
MN.md=MN.md===m?'':m;MN.msg=MN.md?`Режим ${m==='tp'?'тейку':'стопу'}: клацніть ціну в стакані (Esc — скасувати).`:'Режим скасовано.';mnR()}
function mnStopAt(p,m=MN.md){MN.md='';const V=PQ.V||{},r=mnStopPick(m,mnRound(p,PQ.tk),mnS().pos,V.mid);if(r.error){MN.msg=r.error;mnR();return}
return mnCall({action:'mstop',tp:r.tp,sl:r.sl},()=>`${m==='tp'?'Тейк':'Стоп'} позиції: ${n2(m==='tp'?r.tp:r.sl,obDg(p))}`)}
/* стоп-заявка за ціною: ринковий вхід, коли ціна дійде (вище ринку — купівля, нижче — продаж) */
function mnTrig(p){const V=PQ.V||{},side=mnTrigSide(p,V);if(!MN.on||!side){MN.msg='Стоп-заявка — вище або нижче поточної ціни.';mnR();return}const px=mnRound(p,PQ.tk),am=mnAmt(px);if(am.error)return mnSay(am.error);
return mnCall({action:'mtrig',side,price:px,...am.body,leverage:MN.c.lev},()=>`Стоп-заявка: ${side==='BUY'?'купівля':'продаж'} ринком від ${n2(px,obDg(px))} на ${am.t}`)}
/* трейлінг позиції: увімкнути на заданий % або вимкнути; тейк і стоп лишаються */
function mnTrail(){const p=mnS().pos,r=mnTrailPlan(p,(PQ.V||{}).mid,MN.c.tr,PQ.tk);if(!MN.on)return;if(r.error){MN.msg=r.error;mnR();return}
return mnCall({action:'mstop',tp:+p.tp||0,sl:+p.sl||0,ts:r.ts},()=>r.ts?`Трейлінг увімкнено: ${n2(r.ts,obDg(r.ts))} від найкращої ціни`:'Трейлінг вимкнено')}
/* переворот: закрити ринком, потім відкрити протилежну на той самий обсяг */
async function mnReverse(){if(!MN.on)return;const pl=mnRevPlan(mnS().pos);if(!pl){MN.msg='Позиції немає — перевертати нічого.';mnR();return}
const r=await mnCall({action:'close',mn:1},x=>x&&x.closed?'Позицію закрито, відкриваю протилежну…':'Позиції не було');if(!r||!r.closed)return;
return mnCall({action:'order',mn:1,side:pl.side,notional:pl.notional,qty:pl.qty,leverage:MN.c.lev},()=>`Переворот: ${pl.side==='BUY'?'Long':'Short'} на ${n2(pl.notional,2)} USDT`)}
/* мітки на драбині: позиція, її TP/SL, відкриті ордери (свої можна зняти кліком) */
function mnMarks(){if(!MN.on)return[];const M=[],S=mnS(),p=S.pos;
if(p){const L=p.amt>0;M.push({p:+p.entry,t:(L?'Long ':'Short ')+obQ(Math.abs(p.amt)),c:L?'up':'dn',ps:1});if(+p.tp)M.push({p:+p.tp,t:'TP',c:'up'});if(+p.sl)M.push({p:+p.sl,t:'SL',c:'dn'})}
for(const o of S.stp||[]){const b=String(o.side).toLowerCase()==='buy',mine=!String(o.link||'').startsWith('ox');M.push({p:+o.trig,t:'STP '+(b?'B ':'S ')+obQ(o.qty)+(mine?' ×':''),c:b?'up':'dn',oid:mine?String(o.id):''})}
for(const o of S.ord){const b=String(o.side).toLowerCase()==='buy',mine=!String(o.link||'').startsWith('ox');M.push({p:+o.price,t:(b?'B ':'S ')+obQ(o.qty)+(mine?' ×':''),c:b?'up':'dn',oid:mine?String(o.id):''})}return M}
/* картка «Ручна торгівля» */
/* f — перемалювати навіть під час введення в поле (після завершення введення) */
function mnR(f){const el=$('#mnv');if(!el)return;const ae=document.activeElement;if(!f&&ae&&ae.dataset&&ae.dataset.mnc&&el.contains(ae))return;const c=MN.c,b=mnBlock(),S=mnS(),p=S.pos,fine=obFine(),dis=MN.busy?' disabled':'';
const lo=mnLotOn(),L=lo?mnLot().v:c.v,cn=esc(mnCoin()),F=mnRule(),mid=(PQ.V||{}).mid||0;if(lo&&!F&&Date.now()-(MN.xr||0)>3e4){MN.xr=Date.now();xRules(mnX).then(()=>{if(mnRule())mnR()})}
const vb=L.map((v,i)=>`<button class="b sm${i===c.vi?' p':''}" data-mnv="${i}" aria-pressed="${i===c.vi}">${i+1}: ${lo?(v?lotFmt(v):'—')+' '+cn:n2(v,0)+' $'}</button>`).join('');
const am=lo&&mid?mnAmt(mid):null,un=`<span class="obst" role="group" aria-label="Одиниці обсягу"><button class="b sm${lo?'':' p'}" data-mnl="0" aria-pressed="${!lo}">USDT</button><button class="b sm${lo?' p':''}" data-mnl="1" aria-pressed="${lo}">${cn}</button></span>`;
const pos=p?(()=>{const L=p.amt>0,pn=+p.pnl||0;return`<p>Позиція: <b class="${L?'up':'dn'}">${L?'Long':'Short'} ${obQ(Math.abs(p.amt))}</b> від ${n2(+p.entry,obDg(+p.entry))} · PnL <b class="${pn>=0?'up':'dn'}">${pn>=0?'+':''}${n2(pn,2)} USDT</b> · TP ${+p.tp?n2(+p.tp,obDg(+p.tp)):'—'} · SL ${+p.sl?n2(+p.sl,obDg(+p.sl)):'—'}</p>`})():'<p class="mu">Позиції на цій парі немає.</p>';
const ord=S.ord.length?`<ul class="pfl">${S.ord.map(o=>{const mine=!String(o.link||'').startsWith('ox');return`<li><b class="${String(o.side).toLowerCase()==='buy'?'up':'dn'}">${esc(String(o.side))}</b> ${obQ(o.qty)} за ${n2(+o.price,obDg(+o.price))}${o.reduceOnly?' <span class="mu">(закриття)</span>':''} ${mine?`<button class="b sm" data-mnx="${esc(String(o.id))}"${dis}>Зняти</button>`:'<span class="mu">ордер бота</span>'}</li>`}).join('')}</ul>`:'';
const stp=(S.stp||[]).length?`<ul class="pfl">${S.stp.map(o=>{const mine=!String(o.link||'').startsWith('ox');return`<li>Стоп-заявка <b class="${String(o.side).toLowerCase()==='buy'?'up':'dn'}">${esc(String(o.side))}</b> ${obQ(o.qty)} від ${n2(+o.trig,obDg(+o.trig))} ${mine?`<button class="b sm" data-mnx="${esc(String(o.id))}"${dis}>Зняти</button>`:'<span class="mu">ордер бота</span>'}</li>`}).join('')}</ul>`:'';
el.innerHTML=`<p>Пара: <b>${esc(PQ.pair)}</b>${obPs().length>1?' <span class="mu">— стакан, по якому ви клацнули останнім</span>':''}</p><p class="mu pfh">${fine?'Лівий клік по ціні — лімітка: нижче ціни купівля, вище — продаж. Правий клік — протилежна сторона. Клік по своєму ордеру (×) — зняти. Shift + клік — стоп-заявка (вище ціни купівля, нижче — продаж). Клавіші: B / S — ринком, C — зняти мої ордери, X — закрити позицію, R — переворот, T / L і клік — тейк / стоп позиції, N — трейлінг, A — сигнальний рівень, Esc — скасувати режим, пробіл — центр, стрілки — прокрутка, + / − — крок, 1–5 — обсяг.':'Торкніться ціни в стакані — знизу з\'явиться панель «Купити / Продати лімітом». Кнопки нижче — ринком.'} Лише віртуальні кошти.</p>
<div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0"><span class="mu">Біржа:</span><span class="obst" role="group" aria-label="Біржа ручної торгівлі">${Object.entries(MN_EX).map(([k,t])=>`<button class="b sm${k===mnX?' p':''}" data-mnex="${k}" aria-pressed="${k===mnX}"${MN.on||MN.busy?' disabled':''}>${t}</button>`).join('')}</span>${MN.on?'<span class="mu">Щоб змінити, вимкніть ручну торгівлю.</span>':''}</div>
${mnBn()?`<p class="mu">Стакан і графік показують ціни Bybit, а Binance Testnet — окремий тестовий ринок${(g=>g==null?', його ціна може відрізнятись':`: зараз ${n2(mnS().mark,obDg(mnS().mark))}, ${g>=0?'+':''}${n2(g,2)} % від стакану`)(mnGap())}. ${c.tp>0||c.sl>0?'Тейк і стоп з полів нижче діють лише для входу ринком і лише коли задано обидва; ':'Тейк і стоп '}до лімітки чи стоп-заявки Binance їх не прикріплює — поставте після виконання (T / L).</p>`:''}
<div class="row" style="gap:6px;flex-wrap:wrap;margin:6px 0"><span class="mu">Робочий обсяг (з плечем):</span>${un}${vb}</div>${lo?`<p class="${am&&am.error?'dn':'mu'}">${am?am.error?esc(am.error):'Обраний обсяг: '+esc(am.t)+(F?`. Крок біржі ${lotFmt(F.step)} ${cn}, мінімум ${lotFmt(lotMin(mid,F))} ${cn}.`:''):'Чекаю на ціну…'}</p>`:''}
<div class="scg">${L.map((v,i)=>`<label class="blf"><span class="mu">Обсяг ${i+1}, ${lo?cn:'USDT'}</span><input type="number" min="${lo?0:5}"${lo?'':' max="5000"'} step="any" inputmode="decimal" data-mnc="v${i}" value="${v}"></label>`).join('')}
<label class="blf"><span class="mu">Плече</span><input type="number" min="1" max="20" step="1" data-mnc="lev" value="${c.lev}"></label>
<label class="blf"><span class="mu">Тейк до нового входу, % (0 — без)</span><input type="number" min="0" max="20" step="any" data-mnc="tp" value="${c.tp}"></label>
<label class="blf"><span class="mu">Стоп до нового входу, % (0 — без)</span><input type="number" min="0" max="20" step="any" data-mnc="sl" value="${c.sl}"></label>
<label class="blf"><span class="mu">Трейлінг (N), % від ціни</span><input type="number" min="0.05" max="20" step="any" data-mnc="tr" value="${c.tr}"></label></div>
${b?`<p class="dn">${esc(b)}</p>`:''}
<div class="row" style="gap:8px;flex-wrap:wrap;margin:8px 0">${MN.on?`<button class="b sm up" data-mna="buy"${dis}>Купити ринком</button><button class="b sm dn" data-mna="sell"${dis}>Продати ринком</button><button class="b sm" data-mna="cancel"${dis}>Зняти мої ордери</button><button class="b sm" data-mna="be"${dis||(!p?' disabled':'')}>Стоп у беззбиток</button><button class="b sm" data-mna="rev"${dis||(!p?' disabled':'')}>Переворот (R)</button><button class="b sm${MN.md==='tp'?' p':''}" data-mna="tp" aria-pressed="${MN.md==='tp'}"${dis||(!p?' disabled':'')}>Тейк кліком (T)</button><button class="b sm${MN.md==='sl'?' p':''}" data-mna="sl" aria-pressed="${MN.md==='sl'}"${dis||(!p?' disabled':'')}>Стоп кліком (L)</button><button class="b sm${p&&+p.ts>0?' p':''}" data-mna="trail" aria-pressed="${!!(p&&+p.ts>0)}"${dis||(!p?' disabled':'')}>${p&&+p.ts>0?'Вимкнути трейлінг (N)':'Трейлінг (N)'}</button><button class="b sm d" data-mna="close"${dis||(!p?' disabled':'')}>Закрити позицію</button><button class="b sm" data-mna="off">Вимкнути</button>`
:`<button class="b sm p" data-mna="on"${b?' disabled':''}>${MN.arm?'Так, увімкнути на '+mnXN():'Увімкнути ручну торгівлю'}</button>`}</div>
${MN.arm&&!MN.on?'<p class="mu">Натисніть ще раз, щоб підтвердити: кліки по стакану почнуть ставити ордери на '+mnXN()+'.</p>':''}
${MN.on?pos+ord+stp:''}${MN.msg?`<p class="mu" aria-live="polite">${esc(MN.msg)}</p>`:''}`}
/* панель для телефону: ціна, лінійка, «Купити / Продати лімітом» */
function mnSheet(){const el=$('#obsh');if(!el)return;const pin=PQ.pin,V=PQ.V;if(!pin||!V||!V.mid){el.hidden=true;el.innerHTML='';return}
const p=pin.p,r=ldRuler(p,V)*100,sd=mnSide(p,V),b=mnBlock();el.hidden=false;
el.innerHTML=`<div class="obshi" role="dialog" aria-label="Ордер за ціною ${n2(p,obDg(p))}"><p><b>${n2(p,obDg(p))}</b> <span class="mu">· ${r>0?'+':''}${n2(r,3)} % від спреду · обсяг ${esc((a=>a.error||a.t)(mnAmt(p)))}</span></p>
${!MN.on?`<p class="mu">${b?esc(b):'Щоб ставити ордери, увімкніть «Ручну торгівлю» під стаканом.'}</p>`:''}
<div class="row" style="gap:8px;flex-wrap:wrap">${MN.on?`<button class="b up${sd==='BUY'?' p':''}" data-mns="BUY">Купити лімітом</button><button class="b dn${sd==='SELL'?' p':''}" data-mns="SELL">Продати лімітом</button>`:''}${MN.on&&mnS().pos?'<button class="b up" data-mns="tp">Тейк сюди</button><button class="b dn" data-mns="sl">Стоп сюди</button>':''}${MN.on?'<button class="b" data-mns="trig">Стоп-заявка</button>':''}<button class="b" data-mns="sig">🔔 Сигнал</button><button class="b" data-mns="x">Скасувати</button></div>
${MN.on?`<p class="mu">${mnCross('BUY',p,V)?'Купівля за цією ціною виконається одразу як ринкова.':mnCross('SELL',p,V)?'Продаж за цією ціною виконається одразу як ринковий.':'Лімітка чекатиме, поки ціна дійде.'}</p>`:''}</div>`}
/* ---------- вказівник: клік, правий клік, перетягування мишею, наведення ---------- */
let mnPd=null;
const mnPan=r=>{const pe=r&&r.closest('.obpn');return pe?obFind(pe.dataset.pi):null};
const mnRowAt=t=>t&&t.closest?t.closest('.olad .lr[data-p]'):null;
document.addEventListener('pointerdown',e=>{const r=mnRowAt(e.target);if(!r){mnPd=null;return}const k=e.target.closest('.mk[data-oid]');
mnPd={p:+r.dataset.p,oid:k&&k.dataset.oid||'',x:e.clientX,y:e.clientY,y0:e.clientY,b:e.button,m:e.pointerType==='mouse',sh:e.shiftKey,drag:0}});
document.addEventListener('pointermove',e=>{const r=mnRowAt(e.target);if(e.pointerType==='mouse'){const q=r?mnPan(r):null;for(const x of obPs()){const hv=x===q?+r.dataset.p:0;if(hv!==x.hv){x.hv=hv;obRu(x)}}}
if(mnPd&&mnPd.m&&e.buttons===1){const d=e.clientY-mnPd.y;if(Math.abs(d)>=18){mnPd.drag=1;mnPd.y=e.clientY;obScroll(Math.round(d/18))}}});
document.addEventListener('pointerup',e=>{const d=mnPd;mnPd=null;if(!d||d.drag||Math.hypot(e.clientX-d.x,e.clientY-d.y0)>5)return;
if(SG.md&&d.b===0)return sgAt(d.p);
if(!d.m){PQ.pin={p:d.p};MN.pt=Date.now();obRu();mnSheet();return}
if(MN.on&&MN.md&&d.b===0)return mnStopAt(d.p);if(MN.on&&d.sh&&d.b===0&&!d.oid)return mnTrig(d.p);if(d.oid&&d.b===0)return mnCancel(d.oid);if(!MN.on){PQ.pin={p:d.p};obRu();return}
const s=mnSide(d.p,PQ.V||{});if(!s)return;mnLimit(d.b===2?(s==='BUY'?'SELL':'BUY'):s,d.p)});
document.addEventListener('contextmenu',e=>{if(mnRowAt(e.target))e.preventDefault()});
/* колесо прокручує драбину своєї панелі (обробник не пасивний — підключається один раз до кожної .olad) */
function obBind(){for(const el of document.querySelectorAll('.olad')){if(el.dataset.bd)continue;el.dataset.bd='1';el.addEventListener('wheel',e=>{e.preventDefault();obAct(mnPan(el));obScroll(e.deltaY<0?3:-3)},{passive:false})}}
/* гарячі клавіші — лише на екрані «Стакан» і не під час введення в поля */
document.addEventListener('keydown',e=>{if(typeof CUR==='undefined'||CUR!=='ob'||e.ctrlKey||e.metaKey||e.altKey)return;const t=e.target,tg=t&&t.tagName;if(tg==='INPUT'||tg==='SELECT'||tg==='TEXTAREA'||(t&&t.isContentEditable))return;
const k=e.code,A={ArrowUp:()=>obScroll(1),ArrowDown:()=>obScroll(-1),PageUp:()=>obScroll(10),PageDown:()=>obScroll(-10),Space:()=>{PQ.free=0;PQ.ci=0;obR()},Equal:()=>obZoom(1),NumpadAdd:()=>obZoom(1),Minus:()=>obZoom(-1),NumpadSubtract:()=>obZoom(-1),
Digit1:()=>mnPick(0),Digit2:()=>mnPick(1),Digit3:()=>mnPick(2),Digit4:()=>mnPick(3),Digit5:()=>mnPick(4),KeyB:()=>mnMarket('BUY'),KeyS:()=>mnMarket('SELL'),KeyC:()=>mnCancelAll(),KeyX:()=>mnClose(),KeyR:()=>mnReverse(),KeyT:()=>mnMode('tp'),KeyL:()=>mnMode('sl'),KeyN:()=>mnTrail(),KeyA:()=>{if(PQ.hv)sgAt(PQ.hv)},Escape:()=>{PQ.pin=null;if(SG.md){SG.md=0;obTbR()}if(MN.md){MN.md='';MN.msg='Режим скасовано.';mnR()}mnSheet();obRu()}};
const f=A[k];if(!f)return;if(/^Key[BSCXRTLN]$/.test(k)&&!MN.on)return;e.preventDefault();f()});
function mnPick(i){MN.c.vi=i;mnSave();mnR();mnSheet()}
/* поля й кнопки картки */
document.addEventListener('input',e=>{const k=e.target.dataset&&e.target.dataset.mnc;if(!k)return;const v=+e.target.value;if(!Number.isFinite(v))return;
if(k[0]==='v'&&mnLotOn()){const i=+k.slice(1),o=mnLot();if(v>0){MN.lot={...MN.lot,[PQ.pair]:{...o,v:o.v.map((x,j)=>j===i?v:x)}};mnLotSave()}return}
if(k[0]==='v'){const i=+k.slice(1);if(v>=5&&v<=5000)MN.c.v[i]=v}else if(k==='lev'){if(v>=1&&v<=20)MN.c.lev=Math.round(v)}else if(v>=0&&v<=20)MN.c[k]=v;mnSave()});
document.addEventListener('change',e=>{const k=e.target.dataset&&e.target.dataset.mnc;if(!k)return;/* обсяг у монетах — вниз до кроку біржі */
if(k[0]==='v'&&mnLotOn()&&mnRule()){const o=mnLot();MN.lot={...MN.lot,[PQ.pair]:{...o,v:o.v.map(x=>lotFloor(x,mnRule().step))}};mnLotSave()}mnR(1);mnSheet()});
document.addEventListener('click',e=>{const t=e.target.closest('[data-mnex],[data-mna],[data-mnv],[data-mnx],[data-mns],[data-mnl]');if(!t)return;const d=t.dataset;if(d.mnex)return mnExSet(d.mnex);
if(d.mnv!=null)return mnPick(+d.mnv);if(d.mnl!=null)return mnLotSet(+d.mnl);if(d.mnx)return mnCancel(d.mnx);
if(d.mns){if(Date.now()-(MN.pt||0)<450)return;/* клік, що браузер шле слідом за дотиком, не має натиснути кнопку панелі */const p=PQ.pin&&PQ.pin.p;PQ.pin=null;mnSheet();obRu();if(p&&(d.mns==='tp'||d.mns==='sl'))return mnStopAt(p,d.mns);if(p&&d.mns==='trig')return mnTrig(p);if(p&&d.mns==='sig')return sgAt(p);if(d.mns!=='x'&&p)mnLimit(d.mns,p);return}
const a=d.mna;if(a==='on'){if(mnBlock())return mnR();if(!MN.arm){MN.arm=1;mnR();setTimeout(()=>{if(MN.arm&&!MN.on){MN.arm=0;mnR()}},8000);return}mnSet(1)}
else if(a==='off')mnSet(0);else if(a==='buy')mnMarket('BUY');else if(a==='sell')mnMarket('SELL');else if(a==='cancel')mnCancelAll();else if(a==='close')mnClose();else if(a==='be')mnBE();else if(a==='rev')mnReverse();else if(a==='tp'||a==='sl')mnMode(a);else if(a==='trail')mnTrail()});
