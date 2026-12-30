// Uçtan uca deneme: giriş bilgileri, liste ve Medula tablosuna eklenen sütun.
const path = require('path');
const fs = require('fs');
const { _electron: electron } = require('playwright-core');

(async () => {
  const out = process.argv[2] || '/tmp';
  fs.mkdirSync(out, { recursive: true });
  const app = await electron.launch({
    args: ['--no-sandbox', path.join(__dirname, '..')],
    env: { ...process.env, MEDULA_ADRES: 'file://' + path.join(__dirname, 'mock', 'login.html') }
  });
  await app.firstWindow();
  let win = null;
  for (let i = 0; i < 50 && !win; i++) {
    win = app.windows().find(w => w.url().includes('/ui/index.html')) || null;
    if (!win) await new Promise(r => setTimeout(r, 200));
  }
  const medulaJs = code => app.evaluate(async ({ webContents }, code) => {
    const wc = webContents.getAllWebContents().find(w => w.getURL().includes('/mock/'));
    const frames = wc.mainFrame.framesInSubtree;
    // Yenilenen bir çerçeve cevap vermeyebilir: her çerçeve için en çok 3 saniye beklenir
    const r = await Promise.all(frames.map(f => Promise.race([Promise.resolve().then(() => f.executeJavaScript(code)).catch(() => null), new Promise(ok => setTimeout(() => ok(null), 3000))])));
    return r.filter(x => x != null);
  }, code);
  await win.waitForTimeout(2000);
  // Ayarlar bölümleri kapalı gelir: başlığına tıklayarak açılır (açıksa dokunulmaz)
  const bolumAc = async id => { if ((await win.getAttribute('#' + id, 'open')) === null) await win.click('#' + id + ' > summary'); };

  // 1) Giriş bilgilerini Ayarlar'a kaydet
  await win.click('[data-sekme=ayarlar]');
  console.log('AYAR BÖLÜMLERİ:', JSON.stringify(await win.$$eval('#sek-ayarlar details', ds => ds.map(d => d.id + (d.open ? ' AÇIK' : ' kapalı')))), '| şifre alanı görünür:', await win.isVisible('[data-ayar=sifre]'));
  await bolumAc('katlaGiris');
  await win.fill('[data-ayar=kullaniciAdi]', 'deneme_kullanici');
  await win.fill('[data-ayar=sifre]', 'deneme_sifre');
  await win.click('#ayarKaydet');
  await win.waitForTimeout(1000);
  console.log('GİRİŞ ALANLARI:', JSON.stringify(await medulaJs(`[document.getElementById('kullanici')?.value, document.getElementById('sifre')?.value]`)));
  const kayit = fs.readFileSync(path.join(process.env.HOME, '.config', 'Medula Ilac Listesi', 'ayarlar.json'), 'utf8');
  console.log('ŞİFRE DÜZ METİN OLARAK SAKLI MI:', kayit.includes('deneme_sifre'));

  console.log('KVKK İŞARETLİ / ESKİ KOD SİLİNDİ:', JSON.stringify(await medulaJs(`document.getElementById('kvkk') ? [document.getElementById('kvkk').checked, document.getElementById('kod').value] : null`)));
  console.log('ODAK GÜVENLİK ANAHTARINDA MI:', JSON.stringify(await medulaJs(`document.activeElement && document.activeElement.id`)));

  // 2) Giriş yap: kodu yaz, KVKK kutusunu işaretle, Enter'a bas (program "Giriş Yap" butonuna basar)
  await medulaJs(`(() => { const k = document.getElementById('kod'); if (!k) return null; k.value = '21769'; document.getElementById('kvkk').checked = true;
    k.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); return 1; })()`);
  // 2-) Girişten sonra: Reçete Listesi (Günlük) > Sorgula > ilk reçete (ilk menü aylık listedir)
  const gBas = Date.now();
  let gYer = null;
  for (let i = 0; i < 60; i++) {
    gYer = (await medulaJs(`window.name === 'icerik' ? location.href.split('/').pop() : null`))[0];
    if (gYer && gYer.includes('recete=')) break; // 2 reçeteden biri rastgele açılır
    await win.waitForTimeout(200);
  }
  console.log('GÜNLÜK LİSTE AKIŞI:', gYer, '|', ((Date.now() - gBas) / 1000).toFixed(1), 'sn |', await win.textContent('#durum'));
  await win.waitForTimeout(1000);
  await win.click('[data-sekme=liste]');
  await win.fill('#tc', '10000000146');
  await win.click('#listele'); // elle yazılan numara
  await win.waitForFunction(() => document.getElementById('cikti').textContent.length > 0, null, { timeout: 30000 });
  await win.waitForTimeout(4500);
  console.log('DURUM:', await win.textContent('#durum'));
  console.log('OTOMATİK MOD RADYO (işaretli / toplam):', JSON.stringify(await medulaJs(`[document.querySelectorAll('td.mil-sec input:checked').length, document.querySelectorAll('td.mil-sec input').length]`)), '| panelde:', await win.$$eval('#girenler tr', t => t.length));
  if (process.env.EKRAN4) await (await win.$('#sek-liste .kart')).screenshot({ path: process.env.EKRAN4 });
  console.log('ETKEN MADDELER:', JSON.stringify(await win.$$eval('#girenler .etken', e => e.map(x => x.textContent))));
  console.log('AÇ/TOK KUTUSU VAR MI:', !!(await win.$('#girenler input.kullanim')));
  console.log('--- ÇIKTI ---\n' + await win.textContent('#cikti'));
  const girmeyen = await win.$$eval('#girmeyenler tr', trs => trs.map(t => [...t.cells].slice(0, 2).map(c => c.textContent).join(' => ')));
  console.log('--- GİRMEYENLER ---\n' + girmeyen.join('\n'));
  // 2-) Listeye girmeyenlerden ekleme: doz alanları gelir, kutu yeniden hesaplanır
  await win.evaluate(() => [...document.querySelectorAll('#girmeyenler tr')].find(t => t.textContent.includes('ARVELES')).querySelector('button').click());
  await win.waitForTimeout(300);
  const arvSatir = () => win.evaluate(() => { const t = [...document.querySelectorAll('#girenler tr')].find(x => x.textContent.includes('ARVELES'));
    return t && [[...t.querySelectorAll('.doz-hucre select, .doz-hucre input')].map(i => i.value), t.querySelector('input.kutu').value, document.activeElement && document.activeElement.className]; });
  console.log('GİRMEYENDEN EKLENEN (ARVELES) doz / kutu / odak:', JSON.stringify(await arvSatir()));
  await win.keyboard.type('1x1');
  await win.keyboard.press('Tab');
  await win.waitForTimeout(200);
  await win.evaluate(() => [...document.querySelectorAll('#girmeyenler tr')].find(t => t.textContent.includes('TYLOL HOT')).querySelector('button').click());
  await win.waitForTimeout(300);
  console.log('GİRMEYENDEN EKLENEN (TYLOL HOT) kutu / etiket:', JSON.stringify(await win.evaluate(() => { const t = [...document.querySelectorAll('#girenler tr')].find(x => x.textContent.includes('TYLOL HOT'));
    return t && [t.querySelector('input.kutu').value, [...t.querySelectorAll('.etiket')].map(x => x.textContent)]; })));
  console.log('ARVELES 1x1 SONRASI:', JSON.stringify(await arvSatir()), '|', (await win.textContent('#cikti')).split('\n').find(l => l.includes('ARVELES')));

  // 2a) İlaç ekle: veritabanından arama ve hastanın kayıtlarından ekleme
  await win.type('#ilacAra', 'parol 500');
  await win.waitForSelector('#ilacSonuc .oneri', { timeout: 5000 });
  console.log('ARAMA (parol 500):', JSON.stringify(await win.$$eval('#ilacSonuc .oneri', bs => bs.slice(0, 4).map(b => b.innerText.replace(/\n/g, ' | ')))));
  await win.press('#ilacAra', 'Enter');
  await win.waitForTimeout(300);
  console.log('ODAK DOZ KUTUSUNDA MI:', await win.evaluate(() => document.activeElement && document.activeElement.className));
  console.log('VARSAYILAN DOZ:', JSON.stringify(await win.$$eval('#girenler .doz-hucre', ts => ts.map(t => [...t.querySelectorAll('input,select')].map(i => i.value)))));
  await win.keyboard.type('3x1');
  await win.keyboard.press('Tab');
  await win.waitForTimeout(200);
  console.log('TAB SONRASI ODAK:', await win.evaluate(() => document.activeElement && document.activeElement.className));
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
  await win.selectOption('#girenler tr:last-child select.mdoz', 'Haftada');
  await win.waitForTimeout(200);
  console.log('ELLE EKLENEN SATIRLAR:', JSON.stringify(await win.$$eval('#girenler tr', trs => trs.filter(t => t.innerText.includes('Elle eklendi')).map(t => t.innerText.replace(/\s+/g, ' ')))));
  console.log('--- EKLEMELİ ÇIKTI ---\n' + await win.textContent('#cikti'));
  console.log('GÜNÜ GELMEDİ UYARILARI:', JSON.stringify(await win.$$eval('#girenler tr', t => t.filter(r => r.querySelector('.gun-uyari')).map(r => r.querySelector('.ad').textContent.slice(0, 20) + ' | ' + r.querySelector('.gun-uyari').textContent))));
  // Benzer ilaç uyarısı: listedeki TRENTAL yanına aramadan ikinci TRENTAL eklendi
  const benzer = await win.textContent('#benzerUyari');
  console.log('BENZER İLAÇ:', benzer, '| satır uyarısı:', await win.$$eval('#girenler .benzer-not', x => x.length));
  if (!/TRENTAL.*↔.*TRENTAL/.test(benzer) || (await win.textContent('#cikti')).includes('Benzer')) throw new Error('Benzer ilaç uyarısı yanlış');
  if (process.env.EKRAN2) {
    await win.evaluate(() => document.getElementById('benzerUyari').scrollIntoView());
    await win.screenshot({ path: process.env.EKRAN2.replace('.png', '-benzer.png') });
  }
  await win.fill('#listeNotu', 'Parasını ödedi');
  console.log('LİSTE NOTU SON SATIR:', (await win.textContent('#cikti')).split('\n').slice(-2).join(' | '));
  if (process.env.EKRAN9) { await win.evaluate(() => document.getElementById('listeNotu').scrollIntoView({ block: 'start' })); await win.screenshot({ path: process.env.EKRAN9, clip: { x: 800, y: 90, width: 480, height: 520 } }); }
  // 2c) Medula "yeniden giriş yapınız" derse program Reçete Giriş ekranını açar ve T.C. yazar
  await medulaJs(`window.name === 'icerik' ? (location = 'hata.html', 1) : null`);
  await win.waitForTimeout(4000);
  console.log('YENİDEN GİRİŞ SONRASI:', JSON.stringify(await medulaJs(`window.name === 'icerik' ? [location.pathname.split('/').pop(), (document.getElementById('form1:tcNo') || {}).value] : null`)), '|', await win.textContent('#durum'));
  // 2d) Yazdır, "Veresiyeye Bakıldı" işaretlenmeden çalışmaz
  const yazdirDurum = async () => win.evaluate(() => [document.getElementById('veresiye').checked, document.getElementById('yazdir').disabled, document.getElementById('kopyala').disabled, document.getElementById('belge').disabled]);
  const veresiyeBekle = async (isaret, ad) => { const d = await yazdirDurum(); if (d[0] !== isaret || d.slice(1).includes(isaret)) throw new Error('Veresiye durumu yanlış (' + ad + '): ' + JSON.stringify(d)); };
  console.log('VERESİYE (önce):', JSON.stringify(await yazdirDurum()));
  await veresiyeBekle(false, 'önce');
  await win.click('#veresiye');
  console.log('VERESİYE (işaretli):', JSON.stringify(await yazdirDurum()));
  await veresiyeBekle(true, 'işaretli');
  await win.click('#kopyala');
  await win.waitForFunction(() => document.getElementById('durum').textContent.includes('panoya kopyalandı'), null, { timeout: 5000 });
  // Metin belgesi: ayrı pencere, düzenlenebilir, Belgeler klasörüne dosya yazmaz
  const belgelerKlasoru = await app.evaluate(({ app }) => app.getPath('documents'));
  await win.click('#belge');
  let belge = null;
  for (let i = 0; i < 50 && !belge; i++) { belge = app.windows().find(w => w.url().startsWith('data:text/html')); if (!belge) await win.waitForTimeout(100); }
  if (!belge) throw new Error('Metin belgesi penceresi açılmadı');
  const belgeBilgi = await app.evaluate(async ({ BrowserWindow }) => {
    const b = BrowserWindow.getAllWindows().find(x => x.webContents.getURL().startsWith('data:text/html'));
    for (let i = 0; i < 50 && !b.isVisible(); i++) await new Promise(r => setTimeout(r, 100));
    b.focus(); b.webContents.focus();
    await b.webContents.insertText('EK YAZI ');
    b.webContents.selectAll(); b.webContents.copy();
    await new Promise(r => setTimeout(r, 400));
    return { baslik: b.getTitle(), gorunur: b.isVisible(), resim: (await b.webContents.capturePage()).toPNG().toString('base64') };
  });
  const kopya = (await win.evaluate(() => api.panoOku())).replace(/\r/g, '');
  const beklenenMetin = await win.textContent('#cikti');
  console.log('METİN BELGESİ:', belgeBilgi.baslik, '| görünür:', belgeBilgi.gorunur, '| ilk satır:', kopya.split('\n')[0]);
  if (kopya !== 'EK YAZI ' + beklenenMetin && kopya !== beklenenMetin + 'EK YAZI ') throw new Error('Metin belgesinin içeriği listeyle aynı değil: ' + kopya.slice(0, 200));
  if (fs.existsSync(path.join(belgelerKlasoru, 'İlaç Listeleri'))) throw new Error('Belgeler klasörüne dosya yazıldı');
  if (process.env.EKRANBELGE) fs.writeFileSync(process.env.EKRANBELGE, Buffer.from(belgeBilgi.resim, 'base64'));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(x => x.webContents.getURL().startsWith('data:text/html')).close());
  await win.click('#veresiye');
  console.log('VERESİYE (ikinci tık):', JSON.stringify(await yazdirDurum()));
  await veresiyeBekle(false, 'ikinci tık');
  await win.click('#veresiye');
  // Elle eklenen ilaçlar varken de sağ panel yatay taşmamalı
  const tasma = await win.evaluate(() => { const p = document.getElementById('sek-liste'); return [p.scrollWidth, p.clientWidth]; });
  console.log('PANEL GENİŞLİĞİ (içerik / alan):', JSON.stringify(tasma));
  if (tasma[0] > tasma[1]) throw new Error('Sağ panel yatay taşıyor');
  if (process.env.EKRAN2) {
    await win.evaluate(() => document.querySelector('#girenler .doz-hucre').closest('tr').scrollIntoView());
    await win.waitForTimeout(300);
    await win.screenshot({ path: process.env.EKRAN2 });
    await win.evaluate(() => document.getElementById('yazdir').scrollIntoView({ block: 'center' }));
    await win.screenshot({ path: process.env.EKRAN2.replace('.png', '-yazdir.png') });
  }

  // 2b) Hasta rehberi: otomatik kayıt, adla arama, içe aktarma
  await win.click('[data-sekme=ayarlar]');
  await bolumAc('katlaRehber');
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
  await veresiyeBekle(false, 'yeni hasta');
  console.log('ADLA ARAMA BAŞLIĞI:', (await win.textContent('#cikti')).split('\n')[0]);
  await win.fill('#tc', '');
  await win.click('#oku');
  await win.waitForTimeout(1500);
  console.log('KUTU BOŞ, AÇIK LİSTE BAŞLIĞI:', (await win.textContent('#cikti')).split('\n')[0]);
  await win.fill('#tc', 'zeynep');
  await win.press('#tc', 'Enter');
  await win.waitForTimeout(300);
  console.log('BULUNAMADI:', await win.textContent('#durum'));

  // 2b2) Excel (.xlsx) dosyasından içe aktarma ve hasta notu
  await app.evaluate(({ dialog }, f) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] }); }, path.join(__dirname, 'mock', 'rehber-deneme.xlsx'));
  await win.click('[data-sekme=ayarlar]');
  await bolumAc('katlaRehber');
  await win.click('#rehberDosya');
  await win.waitForFunction(() => document.getElementById('rehberDurum').textContent.length > 0, null, { timeout: 10000 });
  console.log('EXCEL İÇE AKTARMA:', await win.textContent('#rehberDurum'), '|', await win.textContent('#rehberSayi'));
  // 2b-) Yedek: al, rehberi sil (yeni bilgisayar gibi), yanlış parola, doğru parola
  const yedek = path.join(out, 'deneme.milyedek');
  fs.rmSync(yedek, { force: true });
  await app.evaluate(({ dialog }, f) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: f }); dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] }); }, yedek);
  const rehberDurumu = async (dugme, parola, beklenen) => {
    await win.fill('#yedekParola', parola);
    await win.click(dugme);
    await win.waitForFunction(b => document.getElementById('rehberDurum').textContent.includes(b), beklenen, { timeout: 10000 });
    return win.textContent('#rehberDurum');
  };
  const oncekiSayi = await win.textContent('#rehberSayi');
  console.log('YEDEK KISA PAROLA:', await rehberDurumu('#rehberYedekAl', 'kisa', 'en az 8'));
  console.log('YEDEK AL:', await rehberDurumu('#rehberYedekAl', 'deneme-parola', 'yedeklendi'));
  if (/10000000146|AYSAL/.test(fs.readFileSync(yedek, 'utf8'))) throw new Error('Yedekte düz metin hasta bilgisi var');
  await win.evaluate(() => { window.confirm = () => true; });
  await win.click('#rehberSil');
  await win.waitForFunction(() => document.getElementById('rehberSayi').textContent.includes(' 0 '));
  console.log('YEDEK YANLIŞ PAROLA:', await rehberDurumu('#rehberYedekYukle', 'yanlis-parola', 'açılamadı'));
  console.log('YEDEKTEN YÜKLE:', await rehberDurumu('#rehberYedekYukle', 'deneme-parola', 'eklendi'));
  await win.waitForTimeout(300);
  if (await win.textContent('#rehberSayi') !== oncekiSayi) throw new Error('Yedekten yükleyince rehber eski haline dönmedi');
  if (process.env.EKRANYEDEK) await win.locator('#katlaRehber').screenshot({ path: process.env.EKRANYEDEK });
  await win.click('[data-sekme=liste]');
  await win.fill('#tc', '');
  await win.type('#tc', 'ahmet sın');
  await win.waitForTimeout(500);
  console.log('ÖNERİ (excel notu):', JSON.stringify(await win.$$eval('#oneriler .oneri', bs => bs.map(b => b.innerText.replace(/\n/g, ' | ')))));
  await win.fill('#tc', '');
  await win.type('#tc', 'zeynep');
  await win.waitForTimeout(500);
  await win.click('#oneriler .oneri-notbtn');
  console.log('NOT ALANI:', await win.isVisible('#oneriler .not-girdi'), '| büyük not kartı yok:', !(await win.$('#notKart')));
  await win.fill('#oneriler .not-girdi', 'İlaçlarını kızı alır');
  if (process.env.EKRAN6) await win.screenshot({ path: process.env.EKRAN6, clip: { x: 800, y: 40, width: 480, height: 260 } });
  await win.press('#oneriler .not-girdi', 'Enter');
  await win.waitForTimeout(500);
  console.log('ÖNERİ (yazılan not):', JSON.stringify(await win.$$eval('#oneriler .oneri-satir', bs => bs.map(b => b.innerText.replace(/\n/g, ' | ')))));
  await win.fill('#tc', '');
  await win.type('#tc', '1000000052');
  await win.waitForTimeout(500);
  console.log('ÖNERİ (T.C. ile):', JSON.stringify(await win.$$eval('#oneriler .oneri-satir', bs => bs.map(b => b.innerText.replace(/\n/g, ' | ')))));
  await win.fill('#tc', '');
  await win.type('#tc', '1000000');
  await win.waitForTimeout(500);
  console.log('ÖNERİ SAYISI (1000000):', await win.$$eval('#oneriler .oneri', bs => bs.length));
  if (process.env.EKRAN7) await win.screenshot({ path: process.env.EKRAN7, clip: { x: 800, y: 40, width: 480, height: 330 } });
  await win.press('#tc', 'Escape');

  // 2c) Sığdırma: geniş tablo pencereye sığmalı
  await win.waitForTimeout(2500);
  const olcu = await medulaJs(`[innerWidth, document.documentElement.scrollWidth]`);
  console.log('SIĞDIRMA:', await win.textContent('#yakinlikYuzde'), 'çerçeve genişlik/sayfa genişlik:', JSON.stringify(olcu));
  console.log('ÜST ÇUBUK:', JSON.stringify(await win.$$eval('.bar button', bs => bs.map(b => b.id))));
  if (await win.$('#adres, #listeleUst, input[name=mod]')) throw new Error('Kaldırılan alanlar hâlâ ekranda');
  // Yazdır: yazıcı yerine PDF üretilir
  await app.evaluate(({ app }) => app.once('web-contents-created', (_e, wc) => {
    wc.print = (o, bitti) => wc.printToPDF({ printBackground: o.printBackground, preferCSSPageSize: true }).then(b => { global.denemePdf = b.toString('base64'); bitti(true, ''); });
  }));
  if (!(await win.isChecked('#veresiye'))) await win.click('#veresiye');
  await win.click('#yazdir');
  await win.waitForFunction(() => /yazıcıya gönderildi|Yazdırılamadı/.test(document.getElementById('durum').textContent), null, { timeout: 15000 });
  const pdf = Buffer.from(await app.evaluate(() => global.denemePdf || ''), 'base64');
  console.log('YAZDIR:', await win.textContent('#durum'), '| PDF bayt:', pdf.length);
  if (pdf.length < 2000) throw new Error('Yazıcı çıktısı üretilmedi');
  fs.writeFileSync(path.join(out, 'liste.pdf'), pdf);

  // 3) Medula tablosundaki yeni sütun
  const sutun = await medulaJs(`[...document.querySelectorAll('.mil-ek:not(.mil-sec)')].map(c => c.innerText.replace(/\\n/g, ' '))`);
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
  // 4b) Etken maddesi bilinmeyen ilaç: kutuya yaz, kaydet
  const kutuVar = await win.$$eval('#raporListe li', ls => ls.filter(l => l.querySelector('.etken-gir')).map(l => l.querySelector('b').textContent));
  console.log('ETKEN KUTUSU OLAN İLAÇLAR:', JSON.stringify(kutuVar));
  await win.fill('#raporListe .etken-gir input', 'SGKFDX');
  await win.press('#raporListe .etken-gir input', 'Enter');
  await win.waitForTimeout(500);
  console.log('KAYIT SONRASI:', JSON.stringify(await win.$$eval('#raporListe li', ls => ls.filter(l => /SANELOC/.test(l.innerText)).map(l => l.innerText.replace(/\n/g, ' | ')))));
  console.log('KAYIT SONRASI DURUM:', await win.textContent('#raporDurum'));
  if (process.env.EKRAN) await (await win.$('#raporSonuc')).screenshot({ path: process.env.EKRAN });
  // Rapor ekranındayken yeni liste: program önce "Geri Dön" ile T.C. ekranına dönmeli
  await win.fill('#tc', '10000000146');
  await win.click('#listele');
  await win.waitForTimeout(1000);
  await win.waitForFunction(() => !document.getElementById('listele').disabled, null, { timeout: 40000 });
  console.log('RAPOR SONRASI LİSTE:', await win.textContent('#durum'), '| satır:', (await win.$$('#girenler tr')).length);
  console.log('YENİ LİSTEDE SANELOC ETKEN:', JSON.stringify(await win.$$eval('#girenler tr', trs => trs.filter(t => /SANELOC/.test(t.innerText)).map(t => (t.querySelector('.etken') || {}).textContent))));
  await win.click('[data-sekme=ayarlar]');
  console.log('AYARLARDA KAYIT:', JSON.stringify(await win.$$eval('#elleEtkenListe li', ls => ls.map(l => l.innerText.replace(/\s+/g, ' ')))));
  // İlaç bilgileri başlığı katlanabilir: varsayılan kapalı, başlığa tıklayınca açılır
  console.log('İLAÇ BİLGİLERİ KATLANIR:', '| başta kapalı:', (await win.getAttribute('#katlaIlac', 'open')) === null, '| liste görünür (kapalı):', await win.isVisible('#elleEtkenListe'));
  if (process.env.EKRANKATLA1) await win.locator('#katlaIlac').screenshot({ path: process.env.EKRANKATLA1 });
  await win.click('#katlaIlac > summary');
  await win.waitForTimeout(200);
  console.log('  açınca liste görünür:', await win.isVisible('#elleEtkenListe'), '| open:', (await win.getAttribute('#katlaIlac', 'open')) !== null);
  if (process.env.EKRANKATLA2) await win.locator('#katlaIlac').screenshot({ path: process.env.EKRANKATLA2 });
  await win.click('#katlaIlac > summary');
  await win.click('[data-sekme=liste]');
  // 4c) SGK kodu bulunamayan ilaç: ilacın altında kod alanı, elle kaydet, düzenle, sil
  console.log('SGK KODLARI:', JSON.stringify(await win.$$eval('#girenler tr', trs => trs.map(t => t.querySelector('.ad').textContent.slice(0, 14) + ' = ' + ((t.querySelector('.kod-satir b') || {}).textContent || (t.querySelector('.kod-gir') ? 'FORM' : '-'))))));
  await win.fill('#ilacAra', '');
  await win.type('#ilacAra', 'ezeros 10/10');
  await win.waitForSelector('#ilacSonuc .oneri', { timeout: 5000 });
  await win.press('#ilacAra', 'Enter');
  await win.waitForTimeout(300);
  const ezSatir = '#girenler tr:has-text("EZEROS")';
  console.log('KOD FORMU (EZEROS):', await win.textContent(ezSatir + ' .kod-gir'));
  await win.fill(ezSatir + ' .kod-girdi', 'abc');
  await win.press(ezSatir + ' .kod-girdi', 'Enter');
  await win.waitForTimeout(200);
  console.log('YANLIŞ KOD:', await win.textContent(ezSatir + ' .kod-hata'));
  await win.fill(ezSatir + ' .kod-girdi', 'sgkesd');
  await win.press(ezSatir + ' .kod-girdi', 'Enter');
  await win.waitForTimeout(300);
  console.log('KOD KAYDI:', await win.textContent(ezSatir + ' .kod-satir'));
  if (process.env.EKRAN12) await (await win.$(ezSatir)).screenshot({ path: process.env.EKRAN12 });
  await win.click(ezSatir + ' .kod-satir .kod-duzenle');
  console.log('DÜZENLE DEĞERİ:', await win.inputValue(ezSatir + ' .kod-girdi'));
  await win.click('[data-sekme=ayarlar]');
  console.log('AYARLARDA KOD:', JSON.stringify(await win.$$eval('#elleEtkenListe li', ls => ls.filter(l => /SGK kodu/.test(l.innerText)).map(l => l.innerText.replace(/\s+/g, ' ')))));
  await win.click('[data-sekme=liste]');
  await win.click(ezSatir + ' .kod-gir button:has-text("Sil")');
  await win.waitForTimeout(300);
  console.log('SİLİNCE FORM:', !!(await win.$(ezSatir + ' .kod-gir')));
  if (process.env.EKRAN13) await (await win.$(ezSatir)).screenshot({ path: process.env.EKRAN13 });
  await win.click(ezSatir + ' button.sil');
  // 4c2) Raporsuz görünen ilaç da raporlarda aranır: raporlu ilaçlar ilk raporda bulunsa da program durmaz
  await win.click('#girenler tr:has-text("PLAVIX") button.sil');
  await win.click('#girenler tr:has-text("ACCU CHEK") button.sil');
  await win.fill('#ilacAra', '');
  await win.type('#ilacAra', 'karum 75');
  await win.waitForSelector('#ilacSonuc .oneri', { timeout: 5000 });
  await win.press('#ilacAra', 'Enter');
  await win.waitForTimeout(300);
  // Kodu olmayan EZEROS: raporda ROSUVASTATİN+EZETİMİB satırı var (deneme kodu SGKTST), kod öğrenilmeli
  await win.fill('#ilacAra', '');
  await win.type('#ilacAra', 'ezeros 10/10');
  await win.waitForSelector('#ilacSonuc .oneri', { timeout: 5000 });
  await win.press('#ilacAra', 'Enter');
  await win.waitForTimeout(300);
  await win.click('#raporKontrol');
  await win.waitForTimeout(500);
  await win.waitForFunction(() => !document.getElementById('raporKontrol').disabled, null, { timeout: 90000 });
  console.log('RAPORSUZ ARAMA:', JSON.stringify(await win.$$eval('#raporListe li', ls => ls.filter(l => /KARUM|PANTPAS/.test(l.innerText)).map(l => l.innerText.replace(/\n/g, ' | ')))));
  console.log('RAPORSUZ ARAMA ÖZET:', await win.textContent('#raporOzet'));
  await win.waitForTimeout(500);
  console.log('KOD ÖĞRENME:', JSON.stringify(await win.$$eval('#raporListe li', ls => ls.filter(l => /EZEROS/.test(l.innerText)).map(l => l.innerText.replace(/\n/g, ' | ')))),
    '|', await win.textContent('#girenler tr:has-text("EZEROS") .kod-satir'));

  // 4d) Hastanın hiç raporu yok: her ilaç için "Raporu yok" uyarısı
  for (const [ad, tc] of [['YAZI', '10000000214'], ['BOŞ TABLO', '10000000078']]) {
    await win.fill('#tc', tc);
    await win.click('#listele');
    await win.waitForTimeout(1000);
    await win.waitForFunction(() => !document.getElementById('listele').disabled, null, { timeout: 40000 });
    await win.click('#raporKontrol');
    await win.waitForTimeout(500);
    await win.waitForFunction(() => !document.getElementById('raporKontrol').disabled, null, { timeout: 60000 });
    const notlar = await win.$$eval('#raporListe li', ls => ls.map(l => l.innerText.split('\n')[1]));
    console.log(`RAPOR YOK (${ad}):`, await win.textContent('#raporDurum'), '|', notlar.length, 'not |', JSON.stringify([...new Set(notlar)]));
  }

  // 4d) Seçim modu: Medula tablosunda yeşil/kırmızı satırlar ve radyo butonları, liste kullanıcı seçer
  await win.click('[data-sekme=ayarlar]');
  await bolumAc('katlaGiris');
  await win.check('[data-ayar=kendimSecerim]');
  await win.click('#ayarKaydet');
  await win.waitForTimeout(800);
  await win.click('[data-sekme=liste]');
  await win.fill('#tc', '10000000146');
  await win.click('#listele');
  await win.waitForFunction(() => !document.getElementById('listele').disabled && document.getElementById('cikti').textContent.length > 0, null, { timeout: 30000 });
  await win.waitForTimeout(1500);
  const tabloDurumu = () => medulaJs(`[...document.querySelectorAll('tr')].filter(r => r.querySelector('td.mil-sec')).map(r => {
    const ad = [...r.cells].find(c => !c.classList.contains('mil-ek') && /[A-Z]{4}/.test(c.textContent));
    const renk = getComputedStyle(r.querySelector('td:not(.mil-ek)')).backgroundColor;
    return (ad ? ad.textContent.trim().slice(0, 14) : '?') + ' ' + (renk === 'rgb(142, 224, 156)' ? 'YEŞİL' : renk === 'rgb(245, 154, 154)' ? 'KIRMIZI' : renk) + (r.querySelector('td.mil-sec input').checked ? ' [X]' : '');
  })`);
  console.log('SEÇİM MODU TABLO:', JSON.stringify((await tabloDurumu()).flat()));
  console.log('SEÇİM MODU PANEL (giren / girmeyen):', await win.$$eval('#girenler tr', t => t.length), '/', await win.$$eval('#girmeyenler tr', t => t.length), '| çıktı satırı:', (await win.textContent('#cikti')).split('\n').length);
  await medulaJs(`(() => { const r = [...document.querySelectorAll('tr')].find(r => /CONCOR/.test(r.textContent) && r.querySelector('td.mil-sec input')); if (r) r.querySelector('td.mil-sec input').click(); return !!r; })()`);
  await win.waitForTimeout(800);
  await medulaJs(`(() => { const r = [...document.querySelectorAll('tr')].find(r => /TRENTAL/.test(r.textContent) && r.querySelector('td.mil-sec input')); if (r) r.querySelector('td.mil-sec input').click(); return !!r; })()`);
  await win.waitForTimeout(800);
  console.log('RADYO SONRASI ÇIKTI:\n' + await win.textContent('#cikti'));
  console.log('RADYO İLE EKLENEN UYARI:', JSON.stringify(await win.$$eval('#girenler .gun-uyari', t => t.map(x => x.textContent))));
  console.log('RADYO SONRASI TABLO:', JSON.stringify((await tabloDurumu()).flat().filter(x => x.includes('[X]'))));
  if (process.env.EKRAN10) {
    const png = await app.evaluate(async ({ webContents }) => { const wc = webContents.getAllWebContents().find(w => w.getURL().includes('/mock/')); return (await wc.capturePage()).toPNG().toString('base64'); });
    fs.writeFileSync(process.env.EKRAN10, Buffer.from(png, 'base64'));
  }
  // İkinci tık listeden çıkarır
  await medulaJs(`(() => { const r = [...document.querySelectorAll('tr')].find(r => /TRENTAL/.test(r.textContent) && r.querySelector('td.mil-sec input')); if (r) r.querySelector('td.mil-sec input').click(); return !!r; })()`);
  await win.waitForTimeout(800);
  console.log('İKİNCİ TIK SONRASI ÇIKTI SATIRI:', (await win.textContent('#cikti')).split('\n').length, '| seçili radyo:', JSON.stringify((await tabloDurumu()).flat().filter(x => x.includes('[X]'))));
  console.log('EKLENEN SÜTUN (seçim modunda):', JSON.stringify(await medulaJs(`[...document.querySelectorAll('.mil-ek:not(.mil-sec)')].length`)));

  // 4e) Medula sayfasını kapat ve aç
  const olcekOnce = await win.textContent('#yakinlikYuzde');
  if (process.env.EKRAN8) {
    await win.evaluate(() => { document.getElementById('sek-liste').scrollTop = 0; });
    await win.screenshot({ path: process.env.EKRAN8, clip: { x: 800, y: 0, width: 480, height: 950 } });
    await win.evaluate(() => { const d = document.querySelector('#sek-liste details'); if (d) d.open = true; document.getElementById('sek-liste').scrollTop = 1e6; });
    await win.screenshot({ path: process.env.EKRAN8.replace('.png', '-alt.png'), clip: { x: 800, y: 0, width: 480, height: 950 } });
  }
  const panelOnce = await win.evaluate(() => [document.getElementById('cikti').textContent.length, document.getElementById('hasta').value, document.getElementById('sonuc').classList.contains('gizli')]);
  await win.click('#medulaAcKapat');
  console.log('PANEL (kapatmadan önce / sonra):', JSON.stringify(panelOnce), JSON.stringify(await win.evaluate(() => [document.getElementById('cikti').textContent.length, document.getElementById('hasta').value, document.getElementById('sonuc').classList.contains('gizli'), document.getElementById('tc').value, document.getElementById('girenler').children.length])));
  await win.waitForTimeout(800);
  const kapali = await app.evaluate(({ webContents }) => webContents.getAllWebContents().map(w => w.getURL()).filter(u => !u.includes('/ui/')));
  console.log('MEDULA KAPALI:', await win.textContent('#medulaAcKapat'), '| yer tutucu görünür:', await win.isVisible('#medulaKapali'), '| adresler:', JSON.stringify(kapali));
  await win.fill('#tc', '10000000146');
  await win.click('#listele');
  await win.waitForTimeout(300);
  console.log('KAPALIYKEN LİSTELE:', await win.textContent('#durum'));
  if (process.env.EKRAN3) await win.screenshot({ path: process.env.EKRAN3 });
  await win.click('#medulaAc');
  await win.waitForTimeout(3500);
  console.log('ÖLÇEK (önce / sonra):', olcekOnce, '/', await win.textContent('#yakinlikYuzde'), '| KVKK / kod:', JSON.stringify(await medulaJs(`document.getElementById('kvkk') ? [document.getElementById('kvkk').checked, document.getElementById('kod').value] : null`)));
  console.log('MEDULA AÇIK:', await win.textContent('#medulaAcKapat'), '| yer tutucu görünür:', await win.isVisible('#medulaKapali'), '| giriş alanları:', JSON.stringify(await medulaJs(`[document.getElementById('kullanici')?.value, document.getElementById('sifre')?.value]`)));
  await medulaJs(`(() => { const k = document.getElementById('kod'); if (!k) return null; k.value = '11111';
    k.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); return 1; })()`);
  await win.waitForTimeout(3500);
  console.log('YENİDEN GİRİŞ SONRASI ÖLÇEK:', await win.textContent('#yakinlikYuzde'), '| adres:', JSON.stringify(await medulaJs('location.pathname.split("/").pop()')));

  // 4f2) Ekran görüntüsü butonu: sayfanın tamamını (iç çerçevede görünmeyen kısım dahil) panoya kopyalar.
  await medulaJs(`(() => { if (window.name !== 'icerik') return null; const u = document.createElement('div'); u.id = 'uzunDeneme'; u.style.cssText = 'height:3000px;background:#ffd'; document.body.append(u); return 1; })()`);
  // Pano önce metinle doldurulur, sonra panodaki resim geri okunur ve boyutu denetlenir.
  await app.evaluate(({ clipboard }) => clipboard.writeText('eski pano'));
  await win.click('#medulaEkran');
  await win.waitForTimeout(1000);
  const pano = await app.evaluate(async ({ clipboard, nativeImage, webContents }) => {
    const oge = (await clipboard.read()).find(x => x.types.includes('image/png'));
    if (!oge) return null;
    const png = Buffer.from(await (await oge.getType('image/png')).arrayBuffer());
    const wc = webContents.getAllWebContents().find(w => w.getURL().includes('/mock/'));
    return { boyut: nativeImage.createFromBuffer(png).getSize(), sayfa: (await wc.capturePage()).getSize(), png: png.toString('base64') };
  });
  console.log('EKRAN GÖRÜNTÜSÜ:', await win.textContent('#durum'), '| panodaki resim:', JSON.stringify(pano && pano.boyut), '| sayfa:', JSON.stringify(pano && pano.sayfa));
  if (!pano || !pano.boyut.width || pano.boyut.width < pano.sayfa.width || pano.boyut.height < 3000) throw new Error('Tüm sayfanın görüntüsü panoya kopyalanmadı');
  const kalan = await medulaJs(`(() => { const u = document.getElementById('uzunDeneme'); if (u) u.remove(); return [!!window.__tamBoy, innerHeight]; })()`);
  console.log('GÖRÜNTÜ SONRASI SAYFA (açık kalan, boy):', JSON.stringify(kalan));
  if (kalan.some(k => k[0] || k[1] > 1500)) throw new Error('Görüntüden sonra sayfa eski haline dönmedi');
  if (process.env.EKRANPANO) fs.writeFileSync(process.env.EKRANPANO, Buffer.from(pano.png, 'base64'));
  if (process.env.EKRANBAR) await win.locator('.bar').screenshot({ path: process.env.EKRANBAR });

  // 4f) Medula'yı yenile: kapatıp açar, giriş sayfası gelir
  await win.fill('#tc', '10000000146');
  await win.click('#medulaYenile');
  await win.waitForTimeout(2500);
  const yenAdres = await app.evaluate(({ webContents }) => webContents.getAllWebContents().map(w => w.getURL()).filter(u => !u.includes('/ui/')).map(u => u.split('/').pop().split('?')[0]));
  console.log('MEDULA YENİLE:', await win.textContent('#medulaAcKapat'), '| adres:', JSON.stringify(yenAdres), '| T.C. kutusu boş:', (await win.inputValue('#tc')) === '', '| buton etkin:', !(await win.isDisabled('#medulaYenile')));
  if (process.env.EKRAN11) await win.screenshot({ path: process.env.EKRAN11, clip: { x: 800, y: 40, width: 480, height: 60 } });

  const png = await app.evaluate(async ({ webContents }) => {
    const wc = webContents.getAllWebContents().find(w => w.getURL().includes('/mock/'));
    return (await wc.capturePage()).toPNG().toString('base64');
  });
  fs.writeFileSync(path.join(out, 'medula2.png'), Buffer.from(png, 'base64'));
  const png2 = await app.evaluate(async ({ BrowserWindow }) => (await BrowserWindow.getAllWindows()[0].capturePage()).toPNG().toString('base64'));
  fs.writeFileSync(path.join(out, 'panel2.png'), Buffer.from(png2, 'base64'));
  await app.close();
})().catch(e => { console.error(e); process.exit(1); });
