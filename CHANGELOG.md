# Sürüm notları · Changelog

Sürüm numarası `ANA.ARA.YAMA` biçimindedir: yama yalnız düzeltme, ara yeni özellik, ana veri ya da kurulum biçiminde uyumsuz değişiklik demektir. Her sürüm GitHub Releases'te kurulum paketleriyle yayınlanır; yükseltme adımları [kurulum/KURULUM.md](kurulum/KURULUM.md) → "Güncelleme" bölümündedir.

Versions follow `MAJOR.MINOR.PATCH`. Every version is published on GitHub Releases with install packages; upgrade steps are in [kurulum/KURULUM.md](kurulum/KURULUM.md) → "Updating".

## [Yayınlanmadı]

### Değişti
- **Kendi kendisinin yöneticisi görünen kişi uyarıyla gösterilir:** eski dosya aktarımından kalmış olabilir. Kullanıcılar ekranında adı ve düzeltme yolu yazar; onay akışı bu yüzden durmaz. / Users set as their own manager are listed on the Users page with how to fix it.
- **Ön değerlendiricinin listesi:** karar verdiği öneri listesinden çıkar; kendi önerilerini ve ona iş düşenleri görür. Öneri geri gelirse yine görünür. Öteki rollerde değişiklik yok. / Pre-reviewers no longer see proposals they have already decided on, only their own and those waiting for them.

### Düzeltildi
- **Başka hesapla girilen tarayıcıda öneri yanlış kişinin adına açılmaz:** bir sekmede başka hesapla girilince açık kalan öteki sekme eski adı gösteriyor, oradan gönderilen öneri yeni kişinin adına kaydediliyordu. Artık hiçbir şey kaydedilmez; sekme bunu söyler, yazılan ekranda kalır. / A tab left open after someone signs in with another account no longer saves under the new person's name.
- **Kayıt sürerken basılan "Uygula" kaybolmaz:** Tanımlar'da başka bir kayıt sürerken basılan "Uygula" hiç gönderilmiyor, ekran da bunu söylemiyordu. Artık sırasını bekler. / Pressing Apply while another setting is being saved is no longer dropped.
- **Tanımlar'da iki sekme birbirinin eklediğini silmez:** kayıt beklerken ya da yazarken öteki sekmede eklenen departman, lokasyon ya da kampanya siliniyordu. Listeler birleşir; "Uygula" bekleyen bölüm bu sırada değiştiyse gönderilmez, ekran bunu söyler ve yazılan durur. Kaydedilemeyen madde de ekrandan silinmez; "Yeniden dene" onu gönderir. / Settings edited in two tabs no longer delete each other's additions; a waiting Apply is held back and explained.
- **Yenilenen listeye basılan "ekle" kimsenin maddesini silmez:** öteki sekmenin eklediği ekrana gelirken basılan düğme, çok kısa bir aralıkta onu sunucudan da siliyor ya da kişinin yeni satırını düşürüyordu. / Adding a row in the instant another tab's change arrives no longer drops either entry.
- **Ötekinin değiştirdiği sıra geri alınmaz:** Tanımlar'da adı henüz yazılmamış satır varken başka bir sekmede değişen sıra, satır kaydedilince eski hâline dönüyordu. / A new order set in another tab is kept while you are still naming a new row.
- **Çıkanın bekleyen kaydı sonra girenin adına yazılmaz:** kayıt yoldayken çıkılıp aynı sekmede başkası girince yeniden deneme onun hesabıyla gidiyordu. Çıkışta bekleyenler bırakılır. / A pending save is dropped on sign-out instead of being retried under the next person's account.
- **Yeni kampanya bir kez kaydedilir:** eklenen kampanya, Tanımlar açık kaldıkça durmadan yeniden kaydedilebiliyor ve öteki kayıtları geciktiriyordu. / A new campaign is saved once instead of repeatedly.
- **İngilizce ekranda formlar kaydediyor:** İngilizce arayüzde öneri gönderme, ret, düzeltme, yönlendirme, kazanç ve tanım formları "listeden seçin" hatası veriyordu; alan süzgeçleri de boş dönüyordu. Ekranda İngilizcesi görünür, kayda Türkçe kodu gider. / Forms and filters work in the English interface; the screen shows English while the record keeps its code.
- **İnen raporda para birimi doğru:** para birimi lira değilse ekran doğru, Excel dosyasının başlıkları "₺" yazıyordu. Tutarlar etkilenmedi, yalnız başlık yanlıştı. / Exported reports now carry your own currency in the column headings; the amounts were right, only the "₺" heading was wrong.
- **Acil güvenlik riski doğru alanda:** "İş güvenliği" sınıfının adı değiştirilmiş ya da İngilizce olan kurumda acil bildirim, formda seçili duran alanla kaydediliyordu. Eski kayıtlar değişmez. / Urgent safety risks are filed under the safety class even if its name was changed or translated; existing records stay as they are.
- **İngilizce ekranda Türkçe kalan yazılar:** "Devret", "Aksiyon ekle", "Uygulama maliyeti" gibi 30 kadar metin çevrildi; eksi tutar "-$500", ödül "$5,000" yazılır; puan tablosunun varsayılanı ve yeni ödül kuralının adı arayüzün dilinde gelir. / About 30 texts that stayed Turkish in the English interface are translated, and negative and reward amounts read naturally.
- **Sorumlusu olmayan bölüme gönderilen öneri:** iletide "Ön değerlendirmeyi — yapacak" yerine ne olacağı yazar. / The message for a unit without an owner now says what happens next.
- **İngilizce ekranda açılan Türkçe dosya:** öneri aktarımında "12.500,50" sessizce 12,5005, "48.000" 48 olarak kaydediliyordu. Böyle bir tutar artık okunamadı diye satır numarasıyla söylenir. Excel'in sayı hücreleri etkilenmez. / Turkish-style amounts in a file imported with the English screen are reported instead of being misread.
- **Anonim önerinin bölümü Tanınma ekranından anlaşılmıyor:** anonim öneri departman katılımına girmez, yalnız toplamlarda sayılır. Önerenin müdürlüğü de gizlidir; sistem yöneticisinin gördüğü son e-postalar listesinde önerene giden satırın alıcısı yazmaz. / Anonymous proposals no longer reveal their department, directorate or e-mail recipient.
- **Excel'den yüklenen kişi kendi yöneticisi olamaz:** formdaki kural dosyada yoktu; böyle bir kişi kazancın iki onayını tek başına veriyordu. Daha önce böyle kaydedilmiş kişide ikinci onay başka bir yetkiliye geçer; başka yetkili yoksa akış durmaz, tek onay öneri geçmişine yazılır. / A person can no longer be set as their own manager through the user import; for existing cases the second approval goes to someone else.
- **Yenilenen sayfada basılan menü yok sayılmaz:** veriler gelmeden başka bir ekrana geçen kişi, veriler gelince önceki ekrana geri atılıyordu. / A menu choice made while the page is still loading is no longer undone.
- **Uzun kampanya adı telefonda Yeni öneri ekranını taşırmaz.** / A long campaign name no longer overflows the new-proposal screen on phones.
- **İngilizce kurulumda uzun metin bekletmez:** çok uzun öneri metni ve yorumlar çeviri sırasında sunucuyu ve ekranı yavaşlatmıyor. Çok sayıda boşluk içeren metin de ekranı bekletmiyor. / Very long texts no longer slow down translation on English installations.
- **E-posta adresi en çok 254 harf:** uzun metin e-posta alanında ve dosyadan yüklemede sunucuyu bekletmiyor. Kayıtlı kişiler eskisi gibi düzenlenir. / E-mail addresses are limited to 254 characters; very long cells no longer slow down imports. Existing users can still be edited.
- **Demo girişi:** sayfa tam yüklenmeden basılan rol düğmesi boşa gitmiyor; yüklenince giriş yapılıyor. / A role picked before the page finishes loading is no longer lost.
- **Ayrılan kişinin devri geri alınınca işler ona dönmüyor:** işler önce elle devredilip kişi sonra pasife alındıysa, devri geri almak bütün işleri giriş yapamayan kişide bırakıyordu. Artık önce hesabın aktif yapılması istenir. / Undoing a hand-over no longer returns work to a deactivated person.
- **Öneri aktarımı:** sorumlusu girilmemiş bölümdeki "Kazanç onayı" satırı satır numarasıyla söylenir (ekran "Sunucuya ulaşılamadı" diyordu). Gelecekteki durum tarihi reddedilir, bugünün tarihi sabah da kabul edilir. "0.500" artık 500 değil 0,5 okunur. / Import reports the row with the missing unit owner, rejects future status dates, accepts today's date in the morning and reads "0.500" as 0.5.
- **Rapor ve yüzdeler:** "Uygulanamadı"dan geri alınıp süren öneri eski nedeninin altında sayılmaz. 300 kişide 1 kişi "%0", 299 kişi "%100" görünmez (%0,3 · %99,7). / Reopened proposals leave the "not implemented" reason; participation shows 0% or 100% only when exact.
- **Toplu devir "Yapılamadı" ile kapanmış aksiyonu devretmez;** sonuç ekrandaki açık iş sayısıyla aynıdır. / Bulk hand-over skips actions closed as not done.
- **API denetimi:** takvimde olmayan izin ve kampanya tarihi, alanı eksik kampanya, lokasyon, eş anlam ve ödül isteği reddedilir; liste boşalmaz. / The API rejects impossible dates and incomplete settings requests.
- **İptali geri alınan önerinin kazancı kaybolmaz:** iptal edilip Puanlama aşamasına geri alınan öneri yeniden tamamlanınca onaylı kazancı raporlardan ve ödül hesabından düşüyordu. Kazanç onayı artık geçerli kalır, yalnız puan yeniden verilir. Kazanç onayına ya da daha öncesine dönen öneride onay yine baştan alınır. / Undoing a cancellation back to Scoring keeps the approved gain in reports and rewards.
- **Bu yüzden düşmüş eski kazançlar** güncellemeden sonraki ilk açılışta geri gelir; geçmiş dönem toplamları artabilir, nedeni önerinin geçmişinde yazar. Ödül kayıtları değişmez: kazanç 0 sayılarak oluşmuş ve henüz ödenmemiş ödül için öneriyi Puanlama'ya geri alıp yeniden puanlayın. / Gains lost this way are restored once on the first start; past totals may rise. Rewards are not changed: return the proposal to Scoring and score it again if the reward is unpaid.
- **Açık pencere başka sekmede yazılanı geri almaz:** ekran arka planda yenilendiği için açık kalmış pencere eski metni uyarısız yazıyordu (Düzelt, yeniden gönder, bölüm ve alan, aksiyon, kazanç, yaygınlaştırma, atama matrisi, izin, pano raporları). Dokunmadığın alan artık güncel hâliyle kalır. Aynı alan iki yerde değiştiyse şu anki değeri söylenir, yazdığın ekranda durur. Karar ve puan penceresi, öneri arada değiştiyse önce bunu söyler. / Open windows no longer overwrite changes saved elsewhere; conflicts are shown and your text stays.
- **Tanımlar'da iki kişi aynı anda çalışabilir:** aynı listeye eklenen maddeler, eş anlam satırları ve tatil günleri birleşir; uygulanmamış puan tablosu, ödül ve organizasyon taslağı silinmez. "Geri al" yalnız kendi değişikliğini geri alır. Aynı maddeyi iki kişi değiştirdiyse uyarı çıkar. / Settings edited in two places are merged, unapplied drafts are kept and undo reverts only your own change.
- **İngilizce ekranda Türkçe kalan birkaç yazı** (Tanınma'da "tamamlanan", kişi seçme kutusu, puan ölçütü başlığı) çevrildi. / A few leftover Turkish texts are translated.
- **Yeni öneri taslağı sekme başına saklanır:** ikinci sekmede yazılan öneri birincinin taslağını silmez; kapanan sekmenin taslağı sonraki açılışta geri gelir. / New proposal drafts are kept per tab.
- **Eski sekmeden kaydedilen kullanıcı formu başkasının değişikliğini silmez:** pasife alınan kişi yeniden aktif olmaz; rolü, yöneticisi ve e-postası eskiye dönmez. İki kişi aynı alanı değiştirdiyse ikincisi uyarı alır, yazdığı ekranda kalır. Direktörlük ayrı alan olarak karşılaştırılır. / A user form left open in another tab no longer undoes someone else's changes; conflicting edits are reported.
- **Görünmeyen karakterle boş bırakma:** gerekçe, başlık, yorum gibi zorunlu alanlar yalnız ekranda görünmeyen karakterlerle (sıfır genişlikli boşluk) doldurulamaz. / Required fields can no longer be filled with invisible characters only.
- **API:** gövdesi boş (`null`) istek bütün uçlarda 400 ile reddedilir; e-posta ayarı ve kayıtlı rapor uçları sunucu hatası veriyordu. / Requests with a `null` body return 400 instead of a server error.
- **Kaydedilemeyen madde Tanımlar'dan çıkınca kaybolmaz:** dönünce ekranda durur, kaydedilmediği yazar; "Yeniden dene"ye basılmadan gönderilmez. Sekme kapatılırken, başka ekrandayken de uyarılır. Kayıt sürerken bir madde daha yazıp çıkmak ilk maddeyi silmez. / An item that could not be saved stays in Settings after you leave and return, marked as not saved.
- **Yanıtı yolda kaybolan kayıt ikinci kez yazılmaz:** Tanımlar'da eklenen kampanya, liste maddesi, alt sınıf, puan ölçütü ya da ödül kuralı kaydedilip yanıtı gelmezse ekranda iki satır olabiliyordu; artık tek satırdır. / A new settings row whose save response is lost is no longer duplicated.
- **Çıkışta uyarı:** Tanımlar'da kaydedilmemiş madde ya da uygulanmamış taslak varken çıkış sorulur; vazgeçilince yazılan durur. Yoldaki kaydın sonucu kısa süre beklenir. / Signing out with unsaved settings now asks first.
- **İkinci hesap söylenir:** kullanıcı pasife alınınca aynı adla açık başka hesap varsa adı yazılır; kendiliğinden kapatılmaz. / Deactivating a user now names other active accounts with the same name.
- **Puan tablosu kilitlenmez:** adı değiştirilmiş bir ölçütün eski adıyla yeni ölçüt eklenince ikisi aynı kimliği alabiliyordu. Kimlikler artık ayrı üretilir, kayıtta kalmış ikizler okunurken ayrılır. / New criteria always get their own id; stored duplicates are separated on load.

## [2.7.0] - 2026-12-30

### Güncelleme notu
- **Önce yedek alın** ([KURULUM.md](kurulum/KURULUM.md) bölüm 9): `docker compose -f compose.yml exec ivme node kurulum/yedek.mjs al /veri/yedek`. Sonra `.env` → `IVME_SURUM=2.7.0` ve `docker compose -f compose.yml pull && docker compose -f compose.yml up -d`. / Back up first, then update.
- Var olan veri dönüştürülmez; ilk açılışta yalnız kaydedilen raporlar için bir tablo eklenir. 2.6.1 verisiyle denendi: öneriler ve ödüller değişmeden açıldı, yarım kalan işler yeni sürümde sürdü. / Existing data is not converted; tested with 2.6.1 data.
- **Çalışanlara haber verilecek değişiklikler:** ekip lideri Raporlar'ı artık görmez; başkası adına öneriyi yalnız ekip lideri girer; önerene ara aşamalarda e-posta gitmez; anonim öneride departman da gizlidir. / Tell your users: team leads lose Reports, only they can submit on behalf of others, fewer e-mails, anonymous proposals hide the department.

Kör testte çıkan karar ve hatalar (29 Aralık 2026). Testler: `tests/kararlar-29-aralik.test.ts`, `tests/ekran/kararlar_testi.py`, `tests/tutar.test.ts`, `tests/xlsx.test.ts`, `tests/rapor-yetkisi.test.ts`, `tests/kor-test-saha.test.ts`. / Decisions and fixes from the blind test.

### Eklendi
- **Öneri tipi:** bölüm sorumlusu kabul ederken seçer (Süreç geliştirme, Sistem, Ekipman ve düzen, Kutu dışı). Liste Tanımlar'dan değişir, raporlarda gruplanır. / Proposal type, chosen by the unit owner on approval.
- **Yanlış bölümü ya da alanı doğrudan düzeltme:** ön değerlendirici ve bölüm sorumlusu düzeltir, yönlendirme hakkı harcanmaz. / Wrong unit or area can be corrected without using a forward.
- **Müdür kazancı değiştirebilir:** gerekçe zorunlu; giren kişiye haber gider, eski tutar geçmişte kalır. / Managers can change the gain with a reason.
- **Yaygınlaştırma:** bölüm sorumlusu önerinin uygulandığı öteki bölümleri yazar; puanlayan kişi bunu ve kazancı pencerenin üstünde görür. / Roll-out units are recorded and shown while scoring.
- **Sorumlu bekleyen bölüm:** yeni bölüm sorumlusuz açılır; gelen öneri havuzda bekler, yöneticinin ana sayfasında iş olarak görünür, sorumlu atanınca kendiliğinden geçer. / New units may start without owners; proposals wait and move once owners are set.
- **Bölüm birleştirmede önizleme ve geri alma;** kullanılmayan bölüm ve destek birimi silinebilir. / Unit merge has a preview and undo; unused units can be deleted.
- **Dosyalar gerçek Excel (.xlsx):** liste, pano, rapor, bordro ve geçici şifreler. Bordroda dönem seçilir, ödenecek ve ödenen ayrı sayfadadır. / Exports are real .xlsx files.
- **Kaydedilen raporlar hesapta durur,** başka cihazdan da açılır. / Saved reports follow the account.
- **Tamamlanan öneriye fotoğraf eklenebilir.** / Photos can be added after completion.

### Değişti
- **Tanımlar 7 başlıkta toplandı:** alt bölümler tıklanınca açılır. Listeler kendiliğinden kaydedilir ve geri alınır; puan tablosu, ödül kuralı ve organizasyon değişiklikleri gösterip "Uygula" ile kaydeder, o da geri alınır. / Settings are grouped, auto-saved and undoable; scoring, rewards and organisation use Apply.
- **Kazanç penceresi:** parasal olmayan kazançta tutar, dönem ve maliyet sorulmaz. Maliyet malzeme, işçilik, yazılım/lisans ve dış hizmet olarak girilir, toplam hesaplanır. Tutarlar binlik ayırıcıyla yazılır. / Non-monetary gains ask only for a description; cost has four items with an automatic total.
- **Anonim öneride departman da gizli:** liste, detay, arşiv süzgeci, tanınma ve rapor grupları. / Anonymous proposals hide the department too.
- **Benzer öneri ilk adımda,** kısa açıklaması ve durumuyla görünür; birlikte öneren de ilk adımda seçilir. / Similar proposals appear in the first step.
- **Atama matrisi ve Kullanıcılar:** işlem düğmeleri hep görünür, telefonda satırlar kart olur; devir geçmişi ayrı sekmede. / Action buttons stay visible; rows become cards on phones.
- **Aynı ad iki kez eklenemez:** büyük/küçük harf ve boşluk farkı ayrı ad sayılmaz. / Names differing only by case or spaces are rejected.
- **"Mükerrer öneri" reddi öteki önerinin numarasını ister.** / Rejecting as duplicate requires the other proposal's number.
- **İşlemden sonra ekran tek istekle yenilenir;** önce işlem, sonra bütün durum ayrı isteniyordu. / Actions return the new state in one request.
- **Ekip lideri Raporlar'ı görmez:** menü, yönlendirici ve MCP rapor araçları kapandı. / Team leads no longer see Reports.
- **Başkası adına öneriyi yalnız ekip lideri girer,** o da yöneticisi olduğu çalışan için. Aynı departmandan arkadaş adına girilmez. / Only a team lead can submit on behalf of someone, for their own team.
- **Ortak önerenden onay istenmez:** eklenen kişiye haber gider, yer almadıysa kendini çıkarır. / Co-proposers are informed, no confirmation step.
- **Önerene daha az e-posta:** ara aşamalarda e-posta gitmez, uygulamaya alınınca gider. Alındı, revizyon, ret, hayata geçti ve ödül e-postaları sürer. / Proposers get e-mail when implementation starts, not at every stage.
- **İptalde haber:** iptal edilen öneri, gerekçesiyle önerene, birlikte önerenlere ve bölüm sorumlusuna bildirilir. / Cancelling notifies the proposers and the unit owner.
- **Bordro dönemi en çok bir ay ileri olabilir.** / The payroll period can be at most one month ahead.

### Düzeltildi
- **İşlemler daha az bekletir:** ekrandan yazılan bir yorum veritabanına 25 kez sırayla gidip geliyordu, şimdi 6; açılış 14'ten 6'ya, 30 saniyelik yenileme 3'ten 1'e indi. E-posta gönderimi ve günlük işler yanıtın arkasında sürer, aynı e-posta iki kez gitmez. Testler: `tests/sorgu-butcesi.integration.cjs` (gidiş geliş sınırı), `tests/arkada.integration.cjs`. / Fewer sequential database round trips; e-mail delivery and daily jobs no longer delay the response.
- **Benzer öneri uyarısı kaldırılmış özelliği anlatmıyor:** "onu destekleyebilirsin" diyordu; fikre destek 18 Aralık 2026'da kalkmıştı. Metni `tests/kor-test-saha.test.ts` denetler. / The similar-proposal hint no longer offers the removed "support" action.
- **Üçüncü yönlendirmede seçilen bölüm korunur;** aynı kişiye ya da bölüme yönlendirme ve değişmeden yeniden gönderme reddedilir. / The chosen unit is kept on the third forward.
- **Acil risk alanı İş güvenliği olur;** iş güvenliği sorumlusunun e-postası yoksa haber yöneticiye gider. / Urgent risks are filed under Safety and always reach someone.
- **Son aksiyon kapanınca bekleyen destek birimi işareti de kapanır.** / Closing the last action clears the waiting unit.
- **Taslak kaybolmaz:** silinen taslak geri alınır, kampanyadan dönünce öneri yerinde kalır, aynı dosya iki kez eklenmez. / Drafts survive navigation and can be restored.
- **Telefonda pencere açılınca klavye kendiliğinden açılmaz,** bildirim pencerenin altında kalmaz. / The keyboard no longer pops up with dialogs.

## [2.6.1] - 2026-12-29

### Güncelleme notu
- Veri biçimi değişmez; `.env` → `IVME_SURUM=2.6.1` ve `docker compose -f compose.yml pull && docker compose -f compose.yml up -d`. Önce yedek alın. / No data format change; back up first as usual.

### Düzeltildi
- **Bozuk CSV sessizce okunmuyor:** kişi ya da öneri aktarırken kapanmamış bir tırnak bütün satırları tek hücreye topluyor, fazla ayraç sütunları kaydırıyordu. Böyle satır varsa hiçbiri alınmaz, satır numarası ve nedeni yazar. / A broken CSV is no longer read silently: nothing is loaded and the row number is shown.

## [2.6.0] - 2026-12-29

### Güncelleme notu
- Veri biçimi değişmez; `.env` → `IVME_SURUM=2.6.0` ve `docker compose -f compose.yml pull && docker compose -f compose.yml up -d`. Her güncellemede olduğu gibi önce yedek alın. / No data format change; back up first as usual.

### Eklendi
- **Kurumun saat dilimi ayarlanabilir (`IVME_SAAT_DILIMI`):** Türkiye dışındaki kurum kendi dilimini yazar (ör. `Europe/London`); ekrandaki saatler, raporlarda gün/ay/yıl sınırı, liste süzgeci, öneri numarasının yılı ve sabah e-postası ona göre hesaplanır, yaz saati kendiliğinden işler. Boşsa Türkiye'dir, var olan kurulumda hiçbir şey değişmez. Tanınmayan ad yazılırsa kurulum açık bir iletiyle durur. Cihazı başka saatte olan kişi üst çubukta hangi şehrin saatini gördüğünü okur. Test: `tests/saat-dilimi.test.ts`. / Time zone is now a setting (`IVME_SAAT_DILIMI`, default Turkey): displayed times, report periods, filters, proposal-number year and the morning e-mail follow it, daylight saving included.

### Düzeltildi
Kör testte çıkan dört acil hata (29 Aralık 2026). Testler: `tests/kor-test-acil.integration.cjs`, `tests/ekran/kor_test_acil.py`. / Four urgent fixes from the blind test.
- **Bağlantı koparsa öneri iki kez açılmıyor:** sunucu öneriyi kaydedip yanıt telefona ulaşmazsa ekran "Bağlantı kurulamadı" diyor, kişi yeniden gönderince ikinci öneri oluşuyordu. Her gönderim artık bir kimlik taşır; yinelenirse ilk öneri açılır ve "zaten kaydedilmişti" yazar. Sayfa yenilense de geçerlidir. Metni değiştirilen öneri yeni öneri sayılır. / Resending after a lost response no longer creates a second proposal.
- **Önceden girilen izin, sabah görevi olan kurumda da işliyor:** izin günü geldiğinde açık işler müdüre geçmiyordu (sabah görevi günü "yapıldı" diye işaretliyor, devir yapılmıyordu). Sabah görevi önce devri yapar, gecikme e-postası da işi devralana gider. / Planned leave now hands work over when the morning job is configured.
- **Geçici şifre kalıcı şifre olamıyor:** ilk girişte verilen şifrenin aynısı "yeni şifre" diye kabul ediliyordu; yönetici bu şifreyi bildiği için hesap ona açık kalıyordu. / The temporary password can no longer be kept as the new password.
- **Çıkış ve TR/EN düğmesi her ekranda görünüyor:** kısa ekranda sol menü sığmıyor ve kaymıyordu. Menü kendi içinde kayar, ad, çıkış ve dil düğmesi altta sabit kalır. / Sign-out and language buttons stay visible on short screens.

## [2.5.1] - 2026-12-27

### Düzeltildi
- **Ay ve yıl sınırında rapor yanlış aya yazıyordu (zor veri turu, 27 Aralık 2026):** dönem raporu, öneri listesinin tarih süzgeci ve MCP tarihleri günü UTC saatinden kesiyordu; Türkiye saatiyle 00:00-03:00 arasında girilen öneri ya da onaylanan kazanç önceki güne, ayın ilk günü önceki aya, 1 Ocak'ta önceki yıla yazılıyordu (1 Ocak 2027 00:30'daki öneri "Aralık 2026" satırındaydı). Artık hepsi Türkiye gününü kullanır (`lib/model.ts` › `trGunuIso`): rapor oluşturucunun üç tarih esası ve ay, çeyrek, yıl kırılımı, liste ve eski kayıt süzgeci, MCP `oneri_detayi` ve `kazanc_ozeti`, ödül listesindeki tarihler, yeni öneri numarasındaki yıl. Ekrandaki gün de Türkiye saatine göre yazılır. Saatli gösterimler de (yorum, geçmiş, bildirim) Türkiye saatidir. Kayıtlı veri değişmez; yalnız hangi güne sayıldığı düzelir. Test: `tests/tr-gunu.test.ts`. / Reports, list date filters and MCP dates now cut days, months and years in Turkey time instead of UTC.
- **"En uzun bekleyen önce" sıralaması sabit:** aynı anda aşama değiştiren öneriler ekran her açıldığında yer değiştirebiliyordu. / Proposals that changed stage at the same moment no longer swap places in the "longest waiting" order.

## [2.5.0] - 2026-12-27

### Güncelleme notu
- **Önce yedek alın**, sonra `.env` → `IVME_SURUM=2.5.0` ve `docker compose -f compose.yml pull && docker compose -f compose.yml up -d`. İlk açılışta ödüller yeni biçime bölünür, arama ve süzme tabloları dolar; 2.4.0 ve öncesi yeni biçimdeki ödülleri göstermez, geri dönüş yalnız yedekten. / Back up first: the first start converts rewards to a new format that 2.4.0 cannot read.

### Hız ve bellek
- **100.000 öneriye kadar hızlı ekran (27 Aralık 2026):** durum, bölüm ve tarih gibi alanlar ayrı bir tabloda tutulur (`ws_liste`, `ws_kisi`; veritabanı tetikleyicileri günceller). Kapanmış öneri çoksa (kişinin gördüğü 3.000'den fazla) açılışta açık işler ve en yeni 1.000 kapanmış öneri gelir; eskiler listede sayfa çevirdikçe, arayınca ya da Raporlar açılınca istenir. Sayılar ve toplamlar eski kayıtlar inmeden de doğrudur. Sonuçlanmış ödüller 50'şer gelir. 100.000 öneride müdürün ekranı 8,6 → 0,5 sn, yöneticinin 22 → 0,9 sn; on müdür aynı anda 4 sn. / Older closed proposals load page by page; screens stay fast up to 100,000 proposals.
- **Benzer öneri kelime dizininden bulunur:** 2.000'den çok öneride bütün metinler okunmaz; 100.000 öneride 16 sn sürüp sunucuyu düşüren arama 0,06 sn. Sonuç aynıdır. / Similar-proposal search uses a word index.
- Yükseltmeden sonraki ilk açılış yeni tabloları doldurur (100.000 öneride bir kez yaklaşık 8 sn). Test: `tests/buyuk-veri.integration.cjs` yeni yolu her rolde bütün önerileri okuyan yolla, `tests/ekran/arsiv_testi.py` ekranları tarayıcıda yan yana karşılaştırır.

### Düzeltildi
- **Benzer öneri araması yanlış sonuç veriyordu (kör test, 27 Aralık 2026):** yalnız bölüm adı ya da "süresinin azaltılması" gibi kalıp sözler ortak diye ilgisiz öneriler çıkıyor, aynı konudaki öneri kaçıyordu. Artık az geçen kelime çok, her yerde geçen az puan alır; çekim ekleri ayrılır ("akü", "aküleri", "aküsü" aynı kelime); hazır depo ve üretim eş anlamlıları gelir, kurumun listesi bunlara eklenir. 100 örneklik deneme setinde karşılığı bulunan 60 öneriden 32 yerine 56, karşılığı olmayan 40 öneride boş uyarı 14 yerine 8. "Versin", "ediliyor" gibi fiiller de az puan alır. / Similar-proposal search now weights rare words, strips Turkish suffixes and ships with built-in synonyms.
- **Ödül çoğalınca karar kaydedilemiyordu (26 Aralık 2026):** bütün ödüller tek kayıtta tutuluyordu; kayıt veritabanının satır sınırına gelince (Cloudflare'de yaklaşık 3.700, kendi sunucunda yaklaşık 15.700 ödül) ödül kararı hata veriyordu. Artık ödül başına bir satır var; eski kayıt ilk açılışta kendiliğinden bölünür. **Yükseltmeden önce yedek alın**, 2.4.0 yeni biçimi okumaz. Başkasının ödülü değişince çalışanın ekranı baştan yüklenmez. Test: `tests/odul-satirlari.integration.cjs`. / Rewards are stored one per row; approvals no longer fail once thousands of rewards accumulate. Back up before upgrading.

## [2.4.0] - 2026-12-26

### Hız ve bellek
- **10.000 öneride işlem (24 Aralık 2026, IVM-04):** yorum, yönlendirme, kazanç, onay gibi tek öneriye dokunan işlemler bütün önerileri değil yalnız o öneriyi okur; kabul yalnız aynı bölümdekilere bakar. Tek yorum 2-4 sn → 0,3 sn; 20 kişi aynı anda işlem yaparken bellek 0,5 GB'ın altında (önce 6 kişide 1,6 GB, 20 kişide sunucu hatası).

### Güvenlik ve yetki
- **Çalışan Raporlar'ı görmez (kullanıcı kararı 25 Aralık 2026):** Raporlar (etki ve kazanç, rapor oluşturucu) çalışanın menüsünden, yönlendiricisinden (geri tuşu, geçmiş kaydı) ve sunucudan kalktı: MCP `kazanc_ozeti` ve `gecikenler` (gecikmelerin kişi ve müdürlük kırılımı) çalışana listelenmez, çağrılırsa yetki hatası döner; çalışanın kendi gecikmeleri `bekleyen_islerim`'de. Ana sayfadaki kendi öneri ve kazanç kutuları yerinde; kazanç kutusu çalışanda tamamlanan önerilerini açar. Ekip lideri (ekibi olan çalışan), bölüm sorumlusu, müdür, direktör, genel müdür ve sistem yöneticisi eskisi gibi görür. Akışta tek adımı yapan roller (ön değerlendirici, kazanç, puanlama, destek, İK) web'de zaten görmüyordu; MCP'de de artık görmez. Kural tek yerde: `lib/model.ts` › `raporGorur`; test: `tests/rapor-yetkisi.test.ts`, `tests/mcp.integration.cjs`. / Employees no longer see Reports (menu, navigation and the MCP `kazanc_ozeti` and `gecikenler` tools); team leads and managers are unchanged.
- **Kazançta dört göz:** kazancı giren kişi onay işini kendine devredip kendi kazancını onaylayamaz; ilk onayı veren ikincisini veremez. Yetkili başka kimse yoksa süreç kilitlenmez.
- **IPv6'da giriş ve demo sınırı (DIY-02):** ağ sınırı tam adres yerine /64 bloğuyla sayılır; aynı bağlantı adres değiştirerek sınırı aşamaz (`lib/ag-anahtari.ts`).
- **Ödülü ödenmiş öneri iptal edilemez:** iptal, kazancı geçersiz yapıp ödenmiş ödülü dayanaksız bırakıyordu ve geri dönüşü yoktu.

### Eklendi
- **Önerini düzelt ya da geri çek (IVM-05):** ön değerlendirme başlamadan (kimse yönlendirmemiş, yorum yazmamış, revizyon istememişse) öneren ya da onun adına giren kişi başlığı ve metni düzeltebilir, öneriyi geri çekebilir. Geri çekilen öneri silinmez, "İptal edildi" olur; düzeltmede eski metin geçmişte kalır. Test: `tests/geri-cek.test.ts`. / Authors can edit or withdraw a proposal until evaluation starts.
- **Kazanç kontrolü (varsayılan kapalı):** Tanımlar › Kazanç kontrolü açılırsa onaylanan aylık ve yıllık parasal kazanç 30, 60 ya da 90 gün sonra yeniden ölçülür. İş kazancı giren kişiye düşer (ayrıldıysa ya da öneri kendisininse değerlendirene, sonra onaylayana), sabah e-postasında görünür. Sonuç sürüyor, azaldı ya da kayboldu olarak yazılır; onaylı kazanç, puan ve ödül değişmez. En az tutar ayarlanabilir; ayar açılmadan önce onaylananlar girmez. Raporlarda "Kazanç kontrolü sonucu" gruplaması. Kod: `lib/gain-check.ts`; test: `tests/kazanc-kontrolu.test.ts`. / Optional gain check, off by default: approved recurring gains are measured again after 30, 60 or 90 days.

### Düzeltildi
- **Öneri listesinde "kimde kaldı" ilk bakışta (IVM-06):** 1280 pikselde Sorumlu ve Bekleyen birim sütunları ekranın dışındaydı. Durum ile sorumlu tek sütunda, liste yana kaymadan sığar; iki sıralama da durur. Telefonda Durum panosu sayılarla açılır, süzgeçler "Filtreler" düğmesinde. Hediye ödülde "Teşekkür belgesi" iki kez yazmıyor. Durum etiketi, Tanınma rozetinin stili üzerine bindiği için bütün satıra yayılıyordu. / The proposal list shows who holds each proposal without sideways scrolling; the status board opens with figures on phones.
- **Yarım çeviri (IVM-07):** Türkçe demoda İngilizceye geçince aynı tabloda "Picking" ile "Montaj Hattı" yan yanaydı. Demodaki bölüm, birim, müdürlük, lokasyon ve kampanya adlarının hepsi çevrilir (`lib/i18n/demo-en.json`). Kurumda bu adlar kullanıcının verisidir ve olduğu gibi görünür; önceden sözlükte rastlanan ad ("Toplama" → "Picking") orada da çevriliyordu. / Unit names are fully translated in the demo and never translated in company installations.
- **Testler (IVM-08):** CI'da tür denetimi ve lint koşar; `scripts/test.sh` listesine eklenmemiş test dosyası kırmızı verir (`tests/tek-oneri.test.ts` hiç koşmuyordu).
- **MCP: yanlış alan reddedilir:** araca tanınmayan bir alan (ör. `asama` yerine `asma`) gönderilince eskiden alan yok sayılıp bütün liste dönüyordu; artık hata ve geçerli alanların listesi döner.
- **Kişi listesinde boş rol artık herkesi "Çalışan" yapmıyor.** Rol sütunu olmayan (ya da rolü boş) Excel/CSV ve Microsoft 365'ten ikinci getirme, yönetici dahil herkesin rolünü uyarısız Çalışan'a çeviriyordu; listede tek yönetici varsa uygulama içinden dönüş yoktu. Boş rol mevcut rolü korur, yalnız yeni kişi Çalışan olur. Rolü değişecek kişiler önizlemede adıyla listelenir ve ayrıca onaylanır; yönetici kendi yetkisini dosyayla kaldıramaz. API'yi kendi betiğiyle kullanan kurum, rol değiştiren aktarımda `confirmRoles: true` göndermelidir. / A blank role in a people list no longer turns everyone into an Employee; role changes are listed by name and confirmed separately.
- İngilizce demoda Tanınma ve Raporlar ekranında "eski tablo" Türkçe kalıyordu. İngilizce derleme artık CI'da baştan sona taranıyor. / "eski tablo" was left untranslated on Recognition and Reports.
- Toplu kullanıcı ve eski öneri aktarımı: metinde `12"` geçen satırlar birleşmiyor, Excel "Unicode metin" kaydı okunuyor.

## [2.3.0] - 2026-12-22

### Güncelleme notu
- Önce yedek, sonra `.env` → `IVME_SURUM=2.3.0` ve `docker compose -f compose.yml pull && docker compose -f compose.yml up -d`. 2.2.0 ayrıca yayımlanmadı; bu paket onun değişikliklerini de içerir, aşağıdaki 2.2.0 notunu da okuyun. 2.1.0'da girilen öneri ve kişilerin bu sürümde aynen açıldığı denendi.
- "Uygulamayı başlat" ve "Uygulamayı sonuçlandır" adımları ile "Fikre destek" kalktı; kullanıcılara haber verin.

- **Açılış hızı, İngilizce (21 Aralık 2026):** İngilizce giriş ekranı da HTML'de hazır gelir: sayfa sunucuda isteğin diliyle çizilir (`lib/sayfa-dili.ts`, istek başına dil; çeviri sarmalayıcısı `app/i18n-jsx.ts` artık sayfa çiziminde de çalışır). Testte (telefon, yavaş ağ, 4× işlemci) LCP 3,5–3,7 → 1,1–1,4 sn; `tests/ekran/ekran.json`'daki 6000 ms gevşek sınır kalktı. API, e-posta ve MCP metinleri eskisi gibi kurulumun dilinde.
- **Güvenlik: Docker imajı Node.js 26.15.1'e sabitlendi (21 Aralık 2026):** `node:26-bookworm-slim` yerine `node:26.15.1-bookworm-slim` (derleme ve çalışma aşaması). CVE-2026-143945, `JSON.parse` açığı; 26.15.0 ve öncesi etkilenir. Genel `26` etiketi sunucudaki derleme önbelleğinde eski 26.x ile kalabiliyordu. Uygulama kodu değişmedi.
- **Ortak geri bildirim şablonu ve ekran testi güncellendi (20 Aralık 2026):** `public/geri-bildirim.js` sürüm 4 (üst çubuk yer tutucusu), ekran testinin `kayma` bölümü düğmenin yer tutucusuz üst çubuğa girmesini de denetler. İvme'de köşe düğmesi kapalı olduğundan görünen değişiklik yok.
- **Açılış hızı (20 Aralık 2026, gece istemci performansı):** Telefonda yavaş 4G'de ilk boyama (LCP) 4736 ms ile bütçeyi (4000 ms) aştı; önceki ölçümler 3778–3810 ms, sınırdaydı. HTML'de yalnız "İvme açılıyor…" vardı; giriş ekranı ~340 KB betik inip `/api/auth` yanıt verince çiziliyordu. Vitrinde oturumsuz Türkçe ziyaretçinin giriş ekranı artık sunucuda hazır çizilir (`app/page.tsx` sunucu bileşeni, uygulama `app/uygulama.tsx`'e taşındı; bilgi `lib/giris-bilgisi.ts`, `/api/auth` ile ortak). Oturumlu kullanıcı, kurum kurulumu ve İngilizce eskisi gibi. Metin HTML'de geldiğinden geç inen yazı tipi başlığı kaydırıyordu; DM Sans ve Manrope (latin) önceden istenir (`app/layout.tsx`). Yerelde Lighthouse (telefon): LCP ≈4,2 → ≈3,4 sn (ortanca); Playwright (yavaş ağ, 4x işlemci): 3,1 → 1,0–1,2 sn. Test: `tests/ekran/kayma_testi.py` (betiksiz giriş ekranı, telefonda LCP ≤ 2500 ms, CLS ≤ 0,1, hidrasyon hatası yok, rol düğmesi çalışır) CI'da; eski kodda kırmızı.
- **Kullanıcı kararları (19 Aralık 2026, Tur 2 soruları):**
  - **Giriş: kilit yerine artan bekleme + ağ sınırı.** Hesap artık kilitlenmez: aynı kullanıcı adına art arda 3 hatalı denemeden sonra her hata bir sonraki deneme için 1, 2, 4… saniye (en çok 1 dakika) bekletir; beklemedeki deneme değerlendirilmeden 429 alır. Aynı ağdan (IP) 15 dakikada 100'den çok hatalı deneme gelirse o ağdan gelen hatalı denemelerde bekleme hemen başlar; doğru şifre ağ sınırında da girer. Var olmayan kullanıcı adı da aynı muameleyi görür (hesabın varlığı anlaşılmaz). Yönetici "Şifre sıfırla" ile beklemeyi de kaldırır. Kendi sunucusunda adres `X-Forwarded-For`'dan okunur. Kod: `lib/giris-siniri.ts` (yeni), `app/api/auth/route.ts`. Test: `tests/giris-siniri.integration.cjs` (eski kodda kırmızı), `tests/server.integration.cjs` (yarış testi yeni kurala uyarlandı).
  - **Ortak öneren haberdar olur, "Ben yokum" diyebilir.** Ortak önerene eklenen kişiye e-posta gider; öneri onun İşlerim listesinde "Ortak öneren misin? Yanıtla" adımıyla görünür. "Evet, bu öneride varım" onaylar; "Ben yokum" kişiyi ortak önerenlerden (ve ödül paylaşımından) çıkarır, geçmişe yazar ve önerene haber verir. Ödül oluştuktan sonra listeden çıkmak sistem yöneticisine kalır. Kod: `lib/workflow.ts` (`coAuthorAnswer`), `lib/notify.ts`, `lib/next-step.ts`, `app/page.tsx`.
  - **Yeni aksiyonun hedef tarihi bugünden önce olamaz** (Türkiye günü); eski öneri aktarımı ve düzenleme (gerekçeyle) muaf. Formda en erken tarih bugün.
  - **Vitrinde "Puanlama sorumlusu" rol kartı** (Gül Tuna; örnekte 4 öneri Puanlama'da onu bekler).
  - Test: `tests/kararlar-19-aralik.test.ts` (eski kodda kırmızı). `tests/round8/10/11.test.ts` "bugün"ü Türkiye günüyle alıyor (UTC günü gece 21:00–24:00 arasında dünü veriyordu).

- **Pasife alınan kişinin oturumu ve MCP anahtarı silinir (19 Aralık 2026, Tur 2 kötü niyet testi):** Pasife alma oturumu ve kişisel MCP anahtarını yalnız askıya alıyordu; kişi yeniden aktif edilince eski (belki çalınmış cihazdaki) oturum ve anahtar kendiliğinden geri geliyordu. Artık ikisi de silinir, kişi yeniden giriş yapar. Ayrıca `tests/dashboard.test.ts` 21:00–24:00 UTC arasında (Türkiye'de ertesi gün) kırmızı oluyordu: test UTC tarihiyle termin yazıyordu, ürün doğru (Türkiye günü). Test: `tests/pasif-oturum.integration.cjs` (eski kodda kırmızı).

### Değişti
- Demo verisi tutarlı: 120 önerinin her biri farklı (önceden 31 başlık tekrar ediyordu, biri 9 kez); destek birimi açık aksiyonun içeriğinden geliyor (kasa tedariki Satın Alma'yı, el terminali ekranı BT'yi bekler) ve talep numarası o birimin sisteminden.
- Demoda bölüm sorumluları operasyon müdürüne bağlı süreç geliştirmeciler; kazancı da onlar giriyor, operasyon müdürü onaylıyor.
- Atama matrisinde kazanç girişi, bölüm sorumlusuyla aynıysa sorumlu değişince birlikte değişir; alan notu bunu anlatır.

### Değişti
- Aksiyonu yeniden açmak artık neden ister; neden geçmişe yazılır ve pencere sonucunu söyler (öneri kazanç girişindeyse Uygulamada'ya döner).
- Aksiyon kapatma penceresi ve bildirimi sonraki kişiyi adıyla söyler: kazancı kim girecek, sonra kim onaylayacak.

### Düzeltildi
- Arama kutusu 481–700 px genişlikte sekmelerin yanında 144 px'e iniyordu; artık her genişlikte en az 220 px, sığmazsa alt satıra.
- Telefonda Tanımlar'daki birim adları ve ödül kuralındaki ödül adı kesiliyordu ("Satın Alm", "Yarım maa"): birim satırları iki katlı, ödül adı en az 170 px.
- Ekran testine "okunmayacak kadar dar yazı alanı" denetimi eklendi.

### Düzeltildi
- Revizyon için önerene dönen öneride öneren, destek birimi (IT, Teknik İşler) seçebiliyor ve talep numarası girebiliyordu. Artık yalnız metni düzeltip geri gönderir; birimleri değerlendirici seçer.
- Revizyonda fotoğraf ya da belge eklenemiyordu; değerlendirici fotoğraf istese bile alan yoktu. Artık "Düzenle ve tekrar gönder" penceresinden eklenir (önceki ekler silinmez).
- "Sonraki adım" yazısı, aksiyon planı eklendikten sonra da "Aksiyon planı bekleniyor" diyordu. Artık aksiyonların gerçek durumunu söyler.
- **Kör test ön kontrolü (hata defteri):** Türkçe Excel'den kaydedilen CSV (Windows-1254) UTF-8 okunuyor, "Ayşe" adı "Ay�e" kaydediliyordu; artık kodlama tanınır. İngilizce aktarımda "1,500" 1,5 okunuyordu, ay/gün sırası belirsiz tarih ("03/04/2025") sessizce bir yöne çevriliyordu; artık sayı dosyanın diline göre okunur, belirsiz tarih satır numarasıyla sorulur. Okunamayan tutar 0 sayılmaz.
- Kullanıcı yüklemede 2000. satırdan sonrası söylenmeden atılıyordu; artık dosyayı bölmeniz söylenir. Şablonların örnek satırları silinmeden yüklenirse gerçek kayıt oluyordu; artık "örnek satır" diye reddedilir. "EMAIL" gibi büyük harfli İngilizce başlık tanınmıyordu (e-postalar boş kalıyordu).
- Öneri aktarımında 200 karakterden uzun başlık ve 6000 karakterden uzun metin söylenmeden kısaltılıyordu; artık satır söylenir.
- Yeni öneri formunda 3'ten fazla dosya seçilince fazlası söylenmeden atılıyordu; artık eklenmeyen dosyalar adıyla yazılır.
- Sayı alanı odaktayken fare tekerleği değeri değiştiriyordu (ödül tutarı, puan, eşik); artık alan odaktan çıkar, değer aynı kalır.
- Telefonda (360 px) yedi ekranda yazı kutusundan taştı: ana sayfa kazanç kutusu, pano katılım ve çubuklar, Tanınma rozetleri (bilgisayarda da), Ödüller kartı, Raporlar süzgeçleri, Kullanıcılar düğmeleri, Tanımlar kampanya satırı. Artık satır kırar ya da alta iner.
- **Ekran testleri** (`tests/ekran/`, her PR'da): iki dilde ve iki genişlikte taşma ve tekerlek, yeni öneri taslağının yenileme ve dil değişiminden sonra kalması, boş formun kaydedilmemesi.
- İngilizce ekranda tarihler ay adıyla yazılır ("18 Dec 2026"); 18/12/2026 okura göre farklı okunuyordu.
- Telefonun (ya da tarayıcının) geri tuşu uygulamadan çıkarıyordu. Artık önce açık pencereyi, sonra öneriyi kapatır; benzer öneriden ilk öneriye, oradan listeye döner. Öneri penceresinde de "←" düğmesi var.

- Raporda puanlanmış öneri yokken "Ortalama puan 0" (ve "Ort. sonuçlanma 0") yazıyordu; müdür bunu "o ay kötü geçmiş" diye okuyabilirdi. Artık "—" yazar, CSV'de boş hücre olur ve sıralamada sona gider.
- Raporda aynı adlı iki kişi ayırt edilemiyordu; artık adın yanında departman yazar.
- Sayfa yenilenince açık ekran ve öneri kayboluyor, ana sayfaya dönülüyordu; artık aynı yere dönülür.
- Öneri ve kullanıcı aramasında "irsaliye" yazınca "Irsaliye" bulunmuyordu (Türkçe küçük harf "ı"); artık büyük-küçük harf ve ı/i farkı aramayı etkilemez.
- Gece 00.00–03.00 arasında aksiyonların gecikmesi bir gün eksik hesaplanıyordu (UTC günü); artık Türkiye saatiyle.
- Yazım: anonim öneri kutusu "Adımı göstermeden gönder"; gönderim iletisi "Ön değerlendirmeyi … yapacak"; kabul penceresindeki fazladan nokta.

### Değişti
- **Öneri listesi (saha turu):** kartta ve satırda gönderim tarihi görünür ("en yeni önce" sıralaması artık doğrulanabilir). Sayısı 0 olan durum süzgeçleri gösterilmez. Çalışanda "Filtreler", CSV dışa aktarım ve sorumlu/önerene göre sıralama yok. Telefonda arama kutusu sıfır genişliğe iniyordu.
- **Demo zaman çizelgesi:** örnek kayıtlarda farklı kişilerin iki adımı aynı saniyedeydi ve saatler gece yarısına dağılıyordu. Aşama geçişleri kendi aşamasının bitişine, notlar ve aksiyonlar yanındaki işe yazılır; saatler mesai içinde. Demo sıfırlaması artık tam gün kaydırır (saat korunur). Örnek veri değişip yayınlanınca demo, gece beklemeden ilk girişte yenilenir.
- **Başkası adına öneri listesinde yalnız Çalışan rolündeki ekip arkadaşları** (saha turu): değerlendirici, bölüm sorumlusu ve yönetici sistemi kendisi kullanır; sunucu da reddeder.
- **Canlı demoda "Ekip lideri" rolü:** Bakım Onarım'da üç kişilik ekibi var; bilgisayarı olmayan ekip arkadaşı adına öneri girmeyi gösterir. Yayından sonra eklenen örnek kişi gece sıfırlamasını beklemeden girişte eklenir.
- **Başkası adına öneri yalnız kendi ekibinden biri için** (saha kararı): aynı departmandaki çalışma arkadaşı ya da yöneticisi sen olan çalışan. Ekibinde kimse yoksa alan görünmez; sunucu da başka ekipten birini reddeder.
- **Fikre destek kaldırıldı** (saha kararı: "bu fikri destekliyorum diye bir alana ihtiyaç yok"). Öneri detayındaki ve benzer öneri panelindeki düğmeler, sayı ve MCP'deki alan kalktı; eski kayıtlardaki destek listesi hiçbir yere gönderilmez.
- Raporlar › Hazır tablolar: bu bölümün kendi süzgeçleri olduğu ve üstteki rapor ayarlarının uygulanmadığı yazıyor.
- **Tek adımı yapan rollerin (ön değerlendirici, kazanç, puanlama, destek ve ödül sorumlusu) ekranı sadeleşti:** giriş doğrudan bekleyen işlerine (İK için ödüllere) açılır. Kazanç toplamı, birim bekleme kartı, süreç dağılımı, Raporlar ve Excel aktarımı gösterilmez; öneride yalnız Özet ve Geçmiş sekmeleri durur (sonraki aşamada ona iş düşerse ilgili sekme açılır).
- Karar veren kişi benzer önerinin metnini öneriden çıkmadan "Oku" ile açar; görme yetkisi olmayan benzer önerilerin de metnini (kimlik olmadan) okuyabilir.
- **"Uygulamayı başlat" ve "Uygulamayı sonuçlandır" adımları kalktı.** İlk aksiyon yazılınca öneri uygulamaya, son açık aksiyon kapanınca (en az biri yapıldıysa ve beklenen destek birimi yoksa) kazanç girişine kendiliğinden geçer. Hiçbiri yapılamadıysa karar sorumludadır: yeni aksiyon ekler ya da "Uygulanamadı olarak kapat" der.
- Aksiyonun ara durumu ("Başlamadı", "Devam ediyor") yok: aksiyon açıktır ya da yapıldı / yapılamadı diye kapatılır. Yanlış kapatılan aksiyon yeniden açılabilir, unutulan iş kazanç girişindeyken eklenebilir; ikisinde de öneri uygulamaya döner.
- Panodaki aksiyon dağılımında "Yapılamadı" olanlar da sayılır.

### Changed (English)
- Entering a proposal on someone's behalf is limited to your own team. "Idea support" was removed. Report averages show "—" instead of 0 when nothing was scored; same-name people show their department; reloading keeps the open screen; search ignores Turkish dotted/dotless i; overdue actions use Turkey time.
- Blind-test pre-check: CSV files saved by Turkish Excel (Windows-1254) are decoded correctly; English imports read "1,500" as 1500 and ask about ambiguous dates such as 03/04/2025; unreadable amounts are rejected instead of becoming 0; template sample rows are rejected; user uploads over 2000 rows and over-long imported texts are reported instead of being cut silently; upper-case English headers such as EMAIL are recognised; extra attachments are named instead of being dropped; the mouse wheel no longer changes a focused number field; English dates use month names.
- While a proposal is back with its author for revision, the author can no longer select support units or enter ticket numbers; only the evaluator can. The author can now add photos or a PDF when revising.
- The phone/browser back button now closes the dialog, then the proposal, instead of leaving the app. Pre-evaluators, gain, scoring, support and reward owners land on the work waiting for them and no longer see dashboards, reports or exports; they can read similar proposals in place.
- There are no separate "start" and "finish" steps any more: the first action moves a proposal to implementation, and closing the last open action moves it on to gain entry. An action is either open or closed (done / could not be done) and can be reopened.

## [2.2.0] - 2026-12-17

### Güncelleme notu
- Önce yedek, sonra `.env` → `IVME_SURUM=2.2.0` ve `docker compose -f compose.yml pull && docker compose -f compose.yml up -d`. Veri biçimi 2.0.0 ile aynı (yeni alanlar isteğe bağlı). **Saklanan puanlar değişmez:** bu sürümden önce verilen puanlar "eski tablo" diye ayrı görünür, puan sınıfına girmez. Kendi puan kriterlerinizi (ölçek + ağırlık) tanımladıysanız Tanımlar › Puan tablosu'nu bir kez açın: tanımınız tabloya çevrilmiş olarak gelir, gözden geçirip kaydedin. Kendi ödül kurallarınız puan eşiğiyle çalışmaya devam eder. Gecikme sayımı varsayılan olarak takvim günü kalır.

### Değişti (yöntem uygunluğu: kullanıcı kararları, 17 Aralık 2026)
- **Puan tablosu:** her ölçütün tavan puanı (varsayılan etki 40, kalıcılık 40, yaygınlaştırılabilirlik 20; toplam 100 olmak zorunda) ve basamakları var, en düşük basamak 0. Toplam puan A–E sınıfını belirler (A ≥ 85, B ≥ 70, C ≥ 50, D ≥ 30). En kötü öneri artık 0 (eskiden 20); 4-4-4 = 75 / B (eskiden 80), 3-3-3 = 50 / C (eskiden 60). Kaynaklar Tanımlar ekranında ve PROJE 5c'de.
- **Ödül ve rozet sınıfa bağlı:** varsayılan ödül kuralları A / B / C sınıfına bağlı (sınırlar eski 85 / 70 / 50 eşikleriyle aynı); "Örnek iyileştirme" rozeti Tanımlar'da seçilen sınıf ve üstü (varsayılan B). Ödül kuralının kullandığı sınıf tablodan silinemez.
- **Eski puanlar** ekranda "Eski tablo · sınıfsız", raporda "Puan sınıfı" kırılımında ayrı satır, "Ortalama puan (eski tablo)" ayrı sütun.

### Eklendi
- **Hızlı kaizen:** öneri formunda "Zaten uyguladım". Bölüm sorumlusu uygulamayı yerinde gördüğünü seçerse aksiyon planlama ve uygulama atlanır (8 yerine 6 aşama); kazanç girişi, müdür onayı ve puanlama yine zorunlu. Rapor oluşturucuda "Hızlı kaizen" ölçüsü ve "Akış" kırılımı.
- **Ödül kuralında kazanç dönemi şartı:** "Hepsi" (varsayılan, eski davranış) ya da "Yalnız yinelenen". Örnek: 90 puan, net 120.000 ₺; "yalnız yinelenen" yarım maaş kuralı yıllık kazanca uygulanır, tek seferliğe uygulanmaz.
- **İş günü sayımı:** Tanımlar › Aşama hedef süreleri'nde takvim günü / iş günü seçimi ve tatil listesi (sabit resmî tatiller düğmeyle; dini bayramlar kurumca girilir, `kurulum/TATILLER.md`). Cuma 17:00 → Salı 17:00: takvim gününde 4 gün (hedef 3 → 1 gün gecikti), iş gününde 2 gün.

### Düzeltildi
- **MCP `kazanc_ozeti`:** bölüm ve tür kırılımları aylık, yıllık ve tek seferlik ham tutarları topluyordu (10.000 + 120.000 + 120.000 = 250.000). Artık `ilk_yil_tl` (aylık × 12 + yıllık + tek seferlik = 360.000) ile toplanır; dönem kırılımı ham tutarı korur, `toplam_ilk_yil_tl` eklendi.

### Changed (English)
- Score table: each criterion has a maximum score (default 40 / 40 / 20, must add up to 100) and levels starting at 0; the total sets a grade A–E; default reward rules and the "Model improvement" badge are tied to grades. Scores given before 2.2.0 are kept and shown separately as "old table" (no grade). Quick kaizen ("I have already done it") skips action planning and implementation after the area owner confirms on site. Reward rules can require recurring savings. Stage delays can be counted in working days with a holiday list. MCP `kazanc_ozeti` totals the type and area breakdowns as first-year savings.

## [2.1.0] - 2026-12-17

### Güncelleme notu
- Önce yedek, sonra `.env` → `IVME_SURUM=2.1.0` ve `docker compose -f compose.yml pull && docker compose -f compose.yml up -d`. Veri biçimi 2.0.0 ile aynı; 1.x'ten geliyorsanız 2.0.0'ın güncelleme notunu da okuyun.
- Güncellemeden sonra Tanımlar → "Acil risk ve izin" bölümünden **İSG sorumlusunu** seçin; seçilmezse acil riskler sistem yöneticilerine gider.
- Kazanç onayı artık iki adımdır. Güncelleme anında onay bekleyen kazançlar eskisi gibi tek onayla tamamlanır.
- Güncellemeden önce pasife alınmış kişilerin üzerindeki açık işler kendiliğinden geçmez; Kullanıcılar sayfasındaki "İşleri devret" ile aktarın.

### Değişti
- **Yetki:** Değerlendirme aşamasındaki öneri yalnız o aşamada yetkili birine yönlendirilir ya da devredilir (rolü uygun olan, atama matrisinde bu göreve yazılan, müdür ve üstü, sistem yöneticisi). Seçim listesinde yalnız bu kişiler görünür.
- **Dolaşma:** Karar verilmeden 2 kez yönlendirilen öneri, üçüncüde sorumlunun müdürüne geçer. Müdür tanımlı değilse öneri de gecikme özeti de sistem yöneticisine gider.
- **Kendi önerisi:** Öneren ya da ortak öneren kabul, kazanç onayı ve puanlama yapamaz; sistem yöneticisi de buna dahildir. Sistemde karar verecek başka yetkili yoksa (ilk kurulum) kural uygulanmaz.

- **İşten ayrılan kişi:** Hesap pasife alınınca açık önerileri ve aksiyonları aynı anda müdürüne, yoksa sistem yöneticisine geçer (önceden kişide kalıyordu). Ayrılan önerenin revizyonunu ortak önereni, yoksa müdürü tamamlar; anonim öneride bölüm sorumlusu.
- **Mükerrer:** Aynı bölümde çok benzer öneri varken ön değerlendirmede kabul için "mükerrer" kararı ya da "neden farklı" gerekçesi gerekir. Gerekçe kayıtta saklanır.

- **Kazanç onayı:** Önce değerlendiren, sonra müdürü onaylar. Kazancı değerlendirenin kendisi girdiyse girişi onayı sayılır.
- Benzerlik oranı %100'ü geçmez (önceden %108 görünebiliyordu).

### Eklendi
- **Acil güvenlik riski:** Öneren formda ya da değerlendiren sonradan işaretler. Öneri süreci beklenmez, İSG sorumlusuna hemen e-posta gider, kapatılana kadar her gün hatırlatılır; öneri sayılmaz.
- **Başkası adına giriş:** Öneri ve ödül çalışanın olur, giren kişi kayıtta görünür ve o öneri için karar veremez.
- **İzin:** Kişinin izin tarihleri girilir (nedeni yazılmaz). Önerileri varsayılan olarak bekler; Tanımlar'dan "müdürüne geçsin" seçilebilir.
- **Bölüm birleştirme:** Atama matrisinden; açık öneriler yeni bölüme taşınır, kapananlar eski adla kalır.
- **Ayrılana ödül:** Ödenmemiş ödülü olan kişi pasife alınınca ödül sorumlusuna (İK) e-posta gider.
- Ret nedenlerine "Öneri değil (şikâyet, arıza, talep)" sistem maddesi. Bu nedenle reddedilen kayıt katılım sayısına, rozetlere ve rapor oluşturucudaki öneri sayısına girmez.

### Changed (English)
- Proposals under evaluation can only be routed to people authorised for that stage; a third routing without a decision goes to the line manager (or the administrator). Nobody can accept, approve savings for, or score their own proposal. New reject reason "Not a proposal (complaint, fault, request)", excluded from proposal counts. Deactivating a user passes their open proposals and actions to their manager. A very similar proposal in the same unit must be marked as duplicate or explained before acceptance. Savings need two approvals (evaluator, then manager). New: urgent safety risks go straight to the safety officer, entering a proposal on behalf of a colleague, leave dates with an optional hand-over to the manager, merging units, and an e-mail to HR when a person with an unpaid reward leaves.

### Değişti (yöntem uygunluğu denetimi, 17 Aralık 2026)
- **Ödül kuralı:** uyan kurallardan en yüksek kademeyi (maaş katı > tutar > hediye/belge, sonra değer) veren uygulanır; kuralların yazılış sırası sonucu değiştirmez. Eskiden (60 puan + 500.000 ₺ → 1 maaş) ile (85 puan → 5.000 ₺) yazılınca 90 puanlık öneri 5.000 ₺, 80 puanlık öneri 1 maaş alıyordu; şimdi ikisi de 1 maaş. Kural editörü hiç uygulanamayacak kuralı ve maaş katı / tutar karşılaştırmasını uyarır.
- **Ana sayfa kazanç kutusu** "İlk yıl onaylı kazanç" oldu: aylık × 12, yıllık ve tek seferlik kazancı sayar, rapor oluşturucuyla aynı sayıyı gösterir (eskiden yalnız yıllık dönemi topluyordu: 120.000 yerine 360.000). Demo verisine aylık bir kazanç kaydı eklendi.
- **Uygulaması süren ve biten ayrı sayılır:** rapor oluşturucuda "Uygulaması biten" (eski "Uygulamaya alınan") ve yeni "Uygulaması süren" ölçüsü; katılım tablosunda ve Tanınma ekranında iki ayrı sayı. "Hayata geçti" rozeti uygulama bitince verilir. Demoda 61/117 yerine 39/117.
- **İlk yıl net kazanç** yalnız parasal kazançlardan hesaplanır; parasal olmayan iyileştirmenin maliyeti "Uygulama maliyeti"nde görünür, nete eksi girmez.
- **Gecikme** ekranda ve e-postada "takvim günü" olarak yazılır; Tanımlar'da hedef sürelerin takvim günü ve uygulamanın başlangıç önerisi olduğu yazar.
- Kurulum belgesinde kaynaksız "yaygın kullanılan" ifadesi kaynaklarla değiştirildi.

### Changed (English, yöntem uygunluğu)
- Reward rules: among the matching rules the highest tier (salary multiple > amount > gift, then value) applies, whatever order the rules were written in; the rule editor warns about rules that can never apply. Home page box is now "First-year approved gain" (monthly × 12 + yearly + one-off), equal to the report builder. "Implementation finished" and "In implementation" are counted separately (badge and reports). First-year net gain uses monetary gains only. Delays are labelled as calendar days.

## [2.0.3] - 2026-12-17

### Güncelleme notu
- **Güvenlik sürümü, güncellemeniz önerilir.** Önce yedek, sonra `.env` → `IVME_SURUM=2.0.3` ve `docker compose -f compose.yml pull && docker compose -f compose.yml up -d`. Veri biçimi 2.0.0 ile aynı; 1.x'ten geliyorsanız 2.0.0'ın güncelleme notunu da okuyun.

### Güvenlik
- **ws 8.22.2 → 8.23.2** (yüksek, GHSA-37g9-w4hg-h9qr) ve **semver 6.3.1 → 6.3.2** (orta, GHSA-rfgr-cjwv-66j6). İkisi de uygulama kodunda değil, Docker imajındaki çalışma zamanı araçlarında bulunuyordu.

### Changed (English)
- Security: ws 8.23.2 and semver 6.3.2 in the runtime tooling shipped with the Docker image. No data or behaviour change.

## [2.0.2] - 2026-12-17

### Güncelleme notu
- **Güvenlik sürümü, güncellemeniz önerilir.** Önce yedek, sonra `.env` → `IVME_SURUM=2.0.2` ve `docker compose -f compose.yml pull && docker compose -f compose.yml up -d`. Veri biçimi 2.0.0 ile aynı; 1.x'ten geliyorsanız 2.0.0'ın güncelleme notunu da okuyun. 2.0.1 ayrı paket olarak yayınlanmadı, Next.js güvenlik yaması bu sürümün içindedir.

### Güvenlik
- **Giriş kilidi** aynı anda gönderilen denemeleri de tek tek sayar; hesap kilitliyken doğru şifre de geçmez.
- Giriş yanıtının süresi hesabın var olup olmadığını ele vermez.

### Değişti
- Kaizen puanları boş başlar; değerlendiren seçmeden değerlendirme tamamlanmaz.

### Changed (English)
- Security: the sign-in lockout now counts simultaneous attempts one by one, and response time no longer reveals whether an account exists. Includes the Next.js 16.5.2 patch (2.0.1 was not packaged separately). Kaizen scores start empty. Data format is unchanged from 2.0.0.

## [2.0.1] - 2026-12-15

### Güncelleme notu
- Docker kurulumunda önce yedek, sonra `.env` → `IVME_SURUM=2.0.1` ve `docker compose -f compose.yml pull && docker compose -f compose.yml up -d`. Veri biçimi 2.0.0 ile aynı; 1.x'ten geliyorsanız 2.0.0'ın güncelleme notunu da okuyun.

### Güvenlik
- **Next.js 16.5.1 → 16.5.2** (`next`, `eslint-config-next`): 15 Aralık 2026 güvenlik yaması. Next.js ön duyurusunda sekiz yüksek, bir orta ve bir düşük önemli açık bildirilmişti ([ön duyuru](https://nextjs.org/blog/upcoming-nextjs-security-release-december-2026)). Uygulama kodunda değişiklik gerekmedi.

### Changed (English)
- Security: Next.js upgraded to 16.5.2 (15 December 2026 security patch). Data format is unchanged from 2.0.0.

## [2.0.0] - 2026-12-10

### Güncelleme notu
- **Veri biçimi değişti (ana sürüm).** Yükseltmeden önce mutlaka yedek alın: `docker compose exec ivme node kurulum/yedek.mjs al /veri/yedek`. Sonra `.env` → `IVME_SURUM=2.0.0`, `docker compose -f compose.yml pull && docker compose -f compose.yml up -d`.
- 1.x verisi ilk açılışta kendiliğinden yeni biçime bölünür; ayrı bir komut gerekmez. 2.0.0 verisini 1.x okuyamaz: geri dönüş yalnız yedekten (`yedek.mjs geri-yukle`).

### Değişti
- **Satır bazlı depolama.** Çalışma alanı tek JSON kaydı yerine öneri başına bir satırda; ayarlar, matris, ödül ve devir kayıtları kendi satırlarında, işlem geçmişi yalnız eklenen satırlarda. Yalnız değişen satırlar yazılır, her satır kendi sürümüyle kilitlenir: farklı önerilere aynı anda yazanlar artık çakışmaz. Kurum kipindeki bin kişilik yük testinde eski yapıda 385 kayıtta 2 192 çakışma ve bellek aşımı görülmüştü (docs/YUK_TESTI.md).
- **Kısmi yenileme.** Açık sekmenin 30 sn'lik yoklaması yalnız değişen önerileri alır (yerel ölçüm: 147 KB yerine 15 KB); tanımlar değiştiyse eskisi gibi bütün durum.
- **Yeni öneri numarası** atomik sayaçtan ayrılır: aynı anda öneri yazanlar aynı numarada çakışmaz (yerel ölçüm: 30 eşzamanlı öneride 26 "yoğun" → 0). Doğrulamada reddedilen öneri numarasını harcar; numaralarda boşluk olabilir.
- Tanım işlemleri (para birimi, listeler, matris…) yalnız tanımlar arada değiştiyse "başka kullanıcı güncelledi" der; yoğun öneri trafiğinde de kaydedilebilir.
- Toplu öneri aktarımında 2 MB toplam sınırı kalktı (eski ≈800 öneri sınırı).
- **Okuma yolları hafifledi.** Yeni öneri var olan önerileri okumadan yazılır (~180 ms → ~40 ms); çalışanın listesi yalnız kendisinin geçtiği önerilerden kurulur; 30 sn yoklaması kullanıcı listesini yalnız liste değiştiyse gönderir (değişmeyen yoklama 218 KB → 100 baytın altı). Kurum kipindeki bin kişilik k6 testinde hata 3 034 → 82, öneri p95 30 sn → 0,66 sn, bellek tepesi 4,4 GB → 1,65 GB (docs/YUK_TESTI.md).

- Bozuk istek gövdesi artık 500 değil 400 döner; bağlantı kopunca ekranda ham "Failed to fetch" yerine "Bağlantı kurulamadı. Sayfayı yenileyin." görünür.

### Eklenen
- Kurum kurulumunda kenar çubuğu ve mobil menüde **Geri bildirim ver** (15 Aralık). Ağ isteği göndermez; kullanıcının kendi e-posta programını açar. `IVME_GERI_BILDIRIM_ADRES` kurumun adresine yönlendirir (GitHub ve geliştirici adresi gizlenir), `IVME_GERI_BILDIRIM=kapali` düğmeyi kaldırır (kurulum/KURULUM.md → Ayarlar).

### Changed (English)
- Row-based storage (one row per proposal, per-row optimistic locking), delta polling, atomic proposal numbering, no 2 MB workspace limit. Lighter read paths: creating a proposal no longer reads all proposals, employees' state is built only from rows that mention them, and the user list is sent only when it changes. 1.x data is split automatically on first start; back up before upgrading, 1.x cannot read 2.0.0 data.

## [1.2.1] - 2026-12-10

### Güncelleme notu
- Docker kurulumunda önce yedek, sonra `.env` → `IVME_SURUM=1.2.1` ve `docker compose -f compose.yml pull && docker compose -f compose.yml up -d`. Veri biçimi değişmedi.
- Kurulum kitindeki `compose.yml` da değişti (bellek sınırı 2g, `NODE_OPTIONS` yığın tavanı): eski kitle kurduysanız yeni kitin `compose.yml`'ını alın ya da bu iki satırı elle ekleyin.

### Güvenlik
- **Next.js 16.4.6 → 16.5.0** (`next`, `eslint-config-next`). Next.js 15 Aralık 2026'da sekiz yüksek önemli açığı kapatan bir güvenlik sürümü çıkaracak ve yama yalnız 16.5.x hattına gelecek ([duyuru](https://nextjs.org/blog/upcoming-nextjs-security-release-december-2026)). Bu sürüm yamaya geçişi tek satırlık bir yama güncellemesine indirir. Uygulama kodunda değişiklik gerekmedi.

### Değişti
- Kurum kabı: bellek sınırı 768m → 2g ve Node yığın tavanı (`--max-old-space-size=1331`); 1000 kişilik yük testinde görülen bellek taşmasına karşı (docs/YUK_TESTI.md).

### Security / Changed (English)
- Next.js upgraded to 16.5.0 so the 15 December 2026 security patch (16.5.x only) can be applied as a patch update. Organisation container: memory limit 2g with a Node heap cap.

## [1.2.0] - 2026-12-05

### Güncelleme notu
- Docker kurulumunda `.env` → `IVME_SURUM=1.2.0`, sonra `docker compose -f compose.yml pull && docker compose -f compose.yml up -d` (önce yedek). Veri biçimi değişmedi; boş başlangıç yalnız yeni kurulumları etkiler.

### Değişti
- Kurum kurulumu tamamen boş başlıyor: bölüm, destek birimi, lokasyon ve atama matrisi yok (1.0.2'de depo örneği bölümler ve birimler geliyordu). Eklenen her bölümün sorumlusu önce yönetici olur. Yönetici departmanı "Yönetim".
- İlk kurulum listesi 10 adım: "Bölümleri ve destek birimlerini tanımlayın" eklendi; e-posta adımında ayar ekranına götüren düğme var.

### Eklendi
- **Kişileri Microsoft 365'ten getirme:** Kullanıcılar → Excel'den yükle → "Microsoft 365'ten getir". Ad, e-posta, departman ve yönetici rehberden gelir (User.Read.All izni); devre dışı, misafir ve posta kutusu olmayan kayıtlar alınmaz. Ekleme yine önizleme ve onayla.
- **E-posta kalıbı:** e-postası olmayan kişilere ad soyaddan adres üretir (`ad.soyad@alan` gibi 6 kalıp, Türkçe harf çevirisi, çakışma uyarısı); mevcut kişilerin boş adreslerine de uygulanabilir.
- **Aktarımda eksik departmanları ekleme** (varsayılan açık) ve isteğe bağlı "Müdürlük" sütunu.
- **E-posta ayarı uygulamadan:** Tanımlar → E-posta bildirimleri → E-posta ayarları. Microsoft 365 (Graph) ya da web kancası bilgileri girilir, sonra "Kendime test e-postası". Gizli değerler ekrana hiç geri gelmez. Sunucu ayarı (`EMAIL_PROVIDER`) varsa o geçerli kalır. Vitrinde kapalı.

### Changed / Added (English)
- Organisation installs start fully empty (no areas, units, locations or assignments). E-mail (Microsoft 365 or webhook) can now be configured in the app; server settings still take precedence. People can be imported straight from Microsoft 365, missing e-mails generated from a pattern, and missing departments added during import. The setup checklist has 10 steps.

## [1.1.0] - 2026-12-04

### Güncelleme notu
- Docker kurulumunda `.env` → `IVME_SURUM=1.1.0`, sonra `docker compose -f compose.yml pull && docker compose -f compose.yml up -d` (önce yedek: `kurulum/KURULUM.md` → 10. Güncelleme). Veri biçimi değişmedi.
- `.env`'de `IVME_EDITION=surec` yazıyorsa yapay zekâ bağlantısı kilitli kalır; yazmıyorsa Tanımlar'da MCP ayarı görünür ama **kapalı** başlar.

### Güvenlik
- **Anonimlik (denetim GH-009):** Anonim önerinin ödül kaydında alıcı artık yalnız ödül sorumlusuna (İK, ödeme için) ve önerenin kendisine görünür; sistem yöneticisi "Öneren (anonim)" görür (önceden görüyordu; KVKK bilgilendirmesi "yalnız İK" diyordu). Devir kayıtları yalnız yöneticiye gider ve önerenin sorumlu olduğu anonim öneri değişikliği istemci kopyasından çıkarılır ("X'in işleri devredildi" kaydı kimliği ele verirdi). `lib/model.ts → redactSideRecords`, test: `tests/anonimlik.test.ts` (öneri kopyası, ödül, devir, pano, rapor, tanınma).

### Eklendi
- **Ödül hesap izi (GH-010):** Ödül kaydı uygulanan kuralın o andaki kopyasını (eşikler, tür, değer, sıra, bölme) saklar; `rewardTraceOk` kaydı kendi kopyasından yeniden hesaplar. Test: `tests/puanlama-izi.test.ts` (örnek senaryo, yuvarlama sınırı, dondurulmuş kriterler, eşik sınırı, kuruş paylaştırma).

### Değişti
- **Tek paket:** Kurum kurulumu artık tek kaynak paketiyle (`ivme-<sürüm>-kaynak.zip`) gelir. Yapay zekâ (MCP) kodu pakette var, ama sistem yöneticisi Tanımlar'dan açana kadar kapalı. Ayrı "süreç" ve "yapay zekâ" paketleri kaldırıldı. Hiç açılamasın isteyen kurum için BT kilidi: `IVME_EDITION=surec`. Mevcut kurulumlarda `.env`'de `IVME_EDITION=surec` yazıyorsa davranış değişmez (kilit sürer); hiç yazmıyorsa Tanımlar'da MCP ayarı görünür ama kapalı başlar.

### Security / Added / Changed (English)
- Single package: one source archive; MCP code is included but off until an administrator enables it. `IVME_EDITION=surec` is an IT lock that keeps MCP permanently off.
- Reward recipients of anonymous proposals are visible only to HR and the submitter; transfer records go to admins only, without anonymous-proposal changes. Reward records keep a snapshot of the applied rule for audit.

## [1.0.2] - 2026-11-28

### Değişti
- Kurum kurulumu artık **yalnız yöneticiyle** başlıyor: örnek kişiler yok, bütün bölümlerin sorumlusu başta yönetici. Ad girilene kadar kurum adı yerine "İvme" görünür. (Yalnız yeni kurulumları etkiler; mevcut kurulumun verisine dokunmaz.)

### Eklendi
- **İlk kurulum** kontrol listesi: Tanımlar'ın başında 9 adım (kurum adı, kendi bilgin, kişiler, atama matrisi, müdürler, listeler, e-posta, duyuru, deneme önerisi). Çoğu adım veriden kendiliğinden işaretlenir. Çalışma merkezinde kısa hatırlatma.
- Ayrı rehber: `docs/ILK_KURULUM.md` (adımlar, kişi aktarma sütunları, önerinin yolculuğu, sık karşılaşılanlar).

### Changed / Added (English)
- Organisation installs now start with the administrator only (owner of every area). New 9-step first-time setup checklist in Definitions, a reminder on My workspace, and `docs/ILK_KURULUM.md`.

## [1.0.1] - 2026-11-28

### Düzeltildi
- Kaynak paketleri artık yalnız kaynak kodu içeriyor. 1.0.0'da sürüm iş akışının çıktı klasörü (Docker imaj arşivi dahil) yanlışlıkla kaynak zip'ine girmişti (285 MB ve 571 MB). Uygulama ve Docker imajı 1.0.0 ile aynı.
- Sürüm paketi GitHub Actions sayfasından elle de çalıştırılabiliyor (Run workflow).

### Fixed (English)
- Source packages now contain only source code (1.0.0's zips accidentally included the release output folder). The app and Docker image are unchanged; the release workflow can also be started manually from GitHub Actions.

## [1.0.0] - 2026-11-28

İlk kuruma hazır sürüm. Kasım 2026'ya kadarki bütün geliştirme turları (öneri akışı, değerlendirme, aksiyon, kazanç, puan, ödül, raporlar, Excel aktarımı, MCP katmanı, Türkçe/İngilizce arayüz, güvenlik taramaları) bu sürümün içindedir; tur tur ayrıntı: [docs/IYILESTIRME_NOTLARI.md](docs/IYILESTIRME_NOTLARI.md).

### Eklendi
- **Kurulum kiti** (`kurulum/`): Cloudflare hesabına kurulum (`CLOUDFLARE_ENV=kurum`), kendi sunucusunda Docker ile kurulum, internetsiz kurulum paketi, örnek `.env` ve Caddy ayarı, yedek alma ve geri yükleme betiği, Türkçe/İngilizce kurulum rehberi.
- **Kurum kurulumu boş başlar:** örnek öneri yok, yönetici adı "Sistem Yöneticisi", örnek kişiler girişe kapalı.
- **Tanımlar → Kurulum ve sürüm:** kurulu sürüm, isteğe bağlı kurulum bildirimi (yönetici onaylarsa bir kez) ve varsayılan kapalı yeni sürüm kontrolü.
- **Sürüm paketleri:** her `v*` etiketinde kaynak paketleri (süreç ve yapay zekâ sürümü), Docker imajı (ghcr.io), internetsiz imaj arşivi ve SHA256 özetleri otomatik yayınlanır.

### Added (English)
- Installation kit, empty first start for organisations, optional one-time installation notice and an off-by-default version check, automated release packages (source, Docker image, offline image archive, SHA256 checksums).
