/* ---------- Екран «Стакан» (v51): живий стакан Bybit, стіни, стрічка угод, дельта ----------
   Публічний WebSocket Bybit (без ключів, лише читання): orderbook.50 і publicTrade пари, ф'ючерси USDT (linear).
   Підключення лише поки екран відкритий; перерисовка не частіше 4 разів на секунду. Логіка — 06-orderbook.js. */
const OB={ws:null,pair:localStorage.getItem('ox_obp')||'BTC/USDT',B:obNew(),T:[],TL:[],D:dnNew(),tk:0,s:obsLoad(),st:'',tm:null,ping:null,rt:0,at:0,wk:5};
const obDg=p=>p>=1000?1:p>=10?2:p>=1?4:6;
const obVol=v=>v>=1e6?n2(v/1e6,2)+' млн':v>=1e4?n2(v/1e3,1)+' тис':n2(v,v>=100?0:v>=1?2:4);
function obStop(leave){if(leave&&typeof SCB!=='undefined'&&SCB.on)scStop('Зупинено: вихід з екрана «Стакан» (відкриту позицію закриють TP або SL на біржі)');clearInterval(OB.tm);clearInterval(OB.ping);OB.tm=OB.ping=null;clearTimeout(OB.rc);if(OB.ws){OB.ws.onclose=null;try{OB.ws.close()}catch(e){}}OB.ws=null}
function obStart(){obStop();OB.B=obNew();OB.T=[];OB.TL=[];OB.D=dnNew();OB.tk=0;OB.st='Підключаюсь до Bybit…';const s=sym(OB.pair);let ws;
try{ws=new WebSocket('wss://stream.bybit.com/v5/public/linear')}catch(e){OB.st='Не вдалося підключитись: '+e.message;obR();return}OB.ws=ws;
ws.onopen=()=>{OB.rt=0;OB.st='';ws.send(JSON.stringify({op:'subscribe',args:['orderbook.'+(+OB.s.dp===1000?1000:200)+'.'+s,'publicTrade.'+s]}));OB.ping=setInterval(()=>{try{ws.send('{"op":"ping"}')}catch(e){}},20000)};
ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(er){return}if(!m.topic)return;if(m.topic.startsWith('orderbook.'))obApply(OB.B,m);else if(m.topic.startsWith('publicTrade.')){const n=Date.now();tpAdd(OB.T,m.data);tlAdd(OB.TL,m.data,n);dnTrades(OB.D,(m.data||[]).map(x=>({t:+x.T||n,s:x.S==='Sell'?-1:1,v:+x.v,p:+x.p})))}OB.at=Date.now()};
ws.onclose=()=>{clearInterval(OB.ping);if(CUR!=='ob')return;OB.st='Зв\'язок перервано, перепідключаюсь…';OB.rt=Math.min(30,(OB.rt||1)*2);OB.rc=setTimeout(()=>{if(CUR==='ob')obStart()},OB.rt*1000)};
ws.onerror=()=>{OB.st='Помилка зв\'язку з Bybit'};OB.tm=setInterval(()=>{if(!document.hidden)obR()},250);obR()}
function obOpen(){scR();obSetR();const sel=$('#obp');if(sel&&!sel.options.length){const L=Object.keys(PAIRS).filter(p=>p.endsWith('/USDT')).sort();sel.innerHTML=L.map(p=>`<option${p===OB.pair?' selected':''}>${esc(p)}</option>`).join('')}obStart()}
function obR(){const el=$('#obv');if(!el)return;const VF=obView(OB.B,+OB.s.dp===1000?1000:200),V=obView(OB.B,15),now=Date.now(),d1=tpDelta(OB.T,now,6e4),d5=tpDelta(OB.T,now,3e5),im=obImb(obView(OB.B,50),.005);
if(!V.mid){el.innerHTML=`<p class="mu">${esc(OB.st||'Чекаю на дані стакану…')}</p>`;return}if(!OB.tk)OB.tk=obTick(VF);dnTrack(OB.D,VF,now,dnOpt());
const dg=obDg(V.mid);
const pc=x=>`<b class="${x>0?'up':x<0?'dn':''}">${x>0?'+':''}${Math.round(x*100)}%</b>`,big=new Set(tpBig(OB.T,OB.wk));
el.innerHTML=`${OB.st?`<p class="mu">${esc(OB.st)}</p>`:''}<div class="obh"><div><span class="mu">Ціна</span><b>${n2(V.mid,dg)}</b></div><div><span class="mu">Спред</span><b>${n2(V.spr*100,3)}%</b></div><div><span class="mu">Перекіс ±0,5 %</span>${pc(im)}</div><div><span class="mu">Дельта 1 хв</span>${pc(d1.r)}</div><div><span class="mu">Дельта 5 хв</span>${pc(d5.r)}</div></div>
<div class="obg">${obLadder(VF,now)}
<div class="obl obtp" role="table" aria-label="Стрічка угод"><div class="obt mu"><span>Угоди</span><span>Обсяг</span></div>${OB.T.slice(0,31).map(x=>`<div class="obr ${x.s>0?'bid':'ask'}${big.has(x)?' obw':''}"><b>${n2(x.p,dg)}</b><span>${obVol(x.v)}</span></div>`).join('')||'<p class="mu">Угод ще немає.</p>'}</div></div>
${dnListH(VF,now)}<p class="mu pfh">Плотність — заявка від ${obUsd(dnOpt().min)} $, щонайменше в ${OB.wk} разів більша за звичайну. Відсоток — наскільки вона схожа на справжню: стоїть давно, її їдять угодами, від неї вже відскакували. «?» — підставна: її знімали, коли ціна підходила, або переставляли. Дельта — агресивні покупки мінус продажі (частка обсягу угод). Перекіс — покупці проти продавців у стакані в межах ±0,5 % від ціни. Стіни можуть зникнути будь-якої миті — це підказка, а не гарантія.</p>`}
document.addEventListener('change',e=>{if(e.target.id==='obp'){if(SCB.on)scStop('Зупинено: змінено пару');OB.pair=e.target.value;scR();try{localStorage.setItem('ox_obp',OB.pair)}catch(er){}obStart()}if(e.target.id==='obk'){OB.wk=+e.target.value||5;obR()}});
/* ---------- Скальп-бот (v52): лише Bybit Demo, лише поки відкритий екран «Стакан» ----------
   Кожен вхід — ринковий ордер із TP і SL позиції на самій біржі (exchange: tpPct / slPct); без захисту позиція закривається.
   Після виходу з екрана бот зупиняється, а відкриту позицію закриють TP або SL на біржі. */
const SCD={amt:100,lev:5,tp:.3,sl:.2,dt:.3,it:.2,ww:0,dir:0,cd:60,mh:6,ml:20,mls:3,md:0,wq:60,wa:20,wd:.3,ofp:.02,slp:.1,eta:20,au:0};
const SCB={on:0,busy:0,c:{...SCD,...(()=>{try{return JSON.parse(localStorage.getItem('ox_sc')||'{}')}catch(e){return{}}})()},st:{pos:null,last:0,n:[],dl:0,ls:0,day:''},log:[],why:'',tm:null,arm:0};
async function scCall(body){if(!SB||!CLOUD.u)throw new Error('Увійдіть в акаунт.');const r=await SB.functions.invoke('exchange',{body:{exchange:'bybit',...body}});
if(r.error){let m=r.error.message,c=null;try{const j=await r.error.context.json();m=j.error||m;c=j.code}catch(e){}throw new Error(m==='position exists'?'На цій парі вже є позиція на Bybit Demo — скальп-бот не входить, щоб не змішати її з іншою.':tnMsg(m,c))}return r.data}
const scLog=t=>{SCB.log.unshift({t:Date.now(),m:t});if(SCB.log.length>30)SCB.log.length=30};
function scSnap(){const V=obView(OB.B,50),W=obWalls(V,OB.wk),now=Date.now(),d=tpDelta(OB.T,now,6e4);return{mid:V.mid,d1:d.r,v1:d.v,im:obImb(V,.005),...scWalls(V,W)}}
function scStop(m){const wall=SCB.on&&+SCB.c.md===1;SCB.on=0;SCB.arm=0;clearInterval(SCB.tm);SCB.tm=null;if(m)scLog(m);scWake(0);
/* у режимі «від плотності» знімаємо лімітки бота завжди: ордер міг стати на біржі, а відповідь — не дійти */
if(SCB.st.ord||wall){const s=sym(OB.pair);SCB.st.ord=null;scCall({action:'sccancel',symbol:s}).then(()=>{scLog('Лімітку знято на біржі');scR()}).catch(e=>scLog('Не вдалося зняти лімітку: '+e.message+' — зніміть її на Bybit Demo вручну'))}}
async function scTick(){if(!SCB.on||SCB.busy||CUR!=='ob')return;const now=Date.now(),day=new Date(now).toISOString().slice(0,10),st=SCB.st;if(st.day!==day){st.day=day;st.dl=0;st.ls=0}
if(now-OB.at>5000){SCB.why='немає свіжих даних стакану';if(st.ord){SCB.busy=1;scwCheck('немає свіжих даних стакану').catch(e=>{SCB.why=e.message}).finally(()=>{SCB.busy=0})}return}const c=SCB.c,S=scSnap();
if(st.pos){if(now-(st.pos.ck||0)<5000)return;SCB.busy=1;try{const r=await scCall({action:'positions'}),s=sym(OB.pair),open=(r.positions||[]).some(p=>p.symbol===s&&Math.abs(+p.amt)>0);st.pos.ck=Date.now();
if(!open){const p=st.pos,win=p.d*(S.mid-p.px)>0,x=win?p.tp:p.sl,pnl=p.d*(x-p.px)*p.q;st.pos=null;st.last=Date.now();if(pnl<0){st.dl-=pnl;st.ls++}else st.ls=0;scLog(`Вихід за ${win?'тейком':'стопом'} ≈ ${n2(x,obDg(x))}, результат ≈ ${f(pnl)} USDT`)}}catch(e){SCB.why=e.message}finally{SCB.busy=0}return}
if(+c.md===1)return scwTick(now);
const D=scDecide({...c,tp:c.tp/100,sl:c.sl/100,dt:c.dt,it:c.it,ww:c.ww/100},S,st,now);SCB.why=D.why;if(!D.d)return;
SCB.busy=1;try{const r=await scCall({action:'order',symbol:sym(OB.pair),side:D.d>0?'BUY':'SELL',notional:+c.amt,leverage:+c.lev,tpPct:c.tp/100,slPct:c.sl/100}),o=r.order||{};
st.pos={d:D.d,px:+o.price||S.mid,q:+o.qty||0,tp:+r.tp,sl:+r.sl,t:Date.now(),ck:Date.now()};st.n.push(Date.now());st.n=st.n.filter(t=>Date.now()-t<36e5);
scLog(`${D.d>0?'Long':'Short'} ${OB.pair} за ${n2(st.pos.px,obDg(st.pos.px))} (${D.why}); TP ${n2(st.pos.tp,obDg(st.pos.tp))}, SL ${n2(st.pos.sl,obDg(st.pos.sl))}`)}
catch(e){scStop('Зупинено: '+e.message)}finally{SCB.busy=0}}
function scBad(c){if(!(c.amt>=5&&c.amt<=5000))return'Сума угоди: від 5 до 5000 USDT.';if(!(c.lev>=1&&c.lev<=20))return'Плече: від 1 до 20.';
if(bots.some(x=>x.srv&&x.g.pair===OB.pair))return'На цій парі вже працює ваш серверний бот — оберіть іншу пару, щоб угоди не змішались.';if(+c.md===1)return scwBad(c);
if(!(c.tp>=.05&&c.tp<=20&&c.sl>=.05&&c.sl<=20))return'TP і SL: від 0,05 до 20 %.';
if(c.sl>c.tp)return'Стоп більший за тейк — для скальпу так не можна: зробіть SL меншим за TP (наприклад, 1 до 1,5).';if(!(c.dt>0&&c.dt<1&&c.it>=0&&c.it<1))return'Пороги дельти й перекосу: від 0 до 1.';return''}
function scR(){const el=$('#scv');if(!el)return;const c=SCB.c,st=SCB.st,F=(k,l,h,step='any')=>`<label class="blf"><span class="mu">${l}</span><input type="number" step="${step}" data-sc="${k}" value="${c[k]}" ${SCB.on?'disabled':''} aria-label="${l}"></label>${h?'':''}`;
const bad=scBad(c),on=SCB.on,wm=+c.md===1,sel=(k,O)=>`<label class="blf"><span class="mu">${O[0]}</span><select data-sc="${k}" ${on?'disabled':''}>${O.slice(1).map(([v,l])=>`<option value="${v}"${+c[k]===v?' selected':''}>${l}</option>`).join('')}</select></label>`;
el.innerHTML=`<p class="mu pfh">${wm?'Шукає справжню плотність поруч із ціною, ставить лімітку на кілька тіків перед нею, стоп — за плотністю, тейк — невеликий. Плотність зникла чи ослабла — лімітку знято.':'Входить ринком, коли агресивні покупці (або продавці) переважають у стрічці й у стакані.'} Тейк і стоп стоять на самій біржі Bybit Demo (віртуальні кошти). Працює лише поки цей екран відкритий: екран не гасне, доки бот увімкнено.</p>
<div class="scg">${sel('md',['Стратегія',[1,'Від плотності (лімітка)'],[0,'За потоком угод (ринок)']])}${F('amt','Сума угоди, USDT (з плечем)')}${F('lev','Плече')}${F('tp','Тейк, %')}
${wm?`${F('wq','Якість плотності від, %')}${F('wa','Плотність стоїть від, с')}${F('wd','Плотність не далі, %')}${F('ofp','Вхід перед плотністю, %')}${F('slp','Стоп за плотністю, %')}${F('eta','З\'їдять не швидше, с')}`:`${F('sl','Стоп, %')}${F('dt','Дельта 1 хв від (0–1)')}${F('it','Перекіс від (0–1)')}${F('ww','Стіна не далі, % (0 — не треба)')}`}${F('cd','Пауза після угоди, с')}${F('mh','Угод за годину, макс.')}${F('ml','Стоп за добу, USDT збитку')}${F('mls','Збиткових поспіль — зупинка')}
<label class="blf"><span class="mu">Напрям</span><select data-sc="dir" ${on?'disabled':''}><option value="0"${!+c.dir?' selected':''}>Обидва</option><option value="1"${+c.dir===1?' selected':''}>Лише Long</option><option value="-1"${+c.dir===-1?' selected':''}>Лише Short</option></select></label></div>
${wm?`<p class="mu">Тейк після комісій біржі ≈ <b class="${scwNet(+c.tp)>0?'up':'dn'}">${n2(scwNet(+c.tp)*100,3)} %</b> від суми угоди.</p><div class="row" style="gap:8px;flex-wrap:wrap;margin:6px 0"><button class="b sm" data-scw="auto" ${on?'disabled':''}>Підібрати під пару</button><label class="scau"><input type="checkbox" data-scc="au" ${+c.au?'checked':''}><span class="mu">Підлаштовувати кожні 10 хв</span></label></div>${SCB.aw&&SCB.aw.length?`<ul class="pfl">${SCB.aw.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}`:''}
${bad?`<p class="dn">${esc(bad)}</p>`:''}<div class="row" style="gap:8px;margin:8px 0">${on?'<button class="b sm d" data-scb="stop">Зупинити</button><button class="b sm" data-scb="close">Закрити позицію зараз</button>':`<button class="b sm p" data-scb="start" ${bad||!CLOUD.u?'disabled':''}>${SCB.arm?'Так, запустити на Bybit Demo':'Запустити скальп-бот'}</button>`}</div>
${!CLOUD.u?'<p class="mu">Увійдіть в акаунт і підключіть Bybit Demo (Профіль → Демо-торгівля).</p>':''}${SCB.arm&&!on?'<p class="mu">Натисніть ще раз, щоб підтвердити: бот почне надсилати ордери на Bybit Demo.</p>':''}
<p class="mu">Стан: ${on?(st.pos?`у позиції ${st.pos.d>0?'Long':'Short'}`:st.ord?`лімітка ${st.ord.d>0?'Buy':'Sell'} ${n2(st.ord.px,obDg(st.ord.px))} — ${esc(SCB.why||'')}`:esc(SCB.why||'чекаю на сигнал')):'зупинено'} · угод за годину ${st.n.filter(t=>Date.now()-t<36e5).length} · збиток за добу ${n2(st.dl,2)} USDT</p>
${SCB.log.length?`<ul class="pfl">${SCB.log.slice(0,12).map(x=>`<li><span class="mu">${new Date(x.t).toLocaleTimeString('uk-UA')}</span> ${esc(x.m)}</li>`).join('')}</ul>`:''}`}
document.addEventListener('input',e=>{const k=e.target.dataset&&e.target.dataset.sc;if(!k||SCB.on)return;SCB.c[k]=+e.target.value;try{localStorage.setItem('ox_sc',JSON.stringify(SCB.c))}catch(er){}});
document.addEventListener('change',e=>{const k=e.target.dataset&&e.target.dataset.sc;if(k)scR();const q=e.target.dataset&&e.target.dataset.scc;if(q){SCB.c[q]=e.target.checked?1:0;try{localStorage.setItem('ox_sc',JSON.stringify(SCB.c))}catch(er){}scR()}});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-scb]');if(!b)return;const a=b.dataset.scb;
if(a==='start'){if(scBad(SCB.c))return;if(!SCB.arm){SCB.arm=1;scR();setTimeout(()=>{if(SCB.arm&&!SCB.on){SCB.arm=0;scR()}},8000);return}SCB.arm=0;SCB.on=1;SCB.why='чекаю на сигнал';scLog(`Запущено на ${OB.pair}`);scWake(1);if(+SCB.c.md===1){SCB.busy=1;scCall({action:'sccancel',symbol:sym(OB.pair)}).then(r=>{if(r.cancelled)scLog(`Знято старих ліміток бота: ${r.cancelled}`)}).catch(er=>scLog('Не вдалося перевірити старі лімітки: '+er.message)).finally(()=>{SCB.busy=0})}clearInterval(SCB.tm);SCB.tm=setInterval(()=>scTick().then(scR).catch(()=>{}),1000)}
if(a==='stop')scStop('Зупинено вручну');
if(a==='close'){scStop('Зупинено вручну');b.disabled=true;try{const r=await scCall({action:'close',symbol:sym(OB.pair)});SCB.st.pos=null;scLog(r.closed?'Позицію закрито ринком':'Позиції не було')}catch(er){scLog('Не вдалося закрити: '+er.message)}}
scR()});
