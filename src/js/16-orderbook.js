/* ---------- Екран «Стакан» (v51): живий стакан Bybit, стіни, стрічка угод, дельта ----------
   Публічний WebSocket Bybit (без ключів, лише читання): orderbook.50 і publicTrade пари, ф'ючерси USDT (linear).
   Підключення лише поки екран відкритий; перерисовка не частіше 4 разів на секунду. Логіка — 06-orderbook.js. */
const OB={ws:null,pair:localStorage.getItem('ox_obp')||'BTC/USDT',B:obNew(),T:[],st:'',tm:null,ping:null,rt:0,at:0,wk:5};
const obDg=p=>p>=1000?1:p>=10?2:p>=1?4:6;
const obVol=v=>v>=1e6?n2(v/1e6,2)+' млн':v>=1e4?n2(v/1e3,1)+' тис':n2(v,v>=100?0:v>=1?2:4);
function obStop(){clearInterval(OB.tm);clearInterval(OB.ping);OB.tm=OB.ping=null;clearTimeout(OB.rc);if(OB.ws){OB.ws.onclose=null;try{OB.ws.close()}catch(e){}}OB.ws=null}
function obStart(){obStop();OB.B=obNew();OB.T=[];OB.st='Підключаюсь до Bybit…';const s=sym(OB.pair);let ws;
try{ws=new WebSocket('wss://stream.bybit.com/v5/public/linear')}catch(e){OB.st='Не вдалося підключитись: '+e.message;obR();return}OB.ws=ws;
ws.onopen=()=>{OB.rt=0;OB.st='';ws.send(JSON.stringify({op:'subscribe',args:['orderbook.50.'+s,'publicTrade.'+s]}));OB.ping=setInterval(()=>{try{ws.send('{"op":"ping"}')}catch(e){}},20000)};
ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(er){return}if(!m.topic)return;if(m.topic.startsWith('orderbook.'))obApply(OB.B,m);else if(m.topic.startsWith('publicTrade.'))tpAdd(OB.T,m.data);OB.at=Date.now()};
ws.onclose=()=>{clearInterval(OB.ping);if(CUR!=='ob')return;OB.st='Зв\'язок перервано, перепідключаюсь…';OB.rt=Math.min(30,(OB.rt||1)*2);OB.rc=setTimeout(()=>{if(CUR==='ob')obStart()},OB.rt*1000)};
ws.onerror=()=>{OB.st='Помилка зв\'язку з Bybit'};OB.tm=setInterval(()=>{if(!document.hidden)obR()},250);obR()}
function obOpen(){const sel=$('#obp');if(sel&&!sel.options.length){const L=Object.keys(PAIRS).filter(p=>p.endsWith('/USDT')).sort();sel.innerHTML=L.map(p=>`<option${p===OB.pair?' selected':''}>${esc(p)}</option>`).join('')}obStart()}
function obR(){const el=$('#obv');if(!el)return;const V=obView(OB.B,15),W=obWalls(obView(OB.B,50),OB.wk),now=Date.now(),d1=tpDelta(OB.T,now,6e4),d5=tpDelta(OB.T,now,3e5),im=obImb(obView(OB.B,50),.005);
if(!V.mid){el.innerHTML=`<p class="mu">${esc(OB.st||'Чекаю на дані стакану…')}</p>`;return}
const dg=obDg(V.mid),mx=Math.max(1e-12,...V.bids.map(x=>x[1]),...V.asks.map(x=>x[1])),wb=new Set(W.b.map(x=>x.p)),wa=new Set(W.a.map(x=>x.p));
const row=(p,v,s,w)=>`<div class="obr ${s}${w?' obw':''}"><span class="obb" style="width:${Math.min(100,v/mx*100).toFixed(1)}%"></span><b>${n2(p,dg)}</b><span>${w?'<i>стіна</i> ':''}${obVol(v)}</span></div>`;
const pc=x=>`<b class="${x>0?'up':x<0?'dn':''}">${x>0?'+':''}${Math.round(x*100)}%</b>`,big=new Set(tpBig(OB.T,OB.wk));
el.innerHTML=`${OB.st?`<p class="mu">${esc(OB.st)}</p>`:''}<div class="obh"><div><span class="mu">Ціна</span><b>${n2(V.mid,dg)}</b></div><div><span class="mu">Спред</span><b>${n2(V.spr*100,3)}%</b></div><div><span class="mu">Перекіс ±0,5 %</span>${pc(im)}</div><div><span class="mu">Дельта 1 хв</span>${pc(d1.r)}</div><div><span class="mu">Дельта 5 хв</span>${pc(d5.r)}</div></div>
<div class="obg"><div class="obl" role="table" aria-label="Стакан"><div class="obt mu"><span>Ціна</span><span>Обсяг</span></div>${V.asks.slice().reverse().map(([p,v])=>row(p,v,'ask',wa.has(p))).join('')}<div class="obm">${n2(V.mid,dg)}</div>${V.bids.map(([p,v])=>row(p,v,'bid',wb.has(p))).join('')}</div>
<div class="obl obtp" role="table" aria-label="Стрічка угод"><div class="obt mu"><span>Угоди</span><span>Обсяг</span></div>${OB.T.slice(0,31).map(x=>`<div class="obr ${x.s>0?'bid':'ask'}${big.has(x)?' obw':''}"><b>${n2(x.p,dg)}</b><span>${obVol(x.v)}</span></div>`).join('')||'<p class="mu">Угод ще немає.</p>'}</div></div>
<p class="mu pfh">Стіна — заявка щонайменше в ${OB.wk} разів більша за звичайну на екрані. Дельта — агресивні покупки мінус продажі (частка обсягу угод). Перекіс — покупці проти продавців у стакані в межах ±0,5 % від ціни. Стіни можуть зникнути будь-якої миті — це підказка, а не гарантія.</p>`}
document.addEventListener('change',e=>{if(e.target.id==='obp'){OB.pair=e.target.value;try{localStorage.setItem('ox_obp',OB.pair)}catch(er){}obStart()}if(e.target.id==='obk'){OB.wk=+e.target.value||5;obR()}});
