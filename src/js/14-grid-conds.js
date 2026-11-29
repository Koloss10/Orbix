/* ---------- конструктор: сітка вручну й умови докупівлі (як у Veles) ----------
   Відступи — від попереднього ордера, у %; обсяги — пропорції ордерів (наприклад, % суми бота: 11 16 24 49).
   Числа розділяються пробілом, «;» або комою з пробілом; дробові — з крапкою (або комою, якщо між числами є пробіл).
   Умови докупівлі: для кожного ордера 2…N — список умов «індикатор · таймфрейм · < або > · значення»; усі мають виконатися. */
function gridNums(t){t=String(t||'').trim();if(!t)return[];const P=/[;\s]/.test(t)?t.split(/[;\s]+/).map(x=>x.replace(/,$/,'').replace(',','.')):t.split(',');
return P.filter(x=>x!=='').map(Number)}
function gnTxt(a){return(a||[]).map(x=>String(+(+x).toFixed(4)).replace('.',',')).join('  ')}
function gridHtml(){return'<label class="fw">Відступи вручну, % від попереднього ордера (порожньо — за кроком і множником)<input id="fgs" type="text" inputmode="decimal" placeholder="напр. 2  3  5"></label>'+
'<label class="fw">Обсяги ордерів вручну, пропорції з першим ордером (порожньо — мартингейл)<input id="fgv" type="text" inputmode="decimal" placeholder="напр. 11  16  24  49"></label>'+
'<div class="fw ocb"><b>Умови докупівлі</b><span class="mu"> — ордер з умовами виконується ринковим за закриттям свічки, коли ціна дійшла до рівня і виконана хоча б одна група умов. Для нейтрального бота умови пишуться для Long, Short — дзеркально.</span><div id="foc"></div></div>'}
/* старі умови ордера (v26: [{i, tf, op, v}] — для Long; для Short дзеркально) → набір гнучких умов (для Short — уже віддзеркалений) */
function ocLegacy(C,d){if(csIsNew(C))return C;if(!Array.isArray(C)||!C.length)return[];const map={atr:'atrp',stoch:'stk'};
return[C.map(c=>{const i=map[c.i]||c.i,M=OCI[c.i]&&OCI[c.i][2],v=+c.v;let op=c.op,w=v;if(d<0&&M&&M(1)!==1){op=op==='<'?'>':'<';w=M(v)}return{a:{t:'f',i,tf:+c.tf||0,p:[]},op,b:{t:'n',v:w}}})]}
/* умови з форми: oc[k] — набір гнучких умов ордера k+1 (k ≥ 1), oc[0] порожній */
function ocRead(){const o=[];$$('#foc .cs').forEach(e=>{o[+e.dataset.k]=csRead(e)});for(let k=0;k<o.length;k++)if(!o[k])o[k]=[];return o.some(x=>csOn(x))?o:[]}
function ocDraw(oc,d=+$('#fdr').value){const n=Math.max(1,Math.round(+$('#fo').value||1)),e=$('#foc');if(!e)return;let h='';
for(let k=1;k<n;k++)h+=`<div class="ocg"><div class="ocn">Ордер ${k+1}</div><div class="cs" data-k="${k}"></div></div>`;
e.innerHTML=n>1?h:'<span class="mu">Лише один ордер — докупівель немає.</span>';e.dataset.n=n;
$$('#foc .cs').forEach(c=>{csDraw(c,ocLegacy(oc[+c.dataset.k],d));csWire(c,()=>pv())})}
function gridFill(g){$('#fgs').value=gnTxt((g.gs||[]).map(x=>x*100));$('#fgv').value=gnTxt(g.gv);ocDraw(Array.isArray(g.oc)?g.oc:[],g.d)}
$('#fo').addEventListener('input',()=>{const n=Math.max(1,Math.round(+$('#fo').value||1));if(+$('#foc').dataset.n!==n)ocDraw(ocRead().slice(0,n))});
ocDraw([]);
