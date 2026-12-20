import { groups, processes } from './processes.js';
import { invoiceLines, lineUnits, localNumber, normalizeDigits, plainPersian as faText } from './documents.js';

const app=document.querySelector('#app');
const toast=document.querySelector('#toast');
const tooltip=document.querySelector('#tooltip');
const num=new Intl.NumberFormat('fa-IR');
const short=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2});
const calendar=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{dateStyle:'medium',timeZone:'UTC'});
const finance=['manager','accountant','treasury','auditor'];
const textStatus={review:'در انتظار بررسی',mismatch:'مغایرت',approved:'تأییدشده',paid:'پرداخت‌شده',
  rejected:'رد شده',open:'باز',resolved:'حل‌شده'};
const links=[
  ['dashboard','نمای کلی','home'],['modules','ماژول‌های مالی','layers'],['map','نقشه فرایندهای APQC','map'],
  ['workflow','خرید و پرداخت','workflow'],['receivables','فروش و وصول','receipt'],['tickets','تیکت‌ها','ticket'],
  ['cases','پرونده‌های فرایند','box'],['journal','دفتر کل','ledger'],['simulation','شبیه‌ساز تصمیم','spark'],
  ['guide','راهنمای اجرا','help'],
];
const sectionHelp={
  dashboard:'مانده نقد، بودجه، تعهدات و کارهای قابل پیگیری را یک‌جا ببینید.',
  modules:'فرایند مالی را باز کنید، ورودی نمونه را تغییر دهید و محاسبه یا ثبت پرونده را اجرا کنید.',
  map:'کد، شناسه و عنوان را در همه سطوح فصل ۹ جست‌وجو کنید.',
  workflow:'سفارش، رسید و فاکتور را بررسی کنید و وضعیت تایید و پرداخت خرید را دنبال کنید.',
  receivables:'صورتحساب فروش، سررسید و وصول‌های جزئی یا کامل را مدیریت کنید.',
  tickets:'برای پرسش یا مغایرت تیکت ثبت کنید و پاسخ، مسئول و وضعیت آن را ببینید.',
  cases:'ورودی، نتیجه، مستندات و تصمیم بررسی مستقل عملیات را دنبال کنید.',
  journal:'گردش بدهکار و بستانکار، اسناد مالی و ردپای تغییرات را ببینید.',
  simulation:'اثر پرداخت و جریان‌های مورد انتظار را روی بودجه و کف نقد محاسبه کنید.',
  guide:'مراحل اجرای سناریوهای نمونه را برای تمرین و ارائه دنبال کنید.',
};
const fieldHelp={
  title:'عنوانی کوتاه و قابل جست‌وجو ثبت کنید.',
  order:'سفارش ثبت‌شده‌ای را انتخاب کنید که این سند به آن مربوط است.',
  number:'شماره فاکتور فروشنده را وارد کنید. شماره برای همان فروشنده باید یکتا باشد.',
  amount:'مبلغ را به ریال وارد کنید. ارقام فارسی و جداکننده هزارگان هم پذیرفته می‌شوند.',
  expected:'مجموع وصولی‌هایی که انتظار دارید در بازه تصمیم دریافت شوند.',
  outgoing:'خروجی‌های نقدی دیگری که هنوز جزو تعهدات تاییدشده نیستند.',
  due:'آخرین تاریخ تحویل یا پرداخت طبق سند مبنا.',
  issued:'تاریخ ثبت‌شده روی سند مبنا. سررسید باید در همین تاریخ یا بعد از آن باشد.',
  period:'تاریخ مرجع دوره گزارش، مثلا روز اول ماه مربوط.',
  paymentDate:'تاریخ ثبت‌شده روی رسید یا سند پرداخت؛ در صورت خالی بودن، امروز ثبت می‌شود.',
  reference:'شناسه داخلی یا شماره رسید را برای پیدا کردن سند وارد کنید.',
  center:'واحد سازمانی مسئول این هزینه یا فرایند را انتخاب کنید.',
  note:'فرض‌ها، دلیل تغییر یا اطلاعات لازم برای بررسی بعدی را بنویسید.',
  message:'مسئله و اطلاعاتی را بنویسید که مسئول پیگیری برای پاسخ نیاز دارد.',
  vendor:'فروشنده‌ای را انتخاب کنید که سفارش به نام او صادر می‌شود.',
  customer:'مشتری‌ای را انتخاب کنید که صورتحساب در حساب دریافتنی او ثبت می‌شود.',
  account:'تجهیزات سرمایه‌ای را در دارایی ثابت و اقلام مصرفی را در هزینه خرید ثبت کنید.',
  method:'روش ثبت‌شده روی رسید ماک را انتخاب کنید.',
  priority:'فوری برای مورد مسدودکننده، بالا برای محدودیت زمانی و عادی برای سایر موارد.',
  topic:'موضوعی را انتخاب کنید که برای دسته‌بندی پیگیری مناسب‌تر است.',
  assignee:'کاربر داخلی مسئول مرحله بعدی تیکت را انتخاب کنید.',
  status:'نتیجه بررسی را انتخاب و دلیل تصمیم را ثبت کنید.',
  itemName:'شرح کالا یا خدمت را مطابق سند مبنا وارد کنید.',
  itemUnit:'واحد شمارش یا خدمت این ردیف را انتخاب کنید.',
  itemQuantity:'تعداد واحدها در این ردیف. مقدار باید عدد صحیح مثبت باشد.',
  itemRate:'بهای یک واحد پیش از تخفیف و مالیات، به ریال.',
  itemDiscount:'درصد تخفیف همین ردیف از صفر تا صد.',
  itemTax:'درصد آزمایشی مالیات بر مبلغ پس از تخفیف، از صفر تا صد.',
};
const panelHelp={
  'جریان نقد ماهانه':'روی ستون‌های هر ماه مکث کنید تا مبلغ دقیق ورود و خروج نقد نمایش داده شود.',
  'اقدامات در انتظار':'شمارنده‌ها را از وضعیت فعلی رکوردها می‌خواند. هر ردیف به صفحه عمل مربوط باز می‌شود.',
  'فعالیت‌های اخیر':'آخرین فاکتورها، تیکت‌ها و پرونده‌های قابل دسترس را با وضعیت فعلی نشان می‌دهد.',
  'تطبیق سفارش، رسید و فاکتور':'مبلغ سفارش، تحویل تجمعی و صورتحساب باید برابر باشند تا فاکتور به تایید برسد.',
  'ثبت سفارش خرید':'فروشنده، حساب، مرکز هزینه و مبلغ یا ریز اقلام را ثبت کنید. دریافت کالا در مرحله بعد ثبت می‌شود.',
  'ثبت فاکتور خرید':'شماره و سفارش را ثبت کنید. در صورت مغایرت مبلغ، یک تیکت پیگیری ساخته می‌شود.',
  'صورتحساب‌ها':'صورتحساب را برای دیدن مبلغ اولیه، سررسید و مانده قابل وصول باز کنید.',
  'تراز آزمایشی':'جمع گردش و مانده بدهکار و بستانکار را به تفکیک حساب نشان می‌دهد.',
  'اسناد حسابداری':'ردیف‌های حسابداری با شماره سند، مرجع، حساب بدهکار و بستانکار دیده می‌شوند.',
  'ردپای عملیات':'رویدادها، کاربر اجراکننده و مرجع رکورد ثبت‌شده برای بررسی بعدی در دسترس‌اند.',
  'ورودی عملیات':'مقادیر نمونه را ویرایش کنید و محاسبه را اجرا کنید. ثبت پرونده ورودی‌ها و نتیجه را نگه می‌دارد.',
  'خروجی محاسبه':'نتیجه بر اساس فرمول همین فرایند محاسبه می‌شود.',
  'اثر تصمیم':'بودجه و نقدینگی را قبل و بعد از مبلغ تصمیم نشان می‌دهد. شبیه‌سازی، سند مالی ایجاد نمی‌کند.',
};
let roles, taxonomy, state, session, view='', detail='', result=null, busy=false;
let menuOpen=false, toastTimer;
let helpAnchor, helpTimer;

const esc=value=>faText(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const isFinance=()=>finance.includes(state.role);
const has=(...allowed)=>allowed.includes(state.role);
const actor=role=>role==='system'?'سامانه':roles[role]?.name??role;
const money=value=>`${num.format(value)} <small>ریال</small>`;
const cashText=value=>`${num.format(value)} ریال`;
const code=value=>`<bdi class="code">${esc(value)}</bdi>`;
const date=value=>calendar.format(new Date(value.length===10 ? value+'T12:00:00Z' : value));
const icon=name=>`<span class="glyph icon-${name}" aria-hidden="true"></span>`;
const pill=value=>`<span class="pill ${esc(value)}">${esc(textStatus[value]??value)}</span>`;
const hint=text=>text?` data-help="${esc(text)}"`:'';
const help=(title,text)=>`<button type="button" class="help-button" aria-label="راهنمای ${esc(title.replace(/<[^>]*>/g,''))}"${hint(text)}>؟</button>`;
const link=(page,label,cls='button secondary',id='',tip='')=>`<a class="${cls}" href="#${page}${id?'/'+encodeURIComponent(id):''}"${hint(tip)}>${label}</a>`;
const button=(label,cls='button primary')=>`<button class="${cls}" type="submit"${hint(`برای اجرای «${label}» کلیک کنید. ورودی‌ها پیش از ثبت کنترل می‌شوند.`)}>${label}</button>`;
const empty=(text,extra='')=>`<div class="empty"><p>${text}</p>${extra}</div>`;
const field=(label,name,options={})=>{
  const {type='text',value='',min,max,step,maxlength,required=true,tip}=options;
  const numeric=type==='number';
  return `<label class="field"${hint(tip??fieldHelp[name]??label)}><span>${label}${required?'':' <small>اختیاری</small>'}</span>
    <input aria-label="${esc(label)}" name="${name}" type="${numeric?'text':type}" value="${esc(value)}"
    ${numeric?`inputmode="${step==='any'?'decimal':'numeric'}" data-numeric data-min="${min??0}" data-max="${max??1e12}" data-whole="${step!=='any'}"`:''}
    ${maxlength?`maxlength="${maxlength}"`:''} ${required?'required':''}></label>`;
};
const amountField=(label,name,value='',required=true)=>field(label,name,{type:'number',min:0,max:1e12,value,required});
const textarea=(label,name,required=true)=>`<label class="field stretch"${hint(fieldHelp[name])}><span>${label}${required?'':' <small>اختیاری</small>'}</span>
  <textarea aria-label="${esc(label)}" name="${name}" maxlength="1200" rows="3" ${required?'required':''}></textarea></label>`;
const select=(label,name,options,tip=fieldHelp[name])=>`<label class="field"${hint(tip)}><span>${label}</span><select aria-label="${esc(label)}" name="${name}">
  ${options.map(([value,text])=>`<option value="${esc(value)}">${esc(text)}</option>`).join('')}</select></label>`;
const form=(action,body,id='')=>`<form class="form" data-command="${action}" data-id="${esc(id)}">${body}</form>`;
const panel=(title,body,aside='',tip='')=>`<section class="panel"><div class="panel-head"><div class="heading-with-help"><h2>${title}</h2>
  ${help(title,tip||panelHelp[title]||sectionHelp[view])}</div>${aside}</div>${body}</section>`;
const groupNames=groups.map(([name])=>name);

function table(headers,rows) {
  if (!rows.length) return empty('رکوردی برای نمایش وجود ندارد.');
  return `<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(row=>`<tr>${row.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function filterTable(id,headers,rows,description='عنوان، شناسه یا نام طرف حساب') {
  const search=`<label class="field"${hint('فهرست را با بخشی از شرح، شناسه یا وضعیت محدود کنید.')}><span>جست‌وجو در فهرست</span>
    <input type="search" data-filter="${id}" placeholder="${description}"></label>`;
  return `<div class="filter-tools">${search}<span id="${id}-count" role="status">${num.format(rows.length)} ردیف</span></div>
    <div id="${id}">${table(headers,rows)}</div>`;
}

const centers=()=>[['','بدون مرکز مشخص'],...state.centers.map(name=>[name,name])];
const paymentChoices=[['transfer','انتقال بانکی'],['cash','نقدی'],['card','کارت']];
const paymentNames=Object.fromEntries(paymentChoices);
const priorityNames={normal:'عادی',high:'بالا',urgent:'فوری'};
const roleParty=(kind,id)=>state.counterparties[kind][id]??actor(id);
function groupFields(label,body,tip) {
  return `<details class="form-details stretch"><summary${hint(tip)}>${label}</summary><div class="form-fields">${body}</div></details>`;
}
function documentDetails(includeDue=true) {
  return groupFields('تاریخ‌ها و اطلاعات تکمیلی',`${field('تاریخ صدور (میلادی)','issued',{type:'date',required:false})}
    ${includeDue?field('سررسید (میلادی)','due',{type:'date',required:false}):''}${select('مرکز هزینه','center',centers())}
    ${field('مرجع داخلی','reference',{maxlength:60,required:false})}${textarea('یادداشت','note',false)}`,
  'تاریخ سند، مرکز هزینه، مرجع و یادداشت را به همین پرونده پیوند دهید.');
}
function paymentDetails(requiredReference=false) {
  return groupFields('تاریخ و مشخصات پرداخت',`${field('تاریخ پرداخت (میلادی)','paymentDate',{type:'date',required:false})}
    ${select('روش پرداخت','method',paymentChoices)}
    ${requiredReference?'':field('شناسه رسید پرداخت ماک','reference',{maxlength:60,required:false})}
    ${textarea('یادداشت پرداخت','note',false)}`,'روش، تاریخ و مرجع بانکی آزمایشی را ثبت کنید.');
}
function lineRow(item={}) {
  return `<div class="line-row" data-line>
    ${field('شرح کالا یا خدمت','itemName',{maxlength:100,value:item.name})}
    ${select('واحد','itemUnit',[item.unit??lineUnits[0],...lineUnits.filter(x=>x!==(item.unit??lineUnits[0]))].map(x=>[x,x]))}
    ${field('تعداد','itemQuantity',{type:'number',min:1,max:1e6,value:item.quantity??1})}
    ${amountField('بهای واحد به ریال','itemRate',item.rate)}
    ${field('درصد تخفیف','itemDiscount',{type:'number',max:100,value:item.discountRate??0})}
    ${field('درصد مالیات نمونه','itemTax',{type:'number',max:100,value:item.taxRate??0})}
    <button class="button secondary line-remove" type="button" data-remove-line${hint('این ردیف را از جمع سند کنار بگذارید.')}>حذف ردیف</button>
  </div>`;
}
function documentEntry(document) {
  const lines=document?.lines??[];
  return groupFields('ریز اقلام، تخفیف و مالیات',`<div class="line-editor stretch">
    <p>با ثبت ریز اقلام، مبلغ از جمع ردیف‌ها به دست می‌آید. مبلغ را می‌توانید خالی بگذارید.</p>
    <div data-lines>${lines.map(lineRow).join('')}</div>
    <div class="line-toolbar"><button class="button secondary" type="button" data-add-line${hint('برای افزودن کالا یا خدمت دیگر یک ردیف اضافه کنید.')}>افزودن ردیف کالا یا خدمت</button>
    <output data-doc-total aria-live="polite">${lines.length?`جمع ${money(document.total)}`:'هنوز ردیفی ثبت نشده است.'}</output></div>
  </div>`,'با ثبت تعداد، قیمت واحد، تخفیف و مالیات آزمایشی، جمع سند به‌روز می‌شود.');
}
function documentTable(document) {
  if (!document?.lines?.length) return '';
  return panel('ریز اقلام ثبت‌شده',table(['شرح','واحد / تعداد','بهای واحد','تخفیف','مالیات','جمع ردیف'],document.lines.map(row=>[
    esc(row.name),`${num.format(row.quantity)} ${esc(row.unit)}`,money(row.rate),money(row.discount),money(row.tax),money(row.total),
  ])),`<span class="subtle">جمع سند ${money(document.total)}</span>`,'مبلغ نهایی هر ردیف برابر است با بهای واحد ضربدر تعداد، پس از تخفیف و مالیات.');
}
function metadata(record,extra=[]) {
  const rows=[...extra,['تاریخ صدور',record.issued?date(record.issued):''],['سررسید',record.due?date(record.due):''],
    ['مرکز هزینه',esc(record.center)],['مرجع داخلی',record.reference?code(record.reference):''],
    ['دوره',record.period?date(record.period):''],['یادداشت',esc(record.note)],['توضیح اصلاح',esc(record.correctionNote)]]
    .filter(([,value])=>value);
  return rows.length?panel('اطلاعات سند',`<dl class="record-details">${rows.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`):'';
}

function title(label,description='',action='') {
  return `<header class="page-title"><div><div class="heading-with-help"><h1>${label}</h1>${help(label,sectionHelp[view])}</div>${description?`<p>${description}</p>`:''}</div>${action}</header>`;
}

async function api(path,body) {
  const headers={};
  if (session) headers.Authorization='Bearer '+session;
  if (body) headers['Content-Type']='application/json';
  const response=await fetch(path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined});
  const payload=await response.json();
  if (response.status===401 && path!=='/api/session') showLogin();
  if (!response.ok) throw new Error(payload.error??'دریافت اطلاعات ناموفق بود.');
  return payload;
}

let backDepth=0, navigationId;

function enter(initial) {
  navigationId=(!initial.session && sessionStorage.getItem('tarazara-navigation')) || crypto.randomUUID();
  sessionStorage.setItem('tarazara-navigation',navigationId);
  roles=initial.actors;
  state=initial;
  session=initial.session??session;
  sessionStorage.setItem('tarazara-session',session);
  route(true);
}

function showLogin() {
  backDepth=0;
  sessionStorage.removeItem('tarazara-navigation');
  hideHelp();
  toast.hidden=true;
  state=roles=session=result=null;
  view=detail='';
  sessionStorage.removeItem('tarazara-session');
  app.innerHTML=`<main class="login-page"><section class="login-card">
    <header><img src="/logo.svg" width="62" height="62" alt=""><div><strong>ترازآرا</strong></div></header>
    <h1>ورود به حساب کاربری</h1>
    <form id="login">
      <label class="field">نام کاربری<input dir="ltr" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="64"></label>
      <label class="field">رمز عبور<input dir="ltr" name="password" type="password" autocomplete="current-password" maxlength="128" required></label>
      <p role="alert" class="negative" id="login-error"></p>
      <button type="submit" class="button primary">ورود</button>
    </form><footer class="designer-credit">طراح برنامه <strong>بهار موسائی شیرمحمد</strong></footer></section></main>`;
  const login=document.querySelector('#login');
  login.addEventListener('submit',async event=>{
    event.preventDefault();
    const submit=login.querySelector('button');
    if (submit.disabled) return;
    submit.disabled=true;
    try {
      enter(await api('/api/session',Object.fromEntries(new FormData(login))));
    } catch (error) {
      login.querySelector('#login-error').textContent=error.message;
      login.elements.password.select();
    } finally { submit.disabled=false; }
  });
}

function navigation() {
  return links.filter(([id])=>{
    if (['workflow'].includes(id)) return isFinance()||has('supplier');
    if (['receivables'].includes(id)) return isFinance()||has('customer');
    if (['journal','simulation'].includes(id)) return isFinance();
    if (['modules','map'].includes(id)) return isFinance()||has('employee');
    if (id==='cases') return isFinance()||has('employee');
    return true;
  });
}

function route(force=false) {
  const marker=history.state;
  if (marker?.tarazaraNavigation===navigationId) backDepth=marker.backDepth;
  else {
    backDepth=view ? backDepth+1 : 0;
    history.replaceState({tarazaraNavigation:navigationId,backDepth},'');
  }
  const [next,id]=location.hash.slice(1).split('/');
  const pages=navigation();
  const page=pages.some(([key])=>key===next) ? next : 'dashboard';
  let sub='';
  try { sub=decodeURIComponent(id??''); } catch { /* malformed hash */ }
  if (view!==page || detail!==sub || force===true) {
    view=page;
    detail=sub;
    result=null;
    menuOpen=false;
    render();
    window.scrollTo(0,0);
  }
}

function shell(content) {
  const pages=navigation();
  const navPart=items=>items.map(([id,label,symbol])=>`<a class="nav-link" href="#${id}" ${view===id?'aria-current="page"':''}${hint(sectionHelp[id])}>${icon(symbol)}${label}</a>`).join('');
  const current=pages.find(([id])=>id===view)?.[1];
  return `<aside id="sidebar" class="sidebar ${menuOpen?'is-open':''}" aria-label="ناوبری سامانه">
    <a class="brand" href="#dashboard"><img src="/logo.svg" width="45" height="45" alt=""><span><strong>ترازآرا</strong><small>میز کار مالی</small></span></a>
    <nav><p>فضای کاری</p>${navPart(pages.filter(([id])=>['dashboard','modules','map'].includes(id)))}
    <p>عملیات</p>${navPart(pages.filter(([id])=>['workflow','receivables','tickets','cases','journal','simulation'].includes(id)))}
    <p>پشتیبانی</p>${navPart(pages.filter(([id])=>id==='guide'))}</nav>
    <div class="sidebar-foot"><span class="signal" aria-hidden="true"></span> داده آزمایشی <bdi>PCF 8.0</bdi></div>
  </aside>
  <div class="workspace">
    <header class="topbar"><div class="breadcrumb"><button id="menu" class="button secondary menu-button" type="button" aria-controls="sidebar" aria-expanded="${menuOpen}">منو</button>
      <button id="go-back" class="button secondary back-button" type="button" ${!backDepth && view==='dashboard'?'disabled':''}>بازگشت</button>
      <span>${isFinance()||has('employee')?'فضای داخلی':'پرتال بیرونی'}</span><span aria-hidden="true">/</span><strong>${current}</strong></div>
      <div class="profile"><span class="avatar" aria-hidden="true">${esc(state.actor.name[0])}</span><span class="profile-label"><strong>${esc(state.actor.name)}</strong>
      <small>${esc(state.actor.role)}</small></span><button class="button secondary" id="logout" type="button" data-help="برای ورود با حساب دیگر ابتدا خارج شوید.">خروج</button></div>
    </header>
    <main id="content" class="content" tabindex="-1">${content}</main>
    <footer class="designer-credit workspace-credit">طراح برنامه <strong>بهار موسائی شیرمحمد</strong></footer>
  </div>`;
}

function metric(label,value,hint) {
  return `<article class="metric" data-help="${esc(hint)}"><div class="heading-with-help"><h2>${label}</h2>${help(label,hint)}</div>
  <strong>${money(value)}</strong><small>${hint}</small></article>`;
}

function chart() {
  const record=state.dashboard.history;
  const max=6000000;
  return panel('جریان نقد ماهانه',`<div class="chart-meta">
    <span>میلیون ریال · داده تاریخی ماک</span>
    <div class="chart-legend"><span>ورودی نقد</span><span>خروجی نقد</span></div>
    </div><div class="chart">
    <div class="chart-axis" aria-hidden="true">${[6,4.5,3,1.5,0].map(x=>`<span>${num.format(x)}</span>`).join('')}</div>
    <div class="chart-body" aria-label="جریان نقد بر حسب میلیون ریال">
      <div class="gridlines" aria-hidden="true"></div>
      ${record.map(item=>`<div class="chart-group"><div class="bar-pair" tabindex="0"
        aria-label="${item.name}، ورودی ${cashText(item.inflow)}، خروجی ${cashText(item.outflow)}">
        <div class="bar inflow" style="--height:${item.inflow/max*100}%"></div>
        <div class="bar outflow" style="--height:${item.outflow/max*100}%"></div>
        <div class="chart-tooltip">${item.name}<br>ورودی ${cashText(item.inflow)}<br>خروجی ${cashText(item.outflow)}</div>
      </div><span>${item.name}</span></div>`).join('')}
    </div></div>`, '<span class="subtle">تیر تا آذر</span>');
}

function dashboard() {
  if (!isFinance()) return portal();
  const d=state.dashboard;
  const activity=[
    ...state.invoices.map(row=>[row.created,esc(row.number),'فاکتور خرید',row.status,'workflow',row.id]),
    ...state.tickets.map(row=>[row.created,esc(row.title),'تیکت',row.status,'tickets',row.id]),
    ...state.cases.map(row=>[row.created,esc(row.title),'پرونده فرایند',row.status,'cases',row.id]),
  ].sort((a,b)=>b[0].localeCompare(a[0])).slice(0,5);
  return `${title('داشبورد مالی','گروه تولیدی آفتاب',link('simulation','شبیه‌سازی تصمیم','button primary'))}
  <section class="metrics" aria-label="مانده‌های مالی">
    ${metric('موجودی نقد',d.cash,'مانده از دفتر کل')}
    ${metric('بودجه در دسترس',d.budgetRemaining,`از ${cashText(d.budget)} بودجه مصوب`)}
    ${metric('مطالبات باز',d.outstanding,'صورتحساب‌های وصول‌نشده')}
    ${metric('تعهدات پرداخت',d.commitments,'فاکتورهای پرداخت‌نشده')}
  </section>
  <div class="dashboard-grid">${chart()}${panel('اقدامات در انتظار',`<div class="queue">
    ${link('workflow',`<span class="queue-icon">${icon('receipt')}</span><span><b>فاکتورهای آماده بررسی</b><small>گردش تأیید خرید</small></span><strong>${num.format(d.pending)}</strong>`,'queue-row')}
    ${link('tickets',`<span class="queue-icon amber">${icon('ticket')}</span><span><b>تیکت‌های باز</b><small>مغایرت و پیگیری</small></span><strong>${num.format(d.openTickets)}</strong>`,'queue-row')}
    ${link('cases',`<span class="queue-icon">${icon('box')}</span><span><b>پرونده‌های آماده بررسی</b><small>بازبینی مستقل فرایند</small></span><strong>${num.format(state.cases.filter(x=>x.status==='review').length)}</strong>`,'queue-row')}
    </div>`)}</div>
  ${panel('فعالیت‌های اخیر',table(['عنوان','نوع','تاریخ','وضعیت'],activity.map(([at,name,type,status,page,id])=>[
    link(page,name,'text-link',id),type,date(at),pill(status)])),link('guide','راهنمای سناریو','text-link'))}`;
}

function portal() {
  const text=has('supplier')?'صورت‌حساب‌های ثبت‌شده، مغایرت‌ها و وضعیت پرداخت‌های شما':
    has('customer')?'صورت‌حساب‌ها، مانده مطالبات و پیگیری درخواست‌های شما':'ثبت کارکرد، درخواست هزینه و پیگیری پرونده‌های شما';
  const mainLink=has('supplier')?link('workflow','فاکتورهای من','button primary'):
    has('customer')?link('receivables','صورتحساب‌های من','button primary'):link('modules','ثبت کارکرد یا هزینه','button primary');
  return `${title(`پرتال ${esc(state.actor.role)}`,text,mainLink)}
    ${panel('پیگیری‌های شما',table(['کد','عنوان','وضعیت'],state.tickets.map(t=>[link('tickets',code(t.id),'text-link',t.id),esc(t.title),pill(t.status)])),
    link('tickets','ثبت تیکت','text-link'))}`;
}

function modules() {
  if (detail && processes[detail] && Object.hasOwn(processes,detail)) return processForm(detail);
  const index=Number(detail.split('.')[1]);
  if (detail && groups[index-1]) {
    const [name,,summary]=groups[index-1];
    return `${title(name,summary,link('modules','همه ماژول‌ها'))}<div class="module-grid">${Object.values(processes)
      .filter(x=>x.code.startsWith(`9.${index}.`)&&(isFinance()||['9.5.1','9.6.2'].includes(x.code)))
      .map(x=>link('modules',`<span class="module-code">${code(x.code)}</span><span><strong>${x.title}</strong><span class="module-summary">${x.rule}</span></span><span class="module-more" aria-hidden="true">←</span>`,'module',x.code,x.rule)).join('')}</div>`;
  }
  return `${title('ماژول‌های مالی','فرایندهای اجرایی مدیریت منابع مالی · APQC PCF 8.0',link('map','نقشه کامل فرایندها'))}
    <div class="module-grid">${groups.map(([name,symbol,summary],i)=>({name,symbol,summary,i})).filter(({i})=>isFinance()||[4,5].includes(i))
      .map(({name,symbol,summary,i})=>link('modules',`<span class="module-top">${icon(symbol)}${code('9.'+(i+1))}</span><span><strong>${name}</strong><span class="module-summary">${summary}</span></span><span class="module-more" aria-hidden="true">←</span>`,'module','9.'+(i+1),summary)).join('')}</div>`;
}

function processForm(id) {
  if (!isFinance()&&!['9.5.1','9.6.2'].includes(id)) return empty('این فرایند برای نقش جاری در دسترس نیست.');
  const task=processes[id];
  const related=taxonomy.filter(row=>row.code.startsWith(id+'.'));
  const fields=task.fields.map(([label,sample,type],i)=>type==='flag'
    ?select(label,`arg${i}`,sample?[[1,'بله'],[0,'خیر']]:[[0,'خیر'],[1,'بله']],`${label}؟ بله یا خیر را بر اساس وضعیت پرونده انتخاب کنید.`)
    :field(label,`arg${i}`,{type:'number',value:sample,min:task.positive.includes(i)?1:0,max:type==='rate'?100:1e12,
      step:type==='rate'?'any':1,tip:`${label} · ${type==='rate'?'درصد از صفر تا صد':type==='money'?'به ریال':'به واحد شمارش'} · ${task.rule}`})).join('');
  const input=form('calculate',`${fields}${field('عنوان پرونده','title',{value:task.title,maxlength:160})}
    ${groupFields('اطلاعات پرونده',`${select('مرکز هزینه','center',centers())}${field('تاریخ مرجع دوره (میلادی)','period',{type:'date',required:false})}
      ${field('مرجع داخلی','reference',{maxlength:60,required:false})}${textarea('یادداشت پرونده','note',false)}`,
      'این اطلاعات همراه با نتیجه و ورودی‌ها در پرونده ثبت می‌شوند.')}
    <div class="actions">${button('محاسبه')}<button class="button secondary" type="submit" value="case-create">محاسبه و ثبت پرونده</button></div>`,id);
  const operational={'9.6.1':['workflow','گردش خرید و پرداخت'],'9.2.2':['receivables','صدور و وصول صورتحساب'],
    '9.2.3':['receivables','دفتر مطالبات'],'9.3.2':['journal','دفتر کل و تراز آزمایشی'],'9.7.2':['simulation','شبیه‌سازی مانده نقد']};
  const relatedLink=operational[id]&&isFinance()?link(...operational[id]):'';
  return `${title(task.title,`کد فرایند ${id} · ${task.rule}`,link('modules','بازگشت به ماژول','button secondary',id.split('.').slice(0,2).join('.')))}
    <div class="two-col">${panel('ورودی عملیات',input,relatedLink)}${panel('خروجی محاسبه','<div id="result" class="result" aria-live="polite">ورودی‌ها را بررسی کنید و محاسبه را اجرا کنید.</div>')}</div>
    ${related.length?panel('فعالیت‌ها و وظایف APQC',table(['کد','شناسه','عنوان مرجع'],related.map(row=>[code(row.code),code(row.id),`<span lang="en" dir="ltr">${esc(row.title)}</span>`]))):''}`;
}

function showMap(query='') {
  const q=normalizeDigits(faText(query).trim().toLowerCase());
  const label=row=>row.code==='9.0'?'مدیریت منابع مالی':processes[row.code]?.title??
    (row.code.split('.').length===2?groupNames[Number(row.code.split('.')[1])-1]:'');
  const rows=taxonomy.filter(row=>q==='*'||(q?`${row.code} ${row.id} ${row.title} ${label(row)}`.toLowerCase().includes(q):row.code.split('.').length<=3));
  const resultRows=rows.map(row=>{
    const name=label(row);
    const depth=row.code==='9.0'?1:row.code.split('.').length;
    const action=isFinance()&&processes[row.code]?link('modules','اجرای فرایند','text-link',row.code):'';
    return [code(row.code),code(row.id),`<span class="depth-${depth}">${name?`<b>${esc(name)}</b> · `:''}<span lang="en" dir="ltr">${esc(row.title)}</span></span>`,num.format(depth),action];
  });
  return `<p class="map-count" aria-live="polite">${num.format(rows.length)} ردیف${q?' مطابق جست‌وجو':' در سه سطح نخست'}</p>${table(['کد APQC','شناسه','عنوان','سطح','عملیات'],resultRows)}`;
}

function mapView() {
  return `${title('نقشه فرایندهای APQC','فصل ۹ · مدیریت منابع مالی · صفحات ۲۶ تا ۲۹ نسخه ۸.۰')}
    ${panel('طبقه‌بندی مدیریت مالی',`<div class="search-wrap"><label class="field"${hint(sectionHelp.map)}><span>جست‌وجو در همه سطوح</span><input id="map-search" type="search" placeholder="مثلا 9.7.5.3.2، خزانه یا 19580"></label><button type="button" class="button secondary" id="show-all-map"${hint('نمایش همه ۲۷۱ گره فصل ۹ در یک فهرست.')}>همه سطوح</button></div>
    <div id="map-results">${showMap()}</div>`,'<span class="subtle">۱۱ گروه · ۴۷ فرایند · ۲۱۲ فعالیت و وظیفه</span>')}`;
}

function purchaseOrder(order) {
  const invoice=state.invoices.find(x=>x.order===order.id);
  return `${title(esc(order.title),`سفارش ${order.id}`,link('workflow','بازگشت به خرید و پرداخت'))}
    ${panel('وضعیت سفارش',`<div class="summary-list"><div><span>مبلغ سفارش</span><strong>${money(order.total)}</strong></div>
      <div><span>مبلغ تحویل تجمعی</span><strong>${money(order.received)}</strong></div>
      <div><span>مانده تحویل</span><strong>${money(order.total-order.received)}</strong></div></div>
      ${invoice?`<p class="panel-text">${link('workflow','مشاهده فاکتور این سفارش','text-link',invoice.id)}</p>`:''}`)}
    ${metadata(order,[['فروشنده',esc(roleParty('suppliers',order.vendor))],['حساب خرید',esc(order.account)]])}
    ${documentTable(order.document)}
    ${order.receipts?.length?panel('رسیدهای تحویل',table(['مبلغ تجمعی','تاریخ','مرجع','یادداشت'],order.receipts.map(row=>[
      money(row.received),date(row.date),code(row.reference),esc(row.note),
    ]))):''}`;
}

function purchase() {
  const row=state.invoices.find(x=>x.id===detail);
  if (detail && !row) {
    const order=state.orders.find(x=>x.id===detail);
    return order?purchaseOrder(order):missing('workflow');
  }
  if (row) {
    const order=state.orders.find(x=>x.id===row.order);
    const ticket=state.tickets.find(x=>x.link===row.id);
    let actions='';
    if (row.status==='mismatch'&&has('accountant','supplier')) actions=form('invoice-correct',`${amountField('مبلغ صحیح فاکتور','amount',order.total,false)}
      ${documentEntry()}${textarea('دلیل اصلاح','note',false)}${button('ثبت اصلاح و تطبیق مجدد')}`,row.id);
    if (row.status==='review'&&has('manager')) actions=form('invoice-approve',`<p class="stretch">بودجه و کف نقد در لحظه تأیید کنترل می‌شوند. تأیید، سند تعهد را به دفتر کل می‌فرستد.</p>${button('تأیید فاکتور')}`,row.id);
    if (row.status==='approved'&&has('treasury')) actions=form('invoice-pay',`<p class="stretch">با ثبت این پرداخت آزمایشی، سند تسویه و مانده وجه نقد به‌روزرسانی می‌شود.</p>${paymentDetails()}${button('ثبت پرداخت ماک')}`,row.id);
    return `${title(`فاکتور ${esc(row.number)}`,`پرونده خرید ${row.id}`,link('workflow','بازگشت به فاکتورها'))}
      ${panel('تطبیق سفارش، رسید و فاکتور',`<div class="summary-list">
        <div><span>${link('workflow',`سفارش ${code(order.id)}`,'text-link',order.id,'مبلغ، ریز اقلام و رسیدهای سفارش را باز کنید.')}</span><strong>${money(order.total)}</strong></div>
        <div><span>مبلغ تحویل ثبت‌شده</span><strong>${money(order.received)}</strong></div>
        <div><span>مبلغ فاکتور</span><strong>${money(row.amount)}</strong></div></div>
        <ol class="timeline">${['ثبت و تطبیق','تأیید مدیر','پرداخت خزانه','سند تسویه'].map((step,i)=>`<li class="${i===0||i===1&&['approved','paid'].includes(row.status)||i>=2&&row.status==='paid'?'reached':''}">${step}</li>`).join('')}</ol>
        ${actions}`,pill(row.status))}
      ${metadata(row,[['فروشنده',esc(roleParty('suppliers',row.vendor))],
        ...(row.payment?[['روش تسویه',esc(paymentNames[row.payment.method])],['مرجع تسویه',code(row.payment.reference)],
          ['تاریخ پرداخت',date(row.payment.date)],['یادداشت پرداخت',esc(row.payment.note)]]:[])])}
      ${documentTable(row.document)}
      ${ticket?panel('تیکت مرتبط',`<p class="panel-text">${link('tickets',esc(ticket.title),'text-link',ticket.id)} ${pill(ticket.status)}</p>`):''}`;
  }
  const ordering=has('accountant')?panel('ثبت سفارش خرید',form('order-create',`
    ${field('شرح سفارش','title',{maxlength:160})}${select('فروشنده','vendor',Object.entries(state.counterparties.suppliers))}
    ${select('حساب خرید','account',[['هزینه خرید','هزینه خرید'],['دارایی ثابت','دارایی ثابت']])}
    ${amountField('مبلغ کل سفارش به ریال','amount','',false)}${documentDetails()}${documentEntry()}${button('ثبت سفارش خرید')}`)):'';
  const unused=state.orders.filter(order=>!state.invoices.some(x=>x.order===order.id));
  const create=has('supplier','accountant')&&unused.length ? panel('ثبت فاکتور خرید',form('invoice-create',`
    ${select('سفارش خرید','order',unused.map(order=>[order.id,`${order.title} · ${order.id} · ${cashText(order.total)}`]))}
    ${field('شماره فاکتور','number',{maxlength:36})}${amountField('مبلغ فاکتور به ریال','amount','',false)}
    ${documentDetails()}${documentEntry()}${button('ثبت فاکتور')}`)):'';
  const pendingReceipts=state.orders.filter(order=>order.received<order.total);
  const receiving=has('accountant')&&pendingReceipts.length ? form('order-receive',`
    ${select('سفارش دارای تحویل ناقص','order',pendingReceipts.map(order=>[order.id,`${order.title} · ${order.id}`]))}
    ${amountField('مبلغ تجمعی رسید به ریال','amount')}${field('تاریخ تحویل (میلادی)','paymentDate',{type:'date',required:false})}
    ${field('شماره رسید انبار','reference',{maxlength:60,required:false})}
    ${textarea('یادداشت تحویل','note',false)}${button('ثبت رسید ماک','button secondary')}`):'';
  return `${title('خرید و پرداخت','تطبیق سه‌طرفه، تشخیص مغایرت، تأیید و تسویه در یک گردش مشترک')}
    ${ordering}${create}${panel('فاکتورهای خرید',filterTable('purchase-invoices',['فاکتور','سفارش','فروشنده','مبلغ','وضعیت','پرونده'],
    state.invoices.map(x=>[esc(x.number),code(x.order),esc(roleParty('suppliers',x.vendor)),money(x.amount),pill(x.status),link('workflow','باز کردن','text-link',x.id)])))}
    ${panel('سفارش‌ها و رسیدهای ماک',receiving+filterTable('purchase-orders',['سفارش','شرح','فروشنده','مبلغ سفارش','مبلغ رسید'],
      state.orders.map(x=>[link('workflow',code(x.id),'text-link',x.id),esc(x.title),esc(roleParty('suppliers',x.vendor)),money(x.total),money(x.received)])))}`;
}

function receivables() {
  const row=state.receivables.find(x=>x.id===detail);
  if (detail && !row) return missing('receivables');
  if (row) {
    const remaining=row.amount-row.received;
    return `${title(esc(row.title),`صورتحساب ${row.id}`,link('receivables','بازگشت به صورتحساب‌ها'))}
      ${panel('وضعیت صورتحساب',`<div class="summary-list"><div><span>مبلغ</span><strong>${money(row.amount)}</strong></div>
      <div><span>وصول ثبت‌شده</span><strong>${money(row.received)}</strong></div><div><span>مانده</span><strong>${money(remaining)}</strong></div>
      <div><span>تاریخ سررسید</span><strong>${date(row.due)}</strong></div></div>
      ${has('treasury')&&remaining>0?form('receivable-receive',`${amountField('مبلغ دریافت ماک','amount',remaining)}
        ${field('شناسه یکتای رسید بانکی ماک','reference',{maxlength:60})}${paymentDetails(true)}${button('ثبت دریافت ماک')}`,row.id):''}`,remaining?pill('open'):pill('paid'))}
      ${metadata(row,[['مشتری',esc(roleParty('customers',row.customer))]])}${documentTable(row.document)}
      ${row.payments?.length?panel('دریافت‌های ثبت‌شده',table(['مبلغ','روش','تاریخ','مرجع','یادداشت'],row.payments.map(p=>[
        money(p.amount),esc(paymentNames[p.method]),date(p.date),code(p.reference),esc(p.note),
      ]))):''}`;
  }
  const create=has('accountant')?panel('صدور صورتحساب مشتری',form('receivable-create',`${field('شرح صورتحساب','title',{maxlength:160})}
    ${select('مشتری','customer',Object.entries(state.counterparties.customers))}
    ${amountField('مبلغ نهایی به ریال','amount','',false)}${field('سررسید (میلادی)','due',{type:'date'})}
    ${documentDetails(false)}${documentEntry()}${button('صدور صورتحساب')}`)):'';
  return `${title('فروش و وصول','صورتحساب، سررسید و مانده دریافتنی مشتری')}
    ${create}${panel('صورتحساب‌ها',filterTable('sales-documents',['کد','شرح','مشتری','مبلغ','مانده','سررسید','پرونده'],state.receivables.map(x=>[
      code(x.id),esc(x.title),esc(roleParty('customers',x.customer)),money(x.amount),money(x.amount-x.received),date(x.due),link('receivables','باز کردن','text-link',x.id)])))}`;
}

function missing(page) {
  return empty('پرونده موردنظر پیدا نشد یا برای این نقش در دسترس نیست.',link(page,'بازگشت'));
}

function tickets() {
  const ticket=state.tickets.find(x=>x.id===detail);
  if (detail && !ticket) return missing('tickets');
  if (ticket) {
    const canManage=has('manager','accountant','auditor');
    return `${title(esc(ticket.title),`تیکت ${ticket.id} · مسئول: ${roles[ticket.assignee].name}`,link('tickets','بازگشت به تیکت‌ها'))}
      ${panel('گفتگو و پیگیری',`<p class="panel-text ticket-meta">${esc(ticket.topic??'مالی')} · اولویت ${esc(priorityNames[ticket.priority??'normal'])}
      ${ticket.reference?` · مرجع ${code(ticket.reference)}`:''}</p><div class="messages">${ticket.messages.map(message=>`<article><header><b>${esc(actor(message.by))}</b>
      <span>${date(message.at)}</span></header><p>${esc(message.text)}</p></article>`).join('')}</div>
      ${ticket.link?`<p class="panel-text">${link('workflow','مشاهده فاکتور مرتبط','text-link',ticket.link)}</p>`:''}
      ${ticket.status==='open'?form('ticket-reply',`${textarea('پاسخ شما','message')}${button('ارسال پاسخ')}`,ticket.id):''}`,pill(ticket.status))}
      ${ticket.status==='open'&&canManage ? panel('مدیریت تیکت',
      form('ticket-assign',`${select('ارجاع به','assignee',[ticket.assignee,...finance.filter(x=>x!==ticket.assignee)].map(id=>[id,roles[id].role]))}${button('ارجاع','button secondary')}`,ticket.id)+
      (ticket.kind==='general'?form('ticket-close',button('بستن تیکت'),ticket.id):'')):''}`;
  }
  return `${title('تیکت‌ها','ثبت درخواست، پیگیری مغایرت و ارتباط نقش‌های داخلی و بیرونی')}
    ${panel('تیکت‌های قابل دسترس',filterTable('ticket-rows',['شناسه','عنوان','موضوع','اولویت','مسئول','وضعیت','پرونده'],state.tickets.map(x=>[
      code(x.id),esc(x.title),esc(x.topic??'مالی'),esc(priorityNames[x.priority??'normal']),esc(roles[x.assignee].role),
      pill(x.status),link('tickets','باز کردن','text-link',x.id)])))}
    ${panel('ثبت تیکت جدید',form('ticket-create',`${field('عنوان','title',{maxlength:160})}
      ${select('موضوع','topic',['مالی','مغایرت خرید','فاکتور خرید','صورتحساب فروش','حقوق و کارکرد','بازپرداخت هزینه'].map(x=>[x,x]))}
      ${select('اولویت','priority',Object.entries(priorityNames))}${field('مرجع سند','reference',{maxlength:60,required:false})}
      ${textarea('شرح درخواست','message')}${button('ثبت تیکت')}`))}`;
}

function output(value,unit) {
  if(unit==='money') return money(value);
  if(unit==='percent') return `${short.format(value)}٪`;
  if(unit==='count') return num.format(value);
  return esc(value);
}

function cases() {
  const row=state.cases.find(x=>x.id===detail);
  if (detail&&!row) return missing('cases');
  if (row) {
    const task=processes[row.code];
    const inputs=task.fields.map(([label,,kind],i)=>[label,kind==='flag'?(row.inputs[i]?'بله':'خیر'):
      output(row.inputs[i],{money:'money',rate:'percent',count:'count'}[kind])]);
    return `${title(esc(row.title),`پرونده ${row.id} · فرایند ${row.code}`,link('cases','بازگشت به پرونده‌ها'))}
      ${panel('نتیجه و شواهد',`<div class="panel-text"><b>${esc(row.result.label)}</b><p>${output(row.result.value,row.result.unit)}</p>
        <p>${esc(task.rule)}</p><p>ثبت‌کننده: ${esc(actor(row.owner))} · ${date(row.created)}</p>
        ${row.reviewer?`<p>بررسی‌کننده: ${esc(actor(row.reviewer))} · ${esc(row.reviewNote)}</p>`:''}</div>${table(['ورودی','مقدار'],inputs)}`,pill(row.status))}
      ${metadata(row)}
      ${row.status==='review'&&row.owner!==state.role&&has('manager','auditor')?
      panel('بررسی مستقل پرونده',form('case-review',`${select('تصمیم','status',[['approved','تأیید'],['rejected','رد']])}
        ${textarea('توضیح بررسی','note')}${button('ثبت بررسی')}`,row.id)):''}`;
  }
  return `${title('پرونده‌های فرایند','ورودی، نتیجه محاسبه و یادداشت بررسی مستقل',link('modules','انتخاب فرایند'))}
    ${panel('پرونده‌های ثبت‌شده',filterTable('case-rows',['شناسه','فرایند','موضوع','ثبت‌کننده','وضعیت','جزئیات'],state.cases.map(x=>[
      code(x.id),code(x.code),esc(x.title),esc(actor(x.owner)),pill(x.status),link('cases','باز کردن','text-link',x.id)])))}`;
}

function journal() {
  const accounts=new Map();
  for (const row of state.journal) {
    for (const [name,direction] of [[row.debit,0],[row.credit,1]]) {
      if (!accounts.has(name)) accounts.set(name,[0,0]);
      accounts.get(name)[direction]+=row.amount;
    }
  }
  const total=state.journal.reduce((sum,row)=>sum+row.amount,0);
  return `${title('دفتر کل و ردپای مالی','ثبت دوطرفه، تراز آزمایشی و رویدادهای عملیاتی',`<button type="button" class="button primary" id="csv">خروجی CSV</button>`)}
    ${panel('تراز آزمایشی',table(['حساب','گردش بدهکار','گردش بستانکار','مانده بدهکار','مانده بستانکار'],[
      ...[...accounts.entries()].map(([key,[dr,cr]])=>[esc(key),money(dr),money(cr),money(Math.max(0,dr-cr)),money(Math.max(0,cr-dr))]),
      ['<b>جمع گردش</b>',money(total),money(total),'','']]),'<span class="pill resolved">متوازن</span>')}
    ${panel('اسناد حسابداری',filterTable('journal-rows',['سند','مرجع','شرح','حساب بدهکار','حساب بستانکار','مبلغ'],[...state.journal].reverse().map(x=>[
      code(x.id),code(x.ref),esc(x.title),esc(x.debit),esc(x.credit),money(x.amount)])))}
    ${state.audit.length?panel('ردپای عملیات',filterTable('audit-rows',['رویداد','کاربر','مرجع','تاریخ'],[...state.audit].reverse().map(x=>[
      esc(x.action),esc(actor(x.by)),code(x.ref),date(x.at)]))):''}`;
}

function simulation() {
  return `${title('اگر تأیید کنم چه می‌شود؟','بررسی اثر یک تصمیم بر بودجه و کف نقدینگی، پیش از ثبت هر تعهد')}
    <div class="two-col">${panel('ورودی سناریو',form('simulate',`
      ${amountField('مبلغ تصمیم جدید به ریال','amount',2400000)}${amountField('وصول مورد انتظار به ریال','expected',0)}
      ${amountField('سایر خروجی‌های پیش‌بینی‌شده به ریال','outgoing',0)}
      <p class="stretch">تعهدات تاییدشده از قبل در محاسبه هستند. سایر خروجی‌ها را جدا از این تعهدات وارد کنید.</p>
      ${button('اجرای شبیه‌سازی')}`))}
    ${panel('اثر تصمیم','<div id="result" class="result" aria-live="polite">برای مشاهده مقایسه، شبیه‌سازی را اجرا کنید.</div>')}</div>
    ${panel('مبنای محاسبه',`<dl class="formula"><div><dt>بودجه بعد از تصمیم</dt><dd>بودجه مصوب − خرید قطعی − تعهد پرداخت − مبلغ تصمیم</dd></div>
    <div><dt>نقدینگی بعد از تصمیم</dt><dd>وجه نقد − تعهد پرداخت + وصول مورد انتظار − سایر خروجی‌ها − مبلغ تصمیم</dd></div>
    <div><dt>کسری نقدینگی</dt><dd>اختلاف مثبت بین کف نقد و مانده پس از تصمیم</dd></div></dl>`)}`;
}

function guide() {
  return `${title('راهنمای اجرای ترازآرا','سناریوی ارائه با داده‌های ماک گروه تولیدی آفتاب')}
    ${panel('خرید تا ثبت سند',`<ol class="guide-list">
      <li><b>تأمین‌کننده</b><span>از «خرید و پرداخت»، برای سفارش ابزار کنترل کیفیت مبلغ ۱٬۴۰۰٬۰۰۰ ریال و یک شماره فاکتور جدید ثبت کنید.</span></li>
      <li><b>حسابدار</b><span>تیکت مغایرت را باز کنید. مبلغ صحیح ۱٬۳۰۰٬۰۰۰ ریال را در پرونده فاکتور ثبت کنید تا تطبیق دوباره انجام شود.</span></li>
      <li><b>مدیر مالی</b><span>ابتدا اثر مبلغ را در شبیه‌ساز ببینید. فاکتور آماده بررسی را تأیید کنید تا سند تعهد ایجاد شود.</span></li>
      <li><b>کارشناس خزانه</b><span>پرداخت ماک را ثبت کنید. سند تسویه، مانده نقد و وضعیت پرونده به‌روزرسانی می‌شوند.</span></li>
      <li><b>حسابرس داخلی</b><span>اسناد و ردپای عملیات را در دفتر کل بررسی کنید و خروجی CSV بگیرید.</span></li>
    </ol>`)}
    ${panel('تمرین دوم',`<p class="panel-text">حسابدار برای مشتری صورتحساب صادر می‌کند. مشتری از پرتال بیرونی مانده را می‌بیند و می‌تواند تیکت ثبت کند. خزانه با شناسه رسید ماک وصول را ثبت می‌کند. کارمند از میز کار خود کارکرد یا بازپرداخت هزینه را برای بررسی مستقل ثبت می‌کند.</p>`)}
    ${panel('منبع فرایندها',`<p class="panel-text" dir="ltr" lang="en">APQC Process Classification Framework (PCF) — Cross-Industry, Version 8.0, Category 9.0, pp. 26–29.</p>`)}`;
}

const views={dashboard,modules,map:mapView,workflow:purchase,receivables,tickets,cases,journal,simulation,guide};
function render() {
  hideHelp();
  app.innerHTML=faText(shell(views[view]()));
}

function hideHelp() {
  clearTimeout(helpTimer);
  helpAnchor?.querySelector('input,select,textarea')?.removeAttribute('aria-describedby');
  helpAnchor?.removeAttribute('aria-describedby');
  helpAnchor=null;
  tooltip.hidden=true;
}

function positionHelp() {
  if (!helpAnchor || tooltip.hidden) return;
  const anchor=helpAnchor.getBoundingClientRect();
  const width=tooltip.offsetWidth;
  const height=tooltip.offsetHeight;
  const margin=9;
  const ideal=anchor.right-width;
  const left=Math.max(margin,Math.min(innerWidth-width-margin,ideal));
  const below=anchor.bottom+margin;
  const top=below+height<=innerHeight-margin ? below : Math.max(margin,anchor.top-height-margin);
  tooltip.style.left=`${left}px`;
  tooltip.style.top=`${top}px`;
}

function showHelp(anchor,instant=false) {
  if (!anchor?.dataset.help || (helpAnchor===anchor&&!instant)) return;
  hideHelp();
  helpAnchor=anchor;
  helpTimer=setTimeout(()=>{
    if (!anchor.isConnected) return;
    tooltip.textContent=faText(anchor.dataset.help);
    tooltip.hidden=false;
    (anchor.querySelector('input,select,textarea')??anchor).setAttribute('aria-describedby','tooltip');
    positionHelp();
  },instant?0:280);
}

function numericValue(input) {
  if (!input.value.trim()&&!input.required) return undefined;
  const value=localNumber(input.value);
  if (value===null||!Number.isFinite(value)||value<Number(input.dataset.min)||value>Number(input.dataset.max)||
      input.dataset.whole==='true'&&!Number.isSafeInteger(value)) {
    throw new Error(`عدد واردشده برای «${input.getAttribute('aria-label')}» معتبر نیست.`);
  }
  return value;
}

function readLines(container) {
  return [...container.querySelectorAll('[data-line]')].map(row=>{
    const control=name=>row.querySelector(`[name="${name}"]`);
    return {name:control('itemName').value,unit:control('itemUnit').value,
      quantity:numericValue(control('itemQuantity')),rate:numericValue(control('itemRate')),
      discountRate:numericValue(control('itemDiscount')),taxRate:numericValue(control('itemTax'))};
  });
}

function updateLineTotal(editor) {
  const output=editor.querySelector('[data-doc-total]');
  try {
    const preview=invoiceLines(readLines(editor));
    output.innerHTML=preview.lines.length?`جمع ${money(preview.total)} · تخفیف ${money(preview.discount)} · مالیات ${money(preview.tax)}`:
      'هنوز ردیفی ثبت نشده است.';
  } catch {
    output.textContent='برای محاسبه، فیلدهای ردیف را کامل کنید.';
  }
  editor.querySelector('[data-add-line]').disabled=editor.querySelectorAll('[data-line]').length>=12;
}

function formData(target,action) {
  const data=Object.fromEntries(new FormData(target));
  const id=target.dataset.id;
  if (id) data.id=id;
  if (action==='order-receive') data.id=data.order;
  for (const input of target.querySelectorAll('[data-numeric]')) {
    if (input.closest('[data-line]')) continue;
    const value=numericValue(input);
    if (value===undefined) delete data[input.name];
    else data[input.name]=value;
  }
  const editor=target.querySelector('.line-editor');
  if (editor) {
    data.items=readLines(editor);
    editor.querySelectorAll('[name]').forEach(control=>delete data[control.name]);
  }
  if (['calculate','case-create'].includes(action)) {
    data.code=id;
    data.inputs=processes[id].fields.map(([,,kind],i)=>kind==='flag'?data[`arg${i}`]==='1':data[`arg${i}`]);
  }
  return data;
}

function notify(message,isError=false) {
  clearTimeout(toastTimer);
  toast.textContent=message;
  toast.classList.toggle('error',isError);
  toast.hidden=false;
  toastTimer=setTimeout(()=>{toast.hidden=true;},5000);
}

function displayResult() {
  const target=document.querySelector('#result');
  if (!target||!result) return;
  if (view==='simulation') {
    const {budgetBefore,budgetAfter,cashBefore,cashAfter,shortfall,cashFloor}=result;
    target.innerHTML=`${table(['شاخص','پیش از تصمیم','پس از تصمیم'],[['بودجه در دسترس',money(budgetBefore),money(budgetAfter)],
      ['مانده نقد پیش‌بینی‌شده',money(cashBefore),money(cashAfter)]])}
      <p class="result-note ${shortfall||budgetAfter<0?'negative':''}">${shortfall?`کسری نسبت به کف نقد: ${cashText(shortfall)}`:
      `مانده نقد بالاتر از کف یا برابر آن است (${cashText(cashFloor)}).`}${budgetAfter<0?' بودجه کافی نیست.':''}</p>`;
    return;
  }
  target.innerHTML=`<span>${esc(result.label)}</span><strong>${output(result.value,result.unit)}</strong>`;
}

function afterCommand(action,response) {
  const destination={
    'order-create':'workflow','invoice-create':'workflow','receivable-create':'receivables','ticket-create':'tickets','case-create':'cases',
  }[action];
  if (destination) {
    location.hash=`${destination}/${response.id}`;
    route();
  } else render();
}

document.addEventListener('submit',async event=>{
  const target=event.target;
  if (!target.matches('[data-command]')) return;
  event.preventDefault();
  if (busy) return;
  busy=true;
  const action=event.submitter?.value||target.dataset.command;
  const submitter=event.submitter;
  if (submitter) submitter.disabled=true;
  try {
    const data=formData(target,action);
    const response=await api('/api/commands',{action,data});
    if (['calculate','simulate'].includes(action)) {
      result=response;
      displayResult();
    } else {
      state=await api('/api/state');
      afterCommand(action,response);
      notify('عملیات ثبت شد.');
    }
  } catch(error) {
    notify(error.message,true);
  } finally {
    busy=false;
    if (submitter) submitter.disabled=false;
  }
});

document.addEventListener('click',async event=>{
  if (event.target.id!=='logout' || busy) return;
  busy=true;
  event.target.disabled=true;
  try {
    await api('/api/logout',{});
    history.replaceState(null,'',location.pathname);
    showLogin();
  }
  catch(error) { notify(error.message,true); event.target.disabled=false; }
  finally { busy=false; }
});

document.addEventListener('input',event=>{
  if (event.target.id==='map-search') document.querySelector('#map-results').innerHTML=showMap(event.target.value);
  if (event.target.dataset.filter) {
    const id=event.target.dataset.filter;
    const query=normalizeDigits(faText(event.target.value)).toLowerCase().trim();
    const rows=[...document.getElementById(id).querySelectorAll('tbody tr')];
    for (const row of rows) row.hidden=!normalizeDigits(faText(row.textContent)).toLowerCase().includes(query);
    document.getElementById(id+'-count').textContent=`${num.format(rows.filter(row=>!row.hidden).length)} ردیف`;
  }
  const line=event.target.closest('[data-line]');
  if (line) updateLineTotal(line.closest('.line-editor'));
});
document.addEventListener('invalid',event=>{
  const details=event.target.closest('details');
  if (details) details.open=true;
},true);

function exportJournal() {
  const header=['سند','مرجع','شرح','بدهکار','بستانکار','مبلغ ریال','زمان'];
  const rows=state.journal.map(x=>[x.id,x.ref,x.title,x.debit,x.credit,x.amount,x.at]);
  const csv=[header,...rows].map(row=>row.map(cell=>`"${String(cell).replaceAll('"','""')}"`).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
  const download=Object.assign(document.createElement('a'),{href:url,download:'tarazara-journal.csv'});
  download.click();
  setTimeout(()=>URL.revokeObjectURL(url),500);
}

document.addEventListener('click',event=>{
  if (event.target.closest('.help-button')) showHelp(event.target.closest('.help-button'),true);
  else if (!event.target.closest('[data-help]')) hideHelp();
  const add=event.target.closest('[data-add-line]');
  if (add) {
    const editor=add.closest('.line-editor');
    const list=editor.querySelector('[data-lines]');
    if (list.children.length<12) {
      list.insertAdjacentHTML('beforeend',lineRow());
      updateLineTotal(editor);
      list.lastElementChild.querySelector('input').focus();
    }
  }
  const remove=event.target.closest('[data-remove-line]');
  if (remove) {
    const editor=remove.closest('.line-editor');
    remove.closest('[data-line]').remove();
    updateLineTotal(editor);
    editor.querySelector('[data-add-line]').focus();
  }
  if(event.target.id==='go-back') {
    if (backDepth) {
      event.target.disabled=true;
      history.back();
    } else {
      history.replaceState(history.state,'','#dashboard');
      route();
    }
  }
  if(event.target.id==='menu') {
    menuOpen=!menuOpen;
    document.querySelector('.sidebar').classList.toggle('is-open',menuOpen);
    event.target.setAttribute('aria-expanded',menuOpen);
  }
  if (menuOpen && event.target.closest('.sidebar a')) {
    menuOpen=false;
    document.querySelector('.sidebar').classList.remove('is-open');
    document.querySelector('#menu').setAttribute('aria-expanded','false');
  }
  if(event.target.id==='csv') exportJournal();
  if(event.target.id==='show-all-map') {
    const input=document.querySelector('#map-search');
    input.value=input.value==='*'?'':'*';
    document.querySelector('#map-results').innerHTML=showMap(input.value);
    event.target.textContent=input.value?'سه سطح نخست':'همه سطوح';
  }
});
document.addEventListener('pointerover',event=>{
  if (event.pointerType==='mouse') showHelp(event.target.closest('[data-help]'));
});
document.addEventListener('pointerout',event=>{
  if (event.pointerType==='mouse' && helpAnchor?.contains(event.target) &&
      !helpAnchor.contains(event.relatedTarget) && !helpAnchor.contains(document.activeElement)) hideHelp();
});
document.addEventListener('focusin',event=>showHelp(event.target.closest('[data-help]')));
document.addEventListener('focusout',event=>{
  if (helpAnchor?.contains(event.target)&&!helpAnchor.contains(event.relatedTarget)) hideHelp();
});
document.addEventListener('keydown',event=>{ if (event.key==='Escape') hideHelp(); });
window.addEventListener('resize',positionHelp);
document.addEventListener('scroll',positionHelp,true);
window.addEventListener('hashchange',()=>{ if(state) route(); });

try {
  taxonomy=await api('/apqc.json');
  session=sessionStorage.getItem('tarazara-session');
  if (session) enter(await api('/api/state'));
  else showLogin();
} catch(error) {
  if (!document.querySelector('#login')) app.innerHTML=`<main class="content">${empty(esc(error.message))}</main>`;
}
