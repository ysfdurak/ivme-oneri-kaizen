import type { Proposal } from "./model";
/** Kaydın sıradaki adımı. Sıra kullanıcıdaysa emir kipinde ("Öneriyi değerlendir"),
 * başkasındaysa durum bildiren ifadeyle ("Bölüm değerlendirmesi bekleniyor") gösterilir. */
export function nextStep(p: Proposal, id: string) {
  if (
    p.owner !== id &&
    p.support.some(
      (a) =>
        a.owner === id &&
        !["Tamamlandı", "İptal edildi", "Yapılamadı"].includes(a.status),
    )
  )
    return { title: "Destek işini güncelle", tab: "support", mine: true };
  if (
    p.owner !== id &&
    p.actions.some(
      (a) =>
        a.owner === id &&
        !["Tamamlandı", "İptal edildi", "Yapılamadı"].includes(a.status),
    )
  )
    return { title: "Aksiyonunu güncelle", tab: "actions", mine: true };
  const steps: Record<string, [string, string, string]> = {
    "Ön değerlendirme": [
      "Ön değerlendirme yap",
      "Ön değerlendirme bekleniyor",
      "summary",
    ],
    "Bölüm değerlendirmesi": [
      "Öneriyi değerlendir",
      "Bölüm değerlendirmesi bekleniyor",
      "summary",
    ],
    "Aksiyon planlama": [
      "Aksiyon planını oluştur",
      "Aksiyon planı bekleniyor",
      "actions",
    ],
    Uygulamada: ["Aksiyonları tamamla", "Uygulama sürüyor", "actions"],
    "Kazanç girişi": [
      "Kazanç bilgisini gir",
      "Kazanç girişi bekleniyor",
      "gain",
    ],
    "Kazanç düzeltmesi bekliyor": [
      "Kazanç bilgisini düzelt",
      "Kazanç düzeltmesi bekleniyor",
      "gain",
    ],
    "Kazanç onayı": [
      "Kazancı incele ve onayla",
      "Kazanç onayı bekleniyor",
      "gain",
    ],
    Puanlama: ["Puanla ve tamamla", "Puanlama bekleniyor", "gain"],
    "Revizyon bekliyor": [
      "Önerini düzenle",
      "Öneri sahibinin düzeltmesi bekleniyor",
      "summary",
    ],
  };
  // Aşama adı tek başına yetmez: plan hazırsa sıradaki iş başlatmak, aksiyonlar bittiyse sonucu yazmaktır.
  const left = p.actions.filter(
    (a) => !["Tamamlandı", "İptal edildi", "Yapılamadı"].includes(a.status),
  );
  if (p.status === "Aksiyon planlama" && p.actions.length)
    steps[p.status] = [
      "Uygulamayı başlat",
      "Plan hazır · uygulamanın başlatılması bekleniyor",
      "actions",
    ];
  if (p.status === "Uygulamada" && p.actions.length && !left.length)
    steps[p.status] = [
      "Uygulama sonucunu yaz",
      "Aksiyonlar bitti · uygulama sonucu bekleniyor",
      "actions",
    ];
  const st = steps[p.status];
  if (!st) return { title: "Sonucu incele", tab: "summary", mine: false };
  const mine = p.owner === id;
  return { title: mine ? st[0] : st[1], tab: st[2], mine };
}
