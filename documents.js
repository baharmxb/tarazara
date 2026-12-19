export function plainPersian(value) {
  return String(value??'').replaceAll('\u06c0','ه').replace(/ه\u0654/g,'ه');
}

export function normalizeDigits(value) {
  return String(value)
    .replace(/[۰-۹]/g,char=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(char))
    .replace(/[٠-٩]/g,char=>'٠١٢٣٤٥٦٧٨٩'.indexOf(char));
}

export function localNumber(value) {
  const text=normalizeDigits(value).trim().replace(/[٬,\s]/g,'').replaceAll('٫','.');
  return /^\d+(?:\.\d+)?$/.test(text) ? Number(text) : null;
}

const units=['عدد','بسته','کیلوگرم','متر','ساعت','خدمت'];
export const lineUnits=units;
const limit=1e12;
const integer=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max;

export function invoiceLines(items) {
  if (!Array.isArray(items)||items.length>12) throw new Error('هر سند حداکثر ۱۲ ردیف دارد.');
  const sums={subtotal:0,discount:0,tax:0,total:0};
  const lines=items.map(item=>{
    if (!item || typeof item!=='object') throw new Error('ساختار ردیف سند معتبر نیست.');
    const {name,unit,quantity,rate,discountRate,taxRate}=item;
    if (typeof name!=='string'||!name.trim()||name.trim().length>100||!units.includes(unit)||
      !integer(quantity,1,1e6)||!integer(rate,1,limit)||
      !integer(discountRate,0,100)||!integer(taxRate,0,100)) {
      throw new Error('شرح، واحد، تعداد، بهای واحد و درصدهای هر ردیف را بررسی کنید.');
    }
    const subtotal=quantity*rate;
    if (subtotal>limit) throw new Error('مبلغ ردیف از سقف یک تریلیون ریال بیشتر است.');
    const discount=Math.round(subtotal*discountRate/100);
    const tax=Math.round((subtotal-discount)*taxRate/100);
    const total=subtotal-discount+tax;
    sums.subtotal+=subtotal;
    sums.discount+=discount;
    sums.tax+=tax;
    sums.total+=total;
    return {name:plainPersian(name.trim()),unit,quantity,rate,discountRate,taxRate,subtotal,discount,tax,total};
  });
  if (sums.subtotal>limit||sums.total>limit) throw new Error('جمع سند از سقف یک تریلیون ریال بیشتر است.');
  return {lines,...sums};
}
