// Büyük veri tohumu (yalnız yerel deneme). ANA klasöründe uret/ (scripts/test-verisi/uret.ts çıktısı) ve bos/ (bir kez açılmış boş kurum verisi) bulunur.
// ANA=/tmp/iv100 node tohum.mjs <öneri sayısı> <veri dizini> [en çok ödül]
import {DatabaseSync} from 'node:sqlite'; import {readFileSync,cpSync,rmSync,readdirSync} from 'node:fs'; import {pbkdf2Sync} from 'node:crypto';
const N=+process.argv[2],dir=process.argv[3],odulMax=process.argv[4]===undefined?Infinity:+process.argv[4];
rmSync(dir,{recursive:true,force:true});cpSync(process.env.ANA+'/bos',dir,{recursive:true});
const dd=dir+'/v3/d1/miniflare-D1DatabaseObject/';const f=dd+readdirSync(dd).find(x=>x.endsWith('.sqlite')&&!x.startsWith('metadata'));
const db=new DatabaseSync(f);db.exec('PRAGMA synchronous=OFF');
const S=JSON.parse(readFileSync(process.env.ANA+'/uret/state.json')),U=JSON.parse(readFileSync(process.env.ANA+'/uret/users.json'));
let sd=7;const rnd=()=>(sd=(sd*1103515245+12345)%2147483648)/2147483648,int=n=>Math.floor(rnd()*n);
const T=10,K=7;                       // tesis, tesis başına çalışan katı
const TEK=new Set(['admin','direktor','genelmudur']);
const calisan=new Set(U.filter(u=>u.role==='employee'&&!/^ekip/.test(u.id)).map(u=>u.id));
const uid=(id,t,k)=>TEK.has(id)?id:calisan.has(id)?(t+k?`${id}-t${t}-${k}`:id):(t?`${id}-t${t}`:id);
const ek=(x,t)=>t&&x&&!/Direktörlüğü$|^Genel Müdürlük$/.test(x)?`${x} · Tesis ${t+1}`:x;
const salt='tuz-test',pw=salt+':'+pbkdf2Sync('Kaizen123!',salt,100000,32,'sha256').toString('hex');
db.exec('BEGIN;DELETE FROM users;DELETE FROM sessions;DELETE FROM ws_doc;DELETE FROM ws_proposal;DELETE FROM ws_audit;DELETE FROM workspace;');
const iu=db.prepare("INSERT INTO users (id,username,name,department,directorate,role,manager,password,must_change,active,email,notify) VALUES (?,?,?,?,?,?,?,?,0,?,?,'off')");
let kisi=0;for(let t=0;t<T;t++)for(const u of U){if(t&&TEK.has(u.id))continue;for(let k=0;k<(calisan.has(u.id)?K:1);k++){const id=uid(u.id,t,k);iu.run(id,id===u.id?u.username:`${u.username}.${t}.${k}`,u.name,ek(u.department,t),ek(u.directorate,t),u.role,u.manager?uid(u.manager,t,0):'',pw,u.active,null);kisi++}}
const ids=U.map(u=>u.id).sort((a,b)=>b.length-a.length),reU=new RegExp('"('+ids.join('|')+')"','g');
const reT=/"(20\d\d-\d\d-\d\d)(T[\d:.]+Z)?"/g;
const kapali=S.proposals.filter(p=>['Tamamlandı','Reddedildi','İptal edildi','Uygulanamadı'].includes(p.status)),hepsi=S.proposals;
const ham=new Map(S.proposals.map(p=>{const {_touched,rev,ord,...r}=p;return[p.id,JSON.stringify(r)]}));
const odul=new Map(S.rewards.map(r=>[r.proposalId,JSON.stringify(r)]));
const ip=db.prepare("INSERT INTO ws_proposal VALUES ('main',?,?,1,?)");const oduller=[];let acik=0,bayt=0;
const YIL=5*365;
for(let i=0;i<N;i++){           // eski → yeni; son 90 günün kayıtları her durumda, eskiler kapanmış
  const gun=Math.round(YIL*(1-i/N)),p=(gun<90?hepsi:kapali)[int(gun<90?hepsi.length:kapali.length)];
  const t=int(T),k=int(K),y=2026-Math.floor(gun/365),id=`KZ-${y}-${String(i+1).padStart(6,'0')}`,kay=gun*864e5;
  const cev=s=>s.replaceAll(p.id,id).replace(reU,(_,x)=>`"${uid(x,t,k)}"`).replace(reT,(_,g,z)=>{const d=new Date(Date.parse(g+(z||'T00:00:00Z'))-kay).toISOString();return `"${z?d:d.slice(0,10)}"`});
  const o=JSON.parse(cev(ham.get(p.id)));o.operation=ek(o.operation,t);o.department=ek(o.department,t);o.directorate=ek(o.directorate,t);
  o.title+=` (${o.location||'saha'}, no ${1+int(400)})`;o.problem+=` Vardiyada ${1+int(30)} kez, ${2+int(90)} dakika kayıp gözlendi.`;
  const d=JSON.stringify(o);bayt+=d.length;ip.run(id,i+1,d);if(!['Tamamlandı','Reddedildi','İptal edildi','Uygulanamadı'].includes(o.status))acik++;
  if(odul.has(p.id)){const r=JSON.parse(cev(odul.get(p.id)));r.id=`OD-${id.slice(3)}`;if(gun>60)r.status='Ödendi';oduller.push(r);if(oduller.length>odulMax)oduller.shift()}
}
const org=S.settings.org,t10=a=>Array.from({length:T},(_,t)=>a(t)).flat();
const settings={...S.settings,org:{...org,departments:t10(t=>org.departments.map(d=>({name:ek(d.name,t),directorate:ek(d.directorate,t)}))),directorates:t10(t=>org.directorates.map(d=>({...d,name:ek(d.name,t)})))}};
const id=db.prepare("INSERT INTO ws_doc VALUES ('main',?,1,?)");
const docs={settings,units:S.units,operations:t10(t=>S.operations.map(o=>ek(o,t))),matrix:t10(t=>S.matrix.map(m=>({...m,operation:ek(m.operation,t),directorate:ek(m.directorate,t),pre:uid(m.pre,t,0),operationOwner:uid(m.operationOwner,t,0),gain:uid(m.gain,t,0),score:uid(m.score,t,0)}))),transfers:[]};
for(const k in docs)id.run(k,JSON.stringify(docs[k]));
db.exec("CREATE TABLE IF NOT EXISTS ws_reward (ws TEXT NOT NULL, id TEXT NOT NULL, pid TEXT NOT NULL, ord INTEGER NOT NULL, rev INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (ws, id))");const ir=db.prepare("INSERT INTO ws_reward VALUES ('main',?,?,?,1,?)");oduller.forEach((r,i)=>ir.run(r.id,r.proposalId,i+1,JSON.stringify(r)));
const ia=db.prepare("INSERT INTO ws_audit VALUES ('main',?,1,?)");for(let i=0;i<Math.min(20000,N/5);i++)ia.run(i+1,JSON.stringify({at:new Date(Date.now()-(N/5-i)*6e5).toISOString(),actor:'admin',text:'Bölüm sorumlusu güncellendi: Depolama · Nihat Bozkurt'}));
db.exec("INSERT INTO workspace VALUES ('main','',1);COMMIT;PRAGMA wal_checkpoint(TRUNCATE)");db.close();
console.log(JSON.stringify({N,kisi,acik,MB:Math.round(bayt/1e6),odul:oduller.length,odulKB:Math.round(JSON.stringify(oduller).length/1e3)}));
