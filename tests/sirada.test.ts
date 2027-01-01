// Sırada bekleyen kayıt (lib/sirada.ts): beklerken sunucudaki kayıt değiştiyse gönderilmez (denetim, 1 Ocak 2027: eski
// organizasyon yeni sürümle yazılıp öteki sekmede eklenen departmanı siliyordu). Ekrandaki hâli: tests/ekran/kayit_kaybi_testi.py.
import assert from "node:assert/strict";
import { bosSatirsiz, kayittanSonra } from "../lib/pencere";
import { kayitGeldi, siradaKaydet } from "../lib/sirada";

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
  assert.deepEqual(kayitGeldi(D("Depo"), D("Depo", "Benim"), D("Depo", "Onun")), { deger: D("Depo", "Onun", "Benim"), cakisma: 0 }, "yazılan kaybolmaz");
  assert.deepEqual(kayitGeldi(D("Depo"), D("Depo"), D("Depo", "Onun")).deger, D("Depo", "Onun"), "yazılmadıysa yeni kayıt alınır");
  // Yoldayken silinen satır, kimliği sunucuda verildi diye geri gelmez; yoldayken eklenen kalır.
  const A = (id: string, name: string) => ({ id, name });
  assert.deepEqual(kayittanSonra([A("a", "Depo"), A("", "Yeni")], [A("a", "Depo")], [A("a", "Depo"), A("yeni-1", "Yeni")]), [A("a", "Depo")]);
  assert.deepEqual(kayittanSonra([A("", "Yeni")], [A("", "Yeni"), A("", "İkinci")], [A("yeni-1", "Yeni")]), [A("yeni-1", "Yeni"), A("", "İkinci")]);
  // Adı yazılmamış yeni satır yazı sayılmaz; adı silinen kayıtlı satır sayılır (temelde vardır).
  const L = [{ id: "a", name: "Depo", subs: [{ id: "", name: "" }] }, { id: "", name: " " }];
  assert.deepEqual(bosSatirsiz(L), [{ id: "a", name: "Depo", subs: [] }]);
  console.log("sirada: bekleyen kayıt başkasının değişikliğinin üzerine yazmıyor");
}
void main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
