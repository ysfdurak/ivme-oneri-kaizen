const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');const Module=require('node:module');
// Bilinçli olarak yalnız ilk migrasyon uygulanır: e-posta sütunları ve giden kutusu ensureSchema ile tamamlanmalı (eski kurulum senaryosu).
const sqlite=new DatabaseSync(':memory:');sqlite.exec(fs.readFileSync('drizzle/0000_high_proudstar.sql','utf8'));
const db={prepare(sql){return {params:[],bind(...params){this.params=params;return this},async first(){return sqlite.prepare(sql).get(...this.params)||null},async all(){return {results:sqlite.prepare(sql).all(...this.params)}},async run(){if(/^\s*(SELECT|WITH)\b/i.test(sql))return{results:sqlite.prepare(sql).all(...this.params),meta:{changes:0}};const r=sqlite.prepare(sql).run(...this.params);return {meta:{changes:Number(r.changes)}}}}},async batch(statements){sqlite.exec('BEGIN');try{const r=[];for(const s of statements)r.push(await s.run());sqlite.exec('COMMIT');return r}catch(e){sqlite.exec('ROLLBACK');throw e}}};
const original=Module._load;Module._load=function(name,parent,...rest){if(name==='cloudflare:workers')return {env:{DB:db}};return original.call(this,name,parent,...rest)};
const R=n=>require('/tmp/kaizen-server-tests/app/api/'+n+'/route.js');
const handlers={auth:R('auth'),state:R('state'),command:R('command'),similar:R('similar'),recognition:R('recognition'),notify:R('notify')};
let cookie='';const origin='https://kaizen.test';
async function req(route,body,query=''){const request=new Request(origin+'/api/'+route+query,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json','Origin':origin}:{}),...(cookie?{'Cookie':cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});const r=await handlers[route][body?'POST':'GET'](request);const set=r.headers.get('set-cookie');if(set)cookie=set.split(';')[0];return [r,await r.json()];}
async function login(u,p='Kaizen123!',np='YeniSifre-2026'){await req('auth',{action:'logout'});let [r,b]=await req('auth',{username:u,password:p});if(!b.user)[r,b]=await req('auth',{username:u,password:np});if(b.user?.mustChange)await req('auth',{action:'password',oldPassword:p,password:np});return b;}
// Tur 2 (19 Aralık 2026, kötü niyet testi): pasife alınan kişinin oturumu ve MCP anahtarı yalnız askıya alınıyordu;
// yönetici kişiyi yeniden aktif edince eski (belki çalınmış) oturum kendiliğinden geri geliyordu. Pasife alma
// oturumları ve kişisel MCP anahtarlarını siler; yeniden aktif edilen kişi yeniden giriş yapar.
const {createToken,userFromToken}=require('/tmp/kaizen-server-tests/lib/tokens.js');
(async()=>{
await login('teknik');const teknikCookie=cookie;
let [r,b]=await req('state');assert.equal(r.status,200);
const tok=await createToken('teknik','deneme');
const mcpReq=()=>new Request(origin+'/api/mcp',{headers:{Authorization:'Bearer '+tok.token}});
assert.ok(await userFromToken(mcpReq()),'anahtar başta geçerli');
cookie='';await login('admin');[r,b]=await req('state');let version=b.version;
const t=b.users.find(u=>u.id==='teknik');
const kayit=(active)=>({action:'user',version,userId:'teknik',username:'teknik',name:t.name,department:t.department,directorate:t.directorate,role:t.role,manager:t.manager||'',active});
[r,b]=await req('command',kayit(false));assert.equal(r.status,200,JSON.stringify(b));
assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM sessions WHERE user_id='teknik'").get().n,0,'pasife alınınca oturum silinir');
[r,b]=await req('state');version=b.version;
[r,b]=await req('command',kayit(true));assert.equal(r.status,200,JSON.stringify(b));
const adminCookie=cookie;cookie=teknikCookie;[r,b]=await req('state');assert.equal(r.status,401,'yeniden aktif edilince eski oturum dönmez');
assert.equal(await userFromToken(mcpReq()),null,'yeniden aktif edilince eski MCP anahtarı dönmez');
cookie=adminCookie;
console.log('Pasif oturum integration passed: deactivation deletes sessions and MCP tokens; reactivation does not revive them.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>sqlite.close());
