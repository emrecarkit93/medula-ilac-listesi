// Uçtan uca deneme: giriş bilgileri, liste ve Medula tablosuna eklenen sütun.
const path = require('path');
const fs = require('fs');
const { _electron: electron } = require('playwright-core');

(async () => {
  const out = process.argv[2] || '/tmp';
  const app = await electron.launch({
    args: ['--no-sandbox', path.join(__dirname, '..')],
    env: { ...process.env, MEDULA_ADRES: 'file://' + path.join(__dirname, 'mock', 'login.html') }
  });
  const win = await app.firstWindow();
  const medulaJs = code => app.evaluate(async ({ webContents }, code) => {
    const wc = webContents.getAllWebContents().find(w => w.getURL().includes('/mock/'));
    const frames = wc.mainFrame.framesInSubtree;
    const r = await Promise.all(frames.map(f => f.executeJavaScript(code).catch(() => null)));
    return r.filter(x => x != null);
  }, code);
  await win.waitForTimeout(2000);

  // 1) Giriş bilgilerini Ayarlar'a kaydet
  await win.click('[data-sekme=ayarlar]');
  await win.fill('[data-ayar=kullaniciAdi]', 'deneme_kullanici');
  await win.fill('[data-ayar=sifre]', 'deneme_sifre');
  await win.click('#ayarKaydet');
  await win.waitForTimeout(1000);
  console.log('GİRİŞ ALANLARI:', JSON.stringify(await medulaJs(`[document.getElementById('kullanici')?.value, document.getElementById('sifre')?.value]`)));
  const kayit = fs.readFileSync(path.join(process.env.HOME, '.config', 'Medula Ilac Listesi', 'ayarlar.json'), 'utf8');
  console.log('ŞİFRE DÜZ METİN OLARAK SAKLI MI:', kayit.includes('deneme_sifre'));

  // 2) Giriş yap (deneme sayfası), listele
  await medulaJs(`document.querySelector('input[type=submit]') && document.querySelector('form').submit()`);
  await win.waitForTimeout(2500);
  await win.click('[data-sekme=liste]');
  await win.fill('#tc', '10000000146');
  await win.click('#listele');
  await win.waitForFunction(() => document.getElementById('cikti').textContent.length > 0, null, { timeout: 30000 });
  await win.waitForTimeout(4500);
  console.log('DURUM:', await win.textContent('#durum'));
  console.log('--- ÇIKTI ---\n' + await win.textContent('#cikti'));
  const girmeyen = await win.$$eval('#girmeyenler tr', trs => trs.map(t => [...t.cells].slice(0, 2).map(c => c.textContent).join(' => ')));
  console.log('--- GİRMEYENLER ---\n' + girmeyen.join('\n'));

  // 3) Medula tablosundaki yeni sütun
  const sutun = await medulaJs(`[...document.querySelectorAll('.mil-ek')].map(c => c.innerText.replace(/\\n/g, ' '))`);
  console.log('EKLENEN SÜTUN:', JSON.stringify(sutun));

  const png = await app.evaluate(async ({ webContents }) => {
    const wc = webContents.getAllWebContents().find(w => w.getURL().includes('/mock/'));
    return (await wc.capturePage()).toPNG().toString('base64');
  });
  fs.writeFileSync(path.join(out, 'medula2.png'), Buffer.from(png, 'base64'));
  const png2 = await app.evaluate(async ({ BrowserWindow }) => (await BrowserWindow.getAllWindows()[0].capturePage()).toPNG().toString('base64'));
  fs.writeFileSync(path.join(out, 'panel2.png'), Buffer.from(png2, 'base64'));
  await app.close();
})().catch(e => { console.error(e); process.exit(1); });
