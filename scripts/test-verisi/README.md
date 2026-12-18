# Büyük test verisi

Programı çok sayıda ve çeşitli kayıtla denemek içindir. **Canlı ortamda kullanmayın**: yükleme, yerel veritabanındaki kullanıcıları ve önerileri siler.

```sh
# 1) Veriyi üret (state.json ve users.json oluşur)
node $(ls node_modules/.pnpm/tsx@*/node_modules/tsx/dist/cli.mjs) scripts/test-verisi/uret.ts
# 2) Yerel sunucu kapalıyken yükle (önce bir kez npm run build ve migrasyon yapılmış olmalı)
node scripts/test-verisi/yukle.mjs
# 3) Sunucuyu başlat
npm start
```

Giriş: tüm hesaplarda şifre `Kaizen123!`. Örnek kullanıcı adları: `admin` (yönetici), `mudur.lojistik`, `mudur.uretim` (müdürler), `on.lojistik` (ön değerlendirici), `op.lojistik` (operasyon sorumlusu), `calisan` (çalışan). Diğerleri `k3`, `k4`… biçimindedir.

İçerik: 49 kullanıcı, 6 müdürlük, 9 operasyon, 300 öneri; her durumda kayıt, yorumlar, standart ret nedenleri, geciken aksiyonlar, uzun başlık, aynı isimli kişiler, işleri üzerinde kalmış pasif bir kullanıcı.

Öneri içerikleri `katalog.ts` ve `katalog-ek.ts` dosyalarından gelir (128 farklı öneri, her bölümde en az 14). Üretici katalogdan geri koymadan çeker: canlı demonun 120 önerisi tekildir, havuz yalnız tam ölçekte (300 öneri) yeniden karıştırılır. Destek bekleyen önerilerde birim, açık aksiyonun içeriğinden gelir (`destek.ts`: tedarik ve temin Satın Alma, terminal ve sistem BT, montaj ve işaretleme Teknik İşler); talep numarası ön eki de o birimin sistemindendir. Bölüm sorumluları operasyon müdürüne bağlı süreç geliştirmecilerdir ve kazancı da onlar girer. Öneri içerikleri: her başlığın sınıfı, sorunu, çözümü, beklenen faydası, aksiyonları ve kazanç ölçümü birbiriyle uyumludur. Parasal kazanç tutarı ölçümden hesaplanır (zaman: vardiya başına dakika × 2 vardiya × 250 gün × dakika maliyeti; hata: aylık azalma × 12 × hata maliyeti; malzeme: aylık azalma × 12 × birim fiyat) ve açıklama aynı hesabı anlatır. İngilizce demo aynı ölçümleri dolarla (yaklaşık 1/20) kullanır.


## Vitrin verisinde puan tablosu geçişi (2.2.0)

`lib/vitrin` verisi 2.2.0'da `puan-tablosu-gecisi.ts` ile puan tablosuna geçirildi: en eski 4 tamamlanan önerinin puanı
"eski tablo" olarak kaldı, diğerleri aynı basamak seçimleriyle yeni tabloya taşındı, ödül kuralları sınıfa bağlandı,
iki öneri hızlı kaizen oldu, iki öneride "zaten uyguladım" kararı bölüm sorumlusunu bekliyor. Örnekleri numarayla değil
kurala göre seçer (eski tablo: en eski 4 puan; hızlı kaizen: op.lojistik'teki ve en yeni tamamlanan ikişer öneri);
vitrin verisi `uret.ts` ile yeniden üretildikten sonra değiştirilmeden çalıştırılır:

```sh
IVME_OLCEK=0.4 IVME_CIKTI=lib/vitrin npx tsx scripts/test-verisi/uret.ts
IVME_OLCEK=0.4 IVME_DIL=en IVME_CIKTI=lib/vitrin/en npx tsx scripts/test-verisi/uret.ts
npx tsx scripts/test-verisi/puan-tablosu-gecisi.ts
```

Tutarlılık `tests/kor-test-saha.test.ts` bölüm 11'de denetlenir: başlıklar tekil, destek birimi ve talep ön eki aksiyona
uygun, kazancı bölüm sorumlusu girer, onaylayan bölümün müdürlüğünün müdürüdür.

## Ortak demo evreni

Kullanıcılar Yıldız Ev & Yaşam evrenindeki kişilerdir (`lib/evren/evren.json`, kaynak `ysfdurak.com/sablonlar/evren`).
Üretici önce rastgele ad üretir, sonra her kullanıcıyı rolüne ve birimine göre evrendeki kişiyle değiştirir; böylece
`rnd()` sırası ve öneri verisi değişmez. Lojistik Müdürlüğü Gebze Ana Dağıtım Merkezi'dir (müdür Nihat Bozkurt),
Üretim Müdürlüğü İnegöl Mobilya Fabrikası'dır (müdür Tamer Gündoğdu). Bir birimin havuzu biterse üretim durur;
evrene kişi eklemek için `ysfdurak.com/sablonlar/evren/uret.py`. Denetim: `tests/evren.test.ts`.
