# Bozarak öğren laboratuvarı

Bir sistemin nasıl çalıştığını en hızlı, bir parçasını bilerek bozup ne olduğunu görerek öğrenirsin. Her laboratuvarda:

1. Kodda **tek bir satırı** değiştirirsin (bozma).
2. Testi çalıştırıp **belirtiyi** görürsün: hangi test, hangi mesajla düşüyor?
3. Belirtiden **nedene** gidersin. Gerçek hayatta hata ayıklama tam olarak budur.
4. Satırı geri alırsın, test yeniden yeşil olur.

> **Kurallar:** Yalnız **kendi bilgisayarındaki kopyada** ve ayrı bir dalda çalış. Bozuk kodu asla `main`'e gönderme; canlı sunucuda deneme yapma. Bittiğinde `git checkout -- .` ile her şeyi eski hâline getir.

Bütün laboratuvarlar **3 Aralık 2026'da bu depoda tek tek denendi**. Aşağıdaki hata çıktıları o denemelerden kopyalandı.

## Hazırlık (bir kez, ≈5 dakika)

```bash
git clone https://github.com/ysfdurak/ivme-oneri-kaizen.git
cd ivme-oneri-kaizen
git switch -c lab/bozarak-ogren
corepack enable
pnpm install --frozen-lockfile
bash scripts/test.sh          # önce her şey yeşil mi? (≈15 sn, sonda "Kurum ilk açılışı geçti" yazar)
```

Windows'ta `bash` komutu için **Git Bash** kullan (Git ile birlikte gelir: Başlat → "Git Bash"). Tek bir testi çalıştırmak için:

```bash
TSX=$(ls node_modules/.pnpm/tsx@*/node_modules/tsx/dist/cli.mjs | head -1)
node "$TSX" tests/workflow.test.ts
```

---

## Laboratuvar 1: Yetki kontrolünü kaldır

**İlgili ders:** [Ders 1](dersler/01-bir-komutun-yolculugu.md) · **Süre:** 10 dk

**Boz:** `lib/workflow.ts` dosyasında `if (b.action === "accept") {` satırını bul (≈1383. satır). Hemen altındaki satırı yorum yap:

```ts
  if (b.action === "accept") {
    // assert(responsible, "Yetkiniz yok.");
```

**Çalıştır:** `node "$TSX" tests/workflow.test.ts`

**Belirti (gerçek çıktı):**

```
AssertionError [ERR_ASSERTION]: Missing expected exception.
    at <anonymous> (.../tests/workflow.test.ts:12:8)
```

**Okuma:** "Missing expected exception" = "Hata bekliyordum, gelmedi." Testin 12. satırına bak:

```ts
assert.throws(()=>call({action:'accept',id},employee));
```

Test, **çalışanın** öneriyi kabul etmeye çalışınca hata almasını bekliyor. Satırı kaldırınca çalışan kabul edebildi. Gerçek hayatta bu, çalışanın kendi önerisini onaylayabilmesi demek.

**Düşün:** Arayüzde "Kabul et" düğmesi çalışana hâlâ görünmüyor. Bu durumda açık var mı? (Cevap: Evet. Tarayıcı konsolundan `fetch` ile istek atılabilir. Ders 1, bölüm 5.)

**Geri al:** `git checkout -- lib/workflow.ts`

---

## Laboratuvar 2: Anonimlik sızıntısı

**İlgili ders:** [Ders 2](dersler/02-kim-neyi-gorur.md) · **Süre:** 10 dk

**Boz:** `lib/model.ts` → `redactProposal` içindeki şu satırı:

```ts
    history: (p.history || []).map((h: any) => ({ ...h, actor: r(h.actor), text: scrub(h.text) })),
```

şöyle değiştir (geçmişi gizlemeden olduğu gibi gönder):

```ts
    history: p.history,
```

**Çalıştır:** `node "$TSX" tests/anonimlik.test.ts`

**Belirti (gerçek çıktı):**

```
AssertionError [ERR_ASSERTION]: öneri kopyası sızdı: u-deg
    at <anonymous> (.../tests/anonimlik.test.ts:37:63)
```

**Okuma:** `u-deg` değerlendirici. Ona giden kopyada önerenin kimliği ya da adı geçiyor. Nereden? Geçmiş satırlarından: "Öneri verildi" satırının `actor` alanı önerenin kimliği, devir satırının metninde de adı var.

**Düşün:** Bu test neden alan alan kontrol etmiyor da `JSON.stringify` ile bütün çıktıda adı arıyor? (Cevap: Yarın biri yeni bir alan eklerse onu da yakalasın diye. "Süpürme" testi.)

**Geri al:** `git checkout -- lib/model.ts`

---

## Laboratuvar 3: Eski ekran kontrolünü kapat

**İlgili ders:** [Ders 1](dersler/01-bir-komutun-yolculugu.md), Adım 4 · **Süre:** 15 dk

**Boz:** `app/api/command/route.ts` dosyasında şu satırı yorum yap (≈211. satır):

```ts
        // if (stale || typeof b.version !== "number") return json(conflict, 409);
```

**Çalıştır:** `bash scripts/test.sh` (bu bir API testi; tam test gerekiyor)

**Belirti (gerçek çıktı):**

```
AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

200 !== 409
```

**Okuma:** `tests/server.integration.cjs` 19. satır, eski sürümle gönderilen `accept` komutunun **409** almasını bekliyor; **200** (başarılı) aldı. Yani biri eski bir ekrana bakarak işlem yaptığında sistem bunu fark etmiyor.

**Düşün (önemli):** Bu satır kapalıyken veri yine de bozulmuyor mu? `UPDATE ... WHERE version=?` hâlâ yerinde. Fark şu: O satır **aynı anda** gelen iki yazmayı ayırır. Bu satır ise **kullanıcının eski bir görüntüye dayanarak karar vermesini** engeller. Örnek: Sen öneriyi açtın. O arada müdür iptal etti ve geri aldı. Sen hâlâ eski bilgiyle "kabul" diyorsun. İkisi farklı sorunlar.

**Geri al:** `git checkout -- app/api/command/route.ts`

---

## Laboratuvar 4: Başka sitelerden gelen isteklere kapıyı aç

**İlgili ders:** [Ders 1](dersler/01-bir-komutun-yolculugu.md), Adım 3 · **Süre:** 10 dk

**Boz:** `lib/server.ts` → `sameOrigin`:

```ts
export function sameOrigin(req: Request) {
  const o = req.headers.get("origin");
  return true;   // eskisi: return !o || o === new URL(req.url).origin;
}
```

**Çalıştır:** `bash scripts/test.sh`

**Belirti (gerçek çıktı):**

```
AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

401 !== 403
    at .../tests/server.integration.cjs:36:197
```

**Okuma:** Test, `https://foreign.test` adresinden gelen bir giriş isteğinin **403 (yasak)** almasını bekliyor. **401** geldi, yani istek kapıdan geçti ve şifre kontrolüne kadar ulaştı (şifre yanlış olduğu için 401). Kapı açık.

**Neden tehlikeli (CSRF):** Sen İvme'de oturum açıkken kötü niyetli bir siteye girersen, o sayfa arka planda senin tarayıcından İvme'ye istek gönderebilir. Tarayıcı çerezini de ekler. `sameOrigin` bu isteği "senin sayfandan gelmiyor" diye reddeder. (İvme'de ikinci bir savunma da var: oturum çerezi `SameSite=Strict`. Tarayıcı çerezi başka siteden gelen isteklere hiç eklemez. Bu yüzden gerçekte iki kat koruma var. Biri düşse diğeri tutar: **katmanlı savunma**.)

**Geri al:** `git checkout -- lib/server.ts`

---

## Laboratuvar 5 (serbest): Kendi kuralını ekle, kendi testini yaz

**Süre:** 30–45 dk · Bu sefer bozmuyorsun, **ekliyorsun**.

**Görev:** "Kabul notu" en fazla 1000 karakter. Bunu 500'e düşür ve bunu kanıtlayan bir test yaz.

1. `lib/workflow.ts` → `accept` bloğunda `.slice(0, 1000)` → `.slice(0, 500)`.
2. `tests/workflow.test.ts` dosyasının sonuna (son `console.log` satırından önce) şunu ekle:

```ts
{
  s = initialState();
  const q = s.proposals.find(p => p.status === STAGES[0])!;
  call({ action: 'accept', id: q.id, note: 'x'.repeat(800) });          // yönetici olarak kabul
  const satir = q.history.find((h: any) => h.text.startsWith('Kabul notu: '))!;
  assert.equal(satir.text.length, 'Kabul notu: '.length + 500);
}
```

3. Testi çalıştır. Beklenen: `Workflow checks passed: 35 commands; ...` (34'ten 35'e çıktı, çünkü senin komutun da sayıldı). Sonra 1. adımı geri al (1000 yap). Test kırmızı olmalı: `812 !== 512` (800 karakterin tamamı yazıldı). **Test, kuralı gerçekten sınıyor mu, kendin kanıtlamış ol.**
4. Arayüzdeki `maxLength={1000}` (`app/uygulama.tsx`, kabul penceresi) ne olmalı? Neden ikisi de değişmeli?

> **Not:** Bu görev, rehberdeki eski "Elle yapılacak alıştırma"nın (kategori ekleme) yerine önerildi. Eski alıştırmada `CATEGORY_LIST` değiştiriliyordu, ama öneri sınıfları artık **Tanımlar** ekranından yönetiliyor. `CATEGORY_LIST` yalnız yeni kurulumların varsayılanı. Değiştirmek mevcut demoyu etkilemez, alıştırma yanıltıcı olurdu.

---

## Laboratuvar 6: Yapay zekâya fazla göster

**İlgili ders:** [Ders 6](dersler/06-mcp-katmani.md) · **Süre:** 10 dk

`lib/mcp-tools.ts` (≈140. satır) `.filter((p) => canSee(p, viewer as any, ctx))` → `.filter(() => true)`. Çalıştır: `node "$TSX" tests/mcp.test.ts`.

**Belirti (gerçek çıktı):** `AssertionError [ERR_ASSERTION]: Missing expected rejection (ToolError).` · `tests/mcp.test.ts:62`

**Okuma ve tuzak:** Ders 6, bölüm 6-B. Bu laboratuvar ayrıca şunu öğretir: Entegrasyon testleri `scripts/test.sh`'in derlediği kopyayı kullanır. Birim testi düşünce derleme yapılmaz ve entegrasyon testi **eski kodu** test edip geçer. Değişikliği gerçekten sınayan testi düşürerek görmeden emin olma.

**Geri al:** `git checkout -- lib/mcp-tools.ts`

---

**İlerleme:** ☐ Lab 1 · ☐ Lab 2 · ☐ Lab 3 · ☐ Lab 4 · ☐ Lab 5 · ☐ Lab 6
