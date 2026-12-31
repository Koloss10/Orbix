/* ---------- Конструктор: «Описати словами» ----------
   Текст → функція ai-assistant (mode: 'bot') → налаштування в межах → форма конструктора. Бота це не створює:
   далі звичайні кнопки «Запустити бектест» і «Додати paper-бота». Відповідь AI виводиться лише як текст. */
const AID={busy:0};
/* чернетка сервера → g форми: решта полів за замовчуванням, сума на бота розкладається на сітку, як у cfg() */
function aidG(d){const g={...DEF,...d.config},u=ladder(g);g.base=d.sum/(u>0?u:1);return g}
function aidShow(d,msg){const e=$('#aidr');e.innerHTML='';const p=(t,c,ai)=>{if(!t)return;const x=document.createElement('p');x.append(t);if(ai){const s=document.createElement('span');s.translate=false;s.textContent=ai;x.append(s)}if(c)x.className=c;e.append(x)};
p(msg,d?'':'dn');if(!d)return;p(' ','',d.why);if(d.assumed.length)p('Обрано за вас: ','mu',d.assumed.join('; ')+'.');if(d.fixed.length)p('Виправлено до меж Okavo: '+d.fixed.join('; ')+'.','mu')}
async function aidSend(text){text=String(text||'').trim();if(AID.busy)return;if(EDIT)return aidShow(null,'Ви редагуєте бота. Спершу збережіть або скасуйте зміни.');
if(!SB||!CLOUD.u)return aidShow(null,'Увійдіть в акаунт, щоб користуватися Okavo AI.');if(text.length<5)return aidShow(null,'Опишіть стратегію кількома словами.');
const b=$('#aidb'),me=CLOUD.u.id;AID.busy=1;b.disabled=true;b.textContent='AI думає…';$('#aidr').innerHTML='';
try{const r=await aiErr(await SB.functions.invoke('ai-assistant',{body:{mode:'bot',message:text,lang:aiLang()}}));if(!CLOUD.u||CLOUD.u.id!==me)return;
if(r.off||r.err)aidShow(null,r.off||r.err);else if(!r.d.draft)aidShow(null,r.d.text||'AI не зміг скласти налаштування.');
else if(!PAIRS[r.d.draft.config.pair])aidShow(null,`Пари ${r.d.draft.config.pair} в Okavo немає — назвіть іншу монету.`);
else if(EDIT)aidShow(null,'Ви почали редагувати бота, тож форму не змінено.');
else{fill(aidG(r.d.draft),botEx());pv();aidShow(r.d.draft,'Форму заповнено. Перевірте значення й запустіть бектест.')}}
catch(e){aidShow(null,'Немає зв’язку з Okavo AI. Спробуйте ще раз.')}
finally{AID.busy=0;b.disabled=false;b.textContent='Заповнити форму'}}
$('#aidf').onsubmit=e=>{e.preventDefault();aidSend($('#aidt').value)};
