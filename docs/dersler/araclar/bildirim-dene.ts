// Ders 5 yardımcı aracı: bir süreç olayının hangi e-postalara dönüştüğünü veritabanı ve gönderim olmadan gösterir.
// Kullanım (proje klasöründe):
//   TSX=$(ls node_modules/.pnpm/tsx@*/node_modules/tsx/dist/cli.mjs | head -1)
//   node "$TSX" docs/dersler/araclar/bildirim-dene.ts
// Dosyayı açıp senaryoları değiştir (anonim yap, kuralı kapat, e-postayı sil) ve çıktının nasıl değiştiğine bak.
import { applyCommand } from "../../../lib/workflow";
import { initialState, DEMO_USERS } from "../../../lib/seed";
import { buildMessages } from "../../../lib/notify";

// Demo kullanıcılarına sahte e-posta ver (gerçek kurulumda Kullanıcılar ekranından girilir).
const users: any[] = DEMO_USERS.map((u) => ({
  ...u,
  directorate: "Lojistik Müdürlüğü",
  active: 1,
  email: u.id + "@ornek.test",
  notify: "instant",
}));
const kim = (id: string) => users.find((u) => u.id === id)!;

function senaryo(baslik: string, komutlar: [any, string][], ayar: { disabled?: string[] } = {}) {
  const s: any = initialState();
  let id = "";
  console.log("\n=== " + baslik + " ===");
  // Gerçek sistemdeki gibi: her komuttan sonra o komutun olayları e-postaya çevrilir (app/api/command/route.ts).
  for (const [komut, kullanici] of komutlar) {
    const sonuc = applyCommand(s, { ...komut, id: komut.id ?? id }, kim(kullanici), users);
    if (komut.action === "create") id = sonuc as string;
    const olaylar = s._events || [];
    delete s._events;
    const mesajlar = buildMessages(olaylar, s.proposals, users, { disabled: ayar.disabled, appUrl: "https://ivme.ornek" });
    console.log(`${komut.action} (yapan: ${kim(kullanici).name}) → olaylar: ` +
      (olaylar.map((e: any) => e.type + (e.to ? " → " + e.to : "")).join(", ") || "yok"));
    for (const m of mesajlar) {
      const oneren = m.text.split("\n").find((l) => l.startsWith("Öneren:"));
      console.log(`  ✉ ${kim(m.userId).name.padEnd(13)} ${m.subject}` + (oneren ? `   [${oneren}]` : ""));
    }
    if (!mesajlar.length) console.log("  (e-posta yok)");
  }
}

const oneri = {
  action: "create",
  title: "Rampa önüne bekleme çizgisi",
  problem: "Araçlar rampa önünde sırasız bekliyor, karışıklık oluyor.",
  solution: "Zemine bekleme çizgisi ve sıra numarası.",
  operation: "Mal Kabul",
};

senaryo("1. Çalışan öneri veriyor", [[oneri, "calisan"]]);
senaryo("2. Ön değerlendirici kabul ediyor", [[oneri, "calisan"], [{ action: "accept" }, "on"]]);
senaryo("3. Aynısı, öneri anonim", [[{ ...oneri, anonymous: true }, "calisan"], [{ action: "accept" }, "on"]]);
senaryo("4. Aynısı, yönetici 'Kabul / aşama değişti' kuralını kapatmış", [[oneri, "calisan"], [{ action: "accept" }, "on"]], {
  disabled: ["stage"],
});
