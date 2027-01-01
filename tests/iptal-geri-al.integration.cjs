// İptal → Puanlama'ya geri al (hoyrat test, 31 Aralık 2026): onaylı kazanç geçersiz kalıyor, yeniden tamamlanan önerinin kazancı
// raporlardan ve ödül hesabından düşüyordu. Kural (docs/KABUL_VE_KARAR_NOTLARI.md): hedef aşama ve sonrasındaki onaylar yeniden alınır.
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

const {approvedGainTotals}=require(B+'lib/model.js');const {runReport,DEFAULT_CONFIG}=require(B+'lib/report-builder.js');
const satir=id=>sqlite.prepare("SELECT rev,data FROM ws_proposal WHERE ws='main' AND id=?").get(id),oku=id=>JSON.parse(satir(id).data);
const liste=id=>sqlite.prepare('SELECT kazanc,bekleyen FROM ws_liste WHERE id=?').get(id);
const gun=n=>new Date(Date.now()+3*3600e3+n*86400e3).toISOString().slice(0,10);
(async()=>{
const adm=await gir('admin'),cal=await gir('calisan'),on=await gir('on.degerlendirme'),op=await gir('operasyon'),ka=await gir('kazanc'),mu=await gir('mudur'),pu=await gir('puanlama');
const kutu=async()=>approvedGainTotals((await durum(adm)).state.proposals).firstYear;
const rapor=async()=>{const s=await durum(adm);return runReport(s.state.proposals,{...DEFAULT_CONFIG,groupBy:'none',measures:['gross']},s.users).total.gross};
const adim=async(c,b)=>{const r=await yap(c,b);assert.equal(r.s,200,b.action+': '+JSON.stringify(r.b));return r.b};
async function puanaKadar(title){
  const {id}=await adim(cal,{action:'create',title,problem:'Sorun '+title,solution:'Çözüm '+title,operation:'Mal Kabul'});
  await adim(on,{id,action:'accept',notDuplicate:'başka konu bu'});await adim(op,{id,action:'accept'});
  await adim(op,{id,action:'addAction',title:'Aksiyon bir',owner:'teknik',due:gun(3)});
  await adim(op,{id,action:'actionUpdate',itemId:oku(id).actions[0].id,status:'Tamamlandı'});
  await adim(ka,{id,action:'gain',type:'Parasal',amount:10000,cost:5000,period:'Aylık',explanation:'hesap açıklaması'});
  await adim(op,{id,action:'gainApprove'});await adim(mu,{id,action:'gainApprove'});return id;}
const puanla=id=>adim(pu,{id,action:'score',values:[3,3,3]});
const id=await puanaKadar('Palet etiket düzeni');await puanla(id);
const once=await kutu(),raporOnce=await rapor(),onay=oku(id).gain;assert.equal(liste(id).kazanc,120000);

// 1) İptalde düşer; Puanlama'ya geri alınınca onay (kişi, tarih, tutar) aynen geçerlidir ve bir kez sayılır.
await adim(adm,{id,action:'cancel',reason:'yanlışlıkla'});assert.equal(await kutu(),once-120000);
await adim(adm,{id,action:'rollback',target:'Puanlama',reason:'iptal yanlıştı'});
assert.equal(oku(id).score.valid,false,'puan yeniden verilir');await puanla(id);
{const g=oku(id).gain;assert.deepEqual([g.approved,g.valid,g.approver,g.approvedAt,g.amount],[true,true,onay.approver,onay.approvedAt,10000]);}
assert.equal(await kutu(),once,'kazanç kutusu iptalden önceki tutara döner');assert.equal(await rapor(),raporOnce,'rapor da');assert.equal(liste(id).kazanc,120000);

// 2) Kazanç onayı ya da öncesine dönen öneride kazanç onaysızdır: yeniden onaylanmadan sayılmaz.
for(const target of ['Kazanç onayı','Kazanç girişi','Uygulamada']){
  const x=await puanaKadar('Dönüş '+target);await puanla(x);const dolu=await kutu();
  await adim(adm,{id:x,action:'cancel',reason:'yanlışlıkla'});await adim(adm,{id:x,action:'rollback',target,reason:'yeniden bakılsın'});
  assert.equal(oku(x).gain.approved,false,target);assert.equal(await kutu(),dolu-120000,target+': onaysız kazanç sayılmaz');
  if(target==='Kazanç onayı'){await adim(op,{id:x,action:'gainApprove'}).catch(()=>{});if(!oku(x).gain.approved)await adim(mu,{id:x,action:'gainApprove'});assert.equal(await kutu(),dolu,'yeniden onaylanınca sayılır');}
}

// 3) Eski sürümde bozulmuş kayıt ilk açılışta bir kez onarılır; onaysız ve iptal edilmiş kazançlara dokunulmaz.
const bozuk=await puanaKadar('Eski bozuk kayıt');await puanla(bozuk);
const iptal=await puanaKadar('İptal kalan kayıt');await puanla(iptal);await adim(adm,{id:iptal,action:'cancel',reason:'gerçekten iptal'});
const dogru=await kutu();
const yaz=(x,f)=>{const p=oku(x);f(p);sqlite.prepare("UPDATE ws_proposal SET data=? WHERE ws='main' AND id=?").run(JSON.stringify(p),x)};
yaz(bozuk,p=>{p.gain.valid=false});assert.equal(await kutu(),dogru-120000);
sqlite.exec("DELETE FROM ws_ayar WHERE k='kazanc-onarim'");
const v0=(await durum(adm)).version,digerleri=()=>sqlite.prepare("SELECT id,rev,data FROM ws_proposal WHERE ws='main' AND id<>? ORDER BY id").all(bozuk),onceki=digerleri(),gecmis=oku(bozuk).history;
const yenidenAc=async()=>{delete require.cache[require.resolve(B+'lib/store.js')];await require(B+'lib/store.js').ensureStore()};
await yenidenAc();
const p=oku(bozuk);assert.equal(p.gain.valid,true);assert.match(p.history[0].text,/yeniden geçerli sayıldı/);assert.deepEqual(p.history.slice(1),gecmis,'geçmiş korunur');
assert.equal(liste(bozuk).kazanc,120000,'büyük kurumdaki özet de düzelir');assert.equal(await kutu(),dogru);
assert.equal((await durum(adm)).version,v0+1);assert.equal(satir(bozuk).rev,v0+1,'açık sekmeler kaydı kısmi yenilemeyle alır');
assert.deepEqual(digerleri(),onceki,'öteki kayıtlar değişmez');assert.equal(oku(iptal).gain.valid,false);
await yenidenAc();assert.equal((await durum(adm)).version,v0+1,'ikinci açılışta yeniden yazılmaz');assert.equal(oku(bozuk).history.length,gecmis.length+1);
// Kayıt eski tek-JSON biçimindeyse (2.0.0 öncesi) önce satırlara bölünür, sonra onarılır.
{const s=(await require(B+'lib/store.js').loadState('main')).state;s.proposals.find(x=>x.id===bozuk).gain.valid=false;
 sqlite.prepare("UPDATE workspace SET data=? WHERE id='main'").run(JSON.stringify(s));sqlite.exec("DELETE FROM ws_proposal; DELETE FROM ws_doc; DELETE FROM ws_ayar WHERE k='kazanc-onarim'");
 await yenidenAc();assert.equal(oku(bozuk).gain.valid,true,'eski biçim');assert.equal(await kutu(),dogru);}
console.log('İptal geri alma entegrasyonu geçti: onaylı kazanç Puanlama dönüşünde geçerli kalır, onaysız kazanç sayılmaz, eski kayıt bir kez onarılır.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>sqlite.close());
