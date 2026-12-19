import { createServer } from 'node:http';
import { scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { actors, command, createStore, RequestError, snapshot, token } from './store.mjs';
import { evaluate } from './public/processes.js';

const publicRoot=new URL('./public/',import.meta.url);
const derive=promisify(scrypt);
const assets=new Map([
  ['/logo.svg','image/svg+xml'],
  ['/','text/html; charset=utf-8'],['/style.css','text/css; charset=utf-8'],
  ['/app.js','application/javascript; charset=utf-8'],['/processes.js','application/javascript; charset=utf-8'],
  ['/documents.js','application/javascript; charset=utf-8'],
  ['/apqc.json','application/json; charset=utf-8'],['/vazirmatn.woff2','font/woff2'],
]);

async function jsonBody(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type']??'')) throw new RequestError(415,'بدنه باید JSON باشد.');
  const chunks=[];
  let bytes=0;
  for await (const chunk of req) {
    bytes+=chunk.length;
    if (bytes>16384) throw new RequestError(413,'حجم درخواست بیش از حد مجاز است.');
    chunks.push(chunk);
  }
  try {
    const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (body && typeof body==='object' && !Array.isArray(body)) return body;
  } catch { /* Invalid JSON uses the same client error as an invalid shape. */ }
  throw new RequestError(400,'ساختار درخواست معتبر نیست.');
}

function loadAccounts() {
  const json=process.env.TARAZARA_ACCOUNTS || readFileSync(new URL('./accounts.json',import.meta.url),'utf8');
  const accounts=JSON.parse(json);
  for (const role of Object.keys(actors)) {
    if (!/^[a-f0-9]{32}$/.test(accounts[role]?.salt) || !/^[a-f0-9]{128}$/.test(accounts[role]?.hash)) {
      throw new Error('Invalid account configuration');
    }
  }
  return accounts;
}

export function makeServer({file,samples=true,accounts=loadAccounts()}={}) {
  const store=createStore(file,{samples});
  const sessions=new Map();
  const attempts=new Map();
  return createServer(async (req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    const send=(status,value)=>{
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
      res.end(JSON.stringify(value));
    };
    try {
      const {pathname}=new URL(req.url,'http://localhost');
      if (req.method==='GET' && assets.has(pathname)) {
        const path=pathname==='/' ? 'index.html' : pathname.slice(1);
        const body=await readFile(new URL(path,publicRoot));
        res.writeHead(200,{'Content-Type':assets.get(pathname),'Cache-Control':'no-cache'});
        res.end(body);
        return;
      }
      if (req.method==='POST' && pathname==='/api/session') {
        const {username,password}=await jsonBody(req);
        if (typeof username!=='string'||typeof password!=='string'||password.length>128) {
          throw new RequestError(422,'نام کاربری و رمز عبور را وارد کنید.');
        }
        const role=username.trim().toLowerCase();
        const known=Object.hasOwn(actors,role)&&Object.hasOwn(accounts,role);
        const key=known?role:'unknown';
        const now=Date.now();
        const recent=(attempts.get(key)??[]).filter(time=>now-time<60000);
        if (recent.length>=6) throw new RequestError(429,'یک دقیقه دیگر دوباره تلاش کنید.');
        attempts.set(key,[...recent,now]);
        const account=known?accounts[role]:accounts.manager;
        const hash=await derive(password,account.salt,64);
        if (!timingSafeEqual(hash,Buffer.from(account.hash,'hex'))||!known) {
          throw new RequestError(401,'نام کاربری یا رمز عبور صحیح نیست.');
        }
        attempts.delete(key);
        for (const [id,entry] of sessions) if (entry.expires<=now) sessions.delete(id);
        const session=token();
        const previous=req.headers.authorization?.slice(7);
        if (previous) sessions.delete(previous);
        sessions.set(session,{role,expires:now+8*3600000});
        return send(200,{session,actors,...snapshot(store.read(),role)});
      }
      if (!pathname.startsWith('/api/')) throw new RequestError(404,'صفحه پیدا نشد.');
      const authorization=req.headers.authorization;
      const id=authorization?.startsWith('Bearer ')?authorization.slice(7):null;
      const entry=sessions.get(id);
      if (!entry||entry.expires<=Date.now()) throw new RequestError(401,'برای ادامه وارد حساب خود شوید.');
      const {role}=entry;
      if (req.method==='POST' && pathname==='/api/logout') {
        sessions.delete(id);
        return send(200,{ok:true});
      }
      if (req.method==='GET' && pathname==='/api/roles') return send(200,actors);
      if (req.method==='GET' && pathname==='/api/state') return send(200,{actors,...snapshot(store.read(),role)});
      if (req.method==='POST' && pathname==='/api/commands') {
        const {action,data}=await jsonBody(req);
        if (!sessions.has(id)||entry.expires<=Date.now()) throw new RequestError(401,'نشست پایان یافته است.');
        if (!data || typeof data!=='object' || Array.isArray(data)) throw new RequestError(422,'ورودی عملیات معتبر نیست.');
        return send(200,command(store,role,action,data,evaluate));
      }
      throw new RequestError(404,'مسیر پیدا نشد.');
    } catch (error) {
      if (!(error instanceof RequestError)) console.error(error);
      if (!res.headersSent) send(error.status??500,{error:error.status ? error.message : 'خطای داخلی در اجرای درخواست.'});
    }
  });
}

if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const port=Number(process.env.PORT??4173);
  const file=process.env.TARAZARA_DATA || fileURLToPath(new URL('./data/demo.json',import.meta.url));
  const host=process.env.TARAZARA_HOST || '127.0.0.1';
  makeServer({file}).listen(port,host,()=>console.log(`Tarazara is ready at http://${host}:${port}`));
}
