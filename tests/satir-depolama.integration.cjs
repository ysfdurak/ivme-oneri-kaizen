// Satır bazlı depolama (lib/store.ts, Aralık 2026): eski tek-JSON kaydın bölünmesi, satır başına kilit, kısmi yenileme.
// Neden: kurum kipinde bin kişi aynı tek satıra yazınca 385 kayıtta 2 192 çakışma ve bellek aşımı (docs/YUK_TESTI.md).
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');const Module=require('node:module');
const sqlite=new DatabaseSync(':memory:');sqlite.exec(fs.readFileSync('drizzle/0000_high_proudstar.sql','utf8'));
const db={prepare(sql){return {params:[],bind(...params){this.params=params;return this},async first(){return sqlite.prepare(sql).get(...this.params)||null},async all(){return {results:sqlite.prepare(sql).all(...this.params)}},async run(){if(/^\s*(SELECT|WITH)\b/i.test(sql))return{results:sqlite.prepare(sql).all(...this.params),meta:{changes:0}};const r=sqlite.prepare(sql).run(...this.params);return {meta:{changes:Number(r.changes)}}}}},async batch(statements){sqlite.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());sqlite.exec('COMMIT');return r}catch(e){sqlite.exec('ROLLBACK');throw e}}};
// Okunan SQL'ler kaydedilir: yeni öneri yazılırken bütün öneriler okunmamalı (hata defteri: O(n) yazma yolu).
const sqlLog=[];const _prep=db.prepare.bind(db);db.prepare=(sql)=>{sqlLog.push(sql);return _prep(sql)};
const original=Module._load;Module._load=function(name,parent,...rest){if(name==='cloudflare:workers')return {env:{DB:db}};return original.call(this,name,parent,...rest)};
const B='/tmp/kaizen-server-tests/';
const auth=require(B+'app/api/auth/route.js'),state=require(B+'app/api/state/route.js'),command=require(B+'app/api/command/route.js');
const store=require(B+'lib/store.js'),seed=require(B+'lib/seed.js');
const origin='https://kaizen.test';
// İki ayrı tarayıcı: her birinin kendi çerezi.
function client(){let cookie='';return async function req(route,body,q=''){const request=new Request(origin+'/api/'+route+q,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json','Origin':origin}:{}),...(cookie?{'Cookie':cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});const r=await ({auth,state,command})[route][body?'POST':'GET'](request);const set=r.headers.get('set-cookie');if(set)cookie=set.split(';')[0];return [r,await r.json()];};}
async function giris(req,ad){await req('auth',{username:ad,password:'Kaizen123!'});await req('auth',{action:'password',oldPassword:'Kaizen123!',password:'YeniSifre-2026'});}
const head=()=>sqlite.prepare("SELECT version,data FROM workspace WHERE id='main'").get();

(async()=>{
const A=client(),C=client();
let [r,b]=await A('auth');
// 1) Eski biçimden geçiş: workspace.data'daki bütün JSON ilk okumada satırlara bölünür, sıra korunur.
await giris(A,'admin');
{const legacy=seed.initialState();const n=legacy.proposals.length;assert.ok(n>5);
 sqlite.prepare("UPDATE workspace SET data=?, version=7 WHERE id='main'").run(JSON.stringify(legacy));
 sqlite.exec("DELETE FROM ws_proposal; DELETE FROM ws_doc; DELETE FROM ws_audit;");
 [r,b]=await A('state');assert.equal(r.status,200,JSON.stringify(b));
 assert.equal(head().data,'','eski JSON satırlara bölündükten sonra başlıkta kalmamalı');assert.equal(b.version,7);
 assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM ws_proposal WHERE ws='main'").get().n,n);
 assert.deepEqual(b.state.proposals.map(p=>p.id),legacy.proposals.map(p=>p.id),'sıra korunmalı');
 assert.ok(b.state.proposals.every(p=>p.rev===7&&typeof p.ord==='number'));
 assert.deepEqual(b.state.matrix,legacy.matrix);}
let v=b.version;const ids=b.state.proposals.map(p=>p.id);
await giris(C,'calisan');

// 2) Farklı önerilere aynı eski sürümle yazan iki kişi çakışmaz; aynı öneriye ikinci yazan 409 alır.
[r,b]=await A('command',{action:'comment',id:ids[0],text:'Birinci yorum',version:v});assert.equal(r.status,200,JSON.stringify(b));
[r,b]=await A('command',{action:'comment',id:ids[1],text:'İkinci yorum',version:v});assert.equal(r.status,200,'başka öneri, eski sürüm: kabul');
[r,b]=await A('command',{action:'comment',id:ids[0],text:'Eski görüntüyle yorum',version:v});assert.equal(r.status,409,'aynı öneri sonra değişti: 409');
// Yalnız değişen satır yazılır: dokunulmayan önerinin sürümü aynı kalır.
assert.equal(sqlite.prepare("SELECT rev FROM ws_proposal WHERE ws='main' AND id=?").get(ids[2]).rev,7);
// Geçmiş yalnız eklenir.
const auditN=sqlite.prepare("SELECT COUNT(*) AS n FROM ws_audit WHERE ws='main'").get().n;

// 3) Eşzamanlı iki yeni öneri: aynı sıra numarasını hesaplarlar; ikincisi birincil anahtarda geri döner, yeniden dener.
[r,b]=await C('state');const vc=b.version;
const yeni=(t)=>C('command',{action:'create',version:vc,title:t,problem:'Rampada bekleme var.',solution:'Randevu sistemi.',operation:b.state.matrix[0].operation,category:'Verimlilik'});
const [x,y]=await Promise.all([yeni('Eşzamanlı öneri 1'),yeni('Eşzamanlı öneri 2')]);
assert.equal(x[0].status,200,JSON.stringify(x[1]));assert.equal(y[0].status,200,JSON.stringify(y[1]));assert.notEqual(x[1].id,y[1].id);

// 4) Satır kilidi doğrudan: okunduktan sonra aynı satırı başkası değiştirirse yazma geri döner, hiçbir şey yazılmaz.
{const l=await store.loadState('main');const p=l.state.proposals.find(p=>p.id===ids[3]);p.title='Benim değişikliğim';
 const other=await store.loadState('main');other.state.proposals.find(p=>p.id===ids[3]).title='Önce yazan';other.state.proposals.find(p=>p.id===ids[4]).title='Yan değişiklik';
 assert.equal((await store.saveChanges('main',other.snap,other.state)).ok,true);
 const before=head().version;const res=await store.saveChanges('main',l.snap,l.state);
 assert.equal(res.ok,false,'aynı satır: kilit');assert.equal(head().version,before,'geri dönen yazma sürümü artırmaz');
 assert.equal(JSON.parse(sqlite.prepare("SELECT data FROM ws_proposal WHERE ws='main' AND id=?").get(ids[3]).data).title,'Önce yazan');}

// 5) Kısmi yenileme: yalnız değişen öneriler gelir; tanım değişince bütün durum gelir; silinen öneri "removed".
[r,b]=await A('state');v=b.version;const total=b.state.proposals.length;
[r,b]=await A('command',{action:'comment',id:ids[5],text:'Kısmi yenileme denemesi',version:v});assert.equal(r.status,200);
[r,b]=await A('state',null,'?v='+v);assert.equal(b.delta,true,JSON.stringify(b).slice(0,200));
assert.deepEqual(b.proposals.map(p=>p.id),[ids[5]]);assert.ok(Array.isArray(b.audit));
assert.equal(b.proposals[0].attachments.every(a=>a.data===undefined),true);
// Çalışan kendi göremediği önerinin değişikliğini almaz; görebildiğini alır.
[r,b]=await C('state');const vC=b.version;const gorebildigi=new Set(b.state.proposals.map(p=>p.id));
[r,b]=await A('state');v=b.version;
const gorunmez=ids.find(id=>!gorebildigi.has(id));assert.ok(gorunmez,'örnek veride çalışanın görmediği öneri olmalı');
[r,b]=await A('command',{action:'comment',id:gorunmez,text:'Gizli değişiklik',version:v});assert.equal(r.status,200);
[r,b]=await C('state',null,'?v='+vC);assert.equal(b.delta,true);assert.ok(!b.proposals.some(p=>p.id===gorunmez),'görmediği öneri gelmez');
assert.ok(b.removed.includes(gorunmez),'görmediği değişen öneri listeden çıkarılır (zaten yoktu)');assert.deepEqual(b.audit,[],'çalışan geçmiş satırı almaz');
// Tanım değişince bütün durum (görünürlük ve hedef süreler tanımlara bağlı).
[r,b]=await A('state');v=b.version;
[r,b]=await A('command',{action:'currencySettings',currency:'€',version:v-1});assert.equal(r.status,200,'yalnız öneriler değiştiyse tanım işlemi eski sürümle de kaydedilir: '+JSON.stringify(b));
[r,b]=await A('state',null,'?v='+v);assert.equal(b.delta,undefined);assert.ok(b.state&&b.state.settings.currency==='€');
// Tanımlar değiştikten sonra eski sürümle tanım işlemi: 409.
[r,b]=await A('command',{action:'currencySettings',currency:'$',version:v});assert.equal(r.status,409);
assert.ok(total>0);
// İşlem geçmişi (yalnız eklenir): tanım değişikliği geçmişe bir satır ekledi, eski satırlar yerinde.
assert.ok(sqlite.prepare("SELECT COUNT(*) AS n FROM ws_audit WHERE ws='main'").get().n>auditN,'tanım değişikliği geçmişe yazılır');

// Kullanıcı listesi parmak iziyle: iz aynıysa liste yeniden gönderilmez, değişince gönderilir (bin kişide yanıt başına ~220 KB idi).
{[r,b]=await C('state');assert.ok(Array.isArray(b.users)&&b.uv,'ilk yüklemede liste ve iz gelir');const uv=b.uv,vv=b.version;
 [r,b]=await C('state',null,'?v='+vv+'&uv='+uv);assert.equal(b.users,undefined,'iz aynı: liste gönderilmez');assert.equal(b.uv,uv);
 sqlite.prepare("UPDATE users SET failures=failures+1, locked_until=0 WHERE username='admin'").run();
 [r,b]=await C('state',null,'?v='+vv+'&uv='+uv);assert.equal(b.users,undefined,'giriş sayacı listeyi değiştirmez');
 sqlite.prepare("UPDATE users SET name=name||' Y' WHERE username='admin'").run();
 [r,b]=await C('state',null,'?v='+vv+'&uv='+uv);assert.ok(Array.isArray(b.users)&&b.uv!==uv,'liste değişince yeniden gönderilir');}

// Çalışanın tam durumu yalnız kimliğinin geçtiği satırlardan kurulur: sonuç, bütün öneriler üzerinde canSee ile aynı olmalı.
{const model=require(B+'lib/model.js');const users=sqlite.prepare('SELECT * FROM users').all();const me=users.find(x=>x.username==='calisan');
 const tum=sqlite.prepare("SELECT data FROM ws_proposal WHERE ws='main'").all().map(r=>JSON.parse(r.data));
 const docs=Object.fromEntries(sqlite.prepare("SELECT k,data FROM ws_doc WHERE ws='main'").all().map(r=>[r.k,JSON.parse(r.data)]));
 const pu=users.map(x=>({...x}));
 const beklenen=tum.filter(p=>model.canSee(p,me,{users:pu,matrix:docs.matrix||[],org:docs.settings&&docs.settings.org})).map(p=>p.id).sort();
 [r,b]=await C('state');assert.equal(r.status,200);
 assert.deepEqual(b.state.proposals.map(p=>p.id).sort(),beklenen,'süzülmüş okuma canSee ile aynı kümeyi vermeli');
 assert.ok(beklenen.length>0&&beklenen.length<tum.length,'denemede görmediği öneri de olmalı');}

// Yeni öneri önerileri okumadan yazılır: sayaç yoksa (eski veri) numara var olanların en büyüğünden devam eder, sıra en üstte.
{sqlite.exec("DELETE FROM kv WHERE k LIKE 'oneri_no:%'");
 const enBuyuk=Math.max(...sqlite.prepare("SELECT id FROM ws_proposal WHERE ws='main'").all().map(r=>Number(r.id.split('-').at(-1))||0));
 const ust=sqlite.prepare("SELECT MAX(ord) m FROM ws_proposal WHERE ws='main'").get().m;
 [r,b]=await A('state');
 sqlLog.length=0;
 [r,b]=await A('command',{action:'create',version:b.version,title:'Sayaçsız yeni öneri',problem:'Rampa önünde palet bekliyor.',solution:'Alanı ikiye ayıralım.',operation:b.state.operations[0]});
 assert.equal(r.status,200,JSON.stringify(b));assert.equal(Number(b.id.split('-').at(-1)),enBuyuk+1,'numara en büyükten devam');
 assert.ok(!sqlLog.some(q=>/SELECT[^;]*\bdata\b[^;]*FROM ws_proposal/i.test(q)),'yeni öneri önerilerin verisini okumamalı: '+sqlLog.filter(q=>/ws_proposal/.test(q)).join(' | '));
 const sat=sqlite.prepare("SELECT ord FROM ws_proposal WHERE ws='main' AND id=?").get(b.id);assert.equal(sat.ord,ust+1,'yeni öneri en üstte');
 const n=sqlite.prepare("SELECT COUNT(*) n FROM ws_proposal WHERE ws='main'").get().n;
 [r,b]=await A('state');assert.equal(b.state.proposals.length,n,'diğer öneriler silinmedi');assert.equal(b.state.proposals[0].title,'Sayaçsız yeni öneri');}

// Bozuk gövde 400 (500 değil); aynı anda 20 yeni öneri 409'suz (yazma sırası).
{const r2=await auth.POST(new Request(origin+'/api/auth',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:'{bozuk'}));
 assert.equal(r2.status,400,'bozuk giriş gövdesi 400 olmalı');
 [r,b]=await A('state');const v0=b.version,op=b.state.operations[0];
 const sonuc=await Promise.all(Array.from({length:20},(_,i)=>A('command',{action:'create',version:v0,title:'Eşzamanlı '+i+' öneri',problem:'Rampa önünde palet bekliyor.',solution:'Alanı ikiye ayıralım.',operation:op})));
 assert.deepEqual(sonuc.map(([x])=>x.status),Array(20).fill(200),'20 eşzamanlı yeni öneri: hepsi 200');}

// 5b) IVM-04: 10.000 öneride tek öneriye dokunan işlem yalnız o satırı ve tanımları okur; geçmiş ve öteki satırlar aynen kalır.
{const ekle=sqlite.prepare("INSERT INTO ws_proposal (ws,id,ord,rev,data) VALUES ('main',?,?,1,?)"),ornek=JSON.parse(sqlite.prepare("SELECT data FROM ws_proposal WHERE id=?").get(ids[0]).data);
 sqlite.exec('BEGIN');for(let i=0;i<10000;i++)ekle.run('KZ-2020-'+i,-i-1,JSON.stringify({...ornek,id:'KZ-2020-'+i,title:'Eski '+i,operation:'Eski bölüm '+i%40,status:'Tamamlandı'}));sqlite.exec('COMMIT');
 [r,b]=await A('state');const bolum=b.state.matrix[0].operation,v1=b.version,gecmis=sqlite.prepare("SELECT COUNT(*) AS n FROM ws_audit").get().n,dip=()=>sqlite.prepare("SELECT COUNT(*) AS n, SUM(length(data)) AS b FROM ws_proposal WHERE id LIKE 'KZ-2020-%'").get();const once=JSON.stringify(dip());
 sqlLog.length=0;const t=Date.now();
 [r,b]=await A('command',{action:'comment',id:ids[2],text:'Büyük veride yorum',version:v1});assert.equal(r.status,200,JSON.stringify(b));
 assert.ok(!sqlLog.some(q=>/SELECT id,ord,rev,data FROM ws_proposal WHERE ws=\? ORDER|SELECT seq,data FROM ws_audit/.test(q)),'yorum bütün önerileri ya da geçmişi okumamalı');
 assert.ok(Date.now()-t<1000,'yorum '+(Date.now()-t)+' ms');
 assert.equal(JSON.stringify(dip()),once);assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM ws_audit").get().n,gecmis);
 [r,b]=await A('command',{action:'comment',id:'KZ-2020-yok',text:'Olmayan',version:v1});assert.equal(r.status,409);
 // Kabul, aynı bölümdeki benzeri yine görür: uyarı kaybolmamalı
 const kendi={...ornek,id:'KZ-T1',title:'Rampada palet alanı dar',problem:'Rampa önünde paletler birikiyor, forklift dönemiyor.',solution:'Bekleme alanını çizgiyle ikiye ayıralım.',operation:b.state?.operations?.[0]||bolum,status:'Ön değerlendirme',author:'x',coAuthors:[],enteredBy:undefined,anonymous:false};
 ekle.run('KZ-T1',50001,JSON.stringify(kendi));ekle.run('KZ-T2',50002,JSON.stringify({...kendi,id:'KZ-T2'}));
 [r,b]=await A('command',{action:'accept',id:'KZ-T1',version:v1});assert.equal(r.status,400,JSON.stringify(b));assert.match(b.error,/çok benzer öneri var: .*KZ-T2/);
 // Mükerrer: iki öneri birlikte yazılır
 [r,b]=await A('command',{action:'duplicate',id:'KZ-T1',of:'KZ-T2',reason:'Aynı konu',version:v1});assert.equal(r.status,200,JSON.stringify(b));
 assert.deepEqual(JSON.parse(sqlite.prepare("SELECT data FROM ws_proposal WHERE id='KZ-T2'").get().data).duplicates,['KZ-T1']);
}

// 6) Satır bazlı yazmada başlık JSON'u boş kalır; tek satırlık 2 MB sınırı yok.
assert.equal(head().data,'');
console.log('Satır depolama entegrasyonu geçti: eski kaydın bölünmesi (sıra, sürüm), farklı önerilere eşzamanlı yazma, aynı öneride 409, eşzamanlı yeni öneri, satır kilidi, kısmi yenileme (görünürlük, geçmiş), tanım değişince tam durum.');
})().catch(e=>{console.error(e);process.exit(1)});
