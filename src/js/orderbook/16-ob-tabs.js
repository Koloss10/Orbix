/* ---------- Вкладки й зв'язані стакани на ПК (логіка — 07-ob-tabs.js) ----------
   Вкладки — localStorage ox_obt, групи — ox_lnk. Група повторює лише вигляд: таймфрейм, стиснення, масштаб графіка. */
const TB={T:null,G:(()=>{try{return lkSan(localStorage.getItem('ox_lnk'))}catch(e){return{}}})(),ed:-1,del:-1};
const tbNow=()=>{if(!TB.T){let r=null;try{r=localStorage.getItem('ox_obt')}catch(e){}TB.T=obtSan(r,OB.pair,OBX.map(q=>q.pair))}return TB.T};
const tbSave=T=>{TB.T=T;try{localStorage.setItem('ox_obt',JSON.stringify(T))}catch(e){}};
/* набір на екрані змінився — запам'ятати в поточній вкладці */
const tbSync=()=>tbSave(obtPut(tbNow(),OB.pair,OBX.map(q=>q.pair)));
/* показати набір поточної вкладки */
function tbShow(){const T=tbNow(),t=T.L[T.c];TB.ed=TB.del=-1;if(typeof MN!=='undefined')MN.md='';OBX.splice(0,OBX.length,...t.x.map((p,j)=>obNewP(j+1,p)));obSetMain(t.m)}
function tbGo(i){const T=tbNow();if(i===T.c||!T.L[i])return;tbSave({...T,c:i});tbShow()}
function tbBarH(){const T=tbNow();return`<div class="obts" role="tablist" aria-label="Набори стаканів">${T.L.map((t,i)=>TB.ed===i?`<input class="obtn" data-tbn="${i}" maxlength="${OBT_NL}" value="${esc(t.n)}" aria-label="Назва набору">`:`<button class="b sm${i===T.c?' p':''}" role="tab" aria-selected="${i===T.c}" data-tb="${i}" title="${esc([t.m,...t.x].join(', '))}">${esc(t.n)}</button>`).join('')}
${T.L.length<OBT_MAX?'<button class="b sm" data-tba="add" title="Новий набір — копія поточного">+ Набір</button>':''}<button class="b sm" data-tba="ren">Назва</button>${T.L.length>1?`<button class="b sm${TB.del===T.c?' d':''}" data-tba="del">${TB.del===T.c?'Так, видалити набір':'Видалити'}</button>`:''}</div>`}
/* вибір групи в шапці панелі */
const LK_NM=['Окремо','Група 1','Група 2','Група 3','Група 4'];
const lkOf=q=>TB.G[q.pair]||0;
const lkH=q=>`<select class="lks" data-lk="${q.i}" aria-label="Зв'язок стакану ${esc(q.pair)}" title="Стакани однієї групи мають спільні таймфрейм, стиснення й масштаб. Ордери не зв'язуються.">${LK_NM.map((n,i)=>`<option value="${i}"${lkOf(q)===i?' selected':''}>${n}</option>`).join('')}</select>`;
const lkQ=q=>obMob()?[]:lkMates(TB.G,obPs().map(x=>x.pair),q.pair).map(p=>obPs().find(x=>x.pair===p));
/* повторити вигляд панелі q у панелі m; true — змінився таймфрейм (потрібне нове підключення) */
function lkStepTo(m,st){if(+m.s.st===+st)return;m.s={...m.s,st};m.ci=0;obsSave(m);obTbR(m)}
function lkTfTo(m,tf){if(chTf(m)===tf)return false;CH.tf[m.pair]=tf;m.K=[];m.kf=0;m.vw=null;return true}
function lkZoomTo(m,cw){const v=chVw(m);if(v.cw===cw)return;v.cw=cw;CH.zm[v.key]=+cw.toFixed(2)}
const lkStep=q=>{for(const m of lkQ(q))lkStepTo(m,+q.s.st)};
const lkTf=q=>{for(const m of lkQ(q)){lkTfTo(m,chTf(q));const h=obPE(m)&&obPE(m).querySelector('[data-chtf]');if(h)h.value=String(chTf(m))}};
const lkZoom=q=>{const L=lkQ(q);if(!L.length||!q.vw)return;for(const m of L){lkZoomTo(m,q.vw.cw);chRd(m)}chSave()};
/* панель приєдналась до групи — переймає її вигляд */
function lkJoin(q,g){const{[q.pair]:_x,...rest}=TB.G;TB.G=g?{...rest,[q.pair]:g}:rest;try{localStorage.setItem('ox_lnk',JSON.stringify(TB.G))}catch(e){}
const a=lkQ(q)[0];let re=false;if(a){lkStepTo(q,+a.s.st);re=lkTfTo(q,chTf(a));if(a.vw)lkZoomTo(q,a.vw.cw);chSave()}obGrid();obSetR();if(re)obStart();else obR()}
document.addEventListener('change',e=>{const d=e.target.dataset||{};if(d.lk!=null){const q=obFind(d.lk);if(q)lkJoin(q,+e.target.value||0);return}
if(d.tbn!=null&&TB.ed>=0){TB.ed=-1;tbSave(obtRen(tbNow(),+d.tbn,e.target.value));obGrid();obR()}});
document.addEventListener('focusout',e=>{if(e.target.dataset&&e.target.dataset.tbn!=null&&TB.ed>=0)setTimeout(()=>{if(TB.ed>=0){TB.ed=-1;obGrid();obR()}},0)});
document.addEventListener('keydown',e=>{if(e.target.dataset&&e.target.dataset.tbn!=null&&e.key==='Enter')e.target.blur()});
document.addEventListener('click',e=>{const t=e.target.closest('[data-tb],[data-tba]');if(!t)return;const d=t.dataset;if(d.tb!=null)return tbGo(+d.tb);
if(d.tba==='add'){tbSave(obtAdd(tbNow()));TB.ed=tbNow().c;TB.del=-1}
else if(d.tba==='ren'){TB.ed=tbNow().c;TB.del=-1}
else if(d.tba==='del'){const c=tbNow().c;if(TB.del!==c){TB.del=c;setTimeout(()=>{if(TB.del===c){TB.del=-1;if(CUR==='ob'&&TB.ed<0){obGrid();obR()}}},6000)}else{tbSave(obtDel(tbNow(),c));tbShow();return}}
obGrid();obR();const i=document.querySelector('[data-tbn]');if(i){i.focus();i.select()}});
