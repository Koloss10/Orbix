/* ---------- Сигнальні рівні в стакані (логіка — 07-ob-siglev.js) ----------
   Клавіша A над ціною, кнопка «Сигнал» і клік або панель на телефоні. Діє, поки відкрито екран «Стакан» (дані йдуть лише тоді).
   Сховище — localStorage ox_sig. */
const SG={S:(()=>{try{return sgStore(localStorage.getItem('ox_sig'))}catch(e){return{}}})(),md:0};
const sgL=pair=>SG.S[pair]||[];
function sgSet(pair,L){const{[pair]:_x,...rest}=SG.S;SG.S=L.length?{...rest,[pair]:L}:rest;try{localStorage.setItem('ox_sig',JSON.stringify(SG.S))}catch(e){}}
function sgAt(p,q=PQ){SG.md=0;const V=q.V||{},r=sgToggle(sgL(q.pair),q.tk?mnRound(p,q.tk):p,V.mid,V.mid?obStep(V):0);if(r.error)toast(r.error);else{sgSet(q.pair,r.L);toast(r.off?'Сигнальний рівень знято':`Сигнал на ${n2(p,obDg(p))}: діє, поки відкрито «Стакан»`)}obTbR(q);sgR();obR()}
/* нові угоди пари (потік publicTrade): без очікування перемальовування, тож працює і в неактивній вкладці браузера */
function sgFeed(q,D){const L=sgL(q.pair);if(!L.length||!D||!D.length)return;const P=D.map(x=>+x.p).filter(x=>x>0);if(!P.length)return;
const r=sgCheck(L,Math.min(...P),Math.max(...P),Date.now());if(!r.fired.length)return;sgSet(q.pair,r.L);
beep('sig');try{if(navigator.vibrate)navigator.vibrate([200,80,200])}catch(e){}toast(`${q.pair}: ціна дійшла до ${r.fired.map(x=>n2(x.p,obDg(x.p))).join(', ')}`);sgR()}
/* мітки на драбині й графіку; f — щойно спрацював (рядок підсвічено) */
const sgMarks=q=>sgL(q.pair).map(x=>({p:x.p,t:x.h?'🔔 був':'🔔',c:'sg',f:x.h>0&&Date.now()-x.h<SG_FL}));
/* список під стаканом: рівні всіх пар, спершу активної */
function sgR(){const el=$('#obsg');if(!el)return;const P=Object.keys(SG.S).sort((a,b)=>(b===PQ.pair)-(a===PQ.pair)||(a<b?-1:1));
el.innerHTML=`<h3>Сигнальні рівні</h3>${P.length?`<ul class="pfl">${P.flatMap(p=>[...sgL(p)].sort((a,b)=>b.p-a.p).map(x=>`<li><b>${esc(p)}</b> ${x.d>0?'▲':'▼'} ${n2(x.p,obDg(x.p))} <span class="${x.h?'up':'mu'}">${x.h?'спрацював '+new Date(x.h).toLocaleString('uk-UA',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):obPs().some(q=>q.pair===p)?'чекає':'чекає, коли відкриєте цей стакан'}</span> <button class="b sm" data-sgx="${esc(p)}|${x.p}">Зняти</button></li>`)).join('')}</ul>`:''}
<p class="mu pfh">${obFine()?'Наведіть на ціну й натисніть A або натисніть «Сигнал» і клацніть ціну.':'Торкніться ціни в стакані й натисніть «Сигнал».'} Коли ціна дійде, прозвучить сигнал. Працює лише поки відкрито екран «Стакан»${SET.snd?'':'. Звук зараз вимкнено в налаштуваннях'}.</p>`}
document.addEventListener('click',e=>{const t=e.target.closest('[data-sgx],[data-sgm]');if(!t)return;if(t.dataset.sgm){SG.md=SG.md?0:1;obTbR();if(SG.md)toast('Клацніть ціну в стакані');return}
const[p,v]=t.dataset.sgx.split('|');sgSet(p,sgL(p).filter(x=>x.p!==+v));sgR();obR()});
