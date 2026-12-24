// Denetim IVM-05 (24 Aralık 2026): öneren, ön değerlendirme başlamadan önerisini geri çekebilir ve düzeltebilir; sonrası kapalı.
import assert from 'node:assert/strict';
import { applyCommand } from '../lib/workflow';
import { initialState, DEMO_USERS } from '../lib/seed';
import { translate } from '../lib/i18n';
import { STAGES, ownerCanChange } from '../lib/model';
const users: any[] = DEMO_USERS.map(u => ({ ...u, directorate: 'Lojistik Müdürlüğü', active: 1 }));
const by = (id: string) => users.find(u => u.id === id)!;
const s: any = initialState();
const call = (b: any, u: any) => applyCommand(s, b, u, users);
const get = (id: any) => s.proposals.find((x: any) => x.id === id);
const calisan = users.find(u => u.role === 'employee')!, baska = by('kazanc');
const yeni = (ek: any = {}, kim = calisan) => call({ action: 'create', title: 'Rampada bekleme', problem: 'Kamyonlar rampada sıra bekliyor.', solution: 'Randevu tahtası asılsın.', operation: 'Mal Kabul', ...ek }, kim);
const duzelt = { title: 'Rampa 3 bekleme', problem: 'Kamyonlar rampa 3 önünde sıra bekliyor.', solution: 'Randevu tahtası asılsın.' };

// Geri çekme: gerekçe istemez, kayıt silinmez, geçmişte kim ve ne zaman görünür; yeniden işleme açık değildir
{
  const id = yeni(), p = get(id);
  assert.equal(ownerCanChange(p, calisan.id), true);
  assert.throws(() => call({ action: 'withdraw', id }, baska), /yetkiniz yok/);
  assert.throws(() => call({ action: 'withdraw', id }, by(p.owner)), /yetkiniz yok/, 'değerlendirici başkasının önerisini geri çekemez');
  call({ action: 'withdraw', id, reason: 'İki kez girmişim' }, calisan);
  assert.equal(p.status, 'İptal edildi'); assert.equal(p.owner, '');
  assert.match(p.history.map((h: any) => h.text).join('\n'), /Öneri geri çekildi: İki kez girmişim/);
  assert.equal(p.history[0].actor, calisan.id);
  assert.throws(() => call({ action: 'withdraw', id }, calisan), /değerlendirme başladı|artık/);
}
// Düzeltme: eski metin geçmişte kalır, aşama ve sorumlu değişmez, kısa metin reddedilir
{
  const id = yeni(), p = get(id), owner = p.owner;
  assert.throws(() => call({ action: 'editOwn', id, ...duzelt }, baska), /yetkiniz yok/);
  assert.throws(() => call({ action: 'editOwn', id, ...duzelt, problem: 'kısa' }, calisan), /en az 10/);
  assert.throws(() => call({ action: 'editOwn', id, title: p.title, problem: p.problem, solution: p.solution }, calisan), /değişiklik yok/i);
  call({ action: 'editOwn', id, ...duzelt }, calisan);
  assert.deepEqual([p.title, p.problem, p.status, p.owner], [duzelt.title, duzelt.problem, STAGES[0], owner]);
  assert.match(p.history[0].text, /Önceki başlık: Rampada bekleme · Önceki mevcut durum: Kamyonlar rampada sıra bekliyor\./);
  assert.ok(!/Önceki çözüm/.test(p.history[0].text), 'değişmeyen alan yazılmaz');
  assert.equal(ownerCanChange(p, calisan.id), true, 'düzeltme değerlendirmeyi başlatmış sayılmaz');
}
// Değerlendirme başladıysa ikisi de kapanır: yorum, yönlendirme, kabul, revizyondan dönen öneri
const basla: Record<string, (id: any) => void> = {
  yorum: id => call({ action: 'comment', id, text: 'Hangi rampa?' }, by(get(id).owner)),
  yonlendirme: id => call({ action: 'forward', id, operation: 'Sevkiyat', reason: 'Sevkiyat konusu' }, by(get(id).owner)),
  kabul: id => call({ action: 'accept', id, notDuplicate: 'Başka bir rampanın konusu' }, by(get(id).owner)),
  revizyon: id => { call({ action: 'revision', id, reason: 'Rampa numarası yaz' }, by(get(id).owner)); call({ action: 'resubmit', id, problem: duzelt.problem, solution: duzelt.solution }, calisan); },
};
for (const [ad, f] of Object.entries(basla)) {
  const id = yeni({ title: 'Deneme ' + ad }); f(id);
  assert.equal(ownerCanChange(get(id), calisan.id), false, ad);
  assert.throws(() => call({ action: 'withdraw', id }, calisan), /değerlendirme başladı/, ad);
  assert.throws(() => call({ action: 'editOwn', id, ...duzelt }, calisan), /değerlendirme başladı/, ad);
}
// Önerenin kendi yorumu değerlendirmeyi başlatmaz; adına giren kişi de düzeltebilir; acil risk bu yoldan kapatılamaz
{
  const id = yeni(); call({ action: 'comment', id, text: 'Fotoğrafı yarın eklerim.' }, calisan);
  assert.equal(ownerCanChange(get(id), calisan.id), true);
  const amir = by('mudur');
  const id2 = yeni({ onBehalfOf: calisan.id }, amir);
  assert.equal(ownerCanChange(get(id2), amir.id), true); assert.equal(ownerCanChange(get(id2), calisan.id), true);
  const id3 = yeni({ urgent: true });
  assert.throws(() => call({ action: 'withdraw', id: id3 }, calisan), /değerlendirme başladı/);
}
// Anonim öneride geçmiş metni önerenin adını taşımaz
{
  const id = yeni({ anonymous: true }), p = get(id);
  call({ action: 'withdraw', id, reason: calisan.name + ' vazgeçti' }, calisan);
  assert.ok(!p.history[0].text.includes(calisan.name) && !p.history.some((h: any) => h.text.includes(calisan.name)));
}
// İngilizce ekranda geçmiş satırı çevrilir, kullanıcının yazdığı metin çevrilmez
assert.equal(translate('Öneri düzeltildi. Önceki başlık: Rampada bekleme · Önceki çözüm: Tahta', 'en'), 'Proposal edited. Previous title: Rampada bekleme · Previous solution: Tahta');
assert.equal(translate('Öneri geri çekildi: İki kez girmişim', 'en'), 'Proposal withdrawn: İki kez girmişim');
console.log('geri çekme ve düzeltme: tamam');
