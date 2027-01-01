// Hesap uyarısı (lib/istek.ts) yanıtların geliş sırasına bağlı değildir (1 Ocak 2027): geciken eski yanıt uyarıyı kaldırıyor,
// eski kişinin geciken 409'u yeni girende yanlış uyarı gösteriyordu.
import assert from "node:assert/strict";
import { apiIstek, hesabiTasi, simdikiOturum } from "../lib/istek";
import { hataMetni } from "../lib/hata-metni";

type Bekleyen = { hesap: string | null; coz: (r: Response) => void };
const bekleyen: Bekleyen[] = [];
globalThis.fetch = ((_: string, ayar: any) => new Promise<Response>((coz) => bekleyen.push({ hesap: ayar?.headers?.["X-Ivme-Hesap"] ?? null, coz }))) as any;
const iyi = () => Response.json({ ok: true });
const baska = () => Response.json({ error: "x", hesapDegisti: true }, { status: 409 });
const catisma = () => Response.json({ error: "x" }, { status: 409 });
const gonder = () => {
  const s = apiIstek("/api/state").then((r) => r.status, (e) => hataMetni(e));
  const b = bekleyen.at(-1)!;
  return { hesap: b.hesap, yanit: (r: Response) => (b.coz(r), s) };
};
const ekran = (kimlik: string) => {
  const g: boolean[] = [];
  hesabiTasi(kimlik, (x) => g.push(x));
  return g;
};

async function main() {
  // 1) Hesap değişmeden önce gönderilen isteğin geciken yanıtı uyarıyı kaldırmaz; sonradan gönderilenin yanıtı kaldırır.
  let uyari = ekran("ayse");
  const once = gonder(), sonra = gonder();
  assert.equal(once.hesap, "ayse");
  assert.match(String(await sonra.yanit(baska())), /başka bir hesapla/);
  assert.equal(await once.yanit(iyi()), 200);
  assert.deepEqual(uyari, [true], "geciken eski yanıt uyarıyı kaldırmaz");
  assert.equal(await gonder().yanit(catisma()), 409, "sıradan 409 karışmaz");
  assert.deepEqual(uyari, [true]);
  await gonder().yanit(iyi());
  assert.deepEqual(uyari, [true, false], "aynı hesaba dönülünce kalkar");

  // 2) Aynı hesaba dönüldükten sonra gelen eski 409 uyarıyı geri getirmez.
  const eski = gonder(), yeni = gonder();
  await yeni.yanit(iyi());
  await eski.yanit(baska());
  assert.deepEqual(uyari, [true, false]);

  // 3) Bu sekmede başka kişi girdi: öncekinin geciken 409'u ve verisi yeni kişiye ulaşmaz.
  const a = gonder(), b = gonder();
  uyari = ekran("mehmet");
  assert.equal(await a.yanit(baska()), "", "hata da yazılmaz");
  assert.equal(await b.yanit(iyi()), "", "öncekinin verisi ekrana yazılmaz");
  assert.deepEqual(uyari, []);

  // 3b) Bekleyen ya da yeniden denenen iş, başladığı oturum kapandıysa hiç gönderilmez; aynı kişi yeniden girse de eskisi açılmaz.
  const eskiOturum = simdikiOturum();
  for (const kim of ["", "ayse", "mehmet"]) {
    ekran(kim);
    const n = bekleyen.length;
    await assert.rejects(apiIstek("/api/command", { method: "POST" }, eskiOturum), { name: "stale-account" });
    assert.equal(bekleyen.length, n, "istek gitmez: " + kim);
  }
  // 3c) Yanıt başladı, gövdesi inerken hesap değişti: veri yeni kişiye ulaşmaz.
  let gonderGovde = () => {};
  const d = gonder();
  const sonuc = d.yanit(new Response(new ReadableStream({ start: (c) => void (gonderGovde = () => (c.enqueue(new TextEncoder().encode("{}")), c.close())) })));
  await new Promise((r) => setTimeout(r, 5));
  ekran("ayse");
  gonderGovde();
  assert.equal(await sonuc, "");

  // 4) Oturum yokken başlık gitmez, yanıt olduğu gibi döner.
  ekran("");
  const c = gonder();
  assert.equal(c.hesap, null);
  assert.equal(await c.yanit(iyi()), 200);
  console.log("istek: hesap uyarısı geciken yanıttan etkilenmiyor");
}
process.exitCode = 1; // takılan beklemede Node sessizce 0 ile çıkar; yalnız sona gelince başarı sayılır
void main().then(() => void (process.exitCode = 0), (e) => console.error(e));
