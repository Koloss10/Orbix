/* ---------- Pilot: набір ботів (v62) ----------
   Ті самі налаштування Pilot — на кількох парах по черзі; кожна пара підбирається на свою частку суми.
   Відбір пар і частки — setPick (06-pset.js): лише за інформацією до перевірки; результат перевірки (останні 30 %) показується чесно. */
const PSD='BTC/USDT, ETH/USDT, SOL/USDT, XRP/USDT, DOGE/USDT, ADA/USDT';
const PSET={busy:0,stop:0,r:null,msg:''};
const psList=()=>[...new Set(String(($('#psp')||{}).value||PSD).toUpperCase().split(/[\s,;]+/).filter(Boolean).map(x=>x.includes('/')?x:x.replace(/USDT$/,'')+'/USDT'))].slice(0,8);
function psR(){const el=$('#psv');if(!el)return;const r=PSET.r,pc=v=>(v>0?'+':'')+n2(v,2)+' %';
const head=`<p class="mu pfh">Pilot підбирає бота на кожній парі окремо (до 8 пар), відкидає пари без стійкого варіанта і ті, що рухаються майже однаково, а суму ділить так, щоб ризикованіший бот отримав меншу частку. Сума береться з поля «Сума» вище. Займає кілька хвилин.</p>
<label class="blf"><span class="mu">Пари через кому</span><input id="psp" value="${esc(localStorage.getItem('ox_psp')||PSD)}" autocomplete="off"></label>
<div class="row" style="gap:8px;margin:8px 0;flex-wrap:wrap"><button class="b p" data-ps="go" ${PSET.busy?'disabled':''}>Підібрати набір</button>${PSET.busy?'<button class="b" data-ps="x">Зупинити</button>':''}</div>${PSET.msg?`<p class="mu">${esc(PSET.msg)}</p>`:''}`;
if(!r){el.innerHTML=head;return}
el.innerHTML=head+(r.keep.length?`<div class="k">${K('Ботів у наборі',r.keep.length)}${K('Перевірка набору',pc(r.roi),cls(r.roi))}${K('Сума',n2(r.amt,0)+' USDT')}</div>
<div class="rptw"><table><thead><tr><th>Пара</th><th>Частка</th><th>Перевірка</th><th>Угод</th></tr></thead><tbody>${[...r.keep].sort((a,b)=>b.w-a.w).map(x=>`<tr><td>${esc(x.p)}</td><td>${n2(x.w*100,0)} %</td><td class="${cls(x.roi)}">${pc(x.roi)}</td><td>${x.n}</td></tr>`).join('')}</tbody></table></div>
<p class="mu pfh">Перевірка — останні 30 % періоду, яких підбір не бачив; пари й частки вибрано без неї.</p>
<div class="row" style="margin:8px 0"><button class="b p" data-ps="mk">Створити ${r.keep.length} paper-ботів</button></div>`:'<p class="dn">Жодна пара не пройшла відбір — спробуйте інші пари, довший період або більшу суму.</p>')
+(r.drop.length?`<p class="mu">Не взято: ${r.drop.map(d=>`${esc(d.p)} — ${esc(d.why)}`).join('; ')}.</p>`:'')}
const psData=c=>MD.mode==='demo'?Promise.resolve():Promise.race([need(dk(c),c.per+300),new Promise((_,j)=>setTimeout(()=>j(new Error('дані не завантажились')),90e3))]);
function psPilot(c){const bg=oxRun('pilot',{c},[dk(c)],[c.pair],x=>{PSET.msg=c.pair+': '+x.t;psR()});
if(bg)return bg.then(r=>r.list);return new Promise((res,rej)=>setTimeout(()=>{try{res(c.grd?gridAuto(c):c.trd?trendAuto(c):auto(c,0))}catch(e){rej(e)}},30))}
async function psGo(){const L=psList(),c0=awCfg(L[0]||'BTC/USDT');if(L.length<2)return toast('Вкажіть щонайменше 2 пари.');if(!(c0.amt>0))return toast('Для набору вкажіть суму в полі «Сума».');
try{localStorage.setItem('ox_psp',$('#psp').value)}catch(e){}
PSET.busy=1;PSET.stop=0;PSET.r=null;const items=[],G={},fails=[];
for(const p of L){if(PSET.stop)break;const c={...awCfg(p),amt:c0.amt/L.length,p2:''};PSET.msg='Підбираю '+p+'…';psR();
try{if(!PAIRS[p]||!listed(p,c.ex))throw new Error('пари немає на біржі');await psData(c);const t=await psPilot(c);if(!t||!t.length)throw new Error('немає варіанта з достатньою кількістю угод');
const E=evalC(t[0],c),now=Date.now(),t1=now-c.per*3600e3,t2=now-c.per*.3*3600e3,cl=(DT[dk(c)]||[]).filter(x=>x.t>=t1&&x.t<t2).map(x=>({t:x.t,c:x.c}));
G[p]={g:{...E.g,_bx:bxFor(E,c.per)},ex:c.ex,n:E.st.n};items.push({p,sc:t[0].sc,weak:t[0].sc<-1e8,risk:E.dep>0?E.reserve/E.dep:1,roi:E.st.roi,cl})}catch(e){fails.push({p,why:e.message||String(e)})}}
const S=setPick(items);S.drop=S.drop.concat(fails);S.keep=S.keep.map(x=>({...x,n:G[x.p].n}));S.amt=c0.amt;S.G=G;
PSET.r=S;PSET.busy=0;PSET.msg=PSET.stop?'Зупинено — набір із пар, підібраних до зупинки.':'';psR()}
/* частка суми задає перший ордер бота; нижче мінімуму біржі — бота не створюємо (сказати, скільки бракує) */
function psMake(){const r=PSET.r;if(!r)return;let n=0;const low=[];for(const x of r.keep){const s=r.G[x.p];if(!s)continue;const g={...s.g,base:+(s.g.base*x.f).toFixed(2)},mn=minN({pair:g.pair,fut:g.fut});
if(g.base*(g.fut?g.lev||1:1)<mn){low.push(x.p);continue}mk(g,s.ex);n++}
sbots();lst();toast(`Створено ${n} paper-ботів${low.length?`; ${low.join(', ')} — частка замала для мінімального ордера біржі, збільште суму`:''}. Кожного можна запустити на сервері окремо.`)}
document.addEventListener('click',e=>{const t=e.target.closest('[data-ps]');if(!t)return;const a=t.dataset.ps;if(a==='go'&&!PSET.busy)psGo();else if(a==='x')PSET.stop=1;else if(a==='mk')psMake()});
