// Kör testte çıkan acil hatalar (29 Aralık 2026):
// 1) Yanıtı yolda kaybolan öneri yeniden gönderilince ikinci öneri açılıyordu.
// 2) Sabah görevi kurulu kurumda, önceden girilen izin günü gelince açık işler müdüre geçmiyordu (günlük iş bugünü
//    "yapıldı" diye işaretliyor, taşıma yalnız ekran açılışındaki yoldaydı).
// 3) İlk girişte verilen şifrenin aynısı "yeni şifre" olarak kabul ediliyordu.
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');const Module=require('node:module');
const sqlite=new DatabaseSync(':memory:');sqlite.exec(fs.readFileSync('drizzle/0000_high_proudstar.sql','utf8'));
const db={prepare(sql){return {params:[],bind(...params){this.params=params;return this},async first(){return sqlite.prepare(sql).get(...this.params)||null},async all(){return {results:sqlite.prepare(sql).all(...this.params)}},async run(){if(/^\s*(SELECT|WITH)\b/i.test(sql))return{results:sqlite.prepare(sql).all(...this.params),meta:{changes:0}};const r=sqlite.prepare(sql).run(...this.params);return {meta:{changes:Number(r.changes)}}}}},async batch(statements){sqlite.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());sqlite.exec('COMMIT');return r}catch(e){sqlite.exec('ROLLBACK');throw e}}};
const original=Module._load;Module._load=function(name,parent,...rest){if(name==='cloudflare:workers')return {env:{DB:db,NOTIFY_CRON_SECRET:'gizli'}};return original.call(this,name,parent,...rest)};
const R=n=>require('/tmp/kaizen-server-tests/app/api/'+n+'/route.js');
const handlers={auth:R('auth'),state:R('state'),command:R('command'),notify:R('notify')};
let cookie='';const origin='https://kaizen.test';
async function req(route,body,ek={}){const r=await handlers[route][body?'POST':'GET'](new Request(origin+'/api/'+route,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json','Origin':origin}:{}),...(cookie?{'Cookie':cookie}:{}),...ek},...(body?{body:JSON.stringify(body)}:{})}));const set=r.headers.get('set-cookie');if(set)cookie=set.split(';')[0];return [r,await r.json()];}
const ESKI='Kaizen123!',YENI='YeniSifre-2026';
async function login(u){await req('auth',{action:'logout'});let [,b]=await req('auth',{username:u,password:ESKI});if(!b.user)[,b]=await req('auth',{username:u,password:YENI});if(b.user?.mustChange)await req('auth',{action:'password',oldPassword:ESKI,password:YENI});return b;}
const gun=n=>new Date(Date.now()+3*3600e3+n*86400e3).toISOString().slice(0,10);
(async()=>{
let r,b;
// ── 3) Şifre
await login('admin');
[r,b]=await req('auth',{action:'password',oldPassword:YENI,password:YENI});
assert.equal(r.status,400,'şimdiki şifre yeni şifre olamaz');assert.match(b.error,/farklı/);
[r,b]=await req('auth',{action:'password',oldPassword:'yanlis-sifre-1',password:'yanlis-sifre-1'});
assert.match(b.error,/Mevcut şifre yanlış/,'yanlış eski şifrede asıl neden yazar');
[r,b]=await req('state');const t=b.users.find(u=>u.role==='employee');
[r,b]=await req('command',{action:'resetPassword',version:b.version,userId:t.id});assert.equal(r.status,200,JSON.stringify(b));
const gecici=b.temp.password;const yonetici=cookie;
cookie='';[r,b]=await req('auth',{username:t.username,password:gecici});assert.ok(b.user.mustChange);
[r,b]=await req('auth',{action:'password',oldPassword:gecici,password:gecici});assert.equal(r.status,400,'geçici şifre kalıcı şifre olamaz');
assert.equal(sqlite.prepare('SELECT must_change m FROM users WHERE id=?').get(t.id).m,1,'kişi hâlâ şifre belirlemek zorunda');
[r,b]=await req('auth',{action:'password',oldPassword:gecici,password:'Kendi-Sifrem-26'});assert.equal(r.status,200);
// ── 1) Yinelenen gönderim
[r,b]=await req('state');let v=b.version;const bolum=b.state.operations[0];
const oneri=(k,ek={})=>({action:'create',version:v,title:'Rampa önüne yön çizgisi',problem:'Araçlar rampada karşılaşıyor.',solution:'Tek yön çizgisi çekilsin.',operation:bolum,gonderim:k,...ek});
const say=()=>sqlite.prepare("SELECT COUNT(*) n FROM ws_proposal WHERE ws='main'").get().n;const n0=say();
const K='a'.repeat(32);
[r,b]=await req('command',oneri(K));assert.equal(r.status,200,JSON.stringify(b));const ilk=b.id;assert.ok(!b.tekrar);
[r,b]=await req('command',oneri(K));assert.equal(r.status,200);assert.equal(b.id,ilk,'yinelenen gönderim ilk öneriyi döner');assert.equal(b.tekrar,true);
assert.equal(say(),n0+1,'ikinci öneri açılmaz');
const iki=await Promise.all(['b','b','b'].map(h=>req('command',oneri(h.repeat(32),{title:'Aynı anda üç istek'}))));
assert.equal(new Set(iki.map(x=>x[1].id)).size,1,'aynı anda gelen aynı gönderim tek öneri: '+JSON.stringify(iki.map(x=>x[1])));assert.equal(say(),n0+2);
[r,b]=await req('command',oneri('c'.repeat(32)));assert.notEqual(b.id,ilk,'yeni kimlik yeni öneridir');
[r,b]=await req('command',oneri(undefined));assert.equal(r.status,200,'kimlik göndermeyen eski ekran çalışır');
[r,b]=await req('command',oneri("x' OR 1=1"));assert.equal(r.status,200,'bozuk kimlik yok sayılır');assert.equal(say(),n0+5);
assert.ok(!sqlite.prepare("SELECT data FROM ws_proposal WHERE id=?").get(ilk).data.includes(K),'kimlik öneri kaydına yazılmaz');
cookie=yonetici;[r,b]=await req('state');v=b.version;
[r,b]=await req('command',oneri(K));assert.notEqual(b.id,ilk,'kimlik kişiye bağlıdır: başkasının önerisi dönmez');
// ── 2) İzin günü sabah görevinden sonra da işler müdüre geçer
[r,b]=await req('state');
const acik=b.state.proposals.find(p=>{const s=b.users.find(u=>u.id===p.owner);return s&&s.role==='operation'&&s.manager&&!['Tamamlandı','Reddedildi','İptal edildi','Uygulanamadı','Revizyon bekliyor'].includes(p.status)});
assert.ok(acik,'örnek veride bölüm sorumlusunda açık iş var');const sorumlu=acik.owner,mudur=b.users.find(u=>u.id===sorumlu).manager;
[r,b]=await req('command',{action:'leaveSettings',version:b.version,mode:'manager'});assert.equal(r.status,200,JSON.stringify(b));
[r,b]=await req('command',{action:'leave',version:b.version,userId:sorumlu,from:gun(1),to:gun(3)});assert.equal(r.status,200,JSON.stringify(b));
const sahip=()=>JSON.parse(sqlite.prepare("SELECT data FROM ws_proposal WHERE id=?").get(acik.id).data).owner;
assert.equal(sahip(),sorumlu,'izin yarın başlıyor, iş yerinde');
// Ertesi gün: izin bugüne çekilir, günlük iş dün yapılmış sayılır.
const ayar=JSON.parse(sqlite.prepare("SELECT data FROM ws_doc WHERE ws='main' AND k='settings'").get().data);ayar.leaves[sorumlu]={from:gun(0),to:gun(2)};
sqlite.prepare("UPDATE ws_doc SET data=? WHERE ws='main' AND k='settings'").run(JSON.stringify(ayar));
sqlite.prepare("INSERT INTO kv (k,v) VALUES ('daily',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").run(gun(-1));
const oturum=cookie;cookie='';
[r,b]=await req('notify',{action:'run'},{'X-Ivme-Cron':'gizli'});assert.equal(r.status,200,JSON.stringify(b));cookie=oturum;
assert.equal(sahip(),mudur,'sabah görevi izindekinin işini müdürüne geçirir');
await req('state');assert.equal(sahip(),mudur);
console.log('Kör test acil integration passed: no duplicate proposal on resend, leave hand-over in the morning job, temporary password cannot be reused.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>sqlite.close());
