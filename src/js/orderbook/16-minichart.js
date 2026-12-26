/* ---------- Міні-графік біля кожного стакану (v55) ----------
   Свічки Bybit (REST на старті, далі потік kline), поверх — що ввімкнено в «Що показувати на графіку» (CH.f, localStorage ox_chf):
   ліквідність (смуга заявок справа), плотності, зони підтримки й опору, рівні дня, ліквідації, мої ордери й позиція,
   видимий діапазон стакану; рівні з графіка — тонкою лінією і в самому стакані. Малюнки (рівень, лінія, зона) — для кожної пари окремо (ox_drw).
   Масштаб як у TradingView (v56): колесо й щипок — час, перетягування — історія (старіші свічки довантажуються), шкала цін — розтягнути / стиснути,
   «A» — авто-масштаб, «⇥» — до поточних свічок; ширина свічки запам'ятовується для пари й таймфрейму (CH.zm).
   Логіка — 07-ob-chart.js. */
const CHF_DEF={heat:1,dens:1,auto:1,day:1,liq:1,mk:1,lad:1,rng:1};
const CHF_L=[['heat','Ліквідність — смуга заявок стакану справа'],['dens','Плотності — лінії від моменту появи'],['auto','Зони підтримки й опору (автоматично)'],['day','Рівні дня: відкриття, максимум, мінімум'],
['liq','Ліквідації — кружечки (червоні — лонги, зелені — шорти)'],['mk','Мої ордери, позиція, тейк і стоп'],['lad','Рівні з графіка — і в стакані'],['rng','Видимий діапазон стакану']];
const CH_TFL=[[1,'1 хв'],[5,'5 хв'],[15,'15 хв'],[30,'30 хв'],[60,'1 год'],[240,'4 год'],['D','1 день']];
const chTfV=v=>v==='D'?'D':CH_TF[v]?+v:0;
const CH_KMAX=5000,CH_AX=56,CH_TA=16,CH_ZMN=200;
const CH=(()=>{let j={},d={};try{j=JSON.parse(localStorage.getItem('ox_chf')||'{}')||{}}catch(e){}try{d=JSON.parse(localStorage.getItem('ox_drw')||'{}')||{}}catch(e){}
const f={...CHF_DEF};for(const k in CHF_DEF)if(j.f&&k in j.f)f[k]=j.f[k]?1:0;const tf={};for(const [p,v] of Object.entries(j.tf||{}))if(chTfV(v))tf[p]=chTfV(v);
const zm={};for(const [k,v] of Object.entries(j.zm||{}).slice(-CH_ZMN))if(+v>=CH_CW[0]&&+v<=CH_CW[1])zm[k]=+v;
const dr={};for(const [p,L] of Object.entries(d&&typeof d==='object'?d:{}))dr[p]=chDrSan(L);return{f,tf,zm,hide:j.hide?1:0,tool:'',dr,drag:null,hov:null,clr:-1,pan:null,pts:new Map(),zt:0}})();
const chSave=()=>{try{localStorage.setItem('ox_chf',JSON.stringify({f:CH.f,tf:CH.tf,zm:CH.zm,hide:CH.hide}))}catch(e){}};
const chDrSave=()=>{try{localStorage.setItem('ox_drw',JSON.stringify(CH.dr))}catch(e){}};
/* ціна з графіка — до кроку ціни біржі */
const chPx=(q,p)=>q.tk?mnRound(p,q.tk):+p.toPrecision(8);
const chTf=q=>CH.tf[q.pair]||5;
const chDr=q=>CH.dr[q.pair]||[];
/* вигляд графіка панелі: ширина свічки, зсув у минуле (у свічках), авто-масштаб ціни, ручні межі ціни */
const chCw0=()=>obMob()?6:7;
function chVw(q){const key=q.pair+'|'+chTf(q);if(!q.vw||q.vw.key!==key)q.vw={key,cw:CH.zm[key]||chCw0(),off:0,auto:1,lo:0,hi:0};return q.vw}
const chZS=q=>{const v=q.vw;if(!v)return;delete CH.zm[v.key];CH.zm[v.key]=+v.cw.toFixed(2);const k=Object.keys(CH.zm);if(k.length>CH_ZMN)delete CH.zm[k[0]];chSave();lkZoom(q)};
/* свічки й денні рівні: REST Bybit (публічний, без ключів) */
const kMap=r=>({t:+r[0],o:+r[1],h:+r[2],l:+r[3],c:+r[4],v:+r[5]});
const chUrl=(s,tf,lim,end)=>`https://api.bybit.com/v5/market/kline?category=linear&symbol=${s}&interval=${tf}&limit=${lim}${end?'&end='+end:''}`;
/* після обриву зв'язку — свіжі свічки зливаються з уже завантаженими (історія й вигляд лишаються) */
async function chLoad(q){const tf=chTf(q),s=sym(q.pair),pair=q.pair,kf0=q.kf;q.kf=0;q.kerr='';
try{const j=await jget(chUrl(s,tf,500));if(j.retCode)throw new Error(j.retMsg||'Bybit');
if(q.pair!==pair||chTf(q)!==tf)return;const L=(j.result.list||[]).map(kMap).reverse(),O=q.K,l=O[O.length-1],v=q.vw;
if(kf0===tf&&l&&L.length&&L[0].t<=l.t){const add=L.filter(k=>k.t>l.t).length;q.K=[...O.filter(k=>k.t<L[0].t),...L].slice(-CH_KMAX);if(v&&v.off>.5)v.off+=add}
else{q.K=L;q.hend=0;q.hlt=0;if(v)v.off=0}q.kf=tf;q._sk=''}
catch(e){q.kerr='Не вдалося завантажити свічки: '+e.message}
chDayLoad(q)}
async function chDayLoad(q){const pair=q.pair;q.dyt=Date.now();
try{const j=await jget(chUrl(sym(pair),'D',2));if(!j.retCode&&q.pair===pair)q.DY=chDay((j.result.list||[]).map(kMap).reverse())}catch(e){}}
/* старіші свічки, коли відгорнули до початку */
async function chMore(q){if(q.hld||q.hend||!q.kf||!q.K.length||Date.now()<(q.hlt||0))return;const tf=q.kf,pair=q.pair,t0=q.K[0].t;q.hld=1;
try{const j=await jget(chUrl(sym(pair),tf,500,t0-1));if(j.retCode)throw new Error(j.retMsg||'Bybit');if(q.pair!==pair||q.kf!==tf||!q.K.length||q.K[0].t!==t0)return;
const L=(j.result.list||[]).map(kMap).reverse().filter(k=>k.t<t0),room=CH_KMAX-q.K.length;if(!L.length||room<=0){q.hend=1;return}
q.K=[...L.slice(-room),...q.K];if(L.length>=room)q.hend=1}
catch(e){q.hlt=Date.now()+15e3}finally{q.hld=0}}
/* зони перераховуються лише коли змінились свічки */
function chSRc(q){const K=q.K,l=K[K.length-1],key=K.length+':'+(l?l.t+':'+l.h+':'+l.l:'');if(q._sk!==key){q._sk=key;q.SR=chSR(K.slice(-300))}
if(q.kf&&Date.now()-(q.dyt||0)>3e5)chDayLoad(q)}
/* рівні для драбини панелі */
function chLv(q){if(!CH.f.lad)return[];return chLevels(chDr(q),CH.f.auto?q.SR:[],CH.f.day?q.DY:[])}
/* «Що показувати на графіку» — одна панель на всі графіки */
function chSetR(){const el=$('#chset');if(!el)return;const op=el.open;
el.innerHTML=`<summary class="mu">Що показувати на графіку</summary><div class="chck">${CHF_L.map(([k,l])=>`<label class="scau"><input type="checkbox" data-chf="${k}" ${CH.f[k]?'checked':''}> ${l}</label>`).join('')}</div>
<div class="row" style="gap:8px;flex-wrap:wrap"><button class="b sm" data-chall="0">Лише мої лінії</button><button class="b sm" data-chall="1">Показати все</button></div>
<p class="mu pfh">Свої рівні, похилі лінії й зони видно завжди. Малювати: оберіть інструмент над графіком (─ рівень, ╱ лінія, ▭ зона) і клацніть або протягніть по графіку; ⌫ — стерти малюнок, на який клацнете. Малюнки зберігаються для кожної пари.</p>
<p class="mu pfh">Масштаб: колесо миші над графіком — ближче / далі, протягніть графік — історія; протягніть шкалу цін справа — розтягнути або стиснути ціни, шкалу часу знизу — свічки ширші чи вужчі. «A» — авто-масштаб (або подвійний клік по шкалі цін), «⇥» — повернутись до поточних свічок. На телефоні — двома пальцями.</p>`;el.open=op}
/* шапка панелі: таймфрейм і показати / сховати графік */
function chHeadH(q){return`<select data-chtf="${q.i}" aria-label="Таймфрейм графіка">${CH_TFL.map(([v,l])=>`<option value="${v}"${chTf(q)===v?' selected':''}>${l}</option>`).join('')}</select><button class="b sm" data-chc="1" aria-pressed="${!CH.hide}">${CH.hide?'Графік ▸':'Графік ▾'}</button>`}
/* інструменти малювання над графіком */
function chTbH(q){const n=chDr(q).length,B=(t,l,ti)=>`<button class="b sm${CH.tool===t?' p':''}" data-cht="${t}" aria-pressed="${CH.tool===t}" title="${ti}">${l}</button>`;
return`<div class="mctb" role="toolbar" aria-label="Малювання на графіку">${B('h','─','Горизонтальний рівень: клацніть на ціні')}${B('t','╱','Похила лінія: протягніть')}${B('z','▭','Зона: протягніть прямокутник')}${B('x','⌫','Стерти: клацніть по малюнку')}${n?`<button class="b sm" data-chclr="${q.i}">${CH.clr===q.i?'Точно стерти всі?':'Очистити ('+n+')'}</button>`:''}</div>`}
function chTbR(){for(const q of obPs()){const pe=obPE(q),el=pe&&pe.querySelector('.mctb');if(el)el.outerHTML=chTbH(q);const cv=pe&&pe.querySelector('.mcv');if(cv)cv.classList.toggle('drw',!!CH.tool)}}
/* кольори з теми */
function chCol(){const cs=getComputedStyle(document.documentElement),g=k=>cs.getPropertyValue(k).trim();return{up:g('--up')||'#34D399',dn:g('--dn')||'#FB7185',mu:g('--mu')||'#8A93A6',tx:g('--tx')||'#E6E9F0',ln:g('--ln')||'#222838',ac:g('--ac')||'#22D3EE',wa:g('--warn')||'#FBBF24',pan:g('--pan')||'#12151D'}}
const chA=(c,a)=>{if(/^#[0-9a-f]{6}$/i.test(c)){const n=parseInt(c.slice(1),16);return`rgba(${n>>16},${(n>>8)&255},${n&255},${a})`}return c};
/* полотно графіка з накладками шкал (для пальців: тут не прокручується сторінка) і кнопками «A», «⇥» */
function chCvH(q){return`<div class="mcw"><canvas class="mcv${CH.tool?' drw':''}" aria-label="Міні-графік ${esc(q.pair)}"></canvas><div class="mcpa" aria-hidden="true"></div><div class="mcta" aria-hidden="true"></div>
<button class="mcB mcL" data-chlive="${q.i}" hidden title="До поточних свічок" aria-label="До поточних свічок">⇥</button><button class="mcB mcA on" data-chauto="${q.i}" aria-pressed="true" title="Авто-масштаб ціни" aria-label="Авто-масштаб ціни">A</button></div>`}
function chBtn(pe,st){const a=pe.querySelector('[data-chauto]'),l=pe.querySelector('[data-chlive]');if(!a||!l)return;
const on=!!(st&&st.auto),hid=!(st&&Math.abs(st.off)>.5),r=(st?st.r:CH_AX+4)+'px';if(a.classList.contains('on')!==on){a.classList.toggle('on',on);a.setAttribute('aria-pressed',String(on))}if(l.hidden!==hid)l.hidden=hid;if(l.style.right!==r)l.style.right=r}
/* підпис часу: дата для денних і півночі, інакше години */
const chTL=(t,day,full)=>{const d=new Date(t),z=v=>String(v).padStart(2,'0'),D=z(d.getDate())+'.'+z(d.getMonth()+1),Hm=z(d.getHours())+':'+z(d.getMinutes());return full?(day?D:D+' '+Hm):day||Hm==='00:00'?D:Hm};
/* два пальці на графіку — щипок, а не прокрутка сторінки (слухач лише на сітці стаканів, щоб не гальмувати прокрутку решти сторінки) */
function chTouchGuard(){if(CH.tg)return;const g=document.getElementById('obgrid');if(!g)return;CH.tg=1;g.addEventListener('touchmove',e=>{if(e.touches.length>1&&e.target.closest&&e.target.closest('.mcw'))e.preventDefault()},{passive:false})}
/* малювання одного графіка */
function chDraw(q,now){const pe=obPE(q),cv=pe&&pe.querySelector('.mcv');if(!cv||CH.hide)return;chTouchGuard();const W=cv.clientWidth,H=cv.clientHeight;if(!W||!H)return;
const dpr=Math.min(2,window.devicePixelRatio||1);if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)}
const x=cv.getContext('2d');if(!x)return;x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,W,H);const C=chCol(),f=CH.f;x.font='10px system-ui,sans-serif';x.textBaseline='middle';x.textAlign='left';
const ax=CH_AX,TA=CH_TA,hw=f.heat?30:0,pw=W-ax-hw,PH=H-TA,K=q.K,n=K.length,V=q.V||{bids:[],asks:[]},mid=V.mid||0;
if(!n||pw<20||PH<20){x.fillStyle=C.mu;x.fillText(q.kerr||'Завантажую свічки…',8,H/2);q._map=null;chBtn(pe,null);return}
const vw=chVw(q),tf=q.kf||chTf(q),tfm=CH_TF[tf],day=tf==='D',tL=K[n-1].t,cw=vw.cw;vw.off=chClampOff(vw.off,n,pw,cw);const off=vw.off,[i0,i1]=chVis(n,pw,cw,off);
if(i0<20)chMore(q);
let R=null;if(vw.auto||!(vw.hi>vw.lo)){R=chRange(K.slice(i0,i1+1),i1>=n-1&&mid?[mid]:[])||{lo:K[n-1].l*.99,hi:K[n-1].h*1.01};vw.lo=R.lo;vw.hi=R.hi}else R={lo:vw.lo,hi:vw.hi};
const xi=i=>chXi(i,n,pw,cw,off),X=t=>xi(n-1+(t-tL)/tfm),T=v=>tL+(chIx(v,n,pw,cw,off)-(n-1))*tfm,Y=p=>(R.hi-p)/(R.hi-R.lo)*PH,P=y=>R.hi-y/PH*(R.hi-R.lo),dg=obDg(mid||K[n-1].c);
q._map={X,Y,P,T,pw,W,H:PH,ax,hw};const LY=[];/* підписи ліній не накладаються */
const hl=(p,c,w,dash,lab,x1=0)=>{const y=Math.round(Y(p))+.5;if(y<0||y>PH)return;x.strokeStyle=c;x.lineWidth=w;x.setLineDash(dash||[]);x.beginPath();x.moveTo(x1,y);x.lineTo(pw,y);x.stroke();x.setLineDash([]);if(lab&&!LY.some(v=>Math.abs(v-y)<11)){LY.push(y);x.fillStyle=c;x.fillText(lab,Math.max(2,x1+2),y-7)}};
const tzo=-new Date(tL).getTimezoneOffset()*6e4,TK=chTicks(K,i0,i1,cw,tfm,80,tzo%tfm===0?tzo:0);
/* усе, що в області свічок, — обрізано по ній */
x.save();x.beginPath();x.rect(0,0,pw,PH);x.clip();
/* сітка */
x.strokeStyle=chA(C.ln,.6);x.lineWidth=1;for(let i=1;i<5;i++){const y=Math.round(PH*i/5)+.5;x.beginPath();x.moveTo(0,y);x.lineTo(pw,y);x.stroke()}
x.strokeStyle=chA(C.ln,.35);for(const i of TK){const cx=Math.round(xi(i))+.5;x.beginPath();x.moveTo(cx,0);x.lineTo(cx,PH);x.stroke()}
/* зони підтримки й опору */
if(f.auto)for(const z of q.SR||[]){const y1=Y(z.hi),y2=Y(z.lo);if(y2<0||y1>PH)continue;x.fillStyle=chA(z.k==='r'?C.dn:C.up,.12);x.fillRect(0,y1,pw,Math.max(2,y2-y1));x.fillStyle=chA(z.k==='r'?C.dn:C.up,.9);x.fillText(`${z.k==='r'?'опір':'підтримка'} ×${z.n}`,4,Math.max(7,Math.min(PH-7,(y1+y2)/2)))}
/* рівні дня */
if(f.day)for(const d of q.DY||[])hl(d.p,chA(C.wa,.75),1,[4,4],d.t);
/* видимий діапазон стакану */
if(f.rng&&q.lr){const y1=Y(q.lr.hi),y2=Y(q.lr.lo);x.fillStyle=chA(C.ac,.06);x.fillRect(0,y1,pw,y2-y1);x.fillStyle=chA(C.ac,.55);x.fillRect(pw-3,y1,3,Math.max(2,y2-y1))}
/* свічки */
const bw=Math.max(1,cw-Math.max(1,Math.round(cw*.2)));for(let i=i0;i<=i1;i++){const k=K[i],cx=Math.round(xi(i)),up=k.c>=k.o,col=up?C.up:C.dn;x.strokeStyle=col;x.lineWidth=1;x.beginPath();x.moveTo(cx+.5,Y(k.h));x.lineTo(cx+.5,Y(k.l));x.stroke();
const yo=Y(k.o),yc=Y(k.c);x.fillStyle=col;x.fillRect(Math.round(cx-bw/2+.5),Math.min(yo,yc),bw,Math.max(1,Math.abs(yc-yo)))}
/* плотності: лінія від моменту появи, товща — більша */
if(f.dens){const L=[...q.D.w.values()].filter(r=>r.p>=R.lo&&r.p<=R.hi),mx=Math.max(1,...L.map(r=>r.u));for(const r of L){const x1=Math.max(0,Math.min(pw,X(r.f)));hl(r.p,chA(r.s>0?C.up:C.dn,.9),1+3*Math.sqrt(r.u/mx),null,obUsd(r.u)+' $',x1)}}
/* ліквідації */
if(f.liq){const ta=K[i0].t-tfm;for(const l of q.LQ){if(l.t<ta||l.p<R.lo||l.p>R.hi)continue;const cx=Math.min(pw-2,X(l.t)),r=Math.min(12,2.5+Math.sqrt(l.u/1e3));x.beginPath();x.arc(cx,Y(l.p),r,0,Math.PI*2);x.fillStyle=chA(l.s>0?C.dn:C.up,.35);x.fill();x.strokeStyle=l.s>0?C.dn:C.up;x.lineWidth=1;x.stroke()}}
/* мої ордери, позиція, тейк, стоп */
if(f.mk){const act=PQ;PQ=q;const M=obMarks();PQ=act;for(const m of M)hl(m.p,m.c==='sg'?C.wa:m.c==='up'?C.up:C.dn,m.ps?2:1,m.ps?null:[2,3],m.t,pw*.55)}
/* малюнки */
const DR=chDr(q),pv=CH.drag&&CH.drag.i===q.i?[CH.drag]:[];for(const d of [...DR,...pv]){x.strokeStyle=C.ac;x.lineWidth=1.5;
if(d.k==='h')hl(d.p,C.ac,1.5,null,n2(d.p,dg));else if(d.k==='t'){x.beginPath();x.moveTo(X(d.t1),Y(d.p1));x.lineTo(X(d.t2),Y(d.p2));x.stroke()}
else{const l=Math.min(X(d.t1),X(d.t2)),t=Math.min(Y(d.p1),Y(d.p2));x.fillStyle=chA(C.ac,.12);x.fillRect(l,t,Math.abs(X(d.t2)-X(d.t1)),Math.abs(Y(d.p2)-Y(d.p1)));x.strokeRect(l,t,Math.abs(X(d.t2)-X(d.t1)),Math.abs(Y(d.p2)-Y(d.p1)))}}
/* поточна ціна */
if(mid)hl(mid,chA(C.tx,.5),1,[2,2]);
/* перехрестя під мишею */
const hv=CH.hov&&CH.hov.i===q.i?CH.hov:null,hi=hv?Math.round(chIx(Math.min(hv.x,pw),n,pw,cw,off)):0;
if(hv){x.strokeStyle=chA(C.tx,.35);x.setLineDash([3,3]);x.beginPath();x.moveTo(0,hv.y+.5);x.lineTo(pw,hv.y+.5);x.moveTo(Math.round(xi(hi))+.5,0);x.lineTo(Math.round(xi(hi))+.5,PH);x.stroke();x.setLineDash([])}
x.restore();
/* ліквідність: заявки стакану справа */
if(hw&&V.mid){const rows=Math.max(10,Math.floor(PH/3)),Hh=chHeat(V,R.lo,R.hi,rows),mx=Math.max(1,...Hh),rh=PH/rows;for(let i=0;i<rows;i++){if(!Hh[i])continue;x.fillStyle=chA(C.wa,Math.min(.95,.08+.87*Math.sqrt(Hh[i]/mx)));x.fillRect(pw+1,i*rh,hw-2,Math.max(1,rh-.5))}}
/* шкала цін */
x.strokeStyle=C.ln;x.lineWidth=1;x.beginPath();x.moveTo(pw+hw+.5,0);x.lineTo(pw+hw+.5,PH);x.moveTo(0,PH+.5);x.lineTo(W,PH+.5);x.stroke();
x.fillStyle=C.mu;for(let i=1;i<5;i++){const y=PH*i/5;if(y<PH-34)x.fillText(n2(P(y),dg),pw+hw+4,y)}/* нижче — кнопка «A» */
if(mid){const y=Y(mid);if(y>=0&&y<=PH){x.fillStyle=C.ac;x.fillRect(pw+hw,y-8,ax,16);x.fillStyle='#06111A';x.fillText(n2(mid,dg),pw+hw+4,y)}}
if(hv){x.fillStyle=C.ln;x.fillRect(pw+hw,hv.y-8,ax,16);x.fillStyle=C.tx;x.fillText(n2(P(hv.y),dg),pw+hw+4,hv.y)}
/* шкала часу */
x.textAlign='center';const hs=hv?chTL(tL+(hi-(n-1))*tfm,day,1):'',hw2=hv?x.measureText(hs).width/2+5:0,hx=hv?Math.max(hw2,Math.min(pw-hw2,xi(hi))):-1e9;
x.fillStyle=C.mu;let lx=-1e9,pd=null;for(const i of TK){const cx=xi(i),dd=new Date(K[i].t).toDateString(),nd=dd!==(pd==null?(i?new Date(K[i-1].t).toDateString():dd):pd);pd=dd;
if(cx<18||cx>pw-18||cx-lx<44||Math.abs(cx-hx)<hw2+22)continue;lx=cx;x.fillText(chTL(K[i].t,day||nd),cx,PH+TA/2)}
if(hv){x.fillStyle=C.ln;x.fillRect(hx-hw2,PH+1,hw2*2,TA-1);x.fillStyle=C.tx;x.fillText(hs,hx,PH+TA/2)}
x.textAlign='left';chBtn(pe,{auto:vw.auto,off,r:ax+hw+4})}
/* ---------- вказівник: малювання, рух і масштаб, перехрестя ---------- */
const chReg=(m,x,y)=>y>=m.H?'t':x>=m.W-m.ax?'p':'c';
const chAt=e=>{const w=e.target&&e.target.closest?e.target.closest('.mcw'):null;if(!w)return null;const pe=w.closest('.obpn'),q=pe&&obFind(pe.dataset.pi),cv=w.querySelector('.mcv');if(!q||!q._map||!cv)return null;
const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;return{q,cv,m:q._map,x,y,g:chReg(q._map,x,y)}};
const chRel=(q,e)=>{const r=obPE(q).querySelector('.mcv').getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
const chRd=q=>chDraw(q,Date.now());
document.addEventListener('pointerdown',e=>{if(e.target.closest&&e.target.closest('.mcw button'))return;const a=chAt(e);if(!a)return;const{q,m}=a;
if(e.pointerType==='touch'){CH.pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
if(CH.pts.size===2&&CH.pan&&CH.pan.i===q.i){const[p1,p2]=[...CH.pts.values()],v=chVw(q);CH.drag=null;CH.pan={i:q.i,g:'z',d0:Math.hypot(p1.x-p2.x,p1.y-p2.y)||1,cw0:v.cw,off0:v.off,mx:Math.min(m.pw,chRel(q,{clientX:(p1.x+p2.x)/2,clientY:0}).x),mv:1};e.preventDefault();return}}
if(CH.tool&&a.g==='c'){const x=Math.min(a.x,m.pw),p=chPx(q,m.P(a.y));e.preventDefault();
if(CH.tool==='h'){CH.dr[q.pair]=chDrSan([...chDr(q),{k:'h',p}]);chDrSave();chTbR();obR();return}
if(CH.tool==='x'){const L=chDr(q),i=chPick(L,a.x,a.y,m.X,m.Y,8);if(i>=0){CH.dr[q.pair]=L.filter((_,j)=>j!==i);chDrSave();chTbR();obR()}return}
CH.drag={i:q.i,k:CH.tool,t1:m.T(x),p1:p,t2:m.T(x),p2:p,x0:a.x,y0:a.y};try{a.cv.setPointerCapture(e.pointerId)}catch(er){}return}
if(e.button>0)return;const v=chVw(q);CH.pan={i:q.i,g:a.g,x0:e.clientX,y0:e.clientY,off0:v.off,cw0:v.cw,lo0:v.lo,hi0:v.hi,id:e.pointerId,pt:e.pointerType,mv:0};
if(e.pointerType==='mouse')e.preventDefault();try{e.target.setPointerCapture(e.pointerId)}catch(er){}});
/* рух вказівника: малюнок, що тягнеться; рух / масштаб графіка; перехрестя (лише миша) */
function chPanMove(e,P){const q=obFind(P.i),m=q&&q._map;if(!m){CH.pan=null;return}const v=chVw(q);
if(P.g==='z'){if(CH.pts.size<2)return;const[p1,p2]=[...CH.pts.values()],cw=chZoom(P.cw0,Math.hypot(p1.x-p2.x,p1.y-p2.y)/P.d0);v.off=chAnchor(P.off0,P.cw0,cw,P.mx,m.pw);v.cw=cw;chRd(q);return}
if(e.pointerId!==P.id)return;const dx=e.clientX-P.x0,dy=e.clientY-P.y0;if(!P.mv&&Math.hypot(dx,dy)<3)return;P.mv=1;
if(P.g==='p'){v.auto=0;Object.assign(v,chPScale(P.lo0,P.hi0,Math.exp(dy*.006)))}
else if(P.g==='t'){const cw=chZoom(P.cw0,Math.exp(dx*.008));v.off=chAnchor(P.off0,P.cw0,cw,m.pw,m.pw);v.cw=cw}
else{v.off=P.off0+dx/v.cw;if(P.pt!=='touch'&&(!v.auto||Math.abs(dy)>12)&&P.hi0>P.lo0){v.auto=0;Object.assign(v,chPShift(P.lo0,P.hi0,dy,m.H))}}
if(CH.hov){CH.hov=null}chRd(q)}
document.addEventListener('pointermove',e=>{if(CH.pts.has(e.pointerId))CH.pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
if(CH.drag){const q=obFind(CH.drag.i),m=q&&q._map;if(!m)return;const{x:rx,y}=chRel(q,e);CH.drag.t2=m.T(Math.min(rx,m.pw));CH.drag.p2=chPx(q,m.P(y));chRd(q);return}
if(CH.pan){chPanMove(e,CH.pan);return}const a=chAt(e);
const h=a&&e.pointerType==='mouse'&&a.g==='c'?{i:a.q.i,x:Math.round(a.x),y:Math.round(a.y)}:null;if(JSON.stringify(h)!==JSON.stringify(CH.hov)){const was=CH.hov;CH.hov=h;for(const i of new Set([was&&was.i,h&&h.i]))if(i!=null){const q=obFind(i);if(q)chRd(q)}}});
/* кінець руху: ширина свічки запам'ятовується */
function chEnd(e){CH.pts.delete(e.pointerId);const P=CH.pan;if(!P||(P.id!==e.pointerId&&P.g!=='z'))return;CH.pan=null;const q=obFind(P.i);if(q&&P.mv&&(P.g==='z'||P.g==='t'))chZS(q)}
document.addEventListener('pointerup',e=>{chEnd(e);const d=CH.drag;if(!d)return;CH.drag=null;const q=obFind(d.i);if(!q)return;const{x:rx,y}=chRel(q,e);
if(Math.hypot(rx-d.x0,y-d.y0)<6){obR();return}CH.dr[q.pair]=chDrSan([...chDr(q),{k:d.k,t1:d.t1,p1:d.p1,t2:d.t2,p2:d.p2}]);chDrSave();chTbR();obR()});
document.addEventListener('pointercancel',e=>{chEnd(e);if(CH.drag){CH.drag=null;obR()}});
/* колесо: над свічками — масштаб часу біля курсора (горизонтально або з Shift — рух), над шкалою цін — масштаб ціни */
document.addEventListener('wheel',e=>{const a=chAt(e);if(!a||e.target.closest('button'))return;e.preventDefault();const{q,m}=a,v=chVw(q),k=e.deltaMode===1?16:e.deltaMode===2?m.W:1,dx=e.deltaX*k,dy=e.deltaY*k;
if(a.g==='p'){if(!(v.hi>v.lo))return;v.auto=0;Object.assign(v,chPScale(v.lo,v.hi,Math.exp(dy*.002)))}
else if(Math.abs(dx)>Math.abs(dy)||e.shiftKey)v.off-=(Math.abs(dx)>Math.abs(dy)?dx:dy)/v.cw;
else{const cw=chZoom(v.cw,Math.exp(-dy*.0015));v.off=chAnchor(v.off,v.cw,cw,Math.min(a.x,m.pw),m.pw);v.cw=cw;clearTimeout(CH.zt);CH.zt=setTimeout(()=>chZS(q),400)}
chRd(q)},{passive:false});
/* подвійний клік: шкала цін — авто, шкала часу — початковий вигляд */
document.addEventListener('dblclick',e=>{const a=chAt(e);if(!a||a.g==='c')return;const v=chVw(a.q);e.preventDefault();if(a.g==='p')v.auto=1;else{v.cw=chCw0();v.off=0;v.auto=1;chZS(a.q)}chRd(a.q)});
/* перемикачі, таймфрейм, інструменти */
document.addEventListener('change',e=>{const d=e.target.dataset||{};if(d.chf){CH.f[d.chf]=e.target.checked?1:0;chSave();obR();return}
if(d.chtf!=null){const q=obFind(d.chtf),v=chTfV(e.target.value);if(!q||!v)return;CH.tf[q.pair]=v;q.K=[];q.kf=0;q.vw=null;lkTf(q);chSave();obStart()}});
document.addEventListener('click',e=>{const t=e.target.closest('[data-cht],[data-chclr],[data-chc],[data-chall],[data-chauto],[data-chlive]');if(!t)return;const d=t.dataset;
if(d.chauto!=null||d.chlive!=null){const q=obFind(d.chauto!=null?d.chauto:d.chlive);if(!q)return;const v=chVw(q);if(d.chlive!=null){v.off=0;v.auto=1}else v.auto=v.auto?0:1;chRd(q);return}
if(d.cht){CH.tool=CH.tool===d.cht?'':d.cht;CH.clr=-1;chTbR();return}
if(d.chc){CH.hide=CH.hide?0:1;chSave();obGrid();obR();return}
if(d.chall!=null){const on=+d.chall;for(const k in CHF_DEF)CH.f[k]=on||k==='mk'?1:0;if(!on)CH.f.mk=1;chSave();chSetR();obR();return}
if(d.chclr!=null){const q=obFind(d.chclr);if(!q)return;if(CH.clr!==q.i){CH.clr=q.i;chTbR();setTimeout(()=>{if(CH.clr===q.i){CH.clr=-1;chTbR()}},4000);return}CH.clr=-1;delete CH.dr[q.pair];chDrSave();chTbR();obR()}});
document.addEventListener('keydown',e=>{if(e.code==='Escape'&&CH.tool&&typeof CUR!=='undefined'&&CUR==='ob'){CH.tool='';CH.drag=null;chTbR();obR()}});
