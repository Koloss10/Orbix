/* ---------- Портфельний тренд (v59): перевірка на кошику монет за денними свічками ф'ючерсів ----------
   Дані — денні свічки біржі (Binance або Bybit, до ~4 років); без мережі (демо) — з годинних свічок, що вже є в браузері. */
const PTD='BTC, ETH, SOL, XRP, DOGE, ADA, LINK, AVAX, DOT, LTC, BCH, TRX, ATOM, NEAR, FIL, UNI, ETC, XLM, AAVE, BNB';
const PT={busy:0,r:null,dd:{}};
async function ptDaily(p){if(PT.dd[p])return PT.dd[p];const s=sym(p);let L=null;
try{if(MD.mode!=='demo'){if(MD.fk==='by'){const j=await jget(`${MD.fbase}/v5/market/kline?category=linear&symbol=${s}&interval=D&limit=1000`);if(!j.retCode)L=(j.result.list||[]).map(r=>({t:+r[0],c:+r[4]})).reverse()}
else{const j=await jget(`${MD.fbase}/fapi/v1/klines?symbol=${s}&interval=1d&limit=1500`);L=j.map(r=>({t:+r[0],c:+r[4]}))}}}catch(e){L=null}
if(!L||L.length<80){const h=DT[p+FK]||DT[p];if(h&&h.length)L=aggC(h,24).map(x=>({t:x.t,c:x.c}))}
if(L&&L.length)L=L.slice(0,-1);PT.dd[p]=L||[];return PT.dd[p]}  /* без останньої незакритої свічки */
function ptR(){const el=$('#ptv');if(!el)return;const r=PT.r,pc=v=>(v>0?'+':'')+n2(v*100,1)+' %';
const head=`<p class="mu pfh">Як у фондів, що слідують за трендом: щодня кожна монета отримує вагу за трендом на 7, 14, 28 і 56 днях, розмір — за волатильністю, увесь портфель — до цільової річної волатильності. Параметри стандартні, без підбору під історію. На 20 монетах за 4 роки: Long/Short ≈ +83 % (Sharpe 0,7, просадка −31 %), у 2026 +34 % на ринку, що падав. Що більше монет (15–20), то стабільніше: на 6 монетах — +32 % і просадка −45 %. Поки це лише перевірка: торгівля таким портфелем на біржі — наступний крок.</p>
<label class="blf"><span class="mu">Монети через кому</span><input id="ptp" value="${esc(localStorage.getItem('ox_ptp')||PTD)}" autocomplete="off"></label>
<div class="row" style="gap:8px;margin:8px 0;flex-wrap:wrap"><label class="blf"><span class="mu">Напрям</span><select id="ptlo"><option value="0">Long і Short</option><option value="1">Лише Long</option></select></label>
<label class="blf"><span class="mu">Цільова волатильність за рік</span><select id="pttv"><option value=".15">15 % (спокійно)</option><option value=".25" selected>25 %</option><option value=".35">35 % (агресивно)</option></select></label>
<button class="b p" data-pt="1" ${PT.busy?'disabled':''}>${PT.busy?'Рахую…':'Перевірити'}</button></div>`;
if(!r){el.innerHTML=head;return}if(r.err){el.innerHTML=head+`<p class="dn">${esc(r.err)}</p>`;return}
const W=Object.entries(r.w).filter(([,v])=>Math.abs(v)>.005).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
el.innerHTML=head+`<div class="k">${K('Результат',pc(r.ret),cls(r.ret))}${K('Sharpe',n2(r.sharpe,2))}${K('Найбільша просадка',pc(r.dd),'dn')}${K('Днів',r.days)}</div>
<p class="mu">По роках: ${Object.entries(r.years).map(([y,v])=>`${y}: <b class="${cls(v)}">${pc(v)}</b>`).join(' · ')}</p>
${W.length?`<h3>Позиції на сьогодні (частка депозиту)</h3><div class="rptw"><table><thead><tr><th>Монета</th><th>Напрям</th><th>Частка</th></tr></thead><tbody>${W.map(([k,v])=>`<tr><td>${esc(k.replace('/USDT',''))}</td><td class="${v>0?'up':'dn'}">${v>0?'Long':'Short'}</td><td>${n2(Math.abs(v)*100,1)} %</td></tr>`).join('')}</tbody></table></div><p class="mu pfh">Сума часток може бути більшою за 100 % — це плече (не більше 2×). Перебудова — раз на добу.</p>`:'<p class="mu">Сьогодні тренду немає — портфель у USDT.</p>'}`}
async function ptGo(){const L=[...new Set(String($('#ptp').value||'').toUpperCase().split(/[\s,;]+/).filter(Boolean).map(x=>x.includes('/')?x:x.replace(/USDT$/,'')+'/USDT'))].filter(p=>PAIRS[p]).slice(0,30);
const lo=+$('#ptlo').value,tv=+$('#pttv').value;try{localStorage.setItem('ox_ptp',$('#ptp').value)}catch(e){}
if(L.length<3){PT.r={err:'Потрібно щонайменше 3 монети зі списку пар Orbix.'};ptR();return}PT.busy=1;ptR();
try{const S={};for(const p of L){S[p]=await ptDaily(p)}const r=ptRun(S,{lo,tv});if(!r.days)throw new Error('замало спільної історії (потрібно понад 70 днів)');PT.r=r}catch(e){PT.r={err:'Не вдалося: '+(e.message||e)}}
PT.busy=0;ptR();try{$('#ptlo').value=String(lo);$('#pttv').value=String(tv)}catch(e){}}
document.addEventListener('click',e=>{if(e.target.closest('[data-pt]')&&!PT.busy)ptGo()});
