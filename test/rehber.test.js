const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('../src/rehber');
const Y = require('../src/yedek');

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

test('xlsx satırları: alt çizgili başlık, adsız numara alınmaz, not sütunu', () => {
  const satirlar = [
    ['hasta_ad', 'hasta_soyad', 'hasta_tc', 'hasta_gsm_1', 'Not'],
    ['Emine', 'Aysal', T1, '5551112233', 'Kızı alır'],
    ['', '', T2, '0 0', ''],
    ['-', '0', T3, '', ''],
    ['Ayşe', 'Eminoğlu', T3, '', '']
  ];
  assert.deepEqual(H.ayristir(satirlar), [{ tc: T1, ad: 'EMİNE AYSAL', not: 'Kızı alır' }, { tc: T3, ad: 'AYŞE EMİNOĞLU' }]);
});

test('hasta notu: yaz, aramada görün, içe aktarmada korun, sil', () => {
  const r = {};
  H.ekle(r, T1, 'Emine Aysal');
  assert.equal(H.notYaz(r, T1, '  İlaçlarını   kızı alır '), true);
  assert.equal(H.ara(r, 'emine')[0].not, 'İlaçlarını kızı alır');
  assert.equal(H.ekle(r, T1, 'EMİNE AYSAL', '2026-12-17'), 'ayni');
  assert.equal(r[T1].not, 'İlaçlarını kızı alır');
  assert.equal(H.notYaz(r, T2, 'x'), false);
  H.notYaz(r, T1, '');
  assert.equal(H.ara(r, 'emine')[0].not, '');
});

test('yedek: parola ile açılır, düz metin içermez, yanlış parola ve bozuk dosya reddedilir', () => {
  const r = {};
  H.ekle(r, T1, 'Emine Aysal', '2026-12-17', 'Kızı alır');
  const y = Y.paketle(r, 'doğru parola');
  assert.deepEqual(Y.ac(y, 'doğru parola'), r);
  assert.ok(!y.includes(T1) && !y.includes('AYSAL'));
  assert.throws(() => Y.ac(y, 'yanlış parola'), /Parola yanlış/);
  const bozuk = JSON.parse(y);
  bozuk.veri = 'AAAA' + bozuk.veri.slice(4);
  assert.throws(() => Y.ac(JSON.stringify(bozuk), 'doğru parola'), /dosya bozuk/);
  assert.throws(() => Y.ac('{}', 'x'), /yedeği değil/);
  assert.throws(() => Y.ac('PK..', 'x'), /yedeği değil/);
});

test('yedeği birleştir: var olan not korunur, yeni tarihli ad kalır, geçersiz kayıt alınmaz', () => {
  const r = {};
  H.ekle(r, T1, 'Emine Aysal', '2026-12-20', 'Buradaki not');
  H.ekle(r, T2, 'Mehmet Yılmaz', '2026-12-01');
  const say = H.birlestir(r, {
    [T1]: { ad: 'EMİNE ESKİ', son: '2026-12-10', not: 'Yedekteki not' },
    [T2]: { ad: 'MEHMET YENİ', son: '2026-12-15', not: 'Not' },
    [T3]: { ad: 'AYŞE EMİNOĞLU', son: '' },
    '12345678901': { ad: 'X', son: '' },
    '10000000000': null
  });
  assert.deepEqual(say, { eklendi: 1, guncellendi: 1, ayni: 1, atlandi: 2 });
  assert.deepEqual(r[T1], { ad: 'EMİNE AYSAL', son: '2026-12-20', not: 'Buradaki not' });
  assert.deepEqual(r[T2], { ad: 'MEHMET YENİ', son: '2026-12-15', not: 'Not' });
  assert.equal(r[T3].ad, 'AYŞE EMİNOĞLU');
});
