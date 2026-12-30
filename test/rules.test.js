const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../src/rules');
const D = require('../src/defaults');

const S = R.mergeSettings(D, {});
const d = s => R.parseDate(s);

test('4 iş günü: 19 Kasım 2026 Perşembe -> 24 Kasım Salı', () => {
  const hol = R.parseHolidays(S.tatiller);
  assert.equal(R.fmt(R.workdayLimit(d('19.11.2026'), 4, hol)), '24.11.2026');
  assert.equal(R.fmt(R.workdayLimit(d('15.12.2026'), 4, hol)), '18.12.2026');
  // Cumartesi: sayım pazartesiden başlar
  assert.equal(R.fmt(R.workdayLimit(d('19.12.2026'), 4, hol)), '24.12.2026');
  // Tatil atlanır: 28.10.2026 Çarşamba, 29 Ekim tatil
  assert.equal(R.fmt(R.workdayLimit(d('28.10.2026'), 4, hol)), '03.11.2026');
});

test('tatil aralıkları okunur', () => {
  const hol = R.parseHolidays(S.tatiller);
  assert.ok(hol.has('2026-05-28'));
  assert.ok(hol.has('2026-03-21'));
  assert.ok(!hol.has('2026-03-19'));
});

test('kutu sayısı örnekleri', () => {
  const kutu = (ad, doz, gun) => Math.ceil(R.parseDose(doz, 'Günde').gunluk * gun / R.parseBoxSize(ad) - 1e-9);
  assert.equal(kutu('CONCOR 5 MG 30 FILM TABLET', '1 x 1', 90), 3);
  assert.equal(kutu('GLIFOR 1000 MG 30 FILM TABLET', '2 x 1', 90), 6);
  assert.equal(kutu('ZYPREXA 10 MG 28 TB', '1 x 1', 90), 4);
  assert.equal(kutu('ZYPREXA 10 MG 28 TB', '1 x 1', 30), 2);
});

test('kutudaki adet ad içinden okunur', () => {
  assert.equal(R.parseBoxSize('LANSOR 30 MG 28 KAPSUL'), 28);
  assert.equal(R.parseBoxSize('PANTPAS 40 MG 28 ENTERIK KAPLI TABLET'), 28);
  assert.equal(R.parseBoxSize('DIAMICRON MR 60 MG 30 TABLET'), 30);
  assert.equal(R.parseBoxSize('BEMIKS 20 F.TB'), 20);
  assert.equal(R.parseBoxSize('ATORVASTATİN 20 MG 90 FİLM KAPLI TABLETİ'), 90);
  assert.equal(R.parseBoxSize('VENTOLIN 100 MCG INHALER'), null);
  assert.equal(R.parseBoxSize('X', '56'), 56);
  assert.equal(R.parseBoxSize('BELOC-ZOK 50 MG 20 KONT SAL FTB'), 20);
  assert.equal(R.parseBoxSize('ABITIGA 250 MG TABLET (120 ADET)'), 120);
  assert.equal(R.parseBoxSize('ACNEGEN 10 MG 30 YUM JELATIN KAP'), 30);
  assert.equal(R.parseBoxSize('GLIFOR XR 1000 MG 30 UZT SAL TB'), 30);
  assert.equal(R.parseBoxSize('DIAMICRON MR 60 MG 30 MR TB'), 30);
});

test('doz okuma ve etiket', () => {
  assert.equal(R.parseDose('2 x 1', 'Günde').etiket, 'Günde 2x1');
  assert.equal(R.parseDose('Günde 3 X 1').etiket, 'Günde 3x1');
  assert.equal(R.parseDose('1 x 1', '1 Haftada').etiket, 'Haftada 1x1');
  assert.equal(R.parseDose('1 x 0,5', 'GÜNDE').gunluk, 0.5);
  assert.equal(R.parseDose('1 x 1', '2 Günde').gunluk, 0.5);
  assert.equal(R.parseDose('', ''), null);
});

test('sınıflandırma', () => {
  assert.equal(R.classify('AUGMENTIN BID 1000 MG 14 FILM TABLET', '', S), 'antibiyotik');
  assert.equal(R.classify('ARVELES 25 MG 20 FILM TABLET', '', S), 'agri');
  assert.equal(R.classify('MUSCORIL 4 MG 20 KAPSUL', '', S), 'kas');
  assert.equal(R.classify('PANTPAS 40 MG 28 TABLET', '', S), 'mide');
  assert.equal(R.classify('BİZMOPEN 300 MG 56 ÇİĞNEME TABLETİ', '', S), 'mideAkut');
  assert.equal(R.classify('ASIST 600 MG 20 EFERVESAN TABLET', '', S), 'akut');
  assert.equal(R.classify('FUCIDIN %2 KREM 15 G', '', S), 'akut');
  assert.equal(R.classify('OMEGA 3 YUMUSAK JEL KAPSUL', '', S), 'diger');
  assert.equal(R.classify('BİLİNMEYEN İLAÇ', 'J01CR02', S), 'antibiyotik');
  assert.equal(R.classify('CONCOR 5 MG 30 FILM TABLET', '', S), 'diger');
  // Grip / soğuk algınlığı: adından, ATC kodundan veya etken maddeden
  assert.equal(R.classify('TYLOL HOT 500 MG 12 POSET', '', S), 'grip');
  assert.equal(R.classify('BRUFEN COLD&FLU 200 MG/30 MG FILMKAPLI TABLET, 20 ADET', 'M01AE51', S), 'grip');
  assert.equal(R.classify('GRIPAL 500/30 MG TABLET, 20 TABLET', 'N02BE51', S), 'grip');
  assert.equal(R.classify('TYLOL PLUS TABLET, 30 ADET', 'N02BE51', S, 'parasetamol, psödoefedrin hcl'), 'grip');
  assert.equal(R.classify('SINEKOD DAMLA', 'R05DB13', S), 'grip');
  assert.equal(R.classify('PAROL PLUS 30 TB', 'N02BE51', S, 'parasetamol, kafein'), 'ates');
  assert.equal(R.classify('FLUOKSETIN 20 MG 30 KAPSUL', 'N06AB03', S), 'diger');
  assert.equal(R.classify('EFEDRIN 50 MG AMPUL', 'C01CA26', S, 'efedrin hidroklorür'), 'diger');
});

test('T.C. kimlik kontrolü', () => {
  assert.equal(R.tcGecerli('10000000146'), true);
  assert.equal(R.tcGecerli('10000000147'), false);
  assert.equal(R.tcGecerli('01234567890'), false);
});

// Medula tablosuna benzer örnek
const TABLE = {
  headers: ['Barkod', 'İlaç Adı', 'Kullanım Dozu', 'Periyot', 'Rapor No', 'İlaç Alım Tarihi', 'Verilebileceği Tarih'],
  rows: [
    ['8690001', 'CONCOR 5 MG 30 FILM TABLET', '1 x 1', 'Günde', '', '20.09.2026', '17.12.2026'],        // raporsuz, sürekli, uygun
    ['8690002', 'GLIFOR 1000 MG 30 FILM TABLET', '2 x 1', 'Günde', '1234567', '20.09.2026', '01.01.2027'], // raporlu, -15 => 17.12
    ['8690003', 'LIPITOR 20 MG 28 TB', '1 x 1', 'Günde', '7654321', '01.10.2026', '04.01.2027'],     // raporlu, -15 => 20.12 > 18.12
    ['8690004', 'AUGMENTIN BID 1000 MG 14 FILM TABLET', '2 x 1', 'Günde', '', '01.12.2026', '08.12.2026'], // raporsuz antibiyotik
    ['8690005', 'PANTPAS 40 MG 28 TABLET', '1 x 1', 'Günde', '', '01.08.2026', '01.09.2026'],       // raporsuz mide, ilk alım (3 ay dışı)
    ['8690006', 'ARVELES 25 MG 20 FILM TABLET', '3 x 1', 'Günde', '999', '01.11.2026', '10.12.2026'], // raporlu ağrı -> max 2
    ['8690007', 'ASIST 600 MG 20 EFERVESAN TABLET', '1 x 1', 'Günde', '', '01.11.2026', '10.11.2026'], // akut
    ['8690001', 'CONCOR 5 MG 30 FILM TABLET', '1 x 1', 'Günde', '', '20.06.2026', '17.09.2026']         // eski satır, atılır
  ]
};

test('uçtan uca: tüm liste', () => {
  const { drugs } = R.rowsToDrugs(TABLE, S.basliklar);
  const res = R.evaluate(drugs, { settings: S, mode: 'tum', today: d('15.12.2026') });
  const inc = Object.fromEntries(res.included.map(x => [x.ad.split(' ')[0], x]));
  assert.deepEqual(Object.keys(inc).sort(), ['ARVELES', 'CONCOR', 'GLIFOR', 'PANTPAS']);
  assert.equal(inc.CONCOR.kutu, 3);
  assert.equal(inc.GLIFOR.kutu, 6);
  assert.equal(R.fmt(inc.GLIFOR.efektif), '17.12.2026');
  assert.equal(inc.PANTPAS.surekli, false);
  assert.equal(inc.PANTPAS.kutu, 2); // 30 gün / 28
  assert.equal(inc.ARVELES.kutu, 2);
  const exc = Object.fromEntries(res.excluded.map(x => [x.ad.split(' ')[0], x.neden]));
  assert.match(exc.LIPITOR, /Zamanı gelmedi \(20\.12\.2026/);
  assert.match(exc.AUGMENTIN, /Raporsuz antibiyotik/);
  assert.match(exc.ASIST, /Akut/);

  const txt = R.formatList('ayşe yılmaz', res.today, res.included, S);
  assert.equal(txt.split('\n')[0], 'AYŞE YILMAZ - İLAÇ LİSTESİ (15.12.2026)');
  assert.ok(txt.includes('CONCOR 5 MG 30 FILM TABLET - 3 kutu - Günde 1x1 - (17.12.2026)'));
  assert.ok(txt.includes('GLIFOR 1000 MG 30 FILM TABLET - 6 kutu - Günde 2x1 - (17.12.2026)'));
  assert.ok(txt.includes('PANTPAS 40 MG 28 TABLET - 2 kutu - Günde 1x1\n') || txt.endsWith('PANTPAS 40 MG 28 TABLET - 2 kutu - Günde 1x1'));
});

test('uçtan uca: yalnız raporlu', () => {
  const { drugs } = R.rowsToDrugs(TABLE, S.basliklar);
  const res = R.evaluate(drugs, { settings: S, mode: 'raporlu', today: d('15.12.2026') });
  assert.deepEqual(res.included.map(x => x.ad.split(' ')[0]).sort(), ['ARVELES', 'GLIFOR']);
});

// Gerçek Medula "Kullanılan İlaç Listesi" tablosunun düzeni
test('Medula tablo düzeni: barkod, Rap. Teşhisi, İlaç Kullanımı', () => {
  const T = {
    headers: ['', 'Reçete No', 'İlaç Adı', 'Reçete Tar.', 'İlaç Alım Tar.', 'Verilebileceği Tarih', 'Adet', 'İlaç Kullanımı', 'Rap. Teşhisi/ Rap. Tak. No', 'UK'],
    rows: [
      ['', '3SJ92XV', 'BELOC ZOK 50 MG.20 TB. (BETA BLOKOR) (8699786030367)', '15/12/2026', '15/12/2026', '02/04/2027', '5', 'Günde 1 x 1.0', '04.02 - 548424521', ''],
      ['', '3QLHY9I', 'TRENTAL CR 600 MG.20 FILM TB. (8699532151234)', '01/10/2026', '01/10/2026', '09/01/2027', '5', 'Günde 1 x 1.0', '04.04 - 550720044', ''],
      ['', '3QLHY9I', 'PLAVIX 75 MG 28 FTB (8699809097698)', '01/10/2026', '01/10/2026', '29/01/2027', '4', 'Günde 1 x 1.0', '04.02.1 - 548424521', '']
    ]
  };
  const { drugs, map } = R.rowsToDrugs(T, S.basliklar);
  assert.equal(map.ad, 2); assert.equal(map.verilebilecek, 5); assert.equal(map.doz, 7); assert.equal(map.rapor, 8);
  assert.equal(drugs[0].ad, 'BELOC ZOK 50 MG.20 TB. (BETA BLOKOR)');
  assert.equal(drugs[0].barkod, '8699786030367');
  assert.equal(drugs[0].raporlu, true);
  const res = R.evaluate(drugs, { settings: S, mode: 'tum', today: d('22.12.2026') });
  // TRENTAL: 09.01.2027 - 15 = 25.12.2026 Cuma; 22.12 Salı + 4 iş günü = 25.12 -> girer
  const tr = res.included.find(x => x.ad.startsWith('TRENTAL'));
  assert.equal(R.fmt(tr.efektif), '25.12.2026');
  assert.equal(R.gunAdi(tr.efektif), 'Cuma');
  assert.equal(R.parseBoxSize(tr.ad), 20);
  assert.equal(tr.kutu, 5);
  assert.equal(tr.doz.etiket, 'Günde 1x1');
  assert.deepEqual(res.excluded.map(x => x.ad.split(' ')[0]).sort(), ['BELOC', 'PLAVIX']);
});

test('Muskazon kas gevşetici: raporlu ve sürekli olsa da 2 kutu', () => {
  assert.equal(R.classify('MUSKAZON 250 MG/300 MG 30 TABLET', '', S), 'kas');
  const T = {
    headers: ['İlaç Adı', 'Verilebileceği Tarih', 'İlaç Kullanımı', 'Rap. Teşhisi/ Rap. Tak. No'],
    rows: [['MUSKAZON 250 MG/300 MG 30 TABLET (8699000000001)', '16/12/2026', 'Günde 3 x 1.0', '20.01 - 123456']]
  };
  const res = R.evaluate(R.rowsToDrugs(T, S.basliklar).drugs, { settings: S, mode: 'tum', today: d('15.12.2026') });
  assert.equal(res.included.length, 1);
  assert.equal(res.included[0].surekli, true);
  assert.equal(res.included[0].kutu, 2); // 3 x 90 / 30 = 9 olurdu
});

test('ağrı kesici ve kas gevşetici her zaman 2 kutu (az dozda ve doz okunamazsa da)', () => {
  const T = {
    headers: ['İlaç Adı', 'Verilebileceği Tarih', 'İlaç Kullanımı', 'Rap. Teşhisi/ Rap. Tak. No'],
    rows: [
      ['ARCOXIA 90 MG 28 FILM TABLET', '10/12/2026', 'Günde 1 x 1.0', '20.01 - 123456'], // 30 / 28 = 2 olurdu, 90 gün: 4
      ['MUSCORIL 4 MG 20 KAPSUL', '10/12/2026', 'Günde 1 x 0.5', '20.01 - 123456'],    // 1 olurdu
      ['TIZANIDIN 4 MG 30 TABLET', '10/12/2026', '', '20.01 - 123456']                  // doz yok
    ]
  };
  const res = R.evaluate(R.rowsToDrugs(T, S.basliklar).drugs, { settings: S, mode: 'tum', today: d('15.12.2026') });
  assert.deepEqual(res.included.map(x => x.kutu), [2, 2, 2]);
  assert.ok(res.included[2].uyarilar.includes('Doz okunamadı'));
  assert.ok(!res.included.some(x => x.uyarilar.some(u => /kutuyu elle/.test(u))));
  const S3 = R.mergeSettings(D, { agriKasMaxKutu: 3 });
  assert.equal(R.evaluate(R.rowsToDrugs(T, S3.basliklar).drugs, { settings: S3, mode: 'tum', today: d('15.12.2026') }).included[1].kutu, 3);
});

test('tiyokolşikosid içeren ilaç listeye girmez; elle eklenince 1 kutu olur', () => {
  const drugs = [
    // Tek etkenli, raporlu
    { ad: 'MUSCORIL 4 MG 20 KAPSUL', barkod: '1', etken: 'tiyokolşikosid', atc: 'M03BX05', verilebilecek: d('10.12.2026'), dozText: 'Günde 2 x 1', periyotText: '', kutuBoyuText: '20', raporlu: true },
    // Kombinasyon, raporsuz
    { ad: 'DEXCORIL 25/4 MG 20 EFERVESAN TABLET', barkod: '2', etken: 'deksketoprofen trometamol/tiyokolşikosid', atc: 'M01AE', verilebilecek: d('10.12.2026'), dozText: 'Günde 2 x 1', periyotText: '', kutuBoyuText: '20', raporlu: false },
    // Topikal jel, raporsuz
    { ad: 'MAJEZIK DUO %5 + %0.25 TOPIKAL JEL, 30 G', barkod: '3', etken: 'flurbiprofen/tiyokolşikosid', atc: 'M02AA19', verilebilecek: d('10.12.2026'), dozText: 'Günde 2 x 1', periyotText: '', kutuBoyuText: '', raporlu: false },
    // Tiyokolşikosid içermeyen kas gevşetici: listeye girer, 2 kutu
    { ad: 'SIRDALUD 6 MG 30 KAPSUL', barkod: '4', etken: 'tizanidin', atc: 'M03BX02', verilebilecek: d('10.12.2026'), dozText: 'Günde 1 x 1', periyotText: '', kutuBoyuText: '30', raporlu: true }
  ];
  const res = R.evaluate(drugs, { settings: S, mode: 'tum', today: d('15.12.2026') });
  // Tiyokolşikosid içerenler "Listeye girmeyenler" (excluded) bölümüne gider
  for (const ad of ['MUSCORIL', 'DEXCORIL', 'MAJEZIK DUO']) {
    const it = res.excluded.find(x => x.ad.startsWith(ad));
    assert.ok(it, ad + ' girmeyenlerde');
    assert.equal(it.tiyo, true, ad + ' tiyo');
    assert.ok(/Tiyokol/.test(it.neden), ad + ' neden: ' + it.neden);
    assert.ok(!res.included.some(x => x.ad.startsWith(ad)), ad + ' listeye girmez');
  }
  // SIRDALUD (tiyokolşikosid değil) listeye girer, 2 kutu
  const sir = res.included.find(x => x.ad.startsWith('SIRDALUD'));
  assert.ok(sir);
  assert.equal(sir.tiyo, false);
  assert.equal(sir.kutu, 2);
  // Elle eklenince (arama veya "Listeye girmeyenler" > Ekle) tiyokolşikosid 1 kutu olur
  const elle = R.elleIlac({ ad: 'MUSCORIL 4 MG 20 KAPSUL', barkod: '1', etken: 'tiyokolşikosid', atc: 'M03BX05', dozText: '2x1' }, { settings: S });
  assert.equal(elle.tiyo, true);
  assert.equal(elle.kutu, 1);
  assert.ok(!elle.uyarilar.some(u => /listeye girmez/.test(u)), 'tiyo elle eklenince girmez uyarısı olmaz');
  assert.ok(elle.uyarilar.some(u => /Tiyokol/.test(u)));
  // Ayarlardan akut kutu değişince elle eklenen tiyokolşikosid de ondan etkilenir
  const S2 = R.mergeSettings(D, { akutKutu: 2 });
  assert.equal(R.elleIlac({ ad: 'MUSCORIL 4 MG 20 KAPSUL', etken: 'tiyokolşikosid', dozText: '2x1' }, { settings: S2 }).kutu, 2);
});

test('kutudaki adet okunamazsa en son alımdaki adet yazılır', () => {
  const T = {
    headers: ['İlaç Adı', 'İlaç Alım Tar.', 'Verilebileceği Tarih', 'Adet', 'İlaç Kullanımı', 'Rap. Teşhisi/ Rap. Tak. No'],
    rows: [
      ['DEPAKIN 200 MG/ML ORAL COZELTI (8699000000011)', '01/09/2026', '10/12/2026', '3', 'Günde 2 x 1.0', '05.01 - 123456'],
      ['DEPAKIN 200 MG/ML ORAL COZELTI (8699000000011)', '01/06/2026', '10/09/2026', '2', 'Günde 2 x 1.0', '05.01 - 123456'],
      ['CONCOR 5 MG 30 FILM TABLET (8699228090041)', '01/09/2026', '10/12/2026', '1', 'Günde 1 x 1.0', '04.02 - 123456']
    ]
  };
  const res = R.evaluate(R.rowsToDrugs(T, S.basliklar).drugs, { settings: S, mode: 'tum', today: d('15.12.2026') });
  const dep = res.included.find(x => /DEPAKIN/.test(x.ad));
  assert.equal(dep.kutu, 3);
  assert.ok(dep.uyarilar.includes('Kutudaki adet okunamadı, son alımdaki adet yazıldı (3 kutu)'));
  assert.ok(!dep.uyarilar.some(u => /kutuyu elle/.test(u)));
  // Kutudaki adet biliniyorsa eski hesap: son alımdaki adet kullanılmaz
  assert.equal(res.included.find(x => /CONCOR/.test(x.ad)).kutu, 3);
  // Adet sütunu yoksa eski uyarı kalır
  const T2 = { headers: T.headers.filter(h => h !== 'Adet'), rows: T.rows.map(r => r.filter((_, i) => i !== 3)) };
  const dep2 = R.evaluate(R.rowsToDrugs(T2, S.basliklar).drugs, { settings: S, mode: 'tum', today: d('15.12.2026') }).included.find(x => /DEPAKIN/.test(x.ad));
  assert.equal(dep2.kutu, null);
  assert.ok(dep2.uyarilar.includes('Kutudaki adet okunamadı, kutuyu elle girin'));
});

test('eski kayıtlı ayarlara yeni ilaç adları eklenir, kullanıcının eklediği kalır', () => {
  const kayitli = { listeSurum: 1, anahtarlar: { kas: ['MUSCORIL', 'BENIM ILACIM'] }, basliklar: { rapor: ['RAPOR'] } };
  const a = R.mergeSettings(D, kayitli);
  assert.equal(R.listeleriGuncelle(a, kayitli, D), true);
  assert.ok(a.anahtarlar.kas.includes('MUSKAZON'));
  assert.ok(a.anahtarlar.kas.includes('BENIM ILACIM'));
  assert.equal(a.anahtarlar.kas.filter(x => x === 'MUSCORIL').length, 1);
  assert.ok(a.basliklar.rapor.includes('RAP. TESHISI'));
  assert.equal(R.listeleriGuncelle(a, a, D), false); // ikinci kez çalışmaz
});

test('ATC kodu ile sınıflandırma, liste satırında aç/tok bilgisi yok', () => {
  assert.equal(R.classify('BILINMEYEN MARKA 30 TABLET', 'M03BB53', S), 'kas');
  const drugs = [{ ad: 'BELOC-ZOK 50 MG 20 KONT SAL FTB', verilebilecek: d('16.12.2026'), dozText: 'Günde 1 x 1.0', periyotText: '',
    raporlu: true, barkod: '8699786030367', atc: 'C07AB02', etken: 'metoprolol süksinat', kullanim: 'Tok karnına', kutuBoyuText: '' }];
  const res = R.evaluate(drugs, { settings: S, mode: 'tum', today: d('15.12.2026') });
  assert.equal(res.included[0].etken, 'metoprolol süksinat');
  const txt = R.formatList('X', res.today, res.included, S);
  assert.ok(txt.includes('BELOC-ZOK 50 MG 20 KONT SAL FTB - 5 kutu - Günde 1x1'));
  assert.ok(!txt.includes('Tok'));
});

test('Rapor kontrolü: etken madde eşleşmesi ve bitiş tarihi notları', () => {
  const t = d('15.12.2026');
  const raporlar = [
    { takip: '548424521', bitis: '10/02/2027', etkenler: ['METOPROLOL SÜKSİNAT', 'KLOPİDOGREL BİSÜLFAT'] },
    { takip: '556113617', bitis: '30/09/2027', etkenler: ['VALSARTAN', 'HİDROKLOROTİYAZİD'] },
    { takip: '401122334', bitis: '01/06/2026', etkenler: ['BİSOPROLOL FUMARAT'] },
    { takip: '777', bitis: '', metin: 'RAPOR ... ETKIN MADDE: EZETIMIBE ROSUVASTATIN KALSIYUM' }
  ];
  const drugs = [
    { ad: 'PLAVIX', etken: 'clopidogrel', raporlu: true },
    { ad: 'CO-DIOVAN', etken: 'valsartan, hidroklorotiyazid', raporlu: true },
    { ad: 'CONCOR', etken: 'bisoprolol', raporlu: true },
    { ad: 'EZEROS', etken: 'rosuvastatin ve ezetimib', raporlu: true },
    { ad: 'LIPITOR', etken: 'atorvastatin kalsiyum', raporlu: true },
    { ad: 'PANTPAS', etken: 'pantoprazol', raporlu: false },
    { ad: 'BILINMEYEN', etken: '', raporlu: true }
  ];
  const s = R.raporKontrol(drugs, raporlar, { today: t, ay: 3 });
  const by = Object.fromEntries(s.map(x => [x.ad, x]));
  assert.equal(by.PLAVIX.durum, 'az');
  assert.equal(by.PLAVIX.kalanGun, 57);
  assert.ok(by.PLAVIX.uyari && by.PLAVIX.not.includes('57 gün'));
  assert.equal(by['CO-DIOVAN'].durum, 'var');
  assert.ok(!by['CO-DIOVAN'].uyari);
  assert.equal(by.CONCOR.durum, 'bitmis');
  assert.equal(by.EZEROS.durum, 'tarihsiz'); // metinden bulundu, bitiş okunamadı: uyarı
  assert.ok(by.EZEROS.uyari);
  assert.equal(by.LIPITOR.durum, 'yok');
  assert.ok(by.LIPITOR.uyari);
  assert.equal(by.PANTPAS.durum, 'yok');
  assert.ok(!by.PANTPAS.uyari);
  assert.equal(by.BILINMEYEN.durum, 'bilinmiyor');
  // Kombinasyonda tek bileşen yetmez
  assert.equal(R.raporKontrol([{ ad: 'X', etken: 'valsartan, amlodipin', raporlu: true }], raporlar, { today: t })[0].durum, 'yok');
});

test('Gargara, sprey, pastil gibi akut ilaçlar listeye girmez; inhaler ve göz damlası girer', () => {
  const akut = [['ANDOREX %0.15+%0.12 GARGARA (200 ML)', 'A01AD11'], ['AVAMYS 27,5 MCG/DOZ 120 DOZ NAZAL SPREY', 'R01AD12'],
    ['BENPAIN 1,5 MG/ML ORAL SPREY', ''], ['STREPSILS PASTIL', ''], ['OTOSPOR KULAK DAMLASI', '']];
  for (const [n, a] of akut) assert.equal(R.classify(n, a, S), 'akut', n);
  assert.equal(R.classify('FORAIR 12 MCG INHALER', 'R03AC13', S), 'diger');
  assert.equal(R.classify('XALATAN GOZ DAMLASI', 'S01EE01', S), 'diger');
  const drugs = [
    { ad: 'ANDOREX GARGARA 200 ML', verilebilecek: d('10.12.2026'), dozText: 'Günde 3 x 1', periyotText: '', raporlu: false, atc: 'A01AD11', kutuBoyuText: '' },
    { ad: 'DESMOVITAL BURUN SPREY', verilebilecek: d('10.12.2026'), dozText: 'Günde 1 x 1', periyotText: '', raporlu: true, atc: 'H01BA02', kutuBoyuText: '' }
  ];
  const res = R.evaluate(drugs, { settings: S, mode: 'tum', today: d('16.12.2026') });
  assert.ok(res.excluded.some(x => x.ad.startsWith('ANDOREX') && /Akut/.test(x.neden)));
  // Raporlu sprey listede kalır, uyarı alır
  const desmo = res.included.find(x => x.ad.startsWith('DESMOVITAL'));
  assert.ok(desmo && desmo.uyarilar.some(u => /Akut ilaç olabilir/.test(u)));
});

test('Tıbbi malzeme: şeker çubuğu ve iğne ucu raporda SGK kodu ile aranır; aşı adı kısaltılır', () => {
  assert.equal(R.malzemeTuru('FORA G 20 BLOOD GLUCOSE TEST STR.50'), 'seker');
  assert.equal(R.malzemeTuru('NOVOFINE 32G 4 MM INSULIN KALEMI IGNE UCU'), 'igne');
  assert.equal(R.malzemeTuru('VAXIGRIP ... ENJEKTOR IGNELI'), null);
  assert.equal(R.etkenKisa('1)a/california/7/2009 (h1n1)pdm09 benzeri suş', 'J07BB02'), 'grip (influenza) aşısı');
  const t = d('16.12.2026');
  const drugs = [
    { ad: 'ACCU CHEK PERFORMA 50 STRIP', verilebilecek: d('16.12.2026'), dozText: 'Günde 3 x 1', periyotText: '', raporlu: true, malzeme: 'seker', kutuBoyuText: '' },
    { ad: 'NOVOFINE 32G 4 MM', verilebilecek: d('16.12.2026'), dozText: 'Günde 4 x 1', periyotText: '', raporlu: true, malzeme: 'igne', kutuBoyuText: '' },
    { ad: 'VAXIGRIP 0.5 ML', verilebilecek: d('16.12.2026'), dozText: '', periyotText: '', raporlu: false, atc: 'J07BB02', kutuBoyuText: '' }
  ];
  const res = R.evaluate(drugs, { settings: S, mode: 'tum', today: t });
  const by = Object.fromEntries(res.included.map(x => [x.ad, x]));
  assert.equal(by['ACCU CHEK PERFORMA 50 STRIP'].kategori, 'malzeme');
  assert.equal(by['ACCU CHEK PERFORMA 50 STRIP'].kutuBoyu, 50);
  // Grip aşısı kendiliğinden listeye girmez, "Listeye girmeyenler" bölümünden 1 kutu eklenir
  assert.ok(!by['VAXIGRIP 0.5 ML']);
  const asi = res.excluded.find(x => x.ad === 'VAXIGRIP 0.5 ML');
  assert.match(asi.neden, /Grip aşısı/);
  assert.equal(asi.kutu, 1);
  assert.equal(asi.uyarilar.length, 0);
  const raporlar = [{ takip: '1', bitis: '01/02/2027', etkenler: ['SGKFOA SEKER OLCUM CIHAZ VE CUBUKLARI'] },
    { takip: '2', bitis: '01/12/2027', etkenler: ['SGKF5M IGNE UCU', 'SGKF1A INSULIN GLARJIN'] }];
  const k = Object.fromEntries(R.raporKontrol(res.included, raporlar, { today: t }).map(x => [x.ad, x]));
  assert.equal(k['ACCU CHEK PERFORMA 50 STRIP'].durum, 'az');
  assert.equal(k['NOVOFINE 32G 4 MM'].durum, 'var');
  // Kod yoksa bulunamaz
  assert.equal(R.raporKontrol([res.included[1]], [raporlar[0]], { today: t })[0].durum, 'yok');
});

test('İlaç ekle: adla arama ve elle eklenen ilacın kutu hesabı', () => {
  const kayit = (ad, ek) => Object.assign({ ad, n: R.norm(ad), e: '' }, ek || {});
  const idx = [
    kayit('PAROL 500 MG 30 TB', { sgk: true }),
    kayit('PAROL PLUS 30 TB', { sgk: true }),
    kayit('APRANAX FORT 550 MG 20 TB', { sgk: true }),
    kayit('PAROL 500 MG 20 TB (ESKI)', { sgk: true, pasif: true }),
    kayit('ASPAROL 500 MG', { sgk: true })
  ];
  const ara = q => R.ilacAra(idx, q).map(x => x.ad);
  assert.deepEqual(ara('parol 500'), ['PAROL 500 MG 30 TB', 'PAROL 500 MG 20 TB (ESKI)', 'ASPAROL 500 MG']);
  assert.equal(ara('p').length, 0);
  assert.deepEqual(ara('apranax'), ['APRANAX FORT 550 MG 20 TB']);

  const it = R.elleIlac({ ad: 'CONCOR 5 MG 30 FILM TABLET', atc: 'C07AB07', sgk: true }, { settings: S });
  assert.equal(it.gun, 30);
  assert.equal(it.kutu, null);
  assert.ok(it.uyarilar.includes('Dozu yazın (ör. 1x1)'));
  R.elleDoz(it, '2x1', S);
  assert.equal(it.doz.etiket, 'Günde 2x1');
  assert.equal(it.kutu, 2);
  assert.equal(it.uyarilar.length, 0);
  R.elleDoz(it, 'haftada 1x1', S);
  assert.equal(it.doz.etiket, 'Haftada 1x1');
  assert.equal(it.kutu, 1);
  // Medula biçimi: periyot ayrı alandan
  R.elleDoz(it, '1 x 2,0', S, '1 Günde');
  assert.equal(it.doz.etiket, 'Günde 1x2');
  assert.equal(it.kutu, 2);
  R.elleDoz(it, '1 x 1', S, '2 Haftada');
  assert.equal(it.doz.etiket, '2 Haftada 1x1');
  assert.equal(it.kutu, 1);
  R.elleDoz(it, '', S, '1 Günde');
  assert.equal(it.kutu, null);

  // Ateş düşürücü ağrı kesici 1 kutu, öteki ağrı kesici 2 kutu, ikisinde de uyarı
  const p = R.elleIlac({ ad: 'PAROL 500 MG 20 TB', atc: 'N02BE01', sgk: true }, { settings: S });
  R.elleDoz(p, '3x1', S);
  assert.equal(p.kutu, 1);
  assert.ok(!p.uyarilar.some(u => /listeye girmez/.test(u)));   // ateş düşürücü listeye girer, uyarı yok
  const ap = R.elleIlac({ ad: 'APRANAX FORT 550 MG 20 TB', atc: 'M01AE02', sgk: true }, { settings: S });
  R.elleDoz(ap, '2x1', S);
  assert.equal(ap.kutu, 2);
  assert.ok(ap.uyarilar.some(u => /ağrı kesici/.test(u)));
  // SGK listesinde olmayan ilaç
  assert.ok(R.elleIlac({ ad: 'X 10 MG 30 TB', sgk: false }, { settings: S }).uyarilar.some(u => /SGK/.test(u)));
});

test('Elle yazılan etken madde veya SGK kodu raporda aranır', () => {
  const t = d('16.12.2026');
  const rapor = { takip: '563937423', bitis: '10/06/2027', etkenler: ['SGKFDX METOPROLOL Ağızdan katı', 'SGKEQE AMLODIPIN Ağızdan katı'] };
  const ilac = e => ({ ad: 'SANELOC 50 MG', etken: e, raporlu: true });
  assert.equal(R.raporKontrol([ilac('')], [rapor], { today: t })[0].durum, 'bilinmiyor');
  assert.equal(R.raporKontrol([ilac('SGKFDX')], [rapor], { today: t })[0].durum, 'var');
  assert.equal(R.raporKontrol([ilac('metoprolol')], [rapor], { today: t })[0].durum, 'var');
  assert.equal(R.raporKontrol([ilac('SGKFDY')], [rapor], { today: t })[0].durum, 'yok');
});

test('grip, akut ilaç ve antibiyotik her zaman 1 kutu (sürekli olsa da)', () => {
  assert.equal(R.classify('METPAMID 10 MG 30 TABLET', 'A03FA01', S), 'akut');
  assert.equal(R.classify('ZOFRAN 8 MG 10 FILM TABLET', '', S), 'akut');
  const T = {
    headers: ['İlaç Adı', 'Verilebileceği Tarih', 'İlaç Kullanımı', 'Rap. Teşhisi/ Rap. Tak. No'],
    rows: [
      ['AUGMENTIN BID 1000 MG 14 FILM TABLET', '10/12/2026', 'Günde 3 x 1.0', '20.01 - 123456'],    // raporlu antibiyotik: listeye girer
      ['TYLOL HOT 500 MG 12 POSET', '10/12/2026', 'Günde 3 x 1.0', ''],
      ['METPAMID 10 MG 30 TABLET', '10/12/2026', 'Günde 3 x 1.0', ''],
      ['CONCOR 5 MG 30 FILM TABLET', '10/12/2026', 'Günde 1 x 1.0', '']
    ]
  };
  const res = R.evaluate(R.rowsToDrugs(T, S.basliklar).drugs, { settings: S, mode: 'tum', today: d('15.12.2026') });
  const by = Object.fromEntries(res.included.concat(res.excluded).map(x => [x.ad.split(' ')[0], x]));
  assert.equal(by.AUGMENTIN.kutu, 1);   // 3 x 90 / 14 = 20 olurdu
  assert.equal(by.AUGMENTIN.sabitKutu, true);
  assert.equal(by.TYLOL.kutu, 1);
  assert.equal(by.METPAMID.kutu, 1);
  assert.equal(by.CONCOR.kutu, 3);      // normal ilaç: 90 gün / 30
  assert.equal(by.CONCOR.sabitKutu, false);
  // Elle eklenen antibiyotik de 1 kutu; ayar değişirse ayardaki sayı
  assert.equal(R.elleDoz(R.elleIlac({ ad: 'KLAMOKS BID 1000 MG 10 TABLET', atc: 'J01CR02' }, { settings: S }), '2x1', S).kutu, 1);
  const S2 = R.mergeSettings(D, { akutKutu: 2 });
  assert.equal(R.elleDoz(R.elleIlac({ ad: 'KLAMOKS BID 1000 MG 10 TABLET', atc: 'J01CR02' }, { settings: S2 }), '2x1', S2).kutu, 2);
});

test('Vermidon gibi ateş düşürücü ve Dramamine gibi bulantı ilacı 1 kutu', () => {
  assert.equal(R.classify('VERMIDON 500 MG EFERVESAN TABLET, 20 ADET', 'N02BE01', S), 'ates');
  assert.equal(R.classify('VERMIDON TABLET, 20 ADET', '', S), 'ates');
  assert.equal(R.classify('NOVALGIN 500 MG 20 TB', 'N02BB02', S), 'ates');
  assert.equal(R.classify('VERMIDON HOT TEK DOZLUK TOZ ICEREN POSET, 12 ADET', 'N02BE51', S), 'grip');
  assert.equal(R.classify('DRAMAMINE 50 MG 5 TABLET', 'R06AA11', S), 'akut');
  assert.equal(R.classify('DRAMAMINE 50 MG 5 TABLET', '', S), 'akut');
  assert.equal(R.classify('ARVELES 25 MG 20 FILM TABLET', 'M01AE17', S), 'agri');
  assert.equal(R.classify('CONTRAMAL 50 MG 20 KAPSUL', 'N02AX02', S), 'agri');
  const T = {
    headers: ['İlaç Adı', 'Verilebileceği Tarih', 'İlaç Kullanımı', 'Rap. Teşhisi/ Rap. Tak. No'],
    rows: [
      ['VERMIDON 500 MG EFERVESAN TABLET, 20 ADET', '10/12/2026', 'Günde 3 x 1.0', '20.01 - 123456'],
      ['PAROL 500 MG 20 TB', '10/12/2026', 'Günde 3 x 1.0', '']
    ]
  };
  const res = R.evaluate(R.rowsToDrugs(T, S.basliklar).drugs, { settings: S, mode: 'tum', today: d('15.12.2026') });
  assert.equal(res.included.length, 2);             // raporlu Vermidon ve raporsuz Parol listeye girer
  assert.equal(res.included[0].kutu, 1);            // 3 x 90 / 20 = 14 olurdu
  assert.equal(res.included[1].ad, 'PAROL 500 MG 20 TB');
  assert.equal(res.included[1].kutu, 1);
  assert.equal(res.excluded.length, 0);
  const dr = R.elleDoz(R.elleIlac({ ad: 'DRAMAMINE 50 MG 5 TABLET', atc: 'R06AA11' }, { settings: S }), '3x1', S);
  assert.equal(dr.kutu, 1);
});

test('liste başlığında T.C. numarası; ilaç adındaki "(0)" silinir', () => {
  const T = {
    headers: ['İlaç Adı', 'Verilebileceği Tarih', 'İlaç Kullanımı', 'Rap. Teşhisi/ Rap. Tak. No'],
    rows: [['VERMIDON 500/30 MG TABLET 30 TABLET(0)', '10/12/2026', 'Günde 3 x 1.0', '20.01 - 123456']]
  };
  const drugs = R.rowsToDrugs(T, S.basliklar).drugs;
  assert.equal(drugs[0].ad, 'VERMIDON 500/30 MG TABLET 30 TABLET');
  assert.equal(drugs[0].barkod, '');
  const res = R.evaluate(drugs, { settings: S, mode: 'tum', today: d('17.12.2026') });
  const metin = R.formatList('Emin Karataş', d('17.12.2026'), res.included, S, '10000000146');
  assert.equal(metin.split('\n')[0], 'EMİN KARATAŞ (TC: 10000000146) - İLAÇ LİSTESİ (17.12.2026)');
  assert.equal(metin.split('\n')[1], '1. VERMIDON 500/30 MG TABLET 30 TABLET - 1 kutu - Günde 3x1');
  // T.C. yoksa başlık eskisi gibi
  assert.equal(R.formatList('Emin Karataş', d('17.12.2026'), [], S).split('\n')[0], 'EMİN KARATAŞ - İLAÇ LİSTESİ (17.12.2026)');
});

test('liste notu: listenin altına NOT ile eklenir', () => {
  const S = R.mergeSettings(D, {});
  const t = R.formatList('Ali Veli', new Date(2026, 11, 17), [], S, '', '  Parasını ödedi \n\n Yarın gelecek ');
  assert.equal(t, 'ALİ VELİ - İLAÇ LİSTESİ (17.12.2026)\n\nNOT: Parasını ödedi\nYarın gelecek');
  assert.equal(R.formatList('Ali Veli', new Date(2026, 11, 17), [], S, '', '   '), 'ALİ VELİ - İLAÇ LİSTESİ (17.12.2026)');
});

test('aynı ilacın farklı kutu boyutu tek ilaç sayılır (TRIBEKSOL 30 / 50)', () => {
  const satir = (ad, barkod, etken, ver) => ({ ad, barkod, etken, atc: 'A11DB', dozText: '1 x 1.0', periyotText: 'Günde', raporlu: false, verilebilecek: d(ver), verilebilecekText: ver });
  const drugs = [
    satir('TRIBEKSOL 30 FTB', '8699525091277', 'vitamin b1/b6/b12', '10.12.2026'),
    satir('TRIBEKSOL 50 FTB', '8699525097514', 'vitamin b1/b6/b12', '04.02.2027'),
    satir('EUTHYROX 25 MCG 50 TB', '8699808010032', 'levotiroksin sodyum', '10.12.2026'),
    satir('EUTHYROX 50 MCG 50 TB', '8699808010049', 'levotiroksin sodyum', '11.12.2026'),
    satir('PAROL 500 MG 20 TB', '1', 'parasetamol', '01.12.2026'),
    satir('PAROL 500 MG 30 TB', '2', 'parasetamol', '12.12.2026')
  ];
  const res = R.evaluate(drugs, { settings: S, mode: 'tum', today: d('15.12.2026') });
  assert.deepEqual(res.included.map(x => x.ad), ['EUTHYROX 25 MCG 50 TB', 'EUTHYROX 50 MCG 50 TB', 'PAROL 500 MG 30 TB']);
  assert.equal(res.excluded.length, 1);
  assert.equal(res.excluded[0].ad, 'TRIBEKSOL 50 FTB');
  assert.match(res.excluded[0].neden, /^Zamanı gelmedi .*Aynı ilacın diğer kutusu: TRIBEKSOL 30 FTB/);
  assert.ok(res.included[2].uyarilar.some(u => /diğer kutusu: PAROL 500 MG 20 TB/.test(u)));
  // Etken madde bilinmezse ilaç adının ilk kelimesi ve doz kullanılır
  assert.equal(R.dedupe([{ ad: 'TRIBEKSOL 30 FTB', verilebilecek: d('10.12.2026') }, { ad: 'TRIBEKSOL 50 FTB', verilebilecek: d('04.02.2027') }]).length, 1);
  assert.equal(R.dedupe([{ ad: 'CORASPIN 100 MG', verilebilecek: d('10.12.2026') }, { ad: 'CORASPIN 300 MG', verilebilecek: d('04.02.2027') }]).length, 2);
});

test('antiasit (Rennie) akut mide ilacıdır: listeye girmez, elle eklenirse 1 kutu', () => {
  assert.equal(R.classify('RENNIE 680/80 MG 48 CIGNEME TB', 'A02AD01', S, 'kalsiyum karbonat'), 'mideAkut');
  assert.equal(R.classify('RENNIE 680 80 MG 48 CIGNEME TB.', '', S), 'mideAkut');
  assert.equal(R.classify('RENNIE DUO 100 ML SUSP', 'A02BX13', S), 'mideAkut');
  assert.equal(R.classify('TALCID 500 MG 40 CIGNEME TB', 'A02AD04', S), 'mideAkut');
  assert.equal(R.classify('PANTPAS 40 MG 28 TABLET', 'A02BC02', S), 'mide');
  const res = R.evaluate([{ ad: 'RENNIE 680 80 MG 48 CIGNEME TB.', atc: 'A02AD01', dozText: '3 x 1', periyotText: 'Günde', raporlu: false, verilebilecek: d('10.12.2026'), satirlar: [] }],
    { settings: S, mode: 'tum', today: d('15.12.2026') });
  assert.equal(res.included.length, 0);
  assert.equal(res.excluded[0].kutu, 1);
  assert.equal(R.elleIlac({ ad: 'RENNIE 680 80 MG 48 CIGNEME TB.', atc: 'A02AD01' }, { settings: S }).kutu, 1);
  // Kayıtlı eski ayarlar güncellenince antiasit listesi gelir
  const eski = R.mergeSettings(D, { listeSurum: 6, anahtarlar: { mideAkut: ['BIZMOPEN', 'CIGNEME'] } });
  R.listeleriGuncelle(eski, { listeSurum: 6 }, D);
  assert.ok(eski.anahtarlar.antiasit.includes('RENNIE'));
  assert.ok(eski.atc.mideAkut.includes('A02A'));
});

test('Rapor kontrol: etken madde kodu karşılaştırılır', () => {
  const t = d('16.12.2026');
  const r1 = { takip: '111', bitis: '10/06/2027', etkenler: ['SGKF98 KLOPIDOGREL HIDROJEN SULFAT Ağızdan katı'] };
  const r2 = { takip: '222', bitis: '10/09/2027', etkenler: ['SGKFUY VALSARTAN Ağızdan katı', 'HIDROKLOROTIAZID'] };
  const k = (d0, rs) => R.raporKontrol([d0], rs, { today: t })[0];
  // Kod eşleşir: ad farklı yazılsa da (clopidogrel / klopidogrel) raporda var
  const a = k({ ad: 'PLAVIX 75 MG 28 FTB', etken: 'clopidogrel', etkenKod: ['SGKF98'], raporlu: true }, [r1, r2]);
  assert.equal(a.durum, 'var');
  assert.equal(a.eslesme, 'kod');
  assert.equal(a.kod, 'SGKF98');
  assert.ok(/kod SGKF98/.test(a.not) && !a.uyari);
  // Kombinasyon ilacın kodu (SGKFUZ) raporda yok, adla eşleşir: uyarı verir
  const b = k({ ad: 'CO-DIOVAN 320/25 MG', etken: 'valsartan, hidroklorotiyazid', etkenKod: ['SGKFUZ'], raporlu: true }, [r1, r2]);
  assert.equal(b.durum, 'var');
  assert.equal(b.eslesme, 'ad');
  assert.ok(b.kodUyari && b.uyari && /SGKFUZ/.test(b.not));
  // Kod yok, ad yok: raporda yok
  const c = k({ ad: 'CONCOR 5 MG', etken: 'bisoprolol', etkenKod: ['SGKEUD'], raporlu: true }, [r1, r2]);
  assert.equal(c.durum, 'yok');
  assert.ok(/SGKEUD/.test(c.not));
  // Kodu olmayan yeni ilaç: eski gibi etken madde adı ile aranır
  const r3 = { takip: '333', bitis: '10/09/2027', etkenler: ['SGKXYZ EMPAGLIFLOZIN Ağızdan katı'] };
  assert.equal(k({ ad: 'JARDIANCE 10 MG', etken: 'empagliflozin', raporlu: true }, [r3]).durum, 'var');
  // Etken adı bilinmese de kodu varsa aranır
  assert.equal(k({ ad: 'X', etken: '', etkenKod: ['SGKF98'], raporlu: true }, [r1]).durum, 'var');
  // Kod dizisi ve O / 0 ayrımı
  assert.deepEqual(R.ilacKodlari({ etkenKod: 'SGKFOA SGKF0A' }), ['SGKFOA', 'SGKF0A']);
  assert.deepEqual([...R.raporKodlari({ etkenler: ['sgkf98 x'], metin: 'SGKBILGI SGKFI5' })].sort(), ['SGKF98', 'SGKFI5']);
});

test('Rapor kontrol: kodu olmayan ilacın kodu rapordan öğrenilir', () => {
  const t = d('16.12.2026');
  const rapor = { takip: '541828023', bitis: '29/01/2027', etkenler: [
    'SGKEUK BRIMONIDIN Oftalmik yok 29/01/2026 11:14',
    'SGKFAN LATANOPROST+TIMOLOL MALEAT Oftalmik yok 29/01/2026 11:14',
    'SGKGB1 EMPAGLIFLOZIN Ağızdan katı yok 29/01/2026 11:14'] };
  const k = d0 => R.raporKontrol([d0], [rapor], { today: t })[0];
  assert.equal(k({ ad: 'JARDIANCE 10 MG', etken: 'empagliflozin', raporlu: true }).ogrenilenKod, 'SGKGB1');
  assert.equal(k({ ad: 'XALACOM', etken: 'latanoprost, timolol maleat', raporlu: true }).ogrenilenKod, 'SGKFAN');
  // Tek etkenli timolol, kombinasyon satırının kodunu almaz
  assert.equal(k({ ad: 'TIMOLOL GOZ DAMLASI', etken: 'timolol maleat', raporlu: false }).ogrenilenKod, '');
  // Kodu olan ilaçta öğrenme yapılmaz
  assert.equal(k({ ad: 'BRIMOLIX', etken: 'brimonidin', etkenKod: ['SGKEUK'], raporlu: false }).ogrenilenKod, '');
});

test('yazıcı çıktısı: tablo, not, tarih sütunu yalnız gerekince, özel karakterler zararsız', () => {
  const { listeHtml } = require('../src/yazdir');
  const bugun = new Date(2026, 11, 17);
  const it = [{ ad: 'A <b>&', kutu: 3, doz: { etiket: 'Günde 1x1' }, efektif: bugun }, { ad: 'B', kutu: null }];
  const h = listeHtml(R.listeVerisi('Ali Veli', bugun, it, S, '10000000146', 'Parasını ödedi\n<i>'));
  assert.match(h, /<h1>ALİ VELİ<\/h1>/);
  assert.match(h, /17\.12\.2026<\/b>TC: 10000000146/);
  assert.match(h, /A &lt;b&gt;&amp;<\/td><td class="kutu"><b>3<\/b><\/td><td class="doz">Günde 1x1/);
  assert.match(h, /<b>\?<\/b><\/td><td class="doz">Doz \?/);
  assert.match(h, /NOT:<\/b> Parasını ödedi<br>&lt;i&gt;/);
  assert.ok(!h.includes('Yazılma tarihi'));
  it[1].efektif = new Date(2026, 11, 20);
  assert.match(listeHtml(R.listeVerisi('Ali', bugun, it, S)), /Yazılma tarihi[\s\S]*20\.12\.2026/);
});

test('Enfluvir ve Vaxigrip grupları listeye girmez, öteki aşılar girer', () => {
  const db = require('../data/ilaclar.json').ilaclar;
  const t = d('16.12.2026');
  const ilac = (ad, atc, etken, raporlu) => ({ ad, atc, etken: etken || '', raporlu: !!raporlu, verilebilecek: t, dozText: 'Günde 2 x 1', periyotText: '', kutuBoyuText: '10' });
  const bak = x => R.evaluate([x], { settings: S, mode: 'tum', today: t });
  let antiviral = 0, asi = 0;
  for (const r of Object.values(db)) {
    const av = /^J05A(H|X25)/.test(r[2]), as = /^J07BB/.test(r[2]);
    if (!av && !as) continue;
    if (av) antiviral++; else asi++;
    const res = bak(ilac(r[0], r[2], R.etkenKisa(r[1], r[2]), true));
    assert.equal(res.included.length, 0, r[0]);
    assert.match(res.excluded[0].neden, av ? /^Grip \/ soğuk/ : /^Grip aşısı/, r[0]);
    assert.equal(res.excluded[0].kutu, 1, r[0]);
  }
  assert.ok(antiviral > 20 && asi > 10);
  // ATC bilinmiyorsa addan bulunur
  assert.equal(bak(ilac('ENFLUVIR 75 MG 10 KAP', '')).excluded.length, 1);
  assert.equal(bak(ilac('VAXİGRİP TETRA 0,5 ML', '')).excluded.length, 1);
  // Grip aşısı olmayan aşı ve grip dışı antiviral listeye girer
  assert.equal(bak(ilac('PREVENAR 13', 'J07AL02')).included.length, 1);
  assert.equal(bak(ilac('ASIVIRAL 800 MG 25 TABLET', 'J05AB01', 'asiklovir')).included.length, 1);
  // Kayıtlı eski ayarlara yeni kelimeler eklenir
  const D = require('../src/defaults');
  const eski = { listeSurum: 7, atc: { grip: ['R05X'] }, anahtarlar: { grip: ['GRIP'] } };
  const a = R.mergeSettings(D, eski);
  R.listeleriGuncelle(a, eski, D);
  assert.ok(a.atc.grip.includes('J05AH') && a.anahtarlar.grip.includes('ENFLUVIR'));
});

test('benzer ilaç uyarısı: ortak etken madde bulunur, ilgisiz ilaçlar eşleşmez', () => {
  const db = Object.values(require('../data/ilaclar.json').ilaclar);
  const f = ad => { const r = db.find(x => x[0].startsWith(ad)); assert.ok(r, ad); return { ad: r[0], etken: R.etkenKisa(r[1], r[2]), atc: r[2], etkenKod: String(r[5] || '').split(' ') }; };
  const ortak = (a, b) => { const x = R.benzerIlaclar([f(a), f(b)]); return x.length ? x[0].ortak.join(', ') : ''; };
  assert.equal(ortak('APIKOBAL 30', 'APIKOBAL PLUS'), 'vitamin B1, vitamin B6, vitamin B12');
  assert.equal(ortak('D-COLEFOR 50.000 I.U. YUM', 'DEVIT-3 20.000'), 'vitamin D');
  assert.equal(ortak('DEVIT-3 50000', 'D-COLEFOR 20.000 IU 14'), 'vitamin D');  // colecalciferol = vitamin d3
  assert.match(ortak('ATOR 20', 'ALVASTIN 40'), /atorvastatin/);
  assert.match(ortak('CORASPIN 100', 'ECOPIRIN 150'), /asetilsalisilik/);
  assert.match(ortak('NOVORAPID', 'NOVOMIX'), /aspart/);
  // Aynı SGK kodu (SGKFVF) ama ilgisiz; iki ayrı insülin; iki ayrı vitamin; iki ayrı tuzu ortak ilaç
  assert.equal(ortak('D-COLEFOR 20.000 IU 14', 'APIKOBAL PLUS'), '');
  assert.equal(ortak('LANTUS', 'NOVORAPID'), '');
  assert.equal(ortak('APIKOBAL 30', 'DEVIT-3 50.000'), '');
  assert.equal(ortak('CONCOR', 'BELOC'), '');
  const b = (a, c) => R.benzerIlaclar([a, c]).length;
  assert.equal(b({ ad: 'A', etken: 'losartan potasyum' }, { ad: 'B', etken: 'diklofenak potasyum' }), 0);
  assert.equal(b({ ad: 'A', etken: 'valsartan/hidroklorotiyazid' }, { ad: 'B', etken: 'hydrochlorothiazide' }), 1);
  assert.equal(b({ ad: 'A', etken: 'vitamin b1' }, { ad: 'B', etken: 'vitamin b12' }), 0);
  assert.equal(b({ ad: 'A', etken: 'rosuvastatin' }, { ad: 'B', etken: 'rosuvastatinkalsiyum' }), 1);
  // Etken maddesi bilinmiyorsa markaya bakılır; bilinmeyen iki farklı ilaç eşleşmez
  assert.equal(b({ ad: 'APIKOBAL 30 FTB', etken: '' }, { ad: 'APIKOBAL PLUS', etken: '' }), 1);
  assert.equal(b({ ad: 'TRENTAL CR 600 MG', etken: '' }, { ad: 'TRENTAL-CR 600 MG', etken: 'pentoksifilin' }), 1);
  assert.equal(b({ ad: 'D-COLEFOR 20.000', etken: '' }, { ad: 'D-VITANOL', etken: '' }), 0);
  assert.equal(b({ ad: 'XYZA 30 FTB', etken: '' }, { ad: 'QWER 20 TB', etken: '' }), 0);
  assert.equal(b({ ad: 'STRIP', malzeme: 'seker' }, { ad: 'STRIP', malzeme: 'seker' }), 0);
});

test('vitaminler Rapor Kontrol\'de birbirine karışmaz', () => {
  const db = Object.values(require('../data/ilaclar.json').ilaclar);
  // D, E, C ve K vitamini B vitamini kodunu (SGKFVF, SGKFVG, SGKFVH) taşımaz
  assert.deepEqual(db.filter(r => /^(A11CC|A11G|A11H|B02BA)/.test(r[2]) && /SGKFV[FGH]/.test(r[5] || '')).map(r => r[0]), []);
  assert.equal(db.find(r => r[0].startsWith('D-COLEFOR 20.000 IU 14'))[5], 'SGKEVD SGKGCU');
  assert.equal(db.find(r => r[0].startsWith('APIKOBAL PLUS'))[5], 'SGKFVF');
  const t = d('16.12.2026');
  const durum = (etken, rapor) => R.raporKontrol([{ ad: 'X', etken, raporlu: true }], [{ takip: '1', bitis: '01/12/2027', etkenler: [rapor] }], { today: t })[0].durum;
  assert.equal(durum('vitamin d3', 'VITAMIN B12'), 'yok');
  assert.equal(durum('kolekalsiferol (vitamin d3)', 'VITAMIN B1'), 'yok');
  assert.equal(durum('vitamin b1', 'VITAMIN B12'), 'yok');
  assert.equal(durum('vitamin d3', 'KOLEKALSIFEROL'), 'var');
  assert.equal(durum('kolekalsiferol', 'VITAMIN D3'), 'var');
  assert.equal(durum('vitamin b12', 'VITAMIN B12'), 'var');
});

test('CYPLOS ARVOHALER dozlarının etken maddesi, ATC ve SGK kodu aynıdır', () => {
  const c = Object.values(require('../data/ilaclar.json').ilaclar).filter(r => r[0].startsWith('CYPLOS ARVOHALER'));
  assert.equal(c.length, 3);
  for (const r of c) assert.deepEqual([r[1], r[2], r[5]], ['salmeterol ksinofoat ve flutikazon propiyonat', 'R03AK06', 'SGKFNP'], r[0]);
});

test('Pinix, Lomotil, Diafuryl ve Dicetel grupları listeye girmez; ilk üçü elle eklenince 3 aylık yazılmaz', () => {
  const db = Object.values(require('../data/ilaclar.json').ilaclar);
  const bak = (x, ek) => R.evaluate([Object.assign({ dozText: '3 x 1', periyotText: 'Günde', raporlu: true, verilebilecek: d('10.12.2026'), satirlar: [] }, x, ek)],
    { settings: S, mode: 'tum', today: d('15.12.2026') });
  const f = ad => { const r = db.find(x => x[0].startsWith(ad)); assert.ok(r, ad); return { ad: r[0], etken: r[1], atc: r[2] }; };
  for (const [ad, kutu] of [['PINIX', 3], ['SIMFLAT 30', 3], ['LOMOTIL 20', 5], ['LOPERMID', 5], ['DIAFURYL FORT 200 MG 16', 6], ['ERCEFURYL', 8]]) {
    for (const x of [f(ad), { ad: f(ad).ad }]) {   // ATC ve etken madde bilinmese de addan bulunur
      const i = bak(x).excluded[0];
      assert.match(i ? i.neden : '', /Pinix, Lomotil, Diafuryl grubu/, ad);
      assert.match(bak(x, { raporlu: false }).excluded[0].neden, /Diafuryl grubu/, ad);
      assert.ok(i.surekli, ad);
      assert.equal(i.gun, 30, ad);
      assert.equal(i.kutu, kutu, ad);
    }
  }
  // Şurup: son alımda 3 kutu alınmış olsa da 1 kutu
  assert.equal(bak(f('DIAFURYL 200 MG/5 ML'), { sonAdet: 3 }).excluded[0].kutu, 1);
  // Grupta olmayan ilaçlar eskisi gibi 90 günlük
  for (const ad of ['CONCOR 5', 'SPASMOMEN', 'METEOSPASMYL']) assert.equal(bak(f(ad)).included[0].gun, 90, ad);
  // Dicetel grubu: raporlu, raporsuz ve yalnız adı bilinirken
  const dic = db.filter(x => x[2] === 'A03AX04' && x[3]);
  assert.ok(dic.length > 20);
  for (const r of dic) for (const x of [{ ad: r[0], etken: r[1], atc: r[2] }, { ad: r[0] }]) for (const raporlu of [true, false]) {
    const e = bak(x, { raporlu }).excluded[0];
    assert.match(e ? e.neden : '', /Dicetel grubu/, r[0]);
  }
  for (const ad of ['DICETEL 50', 'PINIX']) assert.ok(R.elleIlac(f(ad), { settings: S }).uyarilar.some(u => /elle eklendi/.test(u)));
  // Yalnız bu gruplar etkilenir: SGK listesindeki öteki ilaçlardan hiçbiri adı yüzünden gruba girmez
  for (const r of db.filter(x => x[3])) {
    const e = bak({ ad: r[0], etken: r[1], atc: r[2] });
    const o = e.included[0] || e.excluded[0];
    assert.equal(o.ucAyYok, /^(A03AX13|A07DA|A07AX03)/.test(r[2]), r[0]);
    assert.equal(o.listeDisi, /^A03AX04/.test(r[2]), r[0]);
  }
  // Kayıtlı eski ayarlara yeni listeler gelir
  const eski = { listeSurum: 8, atc: { grip: ['R05X'] }, anahtarlar: { grip: ['GRIP'] } };
  const a = R.mergeSettings(D, eski);
  R.listeleriGuncelle(a, eski, D);
  assert.ok(a.atc.ucAyYok.includes('A07AX03') && a.anahtarlar.listeDisi.includes('DICETEL'));
});
