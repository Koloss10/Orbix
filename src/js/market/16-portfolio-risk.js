/* ---------- Ризик портфеля (v50): картка на сторінці «Статистика» ----------
   Позиції всіх ботів (у браузері й на сервері) зараз і «якщо всі докупівлі виконаються»; кореляції пар — з годинних свічок за 30 днів (pfRisk рушія). */
const pfSer=p=>D[p+FK]||D[p]||null;
const pfUsd=x=>Math.round(Math.abs(x)).toLocaleString('uk-UA')+' USDT';
function pfItems(full){const P=[];for(const x of bots){const g=x.g,pos=x.b&&x.b.pos,dir=pos&&pos.d?pos.d:g.d||1;
if(full){const v=gridOn(g)?(+g.base||0)*(+g.lev||1):(+g.base||0)*(+g.lev||1)*ladder(g);if(pos||!x.stop)P.push({pair:g.pair,v:dir*v});continue}
/* ціна — за ключем даних бота (dk): чужий ключ запускав завантаження років спотової історії на кожну пару */
let px=0;if(pos&&pos.q>0)try{px=lastC(dk(g)).c}catch(e){}
if(px>0)P.push({pair:g.pair,v:dir*pos.q*px})}return P}
function prRisk(){const el=$('#prk');if(!el)return;const S={};for(const x of [...bots.map(b=>b.g.pair),'BTC/USDT']){const a=pfSer(x);if(a)S[x]=a}
const now=pfRisk(pfItems(0),S),all=pfRisk(pfItems(1),S),tot=P=>P.reduce((a,p)=>a+Math.abs(p.v),0),N=tot(pfItems(0));
if(!bots.length){el.innerHTML='<p class="mu">Ботів ще немає.</p>';return}
const hi=all.cr.filter(c=>c.r>=.7).slice(0,4),li=(t,v,h)=>`<div class="pfk"><span>${t}</span><b>${v}</b></div>${h?`<p class="mu pfh">${h}</p>`:''}`;
el.innerHTML=(N>0?li('Відкриті позиції',pfUsd(N))+li('Можливий збиток за добу (95 %)',pfUsd(now.var),`Якби всі пари рухались однаково — ${pfUsd(now.sum)}. Приблизно один день із двадцяти буває гіршим.`)+li('Чиста ставка на ринок',(now.beta>=0?'Long ':'Short ')+pfUsd(now.beta)+' у BTC',`Скільки позиції разом рухаються як BTC. Близько нуля — Long і Short урівноважують одне одного.`):'<p class="mu">Зараз відкритих позицій немає.</p>')+
li('Якщо всі докупівлі виконаються',pfUsd(tot(pfItems(1)))+' · за добу до '+pfUsd(all.var),'Повні драбини всіх активних ботів одночасно.')+
(hi.length?`<p class="pfh">Пари, що рухаються майже однаково (кілька ботів на них — фактично одна ставка):</p><ul class="pfl">${hi.map(c=>`<li>${c.a.replace('/USDT','')} і ${c.b.replace('/USDT','')} — ${Math.round(c.r*100)} %</li>`).join('')}</ul>`:'')+
(all.miss.length?`<p class="mu pfh">Без історії свічок (не враховано): ${all.miss.join(', ')}.</p>`:'')}
