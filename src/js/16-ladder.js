/* ---------- Стакан для скальпу (v53): крок ціни, великий обсяг, кластери, плотності з оцінкою, мітки ордерів ----------
   Налаштування — OB.s (localStorage ox_obs): st — крок у тіках, b1/b2 — великий обсяг 1 і 2 у $ (0 — авто), cw — вікно кластерів, хв,
   dp — глибина стакану Bybit (200 або 1000 рівнів), mn — мінімум плотності в $. Логіка плотностей — 06-density.js. */
const OBS_DEF={st:1,b1:0,b2:0,cw:5,dp:200,mn:50000};
function obsLoad(){let s={};try{s=JSON.parse(localStorage.getItem('ox_obs')||'{}')}catch(e){}return{...OBS_DEF,...s}}
function obsSave(){try{localStorage.setItem('ox_obs',JSON.stringify(OB.s))}catch(e){}}
const obUsd=u=>u>=1e9?n2(u/1e9,2)+' млрд':u>=1e6?n2(u/1e6,u>=1e7?1:2)+' млн':u>=1e3?n2(u/1e3,u>=1e5?0:1)+' тис':n2(u,0);
const obEta=s=>!Number.isFinite(s)?'—':s<60?Math.max(1,Math.round(s))+' с':s<3600?Math.round(s/60)+' хв':'> год';
const dnOpt=()=>({...DN_DEF,min:+OB.s.mn||DN_DEF.min,k:+OB.wk||DN_DEF.k});
/* панель налаштувань (рендер один раз: поля не перемальовуються 4 рази на секунду) */
function obSetR(){const el=$('#obset');if(!el)return;const s=OB.s,o=(v,l,c)=>`<option value="${v}"${+c===+v?' selected':''}>${l}</option>`;
const N=(k,l)=>`<label class="blf"><span class="mu">${l}</span><input type="number" min="0" step="any" data-obs="${k}" value="${s[k]}" aria-label="${l}"></label>`;
el.innerHTML=`<summary class="mu">Налаштування стакану</summary><div class="scg">
<label class="blf"><span class="mu">Крок ціни</span><select data-obs="st">${[1,2,5,10,20,50,100].map(v=>o(v,v===1?'1 тік':v+' тіків',s.st)).join('')}</select></label>
<label class="blf"><span class="mu">Глибина</span><select data-obs="dp">${o(200,'200 рівнів',s.dp)}${o(1000,'1000 рівнів',s.dp)}</select></label>
<label class="blf"><span class="mu">Кластери за</span><select data-obs="cw">${[1,5,15].map(v=>o(v,v+' хв',s.cw)).join('')}</select></label>
${N('b1','Великий обсяг 1, $ (0 — авто)')}${N('b2','Великий обсяг 2, $ (0 — авто)')}${N('mn','Плотність від, $')}</div>
<p class="mu pfh">Крок — скільки цін зливати в один рядок. Великий обсяг підсвічує рядки жовтим (1) і яскраво (2). Кластери — скільки купили й продали на кожній ціні за обраний час.</p>`}
/* мітки на стакані: позиція, тейк, стоп і лімітний ордер скальп-бота */
function obMarks(){const st=typeof SCB!=='undefined'?SCB.st:null,M=[];if(!st)return M;const p=st.pos,o=st.ord;
if(p){M.push({p:p.px,t:p.d>0?'Long':'Short',c:p.d>0?'up':'dn',q:p.q});if(p.tp)M.push({p:p.tp,t:'TP',c:'up',q:p.q});if(p.sl)M.push({p:p.sl,t:'SL',c:'dn',q:p.q})}
if(o){M.push({p:o.px,t:'Ліміт '+(o.d>0?'Buy':'Sell'),c:o.d>0?'up':'dn',q:o.q});if(o.tp)M.push({p:o.tp,t:'TP',c:'up',q:o.q});if(o.sl)M.push({p:o.sl,t:'SL',c:'dn',q:o.q})}return M}
/* пороги великого обсягу: задані або авто від порогу плотності */
function obBig(V){const s=OB.s,auto=Math.max(+s.mn||0,dnOpt().k*dnMed(V));return{b1:+s.b1||auto,b2:+s.b2||auto*2.5}}
/* рядки стакану з кроком: n рядків з кожного боку */
function obRows(V,step,n){return{a:obGroup(V.asks,step,true).slice(0,n),b:obGroup(V.bids,step,false).slice(0,n)}}
function obLadder(V,now){const step=(OB.tk||obTick(V)||V.mid*1e-4)*(+OB.s.st||1),R=obRows(V,step,14),dg=Math.max(obDg(V.mid),-Math.floor(Math.log10(step)+1e-9)),big=obBig(V),o=dnOpt();
const C=clBuild(OB.TL,now,(+OB.s.cw||5)*6e4,step),W=new Map(),Mk=new Map();
for(const r of OB.D.w.values()){const k=obRow(r.p,step,r.s<0),w=W.get(k);if(!w||w.u<r.u)W.set(k,r)}
for(const m of obMarks()){const k=obRow(m.p,step,m.p>V.mid);Mk.set(k,[...(Mk.get(k)||[]),m])}
const all=[...R.a,...R.b],mx=Math.max(1e-12,...all.map(([p,q])=>p*q)),cmx=Math.max(1e-12,...[...C.values()].map(c=>c.b+c.s));
const row=([p,q],side)=>{const u=p*q,c=C.get(p),w=W.get(p),sc=w?dnScore(w,now,o):null,mk=Mk.get(p)||[],cls=u>=big.b2?' obv2':u>=big.b1?' obv1':'';
const cl=c?`<span class="lcb" style="width:${Math.min(100,(c.b+c.s)/cmx*100).toFixed(0)}%"></span>${c.b>0?`<i class="up">${obVol(c.b)}</i>`:''}${c.s>0?`<i class="dn">${obVol(c.s)}</i>`:''}`:'';
const tag=sc?`<i class="dnt${sc.tag==='підставна?'?' bad':sc.q>=.6?' good':''}">${sc.tag==='підставна?'?'?':Math.round(sc.q*100)+'%'}</i>`:'';
return`<div class="lr ${side}${cls}"><span class="lc">${cl}</span><b class="lp">${n2(p,dg)}</b><span class="lv"><span class="obb" style="width:${Math.min(100,u/mx*100).toFixed(1)}%"></span>${tag}${obUsd(u)}</span><span class="lm">${mk.map(m=>`<i class="${m.c}">${esc(m.t)}</i>`).join('')}</span></div>`};
return`<div class="lad" role="table" aria-label="Стакан з кластерами"><div class="lr lh mu"><span class="lc">Кластер ${+OB.s.cw||5} хв</span><span class="lp">Ціна</span><span class="lv">Обсяг, $</span><span class="lm">Ордери</span></div>
${R.a.slice().reverse().map(x=>row(x,'ask')).join('')}<div class="obm">${n2(V.mid,obDg(V.mid))}</div>${R.b.map(x=>row(x,'bid')).join('')}</div>`}
/* список плотностей поруч із ціною: найбільші першими, з оцінкою, часом з'їдання й відскоками */
function dnListH(V,now){const o=dnOpt(),L=[...OB.D.w.values()].filter(r=>Math.abs(r.p-V.mid)/V.mid<=.03).sort((x,y)=>y.u-x.u).slice(0,8),b=dnBounce(OB.D);
const st=`<p class="mu">Відскоки від плотностей за сесію: ${b==null?'ще мало дотиків':`${OB.D.st.bn} з ${OB.D.st.bn+OB.D.st.br} (${Math.round(b*100)}%)`}</p>`;
if(!L.length)return`<h3>Плотності</h3><p class="mu">Поруч з ціною плотностей від ${obUsd(o.min)} $ немає.</p>${st}`;
return`<h3>Плотності</h3><div class="dnl">${L.map(r=>{const sc=dnScore(r,now,o),d=(r.p-V.mid)/V.mid*100,cls=sc.tag==='підставна?'?'bad':sc.q>=.6?'good':'';
return`<div class="dnr ${r.s>0?'bid':'ask'}"><b>${r.s>0?'▲':'▼'} ${n2(r.p,obDg(r.p))}</b><span>${obUsd(r.u)} $</span><span class="mu">${d>0?'+':''}${n2(d,2)}%</span><i class="dnt ${cls}">${esc(sc.tag)} · ${Math.round(sc.q*100)}%</i><span class="mu">з'їдять ≈ ${obEta(dnEta(r,OB.T,now))}</span>${r.bn?`<span class="mu">відскоків ${r.bn}</span>`:''}</div>`}).join('')}</div>${st}`}
document.addEventListener('change',e=>{const k=e.target.dataset&&e.target.dataset.obs;if(!k)return;const v=+e.target.value;if(!(v>=0))return;OB.s[k]=v;obsSave();
if(k==='dp'){if(typeof SCB!=='undefined'&&SCB.on)scStop('Зупинено: змінено глибину стакану');obStart()}else obR()});
