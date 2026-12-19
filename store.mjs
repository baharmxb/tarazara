import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { addDemoRecords, centers, counterparties } from './fixtures.mjs';
import { invoiceLines, normalizeDigits, plainPersian } from './public/documents.js';

const demoActorName = 'بهار موسائی شیرمحمد';
export const actors = {
  manager: { name:demoActorName, role:'مدیر مالی' },
  accountant: { name:demoActorName, role:'حسابدار' },
  treasury: { name:demoActorName, role:'کارشناس خزانه' },
  auditor: { name:demoActorName, role:'حسابرس داخلی' },
  employee: { name:demoActorName, role:'کارمند' },
  supplier: { name:demoActorName, role:'تأمین‌کننده' },
  customer: { name:demoActorName, role:'مشتری' },
};

const staff = ['manager','accountant','treasury','auditor'];
export const isStaff = role => staff.includes(role);
const stamp = () => new Date().toISOString();
const dated = '2026-12-01T08:30:00.000Z';

function seed() {
  return {
    version:1,
    budget:18000000,
    cashFloor:1000000,
    orders:[
      {id:'PO-1405-031', vendor:'supplier', title:'تجهیزات خط تولید', total:2400000, received:2400000, account:'دارایی ثابت'},
      {id:'PO-1405-032', vendor:'supplier', title:'قطعات و اقلام مصرفی', total:840000, received:840000, account:'هزینه خرید'},
      {id:'PO-1405-033', vendor:'supplier', title:'تجهیزات بسته‌بندی', total:1700000, received:850000, account:'دارایی ثابت'},
      {id:'PO-1405-034', vendor:'supplier', title:'ابزار کنترل کیفیت', total:1300000, received:1300000, account:'دارایی ثابت'},
    ],
    invoices:[
      {id:'AP-1001', order:'PO-1405-031', vendor:'supplier', number:'PQ-3001', amount:2400000, status:'review', author:'supplier', created:dated},
      {id:'AP-1002', order:'PO-1405-032', vendor:'supplier', number:'PQ-3002', amount:900000, status:'mismatch', author:'supplier', created:dated},
    ],
    receivables:[
      {id:'AR-1001', customer:'customer', title:'فروش قطعات صنعتی', amount:3700000, received:0, due:'2026-12-25', created:dated},
      {id:'AR-1002', customer:'customer', title:'سرویس و نگهداری', amount:1500000, received:800000, due:'2026-12-10', created:dated},
    ],
    tickets:[
      {id:'TK-1001', title:'مغایرت مبلغ فاکتور PQ-3002', kind:'invoice', link:'AP-1002', owner:'supplier', assignee:'accountant',
       status:'open', created:dated, messages:[{by:'system', text:'مبلغ فاکتور با سفارش و رسید برابر نیست.', at:dated}]},
    ],
    cases:[],
    journal:[
      {id:'GL-1001', ref:'OPEN', title:'مانده افتتاحیه', debit:'وجه نقد', credit:'سرمایه', amount:7800000, at:dated},
      {id:'GL-1002', ref:'AR-1001', title:'صدور صورتحساب فروش', debit:'حساب دریافتنی', credit:'درآمد فروش', amount:3700000, at:dated},
      {id:'GL-1003', ref:'AR-1002', title:'صدور صورتحساب خدمات', debit:'حساب دریافتنی', credit:'درآمد فروش', amount:1500000, at:dated},
      {id:'GL-1004', ref:'AR-1002', title:'وصول بخشی از صورتحساب', debit:'وجه نقد', credit:'حساب دریافتنی', amount:800000, at:dated},
    ],
    audit:[{id:'EV-1001', by:'system', at:dated, action:'بارگذاری داده ماک', ref:'DEMO'}],
    sequence:1100,
  };
}

export function createStore(file,{samples=true}={}) {
  let state;
  if (file && existsSync(file)) state=JSON.parse(readFileSync(file,'utf8'));
  else state=samples?addDemoRecords(seed()):seed();
  if (state.version !== 1) throw new Error('Unsupported Tarazara demo data version');
  return {
    read:()=>state,
    update(fn) {
      const next = structuredClone(state);
      const response = fn(next);
      if (file) {
        mkdirSync(dirname(file), {recursive:true});
        const temporary = `${file}.tmp`;
        writeFileSync(temporary, JSON.stringify(next, null, 2), 'utf8');
        renameSync(temporary,file);
      }
      state = next;
      return response;
    },
  };
}

export class RequestError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status,message) => { throw new RequestError(status,message); };
const allowed = (role,...roles) => {
  if (!roles.includes(role)) fail(403,'این نقش اجازه انجام عملیات را ندارد.');
};
const find = (rows,id) => rows.find(row=>row.id===id) ?? fail(404,'رکورد پیدا نشد.');
const check = (condition,message) => { if (!condition) fail(409,message); };
const id = (state,prefix) => `${prefix}-${++state.sequence}`;
const amount = (value, {zero=false}={}) => {
  if (!Number.isSafeInteger(value) || value < (zero ? 0 : 1) || value > 1e12) fail(422,'مبلغ باید عدد صحیح ریالی و در محدوده مجاز باشد.');
  return value;
};
const clean = (value,max=160) => {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) fail(422,'متن واردشده خالی یا بیش از حد مجاز است.');
  return plainPersian(value.trim());
};
const optionalText = (value,max) => value===undefined||value==='' ? undefined : clean(value,max);
const date = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(422,'تاریخ معتبر نیست.');
  const parsed = new Date(value+'T00:00:00Z');
  if (!Number.isFinite(+parsed) || parsed.toISOString().slice(0,10)!==value) fail(422,'تاریخ معتبر نیست.');
  return value;
};
const optionalDate = value => value===undefined||value==='' ? undefined : date(value);
const paymentMethods=['transfer','cash','card'];
const priorities=['normal','high','urgent'];
const topics=['مالی','مغایرت خرید','فاکتور خرید','صورتحساب فروش','حقوق و کارکرد','بازپرداخت هزینه'];
function inList(value,values,message) {
  if (!values.includes(value)) fail(422,message);
  return value;
}
function details(data) {
  const issued=optionalDate(data.issued);
  const due=optionalDate(data.due);
  if (due && issued && due<issued) fail(422,'سررسید نمی‌تواند پیش از تاریخ صدور باشد.');
  const center=data.center?inList(data.center,centers,'مرکز هزینه معتبر نیست.'):undefined;
  return {issued,due,center,reference:optionalText(data.reference,60),note:optionalText(data.note,1200)};
}
function documentAmount(data) {
  let document;
  if (data.items!==undefined) {
    try { document=invoiceLines(data.items); }
    catch(error) { fail(422,error.message); }
  }
  if (!document?.lines.length) return {value:amount(data.amount)};
  if (data.amount!==undefined&&data.amount!==document.total) fail(422,'مبلغ واردشده با جمع ردیف‌های سند برابر نیست.');
  return {value:amount(document.total),document};
}
function paymentInfo(state,data,fallback) {
  const method=inList(data.method??'transfer',paymentMethods,'روش پرداخت معتبر نیست.');
  const external=optionalText(data.reference,60);
  const reference=normalizeDigits(external??fallback).normalize('NFKC').toUpperCase();
  check(!state.journal.some(entry=>entry.bankReference===reference),'شناسه رسید بانکی قبلاً ثبت شده است.');
  return {method,reference,date:optionalDate(data.paymentDate)??stamp().slice(0,10),note:optionalText(data.note,1200)};
}
function audit(state,by,action,ref) {
  state.audit.push({id:id(state,'EV'),by,at:stamp(),action,ref});
}
function post(state,ref,title,debit,credit,value,metadata={}) {
  state.journal.push({id:id(state,'GL'),ref,title,debit,credit,amount:value,at:stamp(),...metadata});
}
function openTicket(state,{title,kind,link,owner,assignee='accountant',message,by}) {
  const ticket = {id:id(state,'TK'),title,kind,link,owner,assignee,status:'open',created:stamp(),
    messages:[{by,text:message,at:stamp()}]};
  state.tickets.push(ticket);
  return ticket;
}

const canSee = (role,ticket) => isStaff(role) || ticket.owner===role;
const outstanding = state => state.receivables.reduce((sum,row)=>sum+row.amount-row.received,0);
const cash = state => state.journal.reduce((sum,row)=>sum+(row.debit==='وجه نقد'?row.amount:0)-(row.credit==='وجه نقد'?row.amount:0),0);
const commitments = state => state.invoices.filter(row=>row.status==='approved').reduce((sum,row)=>sum+row.amount,0);
const spent = state => state.invoices.filter(row=>row.status==='paid').reduce((sum,row)=>sum+row.amount,0);
export function impact(state, value, expected=0, outgoing=0) {
  const pending = commitments(state);
  const availableCash=cash(state)-pending+expected-outgoing;
  return {
    budgetBefore:state.budget-pending-spent(state),
    budgetAfter:state.budget-pending-spent(state)-value,
    cashBefore:availableCash,
    cashAfter:availableCash-value,
    cashFloor:state.cashFloor,
    shortfall:Math.max(0,state.cashFloor-(availableCash-value)),
  };
}
export function snapshot(state,role) {
  const internal = isStaff(role);
  const invoices = internal ? state.invoices : state.invoices.filter(row=>row.vendor===role);
  const receivables = internal ? state.receivables : state.receivables.filter(row=>row.customer===role);
  const tickets = state.tickets.filter(row=>canSee(role,row));
  const cases = internal ? state.cases : state.cases.filter(row=>row.owner===role);
  const dashboard = internal ? {
    cash:cash(state), budget:state.budget, budgetRemaining:impact(state,0).budgetBefore,
    outstanding:outstanding(state), commitments:commitments(state),
    openTickets:tickets.filter(row=>row.status==='open').length,
    pending:invoices.filter(row=>row.status==='review').length,
    cashFloor:state.cashFloor,
    history:[
      {name:'تیر',inflow:3400000,outflow:2900000},{name:'مرداد',inflow:4050000,outflow:3600000},
      {name:'شهریور',inflow:3700000,outflow:3020000},{name:'مهر',inflow:5200000,outflow:3200000},
      {name:'آبان',inflow:4700000,outflow:3800000},{name:'آذر',inflow:5100000,outflow:3450000},
    ],
  } : null;
  return {
    role, actor:actors[role], dashboard, invoices, receivables, tickets, cases, centers,
    counterparties:internal ? counterparties : {suppliers:role==='supplier'?{supplier:counterparties.suppliers.supplier}:{},
      customers:role==='customer'?{customer:counterparties.customers.customer}:{}},
    orders:internal ? state.orders : state.orders.filter(row=>row.vendor===role),
    journal:internal ? state.journal : [],
    audit:['manager','auditor'].includes(role) ? state.audit : [],
  };
}

function verifyInvoice(state,row,role) {
  const order = find(state.orders,row.order);
  const match = row.amount===order.total && row.amount===order.received;
  const ticket = state.tickets.find(item=>item.link===row.id && item.kind==='invoice' && item.status==='open');
  row.status = match ? 'review' : 'mismatch';
  if (match && ticket) {
    ticket.status='resolved';
    ticket.messages.push({by:'system',text:'تطبیق مجدد موفق بود و پرونده برای تأیید مالی ارسال شد.',at:stamp()});
    audit(state,role,'رفع مغایرت فاکتور',ticket.id);
  } else if (!match && !ticket) {
    const newTicket=openTicket(state,{kind:'invoice',link:row.id,owner:row.vendor,by:'system',
      title:`مغایرت فاکتور ${row.number}`,message:'مبلغ فاکتور با سفارش و رسید برابر نیست.'});
    audit(state,role,'ایجاد تیکت تطبیق',newTicket.id);
  }
}

export function command(store,role,action,data,evaluate) {
  if (action==='simulate') {
    allowed(role,...staff);
    return impact(store.read(),amount(data.amount,{zero:true}),amount(data.expected,{zero:true}),
      amount(data.outgoing??0,{zero:true}));
  }
  if (action==='calculate') {
    const result = runCalculation(evaluate,data);
    return result;
  }
  return store.update(state=>{
    switch(action) {
      case 'order-create': {
        allowed(role,'accountant');
        const vendor=inList(data.vendor,Object.keys(counterparties.suppliers),'فروشنده معتبر نیست.');
        const {value,document}=documentAmount(data);
        const row={...details(data),id:id(state,'PO'),title:clean(data.title,160),vendor,total:value,received:0,
          account:inList(data.account,['دارایی ثابت','هزینه خرید'],'نوع حساب خرید معتبر نیست.'),document,created:stamp()};
        state.orders.push(row);
        audit(state,role,'ثبت سفارش خرید',row.id);
        return row;
      }
      case 'invoice-create': {
        allowed(role,'supplier','accountant');
        const order=find(state.orders,data.order);
        if (role==='supplier'&&order.vendor!==role) fail(404,'سفارش پیدا نشد.');
        const number=normalizeDigits(clean(data.number,36)).normalize('NFKC').toUpperCase();
        check(!state.invoices.some(row=>row.vendor===order.vendor&&row.number===number),'شماره فاکتور برای این فروشنده قبلاً ثبت شده است.');
        check(!state.invoices.some(row=>row.order===order.id),'برای این سفارش قبلاً فاکتور ثبت شده است.');
        const {value,document}=documentAmount(data);
        const row={...details(data),id:id(state,'AP'),order:order.id,vendor:order.vendor,number,amount:value,
          document,author:role,created:stamp()};
        state.invoices.push(row);
        verifyInvoice(state,row,role);
        audit(state,role,'ثبت فاکتور خرید',row.id);
        return row;
      }
      case 'invoice-correct': {
        allowed(role,'supplier','accountant');
        const row=find(state.invoices,data.id);
        if (role==='supplier'&&row.vendor!==role) fail(404,'فاکتور پیدا نشد.');
        check(row.status==='mismatch','فقط فاکتور دارای مغایرت قابل اصلاح است.');
        const {value,document}=documentAmount(data);
        row.amount=value;
        if (document||row.document?.total!==value) row.document=document;
        const reason=optionalText(data.note,1200);
        if (reason) row.correctionNote=reason;
        verifyInvoice(state,row,role);
        audit(state,role,'اصلاح مبلغ فاکتور',row.id);
        return row;
      }
      case 'order-receive': {
        allowed(role,'accountant');
        const order=find(state.orders,data.id);
        const received=amount(data.amount,{zero:true});
        check(received>order.received && received<=order.total,'مبلغ تجمعی رسید باید بیشتر از رسید قبلی و حداکثر برابر سفارش باشد.');
        order.received=received;
        const reference=optionalText(data.reference,60);
        const receiptDate=optionalDate(data.paymentDate);
        const note=optionalText(data.note,1200);
        order.receipts??=[];
        if (reference) check(!order.receipts.some(row=>row.reference===reference),'مرجع رسید برای این سفارش تکراری است.');
        order.receipts.push({received,reference,date:receiptDate??stamp().slice(0,10),note,at:stamp()});
        const invoice=state.invoices.find(row=>row.order===order.id && row.status==='mismatch');
        if (invoice) verifyInvoice(state,invoice,role);
        audit(state,role,'ثبت رسید خرید',order.id);
        return order;
      }
      case 'invoice-approve': {
        allowed(role,'manager');
        const row=find(state.invoices,data.id);
        check(row.status==='review','فاکتور در انتظار تأیید نیست.');
        const scenario=impact(state,row.amount);
        check(scenario.budgetAfter>=0,'بودجه برای تأیید فاکتور کافی نیست.');
        check(scenario.shortfall===0,'تأیید فاکتور مانده نقد را به زیر کف می‌رساند.');
        row.status='approved';
        row.approvedAt=stamp();
        const order=find(state.orders,row.order);
        const tax=row.document?.tax??0;
        if (row.amount>tax) post(state,row.id,'شناسایی تعهد خرید',order.account,'حساب پرداختنی',row.amount-tax);
        if (tax) post(state,row.id,'مالیات ورودی خرید','اعتبار مالیاتی خرید','حساب پرداختنی',tax);
        audit(state,role,'تأیید تعهد خرید',row.id);
        return row;
      }
      case 'invoice-pay': {
        allowed(role,'treasury');
        const row=find(state.invoices,data.id);
        check(row.status==='approved','فقط فاکتور تأییدشده قابل پرداخت است.');
        check(cash(state)-row.amount>=state.cashFloor,'مانده نقد بعد از پرداخت از کف عبور می‌کند.');
        row.payment=paymentInfo(state,data,`PAY-${row.id}`);
        row.status='paid';
        row.paidAt=stamp();
        post(state,row.id,'تسویه فاکتور خرید','حساب پرداختنی','وجه نقد',row.amount,{bankReference:row.payment.reference});
        audit(state,role,'پرداخت ماک فاکتور',row.id);
        return row;
      }
      case 'receivable-create': {
        allowed(role,'accountant');
        const customer=inList(data.customer??'customer',Object.keys(counterparties.customers),'مشتری معتبر نیست.');
        const {value,document}=documentAmount(data);
        const row={...details(data),id:id(state,'AR'),customer,title:clean(data.title),amount:value,received:0,
          document,due:date(data.due),created:stamp(),payments:[]};
        const customerDebt=state.receivables.filter(item=>item.customer===row.customer).reduce((sum,item)=>sum+item.amount-item.received,0);
        check(customerDebt+row.amount<=9000000,'جمع مطالبات از سقف اعتبار مشتری عبور می‌کند.');
        state.receivables.push(row);
        const tax=document?.tax??0;
        if (value>tax) post(state,row.id,'صدور صورتحساب مشتری','حساب دریافتنی','درآمد فروش',value-tax);
        if (tax) post(state,row.id,'مالیات صورتحساب فروش','حساب دریافتنی','مالیات فروش پرداختنی',tax);
        audit(state,role,'صدور صورتحساب مشتری',row.id);
        return row;
      }
      case 'receivable-receive': {
        allowed(role,'treasury');
        const row=find(state.receivables,data.id);
        const value=amount(data.amount);
        check(value<=row.amount-row.received,'مبلغ وصول از مانده صورتحساب بیشتر است.');
        const payment=paymentInfo(state,data,clean(data.reference,60));
        row.received+=value;
        row.payments??=[];
        row.payments.push({...payment,amount:value,at:stamp()});
        post(state,row.id,'وصول ماک از مشتری','وجه نقد','حساب دریافتنی',value,{bankReference:payment.reference});
        audit(state,role,'ثبت دریافت ماک',row.id);
        return row;
      }
      case 'ticket-create': {
        const ticket=openTicket(state,{title:clean(data.title),kind:'general',owner:role,message:clean(data.message,1200),by:role});
        ticket.priority=inList(data.priority??'normal',priorities,'اولویت معتبر نیست.');
        ticket.topic=inList(data.topic??'مالی',topics,'موضوع تیکت معتبر نیست.');
        ticket.reference=optionalText(data.reference,60);
        audit(state,role,'ایجاد تیکت',ticket.id);
        return ticket;
      }
      case 'ticket-reply':
      case 'ticket-assign':
      case 'ticket-close': {
        const ticket=find(state.tickets,data.id);
        if (!canSee(role,ticket)) fail(404,'تیکت پیدا نشد.');
        check(ticket.status==='open','پرونده بسته شده است.');
        if (action==='ticket-reply') {
          ticket.messages.push({by:role,text:clean(data.message,1200),at:stamp()});
        } else {
          allowed(role,'manager','accountant','auditor');
          if (action==='ticket-assign') {
            if (!isStaff(data.assignee)) fail(422,'گیرنده ارجاع معتبر نیست.');
            ticket.assignee=data.assignee;
          } else {
            check(ticket.kind!=='invoice','تیکت مغایرت پس از تطبیق فاکتور بسته می‌شود.');
            ticket.status='resolved';
          }
        }
        const events={'ticket-reply':'پاسخ به تیکت','ticket-assign':'ارجاع تیکت','ticket-close':'بستن تیکت'};
        audit(state,role,events[action],ticket.id);
        return ticket;
      }
      case 'case-create': {
        if (!isStaff(role) && !(role==='employee'&&['9.5.1','9.6.2'].includes(data.code))) {
          fail(403,'این نقش اجازه ثبت پرونده این فرایند را ندارد.');
        }
        const result=runCalculation(evaluate,data);
        const row={...details(data),period:optionalDate(data.period),id:id(state,'PC'),code:data.code,title:clean(data.title),inputs:data.inputs,result,
          owner:role,status:'review',created:stamp()};
        state.cases.push(row);
        audit(state,role,'ثبت پرونده فرایند',row.id);
        return row;
      }
      case 'case-review': {
        allowed(role,'manager','auditor');
        const row=find(state.cases,data.id);
        check(row.status==='review','پرونده قبلاً بررسی شده است.');
        check(row.owner!==role,'ثبت‌کننده نمی‌تواند پرونده خودش را بررسی کند.');
        if (!['approved','rejected'].includes(data.status)) fail(422,'نتیجه بررسی معتبر نیست.');
        row.status=data.status;
        row.reviewer=role;
        row.reviewedAt=stamp();
        row.reviewNote=clean(data.note,1200);
        audit(state,role,'بررسی پرونده فرایند',row.id);
        return row;
      }
      default: fail(404,'عملیات پیدا نشد.');
    }
  });
}

function runCalculation(evaluate,data) {
  try { return evaluate(data.code,data.inputs); }
  catch(error) { fail(422,error.message); }
}

export const token = randomUUID;
