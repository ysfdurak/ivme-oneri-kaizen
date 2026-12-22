// Ortak içe aktarma paketine geçiş (ysfdurak.com/sablonlar/ice-aktarma, paket 1). Her örnek eski okuyucuda yanlış okunuyordu.
import assert from "node:assert/strict";
import { metniCoz, metniTabloyaCevir } from "../lib/metin-dosyasi";

// Hücre ortasındaki tırnak düz metindir (eskiden iki kayıt tek satıra yapışıyordu)
assert.deepEqual(metniTabloyaCevir('no;sorun\n1;12" boru kaçırıyor\n2;3" vana sıkışık\n'), [["no", "sorun"], ["1", '12" boru kaçırıyor'], ["2", '3" vana sıkışık']]);
// Başlıkta çok virgül ve az noktalı virgül: ayraç bütün tablodan seçilir
assert.deepEqual(metniTabloyaCevir("Ad, soyad, unvan;Sicil\nAyşe;5\nVeli;6"), [["Ad, soyad, unvan", "Sicil"], ["Ayşe", "5"], ["Veli", "6"]]);
// Excel'in "Unicode metin" (UTF-16) kaydı
const utf16 = Uint8Array.from([0xff, 0xfe, ...[..."Ad\tŞef"].flatMap((c) => [c.charCodeAt(0) & 255, c.charCodeAt(0) >> 8])]);
assert.deepEqual(metniTabloyaCevir(metniCoz(utf16).text), [["Ad", "Şef"]]);
// Başlık ilk satır olmalı: baştaki boş satır ve "sep=;" bildirimi atlanır
assert.deepEqual(metniTabloyaCevir("sep=;\r\nAd;Rol\r\nAli;Çalışan"), [["Ad", "Rol"], ["Ali", "Çalışan"]]);
assert.deepEqual(metniTabloyaCevir(""), []);
console.log("ortak-ice-aktarma: tamam");
