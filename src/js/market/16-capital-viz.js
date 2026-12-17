/* ---------- «Великий капітал»: статистика плитками з графіками (v64) ----------
   Плитка = назва, головне число, рядок пояснення (на дотик чи наведення показує точку графіка) і графік:
   спарклайн (рівень у часі), стовпці навколо нуля (приплив / відтік), шкала (індекс 0–100), смуга часток Long / Short.
   Колір лише за змістом: зелений — приплив / Long, червоний — відтік / Short, акцент — нейтральна лінія. Знак +/− і ▲▼ дублюють колір. */
const CV={W:300,H:72};
const cvDay=t=>new Date(t).toLocaleDateString('uk-UA',{day:'numeric',month:'short'});
const cvHour=t=>new Date(t).toLocaleTimeString('uk-UA',{hour:'2-digit',minute:'2-digit'});
const cvUsd=v=>v>=1e9?n2(v/1e9,1)+' млрд $':n2(v/1e6,0)+' млн $';
const cvSign=(v,d=0)=>(v>0?'+':v<0?'−':'')+n2(Math.abs(v),d);
const cvAttr=(tips,def)=>`data-tips="${esc(JSON.stringify(tips))}" data-def="${esc(def)}" role="img" aria-label="${esc(def)}"`;
function cvSpark(vals,tips,def){if(vals.length<2)return'';const{W,H}=CV,mn=Math.min(...vals),r=Math.max(...vals)-mn||1;
const P=vals.map((v,i)=>[i*W/(vals.length-1),H-6-(v-mn)/r*(H-16)]),d=P.map((p,i)=>(i?'L':'M')+p[0].toFixed(1)+' '+p[1].toFixed(1)).join(''),e=P[P.length-1];
return`<svg class="cv" viewBox="0 0 ${W} ${H}" ${cvAttr(tips,def)}><defs><linearGradient id="cvag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--ac)" stop-opacity=".35"/><stop offset="1" stop-color="var(--ac)" stop-opacity="0"/></linearGradient></defs>`
+`<path class="cva" d="${d}L${W} ${H}L0 ${H}Z"/><path class="cvp" d="${d}"/><line class="cvx" x1="-9" x2="-9" y1="0" y2="${H}"/><circle class="cvd" cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="4"/></svg>`}
function cvBars(vals,tips,def){const n=vals.length;if(!n)return'';const{W,H}=CV,m=Math.max(...vals.map(Math.abs))||1,z=H/2,bw=W/n,g=Math.min(8,bw*.3);
return`<svg class="cv" viewBox="0 0 ${W} ${H}" ${cvAttr(tips,def)}><line class="cvz" x1="0" x2="${W}" y1="${z}" y2="${z}"/>`
+vals.map((v,i)=>{const h=Math.max(2,Math.abs(v)/m*(z-4));return`<rect class="${v>=0?'up':'dn'}" x="${(i*bw+g/2).toFixed(1)}" y="${(v>=0?z-h:z).toFixed(1)}" width="${(bw-g).toFixed(1)}" height="${h.toFixed(1)}" rx="2"/>`}).join('')
+`<line class="cvx" x1="-9" x2="-9" y1="0" y2="${H}"/></svg>`}
function cvGauge(v){v=Math.max(0,Math.min(100,Math.round(+v)||0));const a=Math.PI*(1-v/100),x=60+40*Math.cos(a),y=58-40*Math.sin(a);
return`<svg class="cv cvg" viewBox="0 0 120 66" role="img" aria-label="Страх і жадібність: ${v} з 100"><defs><linearGradient id="cvgg"><stop offset="0" stop-color="var(--dn)"/><stop offset=".5" stop-color="var(--warn,#FBBF24)"/><stop offset="1" stop-color="var(--up)"/></linearGradient></defs>`
+`<path d="M14 58A46 46 0 0 1 106 58" fill="none" stroke="url(#cvgg)" stroke-width="9" stroke-linecap="round"/><line class="cvn" x1="60" y1="58" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/><circle class="cvh" cx="60" cy="58" r="5"/></svg>`}
function cvSplit(l,s,ll,sl){const t=(+l||0)+(+s||0),p=t?Math.round(l/t*100):50;
return`<div class="cvs" role="img" aria-label="${esc(ll)} ${p} %, ${esc(sl)} ${100-p} %"><i class="up" style="width:${p}%"></i><i class="dn" style="width:${100-p}%"></i></div><div class="cvsl"><span>▲ <b class="cvw">${esc(ll)} </b>${p}%</span><span><b class="cvw">${esc(sl)} </b>${100-p}% ▼</span></div>`}
const cvTile=(ttl,val,cl,note,chart,wide)=>`<div class="ct${wide?' w2':''}"><div class="ctk">${esc(ttl)}</div><div class="ctv ${cl}">${val}</div><div class="cvr mu">${esc(note)}</div>${chart}</div>`;
function capViz(d){const T=[],old=a=>[...a].reverse();
if(d.st.length>8){const a=+d.st[0].v,b=+d.st[7].v,ch=(a/b-1)*100,s=old(d.st.slice(0,30));
T.push(cvTile('Стейблкоїни: нові гроші за 7 днів',cvSign(a-b)+' млн $',cls(ch),`${cvSign(ch,2)} % · ${ch>0?'гроші заходять у крипту':'гроші виходять'}`,
cvSpark(s.map(x=>+x.v),s.map(x=>`${cvDay(x.t)}: ${n2(+x.v/1000,1)} млрд $`),'Загальний обсяг стейблкоїнів'),1))}
for(const [k,a] of [['BTC',d.eb],['ETH',d.ee]])if(a.length){const s5=a.slice(0,5).reduce((x,y)=>x+ +y.v,0),s=old(a.slice(0,10));
T.push(cvTile(`ETF ${k}: 5 днів`,cvSign(s5)+' млн $',cls(s5),`за день ${cvSign(+a[0].v)} млн $ · Farside`,cvBars(s.map(x=>+x.v),s.map(x=>`${cvDay(x.t)}: ${cvSign(+x.v)} млн $`),`Щоденні потоки ETF ${k}`)))}
if(d.fg.length){const v=+d.fg[0].v;T.push(cvTile('Страх і жадібність',`${v}<small> / 100</small>`,'',v<=25?'Сильний страх':v<=45?'Страх':v<55?'Нейтрально':v<75?'Жадібність':'Сильна жадібність',cvGauge(v)))}
if(d.cb.length){const s=old(d.cb.slice(0,24)),m=s.reduce((x,y)=>x+ +y.v,0)/s.length*100;
T.push(cvTile('Премія Coinbase, 24 год',cvSign(m,2)+' %',cls(m),m>0?'американці купують':'американці продають',cvBars(s.map(x=>+x.v*100),s.map(x=>`${cvHour(x.t)}: ${cvSign(+x.v*100,3)} %`),'Премія Coinbase щогодини')))}
if(d.tb.length){const r=+d.tb[0].v,l=+(d.tb[0].meta||{}).long||0;T.push(cvTile('Топ-трейдери Binance, BTC',n2(r,2),'','Long / Short',cvSplit(l,1-l,'Long','Short')))}
for(const [k,a] of [['BTC',d.hb],['ETH',d.he]])if(a.length){const v=+a[0].v,m=a[0].meta||{};
T.push(cvTile(`Кити Hyperliquid, ${k}`,(v>0?'+':'−')+cvUsd(Math.abs(v)),v>0?'up':'dn',`чистий ${v>0?'Long':'Short'} · ${m.acc||0} рахунків`,cvSplit(m.long||0,m.short||0,'Long','Short')))}
return T.length?`<div class="cg">${T.join('')}</div>`:''}
/* дотик чи наведення на графік → у рядку пояснення значення цієї точки й вертикальна мітка */
function cvHover(e){const s=e.target.closest&&e.target.closest('svg.cv[data-tips]');if(!s)return;const tips=JSON.parse(s.dataset.tips),r=s.getBoundingClientRect(),n=tips.length;
const i=Math.max(0,Math.min(n-1,Math.floor((e.clientX-r.left)/r.width*n))),x=CV.W*(n>1&&s.querySelector('.cvp')?i/(n-1):(i+.5)/n),c=s.querySelector('.cvx'),o=s.closest('.ct').querySelector('.cvr');
c.setAttribute('x1',x);c.setAttribute('x2',x);c.classList.add('on');if(!o.dataset.def)o.dataset.def=o.textContent;o.textContent=tips[i]}
function cvLeave(e){const s=e.target.closest&&e.target.closest('svg.cv[data-tips]');if(!s||e.target!==s)return;const c=s.querySelector('.cvx'),o=s.closest('.ct').querySelector('.cvr');
c.classList.remove('on');if(o.dataset.def)o.textContent=o.dataset.def}
