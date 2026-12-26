/* ---------- Стакан для скальпу (v54): суцільна драбина, стрічка-кружечки, кластери стовпчиками, лінійка, налаштування для кожної пари ----------
   Налаштування — PQ.s (localStorage ox_obs: {b: базові, p: {пара: свої}}), межі й логіка — 07-ob-ladder.js; плотності — 07-ob-density.js.
   Драбина кожної панелі перемальовується 2–4 рази на секунду; панель кнопок (.obtb2) і налаштування (#obset) — лише коли щось змінилось. */
/* PQ — панель стакану, з якою зараз працюємо: активна (по ній клацнули) або та, що саме малюється в obR */
let PQ=null;
function obsLoad(pair){let raw=null;try{raw=localStorage.getItem('ox_obs')}catch(e){}const S=ldStore(raw);
if(!raw&&typeof matchMedia==='function'&&matchMedia('(max-width:500px)').matches)S.b={...S.b,n:12,cn:2};return{S,s:ldFor(S,pair)}}
function obsSave(q=PQ){OB.S.p[q.pair]=ldSan(q.s);try{localStorage.setItem('ox_obs',JSON.stringify(OB.S))}catch(e){}}
const obUsd=u=>u>=1e9?n2(u/1e9,2)+' млрд':u>=1e6?n2(u/1e6,u>=1e7?1:2)+' млн':u>=1e3?n2(u/1e3,u>=1e5?0:1)+' тис':n2(u,0);
const obEta=s=>!Number.isFinite(s)?'—':s<60?Math.max(1,Math.round(s))+' с':s<3600?Math.round(s/60)+' хв':'> год';
const dnOpt=(q=PQ)=>({...DN_DEF,min:+q.s.mn||DN_DEF.min,k:+OB.wk||DN_DEF.k});
const obStep=V=>(PQ.tk||obTick(V)||V.mid*1e-4)*(+PQ.s.st||1);
const obFine=()=>typeof matchMedia==='function'&&matchMedia('(pointer:fine)').matches;
/* панель налаштувань (рендер лише при зміні: поля не перемальовуються 4 рази на секунду) */
function obSetR(){const el=$('#obset');if(!el)return;const s=PQ.s,o=(v,l,c)=>`<option value="${v}"${+c===+v?' selected':''}>${l}</option>`,op=el.open;
const N=(k,l,max='')=>`<label class="blf"><span class="mu">${l}</span><input type="number" min="0" ${max!==''?`max="${max}"`:''} step="any" data-obs="${k}" value="${s[k]}" aria-label="${l}"></label>`;
const C=(k,l)=>`<label class="scau"><input type="checkbox" data-obs="${k}" ${+s[k]?'checked':''}> ${l}</label>`;
el.innerHTML=`<summary class="mu">Налаштування стакану · ${esc(PQ.pair)}</summary>
<h4 class="obsh">Стакан</h4><div class="scg">
<label class="blf"><span class="mu">Крок ціни (стиснення)</span><select data-obs="st">${[1,2,5,10,20,50,100,200,500,1000].map(v=>o(v,v===1?'1 тік':v+' тіків',s.st)).join('')}</select></label>
<label class="blf"><span class="mu">Рядків від центру</span><select data-obs="n">${[8,12,16,20,25,30,40].map(v=>o(v,v,s.n)).join('')}</select></label>
<label class="blf"><span class="mu">Глибина Bybit</span><select data-obs="dp">${o(200,'200 рівнів',s.dp)}${o(1000,'1000 рівнів',s.dp)}</select></label>
<label class="blf"><span class="mu">Обсяг показувати в</span><select data-obs="vu">${o(1,'доларах ($)',s.vu)}${o(0,'монетах',s.vu)}</select></label>
<label class="blf"><span class="mu">Знаків після коми</span><select data-obs="dg">${[0,1,2,3,4,6,8].map(v=>o(v,v,s.dg)).join('')}</select></label>
${N('b1','Великий обсяг 1, $ (0 — авто)')}${N('b2','Великий обсяг 2, $ (0 — авто)')}${N('mn','Плотність від, $')}</div>
<div class="row obck">${C('kk','Скорочувати тисячі (1K, 1M)')}${C('auto','Автоцентр на ціні')}</div>
<h4 class="obsh">Стрічка угод</h4><div class="scg">${N('tm','Показувати угоди від, $')}${N('ta','Склеювати угоди за, мс',5000)}</div>
<h4 class="obsh">Кластери</h4><div class="scg">
<label class="blf"><span class="mu">Один стовпчик</span><select data-obs="cw">${[1,2,3,5,10,15,30,60].map(v=>o(v,v+' хв',s.cw)).join('')}</select></label>
<label class="blf"><span class="mu">Стовпчиків</span><select data-obs="cn">${[1,2,3,4,5,6,8].map(v=>o(v,v,s.cn)).join('')}</select></label></div>
<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px"><button class="b sm" data-obz="base">Зберегти як базові</button><button class="b sm" data-obz="reset">Скинути до базових</button></div>
<p class="mu pfh">Налаштування зберігаються окремо для кожної пари. «Базові» — для пар, які ви ще не налаштовували. Великий обсяг підсвічує рядки жовтим (1) і яскравіше (2).</p>`;el.open=op}
/* панель над драбиною: прокрутка, центр, стиснення, лінійка */
function obTbR(q=PQ){const pe=obPE(q),el=pe&&pe.querySelector('.obtb2');if(!el)return;const s=q.s;
el.innerHTML=`<div class="obtb" role="toolbar" aria-label="Керування стаканом"><button class="b sm" data-obt="up" aria-label="Прокрутити вище">▲</button><button class="b sm" data-obt="dn" aria-label="Прокрутити нижче">▼</button>
<button class="b sm${+s.auto?' p':''}" data-obt="ctr" aria-pressed="${+s.auto?'true':'false'}" title="Повернути ціну в центр; повторне натискання вмикає або вимикає автоцентр">Центр${+s.auto?' · авто':''}</button>
<span class="obst"><button class="b sm" data-obt="zm" aria-label="Менше стиснення">−</button><span class="mu">крок ${+s.st===1?'1 тік':s.st+' тіків'}</span><button class="b sm" data-obt="zp" aria-label="Більше стиснення">+</button></span>
<button class="b sm${SG.md&&q===PQ?' p':''}" data-sgm="1" aria-pressed="${!!(SG.md&&q===PQ)}" title="Сигнальний рівень: натисніть і клацніть ціну (клавіша A)">🔔 Сигнал</button>
<span class="obru mu" aria-live="polite"></span></div>`;obRu(q)}
/* лінійка: ціна під курсором чи пальцем і відстань від спреду */
function obRu(q=PQ){const pe=obPE(q),el=pe&&pe.querySelector('.obru');if(!el)return;const p=q.hv||(q.pin&&q.pin.p);if(!p||!q.V||!q.V.mid){el.textContent=obFine()?'Наведіть на ціну — покажу відстань від спреду':'Торкніться ціни — покажу відстань від спреду';return}
const r=ldRuler(p,q.V)*100;el.innerHTML=`<b>${n2(p,obDg(p))}</b> · ${r>0?'+':''}${n2(r,3)} % від спреду`}
/* мітки на драбині: скальп-бот (SCB) і ручна торгівля (MN) — ордери, позиція, тейк, стоп */
const obQ=q=>+(+q).toPrecision(4);
function obMarks(){const M=[];const st=typeof SCB!=='undefined'?SCB.st:null;
if(st&&PQ===OB&&!(typeof MN!=='undefined'&&MN.on)){const p=st.pos,o=st.ord;
if(p){M.push({p:p.px,t:(p.d>0?'Long ':'Short ')+obQ(p.q),c:p.d>0?'up':'dn',ps:1});if(p.tp)M.push({p:p.tp,t:'TP',c:'up'});if(p.sl)M.push({p:p.sl,t:'SL',c:'dn'})}
if(o){M.push({p:o.px,t:'бот '+(o.d>0?'B ':'S ')+obQ(o.q),c:o.d>0?'up':'dn'});if(o.tp)M.push({p:o.tp,t:'TP',c:'up'});if(o.sl)M.push({p:o.sl,t:'SL',c:'dn'})}}
return M.concat(typeof mnMarks==='function'?mnMarks():[],sgMarks(PQ))}
/* пороги великого обсягу ($): задані або авто від порогу плотності */
function obBig(V){const s=PQ.s,auto=Math.max(+s.mn||0,dnOpt().k*dnMed(V));return{b1:+s.b1||auto,b2:+s.b2||auto*2.5}}
function obLadder(V,now){const s=PQ.s,step=obStep(V),n=+s.n||20;
if(PQ.cst!==step){PQ.ci=0;PQ.cst=step}if(Date.now()-(PQ.free||0)>1e4||!PQ.ci)PQ.ci=ldCenter(PQ.ci,V.mid,step,n,+s.auto);
const R=ldRows(V,step,PQ.ci,n);PQ.lr=R.length?{hi:R[0].p,lo:R[R.length-1].p}:null;const dg=Math.max(obDg(V.mid),-Math.floor(Math.log10(step)+1e-9)),big=obBig(V),o=dnOpt(),vu=+s.vu,un=(p,q)=>vu?p*q:q,fmt=x=>ldFmt(x,+s.kk,+s.dg);
const C=ldCols(PQ.TL,now,(+s.cw||1)*6e4,+s.cn||3,step),W=new Map(),Mk=new Map(),Tp=new Map();
for(const r of PQ.D.w.values()){const k=obRow(r.p,step,r.s<0),w=W.get(k);if(!w||w.u<r.u)W.set(k,r)}
const LV=new Map();for(const l of (typeof chLv==='function'?chLv(PQ):[])){const k=obRow(l.p,step,l.p>V.mid),w=LV.get(k);if(!w||l.k==='u')LV.set(k,l)}
for(const m of obMarks()){const k=obRow(m.p,step,m.p>V.mid);Mk.set(k,[...(Mk.get(k)||[]),m])}
const tape=ldTape(PQ.T,now,{min:+s.tm||0,ta:+s.ta||0,win:6e4}).slice(0,60),tmx=Math.max(1e-12,...tape.map(x=>x.v));
for(const x of tape){const k=ldKey(x.p,step),L=Tp.get(k)||[];if(L.length<3){L.push(x);Tp.set(k,L)}}
const mx=Math.max(1e-12,...R.map(r=>r.p*(r.a+r.b))),cmx=Math.max(1e-12,...C.flatMap(c=>[...c.M.values()].map(x=>x.b+x.s)));
const ka=V.ba?obRow(V.ba,step,true):0,kb=V.bb?obRow(V.bb,step,false):0,lt=PQ.T[0]?ldKey(PQ.T[0].p,step):0;
const row=r=>{const q=r.a+r.b,u=r.p*q,w=W.get(r.p),sc=w?dnScore(w,now,o):null,mk=Mk.get(r.p)||[],bg=u>=big.b2?' obv2':u>=big.b1?' obv1':'',side='r'+(r.a?'a':r.b?'b':r.sd);
const tp=(Tp.get(r.p)||[]).map(x=>`<i class="tb ${x.s>0?'up':'dn'}" style="--s:${(6+12*Math.sqrt(x.v/tmx)).toFixed(0)}px" title="${x.s>0?'Купівля':'Продаж'} ${fmt(un(x.p,x.v))}"></i>`).join('');
const cl=C.map(c=>{const v=c.M.get(r.p);if(!v)return'<span class="lk"></span>';const t=v.b+v.s,a=Math.min(1,t/cmx);return`<span class="lk ${v.b>=v.s?'up':'dn'}" style="--a:${(.12+.6*a).toFixed(2)}">${fmt(un(r.p,t))}</span>`}).join('');
const tag=sc?`<i class="dnt${sc.tag==='підставна?'?' bad':sc.q>=.6?' good':''}" title="Плотність: ${esc(sc.tag)}">${sc.tag==='підставна?'?'?':Math.round(sc.q*100)+'%'}</i>`:'';
const ch=mk.map(m=>`<i class="mk ${m.c}${m.oid?' cx':''}"${m.oid?` data-oid="${esc(m.oid)}" title="Зняти ордер"`:''}>${esc(m.t)}</i>`).join('');
return`<div class="lr ${side}${bg}${r.p===ka||r.p===kb?' best':''}${r.p===lt?' last':''}${r.p===PQ.hv?' rhv':''}${mk.some(m=>m.ps)?' pos':''}${mk.some(m=>m.f)?' sgf':''}${LV.has(r.p)?' lv'+LV.get(r.p).k:''}" data-p="${r.p}"${LV.has(r.p)?` title="${esc(LV.get(r.p).t)}"`:''}><span class="lt">${tp}</span>${cl}<span class="lv"><span class="obb" style="width:${Math.min(100,u/mx*100).toFixed(1)}%"></span>${ch}${tag}<b>${fmt(un(r.p,q))}</b></span><span class="lp">${n2(r.p,dg)}</span></div>`};
const hd=C.map((c,j)=>`<span class="lk">${j?new Date(c.t).toLocaleTimeString('uk-UA',{hour:'2-digit',minute:'2-digit'}):'зараз'}</span>`).join('');
return`<div class="lad" style="--cn:${C.length}" role="table" aria-label="Стакан: угоди, кластери, обсяг, ціна"><div class="lr lh mu"><span class="lt">Угоди</span>${hd}<span class="lv">Обсяг${vu?', $':''}</span><span class="lp">Ціна</span></div>${R.map(row).join('')}</div>`}
/* список плотностей поруч із ціною: найбільші першими, з оцінкою, часом з'їдання й відскоками */
function dnListH(V,now){const o=dnOpt(),L=[...PQ.D.w.values()].filter(r=>Math.abs(r.p-V.mid)/V.mid<=.03).sort((x,y)=>y.u-x.u).slice(0,8),b=dnBounce(PQ.D);
const st=`<p class="mu">Відскоки від плотностей за сесію: ${b==null?'ще мало дотиків':`${PQ.D.st.bn} з ${PQ.D.st.bn+PQ.D.st.br} (${Math.round(b*100)}%)`}</p>`;
if(!L.length)return`<h3>Плотності</h3><p class="mu">Поруч з ціною плотностей від ${obUsd(o.min)} $ немає.</p>${st}`;
return`<h3>Плотності</h3><div class="dnl">${L.map(r=>{const sc=dnScore(r,now,o),d=(r.p-V.mid)/V.mid*100,cls=sc.tag==='підставна?'?'bad':sc.q>=.6?'good':'';
return`<div class="dnr ${r.s>0?'bid':'ask'}"><b>${r.s>0?'▲':'▼'} ${n2(r.p,obDg(r.p))}</b><span>${obUsd(r.u)} $</span><span class="mu">${d>0?'+':''}${n2(d,2)}%</span><i class="dnt ${cls}">${esc(sc.tag)} · ${Math.round(sc.q*100)}%</i><span class="mu">з'їдять ≈ ${obEta(dnEta(r,PQ.T,now))}</span>${r.bn?`<span class="mu">відскоків ${r.bn}</span>`:''}</div>`}).join('')}</div>${st}`}
/* ---------- керування драбиною: прокрутка, центр, стиснення, налаштування ---------- */
function obScroll(k){PQ.ci=(PQ.ci||0)+k;PQ.free=Date.now();obR()}
function obZoom(d){const L=[1,2,5,10,20,50,100,200,500,1000],i=Math.max(0,L.indexOf(+PQ.s.st||1));PQ.s.st=L[Math.min(L.length-1,Math.max(0,i+d))];obsSave();lkStep(PQ);obTbR();obSetR();obR()}
/* «Центр»: якщо стакан прокручено — повернути ціну в центр; інакше — увімкнути чи вимкнути автоцентр */
function obCenter(){if(PQ.free&&Date.now()-PQ.free<=1e4)PQ.free=0;else{PQ.s.auto=+PQ.s.auto?0:1;obsSave();obSetR()}PQ.ci=0;obTbR();obR()}
document.addEventListener('change',e=>{const k=e.target.dataset&&e.target.dataset.obs;if(!k)return;const v=e.target.type==='checkbox'?(e.target.checked?1:0):+e.target.value;if(!(v>=0))return;
const was=+PQ.s.dp;PQ.s=ldSan({...PQ.s,[k]:v});obsSave();if(k==='st')lkStep(PQ);if(k==='auto'||k==='st')obTbR();if(k==='n'||k==='cn')obR();
if(k==='dp'&&+PQ.s.dp!==was){if(typeof SCB!=='undefined'&&SCB.on)scStop('Зупинено: змінено глибину стакану');obStart()}else obR()});
document.addEventListener('click',e=>{const t=e.target.closest('[data-obt],[data-obz]');if(!t)return;const a=t.dataset.obt||t.dataset.obz;
if(a==='up')obScroll(5);else if(a==='dn')obScroll(-5);else if(a==='ctr')obCenter();else if(a==='zm')obZoom(-1);else if(a==='zp')obZoom(1);
else if(a==='base'){OB.S.b=ldSan(PQ.s);obsSave();toast('Налаштування збережено як базові')}
else if(a==='reset'){const{[PQ.pair]:_x,...rest}=OB.S.p;OB.S={...OB.S,p:rest};PQ.s=ldFor(OB.S,PQ.pair);try{localStorage.setItem('ox_obs',JSON.stringify(OB.S))}catch(er){}obSetR();obTbR();obR()}});
