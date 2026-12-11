/* ---------- Фоновий потік для важких розрахунків (Orbix Pilot, топ ботів) ----------
   Підбір і walk-forward рахуються секундами; у головному потоці це «заморожувало» екран (не гортається, не натискається,
   довго не з'являються боти). Тут той самий рушій (скрипт #oxeng) працює у Web Worker: головний потік передає свічки
   й дані пари, отримує результат. Якщо Worker недоступний (старий браузер, заборона blob:) — розрахунок у головному потоці, як раніше. */
let OXW=null,OXN=0,OXBAD=0;const OXQ=new Map();
const OXGLUE=`
const oxPs=(g,dep,TP)=>{const p={};for(const[per]of TP){const s=summ(bt(g,per,dep,0),dep);p[per]={pnl:s.pnl,roi:s.roi,n:s.n,wr:s.wr,ddp:s.ddp}}return p};
self.onmessage=e=>{const{id,op,a,md,dt,pr}=e.data;try{Object.assign(MD,md);for(const k in dt)DT[k]=dt[k];for(const k in pr)if(PAIRS[k])Object.assign(PAIRS[k],pr[k]);let r;
if(op==='pilot'){const c=a.c;let t;if(c.grd)t=gridAuto(c);else if(c.trd)t=trendAuto(c);else if(c.nf!==-2)t=auto(c,0);else{const it=autoSelG(c,0);for(;;){const x=it.next().value;if(!x)break;if(x.done){t=x.done;break}self.postMessage({id,prog:{p:x.p,t:x.t}})}}
r={list:Array.from(t||[]),scr:t&&t.scr||null,nev:t&&t.nev||0}}
else if(op==='top'){const c=a.c,t=auto(c,a.salt),w=wfo(c,{folds:8,ns:4}),wf=w&&{v:w.verdict,pos:w.pos,n:w.n,oos:w.oos,wfe:w.wfe},items=[];
if(wf&&(wf.v==='стабільна'||wf.v==='сумнівна'))for(const o of t){const E=evalC(o,c);if(E.st.n>=5&&E.st.pnl>0&&!E.sf.liq)items.push({g:E.g,need:E.need,M:E.M,res:E.reserve,troi:E.st.roi,tdd:E.st.ddp,tn:E.st.n,fund:E.fund,liq:E.sf.liq,p:oxPs(E.g,E.need,a.tper)})}
r={wf,items}}
else if(op==='lab')r=labBt(a.g,a.per,a.dep,a.N||60,a.seed||1);
else throw new Error('невідома дія '+op);self.postMessage({id,r})}catch(err){self.postMessage({id,err:String(err&&err.message||err)})}};`;
function oxWorker(){if(OXW||OXBAD)return OXW;try{const src=$('#oxeng').textContent+OXGLUE,u=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));OXW=new Worker(u);
OXW.onmessage=e=>{const m=e.data,q=OXQ.get(m.id);if(!q)return;if(m.prog){q.prog&&q.prog(m.prog);return}OXQ.delete(m.id);m.err?q.no(new Error(m.err)):q.ok(m.r)};
OXW.onerror=e=>{OXBAD=1;try{OXW.terminate()}catch(_){}OXW=null;for(const q of OXQ.values())q.no(new Error('фоновий потік недоступний: '+(e.message||'помилка')));OXQ.clear()}}catch(e){OXBAD=1;OXW=null}return OXW}
/* дані для потоку: свічки потрібних ключів, режим даних, фільтри й фандинг, параметри пар */
function oxPack(keys,pairs){const dt={};for(const k of keys){const v=DT[k];if(v)dt[k]=v}const pr={};for(const p of pairs)if(PAIRS[p])pr[p]=PAIRS[p];
return{md:{mode:MD.mode,src:MD.src,fut:MD.fut,flt:MD.flt,xflt:MD.xflt,fr:MD.fr,oi:MD.oi,ftk:MD.ftk,tk:MD.tk},dt,pr}}
/* виконати дію у фоні; null — Worker недоступний (викликач рахує по-старому) */
function oxRun(op,a,keys,pairs,prog){const w=oxWorker();if(!w)return null;const id=++OXN,d=oxPack(keys,pairs);
return new Promise((ok,no)=>{OXQ.set(id,{ok,no,prog});try{w.postMessage({id,op,a,...d})}catch(e){OXQ.delete(id);no(e)}})}
