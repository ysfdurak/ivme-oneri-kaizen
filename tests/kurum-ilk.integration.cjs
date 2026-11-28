// Kurum kurulumunun ilk açılışı (IVME_DEMO=0): boş başlar (yalnız yönetici, örnek öneri yok, bütün bölümlerin
// sorumlusu yönetici), yalnız IVME_ILK_SIFRE ile girilir, ilk öneri KZ-<yıl>-0001 olur.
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
let cookie='';const origin='https://oneri.sirket.test';
async function req(h,body){const r=await h[body?'POST':'GET'](new Request(origin+'/api/x',{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json',Origin:origin}:{}),...(cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})}));const set=r.headers.get('set-cookie');if(set)cookie=set.split(';')[0];return [r,await r.json()]}
(async()=>{
  let [r,b]=await req(auth);assert.equal(b.demo,false);
  [r,b]=await req(auth,{username:'admin',password:'Kaizen123!'});assert.equal(r.status,401,'demo şifresi kurumda çalışmaz');
  [r,b]=await req(auth,{username:'calisan',password:'Kaizen123!'});assert.equal(r.status,401,'örnek kişi yok');
  [r,b]=await req(auth,{username:'admin',password:ENV.IVME_ILK_SIFRE});assert.equal(r.status,200);assert.equal(b.user.mustChange,1);assert.equal(b.user.name,'Sistem Yöneticisi');
  [r,b]=await req(auth,{action:'password',oldPassword:ENV.IVME_ILK_SIFRE,password:'Yeni-Yonetici-Sifresi-1'});assert.equal(r.status,200);
  [r,b]=await req(state);assert.equal(r.status,200);assert.equal(b.state.proposals.length,0,'örnek öneri yok');
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM users').get().n,1,'yalnız yönetici');
  assert.equal(sqlite.prepare('SELECT manager FROM users').get().manager,null,'yöneticinin müdürü yok');
  assert.ok(b.state.matrix.length>0&&b.state.matrix.every(m=>m.pre==='admin'&&m.operationOwner==='admin'&&m.gain==='admin'&&m.score==='admin'),'bütün sorumluluklar yöneticide');
  const yil=new Date().getFullYear();
  [r,b]=await req(command,{action:'create',version:b.version,title:'İlk gerçek öneri',problem:'Rampa önünde araçlar sıra bekliyor.',solution:'Randevu saatlerini dağıtalım.',operation:b.state.operations[0]});
  assert.equal(r.status,200,JSON.stringify(b));assert.equal(b.id,`KZ-${yil}-0001`);
  console.log('Kurum ilk açılışı geçti: yalnız yönetici, örnek öneri ve kişi yok, sorumluluklar yöneticide, ilk öneri 0001.');
})().catch(e=>{console.error(e);process.exit(1)});
