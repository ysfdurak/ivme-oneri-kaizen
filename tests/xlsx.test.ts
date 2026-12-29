// Dışa aktarmalar gerçek .xlsx (kullanıcı kararı 28 Aralık 2026): tutar sayı, tarih tarih, "=" ile başlayan yazı metin.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sutunAdi, xlsxYap } from "../lib/xlsx";

const veri = xlsxYap(
  [
    {
      ad: "Öneriler / 2026",
      satirlar: [
        ["Öneri no", "Kazanç", "Oran", "Gönderim tarihi", "Not"],
        ["KZ-2026-0001", 150000, 12.5, "2026-12-29", "=1+1"],
        ["KZ-2026-0002", "", null, "2026-02-31", 'Ş & "ğ" <b>\u0001 çöp\uD83D'],
      ],
      notlar: ["Açıklama satırı"],
    },
    { ad: "Öneriler / 2026", satirlar: [["Boş"]] },
  ],
  // Çevirici tek değerle çağrılır: fazladan değer (Array.map sırası) çeviriyi bozuyordu.
  (...a: any[]) => (assert.equal(a.length, 1), a[0] === "Kazanç" ? "Gain" : a[0]),
);
assert.deepEqual([sutunAdi(0), sutunAdi(25), sutunAdi(26), sutunAdi(701), sutunAdi(702)], ["A", "Z", "AA", "ZZ", "AAA"]);
const yol = join(mkdtempSync(join(tmpdir(), "xlsx-")), "d.xlsx");
writeFileSync(yol, veri);
execFileSync("unzip", ["-tq", yol]); // CRC ve zip yapısı
const oku = (ad: string) => execFileSync("unzip", ["-p", yol, ad], { encoding: "utf8" });
const s1 = oku("xl/worksheets/sheet1.xml");
assert.match(s1, /<c r="B2" s="2"><v>150000<\/v>/, "tutar sayıdır");
assert.match(s1, /<c r="C2" s="3"><v>12.5<\/v>/);
assert.match(s1, /<c r="D2" s="4"><v>46385<\/v>/, "tarih gerçek tarihtir");
assert.match(s1, /<c r="E2" t="inlineStr"><is><t xml:space="preserve">=1\+1</, "formül olmaz");
assert.match(s1, /2026-02-31/, "olmayan gün metin kalır");
assert.match(s1, /Ş &amp; &quot;ğ&quot; &lt;b&gt; çöp</, "yasak karakter dosyayı bozmaz");
assert.match(s1, />Gain</);
assert.match(oku("xl/workbook.xml"), /name="Öneriler   2026".*name="Öneriler   2026 2"/, "sayfa adları geçerli ve ayrı");
// openpyxl varsa dosyayı bağımsız bir okuyucu da açar.
const py = spawnSync("python3", ["-c", `import openpyxl,sys
w=openpyxl.load_workbook(sys.argv[1]);s=w.worksheets[0]
assert s["B2"].value==150000 and s["B2"].number_format=="#,##0" and s["D2"].is_date and s["E2"].value=="=1+1" and s["E2"].data_type!="f",[s["B2"].number_format,s["E2"].data_type]
print("tamam")`, yol], { encoding: "utf8" });
if (!/No module named/.test(py.stderr || "")) assert.equal(py.stdout.trim(), "tamam", py.stderr);
for (const f of ["app/uygulama.tsx", "app/rewards-page.tsx", "app/report-builder.tsx", "app/dashboard-page.tsx"])
  assert.ok(!/csvText|\.csv"/.test(readFileSync(f, "utf8")), f + " CSV indirmez");
console.log("Excel dosyası: sayı, tarih, metin, sayfa adı ve zip yapısı doğru");
