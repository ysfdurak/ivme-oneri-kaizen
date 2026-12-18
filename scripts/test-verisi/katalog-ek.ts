// Ek öneri kataloğu (kör test, saha 18.12.2026): demoda 120 önerinin yalnız 31'i farklıydı, aynı öneri 9 kez geçiyordu.
// Her bölüm en az 14 farklı öneri taşır; üretici katalogdan geri koymadan çeker, demo kadar öneri tekildir.
// Biçim katalog.ts ile aynı; tek farkı başlık ve aksiyonların İngilizcesinin de burada yazılması.
// Aksiyonun üçüncü öğesi, o aksiyon için beklenebilecek destek birimidir (destek.ts kuralı buradan beslenir).
import type { Entry, Gain } from "./katalog";

export type Birim = "IT" | "Teknik İşler" | "Satın Alma";
type T2 = [tr: string, en: string];
type A = [tr: string, en: string, destek?: Birim];
type Kayit = { op: string; entry: Entry; en: Record<string, string>; destek: Record<string, Birim> };

const kayitlar: Kayit[] = [];
const x = (
  op: string,
  title: T2,
  category: Entry["category"],
  problem: T2,
  solution: T2,
  benefit: T2,
  gain: Gain,
  actions: A[],
) => {
  const en: Record<string, string> = { [title[0]]: title[1] };
  const destek: Record<string, Birim> = {};
  for (const [tr, e, d] of actions) {
    en[tr] = e;
    if (d) destek[tr] = d;
  }
  kayitlar.push({
    op,
    entry: { title: title[0], category, problem, solution, benefit, gain, actions: actions.map((a) => a[0]) },
    en,
    destek,
  });
};

// Sık geçen aksiyonlar (İngilizcesi veri-en.ts ile aynı).
const PILOT: A = ["Pilot uygulama", "Pilot run"];
const EGITIM: A = ["Ekip eğitimi", "Team training"];
const OLCUM: A = ["Sonuç ölçümü", "Measure the result"];
const KART: A = ["Standart iş kartı hazırla", "Prepare a standard work card"];
const TEDARIKCI: A = ["Tedarikçi ile görüşme", "Meeting with the supplier"];
const ZEMIN: A = ["Zemin işaretlemesi", "Floor marking", "Teknik İşler"];
const TERMINAL: A = ["El terminali ekranını hazırla", "Prepare the handheld screen", "IT"];
const RAPOR: A = ["Rapor sorgusunu hazırla", "Prepare the report query", "IT"];
const KONTROL: A = ["Kontrol listesi", "Checklist"];

// ---------------- Mal Kabul ----------------
x("Mal Kabul", ["Kabul sonrası yerleştirme görevinin otomatik açılması", "Automatic put-away task after receipt"], "Verimlilik",
  ["Kabulü biten palet için yerleştirme görevi vardiya sonunda toplu açılıyor; paletler rampada 2 saate kadar bekliyor.", "Put-away tasks for received pallets are opened in bulk at shift end, so pallets wait up to 2 hours at the dock."],
  ["Kabul kapanınca yerleştirme görevi sistemde hemen açılsın, en yakın forkliftçiye düşsün.", "Open the put-away task as soon as receipt closes and send it to the nearest forklift driver."],
  ["Rampada palet bekleme süresi kısalır", "Pallets spend less time at the dock"],
  { kind: "time", before: 45, after: 15 },
  [["Görev açma kuralını yaz", "Write the task rule", "IT"], PILOT, OLCUM]);
x("Mal Kabul", ["Tedarikçiye ön bildirim (ASN) zorunluluğu", "Mandatory advance shipping notice (ASN)"], "Verimlilik",
  ["Araç geldiğinde içeriğini bilmiyoruz; kalemler kabulde elle giriliyor.", "We do not know what is on a vehicle until it arrives, so lines are keyed in by hand at receipt."],
  ["İlk 15 tedarikçiden sevkiyat öncesi elektronik ön bildirim istenmesi; kabul ön bildirimden açılsın.", "Ask the top 15 suppliers for an electronic notice before dispatch and start receipt from it."],
  ["Kabulde elle veri girişi azalır", "Less manual entry at receipt"],
  { kind: "time", before: 35, after: 12 },
  [["Ön bildirim dosya biçimi", "ASN file format", "IT"], ["Tedarikçilere duyuru", "Notice to suppliers"], OLCUM]);
x("Mal Kabul", ["Kabul rampalarına kapı kilitleme sistemi", "Dock locks at the receiving doors"], "İş güvenliği",
  ["Boşaltma sırasında araç rampadan uzaklaşabiliyor; forklift boşluğa düşme riski var.", "A truck can roll away from the dock during unloading, risking a forklift falling into the gap."],
  ["Rampaya araç kilidi ve kilit takılmadan kapının açılmaması.", "Fit vehicle restraints and keep the door shut until the restraint is engaged."],
  ["Rampada düşme riski kalkar", "No more risk of falls at the dock"],
  { kind: "soft", type: "İş güvenliği", before: ["Yılda 2 araç kayması", "2 trucks creeping away a year"], after: ["Araç kayması yok", "No trucks creeping away"], note: ["Olay kayıtları kurulumdan 6 ay önce ve sonra karşılaştırıldı.", "Incident records compared 6 months before and after installation."] },
  [["Kilit teklifi al", "Get quotes for restraints", "Satın Alma"], ["Kilit montajı", "Install the restraints", "Teknik İşler"], EGITIM]);
x("Mal Kabul", ["Koli sayımında tartı ile doğrulama", "Checking carton counts with a scale"], "Kalite",
  ["Karışık paletlerde koli sayısı gözle sayılıyor; ayda 15 kez eksik kabul yapılıyor.", "Cartons on mixed pallets are counted by eye, so receipts are short 15 times a month."],
  ["Palet tartılsın, beklenen ağırlıktan %2 sapma olursa sayım istensin.", "Weigh the pallet and ask for a recount when it is more than 2% off the expected weight."],
  ["Eksik kabul azalır", "Fewer short receipts"],
  { kind: "error", before: 15, after: 3, cost: 700 },
  [["Palet tartısı temini", "Source a pallet scale", "Satın Alma"], ["Ağırlık kuralını ekle", "Add the weight rule", "IT"], OLCUM]);
x("Mal Kabul", ["İade kabulünün ayrı rampaya alınması", "Moving returns to a separate dock"], "Verimlilik",
  ["Müşteri iadeleri tedarikçi araçlarıyla aynı rampada bekliyor; kabul sırası karışıyor.", "Customer returns queue at the same docks as supplier trucks, mixing up the receiving order."],
  ["7 numaralı rampa yalnız iadeye ayrılsın, iade aracı randevuyla gelsin.", "Reserve dock 7 for returns and book return vehicles by appointment."],
  ["Tedarikçi aracının bekleme süresi kısalır", "Supplier trucks wait less"],
  { kind: "time", before: 30, after: 12 },
  [["Rampa planını güncelle", "Update the dock plan"], ["Randevu ekranını güncelle", "Update the booking screen", "IT"], OLCUM]);
x("Mal Kabul", ["Palet çözme alanına ergonomik makaslı masa", "Scissor lift table for pallet breakdown"], "Ergonomi",
  ["Palet çözmede alt sıradaki koliler yerden kaldırılıyor; bel şikâyeti en çok bu istasyonda.", "Bottom-layer cartons are lifted off the floor at breakdown; this station has the most back complaints."],
  ["Palet makaslı masaya konsun, yükseklik bel hizasında tutulsun.", "Put the pallet on a scissor lift table kept at waist height."],
  ["Eğilerek kaldırma azalır", "Less lifting from the floor"],
  { kind: "soft", type: "Ergonomi", before: ["Vardiyada 210 eğilme", "210 bends a shift"], after: ["Vardiyada 40 eğilme", "40 bends a shift"], note: ["Bir vardiya video ile sayıldı, iki hafta sonra tekrarlandı.", "Counted on video over one shift and again two weeks later."] },
  [["Makaslı masa temini", "Source a scissor lift table", "Satın Alma"], PILOT, EGITIM]);
x("Mal Kabul", ["Son kullanma tarihinin kabulde okutulması", "Scanning expiry dates at receipt"], "Kalite",
  ["Kısa tarihli ürün fark edilmeden kabul ediliyor; ay sonunda imha çıkıyor.", "Short-dated goods are accepted unnoticed and end up scrapped at month end."],
  ["Kabulde son kullanma tarihi okutulsun, kalan ömür sınırın altındaysa uyarı versin.", "Scan the expiry date at receipt and warn when remaining life is below the limit."],
  ["Kısa tarihli kabul ve imha azalır", "Fewer short-dated receipts and less scrap"],
  { kind: "error", before: 11, after: 2, cost: 2400 },
  [["Tarih okutma adımını ekle", "Add the date scan step", "IT"], ["Kalan ömür sınırını belirle", "Set the remaining-life limit"], EGITIM]);
x("Mal Kabul", ["Kabul belgelerinin günlük arşivlenmesi", "Daily filing of receiving documents"], "Verimlilik",
  ["İrsaliyeler masada birikiyor; muhasebe bir belgeyi bulmak için ortalama 20 dakika arıyor.", "Delivery notes pile up on desks; accounting spends 20 minutes on average looking for one."],
  ["Kabul belgesi taranıp kabul numarasıyla saklansın, kâğıdı gün sonu klasörlensin.", "Scan each document under its receipt number and file the paper at the end of the day."],
  ["Belge arama süresi kısalır", "Less time searching for documents"],
  { kind: "time", before: 25, after: 5 },
  [["Tarayıcı kurulumu", "Set up the scanner", "IT"], KART, OLCUM]);
x("Mal Kabul", ["Rampa kapılarına hava perdesi", "Air curtains on the dock doors"], "Çevre",
  ["Kapılar gün boyu açık; kışın kabul alanı ısınmıyor, ısıtıcılar sürekli çalışıyor.", "Doors stay open all day, so the receiving area never warms up in winter and heaters run nonstop."],
  ["Sık açılan 4 kapıya hava perdesi takılsın.", "Fit air curtains to the 4 most-used doors."],
  ["Isınma için harcanan enerji düşer", "Less energy spent on heating"],
  { kind: "material", before: 18000, after: 14500, price: 4, unit: ["kWh", "kWh"] },
  [["Hava perdesi teklifi", "Quotes for air curtains", "Satın Alma"], ["Montaj", "Installation", "Teknik İşler"], OLCUM]);
x("Mal Kabul", ["Kabul farklarının tedarikçiye aynı gün bildirilmesi", "Same-day notice of receiving discrepancies"], "Kalite",
  ["Eksik ve fazla gelen kalemler hafta sonunda toplu bildiriliyor; tedarikçi kabul etmiyor.", "Shortages and overages are reported in a weekly batch, and suppliers reject the claims."],
  ["Kabul kapanınca fark raporu tedarikçiye e-postayla gitsin.", "Email the discrepancy report to the supplier when the receipt closes."],
  ["Kabul edilen fark talebi artar", "More discrepancy claims accepted"],
  { kind: "error", before: 12, after: 4, cost: 1500 },
  [["Fark raporu e-postası", "Discrepancy report email", "IT"], ["Tedarikçilere duyuru", "Notice to suppliers"], OLCUM]);

// ---------------- Depolama ----------------
x("Depolama", ["Yerleştirmede en yakın boş göz önerisi", "Suggesting the nearest empty slot at put-away"], "Verimlilik",
  ["Forkliftçi boş gözü kendisi arıyor; yerleştirme başına 4 dakika arama yapılıyor.", "Drivers look for an empty slot themselves, spending 4 minutes per put-away."],
  ["Sistem ürün boyutuna uyan en yakın boş gözü el terminaline göndersin.", "Let the system send the nearest empty slot that fits the item to the handheld."],
  ["Yerleştirme süresi kısalır", "Faster put-away"],
  { kind: "time", before: 50, after: 20 },
  [["Göz önerme kuralı", "Slot suggestion rule", "IT"], PILOT, OLCUM]);
x("Depolama", ["Raf yük etiketlerinin yenilenmesi", "Renewing rack load signs"], "İş güvenliği",
  ["Raf taşıma kapasitesi etiketleri silinmiş; ağır paletler üst kata konuyor.", "Rack load signs have faded and heavy pallets go onto the top levels."],
  ["Her raf ayağına okunur kapasite etiketi ve üst kata ağırlık sınırı.", "A readable load sign on every upright and a weight limit for the top levels."],
  ["Raf aşırı yüklemesi önlenir", "Prevents overloading racks"],
  { kind: "soft", type: "İş güvenliği", before: ["Denetimde 14 aşırı yüklü göz", "14 overloaded slots at audit"], after: ["Aşırı yüklü göz yok", "No overloaded slots"], note: ["Aylık raf denetimi sonuçları karşılaştırıldı.", "Monthly rack inspection results were compared."] },
  [["Etiket baskısı", "Print the signs", "Satın Alma"], ["Etiket montajı", "Fit the signs", "Teknik İşler"], EGITIM]);
x("Depolama", ["Raf ayağı darbe koruyucuları", "Upright protectors on racks"], "İş güvenliği",
  ["Koridor başlarındaki raf ayakları forklift çarpmasıyla eğiliyor; ayda 3 ayak değişiyor.", "Uprights at aisle ends get bent by forklifts and 3 are replaced every month."],
  ["Koridor başı ayaklara darbe koruyucu takılsın.", "Fit impact protectors to aisle-end uprights."],
  ["Raf onarım maliyeti düşer", "Lower rack repair cost"],
  { kind: "error", before: 3, after: 1, cost: 4800 },
  [["Koruyucu temini", "Source the protectors", "Satın Alma"], ["Koruyucu montajı", "Fit the protectors", "Teknik İşler"], OLCUM]);
x("Depolama", ["Dönemsel ürünlerin sezon sonu yer değişimi", "Relocating seasonal items at season end"], "Verimlilik",
  ["Sezonu biten ürünler ön koridorlarda kalıyor; yeni sezon ürünleri arkaya yerleşiyor.", "Off-season items stay in the front aisles while new-season stock goes to the back."],
  ["Sezon kapanınca satışı düşen ürünler arka bloklara taşınsın.", "Move slow-selling items to the back blocks when the season closes."],
  ["Toplama yürüme mesafesi kısalır", "Shorter picking walks"],
  { kind: "time", before: 40, after: 22 },
  [["Taşınacak ürün listesi", "List of items to move", "IT"], ["Ürün taşıma", "Move the items"], OLCUM]);
x("Depolama", ["Sayım farklarının nedeniyle kaydedilmesi", "Recording the cause of count differences"], "Kalite",
  ["Sayım farkı düzeltiliyor ama nedeni yazılmıyor; aynı göz her ay fark veriyor.", "Count differences are corrected but no cause is recorded, so the same slots differ every month."],
  ["Fark düzeltilirken neden seçimi zorunlu olsun, aylık neden raporu çıkarılsın.", "Require a cause when correcting a difference and report causes monthly."],
  ["Tekrarlayan sayım farkı azalır", "Fewer repeat count differences"],
  { kind: "error", before: 40, after: 15, cost: 350 },
  [["Neden listesini ekle", "Add the cause list", "IT"], RAPOR, EGITIM]);
x("Depolama", ["Kat çıkışlarına palet emniyet kapısı", "Pallet safety gates at mezzanine edges"], "İş güvenliği",
  ["Asma kat palet alma noktasında korkuluk açık kalıyor; düşme riski var.", "The mezzanine pallet drop point is left open, creating a fall risk."],
  ["Bir taraf açılınca diğer taraf kapanan çift kapılı emniyet kapısı.", "A two-sided gate that closes one side whenever the other opens."],
  ["Asma katta düşme riski kalkar", "No fall risk at the mezzanine"],
  { kind: "soft", type: "İş güvenliği", before: ["Açık korkuluk ayda 9 kez görüldü", "Open edge seen 9 times a month"], after: ["Açık korkuluk yok", "No open edges"], note: ["Güvenlik turu kayıtları karşılaştırıldı.", "Safety walk records were compared."] },
  [["Kapı teklifi al", "Get quotes for the gates", "Satın Alma"], ["Kapı montajı", "Install the gates", "Teknik İşler"], EGITIM]);
x("Depolama", ["Hasarlı ürün alanının ayrılması", "A separate area for damaged goods"], "Kalite",
  ["Hasarlı ürünler normal gözlerde bekliyor; yanlışlıkla sevkiyata çıkıyor.", "Damaged items wait in normal slots and are shipped by mistake."],
  ["Hasarlı ürün ayrı, işaretli alana ve sistemde bloke göze alınsın.", "Move damaged goods to a marked area and a blocked slot in the system."],
  ["Hasarlı ürün sevki önlenir", "No damaged goods shipped"],
  { kind: "error", before: 7, after: 1, cost: 1900 },
  [["Bloke göz tanımı", "Define the blocked slot", "IT"], ZEMIN, EGITIM]);
x("Depolama", ["Koridor aydınlatmasının hareket sensörüne bağlanması", "Motion sensors for aisle lighting"], "Çevre",
  ["Az kullanılan koridorlarda ışıklar gün boyu açık.", "Lights in rarely used aisles stay on all day."],
  ["Arka blok koridorlarına hareket sensörlü LED aydınlatma.", "Motion-sensor LED lighting in the back-block aisles."],
  ["Aydınlatma enerjisi düşer", "Less energy for lighting"],
  { kind: "material", before: 9500, after: 5200, price: 4, unit: ["kWh", "kWh"] },
  [["Sensör temini", "Source the sensors", "Satın Alma"], ["Sensör montajı", "Install the sensors", "Teknik İşler"], OLCUM]);
x("Depolama", ["Yüksek raf toplamada sipariş toplayıcı forklift", "Order pickers for high-level picking"], "Ergonomi",
  ["Üst katlardan koli almak için merdiven kullanılıyor; koli taşırken merdivenden iniliyor.", "Ladders are used to reach upper levels and staff climb down carrying cartons."],
  ["Üst kat toplaması sipariş toplayıcı forkliftle yapılsın, merdiven kaldırılsın.", "Do upper-level picking with an order picker and remove the ladders."],
  ["Merdivenden düşme riski ve yorgunluk azalır", "Less fatigue and no ladder falls"],
  { kind: "soft", type: "Ergonomi", before: ["Günde 120 merdiven çıkışı", "120 ladder climbs a day"], after: ["Merdiven yok", "No ladders"], note: ["Bir hafta gözlemle sayıldı.", "Counted by observation over one week."] },
  [["Forklift kiralama teklifi", "Quote for renting an order picker", "Satın Alma"], ["Operatör belgesi", "Operator certificate"], PILOT]);
x("Depolama", ["Göz doluluk oranının haftalık izlenmesi", "Weekly slot occupancy tracking"], "Verimlilik",
  ["Depo dolu görünüyor ama gözlerin bir kısmı yarı boş; ek alan kiralanması konuşuluyor.", "The warehouse looks full but many slots are half empty, and renting extra space is being discussed."],
  ["Göz bazında hacim doluluğu raporlansın, yarı boş gözler birleştirilsin.", "Report volume use per slot and consolidate half-empty slots."],
  ["Ek alan kiralamaya gerek kalmaz", "No need to rent extra space"],
  { kind: "material", before: 600, after: 450, price: 160, unit: ["palet yeri", "pallet places"] },
  [RAPOR, ["Göz birleştirme planı", "Slot consolidation plan"], OLCUM]);

// ---------------- Toplama ----------------
x("Toplama", ["Toplama listesinin raf sırasına dizilmesi", "Sorting pick lists in rack order"], "Verimlilik",
  ["Liste sipariş satırı sırasıyla geliyor; toplayıcı aynı koridora üç kez giriyor.", "Lists come in order-line sequence and pickers enter the same aisle three times."],
  ["Liste koridor ve göz sırasına göre sıralansın.", "Sort the list by aisle and slot."],
  ["Toplama başına yürüme kısalır", "Shorter walks per pick"],
  { kind: "time", before: 45, after: 25 },
  [["Sıralama kuralı", "Sorting rule", "IT"], PILOT, OLCUM]);
x("Toplama", ["Toplayıcı arabalarına tekerlek bakımı", "Wheel maintenance for picking carts"], "Ergonomi",
  ["Arabaların tekerlekleri sıkışıyor; dolu araba itmek zorlaşıyor.", "Cart wheels jam, making full carts hard to push."],
  ["Aylık tekerlek kontrolü ve yağlama; bozuk tekerlek hemen değişsin.", "Check and grease wheels monthly and replace broken ones at once."],
  ["Araba itme kuvveti azalır", "Less force to push carts"],
  { kind: "soft", type: "Ergonomi", before: ["İtme kuvveti 32 kg", "32 kg pushing force"], after: ["İtme kuvveti 14 kg", "14 kg pushing force"], note: ["Dinamometreyle 10 arabada ölçüldü.", "Measured on 10 carts with a force gauge."] },
  [["Tekerlek temini", "Source wheels", "Satın Alma"], ["Aylık bakım planı", "Monthly maintenance plan", "Teknik İşler"], OLCUM]);
x("Toplama", ["Benzer ambalajlı ürünlerin ayrı gözlere konması", "Separating look-alike items"], "Kalite",
  ["Aynı ambalajlı farklı beden ürünler yan yana; yanlış ürün toplanıyor.", "Look-alike items in different sizes sit side by side and the wrong one gets picked."],
  ["Benzer ürünler aynı koridorda yan yana konmasın; göz etiketine beden yazılsın.", "Keep look-alikes apart and print the size on the slot label."],
  ["Yanlış ürün toplama azalır", "Fewer wrong-item picks"],
  { kind: "error", before: 30, after: 9, cost: 450 },
  [["Benzer ürün listesi", "List of look-alike items", "IT"], ["Göz değişim planı", "Slot change plan"], ["Etiket tasarımı", "Label design"]]);
x("Toplama", ["Tek satırlı siparişlerin toplu toplanması", "Batch picking single-line orders"], "Verimlilik",
  ["Tek ürünlü siparişler için de ayrı tur yapılıyor.", "Even single-item orders get a separate pick round."],
  ["Tek satırlı siparişler 20'lik gruplarla toplansın, paketlemede ayrılsın.", "Pick single-line orders in batches of 20 and split them at packing."],
  ["Sipariş başına toplama süresi düşer", "Less picking time per order"],
  { kind: "time", before: 60, after: 35 },
  [["Gruplama kuralı", "Batching rule", "IT"], ["Paketleme düzeni", "Packing layout"], PILOT]);
x("Toplama", ["Toplama sonrası tartı kontrolü", "Weight check after picking"], "Kalite",
  ["Eksik veya fazla ürün paketlemeden sonra fark ediliyor.", "Missing or extra items are only noticed after packing."],
  ["Kasa paketlemeye gelmeden tartılsın, beklenen ağırlıktan sapmada kontrol istensin.", "Weigh the tote before packing and ask for a check when it is off."],
  ["Müşteriye hatalı sevk azalır", "Fewer wrong shipments to customers"],
  { kind: "error", before: 18, after: 5, cost: 900 },
  [["Konveyör tartısı temini", "Source a conveyor scale", "Satın Alma"], ["Tartı entegrasyonu", "Scale integration", "IT"], OLCUM]);
x("Toplama", ["Toplayıcı eldivenlerinin dokunmatik uyumlu olması", "Touchscreen-friendly picking gloves"], "Verimlilik",
  ["Toplayıcılar terminale dokunmak için her seferinde eldiveni çıkarıyor.", "Pickers take off their gloves every time they touch the terminal."],
  ["Parmak uçları dokunmatik uyumlu iş eldiveni.", "Work gloves with touchscreen fingertips."],
  ["Satır başına süre kısalır", "Less time per line"],
  { kind: "time", before: 20, after: 12 },
  [["Eldiven numunesi", "Glove samples", "Satın Alma"], PILOT, OLCUM]);
x("Toplama", ["Koridor sonuna boş kasa istasyonu", "Empty tote stations at aisle ends"], "Verimlilik",
  ["Kasa dolunca boş kasa almak için toplama başlangıcına dönülüyor.", "When a tote is full, pickers walk back to the start for an empty one."],
  ["Her 4 koridorda bir boş kasa istasyonu.", "An empty tote station every 4 aisles."],
  ["Boş yürüme azalır", "Less walking empty-handed"],
  { kind: "time", before: 25, after: 10 },
  [["İstasyon yerleri", "Station locations"], ["Kasa rafı temini", "Source tote racks", "Satın Alma"], OLCUM]);
x("Toplama", ["Toplama hatalarının toplayıcıya geri bildirimi", "Feeding pick errors back to pickers"], "Kalite",
  ["Paketlemede bulunan hata kayda geçiyor ama toplayıcı bilmiyor.", "Errors found at packing are logged but pickers never hear about them."],
  ["Hata, toplayıcının terminaline ertesi vardiya başında gösterilsin.", "Show each error on the picker's handheld at the next shift start."],
  ["Tekrarlayan hata azalır", "Fewer repeat errors"],
  { kind: "error", before: 25, after: 12, cost: 450 },
  [["Geri bildirim ekranı", "Feedback screen", "IT"], ["Vardiya başı rutini", "Shift-start routine"], OLCUM]);
x("Toplama", ["Yoğun saatlerde toplayıcı dağılımı", "Picker allocation at peak hours"], "Verimlilik",
  ["Öğleden sonra sipariş yığılıyor, sabah toplayıcılar boş kalıyor.", "Orders pile up in the afternoon while pickers sit idle in the morning."],
  ["Kesim saatine göre saatlik iş yükü tahmini ve molaların kaydırılması.", "Forecast hourly workload against cut-off and shift breaks accordingly."],
  ["Kesim saati kaçırma azalır", "Fewer missed cut-offs"],
  { kind: "error", before: 14, after: 4, cost: 1200 },
  [RAPOR, ["Mola planı", "Break plan"], OLCUM]);
x("Toplama", ["Toplama alanında koridor içi bekleme cebi", "Passing bays inside picking aisles"], "İş güvenliği",
  ["Dar koridorda iki araba karşılaşınca biri geri geri çıkıyor; çarpışma oluyor.", "When two carts meet in a narrow aisle one backs out, causing collisions."],
  ["Uzun koridorların ortasına işaretli bekleme cebi.", "A marked passing bay halfway along long aisles."],
  ["Koridor içi çarpışma azalır", "Fewer collisions in aisles"],
  { kind: "soft", type: "İş güvenliği", before: ["Ayda 5 ramak kala", "5 near misses a month"], after: ["Ayda 1 ramak kala", "1 near miss a month"], note: ["Ramak kala kayıtları 2 ay karşılaştırıldı.", "Near-miss records compared over 2 months."] },
  [ZEMIN, EGITIM, OLCUM]);

// ---------------- Sevkiyat ----------------
x("Sevkiyat", ["Rampa atamasının ekranda gösterilmesi", "Showing dock assignments on a screen"], "Verimlilik",
  ["Hangi aracın hangi rampaya geleceği telefonla soruluyor.", "Staff phone around to find out which truck goes to which dock."],
  ["Sevkiyat alanına rampa-araç eşleşmesini gösteren ekran.", "A screen in the shipping area showing truck-to-dock assignments."],
  ["Yükleme hazırlığı hızlanır", "Faster loading preparation"],
  { kind: "time", before: 30, after: 12 },
  [["Ekran temini", "Source a display", "Satın Alma"], ["Rampa ekranı yazılımı", "Dock screen software", "IT"], OLCUM]);
x("Sevkiyat", ["Palet streç makinesinin yer değişimi", "Relocating the pallet wrapper"], "Verimlilik",
  ["Streç makinesi paketleme hattının diğer ucunda; her palet 60 metre taşınıyor.", "The wrapper sits at the far end of the line, so every pallet travels 60 metres."],
  ["Makine yükleme rampalarına yakın alana taşınsın.", "Move the wrapper next to the loading docks."],
  ["Palet taşıma mesafesi kısalır", "Shorter pallet moves"],
  { kind: "time", before: 40, after: 18 },
  [["Yerleşim planı", "Layout plan"], ["Makine taşıma", "Move the machine", "Teknik İşler"], OLCUM]);
x("Sevkiyat", ["Yükleme fotoğrafının araç kapanmadan çekilmesi", "Photo of the load before closing the truck"], "Kalite",
  ["Müşteri hasar bildirdiğinde yüklemenin nasıl yapıldığını kanıtlayamıyoruz.", "When customers report damage we cannot show how the load was stowed."],
  ["Araç kapısı kapanmadan yük fotoğrafı terminalden çekilsin, sevk belgesine eklensin.", "Take a load photo on the handheld before closing the door and attach it to the dispatch note."],
  ["Haksız hasar talebi azalır", "Fewer unfair damage claims"],
  { kind: "error", before: 6, after: 2, cost: 3500 },
  [["Fotoğraf adımını ekle", "Add the photo step", "IT"], EGITIM, OLCUM]);
x("Sevkiyat", ["Paketleme masası yüksekliğinin ayarlanabilir olması", "Height-adjustable packing tables"], "Ergonomi",
  ["Tek yükseklikte masa; uzun boylu çalışanlar eğilerek paketliyor.", "Tables have one fixed height, so taller staff stoop while packing."],
  ["Paketleme masalarına yükseklik ayarı.", "Height adjustment on packing tables."],
  ["Bel ve boyun yükü azalır", "Less strain on back and neck"],
  { kind: "soft", type: "Ergonomi", before: ["REBA puanı 8", "REBA score 8"], after: ["REBA puanı 4", "REBA score 4"], note: ["İki istasyonda REBA değerlendirmesi yapıldı.", "REBA assessment on two stations."] },
  [["Masa ayağı temini", "Source adjustable legs", "Satın Alma"], ["Masa dönüşümü", "Convert the tables", "Teknik İşler"], OLCUM]);
x("Sevkiyat", ["Koli boyutunun ürüne göre önerilmesi", "Suggesting carton size per order"], "Maliyet",
  ["Paketlemede büyük koli seçiliyor; boşluk dolgu malzemesiyle dolduruluyor.", "Packers choose oversized cartons and fill the gap with void fill."],
  ["Sistem sipariş hacmine göre koli boyutu önersin.", "Let the system suggest a carton size from order volume."],
  ["Dolgu ve koli maliyeti düşer", "Lower void fill and carton cost"],
  { kind: "material", before: 4200, after: 2900, price: 6, unit: ["koli", "cartons"] },
  [["Koli önerme kuralı", "Carton suggestion rule", "IT"], PILOT, OLCUM]);
x("Sevkiyat", ["Kesim saatinden sonra gelen siparişlerin ayrı rafı", "A separate rack for orders after cut-off"], "Verimlilik",
  ["Kesim saati sonrası hazırlanan koliler bugünkü koliler arasına karışıyor.", "Cartons prepared after cut-off get mixed with today's dispatch."],
  ["Ertesi güne kalan koliler için renkli işaretli raf.", "A colour-marked rack for cartons going out the next day."],
  ["Yanlış gün sevkiyatı önlenir", "No more next-day cartons shipped today"],
  { kind: "error", before: 9, after: 1, cost: 800 },
  [["Raf yeri", "Rack location"], ZEMIN, EGITIM]);
x("Sevkiyat", ["Sevk irsaliyesinin elektronik gönderimi", "Sending dispatch notes electronically"], "Verimlilik",
  ["İrsaliye basılıp şoföre veriliyor; kaybolunca araç kapıda bekliyor.", "Dispatch notes are printed for drivers and trucks wait at the gate when one is lost."],
  ["E-irsaliye müşteriye ve şoförün telefonuna gönderilsin.", "Send the e-dispatch note to the customer and the driver's phone."],
  ["Kapıda bekleme ve kâğıt azalır", "Less waiting at the gate and less paper"],
  { kind: "time", before: 30, after: 8 },
  [["E-irsaliye entegrasyonu", "E-dispatch integration", "IT"], ["Müşteri temsilcilerine bilgi ver", "Brief the account managers"], OLCUM]);
x("Sevkiyat", ["Yükleme rampasında kaymaz zemin", "Anti-slip flooring at the loading docks"], "İş güvenliği",
  ["Yağmurlu günlerde rampa ağzı kayıyor; transpalet kayması yaşanıyor.", "Dock edges get slippery on rainy days and pallet trucks slide."],
  ["Rampa ağzına kaymaz kaplama ve su tahliye kanalı.", "Anti-slip coating and a drain channel at the dock edge."],
  ["Kayma kaynaklı ramak kala biter", "No slip-related near misses"],
  { kind: "soft", type: "İş güvenliği", before: ["Kışın ayda 4 kayma", "4 slips a month in winter"], after: ["Kayma yok", "No slips"], note: ["Kış ayları ramak kala kayıtları karşılaştırıldı.", "Winter near-miss records were compared."] },
  [["Kaplama teklifi", "Quote for the coating", "Satın Alma"], ["Kaplama uygulaması", "Apply the coating", "Teknik İşler"], OLCUM]);
x("Sevkiyat", ["Müşteri bazında paketleme talimatı", "Packing instructions per customer"], "Kalite",
  ["Bazı müşteriler özel etiket istiyor; paketleyici bilmeyince iade geliyor.", "Some customers want special labels; packers do not know and goods come back."],
  ["Paketleme ekranında müşteri talimatı açılır pencere olarak çıksın.", "Show customer instructions as a pop-up on the packing screen."],
  ["Talimat kaynaklı iade azalır", "Fewer returns caused by missed instructions"],
  { kind: "error", before: 10, after: 2, cost: 1600 },
  [["Talimat ekranı", "Instruction screen", "IT"], ["Müşteri talimat listesi", "Customer instruction list"], EGITIM]);
x("Sevkiyat", ["Boş palet iadesinin takip edilmesi", "Tracking pallet returns"], "Maliyet",
  ["Müşteriye giden paletlerin çoğu geri gelmiyor; her ay yeni palet alınıyor.", "Most pallets sent to customers never come back and new ones are bought every month."],
  ["Sevk belgesinde palet sayısı, iade gelmezse müşteriye faturalanması.", "Record pallet counts on dispatch and invoice customers who do not return them."],
  ["Yeni palet alımı azalır", "Fewer new pallets bought"],
  { kind: "material", before: 400, after: 180, price: 220, unit: ["palet", "pallets"] },
  [["Palet hesabı raporu", "Pallet account report", "IT"], ["Müşteri temsilcilerine bilgi ver", "Brief the account managers"], OLCUM]);

// ---------------- Nakliye ----------------
x("Nakliye", ["Araç takip verisiyle teslim saati tahmini", "Delivery time estimates from vehicle tracking"], "Kalite",
  ["Müşteri aracın ne zaman geleceğini sormak için çağrı merkezini arıyor.", "Customers call the contact centre to ask when the truck will arrive."],
  ["Araç takip verisinden tahmini varış saati müşteriye SMS ile gitsin.", "Send customers an SMS with the arrival time estimated from tracking data."],
  ["Nerede sorusu çağrıları azalır", "Fewer 'where is my delivery' calls"],
  { kind: "time", before: 60, after: 20 },
  [["Takip verisi entegrasyonu", "Tracking data integration", "IT"], ["SMS metni", "SMS text"], OLCUM]);
x("Nakliye", ["Sürücü dinlenme sürelerinin planlamaya katılması", "Including driver rest times in planning"], "İş güvenliği",
  ["Uzun rotalarda yasal mola süresi plana yazılmıyor; sürücü yetişmek için molayı kısaltıyor.", "Legal breaks are not planned on long routes, so drivers cut their breaks to keep up."],
  ["Rota planında 4,5 saatte bir zorunlu mola.", "A mandatory break every 4.5 hours in the route plan."],
  ["Yorgun sürüş riski azalır", "Less fatigued driving"],
  { kind: "soft", type: "İş güvenliği", before: ["Ayda 12 mola ihlali", "12 break violations a month"], after: ["Ayda 1 mola ihlali", "1 break violation a month"], note: ["Takograf kayıtları karşılaştırıldı.", "Tachograph records were compared."] },
  [["Rota planı", "Route plan"], ["Planlama kuralı", "Planning rule", "IT"], ["Sürücü eğitimi", "Driver training"]]);
x("Nakliye", ["Lastik basıncının haftalık kontrolü", "Weekly tyre pressure checks"], "Maliyet",
  ["Düşük basınçlı lastikle yol alınıyor; yakıt ve lastik ömrü kaybı var.", "Trucks run on under-inflated tyres, wasting fuel and tyre life."],
  ["Her pazartesi depo çıkışında basınç kontrolü.", "A pressure check at the gate every Monday."],
  ["Yakıt tüketimi düşer", "Lower fuel use"],
  { kind: "material", before: 8200, after: 7900, price: 46, unit: ["litre", "litres"] },
  [["Basınç ölçer temini", "Source a pressure gauge", "Satın Alma"], KONTROL, OLCUM]);
x("Nakliye", ["Teslim randevusunun müşteriyle önceden alınması", "Booking delivery slots with customers"], "Verimlilik",
  ["Araç müşteride kapalı kapıya geliyor; ikinci sefer yapılıyor.", "Trucks arrive at closed doors and have to come back."],
  ["Büyük müşterilerle teslim saati randevusu.", "Delivery appointments with key customers."],
  ["Boş sefer azalır", "Fewer wasted trips"],
  { kind: "material", before: 22, after: 6, price: 2600, unit: ["sefer", "trips"] },
  [["Müşteri listesi", "Customer list"], ["Randevu kuralı", "Appointment rule", "IT"], OLCUM]);
x("Nakliye", ["Araç içi yük sabitleme kayışları", "Load securing straps in trucks"], "Kalite",
  ["Yük virajlarda kayıyor; müşteride ezilmiş koli çıkıyor.", "Loads shift on bends and cartons arrive crushed."],
  ["Her araca yük sabitleme kayışı ve kullanım talimatı.", "Load straps and instructions in every truck."],
  ["Taşıma hasarı azalır", "Less transport damage"],
  { kind: "error", before: 14, after: 4, cost: 1100 },
  [["Kayış temini", "Source straps", "Satın Alma"], ["Sürücü eğitimi", "Driver training"], OLCUM]);
x("Nakliye", ["Rölantide bekleme süresinin raporlanması", "Reporting engine idling time"], "Çevre",
  ["Araçlar rampada beklerken motor çalışıyor.", "Engines keep running while trucks wait at the docks."],
  ["Araç takip verisinden rölanti raporu, 5 dakikayı aşanlara uyarı.", "An idling report from tracking data with a warning after 5 minutes."],
  ["Yakıt ve emisyon düşer", "Lower fuel use and emissions"],
  { kind: "material", before: 1300, after: 800, price: 46, unit: ["litre", "litres"] },
  [RAPOR, ["Sürücü eğitimi", "Driver training"], OLCUM]);
x("Nakliye", ["Rota bazında dönüş yükü eşleştirmesi", "Matching return loads by route"], "Maliyet",
  ["İzmir hattında araçlar boş dönüyor; tedarikçi alımı ayrı araçla yapılıyor.", "Trucks come back empty on the northern route while supplier pickups use separate vehicles."],
  ["Dönüş yolundaki tedarikçi alımları aynı araca planlansın.", "Plan supplier pickups on the way back onto the same truck."],
  ["Ayrı tedarikçi seferi azalır", "Fewer separate pickup trips"],
  { kind: "material", before: 14, after: 6, price: 3400, unit: ["sefer", "trips"] },
  [["Tedarikçi alım takvimi", "Supplier pickup calendar"], ["Rota planı", "Route plan"], OLCUM]);
x("Nakliye", ["Teslim kanıtının fotoğrafla alınması", "Photo proof of delivery"], "Kalite",
  ["Müşteri 'teslim almadım' dediğinde imza okunmuyor.", "When customers deny receiving goods, the signature is unreadable."],
  ["Teslimde kapı ve koli fotoğrafı, konum bilgisiyle.", "A photo of the door and cartons with location at delivery."],
  ["Teslim itirazı azalır", "Fewer delivery disputes"],
  { kind: "error", before: 8, after: 2, cost: 2200 },
  [["Mobil imza uygulaması", "Mobile signature app", "IT"], ["Sürücü eğitimi", "Driver training"], OLCUM]);
x("Nakliye", ["Araç kasası temizlik kontrolü", "Truck bed cleanliness check"], "Kalite",
  ["Gıda ürünleri temizlenmemiş kasaya yükleniyor; müşteri denetiminde uygunsuzluk çıktı.", "Food products are loaded into unclean truck beds, flagged at a customer audit."],
  ["Yükleme öncesi kasa temizlik kontrolü ve kayıt.", "Check and record truck bed cleanliness before loading."],
  ["Denetim uygunsuzluğu kapanır", "Audit finding closed"],
  { kind: "soft", type: "Kalite", before: ["Denetimde 3 uygunsuzluk", "3 audit findings"], after: ["Uygunsuzluk yok", "No findings"], note: ["İki müşteri denetimi sonucu karşılaştırıldı.", "Two customer audit results compared."] },
  [KONTROL, ["Kontrol formu", "Check form"], EGITIM]);
x("Nakliye", ["Hafta sonu teslimatların gruplanması", "Grouping weekend deliveries"], "Maliyet",
  ["Cumartesi teslimatları farklı bölgelere tek tek gidiyor.", "Saturday deliveries go one by one to different regions."],
  ["Cumartesi teslimatı bölge bazında iki günde bir yapılsın.", "Run Saturday deliveries by region on alternating weeks."],
  ["Hafta sonu sefer sayısı düşer", "Fewer weekend trips"],
  { kind: "material", before: 18, after: 10, price: 2800, unit: ["sefer", "trips"] },
  [["Bölge planı", "Region plan"], ["Müşteri temsilcilerine bilgi ver", "Brief the account managers"], OLCUM]);
x("Nakliye", ["Taşeron nakliye faturalarının sefer kaydıyla karşılaştırılması", "Checking carrier invoices against trip records"], "Maliyet",
  ["Taşeron faturası elle kontrol ediliyor; yapılmamış sefer faturalanabiliyor.", "Carrier invoices are checked by hand and trips that never happened get billed."],
  ["Fatura satırları araç takip kaydıyla otomatik karşılaştırılsın.", "Match invoice lines automatically against tracking records."],
  ["Hatalı fatura ödemesi önlenir", "No more paying for wrong invoice lines"],
  { kind: "error", before: 6, after: 1, cost: 2800 },
  [["Veri eşleştirme", "Data matching", "IT"], ["Haftalık rapor", "Weekly report"], OLCUM]);

// ---------------- Montaj Hattı ----------------
x("Montaj Hattı", ["Hata önleyici (poka-yoke) aparat", "A mistake-proofing (poka-yoke) fixture"], "Kalite",
  ["Kapak ters takılabiliyor; ayda 20 ürün yeniden işleniyor.", "The cover can be fitted upside down and 20 units a month are reworked."],
  ["Kapak yalnız doğru yönde oturacak şekilde aparat.", "A fixture that lets the cover fit only the right way."],
  ["Ters montaj biter", "No more reversed covers"],
  { kind: "error", before: 20, after: 0, cost: 400 },
  [["Aparat tasarımı", "Fixture design"], ["Aparat imalatı", "Make the fixture", "Teknik İşler"], OLCUM]);
x("Montaj Hattı", ["İstasyon başına görsel iş talimatı", "Visual work instructions per station"], "Kalite",
  ["Yazılı talimat uzun; yeni operatör ilk hafta sık hata yapıyor.", "Written instructions are long and new operators make many errors in their first week."],
  ["Her istasyona fotoğraflı, tek sayfalık iş talimatı.", "A one-page photo instruction at every station."],
  ["Yeni operatör hatası azalır", "Fewer errors by new operators"],
  { kind: "error", before: 16, after: 5, cost: 600 },
  [KART, ["Talimat panosu", "Instruction board", "Teknik İşler"], EGITIM]);
x("Montaj Hattı", ["Parça kutularının operatöre doğru eğimli rafı", "Tilted racks for parts bins"], "Ergonomi",
  ["Parça kutuları düz rafta; operatör uzanarak parça alıyor.", "Parts bins sit on flat shelves and operators overreach for parts."],
  ["Kutular operatöre doğru eğimli akışlı rafa alınsın.", "Put bins on gravity racks tilted towards the operator."],
  ["Uzanma mesafesi kısalır", "Shorter reach"],
  { kind: "soft", type: "Ergonomi", before: ["Uzanma 65 cm", "65 cm reach"], after: ["Uzanma 35 cm", "35 cm reach"], note: ["Üç istasyonda ölçüldü.", "Measured at three stations."] },
  [["Raf temini", "Source the racks", "Satın Alma"], ["Raf montajı", "Fit the racks", "Teknik İşler"], OLCUM]);
x("Montaj Hattı", ["Hat duruşlarının nedenle kaydedilmesi", "Logging line stoppages with a cause"], "Verimlilik",
  ["Duruşlar tahtaya yazılıyor; ay sonunda hangi neden ne kadar sürdü bilinmiyor.", "Stoppages are written on a whiteboard and nobody knows the totals by cause at month end."],
  ["Hat sonundaki tablete duruş başlangıç, bitiş ve neden girişi.", "Record start, end and cause of stoppages on a tablet at the line end."],
  ["En büyük duruş nedeni hedeflenir", "Biggest stoppage cause targeted"],
  { kind: "time", before: 70, after: 45 },
  [["Duruş kayıt ekranı", "Stoppage entry screen", "IT"], ["Tablet temini", "Source a tablet", "Satın Alma"], EGITIM]);
x("Montaj Hattı", ["Tork aletlerinin kalibrasyon etiketi", "Calibration tags on torque tools"], "Kalite",
  ["Hangi tork aletinin kalibrasyonu geçmiş, bakmadan bilinmiyor.", "You cannot tell which torque tool is out of calibration without checking."],
  ["Her alete son ve sonraki kalibrasyon tarihini gösteren renkli etiket.", "A coloured tag on each tool showing the last and next calibration date."],
  ["Süresi geçmiş aletle çalışma biter", "No work with out-of-date tools"],
  { kind: "soft", type: "Kalite", before: ["Denetimde 4 süresi geçmiş alet", "4 out-of-date tools at audit"], after: ["Süresi geçmiş alet yok", "No out-of-date tools"], note: ["İç denetim sonuçları karşılaştırıldı.", "Internal audit results compared."] },
  [["Etiket baskısı", "Print the tags", "Satın Alma"], ["Alet listesi", "Tool list"], OLCUM]);
x("Montaj Hattı", ["Model değişim süresinin kısaltılması (SMED)", "Shorter model changeovers (SMED)"], "Verimlilik",
  ["Model değişimi 50 dakika sürüyor; hazırlıklar hat durduktan sonra yapılıyor.", "A changeover takes 50 minutes because preparation starts after the line stops."],
  ["Hazırlıklar hat çalışırken yapılsın, aparatlar hızlı bağlantılı olsun.", "Prepare while the line runs and use quick-release fixtures."],
  ["Değişim süresi kısalır", "Shorter changeovers"],
  { kind: "time", before: 50, after: 20 },
  [["Zaman etüdü", "Time study"], ["Hızlı bağlantı aparatı", "Quick-release fixtures", "Teknik İşler"], KART]);
x("Montaj Hattı", ["Hurda parçaların ayrı kutuda toplanması", "Collecting scrap parts in a separate bin"], "Maliyet",
  ["Hurda parçalar çöpe karışıyor; hangi parçadan ne kadar hurda çıktığı bilinmiyor.", "Scrap parts go into general waste, so nobody knows how much of each part is scrapped."],
  ["Her istasyonda kırmızı hurda kutusu, vardiya sonu sayım.", "A red scrap bin at each station, counted at shift end."],
  ["Hurda nedenleri görünür olur, hurda azalır", "Scrap causes become visible and scrap falls"],
  { kind: "material", before: 900, after: 600, price: 35, unit: ["parça", "parts"] },
  [["Hurda kutusu temini", "Source scrap bins", "Satın Alma"], ["Hurda kayıt formu", "Scrap log form"], OLCUM]);
x("Montaj Hattı", ["Basınçlı hava tabancalarının susturucusu", "Silencers on air guns"], "İş güvenliği",
  ["Hava tabancaları 92 dB gürültü yapıyor.", "Air guns produce 92 dB of noise."],
  ["Tabancalara susturucu uç takılsın.", "Fit silencing nozzles to the air guns."],
  ["Gürültü maruziyeti düşer", "Lower noise exposure"],
  { kind: "soft", type: "İş güvenliği", before: ["92 dB", "92 dB"], after: ["81 dB", "81 dB"], note: ["Ses ölçerle istasyonlarda ölçüldü.", "Measured at the stations with a sound meter."] },
  [["Susturucu temini", "Source silencers", "Satın Alma"], ["Gürültü ölçümü", "Noise measurement"], OLCUM]);
x("Montaj Hattı", ["Vardiya devrinde açık işlerin tahtası", "Open-issues board at shift handover"], "Verimlilik",
  ["Gece vardiyasının yarım bıraktığı ayar sabah fark ediliyor; hat geç başlıyor.", "Adjustments left unfinished by the night shift are only noticed in the morning, delaying start-up."],
  ["Hat başında vardiya devir tahtası ve 5 dakikalık devir toplantısı.", "A handover board at the line start and a 5-minute handover meeting."],
  ["Vardiya başı gecikmesi azalır", "Faster start-up after handover"],
  { kind: "time", before: 25, after: 8 },
  [["Devir tahtası", "Handover board", "Teknik İşler"], ["Vardiya başı rutini", "Shift-start routine"], OLCUM]);
x("Montaj Hattı", ["Son kontrolde ışıklı kutu", "Light box at final inspection"], "Kalite",
  ["Çizik ve leke son kontrolde ışık yetersiz olduğu için kaçıyor.", "Scratches and stains slip through final inspection because the lighting is poor."],
  ["Son kontrol istasyonuna standart ışıklı kontrol kutusu.", "A standard light box at the final inspection station."],
  ["Müşteriye kozmetik hatalı ürün azalır", "Fewer cosmetic defects reaching customers"],
  { kind: "error", before: 12, after: 3, cost: 900 },
  [["Işıklı kutu temini", "Source a light box", "Satın Alma"], KART, OLCUM]);

// ---------------- Kalite Kontrol ----------------
x("Kalite Kontrol", ["Müşteri şikâyetlerinin 8D ile kapatılması", "Closing customer complaints with 8D"], "Kalite",
  ["Şikâyetler tek satır cevapla kapanıyor; aynı şikâyet tekrar geliyor.", "Complaints are closed with a one-line reply and the same complaint comes back."],
  ["Tekrarlayan şikâyetlerde 8D raporu zorunlu olsun.", "Require an 8D report for repeat complaints."],
  ["Tekrarlayan şikâyet azalır", "Fewer repeat complaints"],
  { kind: "error", before: 9, after: 3, cost: 2500 },
  [["8D şablonu", "8D template"], EGITIM, OLCUM]);
x("Kalite Kontrol", ["Numune saklama alanının düzenlenmesi", "Organising the sample storage area"], "Verimlilik",
  ["Saklanan numuneler karışık; bir numuneyi bulmak 30 dakika sürüyor.", "Retained samples are mixed up and finding one takes 30 minutes."],
  ["Numuneler parti numarasına göre etiketli kutularda, raf adresiyle saklansın.", "Keep samples in labelled boxes by batch with a shelf address."],
  ["Numune bulma süresi kısalır", "Faster to find a sample"],
  { kind: "time", before: 30, after: 5 },
  [["Raf adres planı", "Shelf address plan"], ["Kutu temini", "Source boxes", "Satın Alma"], OLCUM]);
x("Kalite Kontrol", ["Kontrol sonuçlarının kâğıttan tablete taşınması", "Moving inspection results from paper to tablet"], "Verimlilik",
  ["Kontrol sonuçları kâğıda yazılıp akşam sisteme giriliyor.", "Results are written on paper and keyed into the system in the evening."],
  ["Kontrolör sonucu tablete girsin, sapma anında uyarı versin.", "Inspectors enter results on a tablet that flags deviations immediately."],
  ["Çift giriş ve gecikme kalkar", "No double entry or delay"],
  { kind: "time", before: 45, after: 10 },
  [["Tablet temini", "Source a tablet", "Satın Alma"], ["Kayıt ekranını güncelle", "Update the entry screen", "IT"], EGITIM]);
x("Kalite Kontrol", ["Tedarikçi denetim takviminin oluşturulması", "A supplier audit calendar"], "Kalite",
  ["Tedarikçi denetimi sorun çıkınca yapılıyor.", "Supplier audits only happen after problems occur."],
  ["Risk sınıfına göre yıllık denetim takvimi.", "A yearly audit calendar by risk class."],
  ["Tedarikçi kaynaklı hata azalır", "Fewer supplier-caused defects"],
  { kind: "error", before: 15, after: 8, cost: 1200 },
  [["Tedarikçi risk listesi", "Supplier risk list"], ["Denetim takvimi", "Audit calendar"], OLCUM]);
x("Kalite Kontrol", ["Uygun olmayan ürün etiketinin standartlaşması", "Standard nonconforming product tags"], "Kalite",
  ["Uygun olmayan ürünler farklı renk kâğıtlarla işaretleniyor; bazıları sevk ediliyor.", "Nonconforming products are marked with different coloured papers and some get shipped."],
  ["Tek tip kırmızı etiket ve sistemde bloke kaydı.", "A single red tag and a block in the system."],
  ["Uygun olmayan ürün sevki biter", "No nonconforming product shipped"],
  { kind: "error", before: 5, after: 0, cost: 3000 },
  [["Etiket baskısı", "Print the tags", "Satın Alma"], ["Bloke kaydı", "Block record", "IT"], EGITIM]);
x("Kalite Kontrol", ["Ölçüm sistemleri analizinin yapılması", "Measurement system analysis"], "Kalite",
  ["Aynı parçayı iki kontrolör farklı ölçüyor.", "Two inspectors measure the same part differently."],
  ["Kritik ölçümlerde tekrarlanabilirlik çalışması ve ölçüm talimatı.", "A repeatability study and measurement instruction for critical dimensions."],
  ["Ölçüm güvenilir olur", "Reliable measurements"],
  { kind: "soft", type: "Kalite", before: ["Ölçüm değişkenliği %32", "32% measurement variation"], after: ["Ölçüm değişkenliği %9", "9% measurement variation"], note: ["Gage R&R çalışması tekrarlandı.", "The gage R&R study was repeated."] },
  [["Gage R&R çalışması", "Gage R&R study"], ["Ölçüm talimatı", "Measurement instruction"], EGITIM]);
x("Kalite Kontrol", ["Kontrol masasına büyüteçli lamba", "A magnifier lamp at the inspection bench"], "Ergonomi",
  ["Küçük parçalar çıplak gözle kontrol ediliyor; kontrolörler göz yorgunluğu bildiriyor.", "Small parts are inspected by eye and inspectors report eye strain."],
  ["Kontrol masalarına büyüteçli LED lamba.", "LED magnifier lamps on the inspection benches."],
  ["Göz yorgunluğu ve kaçan hata azalır", "Less eye strain and fewer missed defects"],
  { kind: "soft", type: "Ergonomi", before: ["Vardiya sonu 6 kişi göz yorgunluğu bildiriyor", "6 people report eye strain at shift end"], after: ["1 kişi", "1 person"], note: ["Kısa anketle iki hafta arayla soruldu.", "Asked in a short survey two weeks apart."] },
  [["Lamba temini", "Source lamps", "Satın Alma"], PILOT, OLCUM]);
x("Kalite Kontrol", ["Giriş kontrol sonucunun tedarikçiye otomatik gitmesi", "Sending incoming inspection results to suppliers"], "Kalite",
  ["Red edilen partiler tedarikçiye telefonla bildiriliyor.", "Rejected batches are reported to suppliers by phone."],
  ["Red kararı verilince tedarikçiye fotoğraflı rapor e-postayla gitsin.", "Email a report with photos to the supplier when a batch is rejected."],
  ["Tedarikçi düzeltici faaliyeti hızlanır", "Faster supplier corrective action"],
  { kind: "time", before: 30, after: 8 },
  [["Red raporu e-postası", "Rejection report email", "IT"], ["Tedarikçilere duyuru", "Notice to suppliers"], OLCUM]);
x("Kalite Kontrol", ["İlk ürün onayının hat başında yapılması", "First-piece approval at the line"], "Kalite",
  ["İlk ürün laboratuvara götürülüyor; onay beklerken hat 20 dakika duruyor.", "The first piece is taken to the lab and the line stops 20 minutes waiting for approval."],
  ["Hat başına ilk ürün kontrol istasyonu ve kontrol listesi.", "A first-piece station and checklist at the line."],
  ["Onay bekleme duruşu kalkar", "No more stops waiting for approval"],
  { kind: "time", before: 20, after: 5 },
  [KONTROL, ["İstasyon kurulumu", "Set up the station", "Teknik İşler"], EGITIM]);
x("Kalite Kontrol", ["Laboratuvar cihazlarının paylaşımlı rezervasyonu", "Shared booking for lab equipment"], "Verimlilik",
  ["Tek nem ölçer için kontrolörler sıra bekliyor.", "Inspectors queue for the only moisture analyser."],
  ["Cihaz kullanım takvimi ve ikinci cihaz alımı.", "A booking calendar and a second analyser."],
  ["Cihaz bekleme süresi azalır", "Less waiting for equipment"],
  { kind: "time", before: 35, after: 10 },
  [["Cihaz teklifi", "Quote for the device", "Satın Alma"], ["Kullanım takvimi", "Booking calendar"], OLCUM]);
x("Kalite Kontrol", ["Hata Pareto'sunun haftalık paylaşılması", "Weekly defect Pareto"], "Kalite",
  ["Hata verisi toplanıyor ama kimse görmüyor.", "Defect data is collected but nobody sees it."],
  ["Her pazartesi ilk 5 hata türü panoda ve toplantıda.", "Show the top 5 defect types on the board and at the Monday meeting."],
  ["En sık hatalar hedeflenir", "Most frequent defects targeted"],
  { kind: "error", before: 60, after: 40, cost: 300 },
  [RAPOR, ["Pano düzeni", "Board layout"], OLCUM]);

// ---------------- Bakım ----------------
x("Bakım", ["Arıza bildiriminin telefondan alınması", "Reporting breakdowns from a phone"], "Verimlilik",
  ["Arıza bakım ofisine yürünerek bildiriliyor; teknisyen geç haberdar oluyor.", "Breakdowns are reported by walking to the maintenance office, so technicians hear late."],
  ["Makine üzerindeki karekodla telefondan arıza bildirimi.", "Report a breakdown from a phone by scanning the QR code on the machine."],
  ["Arızaya müdahale süresi kısalır", "Faster response to breakdowns"],
  { kind: "time", before: 30, after: 10 },
  [["Karekod etiketleri", "QR code labels"], ["Bildirim formu", "Report form", "IT"], EGITIM]);
x("Bakım", ["Konveyör rulmanlarının titreşim ölçümü", "Vibration checks on conveyor bearings"], "Verimlilik",
  ["Rulmanlar dağılınca değişiyor; konveyör yarım gün duruyor.", "Bearings are only replaced after they fail, stopping the conveyor for half a day."],
  ["Aylık titreşim ölçümü, eşik aşılınca planlı değişim.", "Monthly vibration checks and planned replacement above a threshold."],
  ["Plansız konveyör duruşu azalır", "Fewer unplanned conveyor stops"],
  { kind: "time", before: 40, after: 12 },
  [["Titreşim ölçer temini", "Source a vibration meter", "Satın Alma"], ["Ölçüm planı", "Measurement plan"], OLCUM]);
x("Bakım", ["Yağlama noktalarının renk kodlaması", "Colour-coding lubrication points"], "Kalite",
  ["Yanlış yağ kullanılıyor; iki redüktör bu yüzden arızalandı.", "The wrong oil is used and two gearboxes failed because of it."],
  ["Yağlama noktası ve yağdanlık aynı renkle işaretlensin.", "Mark each lubrication point and its oil can with the same colour."],
  ["Yanlış yağ kullanımı biter", "No more wrong oil"],
  { kind: "error", before: 2, after: 0, cost: 9000 },
  [["Renk kodu tablosu", "Colour code table"], ["İşaretleme", "Marking", "Teknik İşler"], EGITIM]);
x("Bakım", ["Forklift akülerinin şarj kuralı", "A charging rule for forklift batteries"], "Maliyet",
  ["Aküler yarı doluyken şarja takılıyor; akü ömrü kısalıyor.", "Batteries are put on charge half full, shortening their life."],
  ["Akü %30'un altına inince şarj, tam dolmadan çıkarılmaması.", "Charge below 30% and do not unplug before full."],
  ["Akü ömrü uzar", "Longer battery life"],
  { kind: "material", before: 0.5, after: 0.25, price: 42000, unit: ["akü değişimi", "battery replacements"] },
  [["Şarj talimatı", "Charging instruction"], ["Şarj göstergesi temini", "Source charge indicators", "Satın Alma"], EGITIM]);
x("Bakım", ["Bakım atölyesinde gölge pano", "Shadow board in the maintenance workshop"], "Verimlilik",
  ["Teknisyen alet aramaya günde 30 dakika harcıyor.", "Technicians spend 30 minutes a day looking for tools."],
  ["Aletlerin silueti çizili gölge pano.", "A shadow board with an outline for every tool."],
  ["Alet arama süresi kısalır", "Less time looking for tools"],
  { kind: "time", before: 30, after: 5 },
  [["Pano imalatı", "Make the board", "Teknik İşler"], ["5S denetimi", "5S audit"], OLCUM]);
x("Bakım", ["Planlı bakımın hafta sonuna alınması", "Moving planned maintenance to weekends"], "Verimlilik",
  ["Planlı bakım hafta içi yapılıyor; hat 3 saat duruyor.", "Planned maintenance happens on weekdays and stops the line for 3 hours."],
  ["Uzun bakımlar cumartesi vardiyasına planlansın.", "Schedule long maintenance jobs for the Saturday shift."],
  ["Üretim kaybı azalır", "Less lost production"],
  { kind: "time", before: 60, after: 15 },
  [["Bakım takvimi", "Maintenance calendar"], ["Vardiya planı", "Shift plan"], OLCUM]);
x("Bakım", ["Kaçak akım rölelerinin aylık testi", "Monthly testing of residual current devices"], "İş güvenliği",
  ["Panolardaki kaçak akım röleleri hiç test edilmemiş.", "Residual current devices in the panels have never been tested."],
  ["Aylık test ve test kaydı.", "Monthly testing with a log."],
  ["Elektrik çarpması riski azalır", "Lower risk of electric shock"],
  { kind: "soft", type: "İş güvenliği", before: ["24 röleden 3'ü çalışmıyor", "3 of 24 devices not working"], after: ["Tümü çalışıyor", "All working"], note: ["İlk test ve değişim sonrası test karşılaştırıldı.", "First test compared with the test after replacement."] },
  [KONTROL, ["Röle değişimi", "Replace the devices", "Teknik İşler"], OLCUM]);
x("Bakım", ["Isıl kamerayla pano taraması", "Thermal camera checks of electrical panels"], "İş güvenliği",
  ["Gevşek bağlantı ısınması ancak yangın çıkınca fark ediliyor.", "Loose connections overheating are only noticed when they catch fire."],
  ["Üç ayda bir ısıl kamerayla pano taraması.", "A thermal scan of panels every three months."],
  ["Yangın riski azalır", "Lower fire risk"],
  { kind: "soft", type: "İş güvenliği", before: ["İlk taramada 7 sıcak nokta", "7 hot spots at first scan"], after: ["Sıcak nokta yok", "No hot spots"], note: ["Düzeltme sonrası tarama tekrarlandı.", "The scan was repeated after repairs."] },
  [["Isıl kamera kiralama", "Rent a thermal camera", "Satın Alma"], ["Tarama planı", "Scan plan"], OLCUM]);
x("Bakım", ["Arıza kayıtlarında kök neden alanı", "A root cause field in breakdown records"], "Kalite",
  ["Arıza kaydı 'tamir edildi' diye kapanıyor; aynı arıza tekrar ediyor.", "Breakdown records close as 'repaired' and the same failure repeats."],
  ["Kapanışta kök neden ve önleyici faaliyet zorunlu olsun.", "Require a root cause and preventive action at closure."],
  ["Tekrarlayan arıza azalır", "Fewer repeat failures"],
  { kind: "error", before: 18, after: 8, cost: 1500 },
  [["Kayıt ekranını güncelle", "Update the entry screen", "IT"], EGITIM, OLCUM]);
x("Bakım", ["Kompresör çalışma basıncının düşürülmesi", "Lowering compressor pressure"], "Çevre",
  ["Kompresör 8 bar çalışıyor, hatta 6 bar yetiyor.", "The compressor runs at 8 bar while 6 bar is enough for the line."],
  ["Basınç 6,5 bara ayarlansın, uç noktalarda basınç izlensin.", "Set pressure to 6.5 bar and monitor it at the end points."],
  ["Elektrik tüketimi düşer", "Lower electricity use"],
  { kind: "material", before: 21000, after: 18500, price: 4, unit: ["kWh", "kWh"] },
  [["Basınç ayarı", "Pressure setting", "Teknik İşler"], ["Basınç izleme", "Pressure monitoring"], OLCUM]);

// ---------------- Satın Alma ----------------
x("Satın Alma", ["Sarf malzemelerinde yıllık çerçeve anlaşma", "Annual framework agreements for consumables"], "Maliyet",
  ["Eldiven, bant gibi sarf malzemeleri her ay ayrı teklifle alınıyor.", "Consumables such as gloves and tape are bought with separate quotes every month."],
  ["En çok alınan 20 kalem için yıllık fiyatlı çerçeve anlaşma.", "Annual fixed-price agreements for the 20 most-bought items."],
  ["Birim fiyat ve teklif işi azalır", "Lower unit prices and less quoting work"],
  { kind: "material", before: 100, after: 88, price: 1100, unit: ["birim sepet", "basket units"] },
  [["Kalem listesi", "Item list"], TEDARIKCI, ["Sözleşme onayı", "Contract approval"]]);
x("Satın Alma", ["Satın alma talebinde ihtiyaç tarihinin zorunlu olması", "Mandatory need date on purchase requests"], "Verimlilik",
  ["Tüm talepler 'acil' geliyor; gerçek acil olan ayırt edilemiyor.", "Every request is marked urgent, so real urgency cannot be told apart."],
  ["Talep formunda ihtiyaç tarihi zorunlu, 'acil' seçeneği kaldırılsın.", "Require a need date on the request form and drop the urgent tick box."],
  ["Gerçek acil talepler öne çıkar", "Real urgent requests stand out"],
  { kind: "time", before: 40, after: 20 },
  [["Talep formunu güncelle", "Update the request form", "IT"], ["Bölümlere duyuru", "Notice to departments"], OLCUM]);
x("Satın Alma", ["Tedarikçi teslim süresinin sisteme girilmesi", "Recording supplier lead times in the system"], "Verimlilik",
  ["Teslim süreleri satın almacının hafızasında; izinde olduğunda sipariş geç veriliyor.", "Lead times live in the buyer's head, so orders go out late when they are on leave."],
  ["Her kalemin tedarikçi teslim süresi sistemde, sipariş önerisi buna göre.", "Store each item's lead time and base order suggestions on it."],
  ["Geç sipariş azalır", "Fewer late orders"],
  { kind: "error", before: 10, after: 3, cost: 2000 },
  [["Teslim süresi listesi", "Lead time list"], ["Sipariş önerisi kuralı", "Order suggestion rule", "IT"], OLCUM]);
x("Satın Alma", ["Fatura-sipariş-kabul üçlü eşleştirmesi", "Three-way match of invoice, order and receipt"], "Kalite",
  ["Faturalar sipariş ve kabulle elle karşılaştırılıyor; fazla ödeme oluyor.", "Invoices are checked by hand against orders and receipts, leading to overpayments."],
  ["Sistem üçünü otomatik eşleştirsin, fark varsa onaya düşsün.", "Let the system match the three and route differences for approval."],
  ["Hatalı ödeme önlenir", "No more wrong payments"],
  { kind: "error", before: 8, after: 1, cost: 3200 },
  [["Eşleştirme kuralı", "Matching rule", "IT"], ["Muhasebe ile görüşme", "Meeting with accounting"], OLCUM]);
x("Satın Alma", ["Ambalaj kolisinde gramaj optimizasyonu", "Optimising carton board weight"], "Maliyet",
  ["Tüm ürünler için aynı kalın koli kullanılıyor.", "The same heavy carton is used for every product."],
  ["Hafif ürünler için düşük gramajlı koli onaylansın.", "Approve a lighter board for light products."],
  ["Koli maliyeti düşer", "Lower carton cost"],
  { kind: "material", before: 3200, after: 2500, price: 18, unit: ["kg koli kartonu", "kg of carton board"] },
  [["Numune onayı", "Sample approval"], ["Düşme testi", "Drop test"], OLCUM]);
x("Satın Alma", ["Yedek parça stoklarının ortak havuzu", "A shared spare parts pool"], "Maliyet",
  ["Her depo aynı yedek parçayı ayrı stokluyor.", "Each warehouse stocks the same spare parts separately."],
  ["Pahalı ve az kullanılan parçalar tek depoda, diğerlerine 24 saatte gönderim.", "Keep expensive, rarely used parts in one site and send them to others within 24 hours."],
  ["Bağlı stok değeri düşer", "Less capital tied up in stock"],
  { kind: "material", before: 40, after: 25, price: 6500, unit: ["parça", "parts"] },
  [["Kritik parça listesi", "Critical parts list"], ["Depolar arası transfer kuralı", "Inter-site transfer rule", "IT"], OLCUM]);
x("Satın Alma", ["Teklif karşılaştırma tablosunun standartlaşması", "A standard quote comparison sheet"], "Verimlilik",
  ["Her satın almacı teklifleri farklı tabloda karşılaştırıyor; onaycı tekrar soruyor.", "Each buyer compares quotes in their own sheet and approvers keep asking questions."],
  ["Fiyat, teslim, ödeme vadesi ve kaliteyi içeren tek şablon.", "One template covering price, delivery, payment terms and quality."],
  ["Onay süresi kısalır", "Faster approvals"],
  { kind: "time", before: 30, after: 12 },
  [["Şablon", "Template"], EGITIM, OLCUM]);
x("Satın Alma", ["Kırtasiye siparişlerinin ayda bire indirilmesi", "Monthly consolidated stationery orders"], "Maliyet",
  ["Kırtasiye her hafta küçük siparişlerle alınıyor; kargo ücreti ödeniyor.", "Stationery is bought weekly in small orders and shipping is paid each time."],
  ["Bölüm talepleri ayın ilk haftası toplansın, tek sipariş verilsin.", "Collect department requests in the first week and place one order."],
  ["Kargo ve işlem maliyeti düşer", "Lower shipping and handling cost"],
  { kind: "material", before: 4, after: 1, price: 250, unit: ["kırtasiye siparişi", "stationery orders"] },
  [["Bölümlere duyuru", "Notice to departments"], ["Talep takvimi", "Request calendar"], OLCUM]);
x("Satın Alma", ["Yerli tedarikçi alternatifinin araştırılması", "Looking for a local supplier"], "Maliyet",
  ["Etiket rulosu yurt dışından 6 haftada geliyor; ayda iki kez etiket bitip sevkiyat duruyor.", "Label rolls take 6 weeks from abroad and twice a month shipping stops when they run out."],
  ["Yerli tedarikçi numunesi ve deneme siparişi.", "Samples and a trial order from a local supplier."],
  ["Etiket bittiği için duran sevkiyat kalkar", "No more shipping stops for lack of labels"],
  { kind: "error", before: 2, after: 0, cost: 6000 },
  [TEDARIKCI, ["Numune onayı", "Sample approval"], ["Deneme siparişi", "Trial order"]]);
x("Satın Alma", ["İş elbisesi bedenlerinin önceden toplanması", "Collecting workwear sizes in advance"], "Verimlilik",
  ["İş elbisesi tek bedenden toplu alınıyor; değişim için ikinci sipariş gerekiyor.", "Workwear is bought in bulk in standard sizes and exchanges need a second order."],
  ["Sipariş öncesi bölümlerden beden listesi alınsın.", "Collect size lists from departments before ordering."],
  ["Değişim siparişi biter", "No exchange orders"],
  { kind: "error", before: 40, after: 5, cost: 120 },
  [["Beden formu", "Size form"], ["Bölümlere duyuru", "Notice to departments"], OLCUM]);
x("Satın Alma", ["Tedarikçi portalından sipariş onayı", "Order confirmations through a supplier portal"], "Verimlilik",
  ["Sipariş onayı e-postayla bekleniyor; hangi siparişin onaylandığı takip edilemiyor.", "Order confirmations arrive by email and nobody can track which orders are confirmed."],
  ["Tedarikçi siparişi portaldan onaylasın, teslim tarihini girsin.", "Let suppliers confirm orders and enter delivery dates in a portal."],
  ["Onaysız sipariş görünür olur", "Unconfirmed orders become visible"],
  { kind: "time", before: 35, after: 10 },
  [["Portal kurulumu", "Set up the portal", "IT"], ["Tedarikçilere duyuru", "Notice to suppliers"], OLCUM]);

export const EK: Record<string, Entry[]> = {};
export const EK_EN: Record<string, string> = {};
export const EK_DESTEK: Record<string, Birim> = {};
for (const k of kayitlar) {
  (EK[k.op] ||= []).push(k.entry);
  Object.assign(EK_EN, k.en);
  Object.assign(EK_DESTEK, k.destek);
}
