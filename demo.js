import {actors, command, RequestError, seed, snapshot} from './engine.js';
import {addDemoRecords} from './fixtures.js';
import {evaluate} from './processes.js';

const storageKey='tarazara-pages-data-v1';
export const demoUsers=Object.entries(actors).map(([username,actor])=>[username,actor.role+" · "+actor.name]);

function read() {
  const saved=localStorage.getItem(storageKey);
  if (saved) return JSON.parse(saved);
  const initial=addDemoRecords(seed());
  localStorage.setItem(storageKey,JSON.stringify(initial));
  return initial;
}

const store={
  read,
  update(change) {
    const state=read();
    const response=change(state);
    localStorage.setItem(storageKey,JSON.stringify(state));
    return response;
  },
};

export async function demoApi(path,body,session) {
  if (path==='/apqc.json') {
    const response=await fetch('./apqc.json');
    if (!response.ok) throw new Error('دریافت نقشه فرایندها ممکن نشد.');
    return response.json();
  }
  if (path==='/api/session') {
    const role=body.username.trim().toLowerCase();
    if (!Object.hasOwn(actors,role)||body.password!=='demo') {
      throw new RequestError(401,'نام کاربری یا رمز نمایشی صحیح نیست.');
    }
    return {actors,session:role,...snapshot(read(),role)};
  }
  if (!Object.hasOwn(actors,session)) throw new RequestError(401,'نقش نمایشی را انتخاب کنید.');
  if (path==='/api/logout') return {ok:true};
  if (path==='/api/state') return {actors,...snapshot(read(),session)};
  if (path==='/api/commands') {
    const run=()=>command(store,session,body.action,body.data,evaluate);
    return navigator.locks ? navigator.locks.request(storageKey,run) : run();
  }
  throw new Error('عملیات پیدا نشد.');
}
