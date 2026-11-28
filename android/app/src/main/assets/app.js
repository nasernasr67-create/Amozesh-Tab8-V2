'use strict';
const $=s=>document.querySelector(s), view=$('#view');
const APP=window.APP_NAME||'آموزش';
const DAYS=['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
const fa=v=>String(v).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const en=v=>String(v).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);

const fresh=()=>({v:1,dark:false,student:'',days:[0,1,2,3,4],table:{},plans:{},tasks:[],marks:[],grades:[],grade:6,read:{},best:{},pdfSources:[],xp:0,coins:0,readRewards:{},tutorHistory:[]});
let S=fresh();
try{S=Object.assign(fresh(),JSON.parse(localStorage.getItem('school')||'{}'))}catch(e){}
function save(){try{localStorage.setItem('school',JSON.stringify(S))}catch(e){toast('ذخیره‌سازی انجام نشد')}}

/* تاریخ */
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const fromIso=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c,12)};
const addDays=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const today=()=>{const d=new Date();d.setHours(12,0,0,0);return d};
const dayIdx=d=>(d.getDay()+1)%7;
const weekStart=d=>addDays(d,-dayIdx(d));
const jalali=(d,o={day:'numeric',month:'long'})=>new Intl.DateTimeFormat('fa-IR-u-ca-persian',o).format(d);
const daysLeft=s=>Math.round((fromIso(s)-today())/864e5);
const leftText=s=>{const n=daysLeft(s);return n===0?'امروز':n===1?'فردا':n>1?fa(n)+' روز مانده':fa(-n)+' روز گذشته'};
function dateOptions(sel){let h='';for(let i=0;i<270;i++){const d=addDays(today(),i),v=iso(d);h+=`<option value="${v}" ${v===sel?'selected':''}>${jalali(d,{weekday:'long',day:'numeric',month:'long'})}</option>`}
 if(sel&&daysLeft(sel)<0)h=`<option value="${sel}" selected>${jalali(fromIso(sel))}</option>`+h;return h}

/* پنجره‌ها */
let toastT;
function toast(m){const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,2500)}
function modal(html,onOk,okText='ذخیره'){const f=$('#sheet');f.innerHTML=html+`<div class="row"><button>${okText}</button><button type="button" class="alt" id="cancel">انصراف</button></div>`;
 $('#modal').hidden=false;$('#cancel').onclick=closeModal;
 f.onsubmit=e=>{e.preventDefault();if(onOk(Object.fromEntries(new FormData(f)))!==false){closeModal();render()}}}
function closeModal(){$('#modal').hidden=true}
const ask=(msg,yes)=>modal(`<p>${esc(msg)}</p>`,()=>{yes();save()},'بله');
const field=(label,name,val='',extra='')=>`<label>${label}<input name="${name}" value="${esc(val)}" ${extra}></label>`;

/* مسیر صفحه‌ها */
const TABS=[['today','🏠','امروز'],['table','📚','کلاسی'],['plan','🗓️','برنامه‌ریزی'],['learn','🎓','آموزش'],['calc','🧮','ماشین‌حساب'],['more','🧰','بیشتر']];
let stack=[['today']];
const cur=()=>stack[stack.length-1];
function go(...r){stack.push(r);render();scrollTo(0,0)}
function tab(t){stack=t==='today'?[['today']]:[['today'],[t]];render();scrollTo(0,0)}
function goBack(){if(!$('#modal').hidden){closeModal();return true}if(stack.length>1){stack.pop();render();return true}return false}
window.goBack=goBack;
let acts={};
function html(title,h,a={}){$('#title').textContent=title;view.innerHTML=h;acts=a}
view.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&acts[b.dataset.a])acts[b.dataset.a](b.dataset.v,b)});
function render(){
 document.body.classList.toggle('dark',S.dark);
 const[r,...args]=cur();
 PAGES[r](...args);
 $('#back').hidden=stack.length<3;
 const root=(stack[1]||stack[0])[0];
 $('#nav').innerHTML=TABS.map(t=>`<button data-t="${t[0]}" class="${t[0]===root?'on':''}"><b>${t[1]}</b>${t[2]}</button>`).join('');
}
$('#nav').onclick=e=>{const b=e.target.closest('[data-t]');if(b)tab(b.dataset.t)};
$('#back').onclick=goBack;
const PAGES={};
const empty=t=>`<div class="card mut">${t}</div>`;
const chips=(items,sel,a)=>`<div class="chips">${items.map(([v,t])=>`<button data-a="${a}" data-v="${v}" class="${String(v)===String(sel)?'on':''}">${t}</button>`).join('')}</div>`;

/* امروز */
const periodRow=(p,i)=>`<div class="row"><span class="num">${fa(i+1)}</span><div class="grow"><b>${esc(p.s)}</b><div class="mut">${[p.f&&('از '+fa(p.f)),p.t&&('تا '+fa(p.t)),esc(p.n)].filter(Boolean).join(' ')}</div></div></div>`;
PAGES.today=()=>{
 const now=today(),di=dayIdx(now),tm=addDays(now,1),ti=dayIdx(tm);
 const list=S.table[di]||[],next=S.table[ti]||[];
 const plans=((S.plans[iso(weekStart(now))]||{})[di])||[];
 const due=S.tasks.filter(t=>!t.done).sort((a,b)=>a.d.localeCompare(b.d)).slice(0,5);
 html(APP,`<div class="card"><h2>سلام${S.student?' '+esc(S.student):''} 👋</h2><div>${jalali(now,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</div></div>
 <div class="card home-shortcuts"><h2>🚀 شروع سریع</h2><div class="grid"><button class="tile" data-a="openTutor"><b>🤖</b>پرسش از آموزگار<div class="mut">توضیح، مثال و تمرین</div></button><button class="tile" data-a="openGames"><b>🎮</b>بازی و چالش<div class="mut">مرحله‌ها و امتیازها</div></button></div></div>
 <div class="card"><h2>زنگ‌های امروز</h2>${list.map(periodRow).join('')||'<div class="mut">برای امروز زنگی ثبت نشده است.</div>'}</div>
 <div class="card"><h2>برنامه‌ریزی امروز</h2>${plans.map(p=>`<div class="row ${p.done?'done':''}"><input type="checkbox" data-a="chk" data-v="${p.id}" ${p.done?'checked':''}><div class="grow">${p.time?fa(p.time)+' ، ':''}${esc(p.text)}</div></div>`).join('')||'<div class="mut">کاری برای امروز ننوشته‌ای.</div>'}</div>
 <div class="card"><h2>🎒 کیف فردا (${DAYS[ti]})</h2><div>${[...new Set(next.map(p=>p.s))].map(esc).join('، ')||'<span class="mut">فردا زنگی ثبت نشده است.</span>'}</div></div>
 <div class="card"><h2>تکلیف‌ها و امتحان‌ها</h2>${due.map(t=>`<div class="row"><div class="grow">${t.k==='exam'?'📝':'✏️'} ${esc(t.title)}</div><span class="mut">${leftText(t.d)}</span></div>`).join('')||'<div class="mut">چیزی در پیش نیست.</div>'}<button class="alt" data-a="tasks">مدیریت</button></div>`,
 {chk:id=>{const p=plans.find(x=>x.id===id);p.done=!p.done;save();render()},tasks:()=>go('tasks'),openTutor:()=>go('tutor'),openGames:()=>go('playroom')});
};

/* برنامه کلاسی */
let selDay=null;
PAGES.table=()=>{
 if(selDay===null||!S.days.includes(selDay))selDay=S.days.includes(dayIdx(today()))?dayIdx(today()):S.days[0];
 const list=S.table[selDay]||(S.table[selDay]=[]);
 const edit=i=>{const p=i==null?{s:'',f:'',t:'',n:''}:list[i];
  modal(`<h3>${i==null?'زنگ جدید':'ویرایش زنگ '+fa(+i+1)} (${DAYS[selDay]})</h3>`+field('نام درس','s',p.s,'required list="subs"')+`<datalist id="subs">${['ریاضی','علوم تجربی','فارسی','نگارش','املا','مطالعات اجتماعی','هدیه‌های آسمان','قرآن','تفکر و پژوهش','کار و فناوری','هنر','ورزش'].map(x=>`<option value="${x}">`).join('')}</datalist>`+field('ساعت شروع (دلخواه)','f',p.f,'type="time"')+field('ساعت پایان (دلخواه)','t',p.t,'type="time"')+field('یادداشت، مثلاً نام معلم','n',p.n),
  v=>{if(!v.s.trim())return false;if(i==null)list.push(v);else list[i]=v;save()})};
 html('برنامه کلاسی',chips(S.days.map(d=>[d,DAYS[d]]),selDay,'day')+
 (list.map((p,i)=>`<div class="card">${periodRow(p,i)}<div class="row wrap"><button class="alt" data-a="edit" data-v="${i}">ویرایش</button><button class="alt" data-a="up" data-v="${i}" aria-label="بالا">▲</button><button class="alt" data-a="down" data-v="${i}" aria-label="پایین">▼</button><button class="del" data-a="del" data-v="${i}">حذف</button></div></div>`).join('')||empty('هنوز زنگی اضافه نشده است. هر تعداد زنگ که بخواهی می‌توانی بسازی.'))+
 `<div class="row wrap"><button data-a="add">+ افزودن زنگ</button><button class="alt" data-a="days">روزهای مدرسه</button><button class="alt" data-a="all">جدول کل هفته</button></div>`,
 {day:v=>{selDay=+v;render()},add:()=>edit(null),edit:i=>edit(+i),
  up:i=>{i=+i;if(i>0){[list[i-1],list[i]]=[list[i],list[i-1]];save();render()}},
  down:i=>{i=+i;if(i<list.length-1){[list[i+1],list[i]]=[list[i],list[i+1]];save();render()}},
  del:i=>ask('این زنگ حذف شود؟',()=>list.splice(+i,1)),
  all:()=>go('weekview'),
  days:()=>modal('<h3>کدام روزها مدرسه داری؟</h3>'+DAYS.map((d,i)=>`<label class="row"><input type="checkbox" name="d${i}" ${S.days.includes(i)?'checked':''}> ${d}</label>`).join(''),v=>{const n=DAYS.map((_,i)=>i).filter(i=>v['d'+i]);if(!n.length){toast('حداقل یک روز را انتخاب کن');return false}S.days=n;save()})});
};
PAGES.weekview=()=>{const max=Math.max(1,...S.days.map(d=>(S.table[d]||[]).length));
 html('جدول کل هفته',`<div class="card" style="overflow-x:auto"><table><tr><td><b>روز</b></td>${Array.from({length:max},(_,i)=>`<td><b>زنگ ${fa(i+1)}</b></td>`).join('')}</tr>${S.days.map(d=>`<tr><td><b>${DAYS[d]}</b></td>${Array.from({length:max},(_,i)=>`<td>${esc(((S.table[d]||[])[i]||{}).s||'-')}</td>`).join('')}</tr>`).join('')}</table></div>`)};

/* برنامه‌ریزی هفتگی */
let weekOff=0;
PAGES.plan=()=>{
 const start=addDays(weekStart(today()),weekOff*7),key=iso(start),w=S.plans[key]||{};
 const all=Object.values(w).flat(),done=all.filter(p=>p.done).length;
 const find=v=>{const[d,id]=v.split(':');return[d,w[d].findIndex(p=>p.id===id)]};
 const edit=(d,i)=>{const p=i==null?{text:'',time:'',day:d}:w[d][i];
  modal('<h3>کار برنامه</h3>'+field('چه کاری؟','text',p.text,'required')+`<label>روز<select name="day">${DAYS.map((n,j)=>`<option value="${j}" ${j==d?'selected':''}>${n}</option>`).join('')}</select></label>`+field('ساعت (دلخواه)','time',p.time,'type="time"'),
  v=>{if(!v.text.trim())return false;const wk=S.plans[key]||(S.plans[key]={});const item={id:p.id||uid(),text:v.text,time:v.time,done:!!p.done};
   if(i!=null&&v.day==d)wk[d][i]=item;else{if(i!=null)wk[d].splice(i,1);(wk[v.day]||(wk[v.day]=[])).push(item)}save()})};
 html('برنامه‌ریزی هفتگی',`<div class="card"><div class="row"><button class="alt" data-a="prev">قبلی</button><div class="grow" style="text-align:center"><b>${weekOff===0?'این هفته':weekOff===1?'هفته بعد':weekOff===-1?'هفته قبل':'هفته'}</b><div class="mut">${jalali(start)} تا ${jalali(addDays(start,6))}</div></div><button class="alt" data-a="next">بعدی</button></div>
 <progress style="width:100%" max="${all.length||1}" value="${done}"></progress><div class="mut">${fa(done)} از ${fa(all.length)} کار انجام شده</div><button class="alt" data-a="smart">✨ ساخت برنامه هوشمند از کتاب‌ها و امتحان‌ها</button></div>`+
 DAYS.map((n,d)=>`<div class="card"><div class="row"><h2 class="grow">${n} <span class="mut">${jalali(addDays(start,d))}</span></h2><button class="alt" data-a="add" data-v="${d}">+</button></div>${(w[d]||[]).map(p=>`<div class="row ${p.done?'done':''}"><input type="checkbox" data-a="chk" data-v="${d}:${p.id}" ${p.done?'checked':''}><div class="grow">${p.time?fa(p.time)+' ، ':''}${esc(p.text)}</div><button class="del" data-a="edit" data-v="${d}:${p.id}">✎</button><button class="del" data-a="del" data-v="${d}:${p.id}">✕</button></div>`).join('')}</div>`).join('')+
 `<button data-a="copy">کپی برنامه هفته قبل</button>`,
 {prev:()=>{weekOff--;render()},next:()=>{weekOff++;render()},smart:smartPlanDialog,add:d=>edit(d,null),
  edit:v=>{const[d,i]=find(v);edit(d,i)},
  chk:v=>{const[d,i]=find(v);w[d][i].done=!w[d][i].done;save();render()},
  del:v=>{const[d,i]=find(v);ask('این کار حذف شود؟',()=>w[d].splice(i,1))},
  copy:()=>{const p=S.plans[iso(addDays(start,-7))];if(!p||!Object.values(p).flat().length)return toast('هفته قبل برنامه‌ای ندارد');
   ask('کارهای هفته قبل به این هفته اضافه شوند؟',()=>{const wk=S.plans[key]||(S.plans[key]={});for(const d in p){wk[d]=wk[d]||[];for(const x of p[d])if(!wk[d].some(y=>y.text===x.text&&y.time===x.time))wk[d].push({...x,id:uid(),done:false})}})}});
};

/* برنامه‌ریز هوشمند مطالعه بر اساس درس‌های واردشده و تاریخ امتحان */
function smartPlanDialog(){
 const exams=S.tasks.filter(t=>t.k==='exam'&&!t.done&&t.d>=iso(today()));
 if(!exams.length){toast('ابتدا از بخش تکلیف و امتحان، تاریخ امتحان را ثبت کن');return}
 const options=exams.map(t=>`<option value="${esc(t.id)}">${esc(t.title)} ـ ${jalali(fromIso(t.d))}</option>`).join('');
 modal('<h3>برنامه‌ریزی هوشمند</h3><p class="mut">برنامه با توجه به درس‌های خوانده‌نشده پایه انتخاب‌شده و فاصله تا امتحان ساخته می‌شود.</p><label>امتحان هدف<select name="exam">'+options+'</select></label><label>زمان مطالعه روزانه<select name="minutes"><option value="40">۴۰ دقیقه</option><option value="60" selected>۶۰ دقیقه</option><option value="80">۸۰ دقیقه</option><option value="100">۱۰۰ دقیقه</option><option value="120">۱۲۰ دقیقه</option><option value="180">۱۸۰ دقیقه</option></select></label>',v=>{
  const exam=exams.find(x=>x.id===v.exam);if(!exam)return false;
  const grade=gradeObj();if(!grade){toast('برای این پایه هنوز کتابی وارد نشده است');return false}
  const lessons=[];
  grade.subjects.forEach((sub,si)=>sub.lessons.forEach((lesson,li)=>{if(!S.read[lkey(grade,si,li)])lessons.push({subject:sub.name,title:lesson.title})}));
  if(!lessons.length){toast('همه درس‌های این پایه خوانده شده‌اند یا هنوز کتابی وارد نشده است');return false}
  const days=[];for(let d=today();iso(d)<exam.d;d=addDays(d,1))if(S.days.includes(dayIdx(d)))days.push(new Date(d));
  if(!days.length){toast('تا تاریخ امتحان روز مطالعه‌ای باقی نمانده است');return false}
  const capacity=Math.floor((+v.minutes)/20)*days.length;
  if(capacity<lessons.length){toast(`زمان کافی نیست؛ ${fa(lessons.length)} درس باقی مانده و ظرفیت این بازه ${fa(capacity)} درس است. زمان روزانه را بیشتر کن.`);return false}
  const perDay=Math.ceil(lessons.length/days.length);let cursor=0,created=0;
  days.forEach((date,di)=>{
   const key=iso(weekStart(date)),day=dayIdx(date),wk=S.plans[key]||(S.plans[key]={});wk[day]=wk[day]||[];
   const count=Math.min(Math.floor((+v.minutes)/20),perDay,lessons.length-cursor);
   for(let j=0;j<count;j++){
    const lesson=lessons[cursor++];wk[day].push({id:uid(),text:`مطالعه ${lesson.subject}: ${lesson.title} (۲۰ دقیقه)`,time:'17:00',done:false,smart:true});created++;
   }
  });
  save();toast(`برنامه هوشمند برای ${fa(created)} درس ساخته شد`);render();
 },'ساخت برنامه');
}

/* آموزش */
function allGrades(){const m=new Map();for(const g of [...(window.BUILTIN_GRADES||[]),...S.grades])m.set(+g.grade,g);return [...m.values()].sort((a,b)=>a.grade-b.grade)}
const gradeObj=()=>allGrades().find(g=>+g.grade===+S.grade)||allGrades()[0];
const lkey=(g,s,l)=>g.grade+'|'+g.subjects[s].name+'|'+g.subjects[s].lessons[l].title;
PAGES.learn=()=>{const g=gradeObj();
 if(!g)return html('آموزش',empty('هنوز درسی نصب نشده است.'));
 html('آموزش',chips(allGrades().map(x=>[x.grade,esc(x.title)]),g.grade,'grade')+`<div class="card tutor-banner"><h2>🤖 آموزگار آفلاین</h2><p class="mut">از متن کتاب‌ها و PDFهای خودت سؤال بپرس؛ بدون اینترنت.</p><button data-a="tutor">رفتن به پرسش و پاسخ</button></div><p><button data-a="play">🗺️ دنیای بازی و ماجراجویی</button></p><div class="grid">${g.subjects.map((s,i)=>{const n=s.lessons.filter((_,j)=>S.read[lkey(g,i,j)]).length;return `<button class="tile" data-a="sub" data-v="${i}"><b>${esc(s.icon||'📘')}</b>${esc(s.name)}<div class="mut">${fa(n)} از ${fa(s.lessons.length)} خوانده شده</div></button>`}).join('')}</div>
 <p class="mut">محتوای درس‌ها از کتاب‌های PDF واردشده ساخته می‌شود. PDFهای متنی قابل خواندن هستند؛ فایل اسکن‌شده/عکس‌محور به OCR نیاز دارد.</p>
 <div class="card"><h2>📄 افزودن کتاب PDF</h2><p class="mut">فایل کتاب هر پایه را انتخاب کن؛ متن صفحات استخراج و به درس‌های همان پایه و درس اضافه می‌شود.</p>
 <button data-a="pdf">＋ بارگذاری فایل PDF</button>
 ${S.pdfSources.map((p,i)=>`<div class="row"><div class="grow mut">${esc(p.name)}<br>پایه ${fa(p.grade)} · ${esc(p.subject)} · ${fa(p.pages)} صفحه</div><button class="del" data-a="pdfdel" data-v="${i}">حذف</button></div>`).join('')}
 </div>
 <button class="alt" data-a="imp">واردکردن محتوای آماده (JSON)</button>`,
 {grade:v=>{S.grade=+v;save();render()},sub:i=>go('subject',+i),play:()=>go('playroom'),tutor:()=>go('tutor'),imp:importGrade,pdf:choosePdf,pdfdel:i=>ask('منبع PDF و درس‌های استخراج‌شده حذف شوند؟',()=>{const p=S.pdfSources[+i];if(p){const g=S.grades.find(x=>+x.grade===+p.grade);if(g){const sub=g.subjects.find(x=>x.name===p.subject);if(sub)sub.lessons=sub.lessons.filter(l=>l.sourceId!==p.id)}}S.pdfSources.splice(+i,1);save()})});
};
PAGES.subject=s=>{const g=gradeObj(),sub=g.subjects[s];
 const hub=+g.grade===6?(window.HUBS_BY_NAME||{})[sub.name]:null;
 html(sub.name,(hub?'<p><button data-a="hub">🎮 بازی‌ها و فعالیت‌ها</button></p>':'')+sub.lessons.map((l,i)=>`<div class="card row" data-a="open" data-v="${i}"><span class="num">${fa(i+1)}</span><div class="grow">${esc(l.title)}</div>${S.read[lkey(g,s,i)]?'✅':''}</div>`).join(''),{open:i=>go('lesson',s,+i),hub:()=>go('hub',hub)})};
PAGES.lesson=(s,l)=>{const g=gradeObj(),x=g.subjects[s].lessons[l],k=lkey(g,s,l),q=x.quiz||[];
 html(x.title,`<div class="card lesson">${String(x.text).split('\n').map(t=>`<p>${esc(t)}</p>`).join('')}</div>
 ${q.map((it,i)=>`<div class="card"><b>سؤال ${fa(i+1)}: ${esc(it.q)}</b>${it.options.map((o,j)=>`<button class="opt alt" data-a="ans" data-v="${i}:${j}">${esc(o)}</button>`).join('')}</div>`).join('')}
 <div class="row wrap"><button data-a="askTutor">🤖 از آموزگار این درس بپرس</button><button class="alt" data-a="read">${S.read[k]?'✅ خوانده شده':'این درس را خواندم'}</button></div>`,
 {askTutor:()=>{tutorContext={grade:g.grade,subject:g.subjects[s].name,lesson:x.title};go('tutor')},ans:(v,b)=>{const[i,j]=v.split(':').map(Number),box=b.parentElement;if(box.dataset.done)return;box.dataset.done=1;
   const bs=box.querySelectorAll('.opt');b.classList.add(j===q[i].answer?'ok':'no');bs[q[i].answer].classList.add('ok')},
  read:(_,b)=>{S.read[k]=!S.read[k];if(S.read[k]&&!S.readRewards[k]){S.xp=(S.xp||0)+10;S.coins=(S.coins||0)+3;S.readRewards[k]=true;toast('۱۰ امتیاز تجربه و ۳ سکه گرفتی! ⭐')}save();b.textContent=S.read[k]?'✅ خوانده شده':'این درس را خواندم'}});
};
/* آموزگار هوشمند آفلاین نسخه ۳: بازیابی از کتاب، آزمون تطبیقی و گزارش نقاط ضعف */
let tutorContext=null, tutorCurrentQuiz=null;
function normFa(t){return String(t||'').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[،؛؟!,.():]/g,' ').replace(/\s+/g,' ').trim()}
function tutorDocs(subjectFilter,gradeFilter){const out=[];allGrades().forEach(g=>g.subjects.forEach(sub=>{if((!subjectFilter||sub.name===subjectFilter)&&(!gradeFilter||+g.grade===+gradeFilter))sub.lessons.forEach(l=>out.push({grade:g.grade,subject:sub.name,title:l.title,text:l.text,quiz:l.quiz||[]}))}));return out}
function tutorSearch(question,subjectFilter,gradeFilter){
 // جست‌وجو در تمام درس‌ها و صفحه‌های PDF واردشده؛ پایه و درس انتخابی فقط امتیاز اضافه می‌دهند.
 const stop=new Set(['چی','چیه','چگونه','چطور','چرا','است','هست','برای','درباره','این','آن','را','از','به','در','با','یک','من','می','شود','کنم','کنید','لطفا','توضیح','بده','بگو','سوال','سؤال','میشه','رو','تا','هم']);
 const q=normFa(question);
 const words=[...new Set(q.split(' ').filter(w=>w.length>1&&!stop.has(w)))];
 const aliases={
  'کسر':['صورت','مخرج','قسمت','مساوی','واحد','تقسیم'],
  'صورت':['کسر','مخرج','قسمت','بالا'],
  'مخرج':['کسر','صورت','پایین','قسمت'],
  'حل':['انحلال','محلول','مخلوط'],
  'روغن':['آب','حل','مخلوط','چربی'],
  'آب':['روغن','حل','مایع']
 };
 const terms=new Set(words);
 words.forEach(w=>(aliases[w]||[]).forEach(a=>terms.add(a)));
 const docs=tutorDocs('', '');
 const passages=[];
 docs.forEach(d=>{
  const raw=String(d.text||'').replace(/\r/g,'').trim();
  if(!raw)return;
  // تقسیم متن هر درس/صفحه به قطعه‌های کوتاه برای یافتن محل دقیق پاسخ
  let chunks=raw.split(/\n{1,}/).map(x=>x.trim()).filter(Boolean);
  if(chunks.length===1) chunks=raw.split(/(?<=[.!؟؛])\s+/).map(x=>x.trim()).filter(Boolean);
  const merged=[]; let buf='';
  chunks.forEach(c=>{
   if((buf+' '+c).trim().length<=430) buf=(buf+' '+c).trim();
   else {if(buf)merged.push(buf);buf=c.slice(0,430);}
  });
  if(buf)merged.push(buf);
  if(!merged.length)merged.push(raw.slice(0,430));
  merged.forEach((chunk,idx)=>{
   const body=normFa(d.title+' '+d.subject+' '+chunk);
   let score=0,matched=0;
   terms.forEach(w=>{if(body.includes(w)){score+=w.length>4?4:2;matched++}});
   if(q.length>3&&body.includes(q))score+=12;
   if(subjectFilter&&d.subject===subjectFilter)score+=2;
   if(gradeFilter&&String(d.grade)===String(gradeFilter))score+=3;
   if(matched>1)score+=matched*2;
   if(score>0)passages.push({...d,text:chunk,score,chunkIndex:idx});
  });
 });
 return passages.sort((a,b)=>b.score-a.score).slice(0,8);
}
function offlineTeachAnswer(question,subject,grade){
 const q=normFa(question),topic=String(question).replace(/[؟?!،,.]/g,'').trim();
 let lesson='';
 // پرسش‌های مفهومی علوم پیش از قواعد عمومی بررسی می‌شوند؛ انتخاب درس علوم نباید هر پرسشی را به گیاهان ربط دهد.
 if(/روغن/.test(q)&&/(آب|حل|مخلوط|قاطی)/.test(q)){
  lesson='چرا روغن در آب حل نمی‌شود؟\nروغن و آب از ذره‌های متفاوتی ساخته شده‌اند. مولکول‌های آب قطبی‌اند، اما مولکول‌های بیشتر روغن‌ها ناقطبی‌اند؛ به همین دلیل روغن در آب حل نمی‌شود. روغن و آب پس از مدتی دوباره به دو لایه جدا تبدیل می‌شوند. معمولاً روغن روی آب می‌ایستد، چون چگالی بیشتر روغن‌های معمولی از آب کمتر است.\n\nآزمایش ساده: کمی آب در یک لیوان بریز و چند قطره روغن اضافه کن. لیوان را تکان بده؛ قطره‌های روغن موقتاً پخش می‌شوند، اما پس از مدتی دوباره جدا و جمع می‌شوند. این یعنی پخش شدن موقت با حل شدن واقعی فرق دارد.';
 }
 else if(/حل|حل شدن|حل میشود|حل نمی|محلول|انحلال/.test(q)&&/(نمک|شکر|آب)/.test(q)){
  lesson='حل شدن یعنی ذره‌های یک ماده در میان ذره‌های مادهٔ دیگر پخش شوند و مخلوط یکنواختی بسازند. نمک و شکر در آب حل می‌شوند، چون آب می‌تواند ذره‌های آن‌ها را از هم جدا کند و در سراسر آب پخش کند. اما همهٔ مواد در آب حل نمی‌شوند؛ برای نمونه روغن در آب حل نمی‌شود.\n\nآزمایش: کمی نمک را در یک لیوان آب بریز و هم بزن. دانه‌های نمک دیگر دیده نمی‌شوند، اما نمک از بین نرفته و در آب پخش شده است.';
 }
 else if(/چگالی|سبک تر|سنگین تر|روی آب|شناور|ته نشین/.test(q)){
  lesson='چگالی نشان می‌دهد در حجم معینی از یک ماده چه مقدار جرم وجود دارد. اگر چگالی جسم از آب کمتر باشد، معمولاً روی آب می‌ماند؛ اگر بیشتر باشد، معمولاً در آب فرو می‌رود. برای مثال بسیاری از روغن‌ها چگالی کمتری از آب دارند و روی آن قرار می‌گیرند.';
 }
 else if(/تبخیر|بخار شدن|جوشیدن/.test(q)){
  lesson='تبخیر یعنی تبدیل مایع به گاز از سطح مایع. برای تبخیر لازم نیست آب حتماً بجوشد؛ آب لباس خیس حتی در دمای معمولی هم کم‌کم تبخیر می‌شود. با افزایش گرما و جریان هوا، تبخیر معمولاً سریع‌تر می‌شود.';
 }
 else if(/میعان|چگالش|قطره.*بیرون|بخار.*قطره/.test(q)){
  lesson='میعان یا چگالش زمانی رخ می‌دهد که بخار آب سرد شود و دوباره به قطره‌های مایع تبدیل شود. برای مثال وقتی یک لیوان آب خیلی سرد را در هوای مرطوب می‌گذاریم، بخار آب موجود در هوا روی سطح بیرونی لیوان به قطره تبدیل می‌شود.';
 }
 else if(/گیاه|فتوسنتز|نور|ریشه/.test(q)){
  lesson='گیاه برای رشد به آب، نور، هوا و مواد معدنی نیاز دارد. ریشه آب و مواد معدنی را جذب می‌کند، ساقه آن‌ها را جابه‌جا می‌کند و برگ‌ها با کمک نور خورشید و گاز کربن‌دی‌اکسید غذا می‌سازند. به این فرایند غذا‌سازی گیاه فتوسنتز می‌گویند.';
 }
 else if(/مثال|نمونه|تمرین/.test(q)) lesson='مثال آموزشی: اگر ۳ بسته مداد داشته باشیم و در هر بسته ۴ مداد باشد، تعداد کل مدادها ۳×۴=۱۲ است. ابتدا داده‌ها را مشخص کن، سپس راه‌حل را مرحله‌به‌مرحله انجام بده و در پایان پاسخ را بررسی کن.';
 else if(/کسر|صورت|مخرج/.test(q)) lesson='۱) کسر یعنی چند قسمت از یک چیز کامل. فرض کن یک پیتزا داریم و آن را به ۴ قسمت کاملاً مساوی تقسیم می‌کنیم. اگر ۳ قسمت را برداریم، کسرِ قسمت‌های برداشته‌شده ۳/۴ است.\n۲) عدد پایین کسر «مخرج» است و می‌گوید کل به چند قسمت مساوی تقسیم شده است؛ پس در ۳/۴ مخرج ۴ است.\n۳) عدد بالای کسر «صورت» است و می‌گوید چند قسمت را انتخاب کرده‌ایم؛ پس در ۳/۴ صورت ۳ است.\n۴) اگر هیچ قسمتی برنداریم، کسر ۰/۴ می‌شود؛ اگر همه ۴ قسمت را برداریم، ۴/۴ یعنی یک واحد کامل داریم.\nمثال: از ۸ برش مساوی هندوانه، ۵ برش را خورده‌ایم؛ مقدار خورده‌شده ۵/۸ است.\nتمرین: اگر شکلاتی به ۶ قسمت مساوی تقسیم شود و ۲ قسمت آن را بخوریم، صورت و مخرج و کسر چه هستند؟ پاسخ: صورت ۲، مخرج ۶ و کسر ۲/۶ است.';
 else if(/ضرب|جدول/.test(q)) lesson='ضرب یعنی جمع تکراری. مثلاً ۴×۳ یعنی ۳ را چهار بار جمع کنیم: ۳+۳+۳+۳=۱۲. پس ۴×۳=۱۲.';
 else if(/جمع|تفریق|منها/.test(q)) lesson='جمع یعنی کنار هم گذاشتن مقدارها و تفریق یعنی پیدا کردن مقدار باقی‌مانده یا تفاوت. مثال: ۲۷+۱۵؛ یکان‌ها ۷+۵=۱۲، ۲ را می‌نویسیم و ۱ ده‌تایی انتقال می‌دهیم؛ دهگان‌ها ۲+۱+۱=۴، پس جواب ۴۲ است.';
 else if(/فاعل|فعل|جمله|نهاد/.test(q)) lesson='جمله مجموعه‌ای از واژه‌هاست که پیام کاملی می‌رساند. در جمله «مریم کتاب می‌خواند»، «مریم» نهاد یا انجام‌دهنده کار و «می‌خواند» فعل است.';
 else if(/ماده|جامد|مایع|گاز/.test(q)) lesson='ماده به‌طور معمول در سه حالت جامد، مایع و گاز دیده می‌شود. جامد شکل تقریباً ثابتی دارد، مایع شکل ظرف را می‌گیرد و گاز در فضای در دسترس پخش می‌شود. مثال: یخ جامد، آب مایع و بخار آب گاز است.';
 else lesson=`برای اینکه پاسخ اشتباه یا نامربوط ندهم، هنوز موضوع دقیق سؤال «${topic||subject||'این درس'}» را تشخیص نداده‌ام. لطفاً نام مبحث یا یک جمله توضیح بیشتر بنویس. می‌توانم آن را ساده توضیح بدهم، مثال بزنم و در پایان یک تمرین کوتاه بدهم.`;
 return `🧑‍🏫 آموزگار: پایه ${fa(grade||'انتخاب‌نشده')} · ${subject||'همه درس‌ها'}\n\n${lesson}\n\n🎯 اگر دوست داری، بنویس «مثال بیشتر» یا «از من سؤال بپرس» تا با هم تمرین کنیم.`;
}
function tutorAnswer(question,subjectFilter,gradeFilter){
 const ranked=tutorSearch(question,subjectFilter,gradeFilter);
 const qn=normFa(question);
 const hasDirectConcept=/روغن|حل شدن|حل نمی|چگالی|شناور|تبخیر|میعان|چگالش/.test(qn);
 const wantsTeach=/آموزش|یاد بده|یاد بگیر|مثال|نمونه|ساده تر|سادهتر|از اول|تمرین/.test(qn);
 if(!ranked.length||wantsTeach||hasDirectConcept){
  const general=offlineTeachAnswer(question,subjectFilter,gradeFilter);
  if(!ranked.length)return {text:general,sources:[],confidence:0,mode:'آموزش عمومی آفلاین'};
  const best=ranked[0];return {text:general+'\n\n📘 ارتباط با محتوای کتاب: '+best.title,sources:ranked.slice(0,2).map(d=>`پایه ${fa(d.grade)} · ${d.subject} · ${d.title}`),confidence:Math.min(90,40+best.score*6),mode:'آموزش ترکیبی'};
 }
 const best=ranked[0],words=normFa(question).split(' ').filter(w=>w.length>2);
 const sentences=best.text.split(/[.!؟\n]+/).map(x=>x.trim()).filter(x=>x.length>12);
 const picked=sentences.filter(line=>words.some(w=>normFa(line).includes(w))).slice(0,5);
 const answer=(picked.length?picked:sentences.slice(0,4)).join('؛ ');
 return {text:'بیا قدم‌به‌قدم یاد بگیریم 🌱\n\n'+answer+'\n\nبرای عمیق‌تر یادگرفتن، می‌توانم مثال تازه بسازم یا تمرین بدهم.',sources:ranked.slice(0,3).map(d=>`پایه ${fa(d.grade)} · ${d.subject} · ${d.title}`),confidence:Math.min(95,45+ranked[0].score*8),mode:'مبتنی بر کتاب'};
}
function lessonQuestions(subject,grade){
 const docs=tutorDocs(subject,grade),items=[];
 docs.forEach(d=>{
  (d.quiz||[]).forEach(q=>items.push({q:q.q,options:q.options,answer:q.answer,explain:'پاسخ بر اساس پرسش ثبت‌شده در درس است.',source:`${d.subject} · ${d.title}`}));
  const sentences=d.text.split(/[.!؟\n]+/).map(x=>x.trim()).filter(x=>x.length>35&&x.length<220);
  sentences.slice(0,8).forEach(line=>{const words=line.split(/\s+/);if(words.length>=7){const key=words[Math.floor(words.length*.55)];if(key.length>3){const masked=line.replace(key,'……');items.push({q:'جای خالی را کامل کن: «'+masked+'»',options:[key,...['کتاب','مدرسه','آزمایش','طبیعت'].filter(x=>x!==key)].slice(0,3),answer:0,explain:'این عبارت از متن درس انتخاب شده است.',source:`${d.subject} · ${d.title}`})}}});
 });
 return items.sort(()=>Math.random()-.5).slice(0,10);
}

// موتور مدل زبانی محلی: مدل پس از دانلود در حافظه خصوصی برنامه نگهداری می‌شود.
let localTutorRequestId=0, localTutorTurns=[], localTutorPending={};
function localAIStatus(){
 try{if(window.Android&&Android.modelStatus)return JSON.parse(Android.modelStatus())}catch(e){}
 return {available:false,installed:false,downloading:false,progress:0};
}
function renderLocalAIStatus(){
 const el=$('#localAIStatusText'),btn=$('#localAIDownload'),details=$('#localAIFileDetails');if(!el)return;
 const st=localAIStatus();
 if(details){
  const size=st.sizeText||'۰ بایت';
  details.innerHTML=`<div class="mut">وضعیت فایل: <b>${st.exists?'فایل پیدا شد':'فایل پیدا نشد'}</b> · حجم: <b>${esc(size)}</b></div><div class="mut" style="direction:ltr;text-align:left;overflow-wrap:anywhere;font-size:12px">${esc(st.path||'مسیر در دسترس نیست')}</div>`;
 }
 const busy=!!st.busy;
 if(!window.Android){el.textContent='برای اجرای مدل محلی، نسخه APK اندروید را نصب کنید.';if(btn)btn.disabled=true;return}
 if(st.installed){el.textContent='مدل هوش مصنوعی نصب و آماده اجراست.';if(btn){btn.textContent='مدل آماده است';btn.disabled=true}return}
 if(st.downloading){el.textContent='در حال دریافت مدل: '+fa(st.progress||0)+'٪';if(btn){btn.textContent='دریافت در حال انجام است';btn.disabled=true}return}
 el.textContent=st.exists?'فایل وجود دارد اما حجم آن کامل نیست؛ می‌توانی نسخه پشتیبان سالم را بازیابی کنی.':'فایل مدل در پوشه برنامه پیدا نشد؛ مدل را بازیابی یا دریافت کن.';
 if(btn){btn.textContent='⬇️ دریافت مدل هوش مصنوعی';btn.disabled=busy}
}
window.refreshLocalAIStatus=renderLocalAIStatus;
window.onModelFileAction=message=>{toast(message);setTimeout(renderLocalAIStatus,500)};

window.onLocalAIResult=(id,payload)=>{
 let data;try{data=JSON.parse(payload)}catch(e){data={ok:false,text:'پاسخ از موتور هوش مصنوعی دریافت نشد.'}}
 const box=$('#tutorResult');if(!box)return;
 if(String(id)!==String(box.dataset.requestId))return;
 const pending=localTutorPending[id];if(pending&&data.text){localTutorTurns.push({q:pending.q,a:data.text});localTutorTurns=localTutorTurns.slice(-4)}delete localTutorPending[id];
 box.innerHTML=`<div class="card"><h3>پاسخ آموزگار هوشمند</h3><p style="white-space:pre-line">${esc(data.text||'پاسخی تولید نشد.')}</p><div class="mut">موتور پاسخ‌گویی: مدل زبانی محلی · ${data.usedBooks?'با استفاده از متن کتاب‌ها':'بر اساس دانش مدل'}</div>${data.sources||''}</div>`;
};

PAGES.tutor=()=>{
 const subjects=[...new Set(allGrades().flatMap(g=>g.subjects.map(x=>x.name)))];
 const weak=S.tutorStats||{};const ctx=tutorContext||{};
 html('آموزگار هوشمند',`<div class="card tutor-hero"><div class="big">🧑‍🏫</div><h2>سلام دانش‌آموز پرتلاش!</h2><p>من آموزگار آفلاین تو هستم؛ می‌توانم مفاهیم عمومی را آموزش بدهم، مثال تازه بسازم و در صورت وجود، پاسخ را با کتاب و PDF تو هم تطبیق بدهم.</p><b>🔒 بدون اینترنت و بدون ارسال اطلاعات به بیرون</b></div>
 <div class="card" id="localAIStatus"><h2>🧠 موتور هوش مصنوعی آفلاین</h2><p id="localAIStatusText" class="mut">در حال بررسی وضعیت مدل…</p><div id="localAIFileDetails" class="card" style="background:var(--soft);padding:10px;margin:8px 0">در حال خواندن مشخصات فایل…</div><div class="row wrap"><button id="localAIDownload" data-a="downloadLocalAI">⬇️ دریافت مدل هوش مصنوعی</button><button class="alt" data-a="refreshLocalAI">بررسی وضعیت</button></div><div class="row wrap"><button class="alt" data-a="exportLocalAI">📤 انتقال / ذخیره فایل مدل</button><button class="alt" data-a="importLocalAI">📥 بازیابی مدل از فایل</button></div><p class="mut">برای انتقال مدل، محل ذخیره را انتخاب کن. فایل ذخیره‌شده در حافظه یا کارت حافظه قابل ارسال با برنامه‌های دیگر است. برای بازیابی نیز همان فایل GGUF را انتخاب کن.</p></div>
 <div class="grid"><div class="card"><b>⭐ امتیاز تجربه</b><h2>${fa(S.xp||0)}</h2></div><div class="card"><b>🪙 سکه‌ها</b><h2>${fa(S.coins||0)}</h2></div></div>
 <div class="card"><h2>۱) گفت‌وگو با آموزگار</h2><label>پایه<select id="tutorGrade">${allGrades().map(g=>`<option value="${g.grade}" ${String(ctx.grade||S.grade)===String(g.grade)?'selected':''}>${esc(g.title)}</option>`).join('')}</select></label><label>درس<select id="tutorSubject"><option value="">همه درس‌ها</option>${subjects.map(x=>`<option ${ctx.subject===x?'selected':''}>${esc(x)}</option>`).join('')}</select></label><label>سؤالت را بنویس<textarea id="tutorQuestion" rows="3" placeholder="مثلاً کسر را از صفر آموزش بده، مثال بزن و در پایان یک تمرین بده"></textarea></label><div class="chips">${['ساده‌تر توضیح بده','یک مثال بزن','چرا این موضوع مهم است؟','خلاصه این مبحث را بگو'].map(x=>`<button class="alt" data-a="tutorExample" data-v="${x}">${x}</button>`).join('')}</div><button data-a="tutorAsk">پرسیدن سؤال</button><div id="tutorResult"></div></div>
 <div class="card"><h2>۲) آزمون هوشمند درس</h2><p class="mut">از سؤال‌های خود کتاب و متن PDF تمرین ساخته می‌شود.</p><label>درس آزمون<select id="quizSubject">${subjects.map(x=>`<option ${ctx.subject===x?'selected':''}>${esc(x)}</option>`).join('')}</select></label><button data-a="startTutorQuiz">شروع آزمون ۱۰ سؤالی</button><div id="tutorQuiz"></div></div>
 <div class="card"><h2>۳) کارنامه و نقاط نیازمند تمرین</h2><p>تعداد پاسخ‌ها: <b>${fa(Object.values(weak).reduce((n,x)=>n+(x.total||0),0))}</b></p>${Object.entries(weak).sort((a,b)=>(a[1].correct/(a[1].total||1))-(b[1].correct/(b[1].total||1))).slice(0,5).map(([k,v])=>`<div class="row"><div class="grow">${esc(k)}</div><b>${fa(Math.round(100*v.correct/Math.max(1,v.total)))}٪</b></div>`).join('')||'<p class="mut">هنوز اطلاعاتی ثبت نشده؛ یک آزمون انجام بده تا کارنامه‌ات ساخته شود.</p>'}<button class="alt" data-a="weeklyTutorReport">گزارش پیشرفت هفتگی</button></div>
 <div class="card"><h2>۴) روش مطالعه پیشنهادی</h2><p>۲۰ دقیقه مطالعه، ۵ دقیقه استراحت و سپس ۵ سؤال از همان مبحث. اگر پاسخ‌هایت ضعیف بود، دوباره متن درس را مرور می‌کنیم.</p></div>`,{
 tutorExample:v=>{$('#tutorQuestion').value=v},
 downloadLocalAI:()=>{if(!window.Android||!Android.downloadModel)return toast('این قابلیت فقط در نسخه اندروید فعال است');const r=Android.downloadModel();toast(r==='started'?'دانلود مدل آغاز شد؛ از اعلان اندروید هم می‌توانی پیشرفت را ببینی.':r==='installed'?'مدل از قبل موجود است و دوباره دانلود نمی‌شود.':r);setTimeout(renderLocalAIStatus,1200)},
 exportLocalAI:()=>{if(!window.Android||!Android.exportModel)return toast('این قابلیت فقط در نسخه اندروید فعال است');Android.exportModel()},
 importLocalAI:()=>{if(!window.Android||!Android.importModel)return toast('این قابلیت فقط در نسخه اندروید فعال است');Android.importModel()},
 refreshLocalAI:()=>renderLocalAIStatus(),
 tutorAsk:()=>{const q=$('#tutorQuestion').value.trim(),sub=$('#tutorSubject').value,gr=$('#tutorGrade').value;if(!q)return toast('اول سؤالت را بنویس');const st=localAIStatus();
  if(window.Android&&st.installed&&Android.generate){
   // ابتدا کل مجموعه درس‌ها و تمام صفحات PDF ذخیره‌شده جست‌وجو می‌شود؛ فقط قطعه‌های مرتبط به مدل فرستاده می‌شوند.
   const allDocs=tutorDocs('', '');
   const ranked=tutorSearch(q,sub,gr).slice(0,3);
   const sources=ranked.map(d=>`پایه ${d.grade} · ${d.subject} · ${d.title}`).filter((x,i,a)=>a.indexOf(x)===i);
   const bookContext=ranked.map((d,i)=>`[منبع ${i+1} | پایه ${d.grade} | ${d.subject} | ${d.title}]\n${String(d.text||'').slice(0,220)}`).join('\n\n').slice(0,850);
   const context=`نتیجه جست‌وجوی سراسری: ${allDocs.length} بخش درس و PDF بررسی شد.\nپایه انتخابی: ${gr} · درس انتخابی: ${sub||'همه درس‌ها'}\nمتن‌های مرتبط بازیابی‌شده:\n${bookContext||'در منابع فعلی متن مرتبطی پیدا نشد. در این حالت با دانش آموزشی خودت پاسخ بده و ادعا نکن پاسخ از کتاب است.'}`;
   const id=String(++localTutorRequestId),box=$('#tutorResult');localTutorPending[id]={q};box.dataset.requestId=id;box.innerHTML='<div class="card"><p>🧠 در حال جست‌وجو در همه درس‌ها و PDFها و آماده‌سازی پاسخ…</p><p class="mut">ممکن است برای تولید پاسخ چند لحظه زمان لازم باشد.</p></div>';
   const sourceHtml=`<div class="mut">🔎 جست‌وجوی سراسری در ${fa(allDocs.length)} بخش درس و صفحه PDF انجام شد.</div>`+sources.map(x=>`<div class="mut">📘 ${esc(x)}</div>`).join('');
   try{Android.generate(q,context,id,sourceHtml)}catch(e){box.innerHTML='<div class="card">اجرای مدل با خطا روبه‌رو شد. مدل را دوباره بارگذاری کنید.</div>'}
  }else{const r=tutorAnswer(q,sub,gr);$('#tutorResult').innerHTML=`<div class="card"><h3>پاسخ آموزگار پایه</h3><p style="white-space:pre-line">${esc(r.text)}</p><div class="mut">روش پاسخ: ${esc(r.mode||'آموزگار آفلاین')} · میزان تطبیق با کتاب: ${fa(r.confidence)}٪</div><p class="mut">برای پاسخ‌گویی مولد، ابتدا مدل هوش مصنوعی را از بخش بالا دریافت کنید.</p>${r.sources.map(x=>`<div class="mut">📘 ${esc(x)}</div>`).join('')}</div>`}
  S.tutorHistory=(S.tutorHistory||[]).concat([{q,at:Date.now(),subject:sub,grade:+gr}]).slice(-100);S.xp=(S.xp||0)+2;save()},
 startTutorQuiz:()=>{const sub=$('#quizSubject').value,gr=$('#tutorGrade').value,qs=lessonQuestions(sub,gr);if(!qs.length)return toast('برای این درس محتوای کافی یا سؤال ثبت‌شده وجود ندارد');tutorCurrentQuiz={subject:sub,grade:+gr,questions:qs,index:0,correct:0,answered:false};renderTutorQuestion()},
 weeklyTutorReport:()=>{const since=Date.now()-7*864e5,history=(S.tutorHistory||[]).filter(x=>x.at>=since),stats=S.tutorStats||{};const rows=Object.entries(stats).map(([k,v])=>`${k}: ${v.correct} پاسخ درست از ${v.total}`).join('\n');modal('<h3>گزارش ۷ روز اخیر</h3><p>تعداد پرسش‌های ثبت‌شده: '+fa(history.length)+'</p><p>کارنامه پاسخ‌ها:</p><pre>'+esc(rows||'هنوز آزمونی ثبت نشده است.')+'</pre>',()=>{},'بستن')}
 });
 renderLocalAIStatus();
};
function renderTutorQuestion(){const qz=tutorCurrentQuiz;if(!qz)return;const q=qz.questions[qz.index],box=$('#tutorQuiz');if(!box)return;box.innerHTML=`<div class="card"><div class="mut">سؤال ${fa(qz.index+1)} از ${fa(qz.questions.length)} · ${esc(q.source)}</div><h3>${esc(q.q)}</h3>${q.options.map((o,i)=>`<button class="opt alt" data-tq="${i}">${esc(o)}</button>`).join('')}<div id="tqFeedback"></div><button id="tqNext" hidden>${qz.index===qz.questions.length-1?'دیدن نتیجه':'سؤال بعدی'}</button></div>`;
 box.querySelectorAll('[data-tq]').forEach(b=>b.onclick=()=>{if(qz.answered)return;qz.answered=true;const chosen=+b.dataset.tq,ok=chosen===q.answer;if(ok)qz.correct++;const key=qz.subject+' · '+q.source;S.tutorStats=S.tutorStats||{};const st=S.tutorStats[key]||(S.tutorStats[key]={correct:0,total:0});st.total++;if(ok)st.correct++;box.querySelectorAll('[data-tq]').forEach((x,i)=>{x.disabled=true;if(i===q.answer)x.classList.add('ok');else if(i===chosen)x.classList.add('no')});$('#tqFeedback').innerHTML=`<p>${ok?'آفرین! پاسخ درست بود 🌟':'اشکالی ندارد؛ با هم یاد می‌گیریم.'}</p><p class="mut">${esc(q.explain)}</p>`;$('#tqNext').hidden=false;save()});
 $('#tqNext').onclick=()=>{if(qz.index<qz.questions.length-1){qz.index++;qz.answered=false;renderTutorQuestion()}else{const pct=Math.round(100*qz.correct/qz.questions.length);S.xp=(S.xp||0)+qz.correct*5;S.coins=(S.coins||0)+qz.correct;save();box.innerHTML=`<div class="card"><h2>آزمون تمام شد! 🎉</h2><h1>${fa(pct)}٪</h1><p>${fa(qz.correct)} پاسخ درست از ${fa(qz.questions.length)}</p><p>${pct>=80?'عالی بود! آماده مرحله سخت‌تری.':pct>=50?'خوب پیش رفتی؛ چند بخش را دوباره مرور کن.':'پیشنهاد می‌کنم متن درس را با آموزگار مرور کنی و دوباره آزمون بدهی.'}</p><button id="tqAgain">آزمون دوباره</button></div>`;$('#tqAgain').onclick=()=>{tutorCurrentQuiz=null;render()}}};
}

function validGrade(g){return g&&Number.isInteger(g.grade)&&typeof g.title==='string'&&Array.isArray(g.subjects)&&g.subjects.length&&g.subjects.every(s=>typeof s.name==='string'&&Array.isArray(s.lessons)&&s.lessons.every(l=>typeof l.title==='string'&&typeof l.text==='string'&&(!l.quiz||(Array.isArray(l.quiz)&&l.quiz.every(q=>typeof q.q==='string'&&Array.isArray(q.options)&&q.answer>=0&&q.answer<q.options.length)))))}
function pickFile(cb){const f=$('#file');f.value='';f.onchange=()=>{const file=f.files[0];if(!file)return;const r=new FileReader();r.onload=()=>{let d;try{d=JSON.parse(String(r.result).replace(/^﻿/,''))}catch(e){return toast('فایل درست نیست')}cb(d)};r.readAsText(file)};f.click()}

let pendingPdfInfo=null;
function choosePdf(){
 const opts=Array.from({length:12},(_,i)=>`<option value="${i+1}" ${i+1===+S.grade?'selected':''}>پایه ${fa(i+1)}</option>`).join('');
 modal('<h3>مشخصات کتاب</h3><label>مقطع / پایه<select name="grade">'+opts+'</select></label>'+field('نام درس','subject','','required placeholder="مثلاً ریاضی، علوم، فارسی"'),
 v=>{if(!v.subject.trim())return false;pendingPdfInfo={grade:+v.grade,subject:v.subject.trim()};const input=$('#pdfFile');input.value='';input.click()});
}
async function readPdfFile(file,info){
 if(!window.pdfjsLib){toast('کتاب‌خوان PDF داخل برنامه پیدا نشد؛ نسخه برنامه را به‌روزرسانی کن');return}
 try{
  toast('در حال خواندن فایل PDF…');
  pdfjsLib.GlobalWorkerOptions.workerSrc='vendor/pdf.worker.min.js';
  const data=new Uint8Array(await file.arrayBuffer());
  const pdf=await pdfjsLib.getDocument({data}).promise;
  const pages=[];
  for(let n=1;n<=pdf.numPages;n++){
   const page=await pdf.getPage(n),content=await page.getTextContent();
   const text=content.items.map(x=>x.str).join(' ').replace(/[ \t]+/g,' ').trim();
   if(text)pages.push({page:n,text});
  }
  if(!pages.length){toast('از این PDF متنی استخراج نشد؛ احتمالاً فایل اسکن‌شده است');return}
  let g=S.grades.find(x=>+x.grade===info.grade);
  if(!g){const builtin=(window.BUILTIN_GRADES||[]).find(x=>+x.grade===info.grade);g=builtin?JSON.parse(JSON.stringify(builtin)):{grade:info.grade,title:'پایه '+fa(info.grade),subjects:[]};S.grades.push(g)}
  let sub=g.subjects.find(x=>x.name.trim()===info.subject);
  if(!sub){sub={name:info.subject,icon:'📘',lessons:[]};g.subjects.push(sub)}
  const sourceId=uid();
  pages.forEach((p,i)=>{
   const first=(p.text.split(/[.!؟\n]/)[0]||'').trim().slice(0,65);
   sub.lessons.push({title:`صفحه ${fa(p.page)}${first?' - '+first:''}`,text:p.text,quiz:[],sourceId});
  });
  S.pdfSources.push({id:sourceId,name:file.name,grade:info.grade,subject:info.subject,pages:pages.length,totalPages:pdf.numPages});
  S.grade=info.grade;save();render();
  toast(`${fa(pages.length)} صفحه به درس ${info.subject} اضافه شد`);
 }catch(e){console.error(e);toast('خواندن PDF ناموفق بود؛ فایل را بررسی کن')}
}
$('#pdfFile').addEventListener('change',e=>{const f=e.target.files&&e.target.files[0],info=pendingPdfInfo;pendingPdfInfo=null;if(!f)return;if(f.type!=='application/pdf'&&!/\.pdf$/i.test(f.name))return toast('فقط فایل PDF انتخاب کن');if(info)readPdfFile(f,info)});

function importGrade(){pickFile(g=>{if(!validGrade(g))return toast('ساختار فایل درس درست نیست');S.grades=S.grades.filter(x=>x.grade!==g.grade).concat(g);S.grade=g.grade;save();render();toast(g.title+' اضافه شد')})}

/* ماشین حساب */
let expr='';
function evaluate(src){
 const s=src.replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-');let i=0;
 const eat=c=>s[i]===c&&++i;
 function sum(){let v=term();for(;;){if(eat('+'))v+=term();else if(eat('-'))v-=term();else return v}}
 function term(){let v=unary();for(;;){if(eat('*'))v*=unary();else if(eat('/'))v/=unary();else if(s[i]==='(')v*=unary();else return v}}
 function unary(){if(eat('-'))return -unary();if(eat('√'))return Math.sqrt(unary());return power()}
 function power(){let v=atom();if(eat('^'))v=Math.pow(v,unary());return v}
 function atom(){let v;if(eat('(')){v=sum();eat(')')}else{const m=/^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));if(!m)throw 0;i+=m[0].length;v=+m[0]}while(eat('%'))v/=100;return v}
 const v=sum();if(i<s.length||!isFinite(v))throw 0;return +v.toPrecision(12);
}
PAGES.calc=()=>{
 const keys=['C','(',')','⌫','√','^','%','÷','7','8','9','×','4','5','6','−','1','2','3','+','00','0','.','='];
 const show=final=>{$('#expr').textContent=expr;let r='';if(expr)try{r=String(evaluate(expr))}catch(e){r=final?'عبارت نادرست است':''}$('#res').textContent=r;return r};
 html('ماشین حساب',`<div class="screen"><div id="expr"></div><div id="res"></div></div><div class="keys">${keys.map(k=>`<button data-a="k" data-v="${k}" class="${/[\d.]/.test(k)?'alt':''}">${k}</button>`).join('')}</div>`,
 {k:k=>{if(k==='C')expr='';else if(k==='⌫')expr=expr.slice(0,-1);else if(k==='='){const r=show(true);if(r&&!isNaN(r)&&!r.includes('e')){expr=r;$('#expr').textContent=expr;$('#res').textContent=''}return}else expr+=k;show()}});
 show();
};

/* بیشتر */
PAGES.more=()=>html('بیشتر',`<div class="grid">${[['tasks','✏️','تکلیف و امتحان'],['marks','⭐','ارزشیابی‌ها'],['timer','⏱️','زمان‌سنج مطالعه'],['times','✖️','جدول ضرب'],['quiz','🧠','تمرین ریاضی'],['settings','⚙️','تنظیمات و پشتیبان']].map(x=>`<button class="tile" data-a="open" data-v="${x[0]}"><b>${x[1]}</b>${x[2]}</button>`).join('')}</div>`,{open:v=>go(v)});

PAGES.tasks=()=>{
 const edit=t=>modal('<h3>تکلیف یا امتحان</h3>'+`<label>نوع<select name="k"><option value="hw">تکلیف</option><option value="exam" ${t&&t.k==='exam'?'selected':''}>امتحان</option></select></label>`+field('عنوان، مثلاً ریاضی صفحه ۲۰','title',t?t.title:'','required')+`<label>تاریخ<select name="d">${dateOptions(t?t.d:iso(addDays(today(),1)))}</select></label>`,
  v=>{if(!v.title.trim())return false;if(t)Object.assign(t,v);else S.tasks.push({...v,id:uid(),done:false});save()});
 const list=[...S.tasks].sort((a,b)=>a.done-b.done||a.d.localeCompare(b.d)),by=id=>S.tasks.find(t=>t.id===id);
 html('تکلیف و امتحان',`<p><button data-a="add">+ افزودن</button></p>`+(list.map(t=>`<div class="card row ${t.done?'done':''}"><input type="checkbox" data-a="chk" data-v="${t.id}" ${t.done?'checked':''}><div class="grow">${t.k==='exam'?'📝':'✏️'} ${esc(t.title)}<div class="mut">${jalali(fromIso(t.d))} (${leftText(t.d)})</div></div><button class="del" data-a="edit" data-v="${t.id}">✎</button><button class="del" data-a="del" data-v="${t.id}">✕</button></div>`).join('')||empty('موردی ثبت نشده است.')),
 {add:()=>edit(),edit:id=>edit(by(id)),chk:id=>{by(id).done=!by(id).done;save();render()},del:id=>ask('حذف شود؟',()=>S.tasks=S.tasks.filter(t=>t.id!==id))});
};
PAGES.marks=()=>html('ارزشیابی‌ها',`<p><button data-a="add">+ ثبت نتیجه</button></p>`+(S.marks.map(m=>`<div class="card row"><div class="grow"><b>${esc(m.s)}</b>: ${esc(m.r)}<div class="mut">${esc(m.n)} ${jalali(fromIso(m.d))}</div></div><button class="del" data-a="del" data-v="${m.id}">✕</button></div>`).join('')||empty('نتیجه‌ای ثبت نشده است.')),
 {add:()=>modal('<h3>ثبت ارزشیابی</h3>'+field('درس','s','','required')+`<label>نتیجه<select name="r">${['خیلی خوب','خوب','قابل قبول','نیاز به تلاش بیشتر'].map(x=>`<option>${x}</option>`).join('')}</select></label>`+field('توضیح (دلخواه)','n'),v=>{if(!v.s.trim())return false;S.marks.unshift({...v,id:uid(),d:iso(today())});save()}),
  del:id=>ask('حذف شود؟',()=>S.marks=S.marks.filter(m=>m.id!==id))});

const T={end:0,left:25*60,min:25,id:null};
const clock=n=>fa(String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0'));
function tick(){if(T.end){T.left=Math.max(0,Math.round((T.end-Date.now())/1000));if(!T.left){T.end=0;clearInterval(T.id);if(navigator.vibrate)navigator.vibrate([500,200,500]);toast('وقت تمام شد 🎉')}}const e=$('#clock');if(e)e.textContent=clock(T.left)}
PAGES.timer=()=>html('زمان‌سنج مطالعه',`<div class="card"><div class="big" id="clock">${clock(T.left)}</div>${chips([5,15,25,45].map(m=>[m,fa(m)+' دقیقه']),T.min,'set')}<div class="row"><button data-a="start">${T.end?'توقف':'شروع'}</button><button class="alt" data-a="reset">از اول</button></div><p class="mut">برای شنیدن پایان زمان، برنامه را باز نگه دار؛ هنگام پایان گوشی می‌لرزد.</p></div>`,
 {set:m=>{clearInterval(T.id);T.min=+m;T.left=m*60;T.end=0;render()},start:()=>{clearInterval(T.id);if(T.end){tick();T.end=0}else{if(!T.left)T.left=T.min*60;T.end=Date.now()+T.left*1000;T.id=setInterval(tick,500)}render()},reset:()=>{clearInterval(T.id);T.end=0;T.left=T.min*60;render()}});

let tn=2;
PAGES.times=()=>html('جدول ضرب',chips(Array.from({length:12},(_,i)=>[i+1,fa(i+1)]),tn,'n')+`<div class="card"><table>${Array.from({length:10},(_,i)=>`<tr><td>${fa(tn)} × ${fa(i+1)}</td><td><b>${fa(tn*(i+1))}</b></td></tr>`).join('')}</table></div>`,{n:v=>{tn=+v;render()}});

const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const gcd=(a,b)=>b?gcd(b,a%b):a;
const KINDS={mul:'ضرب و تقسیم',pct:'درصد',frac:'ساده کردن کسر',dec:'اعداد اعشاری'};
function makeQ(k){
 if(k==='mul'){const a=rnd(2,12),b=rnd(2,25);return Math.random()<.5?{q:`${a} × ${b}`,a:String(a*b)}:{q:`${a*b} ÷ ${a}`,a:String(b)}}
 if(k==='pct'){const p=[10,20,25,50,75][rnd(0,4)],n=rnd(1,20)*20;return{q:`${p}% از ${n}`,a:String(p*n/100),rtl:1}}
 if(k==='dec'){const a=rnd(11,99),b=rnd(11,99);return{q:`${a/10} + ${b/10}`,a:String((a+b)/10)}}
 let a,b;do{b=rnd(3,12);a=rnd(1,b-1)}while(gcd(a,b)>1);const m=rnd(2,8);return{q:`${a*m}/${b*m}`,a:`${a}/${b}`}
}
let Q=null;
PAGES.quiz=()=>{
 const start=k=>{Q={k,n:0,score:0,item:makeQ(k),msg:''};render()};
 if(!Q)return html('تمرین ریاضی',`<div class="grid">${Object.entries(KINDS).map(([k,n])=>`<button class="tile" data-a="s" data-v="${k}">${n}<div class="mut">بهترین: ${fa(S.best[k]||0)} از ۱۰</div></button>`).join('')}</div>`,{s:start});
 if(Q.n===10)return html('نتیجه',`<div class="card"><div class="big">${fa(Q.score)} از ۱۰</div><p>${esc(Q.msg)}</p><p>${Q.score>=8?'عالی بود! 🌟':'آفرین که تمرین کردی. دوباره امتحان کن 💪'}</p><button data-a="again">انتخاب تمرین</button></div>`,{again:()=>{Q=null;render()}});
 html(KINDS[Q.k],`<div class="card"><div class="mut">سؤال ${fa(Q.n+1)} از ۱۰</div><div class="big" dir="${Q.item.rtl?'rtl':'ltr'}">${fa(Q.item.q)}</div><input id="ans" dir="ltr" inputmode="${Q.k==='frac'?'text':'decimal'}" placeholder="${Q.k==='frac'?'مثلاً 2/3':'جواب'}" autocomplete="off"><button data-a="ok">ثبت جواب</button><p>${esc(Q.msg)}</p><button class="del" data-a="quit">پایان تمرین</button></div>`,
 {ok:()=>{let v=en($('#ans').value).replace(/[٫]/g,'.').replace(/\s/g,'');if(!v)return;const right=Q.k==='frac'?v===Q.item.a:Math.abs(Number(v)-Number(Q.item.a))<1e-9;
   Q.score+=right?1:0;Q.msg=right?'✅ درست بود':'❌ جواب درست: '+fa(Q.item.a);Q.n++;if(Q.n===10){S.best[Q.k]=Math.max(S.best[Q.k]||0,Q.score);S.xp=(S.xp||0)+Q.score*2;S.coins=(S.coins||0)+Math.floor(Q.score/2);save()}else Q.item=makeQ(Q.k);render()},
  quit:()=>{Q=null;render()}});
};

function exportData(){const data=JSON.stringify(S),name='school-backup-'+iso(today())+'.json';
 if(window.Android)return Android.saveFile(name,data);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));a.download=name;a.click()}
window.onSaved=ok=>toast(ok?'فایل پشتیبان ذخیره شد':'ذخیره انجام نشد');
PAGES.settings=()=>html('تنظیمات و پشتیبان',`<div class="card"><h2>نام دانش‌آموز</h2>${esc(S.student)||'<span class="mut">ثبت نشده</span>'}<br><button class="alt" data-a="name">تغییر نام</button></div>
 <div class="card"><h2>ظاهر</h2><button class="alt" data-a="dark">${S.dark?'☀️ حالت روشن':'🌙 حالت تاریک'}</button></div>
 <div class="card"><h2>پشتیبان‌گیری</h2><p class="mut">گاهی پشتیبان بگیر. با حذف برنامه، اطلاعات پاک می‌شود.</p><div class="row wrap"><button data-a="exp">ذخیره پشتیبان</button><button class="alt" data-a="res">بازیابی</button></div></div>
 <div class="card"><h2>پایه‌های اضافه‌شده</h2>${S.grades.map(g=>`<div class="row"><div class="grow">${esc(g.title)}</div><button class="del" data-a="rm" data-v="${g.grade}">حذف</button></div>`).join('')||'<span class="mut">موردی نیست.</span>'}</div>`,
 {name:()=>modal(field('نام','n',S.student),v=>{S.student=v.n.trim();save()}),dark:()=>{S.dark=!S.dark;save();render()},exp:exportData,
  res:()=>pickFile(d=>{if(!d||d.v!==1||!Array.isArray(d.days)||!d.days.length||!Array.isArray(d.tasks))return toast('این فایل پشتیبان نیست');ask('اطلاعات فعلی با پشتیبان جایگزین شود؟',()=>S=Object.assign(fresh(),d))}),
  rm:g=>ask('این پایه حذف شود؟',()=>S.grades=S.grades.filter(x=>x.grade!==+g))});
render();
