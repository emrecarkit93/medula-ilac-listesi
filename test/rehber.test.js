const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('../src/rehber');

// Geçerli deneme numaraları (gerçek kişi değil)
const T1 = '10000000146', T2 = '10000000078', T3 = '10000000214';

test('ekle ve ara', () => {
  const r = {};
  assert.equal(H.ekle(r, T1, 'emine aysal', '2026-12-15'), 'eklendi');
  assert.equal(H.ekle(r, T2, 'Mehmet Yılmaz', '2026-12-10'), 'eklendi');
  assert.equal(H.ekle(r, T3, 'AYŞE EMİNOĞLU', '2026-12-01'), 'eklendi');
  assert.equal(H.ekle(r, '12345678901', 'X', ''), 'atlandi');
  assert.equal(H.ekle(r, T1, 'EMİNE AYSAL'), 'ayni');
  assert.equal(r[T1].ad, 'EMİNE AYSAL');
  assert.deepEqual(H.ara(r, 'emine').map(x => x.tc), [T1]);
  assert.deepEqual(H.ara(r, 'emin').map(x => x.tc), [T1, T3]);    // "EMİNE" ve "EMİNOĞLU"
  assert.deepEqual(H.ara(r, 'emi aysal').map(x => x.tc), [T1]);
  assert.deepEqual(H.ara(r, 'emi ays').map(x => x.tc), [T1, T3]);  // kelime sırası önemli değil
  assert.deepEqual(H.ara(r, 'yilmaz').map(x => x.tc), [T2]);       // Türkçe harf farkı yok sayılır
  assert.deepEqual(H.ara(r, '1000000007').map(x => x.tc), [T2]);
  assert.deepEqual(H.ara(r, 'zzz'), []);
});

test('Excel yapıştırma: başlıklı, ad ve soyad ayrı', () => {
  const t = `T.C. Kimlik No\tAdı\tSoyadı\tTelefon\n${T1}\tEmine\tAysal\t555\n${T2}\tMehmet\tYılmaz\t\n`;
  assert.deepEqual(H.ayristir(t), [{ tc: T1, ad: 'EMİNE AYSAL' }, { tc: T2, ad: 'MEHMET YILMAZ' }]);
});

test('CSV: başlıklı, ad soyad tek sütun, noktalı virgül', () => {
  const t = `Hasta Adı Soyadı;TC Kimlik;Doğum Tarihi\r\n"AYŞE EMİNOĞLU";${T3};01.01.1950\r\n`;
  assert.deepEqual(H.ayristir(t), [{ tc: T3, ad: 'AYŞE EMİNOĞLU' }]);
});

test('başlıksız satırlar ve geçersiz numara', () => {
  const t = `${T1}\tEMİNE AYSAL\t01.09.1953\n12345678901\tYANLIŞ NUMARA\n`;
  assert.deepEqual(H.ayristir(t), [{ tc: T1, ad: 'EMİNE AYSAL' }]);
});
