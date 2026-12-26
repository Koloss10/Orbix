/* ---------- Статистика ручної торгівлі: чиста логіка без мережі й DOM ----------
   Рядок — {id, symbol, side, qty, entry, exit, pnl, fee, origin, t, note, tag}; pnl уже з комісіями (дані Bybit Demo). */
const msDay0=(now,back=0)=>{const d=new Date(now);d.setHours(0,0,0,0);d.setDate(d.getDate()-back);return d.getTime()};
const msRow=r=>({id:String(r.id),symbol:String(r.symbol),side:r.side==='SHORT'?'SHORT':'LONG',qty:+r.qty||0,entry:+r.entry||0,exit:+r.exit||0,pnl:+r.pnl||0,fee:+r.fee||0,origin:r.origin==='manual'?'manual':'unknown',t:Date.parse(r.closed_at)||0,note:String(r.note||''),tag:r.tag==='plan'||r.tag==='emo'?r.tag:''});
/* угоди за період (days календарних днів разом із сьогодні); unk — враховувати «невідомо» */
const msPick=(L,now,days,unk)=>L.filter(r=>r.t>=msDay0(now,days-1)&&(unk||r.origin==='manual'));
function msSum(L){const W=L.filter(r=>r.pnl>0),X=L.filter(r=>r.pnl<0),s=(A,k)=>A.reduce((a,r)=>a+r[k],0);return{n:L.length,pnl:s(L,'pnl'),fee:s(L,'fee'),w:W.length,l:X.length,wr:L.length?W.length/L.length*100:null,aw:W.length?s(W,'pnl')/W.length:null,al:X.length?s(X,'pnl')/X.length:null}}
/* групування: ключ → підсумок; порядок першої появи */
function msBy(L,key){const M=new Map();for(const r of L){const k=key(r);M.set(k,[...(M.get(k)||[]),r])}return[...M].map(([k,A])=>({k,...msSum(A)}))}
const msPairs=L=>msBy(L,r=>r.symbol).sort((a,b)=>b.pnl-a.pnl);
const msDays=L=>msBy([...L].sort((a,b)=>b.t-a.t),r=>msDay0(r.t));
const msTags=L=>msBy(L.filter(r=>r.tag),r=>r.tag);
