// Ölçek denemesi: geniş ve uzun sayfa + sürekli yenilenen çerçeve. Ölçek sabit kalmalı ve sayfa sığmalı.
const path = require('path');
const { _electron: electron } = require('playwright-core');
(async () => {
  const fs = require('fs');
  const ayar = path.join(process.env.HOME, '.config', 'Medula Ilac Listesi', 'ayarlar.json');
  if (process.argv[2] === 'kucuk') { fs.mkdirSync(path.dirname(ayar), { recursive: true }); fs.writeFileSync(ayar, JSON.stringify({ medulaYakinlik: 0.51 })); }
  else { try { fs.unlinkSync(ayar); } catch {} }
  const app = await electron.launch({
    args: ['--no-sandbox', path.join(__dirname, '..')],
    env: { ...process.env, MEDULA_ADRES: 'file://' + path.join(__dirname, 'mock', 'genis.html') }
  });
  const win = await app.firstWindow();
  const olc = () => app.evaluate(async ({ webContents }) => {
    const wc = webContents.getAllWebContents().find(w => w.getURL().includes('genis.html'));
    const [cw, sw] = await wc.executeJavaScript('[document.documentElement.clientWidth, document.documentElement.scrollWidth]');
    return { z: Math.round(wc.getZoomFactor() * 100), tasma: sw - cw };
  });
  const seri = [];
  for (let i = 0; i < 16; i++) { await win.waitForTimeout(1000); seri.push(await olc()); }
  console.log('ÖLÇEK (%) her saniye:', seri.map(x => x.z).join(' '));
  console.log('YATAY TAŞMA (px):    ', seri.map(x => x.tasma).join(' '));
  // Sayfa 1300 px + 8 px kenar boşluğu. Medula alanı genişliği %100 ölçekte ölçülür, beklenen ölçek buradan hesaplanır.
  const alan = await app.evaluate(async ({ webContents }) => {
    const wc = webContents.getAllWebContents().find(w => w.getURL().includes('genis.html'));
    return wc.executeJavaScript('document.documentElement.clientWidth * devicePixelRatio / window.devicePixelRatio') .then(cw => cw * wc.getZoomFactor());
  });
  const beklenen = Math.floor(alan / 1308 * 100);
  const son = seri.slice(6).map(x => x.z);
  const sabit = new Set(son).size === 1;
  const sigiyor = seri[seri.length - 1].tasma <= 0;
  const yeterli = son[son.length - 1] >= beklenen - 3;
  console.log('BEKLENEN ÖLÇEK: yaklaşık %' + beklenen);
  console.log('SONUÇ:', sabit && sigiyor && yeterli ? 'SABİT, SIĞIYOR, GEREĞİNDEN KÜÇÜK DEĞİL' : `SORUN VAR (sabit=${sabit} sığıyor=${sigiyor} yeterli=${yeterli})`);
  // Pencere büyüyünce ölçek büyümeli ve yine sığmalı
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1600, 950));
  await win.waitForTimeout(2500);
  const buyuk = await olc();
  console.log('PENCERE BÜYÜYÜNCE: %' + buyuk.z + ' taşma ' + buyuk.tasma + ' px', buyuk.z > son[son.length - 1] && buyuk.tasma <= 0 ? 'DOĞRU' : 'SORUN VAR');
  await app.close();
})().catch(e => { console.error(e); process.exit(1); });
