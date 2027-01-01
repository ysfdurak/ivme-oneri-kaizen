// İki sekmede aynı kişinin Düzenle formu (hoyrat test, 31 Aralık 2026): form kaydın tamamını gönderiyordu. İkinci sekme yalnız
// adı düzeltse bile birinci sekmede pasife alınan kişi yeniden aktif oluyor, rolü, yöneticisi ve e-postası eskisine dönüyordu.
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');const Module=require('node:module');
const sqlite=new DatabaseSync(':memory:');sqlite.exec(fs.readFileSync('drizzle/0000_high_proudstar.sql','utf8'));
const db={prepare(sql){return {params:[],bind(...params){this.params=params;return this},async first(){return sqlite.prepare(sql).get(...this.params)||null},async all(){return {results:sqlite.prepare(sql).all(...this.params)}},async run(){if(/^\s*(SELECT|WITH)\b/i.test(sql))return{results:sqlite.prepare(sql).all(...this.params),meta:{changes:0}};const r=sqlite.prepare(sql).run(...this.params);return {meta:{changes:Number(r.changes)}}}}},async batch(statements){sqlite.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());sqlite.exec('COMMIT');return r}catch(e){sqlite.exec('ROLLBACK');throw e}}};
const original=Module._load;Module._load=function(name,parent,...rest){if(name==='cloudflare:workers')return {env:{DB:db}};return original.call(this,name,parent,...rest)};
const B='/tmp/kaizen-server-tests/';const R=n=>require(B+'app/api/'+n+'/route.js');
const handlers={auth:R('auth'),state:R('state'),command:R('command')};const origin='https://kaizen.test';
async function req(route,body,cookie=''){const r=await handlers[route][body?'POST':'GET'](new Request(origin+'/api/'+route,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json',Origin:origin}:{}),...(cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})}));const set=r.headers.get('set-cookie');return {s:r.status,b:await r.json(),c:set?set.split(';')[0]:''};}
async function gir(u){let r=await req('auth',{username:u,password:'Kaizen123!'});const c=r.c;if(r.b.user?.mustChange){const x=await req('auth',{action:'password',oldPassword:'Kaizen123!',password:'YeniSifre-2026'},c);return x.c||c}return c}
const durum=async c=>(await req('state',undefined,c)).b;
const yap=async(c,b)=>req('command',{version:(await durum(c)).version,...b},c);

(async()=>{
const adm=await gir('admin');
const kisi=async()=>(await durum(adm)).users.find(x=>x.id==='teknik');
// Ekrandaki Düzenle: kaydın tamamı ve açıldığı andaki hâli (app/uygulama.tsx › open("user")).
const form=(u,degisen)=>({action:'user',...u,userId:u.id,active:!!u.active,gorulen:u,...degisen});
const ilk=await kisi();

// 1) A pasife alır, yöneticisini, rolünü ve e-postasını değiştirir; B'nin eski formunda yalnız ad değişir.
let r=await yap(adm,form(ilk,{active:false,role:'employee',manager:'admin',email:'teknik@ornek.test'}));assert.equal(r.s,200,JSON.stringify(r.b));
r=await yap(adm,form(ilk,{name:'Serkan Aydın B.'}));assert.equal(r.s,200,JSON.stringify(r.b));
let k=await kisi();
assert.deepEqual([k.name,!!k.active,k.role,k.manager,k.email],['Serkan Aydın B.',false,'employee','admin','teknik@ornek.test'],'eski form yalnız değişen alanı yazar; pasif kişi pasif kalır');
assert.equal((await req('auth',{username:'teknik',password:'Kaizen123!'})).b.user,undefined,'pasif kişi giriş yapamaz');

// 2) İki sekme aynı alanı farklı değiştirdiyse ikincisi durur, alanın adı söylenir, hiçbir şey yazılmaz.
const acik=await kisi();
r=await yap(adm,form(acik,{name:'Birinci Ad'}));assert.equal(r.s,200);
r=await yap(adm,form(acik,{name:'İkinci Ad',email:'yeni@ornek.test'}));assert.equal(r.s,409);assert.match(r.b.error,/Ad soyad/);
k=await kisi();assert.deepEqual([k.name,k.email],['Birinci Ad','teknik@ornek.test'],'çakışan form yarım yazılmaz');
// Aynı değere değiştirmek çakışma değildir.
r=await yap(adm,form(acik,{name:'Birinci Ad'}));assert.equal(r.s,200);

// 3) Güncel formdan bilerek yeniden aktif etmek, alanı boşaltmak ve bölümü değiştirmek çalışır.
const bolum=(await durum(adm)).state.settings.org.departments.find(d=>d.name!==k.department);
r=await yap(adm,form(await kisi(),{active:true,email:'',department:bolum.name}));assert.equal(r.s,200,JSON.stringify(r.b));
k=await kisi();assert.deepEqual([!!k.active,k.email,k.department,k.directorate],[true,'',bolum.name,bolum.directorate]);
// Bölüm bu arada değiştiyse eski form onu ve müdürlüğünü geri çevirmez.
r=await yap(adm,form({...k,department:ilk.department,directorate:ilk.directorate},{role:'operation'}));assert.equal(r.s,200,JSON.stringify(r.b));
k=await kisi();assert.deepEqual([k.role,k.department,k.directorate],['operation',bolum.name,bolum.directorate]);

// 3b) Direktörlük departmandan gelmez, ayrı seçilir: adı kişinin departmanıyla aynı olsa da seçilen yazılır.
{const s=await durum(adm),org=s.state.settings.org;k=await kisi();
 r=await yap(adm,{action:'defineOrg',org:{...org,levels:{...org.levels,division:true},directorates:org.directorates.map(d=>({...d,division:k.department})),divisions:[{name:k.department,group:''},{name:'Başka Direktörlük',group:''}]}});assert.equal(r.s,200,JSON.stringify(r.b));
 r=await yap(adm,form(k,{role:'director',directorate:k.department}));assert.equal(r.s,200,'departmanla aynı adlı direktörlük: '+JSON.stringify(r.b));
 const y=await kisi();assert.deepEqual([y.role,y.directorate],['director',k.department]);
 r=await yap(adm,form(y,{directorate:'Başka Direktörlük'}));assert.equal(r.s,200,JSON.stringify(r.b));assert.equal((await kisi()).directorate,'Başka Direktörlük','direktörlük değişikliği yazılır');
 r=await yap(adm,form(y,{name:'Eski Form'}));k=await kisi();assert.deepEqual([k.name,k.directorate],['Eski Form','Başka Direktörlük'],'eski form direktörlüğü geri çevirmez');
 r=await yap(adm,form(k,{role:'operation',department:bolum.name}));assert.equal(r.s,200,JSON.stringify(r.b));k=await kisi();assert.equal(k.directorate,bolum.directorate);}

// 4) Aynı anda gelen iki kayıt: biri yazılır, öteki 409 alır ya da sıradan sonra uygulanır; değişiklik sessizce kaybolmaz.
const v=(await durum(adm)).version,once=await kisi();
const iki=await Promise.all([{name:'Eşzamanlı Ad'},{email:'es@ornek.test'}].map(d=>req('command',{version:v,...form(once,d)},adm)));
k=await kisi();assert.ok(iki.some(x=>x.s===200));
assert.deepEqual([k.name,k.email],[iki[0].s===200?'Eşzamanlı Ad':once.name,iki[1].s===200?'es@ornek.test':''],JSON.stringify(iki.map(x=>x.s)));

// 4b) Pasife alınan kişinin aynı adlı öteki etkin hesabı söylenir (büyük harf, boşluk ve Unicode yazımı farkı önemsiz), kapatılmaz.
{const t=await kisi(),yeni=(username,name)=>yap(adm,{action:'user',username,name,department:t.department,directorate:t.directorate,role:'employee',manager:''});
 const ad='Serkan Aydın Ünal';r=await yap(adm,form(t,{name:ad}));assert.equal(r.s,200);
 for(const [u,n] of [['serkan.iki',ad.normalize('NFD').toUpperCase()],['serkan.pasif',ad],['baska.kisi','Serkan Aydin']])assert.equal((await yeni(u,n)).s,200);
 const bul=async u=>(await durum(adm)).users.find(x=>x.username===u);
 r=await yap(adm,form(await bul('serkan.pasif'),{active:false}));assert.deepEqual(r.b.ayniAdli.sort(),['serkan.iki',t.username].sort());
 r=await yap(adm,form(await bul(t.username),{active:false}));assert.deepEqual(r.b.ayniAdli,['serkan.iki']);assert.ok((await bul('serkan.iki')).active,'kapatılmaz');
 r=await yap(adm,form(await bul('baska.kisi'),{active:false}));assert.equal(r.b.ayniAdli,undefined);
 r=await yap(adm,form(await kisi(),{active:true,name:'Serkan Son'}));assert.equal(r.s,200);}

// 5) Güncellemeden önce açılmış sekme (gorulen göndermez) kırılmaz.
const {gorulen,...eskiSekme}=form(await kisi(),{name:'Eski Sekme'});r=await yap(adm,eskiSekme);assert.equal(r.s,200,JSON.stringify(r.b));assert.equal((await kisi()).name,'Eski Sekme');
console.log('Kullanıcı iki sekme entegrasyonu geçti: eski form yalnız değişen alanı yazar, çakışan alanda durur, pasif kişi geri açılmaz.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>sqlite.close());
