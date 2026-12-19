import { accounts, credentials } from './users.mjs';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { makeServer } from '../server.mjs';

const {chromium}=process.env.PLAYWRIGHT_MODULE
  ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE))
  : await import('playwright');

async function setup(t,{samples=false,...settings}={}) {
  const server=makeServer({samples,accounts});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const browser=await chromium.launch({executablePath:process.env.TARAZARA_CHROMIUM,args:['--disable-logging']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1440,height:960},...settings});
  const errors=[];
  page.on('pageerror',error=>errors.push(String(error)));
  const url=`http://127.0.0.1:${server.address().port}`;
  await page.goto(url);
  await login(page,'manager');
  await page.getByRole('heading',{name:'داشبورد مالی'}).waitFor();
  return {page,errors};
}

async function login(page,id) {
  await page.getByLabel('نام کاربری').fill(id);
  await page.getByLabel('رمز عبور').fill(credentials(id).password);
  await page.getByRole('button',{name:'ورود',exact:true}).click();
}

test('authenticated session survives refresh, logout clears the dashboard',async t=>{
  const {page,errors}=await setup(t);
  await page.reload();
  await page.getByRole('button',{name:'خروج',exact:true}).click();
  await page.getByLabel('نام کاربری').waitFor();
  await page.reload();
  await page.getByLabel('نام کاربری').fill('manager');
  await page.getByLabel('رمز عبور').fill('invalid');
  await page.getByRole('button',{name:'ورود',exact:true}).click();
  await page.getByText('نام کاربری یا رمز عبور صحیح نیست.').waitFor();
  assert.equal(await page.locator('.sidebar').count(),0);
  assert.deepEqual(errors,[]);
});

async function role(page,id,heading) {
  await page.getByRole('button',{name:'خروج',exact:true}).click();
  await login(page,id);
  await page.getByRole('heading',{name:heading,exact:true}).waitFor();
}

async function show(page,name) {
  await page.getByRole('navigation').getByRole('link',{name,exact:true}).click();
}

test('RTL dashboard, responsive navigation and searchable APQC hierarchy',async t=>{
  const {page,errors}=await setup(t);
  assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
  await page.evaluate(()=>document.fonts.ready);
  assert.ok(await page.evaluate(()=>document.fonts.check('16px Vazirmatn')));
  assert.equal(await page.locator('.metric').count(),4);
  if (process.env.TARAZARA_DESKTOP_SCREENSHOT) await page.screenshot({path:process.env.TARAZARA_DESKTOP_SCREENSHOT,fullPage:true});
  await show(page,'نقشه فرایندهای APQC');
  await page.getByLabel('جست‌وجو در همه سطوح').fill('۱۹۵۸۰');
  await page.getByRole('cell',{name:'9.7.5.3.2'}).waitFor();
  assert.equal(await page.locator('tbody tr').count(),1);
  await page.getByRole('button',{name:'همه سطوح'}).click();
  assert.equal(await page.locator('tbody tr').count(),271);
  await show(page,'ماژول‌های مالی');
  await page.getByRole('heading',{name:'ماژول‌های مالی',exact:true}).waitFor();
  assert.equal(await page.locator('a.module').count(),11);
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'منو',exact:true}).click();
  await show(page,'نمای کلی');
  await page.getByRole('heading',{name:'داشبورد مالی'}).waitFor();
  const width=await page.evaluate(()=>({page:document.documentElement.scrollWidth,window:innerWidth}));
  assert.equal(width.page,width.window);
  if (process.env.TARAZARA_MOBILE_SCREENSHOT) await page.screenshot({path:process.env.TARAZARA_MOBILE_SCREENSHOT,fullPage:true});
  assert.deepEqual(errors,[]);
});

test('contextual help, Persian numbering, list filters and itemized entry',async t=>{
  const {page,errors}=await setup(t,{samples:true});
  const navigation=page.getByRole('navigation');
  await navigation.getByRole('link',{name:'خرید و پرداخت',exact:true}).hover();
  const tooltip=page.getByRole('tooltip');
  await tooltip.getByText('سفارش، رسید و فاکتور را بررسی کنید', {exact:false}).waitFor();
  await page.keyboard.press('Escape');
  await tooltip.waitFor({state:'hidden'});
  await page.getByRole('button',{name:'راهنمای موجودی نقد'}).focus();
  await tooltip.getByText('مانده از دفتر کل',{exact:true}).waitFor();
  await page.keyboard.press('Escape');
  await role(page,'accountant','داشبورد مالی');
  await show(page,'فروش و وصول');
  const body=page.locator('#sales-documents tbody');
  await body.locator('tr').first().waitFor();
  assert.equal(await body.locator('tr:visible').count(),20);
  await page.getByLabel('جست‌وجو در فهرست').fill('آزمون بدون نتیجه');
  assert.equal(await body.locator('tr:visible').count(),0);
  await page.getByLabel('جست‌وجو در فهرست').fill('');
  assert.equal(await body.locator('tr:visible').count(),20);
  await page.getByLabel('شرح صورتحساب').fill('نسخۀ مرورگر');
  await page.getByLabel('مشتری',{exact:true}).selectOption('buyer-04');
  await page.getByLabel('سررسید (میلادی)').fill('2027-01-20');
  await page.getByText('ریز اقلام، تخفیف و مالیات',{exact:true}).click();
  await page.getByRole('button',{name:'افزودن ردیف کالا یا خدمت'}).click();
  await page.getByLabel('شرح کالا یا خدمت').fill('قطعه نمونه');
  await page.getByLabel('تعداد',{exact:true}).fill('۲');
  await page.getByLabel('بهای واحد به ریال').fill('۱۰۰٬۰۰۰');
  await page.getByLabel('درصد تخفیف').fill('۱۰');
  await page.getByLabel('درصد مالیات نمونه').fill('۱۰');
  await page.locator('[data-doc-total]').getByText(/۱۹۸٬۰۰۰/).waitFor();
  if (process.env.TARAZARA_FORM_SCREENSHOT) await page.screenshot({path:process.env.TARAZARA_FORM_SCREENSHOT,fullPage:false});
  await page.getByRole('button',{name:'صدور صورتحساب',exact:true}).click();
  await page.getByRole('heading',{name:'نسخه مرورگر',exact:true}).waitFor();
  await page.getByText('مهندسی راهکار شرق',{exact:true}).waitFor();
  await page.getByRole('cell',{name:'قطعه نمونه',exact:true}).waitFor();
  assert.ok(!(await page.getByRole('main').innerText()).includes('\u06c0'));
  assert.deepEqual(errors,[]);
});

test('supplier-to-treasury browser scenario, simulator and downloadable journal',async t=>{
  const {page,errors}=await setup(t);
  await role(page,'supplier','پرتال تأمین‌کننده');
  await show(page,'خرید و پرداخت');
  await page.getByLabel('سفارش خرید').selectOption('PO-1405-034');
  await page.getByLabel('شماره فاکتور').fill('UI-AP-30');
  await page.getByLabel('مبلغ فاکتور به ریال').fill('1400000');
  await page.getByRole('button',{name:'ثبت فاکتور',exact:true}).click();
  await page.getByRole('heading',{name:'فاکتور UI-AP-30'}).waitFor();
  const invoiceHash=new URL(page.url()).hash;
  assert.match(await page.getByRole('main').innerText(),/مغایرت/);
  await page.getByRole('link',{name:'مغایرت فاکتور UI-AP-30'}).click();
  await page.getByLabel('پاسخ شما').fill('خواهشمند است مبلغ سفارش بررسی شود.');
  await page.getByRole('button',{name:'ارسال پاسخ'}).click();
  await page.getByText('خواهشمند است مبلغ سفارش بررسی شود.').waitFor();
  await role(page,'accountant','داشبورد مالی');
  await page.evaluate(hash=>location.hash=hash,invoiceHash);
  await page.getByLabel('مبلغ صحیح فاکتور').fill('1300000');
  await page.getByRole('button',{name:'ثبت اصلاح و تطبیق مجدد'}).click();
  await page.getByText('در انتظار بررسی',{exact:true}).waitFor();
  await role(page,'manager','داشبورد مالی');
  await show(page,'شبیه‌ساز تصمیم');
  await page.getByLabel('مبلغ تصمیم جدید به ریال').fill('1300000');
  await page.getByRole('button',{name:'اجرای شبیه‌سازی'}).click();
  await page.getByText('مانده نقد پیش‌بینی‌شده',{exact:true}).waitFor();
  await page.evaluate(hash=>location.hash=hash,invoiceHash);
  await page.getByRole('button',{name:'تأیید فاکتور'}).click();
  await page.getByText('تأییدشده',{exact:true}).waitFor();
  await role(page,'treasury','داشبورد مالی');
  await page.evaluate(hash=>location.hash=hash,invoiceHash);
  await page.getByRole('button',{name:'ثبت پرداخت ماک'}).click();
  await page.getByText('پرداخت‌شده',{exact:true}).waitFor();
  await role(page,'auditor','داشبورد مالی');
  await show(page,'دفتر کل');
  await page.getByText('تسویه فاکتور خرید',{exact:true}).waitFor();
  await page.getByText('شناسایی تعهد خرید',{exact:true}).waitFor();
  const download=page.waitForEvent('download');
  await page.getByRole('button',{name:'خروجی CSV'}).click();
  assert.equal((await download).suggestedFilename(),'tarazara-journal.csv');
  assert.deepEqual(errors,[]);
});

test('employee case review and customer receivable privacy in the browser',async t=>{
  const {page,errors}=await setup(t);
  await role(page,'employee','پرتال کارمند');
  await show(page,'ماژول‌های مالی');
  await page.getByRole('link',{name:/حقوق و دستمزد/}).click();
  await page.getByRole('link',{name:/ثبت کارکرد/}).click();
  await page.getByRole('button',{name:'محاسبه',exact:true}).click();
  await page.locator('#result').getByText('۱۷۶',{exact:true}).waitFor();
  await page.getByRole('button',{name:'محاسبه و ثبت پرونده'}).click();
  await page.getByRole('heading',{name:'نتیجه و شواهد'}).waitFor();
  const caseHash=new URL(page.url()).hash;
  await role(page,'manager','داشبورد مالی');
  await page.evaluate(hash=>location.hash=hash,caseHash);
  await page.getByLabel('توضیح بررسی').fill('کارکرد بررسی شد.');
  await page.getByRole('button',{name:'ثبت بررسی'}).click();
  await page.getByText('تأییدشده',{exact:true}).waitFor();
  await role(page,'accountant','داشبورد مالی');
  await show(page,'فروش و وصول');
  await page.getByLabel('شرح صورتحساب').fill('فروش آزمون مرورگر');
  await page.getByLabel('مبلغ نهایی به ریال').fill('555000');
  await page.getByLabel('سررسید (میلادی)').fill('2027-01-03');
  await page.getByRole('button',{name:'صدور صورتحساب',exact:true}).click();
  await page.getByRole('heading',{name:'فروش آزمون مرورگر'}).waitFor();
  const billHash=new URL(page.url()).hash;
  await role(page,'customer','پرتال مشتری');
  await show(page,'فروش و وصول');
  await page.getByRole('cell',{name:'فروش آزمون مرورگر'}).waitFor();
  assert.equal(await page.getByRole('navigation').getByRole('link',{name:'دفتر کل'}).count(),0);
  await role(page,'treasury','داشبورد مالی');
  await page.evaluate(hash=>location.hash=hash,billHash);
  await page.getByLabel('مبلغ دریافت ماک').fill('100000');
  await page.getByLabel('شناسه یکتای رسید بانکی ماک').fill('MOCK-UI-1');
  await page.getByRole('button',{name:'ثبت دریافت ماک'}).click();
  await page.getByText('۴۵۵٬۰۰۰',{exact:false}).waitFor();
  assert.deepEqual(errors,[]);
});
