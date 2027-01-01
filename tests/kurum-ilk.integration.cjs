// Kurum kurulumunun ilk açılışı (IVME_DEMO=0): boş başlar (yalnız yönetici; öneri, bölüm, destek birimi, atama yok),
// yalnız IVME_ILK_SIFRE ile girilir, eklenen bölümün sorumlusu yönetici olur, ilk öneri KZ-<yıl>-0001 olur.
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');const Module=require('node:module');
const sqlite=new DatabaseSync(':memory:');
const db={prepare(sql){return {params:[],bind(...params){this.params=params;return this},async first(){return sqlite.prepare(sql).get(...this.params)||null},async all(){return {results:sqlite.prepare(sql).all(...this.params)}},async run(){if(/^\s*(SELECT|WITH)\b/i.test(sql))return{results:sqlite.prepare(sql).all(...this.params),meta:{changes:0}};const r=sqlite.prepare(sql).run(...this.params);return {meta:{changes:Number(r.changes)}}}}},async batch(statements){sqlite.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());sqlite.exec('COMMIT');return r}catch(e){sqlite.exec('ROLLBACK');throw e}}};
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
  assert.deepEqual([b.state.operations,b.state.units,b.state.matrix],[[],[],[]],'bölüm, destek birimi ve atama yok');
  assert.equal(sqlite.prepare('SELECT department FROM users').get().department,'Yönetim');
  // Yeni bölüm sorumlusuz gelir (29 Aralık 2026 kararı): atama yapılana kadar öneriler havuzda bekler.
  [r,b]=await req(command,{action:'operation',version:b.version,operation:'Mal Kabul'});assert.equal(r.status,200,JSON.stringify(b));
  [r,b]=await req(state);assert.deepEqual(b.state.matrix,[{operation:'Mal Kabul',pre:'',operationOwner:'',gain:'',score:''}]);
  // Kişi aktarımı: Tanımlar'da olmayan departman, seçenek kapalıyken hata; açıkken (Müdürlük sütunuyla) eklenir.
  const kisiler=[{name:'Elif Yılmaz',username:'elif.yilmaz',email:'elif@ornek.test',department:'Depo',role:'Bölüm sorumlusu',manager:'emre.demir',directorate:'Lojistik Müdürlüğü'},{name:'Emre Demir',username:'emre.demir',email:'',department:'Depo',role:'Müdür',manager:''}];
  [r,b]=await req(command,{action:'importUsers',rows:kisiler,dryRun:true});assert.equal(r.status,400);assert.match(b.errors.join(' '),/departman Tanımlar'da yok/);
  [r,b]=await req(command,{action:'importUsers',rows:kisiler,dryRun:true,addDepts:true});assert.equal(r.status,200,JSON.stringify(b));
  assert.deepEqual(b.preview,{create:2,update:0,newDepts:['Depo']});
  [r,b]=await req(state);const v0=b.version;
  [r,b]=await req(command,{action:'importUsers',rows:kisiler,dryRun:false,addDepts:true});assert.equal(r.status,200,JSON.stringify(b));assert.equal(b.created.length,2);
  [r,b]=await req(state);assert.ok(b.version>v0);
  assert.deepEqual(b.state.settings.org.departments.find(d=>d.name==='Depo'),{name:'Depo',directorate:'Lojistik Müdürlüğü'});
  assert.ok(b.state.settings.org.directorates.some(d=>d.name==='Lojistik Müdürlüğü'));
  const elif=sqlite.prepare("SELECT * FROM users WHERE username='elif.yilmaz'").get();
  assert.equal(elif.manager,sqlite.prepare("SELECT id FROM users WHERE username='emre.demir'").get().id);
  // Yeniden aktarım: departman artık var, yeni departman eklenmez.
  [r,b]=await req(command,{action:'importUsers',rows:kisiler,dryRun:true,addDepts:true});assert.equal(b.preview.newDepts,undefined);
  // Boş rol var olan kişinin rolünü korur (denetim, 23 Aralık 2026): rol sütunu olmayan listeyle yönetici dahil herkes Çalışan oluyordu.
  const rol=u=>sqlite.prepare('SELECT role FROM users WHERE username=?').get(u)?.role;
  sqlite.prepare("INSERT INTO users (id,username,name,department,directorate,role,manager,password,must_change,active,failures,locked_until) VALUES ('dir1','deniz.kaya','Deniz Kaya','','Tedarik Direktörlüğü','director','','x',0,1,0,0)").run();
  const rolsuz=[{name:'Sistem Yöneticisi',username:'admin',department:'Yönetim'},{name:'Emre Demir',username:'emre.demir',department:'Depo',role:''},{name:'Elif Yılmaz',username:'elif.yilmaz',department:'Depo'},{name:'Deniz Kaya',username:'deniz.kaya',department:''},{name:'Yeni Kişi',username:'yeni.kisi',department:'Depo'}];
  [r,b]=await req(command,{action:'importUsers',rows:rolsuz,dryRun:true,addDepts:true});assert.equal(r.status,200,JSON.stringify(b));
  assert.deepEqual([b.preview.create,b.preview.update,b.preview.roleChanges],[1,4,undefined]);
  [r,b]=await req(command,{action:'importUsers',rows:rolsuz,dryRun:false,addDepts:true});assert.equal(r.status,200,JSON.stringify(b));
  assert.deepEqual(['admin','emre.demir','elif.yilmaz','deniz.kaya','yeni.kisi'].map(rol),['admin','manager','operation','director','employee'],'roller korunur, yeni kişi Çalışan');
  assert.equal(sqlite.prepare("SELECT directorate FROM users WHERE username='deniz.kaya'").get().directorate,'Tedarik Direktörlüğü','direktörün direktörlüğü ezilmez');
  // Rol değişikliği önizlemede adıyla listelenir ve ayrıca onaylanmadan yazılmaz.
  const degisen=[{name:'Emre Demir',username:'emre.demir',department:'Depo',role:'Çalışan'}];
  [r,b]=await req(command,{action:'importUsers',rows:degisen,dryRun:true});assert.deepEqual(b.preview.roleChanges,[{name:'Emre Demir',username:'emre.demir',from:'Müdür',to:'Çalışan'}]);
  [r,b]=await req(command,{action:'importUsers',rows:degisen});assert.equal(r.status,400);assert.match(b.error,/1 kişinin rolü değişecek/);assert.equal(rol('emre.demir'),'manager');
  [r,b]=await req(command,{action:'importUsers',rows:degisen,confirmRoles:true});assert.equal(r.status,200,JSON.stringify(b));assert.equal(rol('emre.demir'),'employee');
  // Adresi 254 harften uzun eski kayıt düzenlenir ve dosyayla güncellenir; yeni kayıtta reddedilir (1 Ocak 2027)
  const uzunAdres='x'.repeat(260)+'@ornek.test',yeniAdres='y'.repeat(260)+'@ornek.test';
  sqlite.prepare("UPDATE users SET email=? WHERE username='yeni.kisi'").run(uzunAdres);
  const yk=sqlite.prepare("SELECT * FROM users WHERE username='yeni.kisi'").get();
  const kisi=email=>({action:'user',userId:yk.id,username:yk.username,name:'Yeni Ad',department:yk.department,directorate:yk.directorate,role:yk.role,manager:yk.manager||'',email,active:true});
  [r,b]=await req(state);const vk=b.version;
  [r,b]=await req(command,{...kisi(yeniAdres),version:vk});assert.equal(r.status,400);assert.match(b.error,/Geçerli bir e-posta/);
  [r,b]=await req(command,{...kisi(uzunAdres),version:vk});assert.equal(r.status,200,JSON.stringify(b));
  assert.equal(sqlite.prepare("SELECT name FROM users WHERE username='yeni.kisi'").get().name,'Yeni Ad');
  const satir=email=>[{name:'Yeni Ad',username:'yeni.kisi',department:'Depo',email}];
  [r,b]=await req(command,{action:'importUsers',rows:satir(uzunAdres),dryRun:true});assert.equal(r.status,200,JSON.stringify(b));
  [r,b]=await req(command,{action:'importUsers',rows:satir(yeniAdres),dryRun:true});assert.equal(r.status,400);assert.match(b.errors[0],/e-posta geçersiz/);
  // Yönetici kendi yetkisini dosyayla kaldıramaz; son yönetici böylece hep kalır.
  [r,b]=await req(command,{action:'importUsers',rows:[{name:'Sistem Yöneticisi',username:'admin',department:'Yönetim',role:'Çalışan'}],confirmRoles:true});assert.equal(r.status,400);assert.match(b.errors[0],/kendi yönetici yetkinizi/);assert.equal(rol('admin'),'admin');
  const yil=require('/tmp/kaizen-server-tests/lib/ortak-zaman.mjs').trGunu().slice(0,4); // öneri numarası Türkiye yılını alır; UTC makinede yılbaşından önceki 3 saat kırmızıydı
  [r,b]=await req(state);
  [r,b]=await req(command,{action:'create',version:b.version,title:'İlk gerçek öneri',problem:'Rampa önünde araçlar sıra bekliyor.',solution:'Randevu saatlerini dağıtalım.',operation:b.state.operations[0]});
  assert.equal(r.status,200,JSON.stringify(b));assert.equal(b.id,`KZ-${yil}-0001`);
  console.log('Kurum ilk açılışı geçti: yalnız yönetici; öneri, kişi, bölüm, destek birimi ve atama yok; eklenen bölüm yöneticiye; ilk öneri 0001.');
})().catch(e=>{console.error(e);process.exit(1)});
