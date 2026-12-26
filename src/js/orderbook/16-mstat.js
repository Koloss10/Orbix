/* ---------- Статистика й щоденник ручної торгівлі (логіка — 07-ob-mstat.js) ----------
   Угоди складає на сервері exchange → mstat (таблиця mn_trades); сторінка читає їх і змінює лише нотатку та позначку. */
const MT={L:[],d:7,u:0,ld:0,busy:0,err:'',at:0,info:null,n:20,op:''};
const MT_TAG={plan:'За планом',emo:'Емоції'},MT_SYNC=6e5;
async function mtRead(){const r=await SB.from('mn_trades').select('id,symbol,side,qty,entry,exit,pnl,fee,origin,closed_at,note,tag').gte('closed_at',new Date(msDay0(Date.now(),30)).toISOString()).order('closed_at',{ascending:false}).limit(1000);if(r.error)throw new Error(r.error.message);MT.L=r.data.map(msRow)}
/* f — кнопка «Оновити»; інакше біржу питаємо не частіше ніж раз на 10 хв */
async function mtLoad(f){if(MT.busy)return;if(!SB||!CLOUD.u){MT.L=[];MT.ld=0;mtR();return}MT.busy=1;MT.err='';mtR();
try{if(f||Date.now()-MT.at>MT_SYNC){try{MT.info=await scCall({action:'mstat'});MT.at=Date.now()}catch(e){MT.err='Не вдалося оновити з Bybit Demo: '+e.message}}await mtRead();MT.ld=1}catch(e){MT.err='Не вдалося прочитати угоди: '+e.message}MT.busy=0;mtR()}
async function mtSave(id,patch){const r=await SB.from('mn_trades').update(patch).eq('id',id).select('id');if(r.error||!r.data.length){toast('Не збережено: '+(r.error?r.error.message:'угоду не знайдено'));return}
MT.L=MT.L.map(x=>x.id===id?{...x,note:patch.note??x.note,tag:'tag' in patch?patch.tag||'':x.tag}:x);toast('Збережено');mtR()}
const mtU=v=>v==null?'—':`<b class="${v>0?'up':v<0?'dn':''}">${v>0?'+':''}${n2(v,2)}</b>`;
const mtTb=(h,R,k)=>R.length?`<h3>${h}</h3><div class="mtt">${R.map(x=>`<span>${k(x)}</span><span class="mu">${x.n} уг.${x.wr==null?'':' · '+n2(x.wr,0)+'%'}</span><span>${mtU(x.pnl)}</span>`).join('')}</div>`:'';
const mtPair=s=>s.replace(/USDT$/,'/USDT');
function mtRowH(r){const op=MT.op===r.id;return`<li class="mtl"><button class="mth" data-mto="${esc(r.id)}" aria-expanded="${op}"><span><b>${esc(mtPair(r.symbol))}</b> ${r.side==='LONG'?'Лонг':'Шорт'}${r.origin==='unknown'?' <span class="pill">невідомо</span>':''}${r.tag?` <span class="pill">${MT_TAG[r.tag]}</span>`:''}</span><span>${mtU(r.pnl)} $</span>
<span class="mu">${new Date(r.t).toLocaleString('uk-UA',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})} · ${n2(r.entry,obDg(r.entry))} → ${n2(r.exit,obDg(r.exit))}</span><span class="mu">комісія ${n2(r.fee,2)}</span>${r.note&&!op?`<span class="mtn">${esc(r.note)}</span>`:''}</button>
${op?`<div class="mte"><div class="f">${[['','Без позначки'],...Object.entries(MT_TAG)].map(([k,t])=>`<button class="b sm${r.tag===k?' p':''}" data-mtg="${k}" aria-pressed="${r.tag===k}">${t}</button>`).join('')}</div><textarea id="mtnote" maxlength="500" rows="3" aria-label="Нотатка до угоди" placeholder="Чому ввійшли, що спрацювало, що ні">${esc(r.note)}</textarea><button class="b sm p" data-mta="note">Зберегти нотатку</button></div>`:''}</li>`}
function mtR(){const el=$('#mstv');if(!el)return;const ae=document.activeElement;if(ae&&ae.id==='mtnote'&&el.contains(ae))return;
if(!SB||!CLOUD.u){el.innerHTML='<p class="mu">Увійдіть в акаунт і підключіть Bybit Demo, щоб бачити статистику.</p>';return}
const now=Date.now(),P=msPick(MT.L,now,MT.d,MT.u),S=msSum(P),U=msPick(MT.L,now,MT.d,1).filter(r=>r.origin==='unknown'),i=MT.info;
const kp=(t,v)=>`<div><span>${t}</span>${v}</div>`;
el.innerHTML=`<div class="f mtf">${[[1,'Сьогодні'],[7,'7 днів'],[30,'30 днів']].map(([d,t])=>`<button class="b sm${MT.d===d?' p':''}" data-mtd="${d}" aria-pressed="${MT.d===d}">${t}</button>`).join('')}<button class="b sm" data-mta="ref"${MT.busy?' disabled':''}>${MT.busy?'Оновлюю…':'Оновити'}</button></div>
${MT.err?`<p class="dn">${esc(MT.err)}</p>`:''}${!MT.ld&&!MT.err?'<p class="mu">Завантажую угоди…</p>':`<div class="mtk">${kp('Прибуток, $',mtU(P.length?S.pnl:null))}${kp('Угод',`<b>${S.n}</b>`)}${kp('Виграшних',`<b>${S.wr==null?'—':n2(S.wr,0)+'%'}</b>`)}${kp('Середній виграш',mtU(S.aw))}${kp('Середній програш',mtU(S.al))}${kp('Комісії, $',`<b>${P.length?n2(S.fee,2):'—'}</b>`)}</div>
${U.length?`<label class="mtu"><input type="checkbox" id="mtunk"${MT.u?' checked':''}> Враховувати угоди з позначкою «невідомо» (${U.length}): Okavo не може визначити, хто їх відкрив — ви чи бот</label>`:''}
${P.length?mtTb('За парами',msPairs(P),x=>esc(mtPair(x.k)))+mtTb('За днями',msDays(P),x=>new Date(x.k).toLocaleDateString('uk-UA',{day:'2-digit',month:'2-digit',weekday:'short'}))+mtTb('За позначками',msTags(P),x=>MT_TAG[x.k])+`<h3>Щоденник</h3><p class="mu">Натисніть угоду, щоб додати нотатку або позначку.</p><ul class="mtw">${P.slice(0,MT.n).map(mtRowH).join('')}</ul>${P.length>MT.n?'<button class="b sm" data-mta="more">Показати ще</button>':''}`:'<p class="mu">За цей період ручних угод немає.</p>'}`}
<p class="mu">Прибуток — після комісій, за даними Bybit Demo. Угоди ботів сюди не входять${i&&i.bots?` (за 7 днів пропущено: ${i.bots})`:''}.${i&&i.more?' Угод за тиждень дуже багато, тож найдавніші з них могли не потрапити.':''} Bybit зберігає історію Demo лише 7 днів: відкривайте «Стакан» хоча б раз на тиждень, щоб угоди збереглися тут.</p>`}
document.addEventListener('change',e=>{if(e.target.id==='mtunk'){MT.u=e.target.checked?1:0;mtR()}});
document.addEventListener('click',e=>{const t=e.target.closest('[data-mtd],[data-mto],[data-mtg],[data-mta]');if(!t)return;const d=t.dataset;
if(d.mtd){MT.d=+d.mtd;MT.n=20;MT.op=''}else if(d.mto){MT.op=MT.op===d.mto?'':d.mto}
else if(d.mtg!=null){const n=$('#mtnote'),r=MT.L.find(x=>x.id===MT.op);if(r)mtSave(r.id,{tag:d.mtg||null,...(n&&n.value.trim()!==r.note?{note:n.value.trim()}:{})});return}
else if(d.mta==='note'){const n=$('#mtnote');if(n&&MT.op)mtSave(MT.op,{note:n.value.trim()});return}
else if(d.mta==='more')MT.n+=20;else if(d.mta==='ref'){mtLoad(1);return}mtR()});
