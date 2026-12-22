// CSV dışa aktarımı: formül sanılabilecek metinler kesme işaretiyle etkisizleşir, sayılar ve içerik bozulmaz.
import assert from "node:assert/strict";
import { csvSafe, csvText } from "../lib/csv-cell";

for (const v of ['=HYPERLINK("http://x","tıkla")', "+1+1", "@SUM(A1)", "\t=1", "\r=1", "-2+3"]) assert.equal(csvSafe(v), "'" + v);
for (const v of ["-5", "-1.250,75", "+90", "-12%", "Mal kabul", "", "1.670.500"]) assert.equal(csvSafe(v), v);
assert.equal(csvText([["Alan", "Puan"], ["a;b", 2.5]], false, (x) => x), '\uFEFF"Alan";"Puan"\r\n"a;b";"2,5"');
assert.equal(csvText([["Alan", "=x"], ["a,b", 2.5]], true, (x) => (x === "Alan" ? "Area" : x)), '\uFEFF"Area","\'=x"\r\n"a,b","2.5"');
console.log("CSV tests passed: formula-like cells neutralised, numbers kept.");
