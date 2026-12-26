/* ---------- Один бот на кілька пар: форма, бектест, картка ----------
   g._ps — список пар (перша — основна). Такий бот працює лише на сервері 24/7: браузер показує його стан (bot_state.pr — пара угоди).
   Поки угода відкрита, x.g.pair — пара цієї угоди (графік, рівні, закриття на біржі), у хмару пишеться основна пара (psCfg). */
const PSQ=['BTC','ETH','SOL','XRP','DOGE','ADA','LINK','AVAX','BNB','TON'];
const psParse=s=>[...new Set(String(s||'').toUpperCase().split(/[\s,;]+/).filter(Boolean).map(x=>x.includes('/')?x:x.replace(/USDT$/,'')+'/USDT'))];
/* бот у вигляді, в якому він зберігається: пара — основна, а не пара поточної угоди */
const psCfg=x=>psOn(x.g)?{...x,g:{...x.g,pair:psOf(x.g)[0]}}:x;
const psName=x=>psOn(x.g)?(x.b&&x.b.pos?x.g.pair:psOf(x.g)[0])+` +${psOf(x.g).length-1}`:x.g.pair;
$('#fp').closest('label').insertAdjacentHTML('afterend',`<div class="fw" id="psb"><label class="ck"><input type="checkbox" id="fmp">Один бот на кілька пар</label>
<div id="psx" hidden><label>Ще пари через кому (разом до ${PS_MAX})<input id="fps" autocomplete="off" autocapitalize="characters" placeholder="ETH, SOL, XRP"></label>
<div class="psq" role="group" aria-label="Швидкий вибір пар">${PSQ.filter(k=>PAIRS[k+'/USDT']).map(k=>`<button type="button" class="b sm tg" data-ps="${k}" aria-pressed="false">${k}</button>`).join('')}</div>
<p class="mu" id="psi">Бот чекає сигнал на всіх парах і веде одну угоду за раз. Працює на сервері 24/7.</p></div></div>`);
/* список із форми: основна пара й додаткові; null — режим вимкнено */
function psRead(main){return $('#fmp').checked?[...new Set([main,...psParse($('#fps').value)])]:null}
function psUi(){const on=$('#fmp').checked,grid=+$('#fbty').value===1,L=psParse($('#fps').value),main=$('#fp').value;$('#psb').hidden=grid;$('#psx').hidden=!on;
for(const b of $$('[data-ps]')){const p=b.dataset.ps+'/USDT';b.hidden=p===main;b.setAttribute('aria-pressed',String(L.includes(p)))}}
function psFill(g){const L=psOf(g);$('#fmp').checked=L.length>1;$('#fps').value=L.slice(1).map(p=>p.split('/')[0]).join(', ');psUi()}
function psBad(g,ex){if(!Array.isArray(g._ps))return'';if(gridOn(g))return'Грід-бот працює лише на одній парі.';if(g._ps.length<2)return'Додайте ще хоча б одну пару або вимкніть «Один бот на кілька пар».';
if(g._ps.length>PS_MAX)return`Забагато пар: можна до ${PS_MAX}, вибрано ${g._ps.length}.`;const no=g._ps.filter(p=>!PAIRS[p]||!listed(p,ex));return no.length?`Цих пар немає на вибраній біржі: ${no.join(', ')}.`:''}
$('#psb').addEventListener('click',e=>{const b=e.target.closest('[data-ps]');if(!b||b.disabled)return;const k=b.dataset.ps,p=k+'/USDT',L=psParse($('#fps').value);$('#fps').value=(L.includes(p)?L.filter(x=>x!==p):[...L,p]).map(x=>x.split('/')[0]).join(', ');pv()});
/* історія всіх пар — по 3 одночасно; повертає пари, які не завантажились */
async function psNeed(g,per,on){const q=[...psOf(g)],bad=[];let n=0;await Promise.all([0,1,2].map(async()=>{for(let p=q.shift();p;p=q.shift()){try{await need(dk({...g,pair:p}),per+300)}catch(e){bad.push(p)}if(on)on(++n)}}));return bad}
let PSB=0;
async function psBt(c){const el=$('#res'),L=psOf(c.g),my=++PSB,say=t=>{if(my===PSB)el.innerHTML=`<p class="mu">${t}</p>`};say('Завантажую історію пар…');
const miss=await psNeed(c.g,c.per,n=>say(`Завантажую історію пар: ${n} з ${L.length}…`));if(my!==PSB)return;await new Promise(r=>setTimeout(r,30));
let R;try{R=runMulti(c.g,L.filter(p=>!miss.includes(p)),c.per,c.dep)}catch(e){el.innerHTML=`<p class="dn">Не вдалося порахувати: ${esc(e.message||String(e))}</p>`;return}
if(!R){el.innerHTML='<p class="dn">Не вдалося завантажити історію жодної пари. Перевірте інтернет і спробуйте ще раз.</p>';return}
const s=summ(R,c.dep),by=multiBy(R,L);bsave(c,s);
el.innerHTML=`<div class="k">${K('Угод',s.n)}${K('Win rate',s.wr.toFixed(0)+'%')}${K('PnL з відкритою позицією',f(s.pnl),cls(s.pnl))}${K('Реалізований / відкритий',f(s.real,0)+' / '+f(s.unr,0))}${K('Дохідність',f(s.roi,1)+'%',cls(s.roi))}${K('Макс. просадка',f(s.dd)+' ('+f(s.ddp,1)+'%)',cls(s.dd))}${K('Профіт-фактор',pf(s))}${K('Ліквідацій',s.liq,s.liq?'dn':'')}</div>${fineBox(c.g)}
<h3>Внесок кожної пари</h3><div class="rptw"><table class="pst"><thead><tr><th>Пара</th><th>Угод</th><th>Win rate</th><th>PnL</th></tr></thead><tbody>${by.map(r=>`<tr><td>${esc(r.p)}</td>${r.ok?`<td>${r.n}</td><td>${r.n?n2(r.w/r.n*100,0)+' %':'—'}</td><td class="${cls(r.pnl)}">${f(r.pnl)}</td>`:'<td colspan="3" class="mu">історія не завантажилась</td>'}</tr>`).join('')}</tbody></table></div>
<h3>Крива капіталу</h3><div style="margin:8px 0 14px">${chart(s.cur)}</div>
<p class="mu">Один бот на ${R.used.length} парах, ${tfl(c.g.tf)}, ${perl(c.per)} на ${hsrc()}. Одна угода за раз: поки вона відкрита, сигнали інших пар пропускаються, тому це не сума окремих бектестів. Минулі результати не гарантують майбутніх.</p>`;fineWire(c,F=>runMulti(c.g,R.used,c.per,c.dep,1,F))}
/* створити: лише для акаунта, одразу на сервері; «Тестнет» вмикається на картці, як для інших ботів */
function psCreate(g,ex){if(!CLOUD.u){toast('Бот на кілька пар працює на сервері. Увійдіть в акаунт (Профіль) і створіть його ще раз.');return false}
mk(g,ex,true,{srv:1,srvEx:TN.ex||'bybit',t0:Date.now()});sbots();lst();go(VARIANT===2?'bots':'ov');toast(`Бота на ${psOf(g).length} парах створено на сервері: він чекатиме сигнал на всіх. Поки це лише модель, для ордерів на демо-рахунку увімкніть «Тестнет» у меню «⋯».`);return true}
/* пара зі стану сервера: угода (або її залишок на біржі) — пара угоди, інакше основна. Свічки нової пари — до перемикання картки */
async function psSync(x,st){if(!psOn(x.g))return;const L=psOf(x.g),b=st.b||{},on=b.pos||b.po||st.xs&&st.xs.amt||Array.isArray(st.pend)&&st.pend.length,p=on&&PAIRS[st.pr]?st.pr:L[0];
if(p===x.g.pair&&ready(dk(x.g)))return;const g={...x.g,pair:p};await need(dk(g));x.g=g}
const psWait=x=>psOn(x.g)?`Чекає сигнал на ${psOf(x.g).length} парах · перевірка після закриття свічки ${tfl(x.g.tf)}`:'';
const psLine=x=>psOn(x.g)?`<p class="mu" style="margin:0">${x.b.pos?`Угода: <b>${esc(x.g.pair)}</b>. Інші пари чекають її закриття. `:''}Пари: ${psOf(x.g).map(p=>esc(p.split('/')[0])).join(', ')}</p>`:'';
