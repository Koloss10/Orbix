/* ---------- Міні-графік біля стакану (v55): чиста логіка без мережі й DOM ----------
   Свічки K: [{t,o,h,l,c,v}] за зростанням часу. Зони підтримки й опору — з розворотів (локальних максимумів і мінімумів),
   рівні дня — з денних свічок, теплокарта — заявки стакану по рядках ціни, ліквідації — з потоку allLiquidation Bybit,
   малюнки користувача — горизонтальні рівні (h), похилі лінії (t) і зони (z). */
const CH_TF={1:6e4,5:3e5,15:9e5,30:18e5,60:36e5,240:144e5,D:864e5};
/* свічка з потоку kline Bybit → {t,o,h,l,c,v}; оновлення останньої або нова в кінці; не більше max */
function kRow(x){return{t:+x.start,o:+x.open,h:+x.high,l:+x.low,c:+x.close,v:+x.volume}}
function kAdd(K,k,max=600){if(!(k&&k.t>0&&k.h>0))return K;const l=K[K.length-1];if(l&&l.t===k.t)K[K.length-1]=k;else if(!l||k.t>l.t){K.push(k);if(K.length>max)K.splice(0,K.length-max)}return K}
/* середній діапазон свічки (ATR без гепів) за n останніх */
function chAtr(K,n=14){const L=K.slice(-n);return L.length?L.reduce((s,k)=>s+(k.h-k.l),0)/L.length:0}
/* зони підтримки й опору: розвороти (вершина вища за w свічок з обох боків), злиті в межах tol;
   лишаються зони з n ≥ minN дотиків, найсильніші першими; k — 'r' (опір, вище ціни) або 's' (підтримка) */
function chSR(K,{w=3,tol=0,minN=2,max=6}={}){if(K.length<2*w+3)return[];const last=K[K.length-1].c,tl=tol||Math.max(last*.0015,chAtr(K)*.6),P=[];
for(let i=w;i<K.length-w;i++){let hi=1,lo=1;for(let j=i-w;j<=i+w;j++){if(j===i)continue;if(K[j].h>K[i].h)hi=0;if(K[j].l<K[i].l)lo=0}if(hi)P.push(K[i].h);if(lo)P.push(K[i].l)}
P.sort((a,b)=>a-b);const G=[];for(const p of P){const g=G[G.length-1];if(g&&p-g.hi<=tl){g.hi=p;g.s+=p;g.n++}else G.push({lo:p,hi:p,s:p,n:1})}
return G.filter(g=>g.n>=minN).map(g=>{const p=g.s/g.n,pad=tl*.25;return{p,lo:g.lo-pad,hi:g.hi+pad,n:g.n,k:p>=last?'r':'s'}}).sort((a,b)=>b.n-a.n||Math.abs(a.p-last)-Math.abs(b.p-last)).slice(0,max)}
/* рівні дня з денних свічок (D — за зростанням часу: …, вчора, сьогодні) */
function chDay(D){const L=[],t=D[D.length-1],y=D[D.length-2];if(t){L.push({p:t.o,t:'Відкриття дня'},{p:t.h,t:'Максимум дня'},{p:t.l,t:'Мінімум дня'})}
if(y){L.push({p:y.h,t:'Максимум учора'},{p:y.l,t:'Мінімум учора'})}return L.filter(x=>x.p>0)}
/* теплокарта ліквідності: заявки стакану V в діапазоні [lo, hi], розкладені на rows рядків (згори вниз), у $ */
function chHeat(V,lo,hi,rows){const H=new Array(rows).fill(0);if(!(hi>lo)||rows<1)return H;const k=rows/(hi-lo);
for(const [p,q] of [...V.bids,...V.asks]){if(p<lo||p>hi)continue;const i=Math.min(rows-1,Math.floor((hi-p)*k));H[i]+=p*q}return H}
/* ліквідації з потоку: S='Buy' — ліквідували лонг (примусовий продаж), 'Sell' — шорт; L — за зростанням часу */
function chLiq(L,list,now,keep=864e5,max=2000){for(const x of list||[]){const v=+x.v,p=+x.p;if(v>0&&p>0)L.push({t:+x.T||now,s:x.S==='Buy'?1:-1,v,p,u:v*p})}
let i=0;while(i<L.length&&(now-L[i].t>keep||L.length-i>max))i++;if(i)L.splice(0,i);return L}
/* малюнки користувача: лише відомі види й скінченні числа; не більше max */
function chDrSan(L,max=60){return(Array.isArray(L)?L:[]).filter(d=>d&&(d.k==='h'?d.p>0:(d.k==='t'||d.k==='z')&&[d.t1,d.t2,d.p1,d.p2].every(Number.isFinite)&&d.p1>0&&d.p2>0)).slice(-max)
.map(d=>d.k==='h'?{k:'h',p:+d.p}:{k:d.k,t1:+d.t1,p1:+d.p1,t2:+d.t2,p2:+d.p2})}
/* відстань від точки (x, y) до малюнка в пікселях; X(t), Y(p) — перетворення в координати полотна */
function chHit(d,x,y,X,Y){if(d.k==='h')return Math.abs(Y(d.p)-y);const x1=X(d.t1),y1=Y(d.p1),x2=X(d.t2),y2=Y(d.p2);
if(d.k==='z'){const l=Math.min(x1,x2),r=Math.max(x1,x2),t=Math.min(y1,y2),b=Math.max(y1,y2);return x>=l&&x<=r&&y>=t&&y<=b?0:Math.hypot(Math.max(l-x,0,x-r),Math.max(t-y,0,y-b))}
const dx=x2-x1,dy=y2-y1,L2=dx*dx+dy*dy,u=L2?Math.max(0,Math.min(1,((x-x1)*dx+(y-y1)*dy)/L2)):0;return Math.hypot(x-(x1+u*dx),y-(y1+u*dy))}
/* найближчий малюнок у межах tol пікселів: індекс або -1 */
function chPick(L,x,y,X,Y,tol=6){let b=-1,bd=tol;L.forEach((d,i)=>{const s=chHit(d,x,y,X,Y);if(s<=bd){bd=s;b=i}});return b}
/* межі шкали ціни: свічки плюс поточна ціна, з полями pad */
function chRange(K,extra=[],pad=.08){const P=[...K.flatMap(k=>[k.h,k.l]),...extra].filter(x=>x>0);if(!P.length)return null;let lo=Math.min(...P),hi=Math.max(...P);
if(hi===lo){hi*=1.001;lo*=.999}const d=(hi-lo)*pad;return{lo:lo-d,hi:hi+d}}
/* рівні для драбини: ціни ліній користувача, межі зон, автоматичні зони й рівні дня → [{p,k:'u'|'a',t}] */
function chLevels(dr,sr,day){const L=[];for(const d of dr||[])if(d.k==='h')L.push({p:d.p,k:'u',t:'ваш рівень'});else if(d.k==='z')L.push({p:Math.max(d.p1,d.p2),k:'u',t:'ваша зона'},{p:Math.min(d.p1,d.p2),k:'u',t:'ваша зона'});
for(const z of sr||[])L.push({p:z.p,k:'a',t:z.k==='r'?'опір':'підтримка'});for(const x of day||[])L.push({p:x.p,k:'a',t:x.t.toLowerCase()});return L}
/* ---------- масштаб і рух (v56), як у TradingView ----------
   cw — ширина свічки в пікселях, off — на скільки свічок відгорнули в минуле (0 — живий край, rp порожніх місць справа),
   pw — ширина області свічок. Індекси свічок рахуються від останньої (n − 1). */
const CH_CW=[2,48];
const chZoom=(cw,k)=>Math.min(CH_CW[1],Math.max(CH_CW[0],cw*k));
/* x-координата центру свічки i і зворотне: індекс (дробовий) під x */
const chXi=(i,n,pw,cw,off,rp=2)=>pw-cw/2-(n-1+rp-off-i)*cw;
const chIx=(x,n,pw,cw,off,rp=2)=>n-1+rp-off-(pw-cw/2-x)/cw;
/* видимі індекси [i0, i1] */
function chVis(n,pw,cw,off,rp=2){if(!n)return[0,-1];const a=Math.floor(chIx(0,n,pw,cw,off,rp)),b=Math.ceil(chIx(pw,n,pw,cw,off,rp));return[Math.max(0,a),Math.min(n-1,b)]}
/* новий off після зміни ширини свічки, щоб свічка під x лишилась на місці */
function chAnchor(off,cw0,cw1,x,pw,rp=2){const rel=rp-off-(pw-cw0/2-x)/cw0;return rp-rel-(pw-cw1/2-x)/cw1}
/* межі off: у минуле — поки видно хоч 5 свічок, у майбутнє — не більше ніж на 80 % ширини */
const chClampOff=(off,n,pw,cw)=>Math.min(Math.max(0,n-5),Math.max(-.8*pw/cw,off));
/* шкала цін: розтягнути / стиснути навколо середини (k > 1 — більший діапазон, графік стискається) і зсунути на dy пікселів */
function chPScale(lo,hi,k){const m=(lo+hi)/2,h=(hi-lo)/2*Math.min(50,Math.max(.02,k));return{lo:m-h,hi:m+h}}
function chPShift(lo,hi,dy,H){const d=dy/H*(hi-lo);return{lo:lo+d,hi:hi+d}}
/* позначки шкали часу: «круглий» крок (хвилини, кратний таймфрейму) не дрібніший за gap пікселів; tzo — зсув місцевого часу в мс */
const CH_TST=[1,2,5,10,15,30,60,120,180,240,360,720,1440,2880,10080,20160,43200];
function chTicks(K,i0,i1,cw,tfm,gap=80,tzo=0){const tm=tfm/6e4,need=gap/cw*tm,st=(CH_TST.find(m=>m>=need&&m%tm===0)||Math.ceil(need/tm)*tm)*6e4,L=[];
for(let i=Math.max(0,i0);i<=i1&&i<K.length;i++)if((K[i].t+tzo)%st===0)L.push(i);return L}
