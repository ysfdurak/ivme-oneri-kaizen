// Kurum kipinde bin kişinin aynı anda kullandığı an (14 Aralık 2026, gece ortak yük testinde 2 GB'ta OOM):
// - Aynı anda gelen yazmalar sırayla işlenir: hepsi kaydedilir, hiçbiri "Sistem şu an yoğun" (409) almaz.
// - "Değişiklik var mı?" sorusu kullanıcı listesi değişmediyse listeyi göndermez (bin kişide ~200 KB'tı).
// - Kayıt değişse de liste güncelse liste gönderilmez; liste değişince (kişi eklendi, şifre sıfırlandı) gönderilir.
// - Başarılı giriş listeyi değiştirmez (hata sayacı listede görünmez).
// - Önbellekteki ortak durum bir kullanıcının görünümüyle bozulmaz (yönetici denetim kaydını görmeye devam eder).
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const Module=require('node:module');
const sqlite=new DatabaseSync(':memory:');
// D1 gibi her sorgu bir G/Ç beklemesidir (setImmediate): aynı anda gelen istekler sorgu aralarında iç içe geçer.
const io=()=>new Promise((ok)=>setImmediate(ok));
const db={prepare(sql){return {params:[],bind(...params){this.params=params;return this},async first(){await io();return sqlite.prepare(sql).get(...this.params)||null},async all(){await io();return {results:sqlite.prepare(sql).all(...this.params)}},async run(){await io();const r=sqlite.prepare(sql).run(...this.params);return {meta:{changes:Number(r.changes)}}}}},async batch(statements){sqlite.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());sqlite.exec('COMMIT');return r}catch(e){sqlite.exec('ROLLBACK');throw e}}};
const ENV={DB:db,IVME_VITRIN:'0',IVME_DEMO:'0',IVME_ILK_SIFRE:'Kurum-Ilk-Sifre-2026'};
const original=Module._load;Module._load=function(name,parent,...rest){if(name==='cloudflare:workers')return {env:ENV};return original.call(this,name,parent,...rest)};
const auth=require('/tmp/kaizen-server-tests/app/api/auth/route.js');
const state=require('/tmp/kaizen-server-tests/app/api/state/route.js');
const command=require('/tmp/kaizen-server-tests/app/api/command/route.js');
const origin='https://oneri.sirket.test';
async function req(h,body,cookie,yol='/api/x'){const r=await h[body?'POST':'GET'](new Request(origin+yol,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json',Origin:origin}:{}),...(cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})}));const set=r.headers.get('set-cookie');const text=await r.text();return {r,b:JSON.parse(text),cookie:set?set.split(';')[0]:cookie,bayt:text.length}}
const PAROLA='Yuk-Kurum-Parola-2026';
async function gir(ad,sifre){const x=await req(auth,{username:ad,password:sifre});assert.equal(x.r.status,200,ad+' giremedi');return x.cookie}
(async()=>{
  // Kurum: yönetici, bir bölüm, 20 çalışan (ilk girişte şifrelerini değiştirirler)
  let c=await gir('admin',ENV.IVME_ILK_SIFRE);
  let x=await req(auth,{action:'password',oldPassword:ENV.IVME_ILK_SIFRE,password:PAROLA},c);assert.equal(x.r.status,200);const admin=x.cookie;
  x=await req(state,null,admin);x=await req(command,{action:'operation',version:x.b.version,operation:'Sevkiyat'},admin);assert.equal(x.r.status,200,JSON.stringify(x.b));
  const satirlar=Array.from({length:20},(_,i)=>({name:'Yük Kişi '+(i+1),username:'yk'+String(i+1).padStart(4,'0'),department:'Sevkiyat',directorate:'Lojistik Müdürlüğü',role:'Çalışan'}));
  x=await req(command,{action:'importUsers',rows:satirlar,addDepts:true},admin);assert.equal(x.r.status,200,JSON.stringify(x.b));
  const calisanlar=[];
  for(const k of x.b.created){const g=await gir(k.username,k.password);const y=await req(auth,{action:'password',oldPassword:k.password,password:PAROLA},g);assert.equal(y.r.status,200);calisanlar.push(y.cookie)}

  // 1) Liste sürümü: ilk okuma listeyi ve sürümünü verir; aynı sürümle soru küçük yanıt alır, liste gelmez.
  x=await req(state,null,calisanlar[0]);assert.equal(x.r.status,200);assert.ok(Array.isArray(x.b.users)&&x.b.users.length===21,'ilk okumada liste gelir');
  assert.equal(typeof x.b.usersRev,'string','yanıtta liste sürümü (usersRev) var');
  let {version,usersRev}=x.b;
  x=await req(state,null,calisanlar[0],`/api/state?v=${version}&u=${usersRev}`);
  assert.equal(x.b.unchanged,true);assert.equal(x.b.users,undefined,'liste değişmediyse "değişiklik var mı?" yanıtında liste yok');
  assert.ok(x.bayt<200,`değişiklik yoksa yanıt küçük olmalı (${x.bayt} bayt)`);
  // Eski istemci (u göndermeyen) listeyi yine alır.
  x=await req(state,null,calisanlar[0],`/api/state?v=${version}`);assert.equal(x.b.unchanged,true);assert.equal(x.b.users.length,21);

  // 2) Başarılı giriş listeyi değiştirmez.
  await gir('yk0002',PAROLA);
  x=await req(state,null,calisanlar[0],`/api/state?v=${version}&u=${usersRev}`);assert.equal(x.b.users,undefined,'giriş liste sürümünü artırmamalı');

  // 3) Aynı anda 20 öneri: hepsi kaydedilir, hiçbiri 409 almaz; sürüm 20 artar.
  const sonuc=await Promise.all(calisanlar.map((ck,i)=>req(command,{action:'create',version,title:'Aynı anda öneri '+i,problem:'Rampa önünde palet bekliyor.',solution:'Bekleme alanını ikiye ayıralım.',operation:'Sevkiyat'},ck)));
  const kodlar=sonuc.map((s)=>s.r.status);
  assert.deepEqual(kodlar.filter((k)=>k!==200),[],'aynı anda gelen yazmalar sırayla işlenmeli, 409 olmamalı: '+JSON.stringify(sonuc.filter((s)=>s.r.status!==200).map((s)=>s.b.error).slice(0,3)));
  x=await req(state,null,admin);assert.equal(x.b.state.proposals.length,20,'20 önerinin hepsi kayıtta');assert.equal(x.b.version,version+20);

  // 4) Kayıt değişti, liste aynı: tam yanıt gelir ama liste gelmez.
  x=await req(state,null,calisanlar[0],`/api/state?v=${version}&u=${usersRev}`);
  assert.equal(x.b.unchanged,undefined);assert.ok(x.b.state.proposals.length>=1);assert.equal(x.b.users,undefined,'liste güncelse tam yanıtta da liste yok');
  version=x.b.version;

  // 5) Liste değişince (yönetici şifre sıfırladı: şifre değiştirme zorunluluğu listede görünür) liste ve yeni sürüm gelir.
  const yk3=sqlite.prepare("SELECT id FROM users WHERE username='yk0003'").get().id;
  x=await req(command,{action:'resetPassword',userId:yk3},admin);assert.equal(x.r.status,200,JSON.stringify(x.b));
  x=await req(state,null,calisanlar[0],`/api/state?v=${version}&u=${usersRev}`);
  assert.equal(x.b.unchanged,true);assert.ok(Array.isArray(x.b.users),'liste değişti: liste gelmeli');assert.notEqual(x.b.usersRev,usersRev);
  usersRev=x.b.usersRev;
  // Veritabanına doğrudan yazılan değişiklik de (tetikleyici) listeyi yeniler.
  sqlite.prepare("UPDATE users SET name='Yeni Ad' WHERE username='yk0004'").run();
  x=await req(state,null,calisanlar[0],`/api/state?v=${version}&u=${usersRev}`);
  assert.ok(x.b.users&&x.b.users.some((u)=>u.name==='Yeni Ad'),'doğrudan yazılan ad değişikliği listede');

  // 6) Önbellekteki ortak durum görünümlerle bozulmaz: çalışan denetim kaydını görmez, yönetici sonra yine görür.
  x=await req(state,null,admin);const denetim=x.b.state.audit.length;assert.ok(denetim>0,'yöneticide denetim kaydı var');
  x=await req(state,null,calisanlar[0]);assert.deepEqual(x.b.state.audit,[]);
  x=await req(state,null,admin);assert.equal(x.b.state.audit.length,denetim,'çalışanın görünümü ortak durumu değiştirmemeli');
  assert.equal(x.b.state.proposals.length,20);

  // 7) Bozuk gövde istemci hatasıdır: 400, sunucu hatası (500) değil.
  for(const govde of ['{bozuk','[1,2]','null']){
    const r=await auth.POST(new Request(origin+'/api/auth',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:govde}));
    assert.equal(r.status,400,'giriş bozuk gövde: '+govde);
    const k=await command.POST(new Request(origin+'/api/command',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,Cookie:admin},body:govde}));
    assert.equal(k.status,400,'komut bozuk gövde: '+govde);assert.equal((await k.json()).error,'Geçersiz istek.');
  }

  // 8) Sıra: aynı anda en çok sınır kadar iş.
  const {Sira}=require('/tmp/kaizen-server-tests/lib/sira.js');
  const s=new Sira(2);let ayni=0,enCok=0;
  await Promise.all(Array.from({length:10},()=>s.run(async()=>{ayni++;enCok=Math.max(enCok,ayni);await new Promise((ok)=>setTimeout(ok,5));ayni--;})));
  assert.equal(enCok,2);assert.deepEqual(s.durum,{calisan:0,bekleyen:0});
  console.log('Kurum yük testi koruması geçti: 20 eşzamanlı yazma 409sız, değişmeyen liste gönderilmiyor, liste değişince geliyor, ortak durum bozulmuyor, bozuk gövde 400.');
})().catch(e=>{console.error(e);process.exit(1)});
