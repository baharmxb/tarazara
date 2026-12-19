import { accounts, credentials } from './users.mjs';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { makeServer } from '../server.mjs';

async function open(t,file,{samples=false}={}) {
  const server=makeServer({file,samples,accounts});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin=`http://127.0.0.1:${server.address().port}`;
  const close=()=>new Promise(resolve=>server.close(resolve));
  t.after(close);
  async function request(path,body,session,status=200) {
    const headers={};
    if (session) headers.Authorization='Bearer '+session;
    if (body) headers['Content-Type']='application/json';
    const response=await fetch(origin+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined});
    const result=await response.json();
    assert.equal(response.status,status,JSON.stringify(result));
    return result;
  }
  const logIn=async role=>{
    const {session}=await request('/api/session',credentials(role));
    return {
      state:()=>request('/api/state',undefined,session),
      cmd:(action,data,status)=>request('/api/commands',{action,data},session,status),
    };
  };
  return {request,logIn,close,origin};
}

test('session requires a password, ignores supplied roles and expires on logout',async t=>{
  const {request}=await open(t);
  await request('/api/session',{role:'manager'},undefined,422);
  await request('/api/session',{username:'manager',password:'invalid'},undefined,401);
  await request('/api/roles',undefined,undefined,401);
  const result=await request('/api/session',{...credentials('supplier'),role:'manager'});
  assert.equal(result.role,'supplier');
  await request('/api/logout',{},result.session);
  await request('/api/state',undefined,result.session,401);
});

test('buy-to-pay: three-way mismatch, repair, independent approval, journal and cash',async t=>{
  const {logIn}=await open(t);
  const supplier=await logIn('supplier'), accountant=await logIn('accountant');
  const manager=await logIn('manager'), treasury=await logIn('treasury'), auditor=await logIn('auditor');
  const invoice=await supplier.cmd('invoice-create',{order:'PO-1405-034',number:'test-purchase',amount:1400000});
  assert.equal(invoice.status,'mismatch');
  const ticket=(await supplier.state()).tickets.find(row=>row.link===invoice.id);
  assert.ok(ticket);
  await accountant.cmd('ticket-close',{id:ticket.id},409);
  await supplier.cmd('invoice-create',{order:'PO-1405-033',number:'test-purchase',amount:1},409);
  await manager.cmd('invoice-approve',{id:invoice.id},409);
  await treasury.cmd('invoice-pay',{id:invoice.id},409);
  assert.equal((await accountant.cmd('invoice-correct',{id:invoice.id,amount:1300000})).status,'review');
  assert.equal((await supplier.state()).tickets.find(x=>x.id===ticket.id).status,'resolved');
  await accountant.cmd('invoice-approve',{id:invoice.id},403);
  const initial=await manager.state();
  assert.equal((await manager.cmd('invoice-approve',{id:invoice.id})).status,'approved');
  const approved=await manager.state();
  assert.equal(approved.dashboard.commitments,1300000);
  assert.equal(approved.dashboard.budgetRemaining,initial.dashboard.budgetRemaining-1300000);
  await manager.cmd('invoice-pay',{id:invoice.id},403);
  const paid=await Promise.allSettled([
    treasury.cmd('invoice-pay',{id:invoice.id}),
    treasury.cmd('invoice-pay',{id:invoice.id}),
  ]);
  assert.equal(paid.filter(x=>x.status==='fulfilled').length,1);
  const final=await auditor.state();
  assert.equal(final.dashboard.commitments,0);
  assert.equal(final.dashboard.budgetRemaining,approved.dashboard.budgetRemaining);
  assert.equal(final.dashboard.cash,initial.dashboard.cash-1300000);
  assert.deepEqual(final.journal.filter(x=>x.ref===invoice.id).map(x=>[x.debit,x.credit,x.amount]),[
    ['دارایی ثابت','حساب پرداختنی',1300000],['حساب پرداختنی','وجه نقد',1300000],
  ]);
  assert.ok(final.audit.some(x=>x.ref===invoice.id&&x.by==='treasury'));
});

test('purchase order with partial receipt remains a mismatch even when billed at full order amount',async t=>{
  const {logIn}=await open(t);
  const supplier=await logIn('supplier');
  const accountant=await logIn('accountant');
  const row=await supplier.cmd('invoice-create',{order:'PO-1405-033',number:'test-partial',amount:1700000});
  assert.equal(row.status,'mismatch');
  await supplier.cmd('invoice-correct',{id:row.id,amount:850000});
  const after=await supplier.state();
  assert.equal(after.invoices.find(x=>x.id===row.id).status,'mismatch');
  assert.equal(after.tickets.filter(x=>x.link===row.id).length,1);
  await supplier.cmd('order-receive',{id:'PO-1405-033',amount:1700000},403);
  await accountant.cmd('order-receive',{id:'PO-1405-033',amount:1700001},409);
  await accountant.cmd('order-receive',{id:'PO-1405-033',amount:1700000});
  await supplier.cmd('invoice-correct',{id:row.id,amount:1700000});
  const final=await supplier.state();
  assert.equal(final.invoices.find(x=>x.id===row.id).status,'review');
  assert.equal(final.tickets.find(x=>x.link===row.id).status,'resolved');
});

test('sell-to-cash: credit cap, document, partial receipts and duplicate prevention',async t=>{
  const {logIn}=await open(t);
  const accountant=await logIn('accountant'), treasury=await logIn('treasury'), customer=await logIn('customer');
  await accountant.cmd('receivable-create',{title:'خارج از سقف',amount:5000000,due:'2027-01-03'},409);
  await accountant.cmd('receivable-create',{title:'تاریخ معیوب',amount:1,due:'2027-02-31'},422);
  const bill=await accountant.cmd('receivable-create',{title:'آزمون فروش',amount:800000,due:'2027-01-03'});
  const opening=await treasury.state();
  await customer.cmd('receivable-receive',{id:bill.id,amount:1,reference:'MOCK-1'},403);
  await treasury.cmd('receivable-receive',{id:bill.id,amount:300000,reference:'mock-1'});
  await treasury.cmd('receivable-receive',{id:bill.id,amount:100000,reference:'MOCK-1'},409);
  await treasury.cmd('receivable-receive',{id:bill.id,amount:500001,reference:'MOCK-2'},409);
  await treasury.cmd('receivable-receive',{id:bill.id,amount:500000,reference:'MOCK-2'});
  assert.equal((await customer.state()).receivables.find(x=>x.id===bill.id).received,800000);
  const final=await treasury.state();
  assert.equal(final.dashboard.cash-opening.dashboard.cash,800000);
  assert.equal(final.journal.filter(x=>x.ref===bill.id).length,3);
});

test('simulation is read-only and accounts for pending payments and the liquidity floor',async t=>{
  const {logIn}=await open(t);
  const manager=await logIn('manager');
  await manager.cmd('invoice-approve',{id:'AP-1001'});
  const before=await manager.state();
  assert.deepEqual(await manager.cmd('simulate',{amount:6000000,expected:200000}),{
    budgetBefore:15600000,budgetAfter:9600000,cashBefore:6400000,cashAfter:400000,cashFloor:1000000,shortfall:600000,
  });
  assert.deepEqual(await manager.state(),before);
  await manager.cmd('simulate',{amount:-1,expected:0},422);
});

test('role separation, ticket messages, assignment and process review',async t=>{
  const {request,logIn}=await open(t);
  await request('/api/state',undefined,undefined,401);
  await request('/api/session',{role:'toString'},undefined,422);
  const employee=await logIn('employee'), accountant=await logIn('accountant'), supplier=await logIn('supplier');
  const auditor=await logIn('auditor'), manager=await logIn('manager');
  const ticket=await employee.cmd('ticket-create',{title:'درخواست پیگیری',message:'لطفاً بررسی شود.'});
  assert.equal((await supplier.state()).tickets.some(x=>x.id===ticket.id),false);
  assert.equal((await supplier.state()).journal.length,0);
  assert.equal((await supplier.state()).dashboard,null);
  await supplier.cmd('ticket-reply',{id:ticket.id,message:'نباید ثبت شود'},404);
  await employee.cmd('ticket-assign',{id:ticket.id,assignee:'auditor'},403);
  await accountant.cmd('ticket-assign',{id:ticket.id,assignee:'auditor'});
  await auditor.cmd('ticket-reply',{id:ticket.id,message:'پیگیری شد'});
  await auditor.cmd('ticket-close',{id:ticket.id});
  assert.equal((await employee.state()).tickets.find(x=>x.id===ticket.id).messages.length,2);
  await employee.cmd('case-create',{code:'9.8.1',inputs:[3,3],title:'نامجاز'},403);
  const row=await employee.cmd('case-create',{code:'9.5.1',inputs:[170,10,8],title:'کارکرد آزمون'});
  assert.equal(row.result.value,172);
  await supplier.cmd('case-review',{id:row.id,status:'approved',note:'نباید ثبت شود'},403);
  await manager.cmd('case-review',{id:row.id,status:'approved',note:'کارکرد بازبینی شد.'});
  assert.equal((await employee.state()).cases[0].status,'approved');
  assert.equal((await supplier.state()).cases.length,0);
  const control=await manager.cmd('case-create',{code:'9.8.1',inputs:[2,3],title:'ارزیابی کنترل'});
  await manager.cmd('case-review',{id:control.id,status:'approved',note:'خودتأییدی'},409);
  await auditor.cmd('case-review',{id:control.id,status:'rejected',note:'مستندات کافی نیست.'});
});

test('mock records survive restart without putting demo roles in the data file',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'tarazara-'));
  t.after(()=>rm(directory,{recursive:true,force:true}));
  const file=join(directory,'demo.json');
  const first=await open(t,file);
  const supplier=await first.logIn('supplier');
  const saved=await supplier.cmd('ticket-create',{title:'ماندگاری',message:'تست راه‌اندازی دوباره'});
  await first.close();
  const second=await open(t,file);
  const employee=await second.logIn('employee');
  const reopened=await second.logIn('supplier');
  assert.deepEqual((await reopened.state()).tickets.find(x=>x.id===saved.id),saved);
  assert.equal((await employee.state()).tickets.length,0);
});

test('expanded sandbox data preserve counterparties, process coverage and ledger references',async t=>{
  const {logIn}=await open(t,undefined,{samples:true});
  const staff=await logIn('manager'), supplier=await logIn('supplier'), customer=await logIn('customer');
  const all=await staff.state();
  assert.deepEqual([all.orders.length,all.invoices.length,all.receivables.length,all.tickets.length,all.cases.length,all.journal.length],
    [22,15,20,12,47,53]);
  assert.equal(new Set(all.cases.map(item=>item.code)).size,47);
  const order=all.orders.find(item=>item.vendor!=='supplier'&&!all.invoices.some(x=>x.order===item.id));
  assert.ok(order);
  await supplier.cmd('invoice-create',{order:order.id,number:'hidden-order',amount:order.total},404);
  assert.ok((await supplier.state()).orders.every(item=>item.vendor==='supplier'));
  assert.ok((await customer.state()).receivables.every(item=>item.customer==='customer'));
});

test('itemized purchase and sale preserve dates, deductions, tax, receipts and references',async t=>{
  const {logIn}=await open(t);
  const accountant=await logIn('accountant'), manager=await logIn('manager'), treasury=await logIn('treasury'), supplier=await logIn('supplier');
  const items=[
    {name:'بستۀ آزمون',unit:'بسته',quantity:2,rate:100000,discountRate:10,taxRate:10},
    {name:'نصب',unit:'خدمت',quantity:1,rate:50000,discountRate:0,taxRate:0},
  ];
  const base={vendor:'supplier',title:'نسخۀ آزمایشی',account:'هزینه خرید',center:'تولید',
    issued:'2027-01-03',due:'2027-01-04',reference:'X-250',note:'مقادیر ماک',items};
  await accountant.cmd('order-create',{...base,amount:250000},422);
  await accountant.cmd('order-create',{...base,due:'2027-01-02'},422);
  const order=await accountant.cmd('order-create',base);
  assert.equal(order.title,'نسخه آزمایشی');
  assert.equal(order.total,248000);
  assert.equal(order.document.lines[0].name,'بسته آزمون');
  assert.equal(order.document.tax,18000);
  assert.equal(order.received,0);
  const invoice=await supplier.cmd('invoice-create',{order:order.id,number:'۱۰۷',items});
  assert.equal(invoice.number,'107');
  assert.equal(invoice.status,'mismatch');
  await accountant.cmd('order-receive',{id:order.id,amount:248000,reference:'WAREHOUSE-1',paymentDate:'2027-01-04'});
  const reviewed=await manager.state();
  assert.equal(reviewed.invoices.find(x=>x.id===invoice.id).status,'review');
  assert.equal(reviewed.orders.find(x=>x.id===order.id).receipts[0].reference,'WAREHOUSE-1');
  await manager.cmd('invoice-approve',{id:invoice.id});
  const payment=await treasury.cmd('invoice-pay',{id:invoice.id,method:'card',reference:'bank-case-1',paymentDate:'2027-01-05'});
  assert.equal(payment.payment.date,'2027-01-05');
  assert.equal(payment.payment.method,'card');
  const sale=await accountant.cmd('receivable-create',{title:'خدمت با ریز ردیف',customer:'buyer-02',
    items,issued:'2027-01-05',due:'2027-01-12',reference:'SALE-1'});
  await treasury.cmd('receivable-receive',{id:sale.id,amount:20000,reference:'BANK-CASE-1'},409);
  await treasury.cmd('receivable-receive',{id:sale.id,amount:20000,reference:'BANK-CASE-2',method:'cash',paymentDate:'2027-01-06'});
  const final=await manager.state();
  assert.deepEqual(final.journal.filter(x=>x.ref===invoice.id).map(x=>[x.debit,x.credit,x.amount]),[
    ['هزینه خرید','حساب پرداختنی',230000],['اعتبار مالیاتی خرید','حساب پرداختنی',18000],
    ['حساب پرداختنی','وجه نقد',248000],
  ]);
  assert.deepEqual(final.journal.filter(x=>x.ref===sale.id).map(x=>[x.debit,x.credit,x.amount]),[
    ['حساب دریافتنی','درآمد فروش',230000],['حساب دریافتنی','مالیات فروش پرداختنی',18000],
    ['وجه نقد','حساب دریافتنی',20000],
  ]);
  assert.equal(final.receivables.find(x=>x.id===sale.id).payments[0].method,'cash');
});

test('case and ticket fields retain validated context for the next reviewer',async t=>{
  const {logIn}=await open(t);
  const employee=await logIn('employee');
  const ticket=await employee.cmd('ticket-create',{title:'اطلاعات تکمیلی',topic:'حقوق و کارکرد',priority:'high',
    reference:'WORK-1',message:'لطفا پیگیری شود.'});
  assert.equal(ticket.priority,'high');
  assert.equal(ticket.reference,'WORK-1');
  await employee.cmd('ticket-create',{title:'ورودی نامعتبر',message:'آزمون',priority:'invalid'},422);
  const record=await employee.cmd('case-create',{code:'9.5.1',inputs:[160,8,2],title:'کارکرد',
    center:'تولید',period:'2026-12-01',reference:'WORK-1',note:'گزارش شیفت'});
  assert.equal(record.result.value,166);
  assert.equal(record.center,'تولید');
  assert.equal(record.period,'2026-12-01');
  assert.equal(record.note,'گزارش شیفت');
});
