// Sırada bekleyen kayıt (lib/sirada.ts): beklerken sunucudaki kayıt değiştiyse gönderilmez (denetim, 1 Ocak 2027: eski
// organizasyon yeni sürümle yazılıp öteki sekmede eklenen departmanı siliyordu). Ekrandaki hâli: tests/ekran/kayit_kaybi_testi.py.
import assert from "node:assert/strict";
import { siradaKaydet } from "../lib/sirada";
import { ucluBirlestir } from "../lib/pencere";

async function main() {
  const dene = async (mesgulSayisi: number, hazir: () => boolean, sonuc: unknown = { ok: true }) => {
    let n = 0;
    const r = await siradaKaydet(async () => (n++ < mesgulSayisi ? undefined : sonuc), hazir, 0);
    return [r, n];
  };
  assert.deepEqual(await dene(3, () => true), [{ ok: true }, 4], "sırası gelince bir kez gider");
  assert.deepEqual(await dene(0, () => false), [{ ok: true }, 1], "beklemeyen kayıt hemen gider");
  assert.deepEqual(await dene(3, () => false), [null, 1], "beklerken kayıt değiştiyse gönderilmez");
  assert.deepEqual(await dene(1, () => true, null), [null, 2], "reddedilen kayıt yeniden gönderilmez");
  assert.deepEqual(await dene(999, () => true), [undefined, 201], "sıra hiç gelmezse söylenebilsin diye ayırt edilir");

  const D = (...a: string[]) => a.map((name) => ({ name }));
  assert.deepEqual(ucluBirlestir(D("Depo"), D("Depo", "Benim"), D("Depo", "Onun")), { deger: D("Depo", "Onun", "Benim"), cakisma: 0 });
  console.log("sirada: bekleyen kayıt başkasının değişikliğinin üzerine yazmıyor");
}
void main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
