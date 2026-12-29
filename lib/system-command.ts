// Kullanıcının tek bir isteğine bağlı olmayan işler (pasife alma, izin başlangıcı) için ortak yol:
// güncel durumu oku → süreç komutunu uygula → yaz; araya başka yazma girdiyse yeniden dene → e-postaları kuyruğa ekle.
import { users } from "./server";
import { isBekleyen } from "./veri/arsiv";
import { loadDocs, loadState, saveChanges } from "./store";
import { migrateState } from "./migrate";
import { applyCommand } from "./workflow";
import { notifyEvents } from "./outbox";

/** Sonucu döner; yazılamazsa null. Komut { moved: 0 } dönerse hiçbir şey yazılmaz. */
export async function runSystem(ws: string, b: any, u: any, appUrl: string): Promise<any> {
  for (let i = 0; i < 5; i++) {
    const us = await users();
    // İzin geçişi yalnız açık önerilere dokunur; büyük kurumda kapanmışlar belleğe alınmaz.
    const secim =
      b.action === "applyLeaves" && ws === "main" ? isBekleyen((await loadDocs(ws, ["settings"])).settings) : undefined;
    const loaded = await loadState(ws, { secim });
    if (!loaded) return null;
    const actor = u || us.find((x: any) => x.role === "admin" && x.active);
    if (!actor) return null;
    const s = migrateState(loaded.state, us);
    const done: any = applyCommand(s, b, actor, us);
    if (done?.moved === 0) return done;
    const events = (s as any)._events || [];
    delete (s as any)._events;
    if (!(await saveChanges(ws, loaded.snap, s)).ok) continue;
    try {
      await notifyEvents(events, s, appUrl);
    } catch (err) {
      console.error("Bildirim hatası", err); // E-posta sorunu işlemi asla bozmaz.
    }
    return done;
  }
  return null;
}
