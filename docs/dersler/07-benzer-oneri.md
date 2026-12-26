# Ders 7 · Benzer öneri: yapay zekâ kullanmadan "bu daha önce önerildi mi?" sorusu

> **Süre:** 35 dakika · **Ön bilgi:** yok · **Bu dersten sonra şunu anlatabilirsin:** Benzerlik puanının nasıl hesaplandığını rakamla; Türkçe için neden basit bir kökleme seçildiğini ve nerede yanıldığını; yapay zekâ neden kullanılmadığını ve ileride kurum içi bir model nasıl takılabileceğini.


> **27 Aralık 2026'da yöntem değişti.** Aşağıdaki 2, 3, 5 ve 6. bölümler ilk sürümü (Jaccard, ilk 5 harf) anlatır; neden yetmediğini anlamak için duruyor. Bugünkü yöntem 0. bölümde.

---

## 0. Bugünkü yöntem ve neden değişti

**Belirti (kör test):** "Toplama arabası" önerisine eldiven, rota ve dağılım önerileri çıktı; tek ortak kelime bölüm adı "Toplama"ydı. "Okutma masası" önerisine aynı bölümdeki masa önerisi hiç çıkmadı.

**Kök neden:** Jaccard her kelimeyi eşit sayar. "Süresinin azaltılması" ile "forklift" aynı değerdeydi. İlk 5 harf de "akü", "aküle", "aküsü" diye tek kelimeyi üçe bölüyordu.

**Depo benzetmesi:** İki siparişte de poşet olması onları benzer yapmaz; ikisinde de az satan aynı yedek parça varsa benzer. Az geçen kelime çok şey söyler.

```
ağırlık(kelime) = log( (öneri sayısı + 20) / (kelimenin geçtiği öneri sayısı + 1) )
kalıp söz ("süre", "azaltmak") × 0,2   ·   bölüm adındaki kelime × 0,3   ·   başlıktaki kelime × 1,6
puan = ortak ağırlıkların çarpımları toplamı ÷ (iki önerinin ağırlık boyları)      → kosinüs benzerliği
```

**Nasıl ölçtük:** `tests/benzer/ciftler.txt` içinde 60 "aynı fikir, saha diliyle" ve 40 "karşılığı yok" örneği var. Yarısıyla ayar yapıldı, öbür yarısına yalnız sonda bakıldı.

| | İlk sürüm | Bugün |
|---|---|---|
| Ayar yarısı: karşılığı ilk 5'te | 13 / 30 | 28 / 30 |
| Denetim yarısı: karşılığı ilk 5'te | 19 / 30 | 28 / 30 |
| Karşılığı yokken uyarı | 14 / 40 | 8 / 40 |

**Sınırı:** Örnekleri katalogu bilen biri yazdı; gerçek çalışanların önerilerinde sonuç daha düşük çıkabilir. Ortak ya da eş anlamlı hiçbir kelime yoksa hâlâ kaçırır.

**Ders:** Eşiği ya da kökü "bana doğru geldi" diye değil, sayılan örneklerle değiştir. İlk ölçümde katalogun yalnız dörtte biri yüklenmişti ve sonuç yanlıştı; ölçüm artık beklenen başlık katalogda yoksa durur.

---

## 1. Neden var?

Öneri sistemlerinde aynı fikir defalarca gelir: "Rampaya sıra ekranı konsun." Her seferinde sıfırdan değerlendirmek israftır (yalın dilde **muda**). Öte yandan aynı fikri veren ikinci kişi "benimki reddedildi, onunki kabul edildi" diye küser. Benzer öneri kontrolü iki kişiye yardım eder:

- **Değerlendiriciye:** "Buna benzer KZ-2026-0041 var, durumu Tamamlandı." Mükerrer işaretleyebilir.
- **Çalışana** (gönderim öncesi): "Buna benzer bir öneri zaten var, desteklemek ister misin?" Gönderimi **engellemez**, karar onda.

Kısıt senin koyduğun kural: **Ücretli yapay zekâ yok, öneri içeriği dışarı çıkmaz.** Yani dil modeli olmadan, sadece kelime hesabıyla.

## 2. Kavram: kelime kümesi benzerliği (Jaccard)

İki metni **kelime torbası** gibi düşün. Benzerlik = ortak kelime sayısı ÷ toplam farklı kelime sayısı.

```
A = {rampa, araç, bekle, randevu}
B = {araç, randevu, saat, tedarikçi, plan}
Ortak (A ∩ B) = {araç, randevu}                  → 2
Hepsi (A ∪ B) = {rampa, araç, bekle, randevu, saat, tedarikçi, plan}   → 7
Jaccard = 2 / 7 = 0,29
```

**Depo benzetmesi:** İki siparişin ne kadar benzediğini ölçmek için ortak ürün kodlarını sayıp toplam farklı ürün koduna bölmek. Miktarlara, sıraya bakmazsın; sadece "hangi kalemler var".

Ama ham kelimeler çalışmaz: "araç", "araçlar", "araçları" üç farklı kelime gibi sayılır. Bu yüzden önce **temizlik** yapılır.

## 3. İçeride ne oluyor? — `lib/similar.ts`

### Adım 1 · Metni kelime köklerine çevir: `tokenize`

```ts
const STOP = new Set("ve ile için bir bu şu o da de ki ... yapılması yapılmalı ... ise değil ...".split(" "));
const STEM = 5;
const stem = (w) => (w.length > STEM ? w.slice(0, STEM) : w);   // "Türkçe ekler sonda olduğu için ilk 5 harf çoğu zaman yeterli"

export function tokenize(text, synonyms = []) {
  // eş anlamlı grupları tek köke indir: ["araç","kamyon","tır"] → hepsi "araç"
  ...
  return new Set(
    text.toLocaleLowerCase("tr")                       // ① Türkçe küçük harf: "I" → "ı", "İ" → "i"
      .replace(/[^a-zçğıöşü0-9\s]/g, " ")              // ② noktalama at
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w))   // ③ kısa, dolgu ve sayı kelimeleri at
      .map((w) => map.get(stem(w)) || stem(w)),        // ④ ilk 5 harf + eş anlamlı
  );
}
```

- **①** `toLocaleLowerCase("tr")` olmadan "IŞIK" → "işik" olurdu (İngilizce kuralı). Türkçede doğrusu "ışık". Ders 2'deki `\b` tuzağının kardeşi.
- **③** "ve", "için", "olması" gibi kelimeler her öneride var. Bırakılsa her şey her şeye benzerdi.
- **④** Türkçe sondan eklemeli bir dil: kök başta, ekler sonda. "rampada", "rampaya", "rampanın" → hepsi "rampa". İlk 5 harfi almak, gerçek bir kök bulucunun (morfolojik çözümleyici) çok basit bir yaklaşığı.

### Adım 2 · Puanla: `findSimilar`

```ts
const titleScore = jaccard(tTitle, pTitle);                                         // sadece başlıklar
const bodyScore  = jaccard(new Set([...tTitle, ...tBody]), new Set([...pTitle, ...pBody]));   // başlık + sorun + çözüm
const score = (2 * titleScore + bodyScore) / 3                                       // başlık 2 kat ağırlıklı
            + (sameOperation ? 0.06 : 0)                                             // aynı bölüm: küçük bonus
            + (sameCategory  ? 0.02 : 0);                                            // aynı sınıf: daha küçük bonus
if (score < SIMILAR_THRESHOLD) continue;                                             // eşik 0,16
```

Neden başlık 2 kat? Başlık, önerinin özüdür; uzun açıklamalardaki tesadüfi ortak kelimeler puanı şişirmesin.

Neden eşik bu kadar düşük (0,16)? Kodun yorumu: **"Düşük tutulur, çünkü karar her zaman insanda."** Kaçırılan bir benzer öneri (yanlış negatif), gösterilen alakasız bir öneriden (yanlış pozitif) daha pahalı. Alakasız olanı değerlendirici bir bakışta geçer; kaçırılanı kimse fark etmez.

Sonuçla birlikte **ortak kelimeler** de gösterilir ("eşleşme nedeni"). Kullanıcı puanın neden yüksek çıktığını görür: kara kutu yok.

### Adım 3 · Değiştirilebilir sağlayıcı — `lib/similarity.ts`

```ts
export const keywordProvider = { name: "kelime", find: async (...) => findSimilar(...) };
export function similarityProvider() { return keywordProvider; }   // bugün tek seçenek

export async function findSimilarSafe(target, proposals, synonyms, limit = 5) {
  const p = similarityProvider();
  try { return { provider: p.name, hits: await p.find(...) }; }
  catch (err) { /* kurum içi model hata verirse */ return { provider: "kelime", hits: findSimilar(...) }; }
}
```

Bu bir **arayüz** (sözleşme): "Bir sağlayıcı, öneri alır, benzer listesi döner." Bugün tek sağlayıcı kelime eşleştirmesi. Bir kurum kendi sunucusunda bir dil modeli çalıştırıyorsa, aynı sözleşmeyle ikinci bir sağlayıcı yazılır. O çökerse kendiliğinden kelime eşleştirmesine dönülür. **Ekran hiçbir zaman hata vermez.** Web, öneri formu ve MCP aracı (`benzer_oneriler`) hep `findSimilarSafe`'i çağırır.

## 4. Karar ve sonucu

| Karar | Kazanç | Bedel |
|---|---|---|
| Dil modeli yok, kelime hesabı | Ücretsiz, anında, öneri içeriği hiçbir yere gitmiyor, sonuç açıklanabilir | Anlam benzerliğini yakalamaz: "sıra bekleme" ile "kuyruk" farklı kelimelerse eşleşmez |
| İlk 5 harf kökleme | Tek satır kod, bağımlılık yok | Yanılır (aşağıda, gerçek çıktılarla) |
| Eş anlamlılar Tanımlar'dan | Kurum kendi jargonunu öğretir ("araç = kamyon = tır") | Biri listeyi güncel tutmalı |
| Düşük eşik | Kaçırma az | Ara sıra alakasız öneri listelenir |
| Benzerler **bütün** öneriler arasında aranır, sonuç özet olarak döner | Mükerrer, görülemeyen bir öneriyle de yakalanır | **Bilinçli bir görünürlük istisnası:** Kullanıcı göremediği bir önerinin numarasını, başlığını, bölümünü ve durumunu görebilir (açamaz: `canOpen` yanlış). Önerenin kimliği dönmez. Bu karar `IYILESTIRME_NOTLARI.md`'de "ayrı bir yetki kararı" olarak yazılı. [Ders 2](02-kim-neyi-gorur.md)'deki "görülemeyen hiçbir şey dönmez" kuralına bir istisna. Mülakatta sorulursa bilinçli olduğunu söyle |

## 5. Yanlış / doğru: kökleme gerçekte nerede yanılıyor?

`benzerlik-dene.ts` aracının gerçek çıktısı (3.12.2026):

```
3) Zayıf nokta: 'ilk 5 harf' kökleme
   araç     → araç   araçlar   → araçl      ← yanlış negatif: aynı kelime, farklı kök
   bekleme  → bekle   beklenti  → bekle     ← yanlış pozitif: "bekleme" ≠ "beklenti"
   palet    → palet   paletler  → palet     ← doğru
```

Bir tane daha, ilk çıktıda gizli: Yeni önerinin metninde "bekliyor" → `bekli`, başlığında "bekleme" → `bekle`. Türkçede ek gelince ünlü daralıyor (bekle-**i**yor). İlk 5 harf bunu yakalamıyor.

**❌ Daha kötüsü olurdu:** Hiç kökleme yapmamak. "Rampada" ile "rampaya" hiç eşleşmezdi.

**✅ Daha iyisi (şöyle daha iyi olur):** Gerçek bir Türkçe kök bulucu (ör. Zemberek ya da benzeri açık kaynak bir morfolojik çözümleyici). Bedeli: bağımlılık, boyut, Workers'ta çalıştırma zorluğu. Ara bir yol: "4 harften kısa kelimeyi olduğu gibi bırak, ünlü daralmasını (`-iyor`, `-uyor`) düzelt" gibi birkaç kural eklemek ve bunu örnek önerilerle **ölçmek**. Ölçmeden değiştirme: Eşik ve kökleme birlikte ayarlanmış, birini değiştirmek ötekini bozabilir. Testler: `tests/round5.test.ts`.

## 6. Kendin dene

```bash
TSX=$(ls node_modules/.pnpm/tsx@*/node_modules/tsx/dist/cli.mjs | head -1)
node "$TSX" docs/dersler/araclar/benzerlik-dene.ts
```

Gerçek çıktı (3.12.2026):

```
1) Kelime kökleri (ilk 5 harf, dolgu kelimeleri atılmış):
   yeni başlık : rampa · araç · bekle · süres · uzun
   yeni metin  : araçl · rampa · önünd · sıras · bekli · boşal · gecik · rande · siste · sıra · ekran · kurul

2) Puanlar (eşik 0.16; altı listelenmez):
   A "Araç kabulünde randevu" → 0.23  ortak: Rampada, araç, Araçlar, bekliyor, Randevu
   B "Müşteri beklentisi anketi" → eşiğin altında
   C "Forklift şarj alanı" → eşiğin altında

4) Eş anlamlı eklenince ('araç' = 'kamyon'):
   eş anlamsız : eşiğin altında
   eş anlamlı  : 0.18
```

Okuması:
- A doğru bulundu (randevu, rampa, araç ortak).
- B'de "beklenti" ile "bekleme" aynı köke düştü, ama tek ortak kelime puanı eşiğe taşımadı. Yanlış pozitif riski var ama bu örnekte zarar yok.
- "Kamyon" ile yazılmış aynı fikir, eş anlamlı tanımlanmadan **kaçırıldı**; tanımlanınca bulundu (0,18). Eş anlamlı listesinin neden önemli olduğunun kanıtı.

**Kendi denemen:** Dosyadaki `yeni` önerisini kendi deponda gerçekten gelmiş bir öneriyle değiştir, `eski` listesine benzer 2-3 öneri yaz. Algoritma seninle aynı kararı veriyor mu? Vermiyorsa hangi kelime yüzünden?

**Canlı demoda:** [ivme.ysfdurak.com](https://ivme.ysfdurak.com) → **Sistem yöneticisi** → **Tanımlar** → "Eş anlamlılar (benzer öneri araması)" bölümü. Sonra **Çalışan** rolüyle öneri yazarken 3. adımda benzer öneri uyarısını gör.

## 7. Kontrol soruları

<details><summary>1. Benzerlik eşiği neden düşük tutuldu?</summary>

Çünkü karar her zaman insanda. Alakasız bir öneriyi değerlendirici bir bakışta geçer (ucuz hata); kaçırılan bir mükerrer öneri ise hiç fark edilmez (pahalı hata). Düşük eşik kaçırmayı azaltır.
</details>

<details><summary>2. "İlk 5 harf" kökleme hangi iki tür hata yapar? Birer örnek ver.</summary>

Yanlış negatif: "araç" (4 harf, olduğu gibi) ile "araçlar" (`araçl`) farklı kök olur; ayrıca "bekleme" (`bekle`) ile "bekliyor" (`bekli`) ünlü daralması yüzünden ayrılır. Yanlış pozitif: "bekleme" ile "beklenti" aynı köke (`bekle`) düşer, anlamları farklı.
</details>

<details><summary>3. Bir kurum "biz kendi sunucumuzdaki dil modelini kullanmak istiyoruz" derse ne yaparsın?</summary>

`lib/similarity.ts`'deki sağlayıcı sözleşmesine uyan ikinci bir sağlayıcı yazarım: öneriyi kurumun kendi modeline gönderir, benzer listesini döner. `similarityProvider()` BT kilidi yoksa ve ayar açıksa onu seçer. Model hata verirse `findSimilarSafe` kendiliğinden kelime eşleştirmesine döner. Öneri içeriği kurum dışına çıkmaz; senin kuralın korunur.
</details>

---
**İlerleme:** ☐ Okudum · ☐ Kendi cümlemle anlattım · ☐ Kendi deponun önerileriyle denedim
