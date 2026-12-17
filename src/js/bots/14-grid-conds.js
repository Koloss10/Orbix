/* ---------- конструктор: сітка вручну й умови докупівлі ----------
   Відступи — від попереднього ордера, у %; обсяги — пропорції ордерів (наприклад, % суми бота: 11 16 24 49).
   Числа розділяються пробілом, «;» або комою з пробілом; дробові — з крапкою (або комою, якщо між числами є пробіл).
   Умови докупівлі: для кожного ордера 2…N — список умов «індикатор · таймфрейм · < або > · значення»; усі мають виконатися. */
function gridNums(t){t=String(t||'').trim();if(!t)return[];const P=/[;\s]/.test(t)?t.split(/[;\s]+/).map(x=>x.replace(/,$/,'').replace(',','.')):t.split(',');
return P.filter(x=>x!=='').map(Number)}
function gnTxt(a){return(a||[]).map(x=>String(+(+x).toFixed(4)).replace('.',',')).join('  ')}
/* режими сітки: 'k' — крок і множник; 's' — простий: перекриття (глибина сітки від входу), мартингейл, кількість;
   'o' — свій: таблиця ордерів (відступ і обсяг кожного, від попереднього ордера або від ціни входу; обсяги — % суми бота, разом 100). */
/* готові набори: [назва, перекриття %, мартингейл %, ордерів, тейк %, підтяжка %]; для Short — глибше перекриття й менша підтяжка */
function gpre(){const sh=+($('#fdr')||{}).value<0;return sh?[['Консервативний',50,5,20,.75,.1],['Помірний',40,5,15,.6,.1],['Агресивний',30,5,10,.55,.1]]:[['Консервативний',40,5,20,.75,.5],['Помірний',25,5,15,.6,.4],['Агресивний',15,5,10,.55,.4]]}
function gridHtml(){return sel('fgm','Режим сітки',[['k','Крок і множник'],['s','Простий: перекриття і мартингейл'],['o','Свій: таблиця ордерів']],'k')+
'<div class="fw gms"><div class="gpre">'+gpre().map(([n,o,m,c,tp,pu],j)=>`<button type="button" class="ghost gpb" data-j="${j}"><b>${n}</b><span>перекриття ${o} % · мартингейл ${m} % · ${c} орд. · тейк ${tp} % · підтяжка ${pu} %</span></button>`).join('')+'</div></div>'+
'<label class="gms">Перекриття, % (глибина сітки від ціни входу)<input id="fov" type="number" inputmode="decimal" step="any" value="25"></label>'+
'<label class="gms">Мартингейл, % (кожен ордер більший за попередній)<input id="fmm" type="number" inputmode="decimal" step="any" value="5"></label>'+
'<div class="fw gmo"><label>Відступ рахується<select id="fgr"><option value="p">від попереднього ордера</option><option value="e">від ціни входу</option></select></label>'+
'<div class="gtb" id="fgtb"></div><div class="gsum mu" id="fgsum"></div><button type="button" class="ghost gad" id="fgadd">+ ордер</button></div>'+
'<div class="fw ocb"><b>Умови докупівлі</b><span class="mu"> — ордер з умовами виконується ринковим за закриттям свічки, коли ціна дійшла до рівня і виконана хоча б одна група умов. Для нейтрального бота умови пишуться для Long, Short — дзеркально.</span><div id="foc"></div></div>'}
/* сітка «простий»: рівні рівномірно від входу до глибини перекриття; обсяги ростуть на мартингейл % */
function gridSimple(n,ov,mm){const gs=[],gv=[];let prev=1;for(let k=0;k<n;k++){gv.push(+(100*(1+mm/100)**k).toFixed(6));if(!k)continue;const L=1-ov/100*k/(n-1);gs.push(1-L/prev);prev=L}return{gs,gv}}
/* таблиця «свій»: рядки [відступ %, обсяг %]; перший рядок — вхід (відступ 0) */
function gtRows(){return[...$$('#fgtb .gtr')].map(r=>[+r.querySelector('[data-g="s"]').value,+r.querySelector('[data-g="v"]').value])}
function gtDraw(R){const fe=$('#fgr').value==='e';let lvl=1,h='';R.forEach(([s,v],k)=>{lvl=k?(fe?1-s/100:lvl*(1-s/100)):1;
h+=`<div class="gtr"><span class="gtn">${k+1}</span><label>Відступ, %<input data-g="s" type="number" inputmode="decimal" step="any" value="${k?s:0}"${k?'':' disabled'}></label>`+
`<label>Обсяг, %<input data-g="v" type="number" inputmode="decimal" step="any" value="${v}"></label><span class="gte mu">${k?`від входу −${n2((1-lvl)*100,2)} %`:'вхід'}</span>`+
(k?'<button type="button" class="ghost gtx" title="Прибрати ордер">×</button>':'<span></span>')+'</div>'});$('#fgtb').innerHTML=h;gtSum()}
function gtSum(){const R=gtRows(),v=R.reduce((a,x)=>a+(+x[1]||0),0),e=$('#fgsum');e.textContent=`Ордерів: ${R.length} з 40 · розподілено ${n2(v,2)} % суми бота${Math.abs(v-100)>.5?' — має бути 100 %':''}`;e.classList.toggle('dn',Math.abs(v-100)>.5)}
/* таблиця → відступи від попереднього (частки) й обсяги */
function gtToGrid(R,fe){const gs=[];let prev=1;R.forEach(([s],k)=>{if(!k)return;const L=fe?1-s/100:prev*(1-s/100);gs.push(1-L/prev);prev=L});return{gs,gv:R.map(x=>+x[1])}}
/* відступи й обсяги бота → рядки таблиці (обсяги — у % суми бота) */
function gridToRows(g,fe){const n=g.orders||1,V=[],R=[];for(let k=0;k<n;k++)V.push(volAt(g,k));const sv=V.reduce((a,b)=>a+b,0);let L=1;
for(let k=0;k<n;k++){if(k)L*=1-stepAt(g,k);R.push([k?+(fe?(1-L)*100:stepAt(g,k)*100).toFixed(4):0,+(V[k]/sv*100).toFixed(3)])}return R}
function gridMode(){const m=$('#fgm').value,f=$('#fg');if(f)f.dataset.gm=m}
/* читання сітки з форми у g (викликає cfg): режим, відступи, обсяги, кількість ордерів */
function gridRead(g){const m=$('#fgm').value;g.gm=m;g.gs=[];g.gv=[];
if(m==='s'){g.gov=+$('#fov').value;g.gmm=+$('#fmm').value;const S=gridSimple(Math.max(1,g.orders),g.gov,g.gmm);g.gs=S.gs;g.gv=S.gv}
else if(m==='o'){const R=gtRows(),fe=$('#fgr').value==='e';g.gfe=fe?1:0;g.orders=R.length;const S=gtToGrid(R,fe);g.gs=S.gs;g.gv=S.gv;g._gsum=R.reduce((a,x)=>a+(+x[1]||0),0)}}
function gridBadMode(g){if(g.gm==='s'&&(!(g.gov>0&&g.gov<100)||!(g.gmm>=0&&g.gmm<=200)))return'Простий режим сітки: перекриття від 0 до 100 %, мартингейл від 0 до 200 %.';
if(g.gm==='o'){if(g.orders>40)return'Свій режим сітки: не більше 40 ордерів.';if(Math.abs((g._gsum||0)-100)>.5)return`Свій режим сітки: обсяги ордерів мають разом дати 100 % (зараз ${n2(g._gsum||0,2)} %).`;
if(g.gs.some(x=>!(x>0&&x<1)))return g.gfe?'Свій режим сітки: відступ кожного ордера від входу має бути більшим, ніж у попереднього, і меншим за 100 %.':'Свій режим сітки: відступи від 0 до 100 %.';
if(g.gv.some(x=>!(x>0)))return'Свій режим сітки: обсяг кожного ордера більший за 0.'}return''}
/* старі умови ордера (v26: [{i, tf, op, v}] — для Long; для Short дзеркально) → набір гнучких умов (для Short — уже віддзеркалений) */
function ocLegacy(C,d){if(csIsNew(C))return C;if(!Array.isArray(C)||!C.length)return[];const map={atr:'atrp',stoch:'stk'};
return[C.map(c=>{const i=map[c.i]||c.i,M=OCI[c.i]&&OCI[c.i][2],v=+c.v;let op=c.op,w=v;if(d<0&&M&&M(1)!==1){op=op==='<'?'>':'<';w=M(v)}return{a:{t:'f',i,tf:+c.tf||0,p:[]},op,b:{t:'n',v:w}}})]}
/* умови з форми: oc[k] — набір гнучких умов ордера k+1 (k ≥ 1), oc[0] порожній */
function ocRead(){const o=[];$$('#foc .cs').forEach(e=>{o[+e.dataset.k]=csRead(e)});for(let k=0;k<o.length;k++)if(!o[k])o[k]=[];return o.some(x=>csOn(x))?o:[]}
function ocDraw(oc,d=+$('#fdr').value){const n=typeof gridN==='function'&&$('#fgm')?gridN():Math.max(1,Math.round(+$('#fo').value||1)),e=$('#foc');if(!e)return;let h='';
for(let k=1;k<n;k++)h+=`<div class="ocg"><div class="ocn">Ордер ${k+1}</div><div class="cs" data-k="${k}"></div></div>`;
e.innerHTML=n>1?h:'<span class="mu">Лише один ордер — докупівель немає.</span>';e.dataset.n=n;
$$('#foc .cs').forEach(c=>{csDraw(c,ocLegacy(oc[+c.dataset.k],d));csWire(c,()=>pv())})}
function gridFill(g){const m=g.gm||(g.gs&&g.gs.length||g.gv&&g.gv.length?'o':'k');$('#fgm').value=m;$('#fov').value=g.gov||25;$('#fmm').value=g.gmm!=null?g.gmm:5;$('#fgr').value=g.gfe?'e':'p';
gtDraw(gridToRows({...DEF,...g},!!g.gfe));gridMode();ocDraw(Array.isArray(g.oc)?g.oc:[],g.d)}
$('#fgm').addEventListener('change',()=>{if($('#fgm').value==='o'&&!$$('#fgtb .gtr').length)gtDraw(gridToRows({...DEF,...cfg().g,gs:[],gv:[]},false));gridMode();ocDraw(ocRead())});
$('#fgr').addEventListener('change',()=>{const fe0=$('#fgr').value!=='e',S=gtToGrid(gtRows(),fe0);gtDraw(gridToRows({...DEF,orders:S.gv.length,gs:S.gs,gv:S.gv},!fe0));pv()});
$('#fgtb').addEventListener('input',e=>{if(e.target.dataset.g)gtSum()});
$('#fgtb').addEventListener('change',e=>{if(e.target.dataset.g==='s'){const R=gtRows();gtDraw(R)}});
$('#fgtb').addEventListener('click',e=>{const x=e.target.closest('.gtx');if(!x)return;e.preventDefault();const R=gtRows(),i=[...$$('#fgtb .gtr')].indexOf(x.closest('.gtr'));R.splice(i,1);gtDraw(R);ocDraw(ocRead());pv()});
$('#fgadd').addEventListener('click',e=>{e.preventDefault();const R=gtRows();if(R.length>=40)return;const L=R[R.length-1]||[0,10],fe=$('#fgr').value==='e';R.push([fe?+(L[0]+2).toFixed(4):2,L[1]]);gtDraw(R);ocDraw(ocRead());pv()});
$$('.gpb').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();const[,o,m,c,tp,pu]=gpre()[+b.dataset.j];$('#fov').value=o;$('#fmm').value=m;$('#fo').value=c;if($('#ft'))$('#ft').value=tp;if($('#fpu'))$('#fpu').value=pu;$('#fo').dispatchEvent(new Event('input',{bubbles:true}));pv()}));
$('#fo').addEventListener('input',()=>{const n=Math.max(1,Math.round(+$('#fo').value||1));if(+$('#foc').dataset.n!==n)ocDraw(ocRead().slice(0,n))});
function gridN(){return $('#fgm').value==='o'?Math.max(1,$$('#fgtb .gtr').length):Math.max(1,Math.round(+$('#fo').value||1))}
ocDraw([]);
