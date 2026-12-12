/* ---------- Екран «Великий капітал» (v63): ринкові дані з публічних джерел, гаманці відомих гравців, новини ----------
   Дані збирає функція intel щогодини (public.mkt_intel, watch_wallets, whale_events, news_items — читати може будь-хто).
   Перевірено на історії: випуск стейблкоїнів — фільтр портфельного тренду (без Short під час припливу); ETF, страх/жадібність,
   премія Coinbase і новини для DCA-ботів переваги не дали — тут лише для огляду. */
const CAP={d:null,busy:0,err:'',sub:null};
async function capQ(t,f){const r=await f(SB.from(t));if(r.error)throw new Error(r.error.message);return r.data||[]}
async function capLoad(){if(!SB){CAP.err='Немає з’єднання з сервером Orbix.';capR();return}CAP.busy=1;capR();
try{const since=new Date(Date.now()-40*864e5).toISOString(),q=(src,k,lim=60)=>capQ('mkt_intel',x=>x.select('t,v,meta').eq('src',src).eq('k',k).gte('t',since).order('t',{ascending:false}).limit(lim));
const [st,eb,ee,fg,cb,tb,hb,he,nw,ws,we,bk]=await Promise.all([q('stable','total',40),q('etf','btc',20),q('etf','eth',20),q('fng','index',3),q('cbp','btc',24),q('tls','BTCUSDT',2),q('hl','BTC',2),q('hl','ETH',2),
capQ('news_items',x=>x.select('t,src,title,url,score,tag').order('t',{ascending:false}).limit(20)),capQ('watch_wallets',x=>x.select('id,label,who,kind,chain,address,source,bal,bal_at').eq('active',true).order('id')),
capQ('whale_events',x=>x.select('t,wallet_id,asset,delta,usd').order('t',{ascending:false}).limit(15)),q('brake','long',1)]);
CAP.d={st,eb,ee,fg,cb,tb,hb,he,nw,ws,we,bk};CAP.err='';if(CLOUD.u){const s=await capQ('intel_subs',x=>x.select('*').limit(1));CAP.sub=s[0]||null}}catch(e){CAP.err=e.message||String(e)}CAP.busy=0;capR()}
const capPx=p=>{try{const c=lastC(p);return c&&+c.c||0}catch(e){return 0}};
const capUsd=v=>Math.abs(v)>=1e9?n2(v/1e9,2)+' млрд $':Math.abs(v)>=1e6?n2(v/1e6,1)+' млн $':n2(v,0)+' $';
function capSum(){const d=CAP.d,pc=v=>(v>0?'+':'')+n2(v,2)+' %',L=[];
if(d.st.length>8){const a=+d.st[1].v,b=+d.st[8].v,ch=(a/b-1)*100;L.push(['Стейблкоїни за 7 днів',(ch>0?'+':'')+n2(a-b,0)+' млн $ ('+pc(ch)+')',ch>0?'up':'dn',ch>0?'Нові гроші заходять: портфельний тренд з фільтром не відкриває Short':'Відтік: фільтр не обмежує'])}
for(const [k,a] of [['BTC',d.eb],['ETH',d.ee]])if(a.length){const s5=a.slice(0,5).reduce((x,y)=>x+ +y.v,0);L.push([`ETF ${k}: останній день / 5 днів`,`${(+a[0].v>0?'+':'')+n2(+a[0].v,0)} / ${(s5>0?'+':'')+n2(s5,0)} млн $`,cls(s5),'Farside, '+new Date(a[0].t).toLocaleDateString('uk-UA')])}
if(d.fg.length){const v=+d.fg[0].v;L.push(['Страх і жадібність',String(v)+' / 100',v<=25?'dn':v>=75?'up':'',v<=25?'Сильний страх':v>=75?'Сильна жадібність':'Нейтрально'])}
if(d.cb.length){const m=d.cb.reduce((x,y)=>x+ +y.v,0)/d.cb.length*100;L.push(['Премія Coinbase (24 год)',pc(m),cls(m),m>0?'Американські покупці платять більше':'Американський капітал продає'])}
if(d.tb.length){const r=+d.tb[0].v,m=d.tb[0].meta||{};L.push(['Топ-трейдери Binance, BTC',n2(r,2)+' Long/Short','',`У Long ${n2((m.long||0)*100,0)} % позицій`])}
for(const [k,a] of [['BTC',d.hb],['ETH',d.he]])if(a.length){const v=+a[0].v,m=a[0].meta||{};L.push([`Кити Hyperliquid, ${k}`,(v>0?'Long ':'Short ')+capUsd(Math.abs(v)),v>0?'up':'dn',`${m.acc||0} найбільших рахунків: Long ${m.long||0}, Short ${m.short||0}`])}
return L}
function capR(){const el=$('#capv');if(!el)return;const head=`<p class="mu pfh">Публічні дані про великий капітал: оновлюються щогодини. Перевірено на історії: випуск стейблкоїнів допомагає портфельному тренду (фільтр «без Short під час припливу»). ETF, страх/жадібність, премія Coinbase й новини для DCA-ботів переваги не дали — тут вони для огляду, не як сигнал.</p>`;
if(CAP.busy&&!CAP.d){el.innerHTML=head+'<p class="mu">Завантажую…</p>';return}if(CAP.err&&!CAP.d){el.innerHTML=head+`<p class="dn">Не вдалося завантажити: ${esc(CAP.err)}</p><button class="b" data-cap="r">Спробувати ще</button>`;return}if(!CAP.d){el.innerHTML=head;return}
const d=CAP.d,S=capSum(),W=new Map(d.ws.map(w=>[w.id,w])),px=capPx('BTC/USDT'),pe=capPx('ETH/USDT');
const wUsd=b=>b?Object.entries(b).reduce((a,[k,v])=>a+(+v||0)*(k==='BTC'||k==='WBTC'?px||0:k==='ETH'||k==='WETH'?pe||0:k==='USDC'||k==='USDT'?1:0),0):null;
const bk=d.bk[0]&&+d.bk[0].v>Date.now()?+d.bk[0].v:0;
el.innerHTML=head+(bk?`<p class="dn">⛔ Діє запобіжник до ${new Date(bk).toLocaleTimeString('uk-UA',{hour:'2-digit',minute:'2-digit'})}: великі відтоки з гаманців урядів/відомих осіб. Боти з увімкненим запобіжником не відкривають нові Long.</p>`:'')
+(S.length?S.map(([a,b,c,n])=>`<div style="display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--ln,rgba(255,255,255,.08))"><span style="min-width:0">${esc(a)}<div class="mu" style="font-size:12px">${esc(n)}</div></span><b class="${c}" style="white-space:nowrap;text-align:right">${b}</b></div>`).join(''):'<p class="mu">Даних ще немає — збирач оновлює їх щогодини.</p>')
+`<h3>Гаманці відомих гравців</h3>${d.ws.map(w=>{const u=wUsd(w.bal);return`<div class="row" style="justify-content:space-between;gap:8px;margin:6px 0"><span>${esc(w.label)}<div class="mu" style="font-size:12px">${esc(w.chain.toUpperCase())} · <a href="${w.chain==='btc'?'https://mempool.space/address/':'https://etherscan.io/address/'}${esc(w.address)}" target="_blank" rel="noopener">${esc(w.address.slice(0,8))}…</a> · ${esc(w.source.split(':')[0])}</div></span><b style="white-space:nowrap">${u==null?'—':capUsd(u)}</b></div>`}).join('')}
${d.we.length?`<details><summary class="mu">Останні перекази (${d.we.length})</summary>${d.we.map(e=>{const w=W.get(e.wallet_id);return`<p class="mu" style="margin:4px 0">${tm(Date.parse(e.t))} — ${esc(w?w.label:'?')}: <b class="${+e.usd<0?'dn':'up'}">${+e.delta<0?'відтік':'приплив'} ${n2(Math.abs(+e.delta),2)} ${esc(e.asset)} (${capUsd(Math.abs(+e.usd))})</b></p>`}).join('')}</details>`:'<p class="mu">Великих переказив ще не було.</p>'}
<p class="mu pfh">Лише адреси з публічною атрибуцією (Arkham, Etherscan). Переказ на біржу ще не означає продажу.</p>
<h3>Новини</h3>${d.nw.length?d.nw.slice(0,12).map(x=>`<p style="margin:6px 0"><b class="${x.score>0?'up':x.score<0?'dn':'mu'}">${x.score==null?'·':x.score>0?'▲'.repeat(x.score):x.score<0?'▼'.repeat(-x.score):'●'}</b> <a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a> <span class="mu" style="font-size:12px">${esc(x.src)} · ${tm(Date.parse(x.t))}</span></p>`).join(''):'<p class="mu">Новин ще немає.</p>'}
<p class="mu pfh">Оцінку (▲ добре для ринку, ▼ погано) ставить AI лише за заголовком. Це не порада.</p>`+capSubR()}
/* підписка на сповіщення й запобіжник для серверних ботів */
function capSubR(){if(!CLOUD.u)return'<h3>Сповіщення</h3><p class="mu">Увійдіть в акаунт, щоб отримувати сповіщення в Telegram.</p>';const s=CAP.sub||{wallets:false,capital:false,news:false,min_usd:5e6},on=!!CAP.sub;
const SB_=bots.filter(x=>x.srv);
return`<h3>Сповіщення в Telegram</h3><div class="rk-g"><label><input type="checkbox" id="cs-w" ${on&&s.wallets?'checked':''}> Великі перекази з гаманців відомих гравців</label><label><input type="checkbox" id="cs-c" ${on&&s.capital?'checked':''}> Великі дні ETF (від 500 млн $)</label><label><input type="checkbox" id="cs-n" ${on&&s.news?'checked':''}> Найважливіші новини (оцінка ±2)</label>
<label class="blf"><span class="mu">Мінімальна сума переказу</span><select id="cs-m">${[1e6,5e6,2e7,1e8].map(v=>`<option value="${v}" ${+s.min_usd===v?'selected':''}>${capUsd(v)}</option>`).join('')}</select></label></div>
<div class="row" style="margin-top:8px"><button class="b p" data-cap="sub">Зберегти</button></div><p class="mu pfh">Потрібен підключений Telegram (Профіль → Месенджери).</p>
<h3>Запобіжник для ботів</h3><p class="mu pfh">Якщо за добу з гаманців урядів або відомих осіб вийшло понад 50 млн $, боти з увімкненим запобіжником 12 годин не відкривають нові Long (відкриті угоди працюють далі). Вимкнено за замовчуванням: на історії перевірити його неможливо — таких подій замало.</p>
${SB_.length?SB_.map(x=>`<label style="display:block;margin:4px 0"><input type="checkbox" data-wb="${x.id}" ${x.g._wb?'checked':''}> ${esc(x.g.pair)} <span class="mu">${x.g.d<0?'Short':x.g.d===0?'нейтральний':'Long'}</span></label>`).join(''):'<p class="mu">Серверних ботів немає.</p>'}`}
async function capSub(){try{const v={wallets:$('#cs-w').checked,capital:$('#cs-c').checked,news:$('#cs-n').checked,min_usd:+$('#cs-m').value};
const r=await SB.from('intel_subs').upsert({user_id:CLOUD.u.id,...v});if(r.error)throw new Error(r.error.message);CAP.sub={user_id:CLOUD.u.id,...v};toast('Збережено.')}catch(e){toast('Не вдалося: '+e.message)}}
document.addEventListener('click',e=>{const t=e.target.closest('[data-cap]');if(t){t.dataset.cap==='sub'?capSub():capLoad()}});
document.addEventListener('change',e=>{const t=e.target.closest('[data-wb]');if(!t)return;const x=bots.find(b=>String(b.id)===t.dataset.wb);if(!x)return;if(t.checked)x.g._wb=1;else delete x.g._wb;sbots();lst();toast(t.checked?`Запобіжник для ${x.g.pair} увімкнено.`:`Запобіжник для ${x.g.pair} вимкнено.`)});
