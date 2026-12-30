// Ödül satırları (lib/store.ts, 26 Aralık 2026): ödüller tek JSON dizisiydi; dizi satır sınırına dayanınca puanlama ve ödül
// kararı kaydedilemiyordu. Eski dizinin kayıpsız bölünmesi, dar okuma, satır kilidi, kısmi yenilemede görünürlük.
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');const Module=require('node:module');
const sqlite=new DatabaseSync(':memory:');sqlite.exec(fs.readFileSync('drizzle/0000_high_proudstar.sql','utf8'));
const db={prepare(sql){return {params:[],bind(...params){this.params=params;return this},async first(){return sqlite.prepare(sql).get(...this.params)||null},async all(){return {results:sqlite.prepare(sql).all(...this.params)}},async run(){if(/^\s*(SELECT|WITH)\b/i.test(sql))return{results:sqlite.prepare(sql).all(...this.params),meta:{changes:0}};const r=sqlite.prepare(sql).run(...this.params);return {meta:{changes:Number(r.changes)}}}}},async batch(statements){sqlite.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());sqlite.exec('COMMIT');return r}catch(e){sqlite.exec('ROLLBACK');throw e}}};
// Okunan SQL'ler kaydedilir: yeni öneri yazılırken bütün öneriler okunmamalı (hata defteri: O(n) yazma yolu).
const sqlLog=[];const _prep=db.prepare.bind(db);db.prepare=(sql)=>{sqlLog.push(sql);return _prep(sql)};
// D1 toplu yazmaları sıraya koyar; sahte veritabanı da öyle davransın.
let sira=Promise.resolve();const _batch=db.batch.bind(db);db.batch=(x)=>{const p=sira.then(()=>_batch(x));sira=p.catch(()=>{});return p};
const original=Module._load;Module._load=function(name,parent,...rest){if(name==='cloudflare:workers')return {env:{DB:db}};return original.call(this,name,parent,...rest)};
const B='/tmp/kaizen-server-tests/';
const auth=require(B+'app/api/auth/route.js'),state=require(B+'app/api/state/route.js'),command=require(B+'app/api/command/route.js');
const store=require(B+'lib/store.js'),seed=require(B+'lib/seed.js');
const origin='https://kaizen.test';
// İki ayrı tarayıcı: her birinin kendi çerezi.
function client(){let cookie='';return async function req(route,body,q=''){const request=new Request(origin+'/api/'+route+q,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json','Origin':origin}:{}),...(cookie?{'Cookie':cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});const r=await ({auth,state,command})[route][body?'POST':'GET'](request);const set=r.headers.get('set-cookie');if(set)cookie=set.split(';')[0];return [r,await r.json()];};}
async function giris(req,ad){await req('auth',{username:ad,password:'Kaizen123!'});await req('auth',{action:'password',oldPassword:'Kaizen123!',password:'YeniSifre-2026'});}
const head=()=>sqlite.prepare("SELECT version,data FROM workspace WHERE id='main'").get();

const oku=()=>sqlite.prepare("SELECT * FROM ws_reward WHERE ws='main' ORDER BY ord").all();
(async()=>{
const A=client(),C=client();
await A('auth');await giris(A,'admin');await giris(C,'calisan');
let [r,b]=await A('state');const ids=b.state.proposals.map(p=>p.id);
const odul=(n,p,kisi,ek={})=>({id:'OD-'+n,proposalId:p,created:'2026-11-12',status:'Onay bekliyor',ruleLabel:"Başarı 'ödülü' \"A\" / ş",kind:'amount',total:5000.5,recipients:[{userId:kisi,value:5000.5}],basis:{score:80,net:0,grade:'A',period:'Yıllık'},...ek});
// 1) Eski dizi kayıpsız bölünür: sıra, içerik, sürüm aynı; yinelenen numara kaybolmaz; eski kayıt kalkar.
const eski=[odul(1,ids[0],'calisan'),odul(2,ids[1],'it'),...Array.from({length:3000},(_,i)=>odul(100+i,'KZ-ESKI-'+i,'k'+i,{status:'Ödendi'})),odul(2,ids[2],'it')];
sqlite.prepare("INSERT OR REPLACE INTO ws_doc (ws,k,rev,data) VALUES ('main','rewards',1,?)").run(JSON.stringify(eski));
[r,b]=await A('state');assert.equal(r.status,200,JSON.stringify(b).slice(0,300));
assert.equal(oku().length,eski.length,'ödül sayısı aynı');
assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM ws_doc WHERE k='rewards'").get().n,0);
const beklenen=eski.map((o,i)=>i===eski.length-1?{...o,id:'OD-2-2'}:o);
assert.deepEqual(oku().map(x=>JSON.parse(x.data)),beklenen,'içerik ve sıra aynı');
assert.deepEqual(oku().map(x=>x.pid),beklenen.map(o=>o.proposalId));assert.ok(oku().every(x=>x.rev===1));
assert.equal(b.state.rewards.length,eski.length,'yönetici hepsini görür');
// Dokunulmayan ödül yeniden yazılmaz (biçim farkı sahte değişiklik üretmesin).
{const l=await store.loadState('main');const once=head().version;const s=await store.saveChanges('main',l.snap,l.state);assert.equal(s.changed,false);assert.equal(head().version,once);}
// 2) Çalışan yalnız kendi ödülünü görür ve yalnız onu okur.
// İlk yazma eski kurulumun eksik tanımlarını bir kez tamamlar (migrateState); sürüm karşılaştırmaları ondan sonra başlar.
[r,b]=await A('command',{action:'comment',id:ids[5],text:'Isınma yorumu',version:b.version});assert.equal(r.status,200,JSON.stringify(b));
sqlLog.length=0;[r,b]=await C('state');assert.deepEqual(b.state.rewards.map(x=>x.id),['OD-1']);
assert.ok(!sqlLog.some(q=>/FROM ws_reward WHERE ws=\? ORDER/.test(q)),'çalışan bütün ödülleri okumamalı');
const vc=b.version;
// 3) Ödül kararı yalnız kendi satırını okur ve yazar.
[r,b]=await A('state');const v=b.version;sqlLog.length=0;
[r,b]=await A('command',{action:'rewardDecide',rewardId:'OD-2',decision:'approve',version:v});assert.equal(r.status,200,JSON.stringify(b));
assert.ok(!sqlLog.some(q=>/FROM ws_reward WHERE ws=\? ORDER/.test(q)),'karar bütün ödülleri okumamalı');
assert.equal(oku().filter(x=>x.rev>1).map(x=>x.id).join(),'OD-2','yalnız karar verilen ödül yazılır');
// Başka ödülün kararı eski görüntüyle geçer; aynı ödüle eski görüntüyle ikinci karar 409.
[r,b]=await A('command',{action:'rewardDecide',rewardId:'OD-1',decision:'approve',version:v});assert.equal(r.status,200,JSON.stringify(b));
[r,b]=await A('command',{action:'rewardPaid',rewardId:'OD-2',period:'2026-12',version:v});assert.equal(r.status,409);
[r,b]=await A('command',{action:'rewardDecide',rewardId:'OD-YOK',decision:'approve',version:v});assert.notEqual(r.status,200);
// 4) Yenileme: ödülü değişen kişi bütün durumu, değişmeyen kısmi yenilemeyi alır.
[r,b]=await C('state',null,'?v='+vc);assert.ok(!b.delta&&b.state.rewards[0].status==='Onaylandı','kendi ödülü değişti');const vc2=b.version;
[r,b]=await A('state');[r,b]=await A('command',{action:'rewardPaid',rewardId:'OD-2',period:'2026-12',version:b.version});assert.equal(r.status,200,JSON.stringify(b));
[r,b]=await C('state',null,'?v='+vc2);assert.ok(b.delta,'başkasının ödülü çalışana bütün durumu indirtmez');assert.ok(!JSON.stringify(b).includes('OD-2'));
// 5) Satır kilidi: aynı ödülü okuyan iki kişiden ikincisi yazamaz. Süzülmüş okuma okunmayanı silmez.
{const x=await store.loadState('main',{yalniz:{ids:[ids[0]]}}),y=await store.loadState('main',{yalniz:{ids:[ids[0]]}});
 assert.deepEqual(x.state.rewards.map(o=>o.id),['OD-1']);x.state.rewards[0].note='x';y.state.rewards[0].note='y';
 assert.equal((await store.saveChanges('main',x.snap,x.state)).ok,true);assert.equal((await store.saveChanges('main',y.snap,y.state)).ok,false);
 assert.equal(oku().length,eski.length);assert.equal(JSON.parse(oku()[0].data).note,'x');}
// 6) Yeni ödül sona eklenir; silinen ödül açık sekmede bütün durumu yeniletir.
{const l=await store.loadState('main');const once=l.version;l.state.rewards=[...l.state.rewards.slice(1),odul('YENI',ids[3],'it')];
 assert.equal((await store.saveChanges('main',l.snap,l.state)).ok,true);assert.equal(oku().at(-1).id,'OD-YENI');assert.equal(oku().length,eski.length);
 assert.equal(await store.loadChanges('main',once,'calisan'),null);}
// 7) Aynı anda iki ilk okuma: dizi bir kez bölünür.
sqlite.exec("DELETE FROM ws_reward");sqlite.prepare("INSERT INTO ws_doc (ws,k,rev,data) VALUES ('main','rewards',1,?)").run(JSON.stringify(eski));
await Promise.all([store.loadState('main'),store.loadState('main')]);assert.equal(oku().length,eski.length);
console.log('Ödül satırları entegrasyonu geçti: kayıpsız bölünme, dar okuma, tek satır yazma, satır kilidi, görünürlüğe göre yenileme.');
})().catch(e=>{console.error(e);process.exit(1)});
