// Bağlantı kopunca ekranda ham "Failed to fetch" ya da "Unexpected token" çıkmamalı (gece ajanı, 14 Aralık 2026).
import assert from "node:assert/strict";
import { BAGLANTI_HATASI, hataMetni } from "../lib/hata-metni";

assert.equal(hataMetni(new TypeError("Failed to fetch")), BAGLANTI_HATASI);
assert.equal(hataMetni(new SyntaxError("Unexpected token '<', \"<html>\" is not valid JSON")), BAGLANTI_HATASI);
assert.equal(hataMetni(new Error("Başka bir kullanıcı bu kaydı güncelledi.")), "Başka bir kullanıcı bu kaydı güncelledi.");
assert.equal(hataMetni(new Error("")), "İşlem tamamlanamadı. Tekrar deneyin.");
assert.equal(hataMetni(undefined), "İşlem tamamlanamadı. Tekrar deneyin.");
// İstemcide hata iletisi yalnız bu işlevden geçer (ham e.message ekrana yazılmaz)
import { readFileSync } from "node:fs";
assert.doesNotMatch(readFileSync("app/page.tsx", "utf8"), /setError\([^)]*\.message\)/, "app/page.tsx: setError(e.message) yerine hataMetni(e)");
// Veriler hiç yüklenemediyse menüye basmak yükleme ekranındaki hatayı ve "Tekrar dene"yi silmemeli (yoksa sonsuz
// "Veriler yükleniyor…"): navigate() hatayı yalnız veri varken temizler.
const sayfa = readFileSync("app/page.tsx", "utf8");
const gezin = sayfa.slice(sayfa.indexOf("function navigate("), sayfa.indexOf("}\n", sayfa.indexOf('setListTab("all");')));
assert.doesNotMatch(gezin, /^\s*setError\(""\);/m, "navigate() hatayı koşulsuz silmemeli");
assert.match(gezin, /if \(state\) setError\(""\)/);
console.log("hata-metni: ok");
