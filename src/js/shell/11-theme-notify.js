/* ---------- теми та бренд ---------- */
const THEMES={
tech:{n:'Прилад (графіт)',v:{'--bg':'#101113','--pan':'#18191C','--pan2':'#141518','--ln':'#2A2B30','--tx':'#ECECEE','--mu':'#8D8F96','--ac':'#62C9D8','--ac2':'#9A9CF0','--up':'#4CC38A','--dn':'#F07584','--warn':'#E8B84A','--actx':'#06171A','--glow1':'transparent','--glow2':'transparent','--r':'12px'}},
cyber:{n:'Кіберпанк (неон)',v:{'--bg':'#07060C','--pan':'#110E1C','--pan2':'#0C0A14','--ln':'#2A2140','--tx':'#F3E9FF','--mu':'#9A8DB8','--ac':'#FF2BD6','--ac2':'#00F0FF','--up':'#39FF88','--dn':'#FF3D5A','--warn':'#FFE23D','--actx':'#1A0514','--glow1':'rgba(255,43,214,.14)','--glow2':'rgba(0,240,255,.14)','--r':'10px'}},
matrix:{n:'Матриця (зелений термінал)',v:{'--bg':'#040806','--pan':'#0A120D','--pan2':'#070E09','--ln':'#163A22','--tx':'#D8F5E0','--mu':'#6FA383','--ac':'#2BFF6A','--ac2':'#19C26B','--up':'#4DFF88','--dn':'#FF5C5C','--warn':'#E3FF4D','--actx':'#03140A','--glow1':'rgba(43,255,106,.10)','--glow2':'rgba(25,194,107,.08)','--r':'8px'}},
midnight:{n:'Північ (синій, як у бірж)',v:{'--bg':'#0B1220','--pan':'#121C2E','--pan2':'#0E1627','--ln':'#203049','--tx':'#E7EEF8','--mu':'#8EA0BC','--ac':'#F0B90B','--ac2':'#3B82F6','--up':'#0ECB81','--dn':'#F6465D','--warn':'#F0B90B','--actx':'#1A1400','--glow1':'rgba(240,185,11,.08)','--glow2':'rgba(59,130,246,.12)','--r':'14px'}},
quantum:{n:'Квантум (індиго + фіолетове сяйво)',v:{'--bg':'#070A1F','--pan':'#0E1230','--pan2':'#0B0F28','--ln':'#232A5C','--tx':'#E8EAFF','--mu':'#8D93C7','--ac':'#7C6CFF','--ac2':'#22D3EE','--up':'#34D399','--dn':'#FB7185','--warn':'#FBBF24','--actx':'#0A0820','--glow1':'rgba(124,108,255,.18)','--glow2':'rgba(34,211,238,.10)','--r':'14px'}},
aurora:{n:'Аврора (північне сяйво)',v:{'--bg':'#05121A','--pan':'#0A1C26','--pan2':'#08161F','--ln':'#17323F','--tx':'#E3F6F4','--mu':'#86A9AE','--ac':'#2EE6A6','--ac2':'#A78BFA','--up':'#34D399','--dn':'#F87171','--warn':'#FCD34D','--actx':'#032018','--glow1':'rgba(46,230,166,.13)','--glow2':'rgba(167,139,250,.13)','--r':'16px'}},
synth:{n:'Синтвейв (ретро 80-х)',v:{'--bg':'#120720','--pan':'#1C0E30','--pan2':'#170A28','--ln':'#3A1F55','--tx':'#FCE7F3','--mu':'#B48AC8','--ac':'#FF6EC7','--ac2':'#FFB86B','--up':'#5EF2B5','--dn':'#FF5577','--warn':'#FFD166','--actx':'#2A0820','--glow1':'rgba(255,110,199,.16)','--glow2':'rgba(255,184,107,.10)','--r':'12px'}},
ocean:{n:'Глибина (океан)',v:{'--bg':'#031524','--pan':'#072238','--pan2':'#051C30','--ln':'#0F3A57','--tx':'#E0F2FE','--mu':'#7FA7C2','--ac':'#38BDF8','--ac2':'#2DD4BF','--up':'#34D399','--dn':'#FB7185','--warn':'#FBBF24','--actx':'#021422','--glow1':'rgba(56,189,248,.14)','--glow2':'rgba(45,212,191,.10)','--r':'16px'}},
magma:{n:'Магма (вулкан)',v:{'--bg':'#120806','--pan':'#1D0E0A','--pan2':'#170B08','--ln':'#3A1A12','--tx':'#FDEDE6','--mu':'#B88A7A','--ac':'#FF7A2F','--ac2':'#FFC93C','--up':'#4ADE80','--dn':'#F43F5E','--warn':'#FFC93C','--actx':'#1F0A03','--glow1':'rgba(255,122,47,.15)','--glow2':'rgba(255,201,60,.08)','--r':'12px'}},
light:{n:'Світла (денна)',v:{'--bg':'#F3F5FA','--pan':'#FFFFFF','--pan2':'#F7F8FC','--ln':'#DEE3EE','--tx':'#121826','--mu':'#5B667E','--ac':'#0EA5E9','--ac2':'#7C3AED','--up':'#059669','--dn':'#E11D48','--warn':'#D97706','--actx':'#FFFFFF','--glow1':'rgba(14,165,233,.12)','--glow2':'rgba(124,58,237,.10)','--r':'16px'}}};
/* вигляди (31.12): «Прилад» (look='') бере кольори з вибраної теми; інші мають власну палітру й оформлення (orbix.css, [data-look]) */
const LOOKS={
jur:{n:'Журнал (світлий)',v:{'--bg':'#F6F6F3','--pan':'#FFFFFF','--pan2':'#F1F1EC','--ln':'#E0E0DA','--tx':'#17171C','--mu':'#62626B','--ac':'#3F46B8','--ac2':'#6B5BA8','--up':'#157A4A','--dn':'#C0324A','--warn':'#96590A','--actx':'#FFFFFF','--glow1':'transparent','--glow2':'transparent','--r':'16px'}},
term:{n:'Термінал (чорний)',v:{'--bg':'#000000','--pan':'#0A0A0A','--pan2':'#0A0A0A','--ln':'#2C2C2C','--tx':'#E9E6DF','--mu':'#8C887E','--ac':'#FFB000','--ac2':'#7FB7D6','--up':'#35D07F','--dn':'#FF5A4E','--warn':'#FFB000','--actx':'#000000','--glow1':'transparent','--glow2':'transparent','--r':'0px'}},
wal:{n:'Гаманець (великі картки)',v:{'--bg':'#0F1B17','--pan':'#18291F','--pan2':'#14231C','--ln':'#27402F','--tx':'#F1F6EE','--mu':'#9DB3A2','--ac':'#C6F36B','--ac2':'#7FD8C0','--up':'#7BE38B','--dn':'#FF8A7A','--warn':'#FFD466','--actx':'#10200F','--glow1':'transparent','--glow2':'transparent','--r':'22px'}}};
const lookOf=()=>Object.prototype.hasOwnProperty.call(LOOKS,SET.look)?SET.look:'';
const BRANDS={
okavo:{n:'OKAVO',t:'Око ринку: бачить вхід і ризик раніше за емоції',svg:'<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="25" r="15" fill="none" stroke="var(--ac)" stroke-width="6.6"/><circle cx="27.4" cy="21.6" r="5.4" fill="var(--tx)"/></svg>'},
kvantix:{n:'KVANTIX',t:'Квант: точні кроки сітки замість емоцій',svg:'<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="lg2" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="var(--ac2)"/><stop offset="1" stop-color="var(--ac)"/></linearGradient></defs><path d="M24 3 42 13.5v21L24 45 6 34.5v-21Z" fill="none" stroke="url(#lg2)" stroke-width="3" stroke-linejoin="round"/><path d="M14 30 20 20l5 7 4-5 5 8" fill="none" stroke="var(--tx)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="34" cy="30" r="2.4" fill="var(--ac)"/></svg>'},
nexora:{n:'NEXORA',t:'Нексус: усі біржі й боти в одній точці',svg:'<svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="lg3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--ac)"/><stop offset="1" stop-color="var(--ac2)"/></linearGradient></defs><rect x="6" y="6" width="36" height="36" rx="11" fill="none" stroke="url(#lg3)" stroke-width="3"/><path d="M15 32V16l18 16V16" fill="none" stroke="var(--tx)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="33" cy="32" r="2.6" fill="var(--ac)"/></svg>'}};
let SET=ld('zset',{theme:'tech',brand:'okavo',anim:1,splash:1,snd:1,vib:1,toast:1,push:0,ev:{open:1,dca:1,close:1,sl:1,err:1}});if(!BRANDS[SET.brand])SET.brand='okavo';/* старий бренд orbix у збережених налаштуваннях */
function applyTheme(){const lk=lookOf(),t=LOOKS[lk]||THEMES[SET.theme]||THEMES.tech,r=document.documentElement;for(const k in t.v)r.style.setProperty(k,t.v[k]);if(lk==='jur'||(!lk&&SET.theme==='light'))r.setAttribute('data-light','');else r.removeAttribute('data-light');
if(lk)r.setAttribute('data-look',lk);else r.removeAttribute('data-look');
const tc=document.querySelector('meta[name=theme-color]');if(tc)tc.content=t.v['--bg'];
const b=BRANDS[SET.brand]||BRANDS.okavo;$('#logo').innerHTML=b.svg;$('#bname').textContent=b.n;document.title=b.n.charAt(0)+b.n.slice(1).toLowerCase()+' — торгові боти';$$('.chv').forEach(c=>c._d&&c._d());fxApply()}
const TH=()=>{const s=getComputedStyle(document.documentElement),g=k=>s.getPropertyValue(k).trim()||'#888';return{up:g('--up'),dn:g('--dn'),ac:g('--ac'),ac2:g('--ac2'),mu:g('--mu'),ln:g('--ln'),tx:g('--tx'),pan:g('--pan2'),warn:g('--warn')}};

/* ---------- звук, сповіщення, події, месенджери ---------- */
let AC=null;function beep(kind){if(!SET.snd)return;try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();const seq={open:[[660,.08]],dca:[[520,.07],[520,.07]],win:[[660,.08],[880,.12]],loss:[[440,.1],[330,.16]],err:[[220,.2]],sig:[[880,.12],[880,.12],[1175,.22]]}[kind]||[[600,.08]];let t=AC.currentTime;for(const[fr,d]of seq){const o=AC.createOscillator(),g=AC.createGain();o.type='sine';o.frequency.value=fr;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.25,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+d+.02);t+=d+.04}}catch(e){}}
let tt;function toast(m){if(!SET.toast)return;const e=$('#ts');e.textContent=m;e.hidden=false;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,3500)}
let FEED=ld('zfeed',[]);
function feedR(){const el=$('#feed');if(el)el.innerHTML=FEED.length?FEED.slice(0,12).map(e=>`<div><time>${e.t}</time><span>${esc(e.m)}</span></div>`).join(''):'<p class="mu">Подій ще немає.</p>'}
let MS=ld('zms',{tg:{on:0,token:'',chat:'',tpl:'normal'},wa:{on:0,to:'',tpl:'normal'},vb:{on:0,to:'',tpl:'normal'},sg:{on:0,to:'',tpl:'normal'}});
const MSN={tg:'Telegram'},EVN={open:'Відкрито позицію',dca:'DCA-ордер',close:'Угоду закрито',sl:'Stop-Loss або ліквідація',err:'Помилка'};
function msgText(ev,x,tpl,d){const p=x.b.pos,g=gOf(x.g,p||(d&&d.dd?{d:d.dd}:null)),b=BRANDS[SET.brand].n,hd=`${b}: ${ttl(x)} на ${x.ex}`;
const line={open:`відкрито позицію по ${px(d.price||0)}`,dca:`DCA-ордер ${p?p.n:d.n} з ${g.orders} по ${px(d.price||0)}`,close:`угоду закрито, PnL ${f(d.pnl)} USDT`,sl:`${d.liq?'ліквідація':'спрацював Stop-Loss'}, PnL ${f(d.pnl)} USDT`,err:`помилка: ${d.text||''}`}[ev];
if(tpl==='short')return `${g.pair} ${dir(x.g,p)}: ${line}`;
let s=`${hd}\n${line}`;if(tpl==='normal')return s+(p?`\nОрдерів ${p.n} з ${g.orders}, середня ${px(p.cost/p.q)}`:'');
const avg=p?p.cost/p.q:(d.price||lastC(dk(g)).c);return s+`\nСередня ціна ${px(avg)}, TP ${px(avg*(1+g.d*g.tp))}, SL ${px(avg*(1-g.d*g.sl))}\nОрдерів ${p?p.n:'—'} з ${g.orders}, маржа сітки ${n2(g.base*ladder(g),0)} USDT\nУгод у бота ${x.b.tr.length}, реалізований PnL ${f(x.b.cum)} USDT\n${now()}`}
/* Telegram: надсилає сервер (Edge Function tg-notify), токен — у Supabase Vault, у браузер не повертається */
let TG={st:null,loaded:0,err:''};
const TGM={'invalid token format':'Токен має вигляд 123456789:AA… (його видає @BotFather).','invalid chat id':'Chat ID — число (напр. 123456789 або -100…) або @назва_каналу.','mfa required':'Спершу підтвердьте вхід кодом з Google Authenticator.','not authenticated':'Увійдіть в акаунт.','telegram not configured':'Спершу збережіть токен на сервері.','telegram not configured or 2FA code required':'Спершу збережіть токен на сервері або підтвердьте вхід кодом 2FA.'};
/* пояснення відмов Telegram українською */
const tgMsg=m=>TGM[m]||(/chat not found/i.test(m)?'Telegram не знає цього чату. Відкрийте свого бота в Telegram, натисніть «Start» і напишіть йому будь-що, потім натисніть тут «Знайти мій чат» — Okavo сам підставить правильний Chat ID.'
:/terminated by other getUpdates/i.test(m)?'Telegram отримав два запити одночасно. Зачекайте кілька секунд і натисніть ще раз. Якщо повторюється — цей бот запущений ще в іншій програмі: створіть окремого бота для Okavo у @BotFather.'
:/webhook is active/i.test(m)?'Бот уже підключений до іншого сервісу (webhook). Створіть окремого бота для Okavo у @BotFather.'
:/bot can't initiate conversation|bot can.t initiate/i.test(m)?'Бот не може написати першим. Відкрийте свого бота в Telegram і натисніть «Start».'
:/blocked by the user/i.test(m)?'Ви заблокували бота в Telegram. Розблокуйте його й натисніть «Start».'
:/Unauthorized|401/i.test(m)?'Telegram не приймає токен: він неправильний або відкликаний. Скопіюйте токен у @BotFather ще раз і збережіть на сервері.'
:/user is deactivated|chat_id is empty|PEER_ID_INVALID/i.test(m)?'Неправильний Chat ID. Ваш особистий ID покаже @userinfobot.'
:/Not Found|404/.test(m)?'Серверна функція Telegram ще не встановлена.':'Telegram: '+m);
async function tgLoad(){if(!SB||!CLOUD.u){TG={st:null,loaded:1,err:''};return}const r=await SB.rpc('tg_status');TG={st:r.error?null:r.data,loaded:1,err:r.error?r.error.message:''}}
async function tgCall(body){if(!SB||!CLOUD.u)throw new Error('Увійдіть в акаунт.');const r=await SB.functions.invoke('tg-notify',{body});
if(r.error){let m=r.error.message;try{const j=await r.error.context.json();m=j.error||m}catch(e){}throw new Error(tgMsg(m))}return r.data}
async function tgSend(text){if(!SB||!CLOUD.u)throw new Error('Увійдіть в акаунт.');const r=await SB.functions.invoke('tg-notify',{body:{text}});
if(r.error){let m=r.error.message;try{const j=await r.error.context.json();m=j.error||m}catch(e){}throw new Error(tgMsg(m))}return r.data}
function notify(ev,x,d){const m=msgText(ev,x,'short',d);FEED.unshift({t:now(),m});FEED=FEED.slice(0,60);sv('zfeed',FEED);feedR();if(!SET.ev[ev])return;toast(m);beep(ev==='close'?(d.pnl>0?'win':'loss'):ev);
if(SET.vib&&navigator.vibrate)try{navigator.vibrate(ev==='sl'?[80,60,80]:40)}catch(e){}
if(SET.push&&'Notification'in window&&Notification.permission==='granted')try{new Notification(BRANDS[SET.brand].n,{body:m})}catch(e){}
{const c=MS.tg;if(c&&c.on&&(c.ev||SET.ev)[ev]&&CLOUD.u&&TG.st)tgSend(msgText(ev,x,c.tpl,d)).catch(e=>{FEED.unshift({t:now(),m:'Telegram: '+e.message});sv('zfeed',FEED);feedR()})}}

