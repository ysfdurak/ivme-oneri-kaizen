// Yük testi imajı (YUK_TESTI=1) canlı demo ayarlarıyla derlenir; yayın imajına bu değer asla geçmemeli,
// yoksa şirkete vitrin (şifresiz rol girişi, örnek veri) açık bir imaj gider. Aralık 2026.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

for (const f of [".github/workflows/surum.yml", ".github/workflows/test.yml"])
  assert.doesNotMatch(readFileSync(f, "utf8"), /YUK_TESTI/, f + " YUK_TESTI vermemeli");
const d = readFileSync("kurulum/Dockerfile", "utf8");
assert.match(d, /ARG YUK_TESTI=0/);
assert.match(d, /CLOUDFLARE_ENV=kurum npm run build[\s\S]*kurum ayarı değil/);
console.log("yuk-imaji: ok");
