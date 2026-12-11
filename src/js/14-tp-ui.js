/* ---------- конструктор: тейк «Свій» — кілька тейків і «зупинити бота після стопу» ----------
   g.tps = [[прибуток від середньої (частка), частка початкової позиції], …]; частки разом 100 %, прибуток зростає. */
function tpHtml(){return sel('ftpm','Режим тейку',[['s','Простий: один тейк (+ Multi-TP)'],['m','Свій: кілька тейків']],'s')+
'<div class="fw tpm"><div class="gtb" id="ftpt"></div><div class="gsum mu" id="ftpsum"></div><button type="button" class="ghost gad" id="ftpadd">+ тейк</button></div>'+
sel('fsls','Зупинити бота після стопу',[[0,'Ні'],[1,'Так — нових угод не відкривати']],0)+
sel('fslb','Стоп рахувати від',[[0,'Середньої ціни (рухається з докупівлями)'],[1,'Останнього ордера сітки (фіксований)']],0)}
function tpRows(){return[...$$('#ftpt .gtr')].map(r=>[+r.querySelector('[data-t="p"]').value,+r.querySelector('[data-t="v"]').value])}
function tpDraw(R){$('#ftpt').innerHTML=R.map(([p,v],k)=>`<div class="gtr"><span class="gtn">${k+1}</span><label>Прибуток, %<input data-t="p" type="number" inputmode="decimal" step="any" value="${p}"></label>`+
`<label>Частка позиції, %<input data-t="v" type="number" inputmode="decimal" step="any" value="${v}"></label>`+(R.length>2?'<button type="button" class="ghost gtx" title="Прибрати тейк">×</button>':'<span></span>')+'</div>').join('');tpSum()}
function tpSum(){const v=tpRows().reduce((a,x)=>a+(+x[1]||0),0),e=$('#ftpsum');e.textContent=`Тейків: ${tpRows().length} з 10 · закривається ${n2(v,2)} % позиції${Math.abs(v-100)>.5?' — має бути 100 %':''}`;e.classList.toggle('dn',Math.abs(v-100)>.5)}
function tpMode(){const f=$('#fg');if(f)f.dataset.tpm=$('#ftpm').value}
function tpRead(g){g.sls=+$('#fsls').value;g.slb=+$('#fslb').value||0;if($('#ftpm').value!=='m'){g.tps=[];return}const R=tpRows();g.tps=R.map(([p,v])=>[p/100,v/100]);g._tsum=R.reduce((a,x)=>a+(+x[1]||0),0)}
function tpBad(g){if(!tpsOn(g))return'';if(g.tps.length>10)return'Свій тейк: не більше 10 тейків.';if(Math.abs((g._tsum||0)-100)>.5)return`Свій тейк: частки разом мають дати 100 % позиції (зараз ${n2(g._tsum||0,2)} %).`;
for(let k=0;k<g.tps.length;k++){const[p,v]=g.tps[k];if(!(p>0&&p<10))return'Свій тейк: прибуток кожного тейку від 0 до 1000 %.';if(!(v>0))return'Свій тейк: частка кожного тейку більша за 0.';if(k&&p<=g.tps[k-1][0])return'Свій тейк: кожен наступний тейк — з більшим прибутком.'}
if(g.trail>0)return'Свій тейк не поєднується з трейлінгом: вимкніть трейлінг (0).';return''}
function tpFill(g){const m=tpsOn(g)?'m':'s';$('#ftpm').value=m;$('#fsls').value=g.sls?1:0;$('#fslb').value=+g.slb?1:0;tpDraw(m==='m'?g.tps.map(([p,v])=>[+(p*100).toFixed(4),+(v*100).toFixed(3)]):[[1,50],[2,50]]);tpMode()}
$('#ftpm').addEventListener('change',tpMode);
$('#ftpt').addEventListener('input',e=>{if(e.target.dataset.t)tpSum()});
$('#ftpt').addEventListener('click',e=>{const x=e.target.closest('.gtx');if(!x)return;e.preventDefault();const R=tpRows();R.splice([...$$('#ftpt .gtr')].indexOf(x.closest('.gtr')),1);tpDraw(R);pv()});
$('#ftpadd').addEventListener('click',e=>{e.preventDefault();const R=tpRows();if(R.length>=10)return;const L=R[R.length-1]||[1,50];R.push([+(L[0]+1).toFixed(4),0]);tpDraw(R);pv()});
tpDraw([[1,50],[2,50]]);tpMode();
