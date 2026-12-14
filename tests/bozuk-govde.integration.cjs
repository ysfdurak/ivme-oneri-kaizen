// Bozuk ya da nesne olmayan istek gövdesi istemci hatasıdır: 400 "Geçersiz istek.", 500 değil (gece ajanı kotu_niyet
// personası, 14 Aralık 2026: /api/auth bozuk JSON'a 500 dönüyordu).
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');const Module=require('node:module');
const sqlite=new DatabaseSync(':memory:');
const db={prepare(sql){return {params:[],bind(...params){this.params=params;return this},async first(){return sqlite.prepare(sql).get(...this.params)||null},async all(){return {results:sqlite.prepare(sql).all(...this.params)}},async run(){const r=sqlite.prepare(sql).run(...this.params);return {meta:{changes:Number(r.changes)}}}}},async batch(statements){sqlite.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());sqlite.exec('COMMIT');return r}catch(e){sqlite.exec('ROLLBACK');throw e}}};
const ENV={DB:db,IVME_VITRIN:'0',IVME_DEMO:'0',IVME_ILK_SIFRE:'Kurum-Ilk-Sifre-2026'};
const original=Module._load;Module._load=function(name,parent,...rest){if(name==='cloudflare:workers')return {env:ENV};return original.call(this,name,parent,...rest)};
const auth=require('/tmp/kaizen-server-tests/app/api/auth/route.js');
const state=require('/tmp/kaizen-server-tests/app/api/state/route.js');
const command=require('/tmp/kaizen-server-tests/app/api/command/route.js');
const origin='https://oneri.sirket.test';
const post=(h,yol,govde,cookie)=>h.POST(new Request(origin+yol,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,...(cookie?{Cookie:cookie}:{})},body:govde}));
(async()=>{
  let r=await post(auth,'/api/auth',JSON.stringify({username:'admin',password:ENV.IVME_ILK_SIFRE}));assert.equal(r.status,200);
  let cookie=r.headers.get('set-cookie').split(';')[0];
  r=await post(auth,'/api/auth',JSON.stringify({action:'password',oldPassword:ENV.IVME_ILK_SIFRE,password:'Yeni-Yonetici-Sifresi-1'}),cookie);assert.equal(r.status,200);
  cookie=r.headers.get('set-cookie').split(';')[0];
  for(const govde of ['{bozuk','[1,2]','null','"metin"']){
    r=await post(auth,'/api/auth',govde);assert.equal(r.status,400,'giriş, gövde '+govde);assert.equal((await r.json()).error,'Geçersiz istek.');
    r=await post(command,'/api/command',govde,cookie);assert.equal(r.status,400,'komut, gövde '+govde);assert.equal((await r.json()).error,'Geçersiz istek.');
  }
  // Geçerli istekler etkilenmez
  r=await post(auth,'/api/auth',JSON.stringify({username:'admin',password:'yanlis-sifre-123'}));assert.equal(r.status,401);
  console.log('Bozuk gövde testi geçti: giriş ve komut bozuk JSON, dizi, null ve metne 400 döner.');
})().catch(e=>{console.error(e);process.exit(1)});
