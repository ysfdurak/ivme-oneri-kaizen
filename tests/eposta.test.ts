// E-posta, tarih ve sayı hücresinin biçim denetimi (1 Ocak 2027)
import assert from "node:assert/strict";
import { epostaMi } from "../lib/eposta";
import { dateOnly, parseNum } from "../lib/proposal-import";

for (const e of ["a@b.co", "ali.kaya@depo.ornek.test", "a+b@x-y.test", "ş@ö.test", "a@b..c", "a@.b.c", "x".repeat(244) + "@depo.test"]) assert.equal(epostaMi(e), true, e);
for (const e of ["", null, undefined, 5, "a", "a@b", "@b.co", "a@.co", "a@b.", "a b@c.co", "a@b@c.co", "x".repeat(245) + "@depo.test"]) assert.equal(epostaMi(e), false, String(e));
assert.equal(dateOnly("14.02.2023 13:45:10"), "14.02.2023");
assert.equal(parseNum("1" + ".000".repeat(3)), 1e9);

const bas = performance.now();
const n = 60_000;
assert.equal(epostaMi("a@" + ".".repeat(n) + " "), false);
dateOnly("x" + " ".repeat(n) + "y");
assert.equal(parseNum(".".repeat(n) + "x", "en"), null);
const ms = performance.now() - bas;
assert.ok(ms < 300, `${Math.round(ms)} ms`);
console.log("eposta: biçim denetimi doğru ve uzun hücrede beklemiyor");
