import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { evaluate, processes } from '../public/processes.js';

const taxonomy=JSON.parse(readFileSync(new URL('../public/apqc.json',import.meta.url)));
const expected=[
  [250000,300000,4000,1100,25],
  ['نیازمند تأیید اعتبار',330000,125000,'نیازمند بررسی',192000],
  ['ارجاع به مدیر','سند متوازن',30000,460000],
  [84211,475000],
  [176,246000,8000],
  ['مغایرت؛ ارجاع به تیکتینگ',70000,'قابل تأیید'],
  ['نیازمند تأیید دوم',7700000,250000,100000,30000,'ارجاع به کنترل داخلی'],
  [20,88,'نقص بحرانی باز است'],
  [420000,70000],
  [5,420250000,1500,150000000],
  ['عبور از کنترل نمونه','متوقف','MOCK-PRT',1050000000,1100000,'در انتظار پاسخ',1,5,1300000,450000],
];

test('PCF 8: exact hierarchy, cross-references and executable level-three coverage',()=>{
  assert.equal(taxonomy.length,271);
  const tree=new Map(taxonomy.map(row=>[row.code,row]));
  assert.equal(tree.size,271);
  assert.equal(tree.get('9.0').id,17058);
  assert.equal(tree.get('9.7.5.3.2').id,19580);
  assert.equal(tree.get('9.11.10').id,14098);
  assert.equal(tree.get('9.1.2.6').id,tree.get('9.1.3.6').id);
  for (const row of taxonomy) {
    assert.match(row.code,/^9(?:\.\d+){1,4}$/);
    assert.equal(typeof row.title,'string');
    assert.ok(!/\b9\.\d+|permission granted/i.test(row.title),row.code);
    const parts=row.code.split('.');
    if (parts.length>2) assert.ok(tree.has(parts.slice(0,-1).join('.')),row.code);
  }
  assert.deepEqual(taxonomy.filter(x=>x.code.split('.').length===3).map(x=>x.code),Object.keys(processes));
});

for (const [group,outputs] of expected.entries()) {
  for (const [entry,value] of outputs.entries()) {
    const code=`9.${group+1}.${entry+1}`;
    test(`${code} · ${processes[code].title}`,()=>{
      const {fields}=processes[code];
      assert.equal(evaluate(code,fields.map(field=>field[1])).value,value);
    });
  }
}

test('boundary cases preserve signs, thresholds and rounding',()=>{
  assert.equal(evaluate('9.4.1',[10000,5000,0,3]).value,5000);
  assert.equal(evaluate('9.1.2',[50,70]).value,-20);
  assert.equal(evaluate('9.5.3',[100,100,10]).value,0);
  assert.equal(evaluate('9.11.5',[5,10]).value,1);
  assert.equal(evaluate('9.6.1',[1,1,1]).value,'تطبیق کامل');
  assert.equal(evaluate('9.7.5',[500,800,250]).value,50);
  assert.equal(evaluate('9.11.1',[true,true]).value,'متوقف برای بررسی');
});

test('invalid inputs are rejected before calculations can be recorded',()=>{
  for (const [code,values] of [
    ['constructor',[]],['9.1.3',[500,200,0]],['9.1.3',[500,200,1.5]],['9.2.3',[20,21]],
    ['9.1.2',[1,NaN]],['9.1.2',[1,Infinity]],['9.5.3',[100,0,100.1]],['9.5.3',[100,-1,1]],
    ['9.11.3',[0]],['9.11.2',[1,false]],['9.11.6',[false,true]],['9.11.4',[1e12,1e12]],
  ]) assert.throws(()=>evaluate(code,values),undefined,code);
});
