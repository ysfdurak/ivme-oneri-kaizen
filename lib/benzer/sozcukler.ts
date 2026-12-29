// Benzer öneri aramasının kelime listeleri (lib/similar.ts). Ekranda görünmez; çeviri denetimi bu klasörü taramaz.

const kume = (s: string) => new Set(s.split(/\s+/).filter(Boolean));
export const STOP = kume(
  "ve ile için bir bu şu o da de ki mi mu mı mü ama fakat veya ya hem gibi kadar daha çok az en her " +
    "aynı anda olan olarak olması olmak yapılması yapılmalı yapmak edilmesi edilmeli var yok sonra önce " +
    "üzerinde içinde arasında nedeniyle dolayı göre yerine zaman şekilde durum durumda bazı tüm hep " +
    "ise değil olup oldu oluyor olur olabilir ediyor yapılıyor biz siz onlar ben sen benim bizim " +
    "bile hiç hangi nasıl neden niye kendi bizi bize sürekli zor kolay yeni eski iyi kötü olsun konsun edilsin yapılsın " +
    "alınsın verilsin takılsın bütün öyle böyle artık yalnız sadece belli diye kaç ne " +
    "the and for with from that this are is was not into onto our their its it of to in on at by be has have",
);
/** Her öneride geçebilen kalıp sözler: tek başına benzerlik sayılmaz. Kökleriyle yazılır. */
export const KALIP =
  "azaltılması azalmak artırılması iyileştirilmesi önlenmesi giderilmesi düzenlenmesi oluşturulması kurulması yapılması " +
  "takip kontrol süre süresi bekleme bekliyor bekler kayıp kaybı zaman vakit sorun problem çözüm sistem uygulama kullanım " +
  "gün günlük hafta haftalık ay aylık yıl dakika saat iş işlem çalışma alan yer standart standartlaştırılması otomatik " +
  "versin veriliyor ediliyor edilmeden dönüyor görülüyor fark " +
  "geliyor gidiyor alıyor veriyor çıkıyor kalıyor duruyor yapıyor ediyor oluşuyor yaşanıyor geç erken büyük küçük ayrı tek iki " +
  "reduce reducing improve process system time daily weekly monthly control check";

/* Çekim ekleri, uzundan kısaya. Yapım ekleri (-sız, -lı, -cı) ayrılmaz: "kartonsuz" ile "karton" aynı konu değildir. */
export const EKLER = (
  "larımızın lerimizin larından lerinden larında lerinde larını lerini larının lerinin larına lerine larıyla leriyle " +
  "ılması ilmesi ulması ülmesi ınması inmesi unması ünmesi lanması lenmesi ılıyor iliyor uluyor ülüyor " +
  "larımız lerimiz ların lerin ları leri lara lere larda lerde lardan lerden larla lerle lar ler " +
  "ımızın imizin umuzun ümüzün ımız imiz umuz ümüz mızı mizi " +
  "sından sinden sundan sünden sında sinde sunda sünde sını sini sunu sünü sının sinin sunun sünün sına sine suna süne sıyla siyle " +
  "ından inden undan ünden ında inde unda ünde ının inin unun ünün ını ini unu ünü ına ine una üne " +
  "ıyor iyor uyor üyor ması mesi mak mek " +
  "daki deki taki teki dan den tan ten nın nin nun nün yla yle dır dir dur dür tır tir " +
  "sı si su sü ın in un ün yı yi yu yü ya ye da de ta te ing s ı i u ü a e"
)
  .split(" ")
  .sort((a, b) => b.length - a.length);


// Depo, üretim ve sevkiyatta aynı şeye verilen adlar. Kurumun Tanımlar'da girdiği liste buna eklenir ve onu ezer.
// Yalnız yer değiştirebilen adlar yazılır; "ilgili ama farklı" olanlar (ör. palet–koli) yazılmaz, yanlış eşleşme üretir.
export const ES_ANLAM: string[][] = [
  ["akü", "batarya", "pil"],
  ["forklift", "istif makinesi", "istif aracı", "istifçi"],
  ["el terminali", "terminal", "okuyucu", "barkod okuyucu"],
  ["etiket", "barkod", "karekod", "qr"],
  ["fotoğraf", "foto", "resim"],
  ["koli", "kutu", "karton"],
  ["kamyon", "tır", "kamyonet"],
  ["sürücü", "şoför"],
  ["irsaliye", "sevk belgesi", "evrak", "belge"],
  ["tekerlek", "teker", "lastik"],
  ["streç", "film", "sarma"],
  ["hasarlı", "kırık", "ezik", "hasar"],
  ["masa", "tezgâh"],
  ["göz", "lokasyon"],
  ["ışık", "aydınlatma", "lamba", "ampul", "led"],
  ["yakıt", "mazot", "motorin"],
  ["hata", "kusur"],
  ["kayış", "kemer"],
  ["alet", "takım", "el aleti"],
  ["son kullanma tarihi", "skt", "miat", "miad"],
  ["e-posta", "eposta", "mail"],
  ["ürün", "mal"],
  ["çalışan", "personel", "işçi", "eleman"],
  ["zemin", "yer çizgisi"],
  ["kapasite", "kilo", "ağırlık"],
  ["tablet", "ekran", "monitör", "televizyon"],
  ["pano", "tahta"],
  ["randevu", "saat dilimi"],
];
