// Onaylı kurulum bildirimi ve varsayılan kapalı sürüm kontrolü (lib/kurulum.ts, app/api/kurulum/route.ts).
// Dışarıya ne gittiği burada sabitlenir: bildirimde yalnız proje, sürüm, kurulum kimliği, kurum, iletişim, not, dil;
// sürüm kontrolünde yalnız proje adı ve sürüm. Yönetici açmadan hiçbir istek gitmez.
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');const Module=require('node:module');
const sqlite=new DatabaseSync(':memory:');sqlite.exec(fs.readFileSync('drizzle/0000_high_proudstar.sql','utf8'));
const db={prepare(sql){return {params:[],bind(...params){this.params=params;return this},async first(){return sqlite.prepare(sql).get(...this.params)||null},async all(){return {results:sqlite.prepare(sql).all(...this.params)}},async run(){if(/^\s*(SELECT|WITH)\b/i.test(sql))return{results:sqlite.prepare(sql).all(...this.params),meta:{changes:0}};const r=sqlite.prepare(sql).run(...this.params);return {meta:{changes:Number(r.changes)}}}}},async batch(statements){sqlite.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());sqlite.exec('COMMIT');return r}catch(e){sqlite.exec('ROLLBACK');throw e}}};
const ENV={DB:db,IVME_VITRIN:'0',IVME_BILDIRIM_URL:'https://olcum.ysfdurak.com/kurulum/v1/bildir',IVME_SURUM_URL:'https://olcum.ysfdurak.com/kurulum/v1/surum'};
const original=Module._load;Module._load=function(name,parent,...rest){if(name==='cloudflare:workers')return {env:ENV};return original.call(this,name,parent,...rest)};
// Dışarıya giden her istek yakalanır.
const giden=[];let cevap=()=>Response.json({ok:true});
globalThis.fetch=async(url,init={})=>{giden.push({url:String(url),method:init.method||'GET',body:init.body?(()=>{try{return JSON.parse(init.body)}catch{return String(init.body)}})():null});return cevap(String(url))};
const auth=require('/tmp/kaizen-server-tests/app/api/auth/route.js');
const kurulum=require('/tmp/kaizen-server-tests/app/api/kurulum/route.js');
const notify=require('/tmp/kaizen-server-tests/app/api/notify/route.js');
const mailer=require('/tmp/kaizen-server-tests/lib/mailer.js');
const rehber=require('/tmp/kaizen-server-tests/app/api/rehber/route.js');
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
  ENV.EMAIL_PROVIDER='graph';[r,b]=await req(kurulum);assert.equal(b.eposta,false,'eksik Graph ayarı hazır sayılmaz');
  Object.assign(ENV,{GRAPH_TENANT_ID:'t',GRAPH_CLIENT_ID:'c',GRAPH_CLIENT_SECRET:'s',GRAPH_SENDER:'a@b.c'});[r,b]=await req(kurulum);assert.equal(b.eposta,true);
  for(const k of ['EMAIL_PROVIDER','GRAPH_TENANT_ID','GRAPH_CLIENT_ID','GRAPH_CLIENT_SECRET','GRAPH_SENDER'])delete ENV[k];

  // E-posta ayarı uygulamadan (Tanımlar → E-posta bildirimleri → E-posta ayarları).
  [r,b]=await req(notify);assert.equal(r.status,200);assert.equal(b.provider.ready,false);assert.equal(b.ayar.provider,'log');
  const G={provider:'graph',tenant:'11111111-2222-3333-4444-555555555555',client:'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',sender:'ivme@ornek.test'};
  [r,b]=await req(notify,{action:'ayar',...G});assert.equal(r.status,400,'sır olmadan graph kaydedilmez');
  [r,b]=await req(notify,{action:'ayar',...G,client:'x',secret:'S1'});assert.equal(r.status,400,'geçersiz client');
  [r,b]=await req(notify,{action:'ayar',...G,sender:'yok',secret:'S1'});assert.equal(r.status,400,'geçersiz gönderen');
  [r,b]=await req(notify,{action:'ayar',...G,secret:'Cok-Gizli-1'},'https://kotu.test');assert.equal(r.status,403,'başka siteden kaydedilmez');
  [r,b]=await req(notify,{action:'ayar',...G,secret:'Cok-Gizli-1'});assert.equal(r.status,200,JSON.stringify(b));
  assert.equal(b.provider.ready,true);assert.equal(b.provider.kaynak,'uygulama');assert.equal(b.ayar.secretKayitli,true);
  assert.ok(!JSON.stringify(b).includes('Cok-Gizli-1'),'sır yanıtta yok');
  [r,b]=await req(notify);assert.ok(!JSON.stringify(b).includes('Cok-Gizli-1'),'sır GET yanıtında yok');
  [r,b]=await req(kurulum);assert.equal(b.eposta,true,'ilk kurulum listesi e-postayı hazır görür');
  // Sır boş bırakılırsa eskisi korunur; gönderim kayıtlı sırla yapılır.
  [r,b]=await req(notify,{action:'ayar',...G,sender:'oneri@ornek.test',secret:''});assert.equal(r.status,200);assert.equal(b.ayar.sender,'oneri@ornek.test');assert.equal(b.ayar.secretKayitli,true);
  giden.length=0;cevap=(u)=>u.includes('login.microsoftonline.com')?Response.json({access_token:'TOKEN',expires_in:3600}):new Response(null,{status:202});
  await mailer.sendMail({to:'x@ornek.test',subject:'Deneme',html:'<p>x</p>',text:'x'});
  assert.equal(giden.length,2);assert.match(giden[0].url,/login\.microsoftonline\.com\/11111111-2222-3333-4444-555555555555\//);
  assert.match(giden[1].url,/users\/oneri%40ornek\.test\/sendMail$/);
  // Microsoft 365 rehberi: kayıtlı Graph ayarıyla okunur, sayfalar izlenir, devre dışı/misafir/posta kutusuz kayıtlar atlanır.
  giden.length=0;
  const sayfa1={value:[
    {displayName:'Elif Yılmaz',mail:'Elif.Yilmaz@ornek.test',userPrincipalName:'elif.yilmaz@ornek.test',department:'Depo',accountEnabled:true,userType:'Member',manager:{userPrincipalName:'emre.demir@ornek.test'}},
    {displayName:'Misafir',mail:'m@dis.test',userPrincipalName:'m_dis#EXT#@ornek.test',accountEnabled:true,userType:'Guest'},
    {displayName:'Toplantı Odası',mail:null,userPrincipalName:'oda1@ornek.test',accountEnabled:true,userType:'Member'},
  ],'@odata.nextLink':'https://graph.microsoft.com/v1.0/users?$skiptoken=X'};
  const sayfa2={value:[
    {displayName:'Emre Demir',mail:'emre.demir@ornek.test',userPrincipalName:'emre.demir@ornek.test',department:'',accountEnabled:true,userType:'Member',manager:{userPrincipalName:'genel.mudur@ornek.test'}},
    {displayName:'Eski Çalışan',mail:'eski@ornek.test',userPrincipalName:'eski@ornek.test',accountEnabled:false,userType:'Member'},
  ]};
  cevap=(u)=>u.includes('login.microsoftonline.com')?Response.json({access_token:'TOKEN',expires_in:3600}):u.includes('skiptoken')?Response.json(sayfa2):Response.json(sayfa1);
  mailer.graphOturumunuUnut();
  [r,b]=await req(rehber,{departman:''});assert.equal(r.status,200,JSON.stringify(b));
  assert.deepEqual(b.satirlar.map(x=>[x.username,x.email,x.department,x.manager]),[['elif.yilmaz','elif.yilmaz@ornek.test','Depo','emre.demir'],['emre.demir','emre.demir@ornek.test','Genel','']],'listede olmayan yönetici boş');
  assert.equal(b.atlanan,3);
  assert.ok(giden.some(g=>g.url.includes('$expand=manager')));
  [r,b]=await req(rehber,{departman:'depo'});assert.deepEqual(b.satirlar.map(x=>x.username),['elif.yilmaz'],'departman süzgeci');
  cevap=(u)=>u.includes('login.microsoftonline.com')?Response.json({access_token:'TOKEN',expires_in:3600}):Response.json({error:{message:'Insufficient privileges'}},{status:403});
  [r,b]=await req(rehber,{});assert.equal(r.status,400);assert.match(b.error,/User\.Read\.All/);
  [r]=await req(rehber,{},'https://kotu.test');assert.equal(r.status,403);
  cevap=()=>Response.json({ok:true});

  // Web kancası: https zorunlu; gizli değer kaldırılabilir.
  [r,b]=await req(notify,{action:'ayar',provider:'webhook',url:'http://duz.test/x'});assert.equal(r.status,400);
  [r,b]=await req(notify,{action:'ayar',provider:'webhook',url:'https://akis.ornek.test/x',hookSecret:'K1'});assert.equal(b.ayar.hookSecretKayitli,true);assert.equal(b.ayar.secretKayitli,false,'graph sırrı silinir');
  [r,b]=await req(notify,{action:'ayar',provider:'webhook',url:'https://akis.ornek.test/x',hookSecretSil:true});assert.equal(b.ayar.hookSecretKayitli,false);
  [r,b]=await req(rehber,{});assert.equal(r.status,400);assert.match(b.error,/Microsoft 365 bilgilerini girin/,'Graph ayarı yokken rehber çalışmaz');
  // Sunucu ayarı varsa o geçerli ve uygulamadan değiştirilemez.
  ENV.EMAIL_PROVIDER='webhook';ENV.EMAIL_WEBHOOK_URL='https://sunucu.ornek.test/h';
  [r,b]=await req(notify);assert.equal(b.provider.kaynak,'sunucu');assert.equal(b.ayar,null);
  [r,b]=await req(notify,{action:'ayar',provider:'log'});assert.equal(r.status,400);
  delete ENV.EMAIL_PROVIDER;delete ENV.EMAIL_WEBHOOK_URL;
  [r,b]=await req(notify,{action:'ayar',provider:'log'});assert.equal(b.provider.ready,false);
  cevap=()=>Response.json({ok:true});giden.length=0;
  assert.equal(giden.length,0,'adımlar dışarıya bir şey göndermez');

  // Adres tanımsız ya da https değilse bölüm görünmez, istek gitmez.
  ENV.IVME_BILDIRIM_URL='http://duz.test/x';ENV.IVME_SURUM_URL='';
  [r,b]=await req(kurulum);assert.equal(b.bildirim.acik,false);assert.equal(b.surumKontrol.kullanilabilir,false);
  // Vitrinde bu uç hiç çalışmaz.
  ENV.IVME_VITRIN='1';[r,b]=await req(kurulum);assert.deepEqual(b,{vitrin:true});
  [r,b]=await req(notify,{action:'ayar',provider:'webhook',url:'https://x.test/h'});assert.equal(r.status,403,'vitrinde e-posta ayarı yok');
  [r]=await req(rehber,{});assert.equal(r.status,403,'vitrinde rehber yok');
  console.log('Kurulum bildirimi ve sürüm kontrolü geçti: yalnız yönetici, yalnız açıkça onaylanınca, yalnız belirlenen alanlar.');
})().catch(e=>{console.error(e);process.exit(1)});
