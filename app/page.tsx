// Sayfa sunucuda çizilir; uygulamanın kendisi tarayıcı bileşenidir (app/uygulama.tsx).
// Vitrinde oturumsuz ziyaretçinin giriş ekranı HTML'de hazır gelir (lib/giris-bilgisi.ts, 20 Aralık 2026 istemci performansı).
import { cookies } from "next/headers";
import App from "./uygulama";
import { vitrinIlkGiris } from "../lib/giris-bilgisi";

export default async function Page() {
  let ilk = null;
  try {
    const c = await cookies();
    ilk = vitrinIlkGiris((ad) => c.get(ad)?.value);
  } catch {
    /* derleme sırasında istek yok: ilk ekran /api/auth'u bekler */
  }
  return <App ilk={ilk} />;
}
