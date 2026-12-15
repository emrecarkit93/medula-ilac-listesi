// Uçtan uca deneme: programı açar, deneme Medula sayfasında listeyi çıkarır.
const path = require('path');
const fs = require('fs');
const { _electron: electron } = require('playwright-core');

(async () => {
  const out = process.argv[2] || '/tmp';
  const app = await electron.launch({
    args: ['--no-sandbox', path.join(__dirname, '..')],
    env: { ...process.env, MEDULA_ADRES: 'file://' + path.join(__dirname, 'mock', 'index.html') }
  });
  const win = await app.firstWindow();
  await win.waitForTimeout(2500);
  await win.fill('#tc', '10000000146');
  await win.click('#listele');
  await win.waitForFunction(() => document.getElementById('cikti').textContent.length > 0, null, { timeout: 30000 });
  await win.waitForTimeout(500);
  console.log('DURUM:', await win.textContent('#durum'));
  console.log('SINIR:', await win.textContent('#sinir'));
  console.log('--- ÇIKTI ---\n' + await win.textContent('#cikti'));
  const girmeyen = await win.$$eval('#girmeyenler tr', trs => trs.map(t => [...t.cells].slice(0, 2).map(c => c.textContent).join(' => ')));
  console.log('--- GİRMEYENLER ---\n' + girmeyen.join('\n'));
  await win.click('details summary');
  // Kutuyu elle değiştirme ve TXT kaydetme
  await win.click('#kaydet');
  await win.waitForTimeout(300);
  console.log('KAYIT:', await win.textContent('#kayitYolu'));
  const png = await app.evaluate(async ({ BrowserWindow }) => (await BrowserWindow.getAllWindows()[0].capturePage()).toPNG().toString('base64'));
  fs.writeFileSync(path.join(out, 'ekran.png'), Buffer.from(png, 'base64'));
  const png2 = await app.evaluate(async ({ webContents }) => {
    const wc = webContents.getAllWebContents().find(w => w.getURL().includes('mock/index.html'));
    return (await wc.capturePage()).toPNG().toString('base64');
  });
  fs.writeFileSync(path.join(out, 'medula.png'), Buffer.from(png2, 'base64'));
  console.log('ADRES:', await win.inputValue('#adres'));
  await app.close();
})().catch(e => { console.error(e); process.exit(1); });
