/* ---------- конструктор: редактор гнучких індикаторів (набір умов: групи «АБО», у групі — фільтри «І») ----------
   Один редактор для входу (#cs-fe, #cs-fes), виходу за сигналом (#cs-fx), стопу за сигналом (#cs-fsl) і умов ордерів (#cs-oc<k>).
   Стан живе в DOM: csRead читає набір з контейнера, csDraw малює. Зміна індикатора, типу порівняння чи кнопки — перемалювання. */
const FTF=[[0,'ТФ бота'],[1/12,'5 хв'],[.25,'15 хв'],[.5,'30 хв'],[1,'1 год'],[2,'2 год'],[4,'4 год'],[12,'12 год'],[24,'1 день']];
const FOPS=[['<','менше'],['>','більше'],['xu','перетинає вгору'],['xd','перетинає вниз']];
function fiOpts(v,sig){let h='';for(const[c,t]of Object.entries(FIC)){if(c==='s'){if(!sig)continue;h+=`<optgroup label="${t}">`+Object.entries(SGN).map(([k,n])=>`<option value="s:${k}"${v==='s:'+k?' selected':''}>${esc(n)}</option>`).join('')+'</optgroup>';continue}
const L=Object.entries(FI).filter(([,f])=>f[1]===c);if(L.length)h+=`<optgroup label="${t}">`+L.map(([k,f])=>`<option value="f:${k}"${v==='f:'+k?' selected':''}>${esc(f[0])}</option>`).join('')+'</optgroup>'}return h}
const fOpt=(L,v)=>L.map(([a,b])=>`<option value="${a}"${String(a)===String(v)?' selected':''}>${b}</option>`).join('');
/* операнд: індикатор + інтервал + параметри (pre — 'a' або 'b') */
function fOpnd(o,pre,sig){const id=o.t==='s'?'s:'+o.i:'f:'+o.i,F=o.t==='f'?FI[o.i]:null,P=F?fiP(o.i,o.p):{};
return`<select data-f="${pre}i" class="fsi" aria-label="Індикатор">${fiOpts(id,sig)}</select><div class="fpr"><select data-f="${pre}tf" aria-label="Інтервал">${fOpt(FTF,+o.tf||0)}</select>`+
(F?F[3].map(([k,n],j)=>`<label class="fpp">${esc(n)}<input data-f="${pre}p${j}" type="number" inputmode="decimal" step="any" value="${P[k]}"></label>`).join(''):'')+'</div>'}
function fRow(f,sig){const a=f.a||{t:'f',i:'rsi',tf:0,p:[]},isS=a.t==='s',b=f.b||{t:'n',v:30},bt=b.t==='f'?'f':'n';
return`<div class="csf">${fOpnd(a,'a',sig)}`+(isS?'<div class="mu fsh">Сигнал у напрямку угоди (Long — сигнал на покупку, Short — на продаж)</div>':
`<div class="fpr"><select data-f="op" aria-label="Порівняння">${fOpt(FOPS,f.op||'<')}</select><select data-f="bt" aria-label="З чим порівнювати">${fOpt([['n','Число'],['f','Індикатор']],bt)}</select></div>`+
(bt==='f'?fOpnd(b,'b',false):`<input data-f="bv" type="number" inputmode="decimal" step="any" value="${isFinite(+b.v)?+b.v:''}" aria-label="Число">`))+
'<button type="button" class="ghost csx" title="Прибрати фільтр">× фільтр</button></div>'}
function csDraw(el,cs,sig=true){if(!el)return;const G=Array.isArray(cs)?cs.filter(g=>Array.isArray(g)):[];
el.innerHTML=G.map((gr,j)=>`<div class="csg"><div class="csgh"><b>${j?'АБО · ':''}Група ${j+1}</b><button type="button" class="ghost csgx" title="Прибрати групу">×</button></div>${gr.map(f=>fRow(f,sig)).join('')}<button type="button" class="ghost csa">+ фільтр</button></div>`).join('')+
`<div class="cstr"><button type="button" class="ghost csga">${G.length?'+ група «АБО»':'+ додати фільтр'}</button>${typeof tplSel==='function'?tplSel():''}</div><p class="mu cstph"></p>`;el.dataset.sig=sig?1:0}
function csOp(c,pre){const v=c.querySelector(`[data-f="${pre}i"]`);if(!v)return null;const[t,i]=v.value.split(':'),tf=+c.querySelector(`[data-f="${pre}tf"]`).value||0,p=[];
for(let j=0;;j++){const x=c.querySelector(`[data-f="${pre}p${j}"]`);if(!x)break;p.push(+x.value)}return t==='s'?{t:'s',i,tf}:{t:'f',i,tf,p}}
function csRead(el){if(!el)return[];return[...el.querySelectorAll(':scope>.csg')].map(g=>[...g.querySelectorAll(':scope>.csf')].map(c=>{const a=csOp(c,'a');if(a.t==='s')return{a};
const bt=c.querySelector('[data-f="bt"]').value,bv=c.querySelector('[data-f="bv"]');return{a,op:c.querySelector('[data-f="op"]').value,b:bt==='f'?(csOp(c,'b')||{t:'f',i:'ema',tf:0,p:[]}):{t:'n',v:bv&&bv.value!==''?+bv.value:NaN}}}))}
/* події редактора: кнопки й структурні зміни (індикатор, тип порівняння) — перемалювати; решта — лише перерахунок */
function csWire(el,onChange){el.addEventListener('click',e=>{const t=e.target.closest('button');if(!t||!el.contains(t))return;e.preventDefault();const cs=csRead(el),G=[...el.querySelectorAll(':scope>.csg')];
const gi=G.indexOf(t.closest('.csg'));if(t.classList.contains('csga'))cs.push([{a:{t:'f',i:'rsi',tf:0,p:[]},op:'<',b:{t:'n',v:30}}]);
else if(t.classList.contains('csgx'))cs.splice(gi,1);else if(t.classList.contains('csa'))cs[gi].push({a:{t:'f',i:'rsi',tf:0,p:[]},op:'<',b:{t:'n',v:30}});
else if(t.classList.contains('csx')){const R=[...G[gi].querySelectorAll(':scope>.csf')];cs[gi].splice(R.indexOf(t.closest('.csf')),1);if(!cs[gi].length)cs.splice(gi,1)}else return;
csDraw(el,cs,el.dataset.sig==='1');onChange()});
el.addEventListener('change',e=>{if(e.target.classList.contains('cstpl')){const k=e.target.value;if(k==='')return;const h=tplAdd(el,+k);const p=el.querySelector('.cstph');if(p)p.textContent=h;onChange();return}
const k=e.target.dataset&&e.target.dataset.f;if(!k||!/^(ai|bi|bt)$/.test(k))return;const cs=csRead(el);
const c=e.target.closest('.csf'),gi=[...el.querySelectorAll(':scope>.csg')].indexOf(c.closest('.csg')),fi=[...c.parentNode.querySelectorAll(':scope>.csf')].indexOf(c),f=cs[gi][fi];
if(k==='ai'&&f.a.t==='f')f.a.p=[];if(k==='bi'&&f.b&&f.b.t==='f')f.b.p=[];if(k==='bt'&&f.b&&f.b.t==='f'&&!f.b.i)f.b={t:'f',i:'ema',tf:0,p:[]};
csDraw(el,cs,el.dataset.sig==='1');onChange()})}
/* короткий опис набору для підсумку розділу */
function csSum(cs){if(!csOn(cs))return'';const n=cs.reduce((a,g)=>a+(g||[]).length,0);return`${n} фільтр.${cs.length>1?` у ${cs.length} групах`:''}`}
/* перевірка гнучких наборів бота */
function flexBad(g){if(g.flx&&!csOn(g.fe))return'Гнучкі індикатори: додайте хоча б один фільтр умов входу.';
const L=[[g.flx?g.fe:[],'Умови входу'],[g.flx&&!g.d?g.fes:[],'Умови входу в Short'],[g.flx?g.fx:[],'Тейк за сигналом'],[g.fsl,'Стоп за сигналом']];
for(const[cs,w]of L){const e=csBad(g,cs,w);if(e)return e}
if(Array.isArray(g.oc))for(let k=1;k<g.oc.length;k++)if(csIsNew(g.oc[k])){const e=csBad(g,g.oc[k],`Ордер ${k+1}`);if(e)return e}return''}
/* заповнення й перемикачі розділів: режим (прості / гнучкі) і напрямок (для набору Short нейтрального бота) */
function flxMode(){const f=$('#fg');if(!f)return;f.dataset.flx=$('#fflx').value;f.dataset.d=$('#fdr').value;f.dataset.mg=$('#fmg').value}
function flxFill(g){$('#fmg').value=g.mg==='c'?'c':'i';$('#fflx').value=g.flx?1:0;csDraw($('#cs-fe'),g.fe);csDraw($('#cs-fes'),g.fes);csDraw($('#cs-fx'),g.fx);csDraw($('#cs-fsl'),g.fsl);flxMode()}
['#cs-fe','#cs-fes','#cs-fx','#cs-fsl'].forEach(s=>{const e=$(s);csDraw(e,[]);csWire(e,()=>pv())});
$('#fflx').addEventListener('change',flxMode);$('#fmg').addEventListener('change',flxMode);$('#fdr').addEventListener('change',flxMode);flxMode();
/* «Розрахувати пороги»: підбір на історії (рушій flexTune), результат — у форму; показує прибуток на відборі до і після */
$('#fcalc').addEventListener('click',e=>{e.preventDefault();const c=cfg(),m=$('#fcalcm');if(!csOn(c.g.fe)){m.textContent='Спершу додайте фільтри входу.';return}
m.textContent='Рахую… (кілька секунд)';$('#fcalc').disabled=true;setTimeout(()=>{try{const r=flexTune({...c.g},c.per,60,Date.now()%1e4);
if(!r){m.textContent='Замало даних для розрахунку: збільште період бектесту.';return}const f=q=>q?`${q.v.pnl>=0?'+':''}${n2(q.v.pnl,2)} USDT на відборі (угод: ${q.v.n})`:'угод замало';
if(r.after&&r.after!==r.before){fill(r.g);pv();m.textContent=`Готово: ${f(r.before)} → ${f(r.after)}. Перевірте бектестом — останні 30 % періоду в розрахунку не брали участі.`}
else m.textContent=`Кращих порогів не знайдено (${f(r.before)}).`}catch(x){m.textContent='Не вдалося розрахувати: '+x.message}finally{$('#fcalc').disabled=false}},30)});
