import { ucluBirlestir } from "./pencere";

/** Başka işlem sürerken basılan "Uygula" ya da biten düzenleme sessizce düşmez, sırasını bekler (en çok 30 sn; 1 Ocak 2027: yavaş
 * bağlantıda otomatik kayıt sürerken basılan "Uygula" hiç gitmiyordu). Beklerken sunucudaki kayıt değişmiş olabilir: her
 * denemeden önce hazir() sorulur, false ise gönderilmez (null). Yoksa eski hâl yeni sürümle gidip başkasının eklediğini siler. */
export async function siradaKaydet(gonder: () => Promise<any>, hazir: () => boolean, ara = 150) {
  let ok = await gonder();
  for (let i = 0; ok === undefined && i < 200; i++) {
    await new Promise((r) => setTimeout(r, ara));
    if (!hazir()) return null;
    ok = await gonder();
  }
  return ok;
}

/** Sunucudan yeni kayıt geldi: yazılmış ama kaydedilmemiş olan onunla birleşir. Gönderilmiş olması yetmez; kaydı başarısız olan
 * madde "zaten gönderildi" diye atılınca ekrandan siliniyor, "Yeniden dene" de boşa basılıyordu (1 Ocak 2027). */
export const kayitGeldi = <T>(temel: T, yerel: T, yeni: T) => ucluBirlestir<T>(temel, yerel, yeni);
