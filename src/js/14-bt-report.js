/* ---------- звіт бектесту: розподіл виконаних ордерів, вінрейт, тіні свічок, резерв на серію збитків,
   таблиця угод із сортуванням (PnL, MAE / MFE угоди, ордери, тривалість, причина закриття) ---------- */
function btRows(R,c){const g=c.g,tf=g.tf||1,k0=dk(g),A=aggC(hist(k0),tf),k=Math.min(A.length,Math.floor(c.per/tf)),C=A.slice(-k),eq=R.eq||[],W=tfMs(tf),ix=new Map(C.map((x,i)=>[x.t,i]));
return R.b.tr.map((t,j)=>{const t0=t.f&&t.f[0]?t.f[0].t:t.ts,a=ix.get(t0),b=ix.get(t.ts);let mae=Math.min(0,t.pnl),mfe=Math.max(0,t.pnl);
if(a!=null&&b!=null){const base=a>0?eq[a-1]:0;for(let i=a;i<b;i++){const u=eq[i]-base;if(u<mae)mae=u;if(u>mfe)mfe=u}}
const why=t.liq?'ліквідація':t.sl?'стоп':t.ss?'стоп-сигнал':t.xs?'сигнал':t.man?'вручну':'тейк';
const margin=g.base*(t.f?t.f.filter(x=>x.k==='e').length:1);
return{j:j+1,t0,dur:Math.max(W,t.ts-t0+W),n:t.n,tps:t.f?t.f.filter(x=>x.k==='x').length:0,why,pnl:t.pnl,pp:margin>0?t.pnl/margin*100:0,mae,mfe,d:t.d||g.d||1}})}
function wicks(C){const up=[],dn=[];for(const x of C){if(!(x.c>0))continue;up.push((x.h-Math.max(x.o,x.c))/x.c*100);dn.push((Math.min(x.o,x.c)-x.l)/x.c*100)}
const q=(a,p)=>{if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.floor(p*(s.length-1)))]};
return{u9:q(up,.9),u99:q(up,.99),um:Math.max(0,...up),d9:q(dn,.9),d99:q(dn,.99),dm:Math.max(0,...dn)}}
function btReport(R,c,s){const g=c.g,tr=R.b.tr,rows=btRows(R,c),n=rows.length;if(!n)return'';
const tf=g.tf||1,A=aggC(hist(dk(g)),tf),k=Math.min(A.length,Math.floor(c.per/tf)),C=A.slice(-k),days=Math.max(1,k*tfMs(tf)/864e5),w=wicks(C);
let gp=0,gl=0,run=0,worstRun=0;for(const t of tr){if(t.pnl>0){gp+=t.pnl;run=0}else{gl+=t.pnl;run+=t.pnl;worstRun=Math.min(worstRun,run)}}
const win=tr.filter(t=>t.pnl>0).length,cnt={};rows.forEach(r=>{cnt[r.n]=(cnt[r.n]||0)+1});const mx=Math.max(g.orders||1,...Object.keys(cnt).map(Number));
const bars=Array.from({length:mx},(_,i)=>cnt[i+1]||0),bm=Math.max(1,...bars),BW=Math.max(8,Math.min(28,260/mx));
const hist2=`<svg class="rpb" viewBox="0 0 ${mx*(BW+4)+4} 106" role="img" aria-label="Скільки ордерів виконувалось в угодах">${bars.map((v,i)=>`<rect x="${4+i*(BW+4)}" y="${92-v/bm*70}" width="${BW}" height="${Math.max(1,v/bm*70)}" rx="3"></rect><text x="${4+i*(BW+4)+BW/2}" y="104">${i+1}</text>${v?`<text x="${4+i*(BW+4)+BW/2}" y="${88-v/bm*70}">${v}</text>`:''}`).join('')}</svg>`;
const wr=win/n,ang=2*Math.PI*wr,big=wr>.5?1:0,ex=50+40*Math.sin(ang),ey=50-40*Math.cos(ang);
const ring=`<svg class="rpr" viewBox="0 0 100 100" role="img" aria-label="Вінрейт ${n2(wr*100,0)} %"><circle cx="50" cy="50" r="40"></circle>${wr>=1?'<circle class="w" cx="50" cy="50" r="40"></circle>':wr>0?`<path class="w" d="M50 10 A40 40 0 ${big} 1 ${ex.toFixed(2)} ${ey.toFixed(2)}"></path>`:''}<text x="50" y="47">${n2(wr*100,0)} %</text><text x="50" y="62" class="s">вінрейт</text></svg>`;
return`<details class="card rp" style="margin-top:12px" open><summary><b>Звіт за угодами</b></summary>
<div class="k" style="margin-top:10px">${K('Прибуток (сума виграшних)',f(gp),cls(gp))}${K('Збиток (сума програшних)',f(gl),cls(gl))}${K('Ефективність за день',f(s.pnl/days))}${K('Резерв на найгіршу серію збитків',f(-worstRun))}${K('Тінь ↑: p0,9 / p0,99 / макс',n2(w.u9,2)+' / '+n2(w.u99,2)+' / '+n2(w.um,2)+' %')}${K('Тінь ↓: p0,9 / p0,99 / макс',n2(w.d9,2)+' / '+n2(w.d99,2)+' / '+n2(w.dm,2)+' %')}</div>
<div class="rpg"><div><h4>Виконано ордерів в угоді</h4>${hist2}${btDepth(bars,n,rows)}</div><div><h4>Прибуткові / збиткові</h4>${ring}<p class="mu">${win} / ${n-win} з ${n}</p></div></div>
<h4>Угоди (${n})</h4><div class="rpt" data-s="j" data-o="-1" data-n="50">${btTable(rows,'j',-1,50)}</div>
<p class="mu" style="margin-top:8px">Тіні — довжина верхніх і нижніх тіней свічок у % (p0,99 — 99 % тіней не довші): підказка, наскільки далеко ставити перший ордер і стоп. Резерв — сума найгіршої серії збиткових угод поспіль. MAE / MFE угоди — найгірший і найкращий проміжний результат за цінами закриття свічок. PnL % — від маржі виконаних ордерів.</p></details>`}
const BTCOL=[['j','№'],['t0','Відкрито'],['dur','Тривалість'],['n','Ордерів'],['why','Закриття'],['pnl','PnL, USDT'],['pp','PnL, %'],['mae','MAE'],['mfe','MFE']];
function btTable(rows,key,ord,lim){const S=[...rows].sort((a,b)=>{const x=a[key],y=b[key];return(typeof x==='string'?x.localeCompare(y):x-y)*ord}),dt=t=>new Date(t).toLocaleString('uk-UA',{day:'2-digit',month:'2-digit',year:'2-digit',hour:'2-digit',minute:'2-digit'});
return`<div class="rptw"><table><thead><tr>${BTCOL.map(([k,t])=>`<th data-k="${k}"${k===key?` aria-sort="${ord>0?'ascending':'descending'}"`:''}><button type="button">${t}${k===key?(ord>0?' ↑':' ↓'):''}</button></th>`).join('')}</tr></thead><tbody>${S.slice(0,lim).map(r=>`<tr><td>${r.j}</td><td>${dt(r.t0)}</td><td>${hrs(r.dur)}</td><td>${r.n}${r.tps>1?` · ${r.tps} TP`:''}</td><td>${r.why}</td><td class="${cls(r.pnl)}">${f(r.pnl)}</td><td class="${cls(r.pp)}">${f(r.pp,1)}</td><td class="dn">${f(r.mae)}</td><td class="up">${f(r.mfe)}</td></tr>`).join('')}</tbody></table></div>${S.length>lim?`<button type="button" class="ghost rpm">Показати ще (${S.length-lim})</button>`:''}`}
/* сортування й «показати ще»: рядки зберігаються на контейнері результатів після кожного бектесту */
$('#res').addEventListener('click',e=>{const box=e.target.closest('.rpt');if(!box||!$('#res')._rows)return;const th=e.target.closest('th'),more=e.target.closest('.rpm');if(!th&&!more)return;e.preventDefault();
let key=box.dataset.s,ord=+box.dataset.o,lim=+box.dataset.n;if(th){const k=th.dataset.k;ord=k===key?-ord:-1;key=k}else lim+=100;
box.dataset.s=key;box.dataset.o=ord;box.dataset.n=lim;box.innerHTML=btTable($('#res')._rows,key,ord,lim)});

/* глибина угод: у скількох угодах (%) спрацював кожен ордер сітки і кожен тейк — чи не задовга або закоротка сітка */
function btDepth(bars,n,rows){if(!n)return'';const reach=bars.map((_,k)=>bars.slice(k).reduce((a,v)=>a+v,0)/n*100),tp=Math.max(0,...rows.map(r=>r.tps||0));
const li=reach.slice(1).map((v,k)=>`<li>Ордер ${k+2} — ${n2(v,v<10?1:0)} %</li>`).join('');
const tl=tp>1?Array.from({length:tp},(_,k)=>`<li>Тейк ${k+1} — ${n2(rows.filter(r=>(r.tps||0)>k).length/n*100,0)} %</li>`).join(''):'';
return li||tl?`<details class="rpd"><summary class="mu">У скількох угодах спрацював кожен ордер${tl?' і тейк':''}</summary><ul class="pfl">${li}${tl}</ul><p class="mu pfh">Останні ордери майже ніколи не спрацьовують — сітку можна скоротити й вивільнити депозит; спрацьовують часто — сітка закоротка для цієї пари.</p></details>`:''}
