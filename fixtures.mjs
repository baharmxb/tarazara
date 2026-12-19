import { evaluate, processes } from './public/processes.js';
import { invoiceLines } from './public/documents.js';

export const counterparties={
  suppliers:{
    supplier:'پارس‌قطعه',
    'vendor-01':'صنایع ابزار آریا',
    'vendor-02':'تجهیزکاران مهر',
    'vendor-03':'بسته‌بندی بهار',
    'vendor-04':'پویش نگهداری نوین',
  },
  customers:{
    customer:'صنایع سپهر',
    'buyer-01':'صنایع پایدار زاگرس',
    'buyer-02':'توسعه‌گران آوا',
    'buyer-03':'گروه نیروی دماوند',
    'buyer-04':'مهندسی راهکار شرق',
    'buyer-05':'صنایع روشن البرز',
  },
};

export const centers=['تولید','انبار و تدارکات','نگهداری','فروش','اداری و مالی'];
const purchases=[
  'قطعات نوار نقاله','کالیبراسیون ترازو','جعبه محصولات صادراتی','حسگر دمای خط','فیلترهای تعمیرات',
  'دستکش و عینک ایمنی','لوازم آزمون کیفیت','مواد مصرفی بسته‌بندی','خدمات سرویس الکتروموتور',
  'ابزار مونتاژ','قفسه انبار','کابل کنترل خط تولید','قطعات کمپرسور','تابلو برق آزمایشگاه',
  'بسته قطعات یدکی','برچسب شناسایی کالا','خدمات نصب حسگر','تجهیزات روشنایی انبار',
];
const sales=[
  'فروش قطعات صنعتی','نگهداری تجهیزات','کیت کنترل کیفیت','تجهیزات تعویض خط','قرارداد تأمین ماهانه',
  'ارسال قطعات یدکی','فروش عمده تجهیزات','خدمات نصب و راه‌اندازی','کالیبراسیون آزمایشگاه',
  'تعویض حسگر تولید','سرویس دوره‌ای انبار','قطعات کنترل دما','پشتیبانی خط مونتاژ',
  'بسته آموزشی اپراتور','اقلام مصرفی تعمیرات','تجهیزات بسته‌بندی','ابزار کالیبراسیون','قطعه‌سازی سفارشی',
];
const purchaseStates=['paid','review','approved','mismatch','none','paid','review','none','mismatch',
  'none','paid','approved','review','none','paid','mismatch','review','none'];
const demoDay=day=>`2026-12-${String(day).padStart(2,'0')}`;
const when=day=>demoDay(day)+'T08:30:00.000Z';

export function addDemoRecords(state) {
  const vendors=Object.keys(counterparties.suppliers);
  const customers=Object.keys(counterparties.customers);
  const rowId=(prefix,index)=>`${prefix}-DEMO-${String(index+1).padStart(3,'0')}`;
  const log=(ref,title,debit,credit,amount,at,metadata={})=>
    state.journal.push({id:rowId('GL',state.journal.length),ref,title,debit,credit,amount,at,...metadata});
  const event=(ref,by,action,at)=>state.audit.push({id:rowId('EV',state.audit.length),ref,by,action,at});
  function addTicket({title,kind,link,owner,index,body,topic='مالی',priority='normal',status='open'}) {
    const at=when(2+index%7);
    state.tickets.push({id:rowId('TK',state.tickets.length),title,kind,link,owner,assignee:index%2?'accountant':'auditor',
      status,topic,priority,created:at,messages:[{by:'system',text:body,at}]});
  }
  for (const [index,title] of purchases.entries()) {
    const day=2+index%7;
    const at=when(day);
    const total=180000+index*19000;
    const status=purchaseStates[index];
    const paid=status==='paid';
    const account=index%3===0?'دارایی ثابت':'هزینه خرید';
    const order={id:rowId('PO',index),vendor:vendors[index%vendors.length],title,total,
      received:status==='none'&&index%2 ? 0 : total,account,center:centers[index%centers.length],issued:demoDay(day),
      due:demoDay(day+9),reference:`PR-DEMO-${index+1}`,note:'برای برنامه تامین واحد تولید.'};
    state.orders.push(order);
    if (status==='none') continue;
    const amount=total+(status==='mismatch'?45000:0);
    const document=invoiceLines([{name:title,unit:'عدد',quantity:1,rate:amount,discountRate:0,taxRate:0}]);
    const invoice={id:rowId('AP',index),order:order.id,vendor:order.vendor,number:`PI-DEMO-${100+index}`,
      amount,status,author:'accountant',issued:demoDay(day),due:demoDay(day+10),
      created:at,note:'فاکتور نمونه برای تمرین گردش خرید.',document};
    state.invoices.push(invoice);
    event(invoice.id,'accountant','ثبت فاکتور خرید',at);
    if (status==='mismatch') {
      addTicket({title:`مغایرت ${title}`,kind:'invoice',link:invoice.id,owner:order.vendor,index,
        body:'مبلغ اعلام‌شده در فاکتور با سفارش و رسید برابر نیست.',topic:'مغایرت خرید',priority:'high'});
    }
    if (paid || status==='approved') {
      invoice.approvedAt=at;
      log(invoice.id,'شناسایی تعهد خرید',account,'حساب پرداختنی',amount,at);
    }
    if (paid) {
      invoice.paidAt=at;
      invoice.payment={method:'transfer',reference:`PAY-DEMO-${index+1}`,date:demoDay(day)};
      log(invoice.id,'تسویه فاکتور خرید','حساب پرداختنی','وجه نقد',amount,at,{bankReference:invoice.payment.reference});
    }
  }
  for (const [index,title] of sales.entries()) {
    const day=2+index%7;
    const at=when(day);
    const rate=220000+index*17000;
    const document=invoiceLines([{name:title,unit:index%2?'خدمت':'عدد',quantity:2,rate,discountRate:index%3?5:0,taxRate:index%2?0:10}]);
    const amount=document.total;
    const received=index%3===0?amount:index%3===1?Math.floor(amount/2):0;
    const row={id:rowId('AR',index),customer:customers[index%customers.length],title,amount,received,
      issued:demoDay(day),due:demoDay(day+8+index%8),created:at,reference:`SO-DEMO-${index+1}`,center:'فروش',document,
      payments:received?[{amount:received,reference:`RC-DEMO-${index+1}`,method:'transfer',date:demoDay(day+2),at}]:[]};
    state.receivables.push(row);
    log(row.id,'صدور صورتحساب مشتری','حساب دریافتنی','درآمد فروش',amount-document.tax,at);
    if (document.tax) log(row.id,'مالیات صورتحساب فروش','حساب دریافتنی','مالیات فروش پرداختنی',document.tax,at);
    if (received) log(row.id,'وصول ماک از مشتری','وجه نقد','حساب دریافتنی',received,at,{bankReference:row.payments[0].reference});
  }
  for (const [index,task] of Object.values(processes).entries()) {
    const inputs=task.fields.map(field=>field[1]);
    const owner=['9.5.1','9.6.2'].includes(task.code)?'employee':'accountant';
    const status=['review','approved','rejected'][index%3];
    const created=when(2+index%7);
    state.cases.push({id:rowId('PC',index),code:task.code,title:task.title,inputs,result:evaluate(task.code,inputs),
      owner,status,created,center:centers[index%centers.length],reference:`OPS-DEMO-${index+1}`,
      period:demoDay(1),note:'پرونده نمونه برای مرور و تمرین فرایند.',
      ...(status==='review'?{}:{reviewer:'auditor',reviewNote:status==='approved'?'ورودی و نتیجه بررسی شد.':'برای تکمیل شواهد ارجاع شد.',reviewedAt:created})});
  }
  const requests=[
    ['استعلام وضعیت تسویه', 'supplier','فاکتور خرید','لطفاً وضعیت پرداخت سفارش قطعات را اعلام کنید.'],
    ['دریافت ریز صورتحساب', 'customer','صورتحساب فروش','درخواست بررسی ردیف‌های صورتحساب فروش داریم.'],
    ['پیگیری بازپرداخت ماموریت', 'employee','بازپرداخت هزینه','درخواست ماموریت واحد نگهداری ثبت شده است.'],
    ['بررسی زمان اضافه‌کاری', 'employee','حقوق و کارکرد','جمع اضافه‌کاری این دوره نیاز به بازبینی دارد.'],
    ['پیگیری رسید انبار', 'accountant','مغایرت خرید','رسید تحویل برای تطبیق مالی بررسی شود.'],
    ['درخواست گزارش مانده', 'manager','مالی','مانده حساب‌های دریافتنی برای جلسه مدیریت ارائه شود.'],
    ['پیگیری مرجع واریز', 'customer','صورتحساب فروش','شناسه رسید واریز در پرونده بررسی شود.'],
    ['بررسی نتیجه آزمون کنترل', 'auditor','مالی','یادداشت نتیجه بررسی مستقل در پرونده ثبت شود.'],
  ];
  requests.forEach(([title,owner,topic,body],index)=>addTicket({title,owner,topic,body,index,kind:'general',
    status:index%4===0?'resolved':'open',priority:index%3===1?'high':'normal'}));
  return state;
}
