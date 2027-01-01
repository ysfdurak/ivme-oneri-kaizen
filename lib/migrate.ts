import { applyTargetDays, ikizleriAyir } from "./definitions";
// Kayıtlı çalışma alanı verisini güncel yapıya çevirir. Her okumada çağrılır; değişiklik ilk yazmada kalıcı olur.
// - "Operasyon değerlendirmesi" aşaması "Bölüm değerlendirmesi" oldu (Kasım 2026, adlandırma kararı).
// - Organizasyon tanımları (departman → müdürlük) yoksa kullanıcılardan çıkarılır.
// - Lokasyon listesi yoksa boş başlatılır.
import { setCurrency, type State } from "./model";
const RENAMES: Record<string, string> = {
  "Operasyon değerlendirmesi": "Bölüm değerlendirmesi",
};
const ren = (v?: string) => (v && RENAMES[v]) || v;
export function migrateState(
  s: State,
  users: { department: string; directorate: string; role?: string }[] = [],
) {
  // Sunucuda e-posta, MCP ve dışa aktarımdaki tutarlar kurumun para birimiyle yazılsın.
  setCurrency(s.settings?.currency);
  for (const p of s.proposals) {
    p.status = ren(p.status)!;
    p.revisionTarget = ren(p.revisionTarget);
    p.lastActiveStage = ren(p.lastActiveStage);
    for (const l of p.stageLog || []) l.stage = ren(l.stage)!;
  }
  s.settings = { ...(s.settings || {}) };
  if (!s.settings.org) {
    const departments: { name: string; directorate: string }[] = [];
    for (const u of users)
      if (
        u.department &&
        u.directorate &&
        !departments.some((d) => d.name === u.department)
      )
        departments.push({ name: u.department, directorate: u.directorate });
    const directorates = [
      ...new Set(departments.map((d) => d.directorate)),
    ].map((name) => ({
      name,
      division: "",
    }));
    s.settings.org = {
      departments,
      directorates,
      divisions: [],
      groups: [],
      levels: { division: false, group: false },
    };
  }
  if (!s.settings.locations) s.settings.locations = [];
  // İkiz kimlikli satırlar (1 Ocak 2027'den önce yazılabiliyordu) ayrılır; yoksa o tablo bir daha kaydedilemez.
  const a = s.settings as any;
  ikizleriAyir(a.scoring?.criteria);
  ikizleriAyir(a.campaigns);
  ikizleriAyir(a.rewards?.rules);
  for (const l of Object.values(a.lists || {}) as any[]) {
    ikizleriAyir(l);
    for (const x of Array.isArray(l) ? l : []) ikizleriAyir(x?.subs);
  }
  if (!s.transfers) s.transfers = [];
  if (!s.rewards) s.rewards = [];
  // Kurumun hedef süreleri gecikme hesaplarına uygulanır.
  applyTargetDays(s);
  return s;
}
