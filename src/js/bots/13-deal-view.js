/* ---------- вигляд угоди на картці бота: статус і головне віконце (драбина з кільцем, табло, графік-фон) ----------
   dealPlan — чистий розрахунок за тими самими правилами, що й рушій (Bot.step): наступні докупівлі від ціни останнього
   виконання, кроки step·smul^k і суми base·lev·bf·mult^k; докупівля досяжна, лише поки лежить до SL і ліквідації від
   поточної середньої; SL на картці — кінцевий, після останньої досяжної докупівлі (як стоп на біржі, mirror.js slStop). */
const VWS=[['ladder','Драбина'],['board','Табло'],['chart','Графік-фон']];
const vwOk=v=>VWS.some(([k])=>k===v)?v:'ladder';
function dealPlan(g,p,px){const d=dOf(g,p)<0?-1:1;g=gOf(g,p);const L=g.lev||1,ft=g.ftk!=null?g.ftk:g.fee||0,bf=p.bf||1,avg=p.cost/p.q;
const pnl0=p.real+d*(p.q*px-p.cost)-ft*p.q*px,pnl=Math.abs(pnl0)<.005?0:pnl0,margin=p.cost/L;
const done=(p.f||[]).filter(e=>e.k==='e').slice(0,p.n).map((e,i)=>({k:i+1,p:e.p})); // після закриття в беззбиток — лише ордери, що лишились
const lim=a=>{const s=a*(1-d*g.sl),q=liqPx(g,a,1,0,0,p.bf||1,d);return q&&(d>0?q>s:q<s)?q:s};
const rest=[];let q=p.q,cost=p.cost,prev=p.last||avg;
if(!p.t1&&!p.dx)for(let k=p.n;k<(g.orders||1);k++){const pr=prev*(1-d*stepAt(g,k)),n=g.base*L*bf*volAt(g,k),c=!!ocOf(g,k);
const ok=!rest.some(r=>!r.ok)&&(d>0?pr>lim(cost/q):pr<lim(cost/q));if(ok){q+=n/pr;cost+=n}rest.push({k:k+1,p:pr,m:n/L,ok,...(c?{c:1}:{})});prev=pr}
const fin=cost/q,sl=p.t1&&p.be?p.be:g.sl>0?fin*(1-d*g.sl):0,liq=liqPx(g,cost,q,p.real||0,0,p.bf||1,d);
const trail=p.ta&&g.trail>0&&p.peak>0;
const tp=trail?p.peak*(1-d*g.trail):p.t1&&p.a1?p.a1*(1+d*(g.tp2||g.tp)):avg*(1+d*g.tp);
const next=rest.find(r=>r.ok)||null,tot=(g.base||0)*bf*ladder(g);
return{d,px,pnl,roe:margin>0?pnl/margin:0,avg,tp,tpKind:trail?'trail':'tp',sl,liq,done,rest,next,n:p.n,orders:g.orders||1,used:margin,tot,
tpGain:p.real+d*(p.q*tp-p.cost)-ft*p.q*tp}}
/* статус бота, як у Veles: помилка → зупинено → очікує зупинки (угода йде, нових не буде) → в угоді → очікує сигналу.
   Нові угоди заборонено: «Пауза до кінця угоди», ліміт угод (грід рахує угоду на старті, DCA — після закриття), стоп із «зупинити бота», ліквідація */
function botEnds(x,open){const g=x.g,b=x.b,gr=!!+g.grd;return!!(x.srvSa||b.wp||b.hs&&(g.sls||gr&&g.qrs!=null&&!+g.qrs)||g.maxd>0&&(b.nd||0)+(open&&!gr?1:0)>=g.maxd)}
function botSt(x){const p=x.b.pos;if(typeof srvErr==='function'&&srvErr(x))return['err','Помилка'];if(!x.on)return['stop','Зупинено'];
const open=!!(p||x.b.gs);if(botEnds(x,open))return open?['end','Очікує зупинки']:['stop','Зупинено'];return open?['deal','В угоді']:['wait','Очікує сигналу']}
const dpx=v=>n2(v,v<1?5:v<100?3:2);
const dpc=(a,b)=>{const r=(a/b-1)*100;return(r>0?'+':r<0?'−':'')+n2(Math.abs(r),Math.abs(r)<10?2:1)+' %'};
const dcol=v=>v>=0?'var(--up)':'var(--dn)';
/* ціль праворуч: TP / трейлінг; ліворуч — наступний ордер, без нього — SL */
const dTgt=P=>P.tpKind==='trail'?'Трейлінг':'TP';
const dLeft=P=>P.next?{t:'Ордер '+P.next.k,to:'ордера '+P.next.k,p:P.next.p,c:'var(--warn)'}:P.sl?{t:'SL',to:'SL',p:P.sl,c:'var(--dn)'}:null;
/* С — кільце PnL і драбина всіх рівнів (прибутковий бік завжди праворуч) */
function dvLadder(x,P){const C=2*Math.PI*42,lt=dLeft(P),pr=P.pnl>=0?Math.min(1,Math.abs(P.px-P.avg)/Math.max(1e-12,Math.abs(P.tp-P.avg))):lt?Math.min(1,Math.abs(P.px-P.avg)/Math.max(1e-12,Math.abs(lt.p-P.avg))):0;
const vs=[P.px,P.tp,P.avg,...P.done.map(o=>o.p),...P.rest.filter(o=>o.ok).map(o=>o.p),...(P.sl?[P.sl]:[])].map(v=>P.d*v),lo=Math.min(...vs),hi=Math.max(...vs),X=v=>14+(P.d*v-lo)/Math.max(1e-12,hi-lo)*292;
let s=`<line x1="14" x2="306" y1="26" y2="26" stroke-width="2" style="stroke:var(--ln)"/><rect y="22" height="8" rx="4" x="${Math.min(X(P.px),X(P.avg))}" width="${Math.abs(X(P.px)-X(P.avg))}" style="fill:${dcol(P.pnl)}"/>`;
const lab=[],free=(x,w)=>!lab.some(([a,b])=>Math.abs(a-x)<(b+w)/2+3);/* підпис не налазить на сусідній: SL і TP — першими */
const dot=(v,t,fill,st,force)=>{const x=X(v),w=String(t).length*6.5+2,ok=t!==''&&(force||free(x,w));if(ok)lab.push([x,w]);return`<circle cx="${x}" cy="26" r="5.5" style="fill:${fill};stroke:${st};stroke-width:1.6"/>${ok?`<text x="${x}" y="50" text-anchor="middle" class="dvt">${t}</text>`:''}`};
if(P.sl)lab.push([X(P.sl),15]);lab.push([X(P.tp),dTgt(P).length*6.5+2]);
if(P.sl)s+=dot(P.sl,'SL','var(--pan2)','var(--dn)',1);
P.done.forEach(o=>s+=dot(o.p,o.k,'var(--mu)','var(--mu)'));P.rest.filter(o=>o.ok).forEach(o=>s+=dot(o.p,o.k,'var(--pan2)',o===P.next?'var(--warn)':'var(--mu)'));
s+=`<line x1="${X(P.avg)}" x2="${X(P.avg)}" y1="16" y2="36" stroke-dasharray="2 2" style="stroke:var(--tx)"/>`+dot(P.tp,dTgt(P),'var(--pan2)','var(--up)',1);
s+=`<polygon points="${X(P.px)-6},6 ${X(P.px)+6},6 ${X(P.px)},15" style="fill:var(--tx)"/>`;
return`<div class="dvr"><svg viewBox="0 0 100 100" width="86" height="86" role="img" aria-label="PnL позиції"><circle cx="50" cy="50" r="42" fill="none" stroke-width="8" style="stroke:var(--ln)"/><circle cx="50" cy="50" r="42" fill="none" stroke-width="8" stroke-linecap="round" transform="rotate(-90 50 50)" stroke-dasharray="${C*Math.max(.02,pr)} ${C}" style="stroke:${dcol(P.pnl)}"/><text x="50" y="50" text-anchor="middle" class="dvv" style="fill:${dcol(P.pnl)}">${f(P.pnl)}</text><text x="50" y="66" text-anchor="middle" class="dvt">${f(P.roe*100,1)} %</text></svg>
<div class="dvs"><div>Ціна <b class="mono">${dpx(P.px)}</b></div><div>Вхід <b class="mono">${dpx(P.avg)}</b></div><div>До ${dTgt(P)} <b class="mono" style="color:var(--up)">${dpc(P.tp,P.px)}</b></div>${lt?`<div>До ${lt.to} <b class="mono" style="color:${lt.c}">${dpc(lt.p,P.px)}</b></div>`:''}</div></div>
<svg class="dvl" viewBox="0 0 320 58" width="100%" role="img" aria-label="Рівні угоди: SL, ордери, вхід, TP і поточна ціна">${s}</svg>`}
/* Н — табло */
function dvBoard(x,P){const lt=dLeft(P),ar=x._lpx&&x._lpx!==P.px?(P.px>x._lpx?'↗':'↘'):'';
const cell=(k,v,s,c)=>`<div class="dbc"><div class="dbk">${k}</div><div class="dbv mono"${c?` style="color:${c}"`:''}>${v}</div><div class="dbs mono">${s}</div></div>`;
return`<div class="dvb">${cell('PnL',f(P.pnl)+(ar?` <span style="color:${P.px>x._lpx===P.d>0?'var(--up)':'var(--dn)'}">${ar}</span>`:''),f(P.roe*100,1)+' % на маржу',dcol(P.pnl))}${cell('Ціна',dpx(P.px),'вхід '+dpx(P.avg))}
${cell('До '+dTgt(P),dpc(P.tp,P.px),dpx(P.tp)+' · '+f(P.tpGain)+' USDT','var(--up)')}${lt?cell('До '+lt.to,dpc(lt.p,P.px),dpx(lt.p)+(P.next?' · '+n2(P.next.m,0)+' USDT':''),lt.c):cell('Ордери',P.n+' з '+P.orders,'усі виконано')}</div>`}
/* З — графік-фон: закриття свічок від початку угоди (не менше 24), рівні TP, вхід, наступний ордер / SL */
function dvChart(x,P){let A=[];try{A=aggC(D[dk(x.g)]||[],x.g.tf||1)}catch(e){}const t0=x.b.pos.f&&x.b.pos.f[0]?x.b.pos.f[0].t:0;
let i0=A.findIndex(c=>c.t>=t0);if(i0<0)i0=A.length;i0=Math.max(0,Math.min(i0-2,A.length-24));const cs=A.slice(i0).map(c=>c.c).slice(-60).concat(P.px),lt=dLeft(P);
const all=[...cs,P.tp,P.avg,...(lt?[lt.p]:[])],lo=Math.min(...all),hi=Math.max(...all),pad=(hi-lo)*.08||hi*.002,Y=v=>10+(hi+pad-v)/(hi-lo+2*pad)*120,X=i=>i*(340/Math.max(1,cs.length-1));
const pts=cs.map((v,i)=>X(i).toFixed(1)+','+Y(v).toFixed(1)).join(' '),c=dcol(P.pnl);
const line=(v,t,col,da)=>`<line x1="0" x2="340" y1="${Y(v)}" y2="${Y(v)}" stroke-dasharray="${da}" style="stroke:${col}"/><text x="6" y="${Y(v)-4}" class="dvt" style="fill:${col}">${t} ${dpx(v)}</text>`;
return`<div class="dvc"><svg viewBox="0 0 340 140" width="100%" preserveAspectRatio="none" role="img" aria-label="Графік ціни з рівнями угоди"><polygon points="0,140 ${pts} 340,140" style="fill:color-mix(in srgb,${c} 14%,transparent)"/>${line(P.tp,dTgt(P),'var(--up)','5 4')}${line(P.avg,'вхід','var(--mu)','2 3')}${lt?line(lt.p,lt.t.toLowerCase(),lt.c,'5 4'):''}<polyline points="${pts}" fill="none" stroke-width="2" style="stroke:${c}"/><circle cx="340" cy="${Y(P.px)}" r="4.5" style="fill:${c}"/></svg>
<div class="dvcp"><b class="mono" style="color:${c}">${f(P.pnl)} USDT</b><span class="mono" style="color:${c}">${f(P.roe*100,1)} % · ${dpx(P.px)}</span></div></div>
<div class="dvch"><span>До ${dTgt(P)} <b class="mono">${dpc(P.tp,P.px)}</b></span>${lt?`<span>До ${lt.to} <b class="mono">${dpc(lt.p,P.px)}</b></span>`:''}<span>Ордери <b class="mono">${P.n} з ${P.orders}</b></span></div>`}
/* головне віконце угоди; без позиції — порожньо */
function dealView(x){const p=x.b.pos;if(!p||!(p.q>0))return'';let c=null;try{c=lastC(dk(x.g))}catch(e){}const px=c&&c.c>0?c.c:p.last;if(!(px>0))return'';
const P=dealPlan(x.g,p,px),v=vwOk(x.vw),h=v==='board'?dvBoard(x,P):v==='chart'?dvChart(x,P):dvLadder(x,P);x._lpx=px;return h}
/* вибір вигляду в меню «⋯» картки */
const vwSel=x=>`<div class="vws" role="group" aria-label="Вигляд угоди на картці"><span class="mu">Вигляд угоди:</span>${VWS.map(([k,t])=>`<button class="b sm tg" data-a="vw" data-v="${k}" data-id="${x.id}" aria-pressed="${vwOk(x.vw)===k}">${t}</button>`).join('')}</div>`;

/* ---------- Грід-бот: драбина, табло, графік (вигляд обирається в «⋯», як для DCA) ----------
   Стан комірок: для серверного бота з біржею — з біржі (x.srvGq: h і ордери, що стоять зараз), інакше — з моделі (b.gs). */
function gridData(x){const b=x.b,s=b.gs,g=x.g;if(!s)return null;let c=null;try{c=lastC(dk(g))}catch(e){}const px=c&&+c.c>0?+c.c:b.lc||s.p0;
const q=x.srvGq&&x.srvGq.t0&&x.tn?x.srvGq:null,L=q&&q.L||s.L,n=L.length-1,h=q?[...q.h].map(Number):s.h,on=new Set();
if(q)for(const k in q.o)on.add(q.o[k].s==='b'?+k:+k+1); // рівень, на якому стоїть ордер біржі
const T=b.tr,rt=T.filter(t=>t.gr&&!t.sl&&!t.liq),rp=rt.reduce((a,t)=>a+t.pnl,0),rn=Math.max(rt.length,b.gn||0),u=b.eqv({c:px})-b.cum,held=h.reduce((a,v,k)=>a+(v!==s.b[k]),0);
return{s,g,L,n,h,q,on,px,rt,rp,rn,u,held,lo:L[0],hi:L[n],st:gridStops(g,L),P:s.P,A:s.A,ct:c&&c.t||s.t0}}
const gpx=v=>n2(v,v<1?5:v<100?3:2);
/* драбина: рівні зверху вниз біля ціни (±8), решта — у розгортанні */
function gridLadder(x,G){const{L,n,h,on,px,q}=G,row=j=>{const buy=j<n&&h[j]===0,sell=j>0&&h[j-1]===1,ex=on.has(j);
const t=buy&&sell?'купівля / продаж':buy?'купівля':sell?'продаж':'—',c=buy&&!sell?'var(--up)':sell&&!buy?'var(--dn)':'var(--mu)';
return`<div class="glr${ex?' gon':''}"><span class="mono">${gpx(L[j])}</span><span style="color:${c}">${t}</span><span class="mu">${q?ex?'на біржі':'чекає черги':''}</span></div>`};
let pi=L.findIndex(v=>v>px);if(pi<0)pi=n+1;const A=[];for(let j=n;j>=0;j--){if(j===pi-1)A.push(`<div class="glp"><span class="mono">${gpx(px)}</span><span>ціна зараз</span></div>`);A.push({j,html:row(j)})}
if(pi===0)A.push(`<div class="glp"><span class="mono">${gpx(px)}</span><span>ціна нижче діапазону</span></div>`);if(pi>n)A.unshift(`<div class="glp"><span class="mono">${gpx(px)}</span><span>ціна вище діапазону</span></div>`);
const near=A.filter(a=>typeof a==='string'||Math.abs(a.j-pi)<=8).map(a=>typeof a==='string'?a:a.html).join(''),all=A.map(a=>typeof a==='string'?a:a.html).join('');
return`<div class="gld" role="list" aria-label="Рівні грід-бота">${near}</div>${n>17?`<details class="gldm"><summary>Усі ${n+1} рівнів</summary><div class="gld">${all}</div></details>`:''}
<p class="mu" style="margin:6px 0 0;font-size:12px">${q?`На Bybit Demo стоять ${on.size} найближчих ордерів; решта виставляються, коли ціна підходить.`:'Купівлі — нижче ціни, продажі — на рівень вище купленого.'}</p>`}
/* табло: оберти, результат, позиція, комірки, діапазон, стоп, тривалість */
function gridBoard(x,G){const{rp,rn,u,P,A,held,n,px,lo,hi,st,s}=G,cell=(k,v,sub,c)=>`<div class="dbc"><div class="dbk">${k}</div><div class="dbv mono"${c?` style="color:${c}"`:''}>${v}</div><div class="dbs mono">${sub}</div></div>`;
const pos=Math.max(0,Math.min(100,(px-lo)/(hi-lo)*100)),sl=st.lo&&st.hi?Math.min(Math.abs(px/st.lo-1),Math.abs(st.hi/px-1)):st.lo?px/st.lo-1:st.hi?st.hi/px-1:0,dur=Math.max(0,G.ct-s.t0);
return`<div class="dvb">${cell('Обертів',String(rn),f(rp)+' USDT',dcol(rp))}${cell('Відкритий результат',f(u),'разом '+f(rp+u)+' USDT',dcol(u))}
${cell('Позиція',P?(P>0?'Long':'Short'):'немає',P?(+Math.abs(P).toPrecision(4))+' по '+gpx(A):'—',P>0?'var(--up)':P<0?'var(--dn)':'')}${cell('Комірок у роботі',held+' з '+n,'крок ≈ '+n2(gridStep(x.g)*100,2)+' %')}
${cell('Ціна в діапазоні',n2(pos,0)+' %',gpx(lo)+' … '+gpx(hi),px<lo||px>hi?'var(--dn)':'')}${cell('До стопу',sl?n2(sl*100,1)+' %':'—',st.lo||st.hi?gpx(st.lo||st.hi):'без стопу',sl&&sl<.02?'var(--dn)':'')}
${cell('До нижньої межі',n2((px/lo-1)*100,1)+' %','до верхньої '+n2((hi/px-1)*100,1)+' %')}${cell('Сітка працює',dur>864e5?n2(dur/864e5,1)+' дн.':n2(dur/36e5,1)+' год','з '+new Date(s.t0).toLocaleDateString('uk-UA'))}</div>`}
/* графік: закриття свічок від старту сітки, рівні (зелені — купівлі нижче ціни, червоні — продажі вище), межі, стоп, останні виконання */
function gridChart(x,G){const{L,n,px,lo,hi,st,s,rt,u}=G;let C=[];try{C=aggC(D[dk(x.g)]||[],x.g.tf||1)}catch(e){}let i0=C.findIndex(c=>c.t>=s.t0);if(i0<0)i0=C.length;i0=Math.max(0,Math.min(i0-2,C.length-24));
const cs=C.slice(i0).slice(-80),cl=cs.map(c=>c.c).concat(px),T0=cs.length?cs[0].t:s.t0,T1=cs.length?cs[cs.length-1].t:s.t0;
const all=[...cl,lo,hi,...(st.lo?[st.lo]:[]),...(st.hi?[st.hi]:[])],mn=Math.min(...all),mx=Math.max(...all),pad=(mx-mn)*.06||mx*.002,Y=v=>8+(mx+pad-v)/(mx-mn+2*pad)*124,X=i=>i*(340/Math.max(1,cl.length-1)),XT=t=>T1>T0?(t-T0)/(T1-T0)*340*(cl.length-2)/Math.max(1,cl.length-1):0;
const k=Math.max(1,Math.ceil((n+1)/30)),lv=L.map((v,j)=>j%k&&j!==n?'':`<line x1="0" x2="340" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke-width="${j===0||j===n?1.4:.7}" stroke-dasharray="${j===0||j===n?'5 4':'2 3'}" style="stroke:${v<px?'var(--up)':'var(--dn)'};opacity:${j===0||j===n?.9:.55}"/>`).join('');
const sl=[st.lo,st.hi].filter(Boolean).map(v=>`<line x1="0" x2="340" y1="${Y(v)}" y2="${Y(v)}" stroke-dasharray="6 3" style="stroke:var(--dn)"/><text x="334" y="${Y(v)-4}" text-anchor="end" class="dvt" style="fill:var(--dn)">стоп ${gpx(v)}</text>`).join('');
const mk=rt.slice(-24).flatMap(t=>(t.f||[]).filter(f=>f.t>=T0).map(f=>{const buy=(f.k==='e')===(t.d>0);return`<circle cx="${XT(f.t).toFixed(1)}" cy="${Y(f.p).toFixed(1)}" r="2.6" style="fill:${buy?'var(--up)':'var(--dn)'}"/>`})).join('');
const pts=cl.map((v,i)=>X(i).toFixed(1)+','+Y(v).toFixed(1)).join(' '),c=dcol(u);
return`<div class="dvc"><svg viewBox="0 0 340 140" width="100%" preserveAspectRatio="none" role="img" aria-label="Графік ціни з рівнями гріда">${lv}${sl}<text x="6" y="${Y(hi)-4}" class="dvt" style="fill:var(--dn)">верхня ${gpx(hi)}</text><text x="6" y="${Y(lo)+11}" class="dvt" style="fill:var(--up)">нижня ${gpx(lo)}</text>
<polyline points="${pts}" fill="none" stroke-width="2" style="stroke:var(--tx)"/>${mk}<circle cx="340" cy="${Y(px)}" r="4.5" style="fill:${c}"/></svg>
<div class="dvcp"><b class="mono" style="color:${c}">${f(u)} USDT</b><span class="mono">${gpx(px)}</span></div></div>
<div class="dvch"><span>Обертів <b class="mono">${G.rn}</b></span><span>Прибуток сітки <b class="mono">${f(G.rp)}</b></span><span>Рівнів <b class="mono">${n+1}</b></span></div>`}
/* грід-бот на картці: вигляд з «⋯»; без сітки — пояснення */
function gridView(x){const b=x.b,g=x.g,G=gridData(x);if(!G){const st=b.tr.filter(t=>t.sl||t.liq),rt=b.tr.filter(t=>t.gr&&!t.sl&&!t.liq),rp=rt.reduce((a,t)=>a+t.pnl,0);
return`<p class="mu bwait">${st.length&&b.hs&&!+g.qrs?'Сітку закрито стопом за діапазоном — бот зупинено.':'Сітка запуститься після закриття свічки '+tfl(g.tf)+'.'}</p>${rt.length?`<p class="mu" style="margin:0">Обертів комірок: ${Math.max(rt.length,b.gn||0)}, прибуток ${f(rp)} USDT</p>`:''}`}
const v=vwOk(x.vw);return v==='board'?gridBoard(x,G):v==='chart'?gridChart(x,G):gridLadder(x,G)}
