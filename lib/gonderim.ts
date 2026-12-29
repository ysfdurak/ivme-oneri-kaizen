// Yeni önerinin gönderim kimliği (kör test, 29 Aralık 2026): sunucu öneriyi kaydedip yanıt yolda kaybolursa kişi yeniden
// "Öneriyi gönder"e basar. Aynı kimlikle gelen istek ikinci öneri açmaz (lib/store.ts › ws_gonderim).
// Kimlik yazılan metne bağlıdır: metin değiştiyse yeni kimlik üretilir, yoksa başka bir öneri eskisinin tekrarı sanılıp
// kaybolurdu. Taslakla birlikte saklanır; sayfa yenilenince de aynı gönderim tanınır.
export type GonderimKimligi = { k: string; iz: string };

const iz = (f: any) =>
  JSON.stringify([
    f.title, f.problem, f.solution, f.operation, f.category, f.subcategory, f.location, f.campaign, f.onBehalfOf,
    !!f.urgent, !!f.anonymous, !!f.alreadyImplemented, f.coAuthors || [], f.expectedBenefit,
    (f.attachments || []).map((a: any) => [a.name, a.data?.length || 0]),
  ]);

/** Şirket içi http adresinde crypto.randomUUID yoktur (yalnız güvenli bağlamda); getRandomValues her yerde vardır. */
function yeniKimlik() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, "0")).join("");
}

export function gonderimKimligi(form: any): GonderimKimligi {
  const simdi = iz(form);
  return form.gonderim?.k && form.gonderim.iz === simdi ? form.gonderim : { k: yeniKimlik(), iz: simdi };
}
