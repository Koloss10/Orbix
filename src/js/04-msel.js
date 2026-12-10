/* ---------- Orbix Pilot: самостійний підбір фільтрів під пару (c.nf === −2) ----------
   Ті самі частини історії, що й в auto(): навчання 0–50 %, відбір 50–70 %, перевірка 70–100 % (підбір її не бачить).
   1) основа — звичайний пошук auto(): таймфрейм, напрям, готова стратегія, сітка (amCands, amRefine);
   2) до кожного з 12 кандидатів по одному додаються фільтри бібліотеки: спершу бектест кожного варіанта шаблонів FT,
      далі лише 12 найкращих; фільтр лишається, якщо стійкість (навчання + відбір) росте щонайменше на 25 %
      (c.nf2 > 0 — рівно стільки фільтрів);
   2а) окремо — найкращий фільтр бібліотеки як самостійний сигнал входу на сітці кандидата (selSolo);
   кандидати з менш ніж SELMV угодами на відборі не пропонуються (результат за 1–2 угоди — випадковість);
   3) порівнюються варіанти виходу: трейлінг, кілька тейків, вихід за сигналом, без стопу (якщо стоп «авто»).
   Реальні свічки (10 пар, рік, перевірка поза підбором): у плюсі 67 % ботів проти 68 % у готових стратегій — фільтри
   додаються не гірше, але й чуда не роблять; без стопу — 83 % у плюсі, проте найгірша просадка −52 % замість −23 %.
   Генератор віддає прогрес ({p: 0…1, t: текст}), результат — останнім ({done: [...]}). autoSel() — синхронна обгортка. */
const NOSL=.95,SELMV=8; // SELMV — мінімум угод на відборі (50–70 %) для самостійного підбору
 // «без стопу»: стоп так далеко, що на практиці не спрацьовує; страхує перехресна маржа з балансом
/* налаштування стопу Orbix Pilot: c.sm 0 — авто (порівняти зі стопом і без), 1 — завжди зі стопом, 2 — без стопу */
function amNoStop(c,g){const base=c.amt>0?amBase({...c,sm:2},g)||g.base:g.base,M=base*ladder(g);return{sl:NOSL,mg:'c',base,cb:c.amt>0?c.amt:Math.round(3*M)}}
function amStopFix(c,g){return c.sm===2?{...g,...amNoStop(c,g)}:g}
/* усі варіанти шаблонів FT для таймфрейму tf (детерміновано): кожен шаблон із різними порогами й інтервалами */
function ftAll(tf){const seen=new Set,out=[],H=ftH(tf);for(const [id,fn] of FT)for(let s=1;s<=40;s++)for(const h of [0,H]){const f=fn(rng(s*977+(h?13:0)),h),k=JSON.stringify(f);if(seen.has(k))continue;seen.add(k);out.push({id,f})}return out}
const ftKey=x=>x.id.startsWith('adx')?'adx':x.id;
/* готова стратегія як набір: k з n сигналів → групи з усіх поєднань по k */
function strCS(sg,k){const out=[],rec=(i,a)=>{if(a.length===k){out.push(a.map(x=>({a:{t:'s',i:x,tf:0}})));return}for(let j=i;j<sg.length;j++)rec(j+1,[...a,sg[j]])};rec(0,[]);return out}
/* варіанти виходу для набору: вихід за сигналом — віддзеркалений вхідний шаблон (перекупленість для Long) */
const XT=[[{a:{t:'f',i:'rsi',tf:0,p:[14]},op:'>',b:{t:'n',v:65}}],[{a:{t:'f',i:'rsi',tf:0,p:[14]},op:'>',b:{t:'n',v:72}}],[{a:{t:'f',i:'stk',tf:0,p:[14]},op:'>',b:{t:'n',v:80}}],
[{a:{t:'f',i:'c',tf:0,p:[]},op:'>',b:{t:'f',i:'bbu',tf:0,p:[20,2]}}]];
function selExits(c,g){const rr=c.rr>0,V=rr?[]:[{trail:.005},{trail:.01},{tps:[[g.tp,.5],[g.tp*2,.5]]},{tps:[[g.tp,.3],[g.tp*2,.3],[g.tp*3.5,.4]]}];
/* стоп/тейк (c.rr): вихід за сигналом лише з прибутком не менше тейку — співвідношення не порушується */
for(const x of XT){const fx=g.d<0?csMirror([x]):[x];if(!rr)V.push({fx,xmin:g.tp*.5});V.push({fx,xmin:g.tp,tp:10})}
if(amNoStopOk(c)&&g.fut)V.push(amNoStop(c,g));return V}
/* додати фільтр бібліотеки до бота: до кожної групи входу (готова стратегія стає набором сигналів), для Short — дзеркально */
function selAdd(g,f){const ff=g.d<0?csMirror([[f]])[0][0]:f,G=g.flx&&csOn(g.fe)?g.fe:strCS(g.sg,g.k),n0=g.n0||g.name;
return{...g,flx:1,fe:G.map(gr=>[...gr,ff]),sg:['rsi'],k:1,n0,name:g.name+' + '+csName([[ff]])}}
/* жадібне додавання фільтрів до кандидата: спершу кожен варіант бібліотеки, далі — лише 12 найкращих */
function selBoost(o,c,ALL){const nf=c.nf2>0?c.nf2:0,MX=nf||5,used=new Set;let pool=ALL,added=0;
while(added<MX){const R=[];for(const x of pool){if(used.has(ftKey(x)))continue;const g=selAdd(o.g,x.f),e=entry(o.A,g).slice(-o.k),q={...o,e},r=amEval(q,g);if(!r)continue;Object.assign(q,r);amRob(q);R.push({x,q})}
if(!R.length)break;R.sort((a,b)=>b.q.rob-a.q.rob);if(pool===ALL)pool=R.slice(0,12).map(y=>y.x);const b=R[0];
if(!nf&&!(b.q.ok&&b.q.v.n>=Math.max(SELMV,o.v.n*.6)&&b.q.rob>o.rob+Math.max(1,Math.abs(o.rob)*.25)))break;
Object.assign(o,{g:b.q.g,e:b.q.e,s:b.q.s,sc:b.q.sc,v:b.q.v,ok:b.q.ok,rob:b.q.rob});used.add(ftKey(b.x));added++}
return added}
/* фільтр бібліотеки як самостійний сигнал входу на сітці кандидата o: найкращий за стійкістю, з активністю на відборі */
function selSolo(o,c,lib){let best=null;for(const x of lib){const ff=o.g.d<0?csMirror([[x.f]])[0][0]:x.f,g={...o.g,flx:1,fe:[[ff]],sg:['rsi'],k:1,n0:'',name:'Фільтр: '+csName([[ff]])},e=entry(o.A,g).slice(-o.k),q={...o,e},r=amEval(q,g);
if(!r)continue;Object.assign(q,r);amRob(q);if(q.ok&&q.v.n>=SELMV&&(!best||q.rob>best.rob))best=q}return best}
function* autoSelG(c,salt=0){yield{p:.02,t:'Порівнюю стратегії й таймфрейми на однакових сітках…'};const{top,R,LV,scr,nev}=amCands({...c,nf:0,_sel:1},salt),ALL={},solo=[];
for(let i=0;i<top.length;i++){const o=top[i],lib=ALL[o.g.tf]||(ALL[o.g.tf]=ftAll(o.g.tf));yield{p:.05+.9*i/top.length,t:`Підбираю параметри й фільтри для варіанта ${i+1} з ${top.length} (${tfl0(o.g.tf)}, ${o.g.d>0?'Long':o.g.d<0?'Short':'нейтральний'})…`};
amRefine(o,c,R,LV);if(!c.nf2){const q=selSolo(o,c,lib);if(q){for(const f of selExits(c,q.g))amTry(q,f);solo.push(q)}}
selBoost(o,c,lib);for(const f of selExits(c,o.g))amTry(o,f)}
/* мінімальна активність: на відборі щонайменше SELMV угод (якщо таких кандидатів немає — усі) */
const pool=[...top,...solo],act=pool.filter(o=>o.v&&o.v.n>=SELMV),out=amPick(c,act.length?act:pool);out.scr=scr;out.nev=nev.n;yield{p:1,done:out,solo}}
const tfl0=tf=>typeof tfl==='function'?tfl(tf):tf+' год';
function autoSel(c,salt=0){let r=null;for(const x of autoSelG(c,salt))if(x.done)r=x.done;return r||[]}
