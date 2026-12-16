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
  console.log('ETKEN MADDELER:', JSON.stringify(await win.$$eval('#girenler .etken', e => e.map(x => x.textContent))));
  console.log('AÇ/TOK KUTUSU VAR MI:', !!(await win.$('#girenler input.kullanim')));
  console.log('--- ÇIKTI ---\n' + await win.textContent('#cikti'));
  const girmeyen = await win.$$eval('#girmeyenler tr', trs => trs.map(t => [...t.cells].slice(0, 2).map(c => c.textContent).join(' => ')));
  console.log('--- GİRMEYENLER ---\n' + girmeyen.join('\n'));

  // 2a) İlaç ekle: veritabanından arama ve hastanın kayıtlarından ekleme
  await win.type('#ilacAra', 'parol 500');
  await win.waitForSelector('#ilacSonuc .oneri', { timeout: 5000 });
  console.log('ARAMA (parol 500):', JSON.stringify(await win.$$eval('#ilacSonuc .oneri', bs => bs.slice(0, 4).map(b => b.innerText.replace(/\n/g, ' | ')))));
  await win.press('#ilacAra', 'Enter');
  await win.waitForTimeout(300);
  console.log('ODAK DOZ KUTUSUNDA MI:', await win.evaluate(() => document.activeElement && document.activeElement.className));
  await win.keyboard.type('3x1');
  await win.waitForTimeout(200);
  await win.fill('#ilacAra', '');
  await win.type('#ilacAra', 'trental');
  await win.waitForSelector('#ilacSonuc .oneri', { timeout: 5000 });
  console.log('ARAMA (trental):', JSON.stringify(await win.$$eval('#ilacSonuc .oneri', bs => bs.slice(0, 3).map(b => b.innerText.replace(/\n/g, ' | ')))));
  await win.click('#ilacSonuc .oneri');
  await win.waitForTimeout(300);
  await win.fill('#ilacAra', '');
  await win.type('#ilacAra', 'accu chek performa');
  await win.waitForSelector('#ilacSonuc .oneri', { timeout: 5000 });
  console.log('ARAMA (accu chek):', JSON.stringify(await win.$$eval('#ilacSonuc .oneri', bs => bs.slice(0, 3).map(b => b.innerText.replace(/\n/g, ' | ')))));
  await win.press('#ilacAra', 'Escape');
  await win.fill('#ilacAra', '');
  await win.type('#ilacAra', 'coraspin 100');
  await win.waitForSelector('#ilacSonuc .oneri', { timeout: 5000 });
  await win.press('#ilacAra', 'Enter');
  await win.waitForTimeout(300);
  console.log('ELLE EKLENEN SATIRLAR:', JSON.stringify(await win.$$eval('#girenler tr', trs => trs.filter(t => t.innerText.includes('Elle eklendi')).map(t => t.innerText.replace(/\s+/g, ' ')))));
  console.log('--- EKLEMELİ ÇIKTI ---\n' + await win.textContent('#cikti'));
  if (process.env.EKRAN2) {
    await win.evaluate(() => document.querySelector('.ilac-ekle').scrollIntoView());
    await win.type('#ilacAra', 'beloc');
    await win.waitForTimeout(500);
    await win.screenshot({ path: process.env.EKRAN2 });
    await win.press('#ilacAra', 'Escape');
    await win.fill('#ilacAra', '');
  }

  // 2b) Hasta rehberi: otomatik kayıt, adla arama, içe aktarma
  await win.click('[data-sekme=ayarlar]');
  console.log('REHBER:', await win.textContent('#rehberSayi'));
  await win.fill('#rehberMetin', 'T.C. Kimlik No\tAdı\tSoyadı\n10000000078\tMehmet\tYılmaz\n10000000214\tAyşe\tEminoğlu\n');
  await win.click('#rehberAktar');
  await win.waitForTimeout(300);
  console.log('İÇE AKTARMA:', await win.textContent('#rehberDurum'), '|', await win.textContent('#rehberSayi'));
  await win.click('[data-sekme=liste]');
  await win.fill('#tc', '');
  await win.type('#tc', 'ayşe');
  await win.waitForTimeout(500);
  console.log('ÖNERİLER (ayşe):', JSON.stringify(await win.$$eval('#oneriler .oneri', bs => bs.map(b => b.innerText.replace(/\n/g, ' | ')))));
  await win.fill('#tc', 'ayşe den');
  await win.press('#tc', 'Enter');
  await win.waitForTimeout(500);
  console.log('ENTER SONRASI T.C. ALANI:', await win.inputValue('#tc'));
  await win.waitForFunction(() => !document.getElementById('listele').disabled, null, { timeout: 30000 });
  console.log('DURUM:', await win.textContent('#durum'));
  await win.fill('#tc', 'zeynep');
  await win.press('#tc', 'Enter');
  await win.waitForTimeout(300);
  console.log('BULUNAMADI:', await win.textContent('#durum'));

  // 2c) Sığdırma: geniş tablo pencereye sığmalı
  await win.waitForTimeout(2500);
  const olcu = await medulaJs(`[innerWidth, document.documentElement.scrollWidth]`);
  console.log('SIĞDIRMA:', await win.textContent('#yakinlikYuzde'), 'çerçeve genişlik/sayfa genişlik:', JSON.stringify(olcu));
  console.log('ETİKETLER:', JSON.stringify(await win.$$eval('.mod label', ls => ls.map(l => l.textContent.trim()))), '| YAZDIR:', !!(await win.$('#yazdir')));

  // 3) Medula tablosundaki yeni sütun
  const sutun = await medulaJs(`[...document.querySelectorAll('.mil-ek')].map(c => c.innerText.replace(/\\n/g, ' '))`);
  console.log('EKLENEN SÜTUN:', JSON.stringify(sutun));

  // 4) Rapor Kontrol: Geri Dön > Rapor > raporları aç > etken madde ve bitiş tarihi
  const raporBasla = Date.now();
  await win.click('#raporKontrol');
  await win.waitForFunction(() => document.getElementById('raporOzet').textContent.length > 0 || /bulunamad|okunamad|hata/i.test(document.getElementById('raporDurum').textContent), null, { timeout: 90000 });
  console.log('RAPOR SÜRESİ (sn):', ((Date.now() - raporBasla) / 1000).toFixed(1));
  console.log('RAPOR DURUM:', await win.textContent('#raporDurum'));
  console.log('RAPOR SONUÇ:\n' + (await win.$$eval('#raporListe li', ls => ls.map(l => '  ' + l.innerText.replace(/\n/g, ' | ')))).join('\n'));
  console.log('RAPOR ÖZET:', await win.textContent('#raporOzet'));
  console.log('SATIR NOTLARI:', JSON.stringify(await win.$$eval('#girenler .rapor-not', e => e.map(x => x.textContent))));
  console.log('MEDULA ADRESİ:', (await medulaJs('location.pathname + location.search')));
  if (process.env.EKRAN) await (await win.$('#raporSonuc')).screenshot({ path: process.env.EKRAN });
  // Rapor ekranındayken yeni liste: program önce "Geri Dön" ile T.C. ekranına dönmeli
  await win.fill('#tc', '10000000146');
  await win.click('#listele');
  await win.waitForTimeout(1000);
  await win.waitForFunction(() => !document.getElementById('listele').disabled, null, { timeout: 40000 });
  console.log('RAPOR SONRASI LİSTE:', await win.textContent('#durum'), '| satır:', (await win.$$('#girenler tr')).length);

  const png = await app.evaluate(async ({ webContents }) => {
    const wc = webContents.getAllWebContents().find(w => w.getURL().includes('/mock/'));
    return (await wc.capturePage()).toPNG().toString('base64');
  });
  fs.writeFileSync(path.join(out, 'medula2.png'), Buffer.from(png, 'base64'));
  const png2 = await app.evaluate(async ({ BrowserWindow }) => (await BrowserWindow.getAllWindows()[0].capturePage()).toPNG().toString('base64'));
  fs.writeFileSync(path.join(out, 'panel2.png'), Buffer.from(png2, 'base64'));
  await app.close();
})().catch(e => { console.error(e); process.exit(1); });
