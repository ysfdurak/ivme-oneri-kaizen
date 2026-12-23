import { implementationState, type Proposal } from "./model";
/** Kaydın sıradaki adımı. Sıra kullanıcıdaysa emir kipinde ("Öneriyi değerlendir"),
 * başkasındaysa durum bildiren ifadeyle ("Bölüm değerlendirmesi bekleniyor") gösterilir. */
export function nextStep(p: Proposal, id: string, kontrol?: { owner?: string } | null) {
  // Günü gelen kazanç kontrolü tamamlanmış kayıtta iştir (lib/gain-check.ts)
  if (kontrol)
    return kontrol.owner === id
      ? { title: "Kazancı yeniden ölç", tab: "gain", mine: true }
      : { title: "Kazanç kontrolü bekleniyor", tab: "gain", mine: false };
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
    return { title: "Aksiyonunu kapat", tab: "actions", mine: true };
  // Ortak önerene eklenen kişi önce "varım / ben yokum" der (19 Aralık 2026 kararı)
  if (p.owner !== id && (p.coAuthors || []).includes(id) && !(p.coAuthorAck || []).includes(id))
    return { title: "Ortak öneren misin? Yanıtla", tab: "summary", mine: true };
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
    Uygulamada: ["Aksiyonları kapat", "Uygulama sürüyor", "actions"],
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
  // Aşama adı tek başına yetmez: sıradaki iş aksiyonların durumuna bağlı.
  if (["Aksiyon planlama", "Uygulamada"].includes(p.status)) {
    const impl = implementationState(p);
    if (impl === "open") steps[p.status] = steps.Uygulamada;
    if (impl === "noneDone")
      steps[p.status] = [
        "Yeni aksiyon ekle ya da uygulanamadı olarak kapat",
        "Hiçbir aksiyon yapılamadı · sorumlunun kararı bekleniyor",
        "actions",
      ];
    if (impl === "blocked")
      steps[p.status] = [
        "Aksiyonlar bitti · destek birimi bekleniyor",
        "Aksiyonlar bitti · destek birimi bekleniyor",
        "support",
      ];
    if (impl === "ready")
      steps[p.status] = [
        "Kazanç girişine geç",
        "Kazanç girişine geçmesi bekleniyor",
        "actions",
      ];
  }
  const st = steps[p.status];
  if (!st) return { title: "Sonucu incele", tab: "summary", mine: false };
  const mine = p.owner === id;
  return { title: mine ? st[0] : st[1], tab: st[2], mine };
}
