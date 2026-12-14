// k6 yük senaryosu (tools/yuk-testi/senaryo.js) gerçek ziyaretçi ve gerçek arayüz gibi davranmalı (14 Aralık 2026):
// 1) Aynı sanal ziyaretçinin sonraki turu kendi ziyaretçi alanına döner (ivme_alan çerezi kalır). Eskiden her tur yeni alan
//    açıyordu; bin sanal kişi günlük alan sınırını (1500) dakikalar içinde dolduruyor, gece ajanı dahil herkes
//    "Canlı demo şu an çok yoğun" görüyordu (9-13 Aralık gece testleri: ajan 0 geçen deneme).
// 2) "Değişiklik var mı?" sorusu arayüz gibi kullanıcı listesinin sürümünü (u=) gönderir.
// Senaryo k6 dışında çalışsın diye k6 modülleri sahte olarak verilir, betik kaynak metinden çalıştırılır.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const kaynak = readFileSync("tools/yuk-testi/senaryo.js", "utf8")
  .replace(/^import .*$/gm, "")
  .replace("export const options", "const options")
  .replace("export default function", "return function")
  .replace(/__ITER/g, "__durum.ITER"); // k6'da her turda artan sayaç; betik bir kez yüklenir, işlev turlarca çağrılır

type Istek = { yontem: string; yol: string; cerez: string; govde: any };
const istekler: Istek[] = [];
let alanNo = 0;
const http = {
  request(yontem: string, url: string, govde: string | null, p: any) {
    const yol = url.replace(/^https?:\/\/[^/]+/, "");
    const cerez = p.headers.Cookie || "";
    const g = govde ? JSON.parse(govde) : null;
    istekler.push({ yontem, yol, cerez, govde: g });
    const cookies: Record<string, { value: string }[]> = {};
    let body = "{}";
    if (yol === "/api/auth" && g?.action === "showcase") {
      cookies.ivme_session = [{ value: "oturum" + istekler.length }];
      // Sunucu gibi: çerezdeki alan varsa aynı alan, yoksa yeni alan
      const alan = /ivme_alan=([^;]+)/.exec(cerez)?.[1] || "alan" + ++alanNo;
      cookies.ivme_alan = [{ value: alan }];
      body = JSON.stringify({ user: { id: "calisan" } });
    }
    if (yol.startsWith("/api/state"))
      body = JSON.stringify({ version: 7, usersRev: "42", users: [], state: { proposals: [{ operation: "Sevkiyat" }] } });
    return { status: 200, cookies, json: () => JSON.parse(body) };
  },
};
class Counter {
  add() {}
}
const durum = { ITER: 0 };
const sahteMath = Object.create(Math, { random: { value: () => 0.1 } }); // rol: çalışan
const tur = new Function("http", "sleep", "check", "Counter", "__ENV", "__VU", "__durum", "Math", kaynak)(
  http, () => {}, (r: any, k: any) => Object.values(k).every((f: any) => f(r)), Counter, { HEDEF: "http://h" }, 1, durum, sahteMath,
);
for (; durum.ITER < 3; durum.ITER++) tur();

const girisler = istekler.filter((i) => i.yol === "/api/auth");
assert.equal(girisler.length, 3);
assert.doesNotMatch(girisler[0].cerez, /ivme_alan=/, "ilk tur yeni ziyaretçi");
assert.match(girisler[1].cerez, /ivme_alan=alan1/, "ikinci tur aynı ziyaretçi alanına dönmeli");
assert.match(girisler[2].cerez, /ivme_alan=alan1/, "üçüncü tur aynı ziyaretçi alanına dönmeli");
assert.equal(alanNo, 1, "bir sanal ziyaretçi tek alan açar");
assert.doesNotMatch(girisler[1].cerez, /ivme_session=/, "yeni tur yeni oturumdur (eski oturum çerezi gitmez)");
const sorular = istekler.filter((i) => i.yol.startsWith("/api/state?v="));
assert.ok(sorular.length > 0);
for (const s of sorular) assert.match(s.yol, /[?&]u=42(&|$)/, "değişiklik sorusu kullanıcı listesi sürümünü göndermeli: " + s.yol);
console.log("yuk-senaryo: ok (ziyaretçi alanı turlar arasında korunuyor, liste sürümü gönderiliyor)");
