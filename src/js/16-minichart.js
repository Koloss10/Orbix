/* ---------- Міні-графік біля кожного стакану (v55) ----------
   Свічки Bybit (REST на старті, далі потік kline), поверх — що ввімкнено в «Що показувати на графіку» (CH.f, localStorage ox_chf):
   ліквідність (смуга заявок справа), плотності, зони підтримки й опору, рівні дня, ліквідації, мої ордери й позиція,
   видимий діапазон стакану; рівні з графіка — тонкою лінією і в самому стакані. Малюнки (рівень, лінія, зона) — для кожної пари окремо (ox_drw).
   Логіка — 06-chart.js. */
const CHF_DEF={heat:1,dens:1,auto:1,day:1,liq:1,mk:1,lad:1,rng:1};
const CHF_L=[['heat','Ліквідність — смуга заявок стакану справа'],['dens','Плотності — лінії від моменту появи'],['auto','Зони підтримки й опору (автоматично)'],['day','Рівні дня: відкриття, максимум, мінімум'],
['liq','Ліквідації — кружечки (червоні — лонги, зелені — шорти)'],['mk','Мої ордери, позиція, тейк і стоп'],['lad','Рівні з графіка — і в стакані'],['rng','Видимий діапазон стакану']];
const CH_TFL=[[1,'1 хв'],[5,'5 хв'],[15,'15 хв'],[60,'1 год']];
const CH=(()=>{let j={},d={};try{j=JSON.parse(localStorage.getItem('ox_chf')||'{}')||{}}catch(e){}try{d=JSON.parse(localStorage.getItem('ox_drw')||'{}')||{}}catch(e){}
const f={...CHF_DEF};for(const k in CHF_DEF)if(j.f&&k in j.f)f[k]=j.f[k]?1:0;const tf={};for(const [p,v] of Object.entries(j.tf||{}))if(CH_TF[v])tf[p]=+v;
const dr={};for(const [p,L] of Object.entries(d&&typeof d==='object'?d:{}))dr[p]=chDrSan(L);return{f,tf,hide:j.hide?1:0,tool:'',dr,drag:null,hov:null,clr:-1}})();
const chSave=()=>{try{localStorage.setItem('ox_chf',JSON.stringify({f:CH.f,tf:CH.tf,hide:CH.hide}))}catch(e){}};
const chDrSave=()=>{try{localStorage.setItem('ox_drw',JSON.stringify(CH.dr))}catch(e){}};
/* ціна з графіка — до кроку ціни біржі */
const chPx=(q,p)=>q.tk?mnRound(p,q.tk):+p.toPrecision(8);
const chTf=q=>CH.tf[q.pair]||5;
const chDr=q=>CH.dr[q.pair]||[];
/* свічки й денні рівні: REST Bybit (публічний, без ключів) */
async function chLoad(q){const tf=chTf(q),s=sym(q.pair),pair=q.pair;q.kf=0;q.kerr='';
try{const j=await jget(`https://api.bybit.com/v5/market/kline?category=linear&symbol=${s}&interval=${tf}&limit=300`);if(j.retCode)throw new Error(j.retMsg||'Bybit');
if(q.pair!==pair||chTf(q)!==tf)return;q.K=(j.result.list||[]).map(r=>({t:+r[0],o:+r[1],h:+r[2],l:+r[3],c:+r[4],v:+r[5]})).reverse();q.kf=tf;q._sk=''}
catch(e){q.kerr='Не вдалося завантажити свічки: '+e.message}
try{const j=await jget(`https://api.bybit.com/v5/market/kline?category=linear&symbol=${s}&interval=D&limit=2`);if(!j.retCode&&q.pair===pair){q.DY=chDay((j.result.list||[]).map(r=>({t:+r[0],o:+r[1],h:+r[2],l:+r[3],c:+r[4],v:+r[5]})).reverse());q.dyt=Date.now()}}catch(e){}}
/* зони перераховуються лише коли змінились свічки */
function chSRc(q){const K=q.K,l=K[K.length-1],key=K.length+':'+(l?l.t+':'+l.h+':'+l.l:'');if(q._sk!==key){q._sk=key;q.SR=chSR(K)}
if(q.kf&&Date.now()-(q.dyt||0)>3e5){q.dyt=Date.now();chLoad(q)}}
/* рівні для драбини панелі */
function chLv(q){if(!CH.f.lad)return[];return chLevels(chDr(q),CH.f.auto?q.SR:[],CH.f.day?q.DY:[])}
/* «Що показувати на графіку» — одна панель на всі графіки */
function chSetR(){const el=$('#chset');if(!el)return;const op=el.open;
el.innerHTML=`<summary class="mu">Що показувати на графіку</summary><div class="chck">${CHF_L.map(([k,l])=>`<label class="scau"><input type="checkbox" data-chf="${k}" ${CH.f[k]?'checked':''}> ${l}</label>`).join('')}</div>
<div class="row" style="gap:8px;flex-wrap:wrap"><button class="b sm" data-chall="0">Лише мої лінії</button><button class="b sm" data-chall="1">Показати все</button></div>
<p class="mu pfh">Свої рівні, похилі лінії й зони видно завжди. Малювати: оберіть інструмент над графіком (─ рівень, ╱ лінія, ▭ зона) і клацніть або протягніть по графіку; ⌫ — стерти малюнок, на який клацнете. Малюнки зберігаються для кожної пари.</p>`;el.open=op}
/* шапка панелі: таймфрейм і показати / сховати графік */
function chHeadH(q){return`<select data-chtf="${q.i}" aria-label="Таймфрейм графіка">${CH_TFL.map(([v,l])=>`<option value="${v}"${chTf(q)===v?' selected':''}>${l}</option>`).join('')}</select><button class="b sm" data-chc="1" aria-pressed="${!CH.hide}">${CH.hide?'Графік ▸':'Графік ▾'}</button>`}
/* інструменти малювання над графіком */
function chTbH(q){const n=chDr(q).length,B=(t,l,ti)=>`<button class="b sm${CH.tool===t?' p':''}" data-cht="${t}" aria-pressed="${CH.tool===t}" title="${ti}">${l}</button>`;
return`<div class="mctb" role="toolbar" aria-label="Малювання на графіку">${B('h','─','Горизонтальний рівень: клацніть на ціні')}${B('t','╱','Похила лінія: протягніть')}${B('z','▭','Зона: протягніть прямокутник')}${B('x','⌫','Стерти: клацніть по малюнку')}${n?`<button class="b sm" data-chclr="${q.i}">${CH.clr===q.i?'Точно стерти всі?':'Очистити ('+n+')'}</button>`:''}</div>`}
function chTbR(){for(const q of obPs()){const pe=obPE(q),el=pe&&pe.querySelector('.mctb');if(el)el.outerHTML=chTbH(q);const cv=pe&&pe.querySelector('.mcv');if(cv)cv.classList.toggle('drw',!!CH.tool)}}
/* кольори з теми */
function chCol(){const cs=getComputedStyle(document.documentElement),g=k=>cs.getPropertyValue(k).trim();return{up:g('--up')||'#34D399',dn:g('--dn')||'#FB7185',mu:g('--mu')||'#8A93A6',tx:g('--tx')||'#E6E9F0',ln:g('--ln')||'#222838',ac:g('--ac')||'#22D3EE',wa:g('--warn')||'#FBBF24',pan:g('--pan')||'#12151D'}}
const chA=(c,a)=>{if(/^#[0-9a-f]{6}$/i.test(c)){const n=parseInt(c.slice(1),16);return`rgba(${n>>16},${(n>>8)&255},${n&255},${a})`}return c};
/* малювання одного графіка */
function chDraw(q,now){const pe=obPE(q),cv=pe&&pe.querySelector('.mcv');if(!cv||CH.hide)return;const W=cv.clientWidth,H=cv.clientHeight;if(!W||!H)return;
const dpr=Math.min(2,window.devicePixelRatio||1);if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)}
const x=cv.getContext('2d');if(!x)return;x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,W,H);const C=chCol(),f=CH.f;x.font='10px system-ui,sans-serif';x.textBaseline='middle';
const ax=56,hw=f.heat?30:0,pw=W-ax-hw,cw=obMob()?6:7,n=Math.max(10,Math.floor(pw/cw)),K=q.K.slice(-n),V=q.V||{bids:[],asks:[]},mid=V.mid||0;
if(!K.length){x.fillStyle=C.mu;x.fillText(q.kerr||'Завантажую свічки…',8,H/2);q._map=null;return}
const tfm=CH_TF[q.kf||chTf(q)],t0=K[0].t,R=chRange(K,[mid]),X=t=>(t-t0)/tfm*cw+cw/2,Y=p=>(R.hi-p)/(R.hi-R.lo)*H,P=y=>R.hi-y/H*(R.hi-R.lo),T=v=>t0+(v/cw-.5)*tfm,dg=obDg(mid||K[K.length-1].c);
q._map={X,Y,P,T,pw,W,H};const LY=[];/* підписи ліній не накладаються */
const hl=(p,c,w,dash,lab,x1=0)=>{const y=Math.round(Y(p))+.5;if(y<0||y>H)return;x.strokeStyle=c;x.lineWidth=w;x.setLineDash(dash||[]);x.beginPath();x.moveTo(x1,y);x.lineTo(pw,y);x.stroke();x.setLineDash([]);if(lab&&!LY.some(v=>Math.abs(v-y)<11)){LY.push(y);x.fillStyle=c;x.fillText(lab,Math.max(2,x1+2),y-7)}};
/* сітка й шкала */
x.fillStyle=C.mu;for(let i=1;i<5;i++){const y=H*i/5;x.strokeStyle=chA(C.ln,.6);x.lineWidth=1;x.beginPath();x.moveTo(0,y+.5);x.lineTo(pw,y+.5);x.stroke();x.fillText(n2(P(y),dg),pw+hw+4,y)}
/* зони підтримки й опору */
if(f.auto)for(const z of q.SR||[]){const y1=Y(z.hi),y2=Y(z.lo);if(y2<0||y1>H)continue;x.fillStyle=chA(z.k==='r'?C.dn:C.up,.12);x.fillRect(0,y1,pw,Math.max(2,y2-y1));x.fillStyle=chA(z.k==='r'?C.dn:C.up,.9);x.fillText(`${z.k==='r'?'опір':'підтримка'} ×${z.n}`,4,Math.max(7,Math.min(H-7,(y1+y2)/2)))}
/* рівні дня */
if(f.day)for(const d of q.DY||[])hl(d.p,chA(C.wa,.75),1,[4,4],d.t);
/* видимий діапазон стакану */
if(f.rng&&q.lr){const y1=Y(q.lr.hi),y2=Y(q.lr.lo);x.fillStyle=chA(C.ac,.06);x.fillRect(0,y1,pw,y2-y1);x.fillStyle=chA(C.ac,.55);x.fillRect(pw-3,y1,3,Math.max(2,y2-y1))}
/* свічки */
for(const k of K){const cx=X(k.t),up=k.c>=k.o,col=up?C.up:C.dn;x.strokeStyle=col;x.lineWidth=1;x.beginPath();x.moveTo(Math.round(cx)+.5,Y(k.h));x.lineTo(Math.round(cx)+.5,Y(k.l));x.stroke();
const yo=Y(k.o),yc=Y(k.c);x.fillStyle=col;x.fillRect(Math.round(cx-cw/2+1),Math.min(yo,yc),cw-2,Math.max(1,Math.abs(yc-yo)))}
/* плотності: лінія від моменту появи, товща — більша */
if(f.dens){const L=[...q.D.w.values()].filter(r=>r.p>=R.lo&&r.p<=R.hi),mx=Math.max(1,...L.map(r=>r.u));for(const r of L){const x1=Math.max(0,Math.min(pw,X(r.f)));hl(r.p,chA(r.s>0?C.up:C.dn,.9),1+3*Math.sqrt(r.u/mx),null,obUsd(r.u)+' $',x1)}}
/* ліквідації */
if(f.liq)for(const l of q.LQ){if(l.t<t0-tfm||l.p<R.lo||l.p>R.hi)continue;const cx=Math.min(pw-2,X(l.t)),r=Math.min(12,2.5+Math.sqrt(l.u/1e3));x.beginPath();x.arc(cx,Y(l.p),r,0,Math.PI*2);x.fillStyle=chA(l.s>0?C.dn:C.up,.35);x.fill();x.strokeStyle=l.s>0?C.dn:C.up;x.lineWidth=1;x.stroke()}
/* ліквідність: заявки стакану справа */
if(hw&&V.mid){const rows=Math.max(10,Math.floor(H/3)),Hh=chHeat(V,R.lo,R.hi,rows),mx=Math.max(1,...Hh),rh=H/rows;for(let i=0;i<rows;i++){if(!Hh[i])continue;x.fillStyle=chA(C.wa,Math.min(.95,.08+.87*Math.sqrt(Hh[i]/mx)));x.fillRect(pw+1,i*rh,hw-2,Math.max(1,rh-.5))}}
/* мої ордери, позиція, тейк, стоп */
if(f.mk){const act=PQ;PQ=q;const M=obMarks();PQ=act;for(const m of M)hl(m.p,m.c==='up'?C.up:C.dn,m.ps?2:1,m.ps?null:[2,3],m.t,pw*.55)}
/* малюнки */
const DR=chDr(q),pv=CH.drag&&CH.drag.i===q.i?[CH.drag]:[];for(const d of [...DR,...pv]){x.strokeStyle=C.ac;x.lineWidth=1.5;
if(d.k==='h')hl(d.p,C.ac,1.5,null,n2(d.p,dg));else if(d.k==='t'){x.beginPath();x.moveTo(X(d.t1),Y(d.p1));x.lineTo(X(d.t2),Y(d.p2));x.stroke()}
else{const l=Math.min(X(d.t1),X(d.t2)),t=Math.min(Y(d.p1),Y(d.p2));x.fillStyle=chA(C.ac,.12);x.fillRect(l,t,Math.abs(X(d.t2)-X(d.t1)),Math.abs(Y(d.p2)-Y(d.p1)));x.strokeRect(l,t,Math.abs(X(d.t2)-X(d.t1)),Math.abs(Y(d.p2)-Y(d.p1)))}}
/* поточна ціна */
if(mid){const y=Y(mid);hl(mid,chA(C.tx,.5),1,[2,2]);x.fillStyle=C.ac;x.fillRect(pw+hw,y-8,ax,16);x.fillStyle='#06111A';x.fillText(n2(mid,dg),pw+hw+4,y)}
/* перехрестя під мишею */
if(CH.hov&&CH.hov.i===q.i){const y=CH.hov.y;x.strokeStyle=chA(C.tx,.35);x.setLineDash([3,3]);x.beginPath();x.moveTo(0,y+.5);x.lineTo(pw,y+.5);x.stroke();x.setLineDash([]);x.fillStyle=C.ln;x.fillRect(pw+hw,y-8,ax,16);x.fillStyle=C.tx;x.fillText(n2(P(y),dg),pw+hw+4,y)}}
/* ---------- вказівник на графіку: малювання, стирання, перехрестя ---------- */
const chAt=e=>{const cv=e.target&&e.target.closest?e.target.closest('.mcv'):null;if(!cv)return null;const pe=cv.closest('.obpn'),q=pe&&obFind(pe.dataset.pi);if(!q||!q._map)return null;const r=cv.getBoundingClientRect();return{q,cv,m:q._map,x:e.clientX-r.left,y:e.clientY-r.top}};
document.addEventListener('pointerdown',e=>{const a=chAt(e);if(!a||!CH.tool)return;const{q,m}=a,x=Math.min(a.x,m.pw),p=chPx(q,m.P(a.y));e.preventDefault();
if(CH.tool==='h'){CH.dr[q.pair]=chDrSan([...chDr(q),{k:'h',p}]);chDrSave();chTbR();obR();return}
if(CH.tool==='x'){const L=chDr(q),i=chPick(L,a.x,a.y,m.X,m.Y,8);if(i>=0){CH.dr[q.pair]=L.filter((_,j)=>j!==i);chDrSave();chTbR();obR()}return}
CH.drag={i:q.i,k:CH.tool,t1:m.T(x),p1:p,t2:m.T(x),p2:p,x0:a.x,y0:a.y};try{a.cv.setPointerCapture(e.pointerId)}catch(er){}});
document.addEventListener('pointermove',e=>{const a=chAt(e);if(CH.drag){const q=obFind(CH.drag.i),m=q&&q._map;if(!m)return;const r=(q&&obPE(q).querySelector('.mcv')).getBoundingClientRect(),xx=Math.min(e.clientX-r.left,m.pw),y=e.clientY-r.top;CH.drag.t2=m.T(xx);CH.drag.p2=chPx(q,m.P(y));chDraw(q,Date.now());return}
const h=a&&e.pointerType==='mouse'?{i:a.q.i,y:a.y}:null;if(JSON.stringify(h)!==JSON.stringify(CH.hov)){const was=CH.hov;CH.hov=h;for(const i of new Set([was&&was.i,h&&h.i]))if(i!=null){const q=obFind(i);if(q)chDraw(q,Date.now())}}});
document.addEventListener('pointerup',e=>{const d=CH.drag;if(!d)return;CH.drag=null;const q=obFind(d.i);if(!q)return;const r=obPE(q).querySelector('.mcv').getBoundingClientRect();
if(Math.hypot(e.clientX-r.left-d.x0,e.clientY-r.top-d.y0)<6){obR();return}CH.dr[q.pair]=chDrSan([...chDr(q),{k:d.k,t1:d.t1,p1:d.p1,t2:d.t2,p2:d.p2}]);chDrSave();chTbR();obR()});
document.addEventListener('pointercancel',()=>{if(CH.drag){CH.drag=null;obR()}});
/* перемикачі, таймфрейм, інструменти */
document.addEventListener('change',e=>{const d=e.target.dataset||{};if(d.chf){CH.f[d.chf]=e.target.checked?1:0;chSave();obR();return}
if(d.chtf!=null){const q=obFind(d.chtf);if(!q)return;CH.tf[q.pair]=+e.target.value;chSave();q.K=[];q.kf=0;obStart()}});
document.addEventListener('click',e=>{const t=e.target.closest('[data-cht],[data-chclr],[data-chc],[data-chall]');if(!t)return;const d=t.dataset;
if(d.cht){CH.tool=CH.tool===d.cht?'':d.cht;CH.clr=-1;chTbR();return}
if(d.chc){CH.hide=CH.hide?0:1;chSave();obGrid();obR();return}
if(d.chall!=null){const on=+d.chall;for(const k in CHF_DEF)CH.f[k]=on||k==='mk'?1:0;if(!on)CH.f.mk=1;chSave();chSetR();obR();return}
if(d.chclr!=null){const q=obFind(d.chclr);if(!q)return;if(CH.clr!==q.i){CH.clr=q.i;chTbR();setTimeout(()=>{if(CH.clr===q.i){CH.clr=-1;chTbR()}},4000);return}CH.clr=-1;delete CH.dr[q.pair];chDrSave();chTbR();obR()}});
document.addEventListener('keydown',e=>{if(e.code==='Escape'&&CH.tool&&typeof CUR!=='undefined'&&CUR==='ob'){CH.tool='';CH.drag=null;chTbR();obR()}});
