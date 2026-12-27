// Uçtan uca deneme: programın yanındaki hasta dosyası (PORTABLE_EXECUTABLE_DIR) ile taşıma.
const path = require('path');
const fs = require('fs');
const os = require('os');
const assert = require('node:assert/strict');
const { _electron: electron } = require('playwright-core');

const kok = fs.mkdtempSync(path.join(os.tmpdir(), 'mil-tasima-'));
const T1 = '10000000146', T2 = '10000000078', T3 = '10000000214';

// pc: ayrı kullanıcı klasörü (ayrı bilgisayar), klasor: .exe'nin klasörü (null: eski sürüm gibi, yan dosya yok)
async function calistir(pc, klasor, is) {
  const env = { ...process.env, XDG_CONFIG_HOME: path.join(kok, pc), MEDULA_ADRES: 'file://' + path.join(__dirname, 'mock', 'bos.html') };
  delete env.PORTABLE_EXECUTABLE_DIR;
  if (klasor) env.PORTABLE_EXECUTABLE_DIR = klasor;
  const app = await electron.launch({ args: ['--no-sandbox', path.join(__dirname, '..')], env });
  try {
    await app.firstWindow();
    let win = null;
    for (let i = 0; i < 50 && !win; i++) {
      win = app.windows().find(w => w.url().includes('/ui/index.html')) || null;
      if (!win) await new Promise(r => setTimeout(r, 100));
    }
    await win.waitForFunction(() => document.getElementById('rehberSayi').textContent.length > 0 && document.getElementById('ilacKaynak').textContent.length > 0);
    return await is(win);
  } finally { await app.close(); }
}
const durum = win => win.evaluate(async () => ({ sayi: await api.rehberSayi(), ...(await api.rehberKonum()), yazi: document.getElementById('rehberKonum').textContent, sinif: document.getElementById('rehberKonum').className }));
const ekle = (win, tc, ad) => win.evaluate(v => api.rehberIceAktar(v), `${tc}\t${ad}`);
const klasorAc = ad => { const k = path.join(kok, ad); fs.mkdirSync(k); return k; };

(async () => {
  const A = klasorAc('exeA'), B = klasorAc('exeB'), dA = path.join(A, 'hasta-rehberi.json'), dB = path.join(B, 'hasta-rehberi.json');

  await calistir('pcA', null, async w => { await ekle(w, T1, 'EMİNE AYSAL'); await w.evaluate(tc => api.rehberNot({ tc, not: 'Kızı alır' }), T1); });
  let d = await calistir('pcA', A, durum);
  assert.equal(d.sayi, 1); assert.equal(d.hata, ''); assert.ok(d.yazi.includes(dA));
  assert.equal(JSON.parse(fs.readFileSync(dA, 'utf8'))[T1].not, 'Kızı alır');
  console.log('1 TAMAM: eski sürümün kaydı ilk açılışta program klasörüne yazıldı');

  fs.copyFileSync(dA, dB);
  await calistir('pcB', B, async w => {
    assert.equal((await durum(w)).sayi, 1);
    assert.equal((await w.evaluate(() => api.rehberAra('emine')))[0].not, 'Kızı alır');
    await ekle(w, T2, 'MEHMET YILMAZ');
  });
  assert.equal(Object.keys(JSON.parse(fs.readFileSync(dB, 'utf8'))).length, 2);
  console.log('2 TAMAM: yeni bilgisayarda hasta ve not göründü, yeni hasta dosyaya yazıldı');

  await calistir('pcA', A, w => ekle(w, T3, 'AYŞE EMİNOĞLU'));
  fs.copyFileSync(dA, dB);
  assert.equal((await calistir('pcB', B, durum)).sayi, 3);
  console.log('3 TAMAM: iki bilgisayarın hastaları birleşti');

  fs.writeFileSync(dB, '{"1000');
  assert.equal((await calistir('pcB', B, durum)).sayi, 3);
  assert.equal(fs.readFileSync(path.join(B, 'hasta-rehberi.bozuk.json'), 'utf8'), '{"1000');
  assert.equal(Object.keys(JSON.parse(fs.readFileSync(dB, 'utf8'))).length, 3);
  console.log('4 TAMAM: bozuk dosya saklandı, hastalar şifreli kopyadan geri geldi');

  d = await calistir('pcB', path.join(kok, 'yok'), durum);
  assert.equal(d.sayi, 3); assert.ok(d.hata); assert.ok(d.sinif.includes('hata'));
  console.log('5 TAMAM: yazılamayan klasörde uyarı çıktı, hastalar kaybolmadı');

  await calistir('pcB', B, w => w.evaluate(() => api.rehberSil()));
  assert.ok(!fs.existsSync(dB));
  assert.equal((await calistir('pcB', B, durum)).sayi, 0);
  console.log('6 TAMAM: "Rehberi sil" dosyayı da sildi');
  fs.rmSync(kok, { recursive: true, force: true });
})().catch(e => { console.error(e); process.exit(1); });
