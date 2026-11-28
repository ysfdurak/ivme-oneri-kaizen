// Onaylı kurulum bildirimi ve varsayılan kapalı sürüm kontrolü (lib/kurulum.ts, app/api/kurulum/route.ts).
// Dışarıya ne gittiği burada sabitlenir: bildirimde yalnız proje, sürüm, kurulum kimliği, kurum, iletişim, not, dil;
// sürüm kontrolünde yalnız proje adı ve sürüm. Yönetici açmadan hiçbir istek gitmez.
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');const Module=require('node:module');
const sqlite=new DatabaseSync(':memory:');sqlite.exec(fs.readFileSync('drizzle/0000_high_proudstar.sql','utf8'));
const db={prepare(sql){return {params:[],bind(...params){this.params=params;return this},async first(){return sqlite.prepare(sql).get(...this.params)||null},async all(){return {results:sqlite.prepare(sql).all(...this.params)}},async run(){const r=sqlite.prepare(sql).run(...this.params);return {meta:{changes:Number(r.changes)}}}}},async batch(statements){sqlite.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());sqlite.exec('COMMIT');return r}catch(e){sqlite.exec('ROLLBACK');throw e}}};
const ENV={DB:db,IVME_VITRIN:'0',IVME_BILDIRIM_URL:'https://olcum.ysfdurak.com/kurulum/v1/bildir',IVME_SURUM_URL:'https://olcum.ysfdurak.com/kurulum/v1/surum'};
const original=Module._load;Module._load=function(name,parent,...rest){if(name==='cloudflare:workers')return {env:ENV};return original.call(this,name,parent,...rest)};
// Dışarıya giden her istek yakalanır.
const giden=[];let cevap=()=>Response.json({ok:true});
globalThis.fetch=async(url,init={})=>{giden.push({url:String(url),method:init.method||'GET',body:init.body?JSON.parse(init.body):null});return cevap(String(url))};
const auth=require('/tmp/kaizen-server-tests/app/api/auth/route.js');
const kurulum=require('/tmp/kaizen-server-tests/app/api/kurulum/route.js');
const {SURUM}=require('/tmp/kaizen-server-tests/lib/surum.js');
const {yeniMi}=require('/tmp/kaizen-server-tests/lib/kurulum.js');
let cookie='';const origin='https://oneri.sirket.test';
async function req(h,body,o=origin){const r=await h[body?'POST':'GET'](new Request(origin+'/api/x',{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json',Origin:o}:{}),...(cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})}));const set=r.headers.get('set-cookie');if(set)cookie=set.split(';')[0];return [r,await r.json()]}
(async()=>{
  // Sürüm üç yerde aynı: lib/surum.ts, package.json, CHANGELOG.md'nin ilk sürüm başlığı.
  assert.equal(JSON.parse(fs.readFileSync('package.json','utf8')).version,SURUM,'package.json sürümü');
  assert.match(fs.readFileSync('CHANGELOG.md','utf8'),new RegExp('^## \\['+SURUM.replace(/\./g,'\\.')+'\\]','m'),'CHANGELOG ilk sürüm');
  assert.equal(yeniMi('1.10.0','1.9.3'),true);assert.equal(yeniMi('1.0.0','1.0.0'),false);assert.equal(yeniMi('0.9.9','1.0.0'),false);

  // Oturumsuz ve yönetici olmayan reddedilir.
  let [r,b]=await req(kurulum);assert.equal(r.status,403);
  await req(auth,{username:'calisan',password:'Kaizen123!'});
  await req(auth,{action:'password',oldPassword:'Kaizen123!',password:crypto.randomUUID()});
  [r,b]=await req(kurulum);assert.equal(r.status,403,'çalışan göremez');
  await req(auth,{action:'logout'});cookie='';
  await req(auth,{username:'admin',password:'Kaizen123!'});
  [r,b]=await req(kurulum);assert.equal(r.status,403,'şifresini değiştirmemiş yönetici göremez');
  await req(auth,{action:'password',oldPassword:'Kaizen123!',password:crypto.randomUUID()});

  // Varsayılan: bildirim sorulmadı, sürüm kontrolü kapalı ve hiçbir istek gitmedi.
  [r,b]=await req(kurulum);assert.equal(r.status,200);
  assert.equal(b.surum,SURUM);assert.equal(b.bildirim.durum,'sorulmadi');assert.equal(b.surumKontrol.acik,false);assert.equal(b.surumKontrol.kullanilabilir,true);
  assert.equal(giden.length,0,'yönetici açmadan dışarı istek yok');

  // Başka siteden gönderim reddedilir.
  [r]=await req(kurulum,{action:'reddet'},'https://kotu.test');assert.equal(r.status,403);

  // Bildirim: kurum adı zorunlu, e-posta biçimi denetlenir.
  [r,b]=await req(kurulum,{action:'bildir',kurum:'x'});assert.equal(r.status,400);
  [r,b]=await req(kurulum,{action:'bildir',kurum:'Örnek Lojistik',iletisim:'yanlis'});assert.equal(r.status,400);
  assert.equal(giden.length,0);
  // Dış servis hata verirse durum değişmez.
  cevap=()=>new Response('x',{status:500});
  [r,b]=await req(kurulum,{action:'bildir',kurum:'Örnek Lojistik'});assert.equal(r.status,400);assert.match(b.error,/gönderilemedi/);
  cevap=()=>Response.json({ok:true});giden.length=0;
  [r,b]=await req(kurulum,{action:'bildir',kurum:'Örnek Lojistik A.Ş.',iletisim:'bt@ornek.test',not:'Pilot',gizli:'gitmemeli'});
  assert.equal(r.status,200);assert.equal(b.bildirim.durum,'gonderildi');assert.equal(b.bildirim.kurum,'Örnek Lojistik A.Ş.');
  assert.equal(giden.length,1);assert.equal(giden[0].url,ENV.IVME_BILDIRIM_URL);assert.equal(giden[0].method,'POST');
  assert.deepEqual(Object.keys(giden[0].body).sort(),['dil','iletisim','kimlik','kurum','not','p','surum'],'yalnız bu alanlar gider');
  assert.equal(giden[0].body.p,'ivme');assert.equal(giden[0].body.surum,SURUM);assert.match(giden[0].body.kimlik,/^[0-9a-f-]{36}$/);

  // Sürüm kontrolü: açılınca yalnız proje ve sürüm sorulur; günde bir kezden sık sorulmaz.
  giden.length=0;cevap=()=>Response.json({surum:'9.9.9',guvenlik:true,adres:'https://github.com/ysfdurak/ivme-oneri-kaizen/releases'});
  [r,b]=await req(kurulum,{action:'surumKontrol',acik:true});
  assert.equal(r.status,200);assert.equal(b.surumKontrol.acik,true);assert.equal(b.surumKontrol.sonuc.yeni,true);assert.equal(b.surumKontrol.sonuc.guvenlik,true);
  assert.equal(giden.length,1);const u=new URL(giden[0].url);
  assert.equal(u.origin+u.pathname,ENV.IVME_SURUM_URL);assert.deepEqual([...u.searchParams.keys()].sort(),['p','s']);assert.equal(giden[0].body,null);
  [r,b]=await req(kurulum);assert.equal(giden.length,1,'24 saat dolmadan tekrar sorulmaz');
  [r,b]=await req(kurulum,{action:'simdiKontrol'});assert.equal(giden.length,2,'"Şimdi denetle" sorar');
  // Kötü yanıt: sürüm bilgisi biçimsizse ve adres https değilse kullanılmaz.
  cevap=()=>Response.json({surum:'<b>1</b>',adres:'javascript:alert(1)'});
  [r,b]=await req(kurulum,{action:'simdiKontrol'});assert.ok(b.surumKontrol.sonuc.hata);assert.equal(b.surumKontrol.sonuc.adres,undefined);
  // Kapatınca bir daha sorulmaz.
  [r,b]=await req(kurulum,{action:'surumKontrol',acik:false});giden.length=0;
  [r,b]=await req(kurulum);assert.equal(b.surumKontrol.acik,false);assert.equal(giden.length,0);

  // İlk kurulum listesi: yalnız tanınan adımlar elle işaretlenir, geri alınabilir; e-posta sağlayıcısı durumu döner.
  [r,b]=await req(kurulum);assert.deepEqual(b.adimlar,{});assert.equal(b.eposta,false);
  [r,b]=await req(kurulum,{action:'adim',anahtar:'liste',tamam:true});assert.equal(r.status,200);assert.equal(b.adimlar.liste,true);
  [r,b]=await req(kurulum,{action:'adim',anahtar:'baska',tamam:true});assert.equal(r.status,400);
  [r,b]=await req(kurulum,{action:'adim',anahtar:'liste',tamam:false});assert.deepEqual(b.adimlar,{});
  ENV.EMAIL_PROVIDER='graph';[r,b]=await req(kurulum);assert.equal(b.eposta,true);delete ENV.EMAIL_PROVIDER;
  assert.equal(giden.length,0,'adımlar dışarıya bir şey göndermez');

  // Adres tanımsız ya da https değilse bölüm görünmez, istek gitmez.
  ENV.IVME_BILDIRIM_URL='http://duz.test/x';ENV.IVME_SURUM_URL='';
  [r,b]=await req(kurulum);assert.equal(b.bildirim.acik,false);assert.equal(b.surumKontrol.kullanilabilir,false);
  // Vitrinde bu uç hiç çalışmaz.
  ENV.IVME_VITRIN='1';[r,b]=await req(kurulum);assert.deepEqual(b,{vitrin:true});
  console.log('Kurulum bildirimi ve sürüm kontrolü geçti: yalnız yönetici, yalnız açıkça onaylanınca, yalnız belirlenen alanlar.');
})().catch(e=>{console.error(e);process.exit(1)});
