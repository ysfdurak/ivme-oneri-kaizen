#!/usr/bin/env bash
# Docker imajı duman testi (CI'da ve elle): imajı AĞSIZ (--network none), salt okunur dosya sistemiyle başlatır;
# sağlık, giriş, kapalı geliştirme uçları, kalıcı veri ve yedek alma denenir. İnternetsiz çalıştığını da kanıtlar.
#   bash kurulum/duman-testi.sh [imaj]     (varsayılan: ivme:deneme)
set -euo pipefail
IMAJ="${1:-ivme:deneme}"
AD="ivme-duman-$$"
SIFRE="Duman-Testi-Sifresi-2026"
temizle() { docker rm -f "$AD" >/dev/null 2>&1 || true; docker volume rm "$AD" >/dev/null 2>&1 || true; }
trap temizle EXIT
baslat() {
  docker run -d --name "$AD" --network none --read-only \
    --tmpfs /tmp --tmpfs /home/node:uid=1000,gid=1000 --tmpfs /uygulama/dist/server/.wrangler:uid=1000,gid=1000 \
    --cap-drop ALL --security-opt no-new-privileges:true --init \
    -v "$AD":/veri -e IVME_ILK_SIFRE="$SIFRE" -e IVME_LANG=tr "$IMAJ" >/dev/null
}
icinde() { docker exec "$AD" node -e "$1"; }
bekle() {
  for i in $(seq 1 60); do
    durum=$(docker inspect -f '{{.State.Health.Status}}' "$AD" 2>/dev/null || echo yok)
    [ "$durum" = healthy ] && return 0
    [ "$(docker inspect -f '{{.State.Running}}' "$AD")" = true ] || { docker logs "$AD"; echo "Konteyner durdu"; exit 1; }
    sleep 2
  done
  docker logs "$AD"; echo "Sağlıklı duruma geçmedi"; exit 1
}
temizle
baslat; bekle
echo "✓ ağsız ve salt okunur başladı, sağlık denetimi geçti"
icinde "
const u='http://127.0.0.1:8787', O={Origin:u,'Content-Type':'application/json'};
(async()=>{
  const a=await (await fetch(u+'/api/auth')).json(); if(a.demo!==false) throw Error('demo açık: '+JSON.stringify(a));
  for (const p of ['/cdn-cgi/local/explorer/api','/cdn-cgi/local/explorer']) { const r=await fetch(u+p); if(r.status===200) throw Error(p+' açık'); }
  let r=await fetch(u+'/api/auth',{method:'POST',headers:O,body:JSON.stringify({username:'admin',password:'Kaizen123!'})}); if(r.ok) throw Error('demo şifresi çalıştı');
  r=await fetch(u+'/api/auth',{method:'POST',headers:O,body:JSON.stringify({username:'admin',password:'$SIFRE'})}); if(!r.ok) throw Error('ilk şifreyle giriş olmadı '+r.status);
  const c=r.headers.get('set-cookie').split(';')[0];
  r=await fetch(u+'/api/auth',{method:'POST',headers:{...O,Cookie:c},body:JSON.stringify({action:'password',oldPassword:'$SIFRE',password:'Yeni-Sifre-Duman-1'})}); if(!r.ok) throw Error('şifre değişmedi');
  const h=r.headers; if(!/default-src 'self'/.test(h.get('content-security-policy')||'')) throw Error('CSP yok');
  console.log('✓ kurum kipi, kapalı geliştirme uçları, ilk şifre, şifre değişimi, güvenlik başlıkları');
})().catch(e=>{console.error(e.message);process.exit(1)})"
docker exec "$AD" node kurulum/yedek.mjs al /veri/yedek 2>&1 | grep -v -i warning
echo "✓ yedek alındı"
# Yeniden başlatınca veri kalıcı mı: yeni şifre geçerli olmalı.
docker restart "$AD" >/dev/null; bekle
icinde "
fetch('http://127.0.0.1:8787/api/auth',{method:'POST',headers:{Origin:'http://127.0.0.1:8787','Content-Type':'application/json'},body:JSON.stringify({username:'admin',password:'Yeni-Sifre-Duman-1'})})
.then(r=>{if(!r.ok)throw Error('yeniden başlatınca veri kayboldu');console.log('✓ yeniden başlatmadan sonra veri kalıcı')}).catch(e=>{console.error(e.message);process.exit(1)})"
echo "Duman testi geçti: $IMAJ"
