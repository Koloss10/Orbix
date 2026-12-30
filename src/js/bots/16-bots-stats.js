/* ---------- список ботів (фільтри, сортування, розгорнуті налаштування) і статистика за період ---------- */
/* налаштування бота коротко: біржа й маржа, вхід, сітка (кожен ордер: відступ від входу, обсяг, умови), вихід */
function cfgHtml(x){const g={...DEF,...x.g},L=[],pc=v=>n2(v*100,2).replace(/,?0+$/,'')+' %',row=(k,v)=>`<div class="tr"><span class="mu">${k}</span><span>${v}</span></div>`;
L.push(row('Біржа · ринок',`${esc(x.ex||'')} · ${g.fut?'ф’ючерси':'спот'}${g.fut?` · ${g.lev}× · ${g.mg==='c'?'перехресна':'ізольована'} маржа`:''}`));
L.push(row('Сума на бота',n2(g.base*ladder(g),2)+' USDT'));
if(gridOn(g)){L.push(row('Тип','Грід · '+(g.d>0?'Long':g.d<0?'Short':'нейтральний')));L.push(row('Діапазон від ціни запуску','−'+pc(g.qlo)+' … +'+pc(g.qhi)));L.push(row('Рівні',`${g.qn} · ${+g.qg?'геометричні':'арифметичні'} · крок ≈ ${pc(gridStep(g))}`));
L.push(row('Стоп за діапазоном',g.qsl>0?pc(g.qsl):'немає'));L.push(row('Вихід з діапазону',+g.qrs?'перезапуск сітки':'зупинка'));return`<details class="bcfg"><summary>Налаштування бота</summary><div class="cfgb">${L.join('')}</div></details>`}
L.push(row('Вхід',g.flx&&csOn(g.fe)?'гнучкі: '+esc(csName(g.fe))+(g.fe.length>1?` (+${g.fe.length-1} груп «або»)`:''):esc(g.sg.map(k=>SGN[k]).join(', '))+` · мін. ${g.k}`));
const O=gridOffs(g),sg=g.d<0?'+':'−';let o='';const sv=Array.from({length:g.orders},(_,k)=>volAt(g,k)),ss=sv.reduce((a,b)=>a+b,0);
for(let k=0;k<g.orders;k++){const C=ocOf(g,k);o+=`<div class="tr"><span>Ордер ${k+1}: ${k?sg+pc(O[k-1]):'вхід'}</span><span>${n2(sv[k]/ss*100,1)} %</span></div>${C?`<div class="chips">${csIsNew(C)?`<span class="chip">${esc(csName(C))}</span>`:C.map(c=>`<span class="chip">${esc((OCI[c.i]||[c.i])[0])} ${c.op} ${c.v}</span>`).join('')}</div>`:''}`}
L.push(`<div class="cfgo"><b>Сітка</b>${o}</div>`);
L.push(row('Тейк',tpsOn(g)?g.tps.map(([p,s])=>`${pc(p)} → ${pc(s)}`).join(' · '):pc(g.tp)+(g.trail>0?` + трейлінг ${pc(g.trail)}`:'')+(g.s1>0?` · Multi-TP`:'')));
if(g.flx&&csOn(g.fx))L.push(row('Тейк за сигналом',esc(csName(g.fx))+` (мін. ${pc(g.xmin||0)})`));
L.push(row('Стоп',pc(g.sl)+(csOn(g.fsl)?' · за сигналом: '+esc(csName(g.fsl)):'')+(g.sls?' · зупиняє бота':'')));
return`<details class="bcfg"><summary>Налаштування бота</summary><div class="cfgb">${L.join('')}</div></details>`}
/* фільтри списку «Мої боти» */
var BLF={st:'',ex:'',d:'',so:''}; // var: список може малюватись до виконання цього модуля
function blFilter(list){if(!BLF)return list;const q=($('#bq')&&$('#bq').value||'').trim().toUpperCase();let L=list.filter(x=>(!q||x.g.pair.includes(q)||(x.name||'').toUpperCase().includes(q))&&(!BLF.st||botSt(x)[0]===BLF.st)&&
(!BLF.ex||(BLF.ex==='srv'?!!x.srv:BLF.ex==='loc'?!x.srv:String(x.ex).toLowerCase().includes(BLF.ex)))&&(BLF.d===''||String(+x.g.d)===BLF.d));
if(BLF.so==='pnl')L=[...L].sort((a,b)=>bv(b)-bv(a));else if(BLF.so==='new')L=[...L].sort((a,b)=>(b.t0||0)-(a.t0||0));else if(BLF.so==='pair')L=[...L].sort((a,b)=>a.g.pair.localeCompare(b.g.pair));return L}
function blfHtml(){const s=(k,t,o)=>`<label class="blf"><span class="mu">${t}</span><select data-f="${k}">${o.map(([a,b])=>`<option value="${a}">${b}</option>`).join('')}</select></label>`;
return s('st','Статус',[['','Усі'],['deal','В угоді'],['end','Очікує зупинки'],['wait','Очікує сигналу'],['stop','Зупинено'],['err','Помилка']])+s('ex','Де',[['','Усі'],['srv','Сервер 24/7'],['loc','У браузері'],['bybit','Bybit'],['binance','Binance']])+
s('d','Напрям',[['','Усі'],['1','Long'],['-1','Short'],['0','Нейтральний']])+s('so','Сортувати',[['','За статусом'],['pnl','За PnL'],['new','Нові спершу'],['pair','За парою']])}
/* статистика за період: закриті угоди всіх ботів — стовпчики по днях і частка прибутку кожного бота */
var SPER=[['1','24 год'],['7','7 днів'],['30','Місяць'],['90','3 міс.'],['180','6 міс.'],['365','Рік'],['0','Усе']];var SPD='30';
function staPeriod(){const el=$('#sp');if(!el)return;const now=Date.now(),from=+SPD?now-SPD*864e5:0,T=[];
for(const x of bots)for(const t of x.b.tr)if(t.ts>=from&&!t.cx)T.push({x,t});const n=T.length,pnl=T.reduce((a,r)=>a+r.t.pnl,0),w=T.filter(r=>r.t.pnl>0).length;
const days={};for(const r of T){const d=new Date(r.t.ts).toISOString().slice(0,10);days[d]=(days[d]||0)+r.t.pnl}
const D=Object.keys(days).sort(),mx=Math.max(1e-9,...D.map(d=>Math.abs(days[d]))),BW=D.length?Math.max(3,Math.min(18,300/D.length)):10,H=90;
const bars=D.length?`<svg class="spb" viewBox="0 0 ${D.length*(BW+2)+2} ${H+14}" preserveAspectRatio="none" role="img" aria-label="PnL по днях">${D.map((d,i)=>{const v=days[d],h=Math.abs(v)/mx*(H/2-2);return`<rect class="${v<0?'n':'p'}" x="${2+i*(BW+2)}" y="${v<0?H/2:H/2-h}" width="${BW}" height="${Math.max(1,h)}" rx="2"><title>${d}: ${f(v)}</title></rect>`}).join('')}<line x1="0" x2="${D.length*(BW+2)+2}" y1="${H/2}" y2="${H/2}"></line><text x="2" y="${H+12}">${D[0].slice(5).split('-').reverse().join('.')}</text><text x="${D.length*(BW+2)}" y="${H+12}" text-anchor="end">${D[D.length-1].slice(5).split('-').reverse().join('.')}</text></svg>`:'<p class="mu">За цей період закритих угод немає.</p>';
const by=new Map;for(const r of T)by.set(r.x,(by.get(r.x)||0)+r.t.pnl);const P=[...by].filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]),ps=P.reduce((a,b)=>a+b[1],0),COL=['var(--ac)','var(--up)','var(--ac2)','#f5a524','#a78bfa','#f472b6','#60a5fa'];
let a0=0;const pie=P.length?`<svg class="spc" viewBox="0 0 100 100" role="img" aria-label="Частка прибутку ботів">${P.map(([x,v],i)=>{const a1=a0+v/ps*2*Math.PI,lg=a1-a0>Math.PI?1:0,p=(a)=>`${(50+42*Math.sin(a)).toFixed(2)} ${(50-42*Math.cos(a)).toFixed(2)}`;const d=P.length===1?'M50 8 A42 42 0 1 1 49.99 8 Z':`M50 50 L${p(a0)} A42 42 0 ${lg} 1 ${p(a1)} Z`;a0=a1;return`<path d="${d}" fill="${COL[i%COL.length]}"><title>${esc(ttl(x))}: ${f(v)}</title></path>`}).join('')}</svg><div class="spl">${P.map(([x,v],i)=>`<div class="tr"><span><i style="background:${COL[i%COL.length]}"></i>${esc(x.g.pair)} ${!x.g.d?'N':x.g.d<0?'S':'L'}</span><span class="mono up">${f(v)}</span></div>`).join('')}</div>`:'';
el.innerHTML=`<div class="spp" role="group" aria-label="Період">${SPER.map(([v,t])=>`<button type="button" class="b sm${v===SPD?' p':''}" data-sp="${v}" aria-pressed="${v===SPD}">${t}</button>`).join('')}</div>
<div class="k">${K('Закрито угод',n)}${K('Прибуток, USDT',f(pnl),cls(pnl))}${K('Win rate',(n?w/n*100:0).toFixed(0)+'%')}${K('Ботів з угодами',by.size)}</div><h3>PnL по днях</h3>${bars}${P.length?`<h3>Прибуток за ботами</h3><div class="spg">${pie}</div>`:''}${staMore(T)}`}
/* розширена статистика періоду: profit factor, тривалість угод, funding, найкращий / найгірший результат, серія збитків, пари */
function staMore(T){if(!T.length)return'';let gp=0,gl=0,fd=0,dur=0,dn=0,run=0,worst=0,best=-Infinity,low=Infinity;const pr={};
for(const{x,t}of[...T].sort((a,b)=>a.t.ts-b.t.ts)){const v=t.pnl;if(v>0){gp+=v;run=0}else{gl-=v;run++;worst=Math.max(worst,run)}best=Math.max(best,v);low=Math.min(low,v);fd+=t.fd||0;
const t0=t.f&&t.f[0]&&t.f[0].t;if(t0&&t.ts>=t0){dur+=t.ts-t0;dn++}const k=t.pr||x.g.pair;(pr[k]=pr[k]||{n:0,p:0,w:0}).n++;pr[k].p+=v;if(v>0)pr[k].w++}
const PR=Object.entries(pr).sort((a,b)=>b[1].p-a[1].p),hr=dn?dur/dn/36e5:0,dt=hr>=48?n2(hr/24,1)+' дн':hr>=1?n2(hr,1)+' год':n2(hr*60,0)+' хв';
return`<h3>Детальніше</h3><div class="k">${K('Profit factor',gl?n2(gp/gl,2):gp?'∞':'—')}${K('Середня угода триває',dn?dt:'—')}${K('Найкраща / найгірша угода',`${f(best)} / ${f(low)}`)}${K('Збиткових поспіль, макс.',worst)}${fd?K('Funding (у результаті)',f(-fd),cls(-fd)):''}</div>
${PR.length>1?`<div class="rptw"><table><thead><tr><th>Пара</th><th>Угод</th><th>Win rate</th><th>Прибуток, USDT</th></tr></thead><tbody>${PR.map(([k,r])=>`<tr><td>${esc(k)}</td><td>${r.n}</td><td>${n2(r.w/r.n*100,0)} %</td><td class="${cls(r.p)}">${f(r.p)}</td></tr>`).join('')}</tbody></table></div>`:''}`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-sp]');if(!b)return;SPD=b.dataset.sp;staPeriod()});
{const bl=$('#blfs');if(bl){bl.innerHTML=blfHtml();bl.addEventListener('change',e=>{const k=e.target.dataset.f;if(!k)return;BLF[k]=e.target.value;lst()})}}
