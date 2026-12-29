// Kazanç kontrolü (kullanıcı kararı 22–23.12.2026): onaylanan kazanç 30, 60 ya da 90 gün sonra yeniden ölçülür.
// Kurum parametresidir ve varsayılanı kapalıdır. Sonuç yalnız bilgi verir: onaylı kazanç, puan ve ödül değişmez.
import { gainFigures, hasApprovedGain, type Proposal, type State } from "./model";
import { kurulumGunu } from "./saat-dilimi.mjs";

export const GAIN_CHECK_DAYS = [30, 60, 90];
export const GAIN_CHECK_RESULTS = ["Sürüyor", "Azaldı", "Kayboldu"] as const;
export type GainCheckSettings = { enabled: boolean; days: number; minAmount: number; since?: string };
export type GainCheck = {
  result: (typeof GAIN_CHECK_RESULTS)[number];
  /** Yeniden ölçülen tutar; dönemi onaylı kazançla aynıdır. */
  amount: number;
  note: string;
  by: string;
  at: string;
};
export const DEFAULT_GAIN_CHECK: GainCheckSettings = { enabled: false, days: 90, minAmount: 0 };
export const gainCheckSettings = (s?: Pick<State, "settings"> | null): GainCheckSettings => ({
  ...DEFAULT_GAIN_CHECK,
  ...(s?.settings?.gainCheck || {}),
});

export function validateGainCheck(x: any): Omit<GainCheckSettings, "since"> {
  const days = Number(x?.days),
    minAmount = Number(x?.minAmount);
  if (!GAIN_CHECK_DAYS.includes(days)) throw new Error("Kontrol süresi 30, 60 ya da 90 gün olmalı.");
  if (x?.minAmount === "" || x?.minAmount == null || !Number.isFinite(minAmount) || minAmount < 0)
    throw new Error("En az tutar 0 ya da daha büyük olmalı.");
  return { enabled: !!x.enabled, days, minAmount };
}

const addDays = (day: string, n: number) =>
  new Date(Date.parse(day + "T12:00:00Z") + n * 86400000).toISOString().slice(0, 10);

/** Kontrol günü (YYYY-AA-GG); kontrol gerekmiyorsa null. Tek seferlik kazanç sürmediği, parasal olmayan kazancın tutarı
 * olmadığı için kontrol edilmez. Ayar açılmadan önce onaylananlar da girmez: açılınca eski kayıtlar iş olarak yağmasın. */
export function gainCheckDate(p: Proposal, s?: Pick<State, "settings"> | null): string | null {
  const c = gainCheckSettings(s);
  if (!c.enabled || p.status !== "Tamamlandı" || !hasApprovedGain(p) || p.gain.check) return null;
  if (p.gain.type !== "Parasal" || !["Aylık", "Yıllık"].includes(p.gain.period) || !p.gain.approvedAt) return null;
  const { annual } = gainFigures(p.gain);
  if (annual <= 0 || annual < c.minAmount) return null;
  const approved = kurulumGunu(Date.parse(p.gain.approvedAt));
  return c.since && approved < c.since ? null : addDays(approved, c.days);
}

/** Kontrolü yapacak kişi: kazancı giren; ayrıldıysa ya da öneri kendisininse değerlendiren, sonra onaylayan, sonra sistem
 * yöneticisi. İlk üçü önerinin geçmişinde olduğu için kaydı zaten görür; görme yetkisi genişlemez. */
export function gainCheckOwner(
  p: Proposal,
  users: { id: string; active?: number; role?: string }[],
): string | undefined {
  const mine = (id: string) => p.author === id || p.enteredBy === id || (p.coAuthors || []).includes(id);
  const active = (id?: string) => !!id && users.some((u) => u.id === id && u.active !== 0);
  return (
    [p.gain?.by, p.evaluator, p.gain?.approver].find((id) => active(id) && !mine(id)) ||
    users.find((u) => u.role === "admin" && u.active !== 0)?.id
  );
}

/** Günü gelmiş kontrol: kaç gündür beklediği ve kimde olduğu. */
export function gainCheckDue(
  p: Proposal,
  s: Pick<State, "settings"> | null | undefined,
  users: { id: string; active?: number; role?: string }[],
  today = kurulumGunu(),
): { owner?: string; date: string; days: number } | null {
  const date = gainCheckDate(p, s);
  if (!date || date > today) return null;
  return { owner: gainCheckOwner(p, users), date, days: Math.round((Date.parse(today) - Date.parse(date)) / 86400000) };
}
