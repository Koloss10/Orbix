/* ---------- «Що потребує уваги» (v62): зведення на головній замість пошуку по картках ----------
   Помилки серверних ботів, ліміти ризику, відставання від бектесту, пробні запуски, дорогі комісії, портфельний бот.
   Кнопка «Перевірити на свіжих даних»: кожен бот з очікуванням Pilot — бектест за останні 30 днів проти очікування. */
const ATN={chk:null,busy:0};
function attnItems(){const L=[];for(const x of bots){const n=esc(x.g.pair);
const e=typeof srvErr==='function'?srvErr(x):null;if(e)L.push(['dn',`${n}: ${esc(e.t)}`]);
if(x.srv&&x.srvSad)L.push(['dn',`${n}: відстає від бектесту — нові угоди призупинено`]);
if(x.srv&&x.tn&&x.srvRl&&x.srvRl.t)L.push(['dn',`${n}: ліміт ризику — ${esc(x.srvRl.t)}`]);
if(typeof trialOn==='function'&&trialOn(x))L.push(['mu',`${n}: пробний запуск${x.srvTrw?' — відстає від бектесту, ордери не ввімкнено':''}`]);
const k=feeStat(x.b&&x.b.tr);if(k&&k.n>=5&&k.sh!=null&&k.sh>.4)L.push(['mu',`${n}: комісія з'їдає ${Math.round(k.sh*100)} % прибутку`])}
const pb=typeof PTS!=='undefined'&&PTS.b;if(pb&&pb.state&&pb.state.err&&pb.state.err!=='history')L.push(['dn','Портфельний тренд: '+({keys:'немає ключа Bybit Demo',order:'перебудову не завершено',server:'помилка сервера'}[pb.state.err]||pb.state.err)]);
return L}
function attnR(){const el=$('#attn');if(!el)return;if(!bots.length){if(ATN.h!==''){ATN.h='';el.innerHTML=''}return}const L=attnItems(),C=ATN.chk;
const h=`<div class="card"><h2>Що потребує уваги</h2>${L.length?L.map(([c,t])=>`<p class="${c}" style="margin:4px 0">${c==='dn'?'⚠ ':'ℹ '}${t}</p>`).join(''):'<p class="mu">Усе гаразд: помилок і відставань від бектесту немає.</p>'}
<div class="row" style="margin-top:8px"><button class="b sm" data-atn="chk" ${ATN.busy?'disabled':''}>${ATN.busy?'Перевіряю…':'Перевірити ботів на свіжих даних'}</button></div>
${C?(C.length?`<div class="rptw" style="margin-top:8px"><table><thead><tr><th>Бот</th><th>30 днів</th><th>Очікування</th><th>Висновок</th></tr></thead><tbody>${C.map(r=>`<tr><td>${esc(r.p)}</td><td class="${cls(r.pnl)}">${f(r.pnl)}</td><td>${r.exp==null?'—':f(r.exp)}</td><td class="${r.k==='bad'?'dn':r.k==='weak'?'':'up'}">${r.v}</td></tr>`).join('')}</tbody></table></div><p class="mu pfh">Бектест кожного бота за останні 30 днів (USDT) проти очікування з Pilot. «Збитковий» — варто перепідібрати в Pilot.</p>`:'<p class="mu">Немає ботів, створених з Pilot, — порівнювати нема з чим.</p>'):''}</div>`;if(h!==ATN.h){ATN.h=h;el.innerHTML=h}}
async function attnCheck(){ATN.busy=1;attnR();const R=[];for(const x of bots){const bx=bxLive(x.g);if(!bx)continue;
try{await mpNeed(dk(x.g));const dep=x.g.base*ladder(x.g)*2,s=summ(bt({...x.g},720,dep,0),dep),exp=bx.b>0?bx.pd*30*x.g.base/bx.b:null;
const k=s.pnl<0?'bad':exp!=null&&s.pnl<exp*.5?'weak':'ok';R.push({p:x.g.pair,pnl:s.pnl,exp,k,v:k==='bad'?'збитковий':k==='weak'?'слабше за бектест':'у нормі'})}
catch(e){R.push({p:x.g.pair,pnl:0,exp:null,k:'weak',v:'немає даних'})}await new Promise(r=>setTimeout(r,20))}
ATN.chk=R;ATN.busy=0;attnR()}
document.addEventListener('click',e=>{if(e.target.closest('[data-atn="chk"]')&&!ATN.busy)attnCheck()});
