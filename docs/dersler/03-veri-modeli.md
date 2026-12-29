# Ders 3 · Veri modeli: İvme veriyi nerede, hangi biçimde tutuyor?

> **Süre:** 40 dakika · **Ön bilgi:** [Ders 1](01-bir-komutun-yolculugu.md) · **Bu dersten sonra şunu anlatabilirsin:** Hangi tablonun ne tuttuğunu, öneri verisinin neden tek bir JSON kaydında durduğunu, bunun ölçek sınırını rakamla ve "gerçek kurumda nasıl olmalı" sorusunun cevabını.

---

## 1. Neden önemli?

Mülakatta en sık gelen teknik sorulardan biri: **"Verin nasıl modellenmiş, 10 kat büyürse ne olur?"** İvme'de bu sorunun cevabı bilinçli bir ödünleşim (trade-off) içeriyor. Bu ödünleşimi kendin bilip söylersen zayıf nokta değil, olgunluk göstergesi olur. Karşı taraf bulursa "bilmiyormuş" izlenimi doğar.

## 2. Kavram: tablo ve belge

İki temel yaklaşım var:

| Yaklaşım | Nasıl | Depo benzetmesi |
|---|---|---|
| **İlişkisel (tablolu)** | Her şey ayrı tabloda: öneriler, aksiyonlar, geçmiş satırları. Aralarında kimlik numarasıyla bağ var | WMS: stok, lokasyon, hareket, sipariş ayrı tablolar. "A-12'deki paletin hareketleri" sorgusu anında gelir |
| **Belge (doküman)** | Bir varlığın her şeyi tek bir paket hâlinde (JSON) saklanır | Her paletin üstünde tüm geçmişini taşıyan bir dosya. Tek paleti okumak kolay; "geçen ay Mal Kabul'de kaç hareket oldu?" sorusu için bütün dosyaları açman gerekir |

İvme **karma** bir yol seçti: Kullanıcılar ve oturumlar **tabloda**. Bütün süreç verisi (öneriler, matris, ayarlar, ödüller, devirler) ise **tek bir satırdaki tek bir JSON belgesinde**.

## 3. İçeride ne var?

### Tablolar

```mermaid
erDiagram
    users ||--o{ sessions : "oturum açar"
    users ||--o{ api_tokens : "MCP anahtarı"
    users ||--o{ outbox : "e-posta alır"
    workspace {
        TEXT id PK "main (kurum) ya da v:uuid (demo ziyaretçisi)"
        TEXT data "BÜTÜN süreç verisi: JSON"
        INTEGER version "her yazmada +1"
    }
    users {
        TEXT id PK
        TEXT username "tekil"
        TEXT name
        TEXT department
        TEXT directorate
        TEXT role "admin, employee, pre, operation, manager, reward..."
        TEXT manager "yöneticinin id'si"
        TEXT password "tuz:PBKDF2 özeti"
        INTEGER must_change "1 = ilk girişte şifre değiştir"
        INTEGER active
        INTEGER failures "hatalı giriş sayısı"
        INTEGER locked_until
        TEXT email
        TEXT notify "instant, digest, off"
    }
    sessions {
        TEXT token PK "çerezdeki değerin SHA-256 özeti"
        TEXT user_id
        INTEGER expires
    }
    outbox {
        TEXT id PK
        TEXT email
        TEXT subject
        TEXT status "pending, retry, sent, failed, digest, merged"
        INTEGER attempts
        TEXT last_error
    }
    api_tokens {
        TEXT id PK
        TEXT user_id
        TEXT hash "anahtarın özeti, tekil"
        INTEGER expires_at
    }
```

| Tablo | Nerede kuruluyor | Ne tutuyor |
|---|---|---|
| `users` | `lib/server.ts → ensureBaseSchema` | Kişiler, roller, şifre özetleri, kilit bilgisi |
| `sessions` | aynı yer | Açık oturumlar (12 saat) |
| `workspace` | aynı yer | **Süreç verisinin tamamı** |
| `outbox`, `kv` | `lib/outbox.ts → ensureSchema` | Gönderilecek e-postalar; "günlük iş bugün çalıştı mı" gibi küçük ayarlar |
| `api_tokens` | `lib/tokens.ts` | MCP kişisel erişim anahtarları (özetli) |
| `kurulum_ayar` | `lib/kurulum.ts` | Kurum kurulumunda ilk kurulum adımları, bildirim onayı |

Tablolar uygulamanın ilk açılışında `CREATE TABLE IF NOT EXISTS` ile kendiliğinden kuruluyor. Bu yüzden ilk yayında ayrıca "migration" komutu çalıştırmak gerekmiyor.

### `workspace.data` içi (gerçek demo verisinden kısaltılmış örnek)

```json
{
  "operations": ["Mal Kabul", "Depolama", "Toplama", "Sevkiyat", "Satın Alma", "..."],
  "matrix": [
    { "operation": "Mal Kabul", "pre": "u8", "operationOwner": "u9", "gain": "u9", "score": "u21",
      "directorate": "Lojistik Müdürlüğü" }
  ],
  "proposals": [
    {
      "id": "KZ-2026-0076",
      "title": "Sipariş onay adımlarının sadeleştirilmesi",
      "status": "Ön değerlendirme",
      "owner": "u16",
      "operation": "Satın Alma",
      "rev": 41,
      "history": [ { "at": "2026-11-17T16:58:20.137Z", "actor": "u33", "text": "Öneri gönderildi." } ],
      "actions": [], "support": [], "attachments": [], "stageLog": []
    }
  ],
  "settings": { "currency": "₺", "lists": { "categories": ["..."] }, "org": { "..." : "..." } },
  "rewards": [], "transfers": [], "audit": []
}
```

Alan alan:

- **`matrix`**: Atama matrisi. "Mal Kabul'e gelen önerinin ön değerlendiricisi u8, bölüm sorumlusu u9, kazanç girişini de u9 yapar, puanı u21 verir." `ownerFor` (Ders 1) sorumluyu buradan bulur. **Senin "her bölümün tek sorumlusu var" kuralın tam olarak bu tablo.** Demoda bölüm sorumlusu süreç geliştirmecidir (iyileştirmelerin çoğu sistemsel) ve operasyon müdürüne bağlıdır: öneriyi değerlendiren kazancı da girer, girişi onun onayı sayılır, kazancı onun müdürü, yani faydayı kendi rakamlarında görecek operasyon müdürü onaylar. Kazancı başka bir birim (ör. finans) hesaplıyorsa `gain` başka kişiye verilir; o zaman önce değerlendirici, sonra müdürü onaylar.
- **`proposals[].owner`**: Topun şu an kimde olduğu. Durum panosundaki "bekleyen işlerim" buna bakar.
- **`proposals[].rev`**: Önerinin en son değiştiği `version`. Kayıt bazlı çakışma kontrolü (Ders 1, Adım 4).
- **`proposals[].stageLog`**: Her aşamaya ne zaman girip ne zaman çıktığı. "Aşama ortalama süresi" raporu bundan hesaplanır.
- **`history`**: İnsanın okuyacağı geçmiş. **`audit`**: Ayar değişikliklerinin denetim izi (yalnız yönetici görür).
- **`transfers`**: Devir kayıtları, önceki ve sonraki sorumlu değerleriyle. "Devir geri alınabilir olmalı" kuralın bu kayıtlarla mümkün.

## 4. Karar ve sonucu: neden tek JSON?

**Neden böyle yapıldı:**

1. **Hız:** Pilot kurmak için en hızlı yol. Yeni bir alan eklemek (`location`, `campaign`, `endorsements`…) için tablo değişikliği (migration) yazmak gerekmedi. JSON'a alan eklemek yetti.
2. **Tutarlılık bedava geldi:** Bir işlem birden çok şeyi değiştiriyor (öneri + ödül + devir kaydı). Hepsi tek bir `UPDATE` ile yazıldığı için "yarısı yazıldı" durumu oluşamıyor.
3. **Geri alma ve test kolay:** Bütün durum tek bir nesne. `applyCommand` bu nesneyi alıp değiştiriyor; testte veritabanı bile gerekmiyor.

**Bedeli (rakamlarla):**

| Ölçü | Değer | Kaynak |
|---|---|---|
| Kurulumun tek kayıt sınırı | 1.900.000 bayt (`STATE_MAX_BYTES`) | `lib/proposal-import.ts` |
| Neden bu sınır | Cloudflare D1'de bir satır en fazla ~2 MB | Cloudflare D1 sınırları |
| Demo verisinde öneri başına boyut (fotoğraf hariç) | ≈2,4 KB | 3.12.2026'da `lib/vitrin/state.json` ölçüldü (120 öneri) |
| Fotoğrafsız yaklaşık kapasite | ≈800 öneri | 1.900.000 / 2.400 |
| Fotoğraflı | Çok daha az: fotoğraflar da (sıkıştırılmış, ~400 KB'a kadar) aynı JSON'da | `attachments[].data` |

> Eski rehberde "≈600 öneri" yazıyordu. Bugünkü ölçümle fotoğrafsız ≈800 çıkıyor. Öneri başına geçmiş uzadıkça bu sayı düşer. Gerçek kurum verisinde **[doğrulanacak]**.

Ölçekle ilgili ikinci bedel **yazma maliyeti**: Her işlem, tek bir öneriyi değiştirse bile bütün JSON'u okuyup bütün JSON'u yeniden yazıyor. 800 öneride bu ≈2 MB okuma + 2 MB yazma demek. Aynı anda çok kişi işlem yaparsa `WHERE version=?` çakışmaları artar, 3 denemede de yazamayan kişi "Sistem şu an yoğun" mesajı alır.

**Bu yapı nerede uygun, nerede değil:**

| Durum | Uygun mu? |
|---|---|
| Portföy demosu, pilot, birkaç yüz kullanıcı, yılda birkaç yüz öneri | ✅ Uygun |
| 1000+ eş zamanlı kullanıcı, yılda binlerce öneri, fotoğraf yoğun | ❌ Uygun değil |

## 5. Yanlış / doğru: gerçek kurumda nasıl olmalı?

**❌ Bu ölçekte uygun olmayan:** Her şeyi `workspace.data` içinde tutmak.

**✅ Kurum ölçeği için doğru model** (tam tablolu model; 2.0.0'da ilk adımı yapıldı, bkz. 5b):

```sql
CREATE TABLE proposals (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, problem TEXT, solution TEXT,
  operation TEXT NOT NULL, category TEXT, author TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL, owner TEXT REFERENCES users(id), anonymous BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL, stage_at TIMESTAMPTZ NOT NULL,
  rev INTEGER NOT NULL DEFAULT 1                    -- çakışma kontrolü kayıt başına, doğal olarak
);
CREATE INDEX proposals_owner_status ON proposals(owner, status);   -- "bekleyen işlerim" sorgusu için
CREATE TABLE proposal_history (proposal_id TEXT REFERENCES proposals(id), at TIMESTAMPTZ, actor TEXT, text TEXT);
CREATE TABLE actions (id TEXT PRIMARY KEY, proposal_id TEXT REFERENCES proposals(id), owner TEXT, due DATE, status TEXT);
CREATE TABLE attachments (id TEXT PRIMARY KEY, proposal_id TEXT REFERENCES proposals(id), name TEXT, storage_key TEXT);
-- fotoğrafın kendisi veritabanında değil, dosya deposunda (R2, S3 ya da sunucu diski)
```

Ne değişir:

- Bir öneriye işlem yapmak **yalnız o satırı** günceller: `UPDATE proposals SET status=?, owner=?, rev=rev+1 WHERE id=? AND rev=?`. Ders 1'deki iyimser eşzamanlılık aynen kalır, sadece kayıt başına olur.
- "Bekleyen işlerim" bütün veriyi indirip süzmek yerine indeksli bir sorgu olur.
- `canSee` kuralı SQL `WHERE` koşuluna çevrilir. **İşte en zor kısım bu:** Kural iki yerde (TypeScript ve SQL) yaşamaya başlar. Birini değiştirip ötekini unutma riski doğar. Çözümü, ikisini aynı testle sınamaktır.
- Fotoğraflar JSON'dan çıkar. Kapasite sınırı pratikte kalkar.

**Geçiş maliyeti:** `applyCommand` bugün bütün durumu bellekte alıp değiştiriyor. Tablolu modelde ya (a) önce ilgili öneriyi ve bağlı kayıtlarını okuyup aynı fonksiyona verirsin (fonksiyon büyük ölçüde korunur), ya da (b) her komutu SQL'e çevirirsin. (a) yolu daha güvenli: kurallar ve testler korunur. Tahmini iş: birkaç günlük yeniden yapılanma + veri taşıma betiği. **[doğrulanacak: ayrıntılı tahmin ayrı bir kapsam çalışması ister]**

## 5b. Aralık 2026: yapılan (2.0.0, satır bazlı depolama)

Tetikleyen ölçüm: kurum kipinde bin kişi aynı tek satıra yazınca 385 öneri kaydedilirken **2 192 sürüm çakışması**, p95 17–26 sn ve 2 GB kapta bellek aşımı ([YUK_TESTI.md](../YUK_TESTI.md)). Seçilen yol yukarıdaki **(a)**: kurallar ve testler korundu.

| Tablo | Ne tutar | Kilit |
|---|---|---|
| `workspace` | Yalnız başlık: her yazmada bir artan `version` (`data` boş; 1.x'te bütün JSON) | — |
| `ws_proposal` | Öneri başına bir satır: `data` (önerinin JSON'u), `ord` (sıra, yeni en üstte), `rev` (son yazan sürüm) | Satır başına `rev` |
| `ws_doc` | Öneri dışı parçalar: `settings`, `matrix`, `units`, `operations`, `transfers`, `importBatches` | Parça başına `rev` |
| `ws_reward` | Ödül başına bir satır (26 Aralık 2026): `pid` önerisi, `ord` sıra. Önce `ws_doc`'ta tek diziydi; dizi büyüyünce satır sınırına takılıp ödül kararı kaydedilemiyordu | Satır başına `rev` |
| `ws_audit` | İşlem geçmişi, yalnız eklenir | Yok (ekleme çakışmaz) |
| `ws_gone` | Silinen önerinin izi | — |

Bir işlemin yolu (`lib/store.ts`): satırlardan bütün durum bellekte kurulur → `applyCommand` aynen çalışır → okunan anla karşılaştırılıp **yalnız değişen satırlar** tek toplu yazmada (D1 `batch` = işlem) yazılır. Her değişen satır "okuduğum sürümde mi" diye denetlenir; değilse `ws_guard` tablosuna `CHECK (ok = 1)`'i bozan bir satır eklenmeye çalışılır, hata bütün toplu yazmayı geri alır ve işlem baştan denenir. Farklı önerilere yazan iki kişi artık birbirini hiç görmez.

Okuma yolu: 30 sn'lik yoklama `?v=` ile gelir; arada yalnız öneriler değiştiyse yalnız onlar gider (yerel ölçüm: 147 KB yerine 15 KB). Görünürlüğü etkileyen bir parça (ayar, matris, devir) değiştiyse bütün durum gider; ödül değiştiyse yalnız o ödülü gören kişiye, çünkü görünürlük ve anonimlik gizlemesi onlara bağlıdır.

Yolda çıkan iki şey:
- **Öneri numarası sıcak nokta oldu.** Herkes "en büyük + 1"i hesaplayınca 30 eşzamanlı öneriden 26'sı birincil anahtarda çakışıp "yoğun" aldı. Numara artık atomik bir sayaçtan ayrılıyor (`reserveNumber`): 30/30. Bedeli: doğrulamada reddedilen öneri numarasını harcar, numaralarda boşluk olabilir.
- **Tanım işlemleri yük altında hiç kaydedilemezdi:** eskiden öneri dışı işlem tam sürüm eşleşmesi istiyordu; bin kişi yazarken sürüm her saniye değişiyor. Artık yalnız öneri dışı parçalar değiştiyse eski sayılıyor.

Yukarıdaki tam modelden farkı: öneri hâlâ kendi satırında **JSON**; aksiyon, geçmiş ve ekler ayrı tablo değil. `canSee` SQL'e çevrilmedi (kural tek yerde kaldı). İşlem yolu hâlâ bütün alanı okur; ölçüm gerektirirse sıradaki adım budur.

## 6. Kendin dene

**A) Veriyi kendi gözünle gör (yerelde)**

Yerelde `pnpm start` varsayılan olarak **demo (vitrin) ayarıyla** açılır (`wrangler.jsonc` → `IVME_VITRIN: "1"`). Yani rol düğmesiyle şifresiz girersin, ziyaretçi alanın `v:<uuid>` adıyla açılır.

```bash
pnpm build && pnpm start                  # http://127.0.0.1:8787 → tarayıcıda aç, "Sistem yöneticisi" rolüyle gir
# ikinci bir terminalde (proje klasöründe):
node docs/dersler/araclar/veri-bak.mjs
```

Gerçek çıktı (3.12.2026, yerel deneme):

```
Çalışma alanları (main = kurum kaydı, v:… = demo ziyaretçisi):
  main                                     sürüm    1   343 KB
  v:5f6839e4-7ba7-4819-bb02-7a5ed7444b0f   sürüm    1   161 KB
Kullanıcı sayısı: 53
Açık oturum: 1
```

Şimdi uygulamada **Ön değerlendirme** aşamasındaki bir öneriyi kabul et (not: "Ders denemesi") ve o önerinin numarasıyla tekrar çalıştır:

```bash
node docs/dersler/araclar/veri-bak.mjs KZ-2026-0045
```

```
Alan v:5f6839e4-… (sürüm 2)
{ durum: 'Bölüm değerlendirmesi', sahip: 'u11', rev: 2, anonim: false }
Son geçmiş: [
  '2026-12-03T20:44 Kabul notu: Ders denemesi',
  '2026-12-03T20:44 Ön değerlendirme → Bölüm değerlendirmesi · Oğuz Koç',
  '2026-11-24T07:00 Öneri gönderildi.'
]
```

Okuması: Senin alanının sürümü 1'den 2'ye çıktı; önerinin `rev` değeri 2 oldu (Ders 1, Adım 6); sahibi ön değerlendiriciden bölüm sorumlusuna geçti (matris); geçmişe iki satır eklendi. En yeni satır en üstte, çünkü `log` `unshift` ile başa ekliyor. `main` kaydı hiç değişmedi: ziyaretçiler birbirinin ve kurum kaydının verisine dokunamıyor.

**B) Kapasiteyi hesapla:** Kendi şirketinde yılda kaç öneri geliyor? Ortalama bir önerinin geçmişi kaç satır? Bu sayılarla "İvme'nin bugünkü yapısı bize kaç yıl yeter?" sorusunu cevapla. Mülakatta rakamla konuşmak çok güçlü.

## 7. Kontrol soruları

<details><summary>1. Bir öneriye kabul verildiğinde veritabanında kaç satır, hangi tabloda değişir?</summary>

`workspace` tablosunda tek satır (`id='main'`, demoda `v:<uuid>`). `data` kolonundaki bütün JSON yeniden yazılır ve `version` 1 artar. E-posta gidecekse ayrıca `outbox` tablosuna satır eklenir.
</details>

<details><summary>2. Tek JSON yaklaşımının iki faydası ve iki bedeli nedir?</summary>

Fayda: (1) Yeni alan eklemek için tablo değişikliği gerekmiyor, pilot hızlı kuruldu. (2) Bir işlemin değiştirdiği her şey tek `UPDATE` ile yazıldığı için yarım kayıt oluşmuyor; test de veritabanısız yapılabiliyor. Bedel: (1) ≈1,9 MB tek satır sınırı, fotoğrafsız ≈800 öneri. (2) Her işlem bütün veriyi okuyup yazıyor; yoğun eş zamanlı kullanımda çakışma ve yavaşlama.
</details>

<details><summary>3. Tablolu modele geçerken en riskli kısım hangisi, nasıl yönetirsin?</summary>

Görünürlük kuralının (`canSee`) hem TypeScript'te hem SQL'de yaşamaya başlaması. Yönetim: Aynı senaryoları iki uygulamaya da koşan ortak bir test seti. Bugünkü `anonimlik.test.ts` "süpürme" mantığı burada da kullanılabilir.
</details>

---
**İlerleme:** ☐ Okudum · ☐ Kendi cümlemle anlattım · ☐ "Kendin dene A"yı yaptım
