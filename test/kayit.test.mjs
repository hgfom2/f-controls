import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyEntry, reconcile } from '../lib/kayit/verify.js';

const pms = [
  { room_no: '512', guests: 'AHMET GUR', agency: 'A' },
  { room_no: '612', guests: 'AHMET GURSOY / AYSE GURSOY', agency: 'A' },
  { room_no: '710', guests: 'SELIM ÇELIK', agency: 'B' },
  { room_no: '711', guests: 'ENGIN  OZGENC / SEMIHA OZGENC', agency: 'B' }
];

test('birebir uyum: Türkçe karakter, çift boşluk, sıra ve unvan fark etmez', () => {
  assert.equal(verifyEntry({ room: '710', name: 'Selim Çelik' }, pms).sonuc, 'uyumlu');
  assert.equal(verifyEntry({ room: '710', name: 'CELIK Selim' }, pms).sonuc, 'uyumlu');
  assert.equal(verifyEntry({ room: '711', name: 'Bay Engin Ozgenc' }, pms).sonuc, 'uyumlu');
  assert.equal(verifyEntry({ room: ' 512 ', name: 'ahmet gur' }, pms).sonuc, 'uyumlu');
});

test('hata 3: belgede Mehmet Demir, PMS 710 odasında Selim Çelik -> kırmızı', () => {
  const r = verifyEntry({ room: '710', name: 'Mehmet Demir' }, pms);
  assert.equal(r.sonuc, 'farkli');
  assert.deepEqual(r.pmsNames, ['SELIM ÇELIK']);
});

test('hata 2: 512 Ahmet Gur ↔ 612 Ahmet Gursoy', () => {
  // doğru oda: yeşil
  assert.equal(verifyEntry({ room: '512', name: 'Ahmet Gur' }, pms).sonuc, 'uyumlu');
  // Gur için 612 girilirse: isim başka odada birebir eşleşiyor -> kırmızı ve doğru oda önerilir
  const wrong = verifyEntry({ room: '612', name: 'Ahmet Gur' }, pms);
  assert.equal(wrong.sonuc, 'farkli');
  assert.deepEqual(wrong.suggestions, [{ room_no: '512', name: 'AHMET GUR' }]);
  // Gursoy için 512 girilirse de kırmızı değil sarı değil: doğru oda 612 önerilir
  const wrong2 = verifyEntry({ room: '512', name: 'Ahmet Gursoy' }, pms);
  assert.equal(wrong2.sonuc, 'farkli');
  assert.equal(wrong2.suggestions[0].room_no, '612');
});

test('kısmi veya benzer isim sarı; bilinçli onay gerekir', () => {
  assert.equal(verifyEntry({ room: '612', name: 'Gursoy' }, pms).sonuc, 'benzer');
  assert.equal(verifyEntry({ room: '710', name: 'Selim Celikoglu' }, pms).sonuc, 'benzer');
  assert.equal(verifyEntry({ room: '710', name: 'Selim Yildiz' }, pms).sonuc, 'farkli'); // aynı ad, farklı soyad
  assert.equal(verifyEntry({ room: '710', name: 'Selim Celi' }, pms).sonuc, 'benzer');
});

test('çok kişili odada herhangi bir misafir eşleşir', () => {
  const r = verifyEntry({ room: '612', name: 'Ayse Gursoy' }, pms);
  assert.equal(r.sonuc, 'uyumlu'); assert.equal(r.matched, 'AYSE GURSOY');
});

test('listede olmayan oda: istisna, isim başka odada ise öneri', () => {
  const a = verifyEntry({ room: '999', name: 'Selim Celik' }, pms);
  assert.equal(a.sonuc, 'listede_yok');
  assert.deepEqual(a.suggestions, [{ room_no: '710', name: 'SELIM ÇELIK' }]);
  assert.deepEqual(verifyEntry({ room: '999', name: 'Zeki Murat' }, pms).suggestions, []);
});

test('boş giriş', () => {
  assert.equal(verifyEntry({ room: '', name: 'X' }, pms).sonuc, 'hata');
  assert.equal(verifyEntry({ room: '512', name: '  ' }, pms).sonuc, 'hata');
});

test('mutabakat: onaysız PMS odaları ve açık istisnalar', () => {
  const entries = [
    { tur: 'onay', oda_no: '512' }, { tur: 'onay', oda_no: '710' },
    { tur: 'istisna', oda_no: '999', durum: 'acik' }, { tur: 'istisna', oda_no: '888', durum: 'kapandi' }
  ];
  const r = reconcile(pms, entries);
  assert.deepEqual([r.total, r.confirmed], [4, 2]);
  assert.deepEqual(r.missing.map(x => x.room_no), ['612', '711']);
  assert.equal(r.openExceptions.length, 1); assert.equal(r.closedExceptions.length, 1);
});
