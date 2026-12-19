import { randomBytes, scryptSync } from 'node:crypto';
import { actors } from '../store.mjs';

const password=randomBytes(16).toString('hex');
export const credentials=username=>({username,password});
export const accounts=Object.fromEntries(Object.keys(actors).map(role=>{
  const salt=randomBytes(16).toString('hex');
  return [role,{salt,hash:scryptSync(password,salt,64).toString('hex')}];
}));
