/* ---------- Кілька пар (v54): перевірка тих самих налаштувань на багатьох парах і боти на всіх парах одразу ----------
   Кожна пара — окремий бот з однаковими налаштуваннями (на сервері діють ліміти «Угод одночасно» з Профілю).
   Бектест пар — по черзі, з паузою між парами, щоб сторінка не зависала. */
const MPD='BTC/USDT, ETH/USDT, SOL/USDT, XRP/USDT, DOGE/USDT, ADA/USDT, LINK/USDT, AVAX/USDT';
const MP={rows:null,busy:0,stop:0};
const mpList=()=>[...new Set(String($('#mpp').value||'').toUpperCase().split(/[\s,;]+/).map(x=>x.trim()).filter(Boolean).map(x=>x.includes('/')?x:x.replace(/USDT$/,'')+'/USDT'))].slice(0,40);
const mpNeed=k=>{const h=DT[k],H=depthK(k);return MD.mode==='demo'||(h&&(h.length>=H||h._full))?Promise.resolve():need(k,H)};
function mpR(){const el=$('#mpv');if(!el)return;const R=MP.rows;
const head=`<p class="mu pfh">Ті самі налаштування з форми — на кожній парі окремо. Так видно, чи стратегія працює на ринку загалом, чи лише на одній парі (тоді, найімовірніше, це підгонка).</p>
<label class="blf"><span class="mu">Пари через кому (до 40)</span><input id="mpp" value="${esc(localStorage.getItem('ox_mpp')||MPD)}" autocomplete="off"></label>
<div class="row" style="gap:8px;margin:8px 0;flex-wrap:wrap"><button class="b p" data-mp="bt" ${MP.busy?'disabled':''}>Перевірити на всіх парах</button>${MP.busy?'<button class="b" data-mp="x">Зупинити</button>':''}${R&&R.length?`<button class="b" data-mp="mk">Створити ботів на парах у плюсі (${R.filter(r=>r.ok&&r.s.pnl>0).length})</button><button class="b" data-mp="mka">На всіх (${R.filter(r=>r.ok).length})</button>`:''}</div>`;
if(!R){el.innerHTML=head;return}
const ok=R.filter(r=>r.ok),pos=ok.filter(r=>r.s.pnl>0).length,avg=ok.length?ok.reduce((a,r)=>a+r.s.roi,0)/ok.length:0,S=[...R].sort((a,b)=>(b.ok?b.s.roi:-1e9)-(a.ok?a.s.roi:-1e9));
el.innerHTML=head+(ok.length?`<p>У плюсі <b>${pos} з ${ok.length}</b> пар · середній результат <b class="${cls(avg)}">${avg>0?'+':''}${n2(avg,2)} %</b></p>`:'')+
`<div class="rptw"><table><thead><tr><th>Пара</th><th>Угод</th><th>PnL, %</th><th>Просідання</th><th>Вінрейт</th></tr></thead><tbody>${S.map(r=>r.ok?`<tr><td>${esc(r.p)}</td><td>${r.s.n}</td><td class="${cls(r.s.roi)}">${r.s.roi>0?'+':''}${n2(r.s.roi,2)}</td><td>${n2(r.s.ddp,1)} %</td><td>${n2(r.s.wr,0)} %</td></tr>`:`<tr><td>${esc(r.p)}</td><td colspan="4" class="mu">${esc(r.err||'чекає')}</td></tr>`).join('')}</tbody></table></div>`}
async function mpRun(){const c=cfg(),e=bad(c);if(e){toast(e);return}const L=mpList();if(!L.length){toast('Вкажіть хоча б одну пару.');return}try{localStorage.setItem('ox_mpp',$('#mpp').value)}catch(er){}
MP.busy=1;MP.stop=0;MP.rows=L.map(p=>({p,ok:0}));mpR();
for(const r of MP.rows){if(MP.stop)break;if(!PAIRS[r.p]){r.err='пари немає в списку Orbix';mpR();continue}
const g={...c.g,pair:r.p};try{await mpNeed(dk(g));await new Promise(z=>setTimeout(z,30));const R=bt(g,c.per,c.dep,0);r.s=summ(R,c.dep);r.ok=1}catch(er){r.err='не вдалося: '+(er.message||er)}mpR()}
MP.busy=0;mpR()}
function mpMake(all){const c=cfg(),e=bad(c);if(e){toast(e);return}const L=(MP.rows||[]).filter(r=>r.ok&&(all||r.s.pnl>0)).map(r=>r.p);if(!L.length){toast('Немає пар для створення ботів.');return}
if(!confirm(`Створити ${L.length} paper-ботів з однаковими налаштуваннями?\n\n${L.join(', ')}\n\nКожен бот — окремий; на сервер переводиться кнопкою на картці, як звичайно. Обмежити кількість одночасних угод можна в Профілі → Ліміти ризику.`))return;
for(const p of L)mk({...c.g,pair:p},c.ex);sbots();lst();toast(`Створено ботів: ${L.length}`);go('bots')}
document.addEventListener('click',e=>{const b=e.target.closest('[data-mp]');if(!b)return;const a=b.dataset.mp;if(a==='bt'&&!MP.busy)mpRun();if(a==='x')MP.stop=1;if(a==='mk')mpMake(0);if(a==='mka')mpMake(1)});
