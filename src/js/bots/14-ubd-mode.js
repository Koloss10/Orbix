/* ---------- Конструктор: режим «Простий» / «Розширений» ----------
   Простий показує лише головне: біржу, пару, ринок, напрям, таймфрейм, суму, плече, готову стратегію, сітку (ордери, крок,
   мартингейл), TP і SL, період і депозит. Решта полів лише ховається — їхні значення діють як є. Якщо в прихованих розділах
   щось увімкнено (гнучкі індикатори, свій режим сітки, кілька тейків, фільтри…), під формою з'являється підказка. */
const BDS=new Set(['fmp','fbty','frgm','fdnp','fchk','ftsl','fqg','fql','fqh','fqn','fqa','fqsl','fqrs','fqinfo','fe','fp','fmk','fdr','ftf','fb','flv','fflx','fst','fgm','fo','fs','fm','ftpm','ft','fl','fr','fper','fdp']);
const BDK='orbix_bdm';
let bdSimple=(()=>{try{return localStorage.getItem(BDK)!=='a'}catch(e){return true}})();
/* елемент форми видимий у простому режимі, якщо сам має «простий» id або містить такий керувальний елемент */
const bdKeep=el=>BDS.has(el.id)||[...el.querySelectorAll('[id]')].some(x=>BDS.has(x.id));
function bdActive(){const v=id=>{const e=$('#'+id);return e?e.value:''},n=id=>+v(id)||0,L=[];
if(v('fflx')==='1')L.push('гнучкі індикатори');if(v('fgm')&&v('fgm')!=='k')L.push('режим сітки');if(v('ftpm')&&v('ftpm')!=='s')L.push('режим тейку');
if(n('fhtf'))L.push('тренд старшого ТФ');if(n('flq'))L.push('ліквідність');if(v('fmg')==='c')L.push('перехресна маржа');
for(const[id,t]of[['fbz','беззбиток'],['fpu','підтяжка'],['feo','вхід з відступом'],['frv','реінвест'],['fmd','зупинка після N угод'],['fadx','ADX'],['fwk','кити'],['flk','каскад ліквідацій'],['fs1','Multi-TP']])if(n(id))L.push(t);return L}
function bdApply(){const fg=$('#fg');if(!fg)return;fg.classList.toggle('bd-simple',bdSimple);
const bty=+(($('#fbty')||{}).value||0),grd=bty===1,trd=bty===2,GH={sig:1,dca:1,ex:1,flt:1};
for(const id of ['feo','few','fbz','fpu','frv']){const e=$('#'+id);if(e)e.closest('label').classList.toggle('gr-hide',grd||trd)}{const e=$('#fvs');if(e)e.closest('label').classList.toggle('gr-hide',grd)}{const e=$('#frgx');if(e)e.closest('label').classList.toggle('gr-hide',!grd)}
for(const d of fg.querySelectorAll('details.fgs')){const g0=d.dataset.g,show=(!bdSimple||g0!=='flt')&&(grd?!GH[g0]:trd?!GH[g0]&&g0!=='grd':g0!=='grd'&&g0!=='trd');d.hidden=!show;
for(const el of d.querySelectorAll('.fg > *, .smp > *'))el.classList.toggle('bd-hide',bdSimple&&!bdKeep(el))}
for(const b of document.querySelectorAll('#bdm button'))b.setAttribute('aria-pressed',String((b.dataset.v==='s')===bdSimple));
const h=$('#bdmh'),A=bdSimple?bdActive():[];if(h){h.hidden=!A.length;h.textContent=A.length?'Діють розширені налаштування: '+A.join(', ')+'. Перемкніть на «Розширений», щоб побачити й змінити їх.':''}}
function bdInit(){const fg=$('#fg');if(!fg||$('#bdm'))return;
fg.insertAdjacentHTML('beforebegin','<div class="seg" id="bdm" role="group" aria-label="Режим конструктора"><button type="button" data-v="s">Простий</button><button type="button" data-v="a">Розширений</button></div>');
fg.insertAdjacentHTML('afterend','<p class="rndw" id="bdmh" hidden></p>');
for(const b of document.querySelectorAll('#bdm button'))b.onclick=()=>{bdSimple=b.dataset.v==='s';try{localStorage.setItem(BDK,bdSimple?'s':'a')}catch(e){}bdApply()};
fg.addEventListener('change',e=>{if(bdSimple||(e.target&&e.target.id==='fbty'))bdApply()});bdApply()}
bdInit();
/* після заповнення форми (редагування бота, Okavo Pilot, посилання) — оновити видимість і підказку */
const bdFill0=fill;fill=function(...a){const r=bdFill0.apply(this,a);bdApply();return r};
