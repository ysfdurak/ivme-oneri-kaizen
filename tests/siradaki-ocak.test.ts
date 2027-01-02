// Hoyrat tarama, 1 Ocak 2027: pasif kişiye dönen devir, aktarımda gün ve sayı, rapor kırılımı, yuvarlanan yüzde, bozuk istek.
// Her bölüm düzeltmeden önceki kodda kırmızıydı.
import assert from "node:assert/strict";
import { applyCommand } from "../lib/workflow";
import { migrateState } from "../lib/migrate";
import { initialState, DEMO_USERS } from "../lib/seed";
import { workloadOf, yuzde } from "../lib/model";
import { applyImport, parseNum, planImport } from "../lib/proposal-import";
import { DEFAULT_CONFIG, runReport } from "../lib/report-builder";
import { participation } from "../lib/dashboard";
import { buildRecognition } from "../lib/recognition";
import { pct, setLocale } from "../lib/i18n";
import { ucluBirlestir } from "../lib/pencere";
import { yeniSatirKimligi } from "../lib/gonderim";
import { listOf, scoringOf } from "../lib/definitions";

const users: any[] = DEMO_USERS.map((u) => ({ ...u, directorate: "Lojistik Müdürlüğü", active: 1 }));
const by = (id: string) => users.find((u) => u.id === id)!;
const s: any = migrateState(initialState(), users);
s.proposals = [];
const call = (b: any, id = "admin") => applyCommand(s, b, by(id), users) as any;
const ac = (title: string) => {
  const id = call({ action: "create", title, problem: "Sorun " + title, solution: "Çözüm " + title, operation: "Mal Kabul" }, "calisan");
  const p = s.proposals.find((x: any) => x.id === id);
  call({ action: "accept", id, notDuplicate: "Farklı konu" }, p.owner);
  call({ action: "accept", id }, p.owner);
  return p;
};

// 1) Önce elle devredilip sonra pasife alınan kişinin devri geri alınamaz; hesap açılınca alınır.
{
  const p = ac("Kapı perdesi takılsın");
  const eski = p.owner;
  call({ action: "reassignUser", from: eski, to: "mudur", reason: "Ayrılıyor" });
  const t = s.transfers[0].id;
  by(eski).active = 0;
  assert.throws(() => call({ action: "undoTransfer", transferId: t }), /hâlâ pasif/);
  assert.equal(p.owner, "mudur", "iş giriş yapabilen kişide kalır");
  by(eski).active = 1;
  assert.ok(call({ action: "undoTransfer", transferId: t }).reverted > 0);
  assert.equal(p.owner, eski);
}

// 2) Toplu devir "Yapılamadı" aksiyonu devretmez: ekrandaki sayı ile aynı.
{
  const p = ac("Işık sensörü takılsın");
  call({ action: "addAction", id: p.id, title: "Birinci iş", owner: "it", due: "2099-12-01" }, p.owner);
  call({ action: "addAction", id: p.id, title: "İkinci iş", owner: "teknik", due: "2099-12-01" }, p.owner);
  call({ action: "actionUpdate", id: p.id, itemId: p.actions[0].id, status: "Yapılamadı", reason: "Parça yok" });
  assert.equal(workloadOf(s.proposals, s.matrix, "it").actions, 0);
  assert.equal(call({ action: "reassignUser", from: "it", to: "teknik", reason: "Görev değişikliği" }).actions, 0);
  assert.equal(p.actions[0].owner, "it", "kapanmış işin sorumlusu değişmez");
}

// 3) Geri alınıp sürdürülen öneri raporda eski nedeninin altında sayılmaz.
{
  const p = ac("Forklift şarj alanı ayrılsın");
  const neden = "Bütçe / yatırım onayı alınamadı";
  call({ action: "finish", id: p.id, outcome: "notImplemented", reasonCode: neden, reason: "Bütçe yoktu" });
  const satir = () => runReport([p], { ...DEFAULT_CONFIG, groupBy: "notImplementedReason", measures: ["count", "notImplemented"] } as any, users).rows.map((r: any) => r.label);
  assert.deepEqual(satir(), [neden]);
  call({ action: "rollback", id: p.id, target: "Aksiyon planlama", reason: "Bütçe geldi" });
  assert.deepEqual(satir(), ["Uygulanamadı değil"]);
}

// 4) Yüzde: %0 yalnız hiç yoksa, %100 yalnız hepsiyse.
{
  assert.deepEqual([yuzde(0, 300), yuzde(1, 300), yuzde(299, 300), yuzde(300, 300), yuzde(1, 3), yuzde(5, 0)], [0, 0.3, 99.7, 100, 33, 0]);
  assert.deepEqual([yuzde(1, 5000), yuzde(4999, 5000)], [0.1, 99.9], "çok büyük kurumda da uçlara yuvarlanmaz");
  const kisi: any[] = Array.from({ length: 300 }, (_, i) => ({ id: "u" + i, name: "K" + i, department: "Depo", role: "employee", active: 1 }));
  const oneri = (n: number): any[] => Array.from({ length: n }, (_, i) => ({ id: "k" + i, author: "u" + i, status: "Tamamlandı", created: "2026-12-20T00:00:00Z", stageAt: "2026-12-20T00:00:00Z", operation: "a", department: "Depo" }));
  const pay = (n: number) => participation(oneri(n), kisi).buckets.filter((b) => b.count).map((b) => b.share);
  assert.deepEqual(pay(1), [99.7, 0.3]);
  const tan = buildRecognition({ proposals: oneri(299), settings: {} } as any, kisi, "u0", new Date("2026-12-25"), 90);
  assert.deepEqual([tan.departments[0].rate, tan.totals.participation], [99.7, 99.7]);
  assert.equal(pct(99.7), "%99,7");
  setLocale("en");
  assert.equal(pct(99.7), "99.7%");
  setLocale("tr");
}

// 5) Aktarım: gelecekteki durum tarihi reddedilir, bugünün tarihi günün her saatinde kabul edilir; 0.500 beş yüz değildir.
{
  const satir = (o: any = {}) => ({ legacyNo: "E-" + Math.random().toString(36).slice(2, 8), created: "12.03.2025", title: "Forklift şarj alanı", problem: "Alan karışıyor", solution: "Zemin çizgisi", author: "calisan", operation: "Mal Kabul", status: "Reddedildi", ...o });
  const hata = (o: any) => planImport([satir(o)], s, users).errors.join("\n");
  assert.match(hata({ stageAt: "01.01.2099" }), /durum tarihi gelecekte/);
  assert.match(hata({ created: "01.01.2099" }), /öneri tarihi gelecekte/);
  const G = Date, sabah = G.parse("2027-01-04T05:30:00Z"); // Türkiye'de 08.30
  (globalThis as any).Date = class extends G { constructor(...a: any[]) { super(...((a.length ? a : [sabah]) as [any])); } static now() { return sabah; } };
  try {
    const r = planImport([satir({ created: "04.01.2027", stageAt: "04.01.2027" })], s, users);
    assert.deepEqual(r.errors, [], "bugünün tarihi sabah da kabul edilir");
    assert.match(hata({ created: "05.01.2027" }), /öneri tarihi gelecekte/, "yarın reddedilir");
    const st = structuredClone(s), now = new G(sabah).toISOString();
    applyImport(st, r.plan, new Map(users.map((u) => [u.username, u.id])), new Map(users.map((u) => [u.id, u])) as any, "admin", now, () => "");
    assert.deepEqual([st.proposals[0].created, st.proposals[0].stageAt], [now, now], "kayıt geleceğe düşmez");
  } finally {
    globalThis.Date = G;
  }
  for (const [v, n] of [["0.500", 0.5], ["0,500", 0.5], ["1.500", 1500], ["48.000", 48000], ["1.234.567", 1234567], ["-6.500", -6500], ["12.5", 12.5]] as const) assert.equal(parseNum(v), n, v);

  // Sorumlusu girilmemiş bölümde Kazanç onayı satırı numarasıyla söylenir; havuzda bekleyebilen aşama aktarılır.
  call({ action: "operation", operation: "Yeni Bölüm" });
  const kazanc = { operation: "Yeni Bölüm", status: "Kazanç onayı", gainType: "Parasal", gainAmount: "1.000", gainPeriod: "Yıllık" };
  assert.match(hata(kazanc), /^Satır 2: Kazanç onayı için bölümün sorumlusu ve onun yöneticisi/);
  assert.equal(hata({ ...kazanc, operation: "Mal Kabul" }), "");
  assert.equal(hata({ operation: "Yeni Bölüm", status: "Ön değerlendirme" }), "");
}

// 6) Takvimde olmayan gün ve alanı eksik istek reddedilir; liste boşalmaz. Boş liste bilerek gönderilebilir.
{
  for (const [from, to] of [["2099-02-30", "2099-03-02"], ["2099-02-01", "2099-02-31"], ["0000-00-00", "9999-99-99"]])
    assert.throws(() => call({ action: "leave", userId: "teknik", from, to }), /geçerli tarih/, from);
  call({ action: "leave", userId: "teknik", from: "2099-02-27", to: "2099-02-28" });
  assert.deepEqual(s.settings.leaves.teknik, { from: "2099-02-27", to: "2099-02-28" });
  call({ action: "leave", userId: "teknik" });
  assert.equal(s.settings.leaves.teknik, undefined, "izin silinir");
  const kampanya = { title: "Kış kampanyası", start: "2099-01-01", end: "2099-02-28" };
  assert.throws(() => call({ action: "defineCampaigns", campaigns: [{ ...kampanya, end: "2099-02-31" }] }), /tarihini kontrol/);
  call({ action: "defineCampaigns", campaigns: [kampanya] });
  call({ action: "defineLocations", locations: ["Hat 2"] });
  const odul = JSON.stringify(s.settings.rewards);
  for (const action of ["defineCampaigns", "defineLocations", "rewardSettings", "defineSynonyms"]) assert.throws(() => call({ action }), /Geçersiz istek/, action);
  assert.deepEqual([s.settings.campaigns.length, s.settings.locations, JSON.stringify(s.settings.rewards)], [1, ["Hat 2"], odul]);
  call({ action: "defineCampaigns", campaigns: [] });
  call({ action: "defineLocations", locations: [] });
  assert.deepEqual([s.settings.campaigns, s.settings.locations], [[], []]);
}

// 7) Tanımlar iki sekmede: adı yazılmamış satır eşlemeyi bozmaz, geri alma yalnız kendi değişikliğini ters çevirir.
{
  const D = (...a: string[]) => a.map((name) => ({ name, directorate: name ? "Lojistik" : "" }));
  const b = ucluBirlestir(D("Depo", "Kalite"), D("Depo", "Kalite", ""), D("Depo", "Kalite", "İade"));
  assert.deepEqual(b, { deger: D("Depo", "Kalite", "", "İade"), cakisma: 0 }, "yazılmakta olan satır kaymaz, ötekinin eklediği sona gelir");
  assert.deepEqual(ucluBirlestir(D("Depo", "Kalite"), D("Depo", ""), D("Depo", "Kalite", "İade")).deger, D("Depo", "", "İade"), "burada silinen silinir");
  assert.deepEqual(ucluBirlestir(D("Depo"), D("Depo", "", ""), D("Depo", "İade")).deger, D("Depo", "", "", "İade"));
  // Adı yazılmamış satır varken öteki sırayı değiştirdi: onun sırası kalır, adsız satır üstündekinin altında durur
  const sirali = (...y: string[]) => ucluBirlestir(D("Depo", "Kalite", "Sevk"), D(...y), D("Sevk", "Depo", "İade", "Kalite"));
  assert.deepEqual(sirali("Depo", "Kalite", "Sevk", ""), { deger: D("Sevk", "", "Depo", "İade", "Kalite"), cakisma: 0 }, "ötekinin sırası geri alınmaz");
  assert.deepEqual(sirali("Depo", "", "", "Kalite", "Sevk").deger, D("Sevk", "Depo", "", "", "İade", "Kalite"));
  assert.deepEqual(sirali("", "Depo", "Kalite", "Sevk").deger, D("", "Sevk", "Depo", "İade", "Kalite"));
  assert.deepEqual(sirali("Kalite", "Depo", "Sevk", "").deger, D("Kalite", "Depo", "Sevk", "", "İade"), "burada değişen sıra kalır");
  // Geri al: ucluBirlestir(kaydımızdan sonra, kaydımızdan önce, şimdi)
  assert.deepEqual(ucluBirlestir(["Hat 1", "Benim"], ["Hat 1"], ["Hat 1", "Benim", "Onun"]), { deger: ["Hat 1", "Onun"], cakisma: 0 });
  assert.deepEqual(ucluBirlestir(["palet, yük"], ["palet, yük", "hata, kusur"], ["palet, yük", "koli, kutu"]).deger.sort(), ["hata, kusur", "koli, kutu", "palet, yük"]);
}
// Görünmeyen karakter zorunlu alanı doldurmuş sayılmaz; görünen metin olduğu gibi saklanır.
{
  const bos = "\u200b\u2060\ufeff\u00ad\u200b \u3164";
  const no = call({ action: "create", title: "Görünmez karakter denemesi", problem: "Sorun metni", solution: "Çözüm metni", operation: "Mal Kabul" }, "calisan");
  const p = s.proposals.find((x: any) => x.id === no);
  assert.throws(() => call({ action: "reject", id: p.id, reason: bos, reasonCode: "Kapsam dışı" }, p.owner), /gerekçe/);
  assert.throws(() => call({ action: "comment", id: p.id, text: bos }, p.owner), /Mesajınızı/);
  const yeni = { action: "create", title: "Görünmez başlık", problem: "Sorun metni", solution: "Çözüm metni", operation: "Mal Kabul" };
  for (const alan of ["title", "problem", "solution"]) assert.throws(() => call({ ...yeni, [alan]: bos }, "calisan"), new RegExp("."), alan);
  assert.throws(() => call({ action: "operation", operation: bos }), /bölüm adı/);
  call({ action: "comment", id: p.id, text: "Tamam 👩\u200d🔧" }, p.owner);
  assert.ok(JSON.stringify(p).includes("👩\u200d🔧"), "emoji bozulmaz");
}
// Kaydedilip yanıtı yolda kaybolan satır: kimliği ekran verir, sunucu korur, gelen kayıtla tek satır olur.
{
  const kamp = { id: yeniSatirKimligi("k"), title: "Kalite ayı ", start: "2099-01-01", end: "2099-01-31" };
  call({ action: "defineCampaigns", campaigns: [kamp] });
  const kayitli = s.settings.campaigns;
  assert.deepEqual(ucluBirlestir<any>([], [kamp], kayitli), { deger: kayitli, cakisma: 0 }, "tek satır, bekleyen değişiklik yok");
  assert.deepEqual(ucluBirlestir<any>([], [{ ...kamp, title: "Kalite ayı 2" }], kayitli), { deger: [{ ...kayitli[0], title: "Kalite ayı 2" }], cakisma: 0 }, "sonradan yazılan kalır, ikinci satır olmaz");
  call({ action: "defineCampaigns", campaigns: [{ ...kamp, title: "Kalite ayı 2" }] });
  assert.equal(s.settings.campaigns.length, 1);
  call({ action: "defineCampaigns", campaigns: [{ ...kamp, id: "" }] });
  assert.match(s.settings.campaigns[0].id, /^k-[0-9a-f]{8}$/, "kimlik göndermeyen eski sekme çalışır");
  const bas = listOf(s, "rejectReasons");
  const ekle = (x: any) => call({ action: "defineList", key: "rejectReasons", items: [...bas, x] });
  const madde = { id: yeniSatirKimligi("m"), name: "Bütçe yok", active: true };
  ekle(madde);
  const sonra = s.settings.lists.rejectReasons;
  assert.equal(sonra.at(-1).id, madde.id, "liste maddesinin kimliği korunur");
  assert.deepEqual(ucluBirlestir<any>(bas, [...bas, madde], sonra), { deger: sonra, cakisma: 0 });
  ekle({ ...madde, id: "" });
  assert.match(s.settings.lists.rejectReasons.at(-1).id, /^butce-yok-/);
  // Aynı kimlik iki satırda: reddedilir, hiçbir şey yazılmaz. Kimliksiz satırlar (eski sekme) ayrı satırdır.
  const once = JSON.stringify(s.settings);
  const ayniKimlik = /Aynı satır iki kez/;
  assert.throws(() => call({ action: "defineCampaigns", campaigns: [kamp, { ...kamp, title: "Öteki ad" }] }), ayniKimlik);
  assert.throws(() => call({ action: "defineList", key: "rejectReasons", items: [...bas, madde, { ...madde, name: "Öteki neden" }] }), ayniKimlik);
  assert.throws(() => call({ action: "defineList", key: "rejectReasons", items: [...bas, { ...bas[0], name: "Kopya" }] }), ayniKimlik);
  const sinif = listOf(s, "categories");
  assert.throws(() => call({ action: "defineList", key: "categories", items: [{ ...sinif[0], subs: [{ id: "m-1", name: "Alt bir" }, { id: "m-1", name: "Alt iki" }] }, ...sinif.slice(1)] }), ayniKimlik);
  const puan = scoringOf(s);
  assert.throws(() => call({ action: "defineScoring", scoring: { ...puan, criteria: puan.criteria.map((c: any) => ({ ...c, id: "o-1" })) } }), ayniKimlik);
  const kural = { id: "r-1", minScore: 50, kind: "gift", value: 0, label: "Belge" };
  assert.throws(() => call({ action: "rewardSettings", settings: { enabled: true, rules: [kural, { ...kural, label: "Plaket" }] } }), ayniKimlik);
  assert.equal(JSON.stringify(s.settings), once);
  call({ action: "defineCampaigns", campaigns: [{ ...kamp, id: "" }, { ...kamp, id: "", title: "İkinci ad" }] });
  assert.equal(s.settings.campaigns.length, 2);
  // Addan üretilen kimlik ikizlenmez: adı değişmiş ölçütün eski adıyla ya da ilk 30 harfi aynı adlarla kimliksiz ölçüt eklenir.
  const olcut = (name: string, max: number, id?: string) => ({ ...(id ? { id } : {}), name, max, levels: [{ label: "a", points: 0 }, { label: "b", points: max }] });
  const puanla = (...criteria: any[]) => {
    call({ action: "defineScoring", scoring: { ...puan, criteria } });
    const k = s.settings.scoring.criteria.map((c: any) => c.id);
    assert.equal(new Set(k).size, k.length, String(k));
    call({ action: "defineScoring", scoring: s.settings.scoring }); // yazılan tablo yeniden kaydedilebilir
    return k;
  };
  assert.deepEqual(puanla(olcut("Fayda", 90, "etki"), olcut("Etki", 10)), ["etki", "etki-2"]);
  assert.deepEqual(puanla(olcut("Etki", 10), olcut("Fayda", 90, "etki")), ["etki-2", "etki"], "kayıtlı satırın kimliği değişmez");
  puanla(olcut("Uygulamanın kalıcılığı ve sürekliliği birinci yıl", 90), olcut("Uygulamanın kalıcılığı ve sürekliliği ikinci yıl", 10));
  // Kayıtta kalmış ikizler okunurken ayrılır, her okumada aynı biçimde; tablo yeniden kaydedilebilir.
  const ikizli = () => {
    const y = structuredClone(s);
    y.settings.scoring.criteria = [olcut("Bir", 50, "x"), olcut("İki", 30, "x"), olcut("Üç", 20, "x-2")];
    y.settings.campaigns = [{ ...kamp, id: "k-1111" }, { ...kamp, id: "k-1111", title: "Öteki" }];
    y.settings.lists.rejectReasons = [...bas, { id: "m-1", name: "Bir", active: true }, { id: "m-1", name: "İki", active: true }];
    y.settings.lists.categories = [{ ...sinif[0], subs: [{ id: "m-1", name: "Alt bir", active: true }, { id: "m-1", name: "Alt iki", active: true }] }, ...sinif.slice(1)];
    y.settings.rewards = { enabled: true, split: "equal", rules: [kural, { ...kural, label: "Plaket" }] };
    return migrateState(y, users) as any;
  };
  const a1 = ikizli().settings;
  assert.deepEqual(a1.scoring.criteria.map((c: any) => c.id), ["x", "x-3", "x-2"]);
  assert.deepEqual([a1.campaigns[1].id, a1.lists.rejectReasons.at(-1).id, a1.lists.categories[0].subs[1].id, a1.rewards.rules[1].id], ["k-1111-2", "m-1-2", "m-1-2", "r-1-2"]);
  assert.equal(JSON.stringify(ikizli().settings), JSON.stringify(a1));
  const y = ikizli();
  for (const b of [{ action: "defineScoring", scoring: a1.scoring }, { action: "defineCampaigns", campaigns: a1.campaigns }, { action: "defineList", key: "rejectReasons", items: a1.lists.rejectReasons }, { action: "rewardSettings", settings: a1.rewards }])
    applyCommand(y, b, by("admin"), users);
  assert.equal(y.settings.campaigns[1].id, "k-1111-2", "kaydedince kalıcı olur");
  // Ad yazılırken başkasının maddesi gelirse yazılan satır yerinde kalır; kayıtlı satırın adı silindiyse satır çoğalmaz.
  const A = (id: string, name: string) => ({ id, name });
  assert.deepEqual(ucluBirlestir([A("a", "Depo")], [A("a", "Depo"), A("m-1", "")], [A("a", "Depo"), A("b", "Onun")]).deger, [A("a", "Depo"), A("m-1", ""), A("b", "Onun")]);
  assert.deepEqual(ucluBirlestir([A("a", "Depo")], [A("a", "")], [A("a", "Depo"), A("b", "Onun")]).deger, [A("a", ""), A("b", "Onun")]);
}
console.log("siradaki-ocak: devir, aktarım, rapor kırılımı, yüzde ve bozuk istek geçti");
