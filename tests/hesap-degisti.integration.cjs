// Oturum çerezi sekmeler arasında ortaktır: öteki sekmede başka hesapla girilince eski sekmenin isteği yeni kişinin adına
// işleniyordu (1 Ocak 2027). Sekme açıldığı hesabı X-Ivme-Hesap başlığıyla taşır; uyuşmazsa 409 döner, hiçbir şey yazılmaz.
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');const path=require('node:path');const Module=require('node:module');
const sqlite=new DatabaseSync(':memory:');sqlite.exec(fs.readFileSync('drizzle/0000_high_proudstar.sql','utf8'));
const db={prepare(sql){return {params:[],bind(...params){this.params=params;return this},async first(){return sqlite.prepare(sql).get(...this.params)||null},async all(){return {results:sqlite.prepare(sql).all(...this.params)}},async run(){if(/^\s*(SELECT|WITH)\b/i.test(sql))return{results:sqlite.prepare(sql).all(...this.params),meta:{changes:0}};const r=sqlite.prepare(sql).run(...this.params);return {meta:{changes:Number(r.changes)}}}}},async batch(statements){sqlite.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());sqlite.exec('COMMIT');return r}catch(e){sqlite.exec('ROLLBACK');throw e}}};
const original=Module._load;Module._load=function(name,parent,...rest){if(name==='cloudflare:workers')return {env:{DB:db}};return original.call(this,name,parent,...rest)};
const R=n=>require('/tmp/kaizen-server-tests/app/api/'+n+'/route.js');const origin='https://kaizen.test';
async function req(route,yontem,body,cookie='',hesap){const r=await R(route)[yontem](new Request(origin+'/api/'+route,{method:yontem,headers:{...(body?{'Content-Type':'application/json',Origin:origin}:{}),...(cookie?{Cookie:cookie}:{}),...(hesap===undefined?{}:{'X-Ivme-Hesap':hesap})},...(body?{body:JSON.stringify(body)}:{})}));const set=r.headers.get('set-cookie');return {s:r.status,b:await r.json().catch(()=>({})),c:set?set.split(';')[0]:''};}
async function gir(u){let r=await req('auth','POST',{username:u,password:'Kaizen123!'});const c=r.c;if(r.b.user?.mustChange){const x=await req('auth','POST',{action:'password',oldPassword:'Kaizen123!',password:'YeniSifre-2026'},c);return x.c||c}return c}
(async()=>{
const adm=await gir('admin');
const surum=async()=>(await req('state','GET',undefined,adm)).b.version;
const oneri=async hesap=>req('command','POST',{action:'create',title:'Etiketler raf başında',problem:'Her vardiyada yirmi dakika etiket aranıyor.',solution:'Etiketler raf başına konsun, arama bitsin.',operation:'Sevkiyat',category:'Kalite',version:await surum()},adm,hesap);

// 1) Sekme 'calisan' ile açıldı, çerez artık 'admin': öneri açılmaz.
const v=await surum();
let r=await oneri('calisan');
assert.deepEqual([r.s,r.b.hesapDegisti],[409,true],JSON.stringify(r.b));assert.equal(await surum(),v,'hiçbir şey yazılmaz');
// Liste de yeni kişinin verisini eski adın altında göstermez.
r=await req('state','GET',undefined,adm,'calisan');assert.deepEqual([r.s,r.b.hesapDegisti,r.b.state],[409,true,undefined]);

// 2) Kendi hesabı, başlıksız eski sekme ve bozuk başlık eskisi gibi çalışır. Oturum yoksa yanıt yine 401.
for(const h of ['admin',undefined,'','%E0%A4%A'])assert.equal((await oneri(h)).s,200,'başlık: '+h);
assert.equal((await req('state','GET',undefined,'','calisan')).s,401);

// 3) Oturumla çalışan bütün uçlar bakar: yeni uç eklenince unutulmasın. Girişin kendisi (auth) ve dosya ucu (bağlantıyla açılır,
// öneriye ancak command ile bağlanır) dışarıda.
const disarida=['auth','attachment'];
for(const ad of fs.readdirSync('app/api')){const f=path.join('app/api',ad,'route.ts');if(!fs.existsSync(f)||disarida.includes(ad))continue;const k=fs.readFileSync(f,'utf8');
 if(/\bcurrent\(req\)|oturum\(req\)/.test(k))assert.ok(k.includes('baskaHesap('),f+' sekmenin hesabına bakmıyor');}
// İstemci de her isteği lib/istek.ts'ten geçirir.
for(const f of fs.readdirSync('app').filter(x=>x.endsWith('.tsx')))for(const m of fs.readFileSync('app/'+f,'utf8').matchAll(/\bfetch\(\s*["'`]\/api\/(\w+)/g))assert.equal(m[1],'auth','app/'+f+': /api/'+m[1]+' apiIstek ile çağrılmalı');
console.log('Hesap değişimi entegrasyonu geçti: eski sekmenin isteği yeni kişinin adına yazılmaz.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>sqlite.close());
