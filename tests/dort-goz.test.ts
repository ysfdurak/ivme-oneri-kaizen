// Denetim IVM-02 / IVM-03 (24 Aralık 2026): kazancı giren, işi kendine devredip onaylayamaz; ödülü ödenmiş öneri iptal edilemez.
import assert from 'node:assert/strict';
import { applyCommand } from '../lib/workflow';
import { initialState, DEMO_USERS } from '../lib/seed';
import { STAGES } from '../lib/model';
const users: any[] = DEMO_USERS.map(u => ({ ...u, directorate: 'Lojistik Müdürlüğü', active: 1 }));
const by = (id: string) => users.find(u => u.id === id)!;
const s: any = initialState();
const call = (b: any, u: any, us = users) => applyCommand(s, b, u, us);
// Değerlendiren kişi müdür rolünde (bm.k durumu): kazancı kendisi girer, onay kendi müdürüne düşer
const mudurDeg = { ...by('operasyon'), role: 'manager' };
const us = users.map(u => (u.id === 'operasyon' ? mudurDeg : u));
const kazancaGetir = (baslik: string, problem: string, solution: string) => {
  const id = call({ action: 'create', title: baslik, problem, solution, operation: 'Mal Kabul' }, by('kazanc'), us);
  const p = s.proposals.find((x: any) => x.id === id);
  call({ action: 'accept', id }, by('on'), us);
  call({ action: 'accept', id }, mudurDeg, us);
  call({ action: 'addAction', id, title: 'Pilot', owner: 'operasyon', due: '2099-11-02' }, mudurDeg, us);
  call({ action: 'actionUpdate', id, itemId: p.actions[0].id, status: 'Tamamlandı' }, mudurDeg, us);
  return p;
};
const kazanc = (id: string) => ({ action: 'gain', id, amount: 120000, cost: 0, period: 'Yıllık', type: 'Parasal', before: '2', after: '1', explanation: 'Ayda 40 saat işçilik kazancı.' });
{
  const p = kazancaGetir('Rampada çift sayım', 'Mal kabulde koliler iki kez sayılıyor.', 'Tek sayım ve barkod doğrulaması yapılsın.');
  if (p.owner !== 'operasyon') call({ action: 'transfer', id: p.id, owner: 'operasyon', reason: 'Kazancı o girecek' }, by('admin') || users[0], us);
  call(kazanc(p.id), mudurDeg, us);
  assert.equal(p.status, STAGES[5]); assert.equal(p.gain.by, 'operasyon'); assert.notEqual(p.owner, 'operasyon');
  assert.throws(() => call({ action: 'transfer', id: p.id, owner: 'operasyon', reason: 'Ben bakayım' }, mudurDeg, us), /Kazancı giren kişi onaylayamaz/);
  // Eski kayıtta iş zaten girene devredilmiş olabilir: onay yine reddedilir
  const asil = p.owner; p.owner = 'operasyon';
  assert.throws(() => call({ action: 'gainApprove', id: p.id }, mudurDeg, us), /Kazancı giren kişi onaylayamaz/);
  assert.ok(!p.gain.approved);
  p.owner = asil; call({ action: 'gainApprove', id: p.id }, us.find(u => u.id === asil), us);
  assert.equal(p.gain.approved, true); assert.notEqual(p.gain.approver, p.gain.by);
}
{
  const p = kazancaGetir('Forklift şarj sırası', 'Akü bekleyen operatörler vardiya başında kuyrukta kalıyor.', 'Şarj planı panoya asılsın, dönüşümlü takılsın.');
  if (p.owner !== 'mudur') call({ action: 'transfer', id: p.id, owner: 'mudur', reason: 'Kazancı müdür girecek' }, users[0], us);
  call(kazanc(p.id), by('mudur'), us);
  assert.equal(p.owner, 'operasyon', 'ilk onay değerlendirende');
  p.gain.by = 'kazanc'; // giren üçüncü bir kişi
  call({ action: 'gainApprove', id: p.id }, mudurDeg, us);
  assert.equal(p.gain.evaluatorApproval.by, 'operasyon');
  assert.throws(() => call({ action: 'transfer', id: p.id, owner: 'operasyon', reason: 'Hızlansın' }, mudurDeg, us), /İlk kazanç onayını veren/);
  // Ödül ödendiyse iptal kapalı; ödenmediyse açık
  s.rewards = [{ id: 'OD-1', proposalId: p.id, status: 'Ödendi' }];
  const once = p.status;
  assert.throws(() => call({ action: 'cancel', id: p.id, reason: 'Yanlış tık' }, users[0], us), /Ödülü ödenmiş öneri iptal edilemez/);
  assert.equal(p.status, once); assert.equal(p.gain.valid, true);
  s.rewards[0].status = 'Bekliyor';
  call({ action: 'cancel', id: p.id, reason: 'Vazgeçildi' }, users[0], us);
  assert.equal(p.status, 'İptal edildi');
}
{
  // Yetkili başka kimse yoksa süreç kilitlenmez (tek yöneticili ilk kurulum)
  const tek = us.map(u => (['admin', 'manager'].includes(u.role) && u.id !== 'operasyon' ? { ...u, active: 0 } : u));
  const p = kazancaGetir('Strech film israfı', 'Palet sarımında tur sayısı kişiden kişiye değişiyor.', 'Makineye standart program yüklensin.');
  p.status = STAGES[5]; p.owner = 'operasyon'; p.gain = { ...kazanc(p.id), approved: false, valid: true, by: 'operasyon', previous: [] };
  call({ action: 'gainApprove', id: p.id }, mudurDeg, tek);
  assert.equal(p.gain.approved, true);
}
{
  // Eski dosya aktarımı kişiyi kendi yöneticisi yapabiliyordu (1 Ocak 2027): ikinci onay yine başkasına gider.
  const kendi = us.map(u => (u.id === 'operasyon' ? { ...mudurDeg, manager: 'operasyon' } : u));
  const deg = kendi.find(u => u.id === 'operasyon')!;
  const onaya = (baslik: string, ekip: any[]) => {
    const p = kazancaGetir(baslik, 'Sorun: ' + baslik, 'Çözüm: ' + baslik);
    p.evaluator = 'operasyon'; p.owner = 'operasyon'; p.status = STAGES[5];
    p.gain = { ...kazanc(p.id), approved: false, valid: true, by: 'kazanc', evaluatorPending: true, previous: [] };
    call({ action: 'gainApprove', id: p.id }, deg, ekip);
    return p;
  };
  let p = onaya('Koridor aydınlatması sensörlü olsun', kendi);
  assert.equal(p.gain.approved, false, 'tek tıkla iki onay bitmez');
  assert.equal(p.status, STAGES[5]); assert.equal(p.owner, 'admin');
  call({ action: 'gainApprove', id: p.id }, kendi.find(u => u.id === 'admin')!, kendi);
  assert.equal(p.gain.approved, true); assert.equal(p.gain.approver, 'admin');
  // Değerlendiren kazancı kendisi girdiyse de onay başkasında
  p = kazancaGetir('El terminali şarj dolabı', 'Terminaller vardiya ortasında kapanıyor.', 'Yedek pilli dolap konsun.');
  p.owner = 'operasyon'; p.evaluator = 'operasyon';
  call(kazanc(p.id), deg, kendi);
  assert.equal(p.status, STAGES[5]); assert.equal(p.owner, 'admin');
  // Başka yetkili yoksa akış durmaz, tek onayla geçtiği geçmişe yazılır
  const tek = kendi.map(u => (u.id !== 'operasyon' && ['admin', 'manager', 'director', 'gm'].includes(u.role) ? { ...u, active: 0 } : u));
  p = onaya('Rampa kapısı fitili yenilensin', tek);
  assert.equal(p.gain.approved, true);
  assert.ok(p.history.some((h: any) => /tek kişinin onayıyla geçti/.test(h.text)));
  // Müdürü tanımsız değerlendiren: ileti çıkış yolunu söyler
  const mudursuz = { ...mudurDeg, manager: '' };
  const id = call({ action: 'create', title: 'Paletlere renk kodu', problem: 'Paletler karışıyor, yanlış hatta gidiyor.', solution: 'Renkli bant çekilsin.', operation: 'Mal Kabul' }, by('kazanc'), us);
  call({ action: 'accept', id }, by('on'), us);
  assert.throws(() => call({ action: 'accept', id }, mudursuz, us), /müdürü tanımlı değil\. Kullanıcılar › Düzenle/);
}
console.log('Dört göz: kazancı giren onaylamaz, iki onay iki kişi, ödülü ödenmiş öneri iptal edilmez.');
