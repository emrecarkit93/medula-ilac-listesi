// Yapay zeka rapor kontrolü testleri. Gerçek API çağrılmaz: yerel sahte sunucu Claude API gibi cevap verir.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const R = require('../src/rules');
const Y = require('../src/yapayzeka');

const RAPOR_METNI = [
  'Rapor Bilgileri',
  'Rapor Takip No\t:\t600000001\tRapor Tarihi\t:\t01/12/2026',
  'T.C. Kimlik No\t:\t12345678901\tAdı Soyadı\t:\tAYŞE KARA',
  'Doğum Tarihi\t:\t15/03/1950\tCinsiyet\t:\tKadın',
  'Düzenleme Türü\t:\tUzman Hekim Raporu',
  'Tanı Kodu\tTanı Adı\tBaşlangıç\tBitiş',
  'E78.0\tSaf hiperkolesterolemi\t01/12/2026\t01/12/2027',
  'Dr. Adı Soyadı\tBranş\tDiploma No',
  'MEHMET KAYA\tKardiyoloji\t123456',
  'Açıklamalar',
  'LDL 195 mg/dL (10.11.2026), 201 mg/dL (20.11.2026). Hasta Ayşe Hanım. Dr. Ali Veli. Tel 0532 123 45 67',
  'Etkin Madde Kodu\tEtkin Madde Adı\tForm\tTedavi Şeması',
  'SGKTST\tROSUVASTATİN+EZETİMİB\tAğızdan katı\tGünde 1 x 1',
].join('\n');

test('Rapor özeti: kişisel bilgiler silinir, tanı ve açıklama kalır', () => {
  const o = R.raporOzeti(RAPOR_METNI, { gizle: ['AYŞE KARA'], today: R.ymd(2026, 12, 21) });
  for (const yasak of ['12345678901', 'KARA', 'AYŞE', 'Ayşe', 'MEHMET', 'KAYA', 'Ali Veli', '0532', '123456']) {
    assert.ok(!o.includes(yasak), `${yasak} özette kaldı:\n${o}`);
  }
  for (const kalan of ['yaş 76', 'Kadın', 'Uzman Hekim Raporu', 'E78.0', 'Saf hiperkolesterolemi', 'Kardiyoloji', 'LDL 195 mg/dL', 'SGKTST', 'Günde 1 x 1']) {
    assert.ok(o.includes(kalan), `${kalan} özette yok:\n${o}`);
  }
});

test('SUT araması etken madde ile ilgili maddeyi bulur', () => {
  assert.strictEqual(Y.sutAra('KLOPIDOGREL HIDROJEN SULFAT')[0].no, '4.2.15');
  assert.strictEqual(Y.sutAra('EMPAGLIFLOZIN')[0].no, '4.2.74');
  assert.strictEqual(Y.sutAra('statin')[0].no, '4.2.28');
  assert.match(Y.sutOku('4.2.28'), /LDL düzeyinin 190 mg\/dL/);
  assert.match(Y.sutOku('4.2.28.A'), /^SUT 4\.2\.28 /);
  assert.match(Y.sutOku('EK-4/F'), /Desmopressin/);
  // Uzun madde kelime ile okunur, üstü çizili eski metin yoktur
  const k = Y.sutOku('4.2.14', { kelime: 'imatinib' });
  assert.match(k, /İmatinib/);
  assert.ok(k.length < 17000);
  assert.ok(!/~~/.test(Y.sutOku('4.2.1')));
  assert.match(Y.sutOku('9.9.9'), /bulunamadı/);
});

// Sahte Claude API: 1. istekte SUT okur, 2. istekte sonucu bildirir.
function sahteSunucu(cevaplar) {
  const istekler = [];
  const sunucu = http.createServer((req, res) => {
    let govde = '';
    req.on('data', d => { govde += d; });
    req.on('end', () => {
      istekler.push({ yol: req.url, baslik: req.headers, govde: govde ? JSON.parse(govde) : null });
      const c = cevaplar(istekler.length, istekler[istekler.length - 1]);
      res.writeHead(c.durum || 200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(c.govde));
    });
  });
  return new Promise(r => sunucu.listen(0, '127.0.0.1', () => r({ sunucu, istekler, adres: `http://127.0.0.1:${sunucu.address().port}` })));
}
const mesaj = (icerik, stop) => ({
  id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: icerik, stop_reason: stop,
  usage: { input_tokens: 100, output_tokens: 50, cache_read_input_tokens: 10, cache_creation_input_tokens: 0 },
});

test('Yapay zeka kontrolü: SUT okunur, sonuç döner, kişisel bilgi gönderilmez', async () => {
  const { sunucu, istekler, adres } = await sahteSunucu(n => ({
    govde: n === 1
      ? mesaj([{ type: 'tool_use', id: 'tu_1', name: 'sut_oku', input: { madde: '4.2.28' } }], 'tool_use')
      : mesaj([{ type: 'tool_use', id: 'tu_2', name: 'sonuc_bildir', input: {
        ilaclar: [{ ilac: 'EZEROS 10/10 MG', sonuc: 'uygun', sut_maddesi: '4.2.28', gerekce: 'LDL 190 üstü, uzman hekim raporu var.', eksikler: [] }],
        genel_not: '' } }], 'tool_use'),
  }));
  try {
    const ozet = R.raporOzeti(RAPOR_METNI, { gizle: ['AYŞE KARA'] });
    const r = await Y.kontrolEt({
      anahtar: 'sk-ant-test', model: 'claude-opus-5-5', adres,
      rapor: { ozet, baslangic: '01/12/2026', bitis: '01/12/2027' },
      ilaclar: [{ ad: 'EZEROS 10/10 MG', etken: 'ROSUVASTATIN+EZETIMIB', kodlar: ['SGKTST'], atc: 'C10BA06', doz: 'Günde 1x1', kutu: 3 }],
    });
    assert.ok(r.ok, r.hata);
    assert.strictEqual(r.sonuc.ilaclar[0].sonuc, 'uygun');
    assert.strictEqual(istekler.length, 2);
    const ilk = istekler[0];
    assert.match(ilk.yol, /^\/v1\/messages/);
    assert.strictEqual(ilk.baslik.authorization, 'Bearer sk-ant-test');
    assert.match(ilk.baslik['anthropic-beta'], /server-side-fallback-2026-07-01/);
    assert.strictEqual(ilk.govde.fallbacks, 'default');
    assert.strictEqual(ilk.govde.output_config.effort, 'high');
    assert.ok(ilk.govde.tools.some(t => t.name === 'sonuc_bildir' && t.strict === true));
    const tum = JSON.stringify(istekler.map(i => i.govde));
    for (const yasak of ['12345678901', 'KARA', 'MEHMET', '0532']) assert.ok(!tum.includes(yasak), yasak + ' gönderildi');
    assert.ok(tum.includes('LDL 195 mg/dL'));
    // 2. istekte SUT metni araç sonucu olarak gitti
    const sonMesaj = istekler[1].govde.messages[2].content[0];
    assert.strictEqual(sonMesaj.type, 'tool_result');
    assert.match(sonMesaj.content, /LDL düzeyinin 190 mg\/dL/);
    assert.strictEqual(r.kullanim.cikti, 100);
  } finally {
    sunucu.close();
  }
});

test('Yapay zeka kontrolü: ret ve geçersiz anahtar anlaşılır mesaj verir', async () => {
  const { sunucu, adres } = await sahteSunucu(n => n === 1
    ? { govde: mesaj([], 'refusal') }
    : { durum: 401, govde: { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } } });
  try {
    const temel = { anahtar: 'sk-ant-test', adres, rapor: { ozet: 'x' }, ilaclar: [{ ad: 'A' }] };
    const r1 = await Y.kontrolEt(temel);
    assert.ok(!r1.ok);
    assert.match(r1.hata, /cevaplamadı/);
    const r2 = await Y.kontrolEt(temel);
    assert.ok(!r2.ok);
    assert.match(r2.hata, /anahtarı geçersiz/);
  } finally {
    sunucu.close();
  }
});
