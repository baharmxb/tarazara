import { randomBytes, scryptSync } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { actors } from './store.mjs';

const accounts={};
const passwords=new Map();
for (const role of Object.keys(actors)) {
  const password=randomBytes(16).toString('base64url');
  const salt=randomBytes(16).toString('hex');
  accounts[role]={salt,hash:scryptSync(password,salt,64).toString('hex')};
  passwords.set(role,password);
}
writeFileSync(new URL('./accounts.json',import.meta.url),JSON.stringify(accounts,null,2),{flag:'wx',mode:0o600});
console.log('Save these generated credentials now. Only their hashes are stored.');
for (const [role,password] of passwords) console.log(role,password);
