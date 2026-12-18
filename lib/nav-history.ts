// Telefonun / tarayıcının geri tuşu: uygulama tek adreste çalıştığı için ekran ve açık öneri geçmişe ayrıca yazılır.
// Yoksa geri tuşu uygulamadan çıkarır (kör test, 18.12.2026: benzer öneriden geri basınca önceki uygulamaya dönüldü).
export type Place = {
  user: string;
  page: string;
  detail: string | null;
  /** Bu ekranın üstünde art arda açılmış öneri sayısı (öneri → benzeri → …). */
  depth: number;
  /** Üstte pencere ya da menü açık. */
  top?: boolean;
};
export type Move =
  | { type: "none" }
  | { type: "replace"; place: Place }
  | { type: "push"; places: Place[] }
  | { type: "back"; steps: number };

/** Geçmişteki son yerden ekrandaki yere hangi adımla gidilir? */
export function nextMove(
  last: Place | undefined,
  now: { user: string; page: string; detail: string | null; top?: boolean },
): Move {
  const root = { user: now.user, page: now.page, detail: null, depth: 0 };
  // İlk açılış ya da başka bir kullanıcının kaydı: bu ekrandan yeniden başlanır.
  if (!last || last.user !== now.user) return { type: "replace", place: root };
  const same = last.page === now.page && last.detail === now.detail;
  if (same && !!last.top === !!now.top) return { type: "none" };
  if (last.top) return { type: "back", steps: 1 };
  if (same) return { type: "push", places: [{ ...last, top: true }] };
  // Öneri kapatılınca açılırken eklenen adımlar da geri alınır; geri tuşu kapatılan öneriyi yeniden açmaz.
  if (!now.detail && last.depth > 0) return { type: "back", steps: last.depth };
  if (!now.detail) return { type: "push", places: [root] };
  if (last.page !== now.page)
    return {
      type: "push",
      places: [root, { ...root, detail: now.detail, depth: 1 }],
    };
  return {
    type: "push",
    places: [{ ...root, detail: now.detail, depth: last.depth + 1 }],
  };
}

/** Sayfa yenilenince geri kurulacak yer (kör test 18.12.2026, hata defteri kuralı "sayfayı yeniden yükleyen her eylem
 * yeri geri kurar"): tarayıcı geçmiş kaydını yenilemede korur; aynı kullanıcının kaydıysa o ekran ve öneri açılır. */
export function restorePlace(
  last: Place | undefined,
  now: { user: string; page: string; detail: string | null },
): { page: string; detail: string | null } | null {
  if (!last || last.user !== now.user) return null;
  if (last.page === now.page && last.detail === now.detail) return null;
  return { page: last.page, detail: last.detail };
}
