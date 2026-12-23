// Microsoft 365 rehberinden kişi listesi (Kullanıcılar → Excel'den yükle → "Microsoft 365'ten getir").
// E-posta ayarındaki Microsoft 365 bilgileri (Tenant ID, Client ID, istemci sırrı) kullanılır; ayrıca uygulama
// kaydında User.Read.All (Application) izni gerekir. Kişiler doğrudan eklenmez: satırlar aktarım ekranına gelir,
// yönetici önizlemede görüp onaylar (app/api/command → importUsers). Hiçbir şey saklanmaz.
import { graphAccessToken, mailConfig } from "./mailer";

export type RehberSatiri = { name: string; username: string; email: string; department: string; role: string; manager: string; directorate: string };

const SINIR = 2000;
const yerel = (upn: string) =>
  String(upn || "")
    .split("@")[0]
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, 40);

export async function rehberdenGetir(opt: { departman?: string } = {}, fetchFn: typeof fetch = fetch) {
  const c = await mailConfig();
  if (c.provider !== "graph" || !c.tenant || !c.client || !c.secret)
    throw Error("Önce Tanımlar → E-posta bildirimleri → E-posta ayarları'nda Microsoft 365 bilgilerini girin.");
  const token = await graphAccessToken(c);
  const alan = "displayName,mail,userPrincipalName,department,officeLocation,accountEnabled,userType";
  let url: string | null =
    `https://graph.microsoft.com/v1.0/users?$select=${alan}&$expand=manager($select=userPrincipalName)&$top=999`;
  const ham: any[] = [];
  while (url && ham.length < 10000) {
    const r: Response = await fetchFn(url, { headers: { Authorization: "Bearer " + token }, signal: AbortSignal.timeout(15000) });
    const b: any = await r.json().catch(() => ({}));
    if (r.status === 403)
      throw Error("Microsoft 365 rehberi okunamadı: uygulama kaydına User.Read.All (Application) izni verilip yönetici onayı yapılmalı.");
    if (!r.ok) throw Error("Microsoft 365 rehberi okunamadı: " + (b?.error?.message || r.status));
    ham.push(...(b.value || []));
    const sonraki = String(b["@odata.nextLink"] || "");
    url = sonraki.startsWith("https://graph.microsoft.com/") ? sonraki : null;
  }
  const filtre = String(opt.departman || "").trim().toLocaleLowerCase("tr");
  const satirlar: RehberSatiri[] = [];
  let atlanan = 0;
  for (const u of ham) {
    // Devre dışı hesaplar, misafirler ve posta kutusu olmayan (oda, kaynak gibi) kayıtlar alınmaz.
    if (u.accountEnabled === false || u.userType === "Guest" || !u.displayName) {
      atlanan++;
      continue;
    }
    const email = String(u.mail || "").toLowerCase();
    const username = yerel(u.userPrincipalName || email);
    if (!email || username.length < 3) {
      atlanan++;
      continue;
    }
    const department = String(u.department || "").trim();
    if (filtre && department.toLocaleLowerCase("tr") !== filtre) continue;
    satirlar.push({
      name: String(u.displayName).trim().slice(0, 120),
      username,
      email,
      department: department || "Genel",
      role: "", // boş: var olan kişinin rolü korunur, yeni kişi Çalışan olur (Microsoft 365 rol bilgisi vermez)
      manager: u.manager?.userPrincipalName ? yerel(u.manager.userPrincipalName) : "",
      directorate: "",
    });
  }
  // Yöneticisi listede olmayan kişide yönetici boş bırakılır (aktarım "bulunamadı" hatası vermesin).
  const adlar = new Set(satirlar.map((s) => s.username));
  for (const s of satirlar) if (s.manager && !adlar.has(s.manager)) s.manager = "";
  return { satirlar: satirlar.slice(0, SINIR), toplam: satirlar.length, atlanan, sinir: SINIR };
}
