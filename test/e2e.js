// Uçtan uca deneme: giriş bilgileri, liste ve Medula tablosuna eklenen sütun.
const path = require('path');
const fs = require('fs');
const { _electron: electron } = require('playwright-core');

(async () => {
  const out = process.argv[2] || '/tmp';
  // Sahte Claude API: gerçek API çağrılmaz. 1. istekte SUT araması, 2. istekte sonuç.
  const yzIstekler = [];
  const yzSunucu = require('http').createServer((req, res) => {
    let g = '';
    req.on('data', d => { g += d; });
    req.on('end', () => {
      const govde = g ? JSON.parse(g) : null;
      yzIstekler.push({ yol: req.url, govde });
      const mesaj = (content, stop) => ({ id: 'msg_e2e', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content, stop_reason: stop,
        usage: { input_tokens: 1200, output_tokens: 300, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } });
      let c;
      if (req.method === 'GET') c = { id: 'claude-opus-5-5', type: 'model', display_name: 'Claude Opus 5.5', created_at: '2026-01-01T00:00:00Z' };
      else if (govde.messages.length === 1) c = mesaj([{ type: 'tool_use', id: 'tu_1', name: 'sut_ara', input: { kelimeler: 'statin' } }], 'tool_use');
      else {
        const ilk = govde.messages[0].content;
        const adlar = [...ilk.matchAll(/^\d+\. ([^|\n]+?)(?: \||$)/gm)].map(m => m[1]);
        c = mesaj([{ type: 'tool_use', id: 'tu_2', name: 'sonuc_bildir', input: {
          ilaclar: adlar.map((a, i) => ({ ilac: a, sonuc: i === 0 ? 'uygun' : 'belirsiz', sut_maddesi: '4.2.28', gerekce: 'Deneme gerekçesi.', eksikler: i === 0 ? [] : ['Tetkik sonucu raporda yok.'] })),
          genel_not: 'Deneme notu.' } }], 'tool_use');
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(c));
    });
  });
  await new Promise(r => yzSunucu.listen(0, '127.0.0.1', r));
  const app = await electron.launch({
    args: ['--no-sandbox', path.join(__dirname, '..')],
    env: { ...process.env, MEDULA_ADRES: 'file://' + path.join(__dirname, 'mock', 'login.html'), YZ_ADRES: 'http://127.0.0.1:' + yzSunucu.address().port }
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

  // 1) Giriş bilgilerini Ayarlar'a kaydet
  await win.click('[data-sekme=ayarlar]');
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
  await win.click('#listeleUst'); // T.C. kutusunun yanındaki Listele (elle yazılan numara)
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
  await win.fill('#listeNotu', 'Parasını ödedi');
  console.log('LİSTE NOTU SON SATIR:', (await win.textContent('#cikti')).split('\n').slice(-2).join(' | '));
  if (process.env.EKRAN9) { await win.evaluate(() => document.getElementById('listeNotu').scrollIntoView({ block: 'start' })); await win.screenshot({ path: process.env.EKRAN9, clip: { x: 800, y: 90, width: 480, height: 520 } }); }
  // 2c) Medula "yeniden giriş yapınız" derse program Reçete Giriş ekranını açar ve T.C. yazar
  await medulaJs(`window.name === 'icerik' ? (location = 'hata.html', 1) : null`);
  await win.waitForTimeout(4000);
  console.log('YENİDEN GİRİŞ SONRASI:', JSON.stringify(await medulaJs(`window.name === 'icerik' ? [location.pathname.split('/').pop(), (document.getElementById('form1:tcNo') || {}).value] : null`)), '|', await win.textContent('#durum'));
  // 2d) Yazdır, "Veresiyeye Bakıldı" işaretlenmeden çalışmaz
  const yazdirDurum = async () => win.evaluate(() => [document.getElementById('veresiye').checked, document.getElementById('yazdir').disabled]);
  console.log('VERESİYE (önce):', JSON.stringify(await yazdirDurum()));
  await win.click('#veresiye');
  console.log('VERESİYE (işaretli):', JSON.stringify(await yazdirDurum()));
  await win.click('#veresiye');
  console.log('VERESİYE (ikinci tık):', JSON.stringify(await yazdirDurum()));
  await win.click('#veresiye');
  if (process.env.EKRAN2) {
    await win.evaluate(() => document.querySelector('#girenler .doz-hucre').closest('tr').scrollIntoView());
    await win.waitForTimeout(300);
    await win.screenshot({ path: process.env.EKRAN2 });
    await win.evaluate(() => document.getElementById('yazdir').scrollIntoView({ block: 'center' }));
    await win.screenshot({ path: process.env.EKRAN2.replace('.png', '-yazdir.png') });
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
  await win.click('#rehberDosya');
  await win.waitForFunction(() => document.getElementById('rehberDurum').textContent.length > 0, null, { timeout: 10000 });
  console.log('EXCEL İÇE AKTARMA:', await win.textContent('#rehberDurum'), '|', await win.textContent('#rehberSayi'));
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
  console.log('ETİKETLER:', JSON.stringify(await win.$$eval('.mod label', ls => ls.map(l => l.textContent.trim()))), '| YAZDIR:', !!(await win.$('#yazdir')));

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
  await win.click(ezSatir + ' .kod-satir .kod-btn');
  console.log('DÜZENLE DEĞERİ:', await win.inputValue(ezSatir + ' .kod-girdi'));
  await win.click('[data-sekme=ayarlar]');
  console.log('AYARLARDA KOD:', JSON.stringify(await win.$$eval('#elleEtkenListe li', ls => ls.filter(l => /SGK kodu/.test(l.innerText)).map(l => l.innerText.replace(/\s+/g, ' ')))));
  await win.click('[data-sekme=liste]');
  await win.click(ezSatir + ' .kod-gir button:has-text("Sil")');
  await win.waitForTimeout(300);
  console.log('SİLİNCE FORM:', !!(await win.$(ezSatir + ' .kod-gir')));
  if (process.env.EKRAN13) await (await win.$(ezSatir)).screenshot({ path: process.env.EKRAN13 });
  await win.click(ezSatir + ' button.sil');
  // 4c2 öncesi: yapay zeka ayarı açılır (rapor kontrolünden sonra buton görünür)
  console.log('YZ KAPALIYKEN BUTON:', await win.isVisible('#yzKontrol'));
  await win.click('[data-sekme=ayarlar]');
  await win.check('[data-ayar=yzAcik]');
  await win.fill('[data-ayar=yzAnahtar]', 'sk-ant-deneme-anahtar-123');
  await win.click('#yzDene');
  await win.waitForFunction(() => !/deneniyor/.test(document.getElementById('yzAnahtarDurum').textContent), null, { timeout: 20000 });
  console.log('YZ ANAHTAR DENE:', await win.textContent('#yzAnahtarDurum'));
  await win.click('#ayarKaydet');
  await win.waitForTimeout(800);
  const ayarYz = fs.readFileSync(path.join(process.env.HOME, '.config', 'Medula Ilac Listesi', 'ayarlar.json'), 'utf8');
  console.log('YZ ANAHTAR DÜZ METİN MI:', ayarYz.includes('sk-ant-deneme-anahtar-123'), '| ALAN:', JSON.stringify(await win.inputValue('[data-ayar=yzAnahtar]')),
    '|', await win.getAttribute('[data-ayar=yzAnahtar]', 'placeholder'));
  await win.click('[data-sekme=liste]');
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

  // 4c3) Yapay zeka ile ödeme şartı kontrolü (sahte Claude API). Ayar 4c2 öncesinde açıldı.
  console.log('YZ AÇIKKEN BUTON:', await win.isVisible('#yzKontrol'));
  const hastaAdi = await win.inputValue('#hasta');
  await win.click('#yzKontrol');
  await win.waitForTimeout(300);
  await win.waitForFunction(() => !document.getElementById('yzKontrol').disabled, null, { timeout: 60000 });
  console.log('YZ DURUM:', await win.textContent('#yzDurum'));
  console.log('YZ SONUÇ:', JSON.stringify(await win.$$eval('#yzSonuc .yz-rapor', ls => ls.map(l => l.innerText.replace(/\n/g, ' | ')))));
  const giden = JSON.stringify(yzIstekler.filter(i => i.govde).map(i => i.govde));
  console.log('YZ İSTEK:', yzIstekler.length, '| T.C. GİTTİ Mİ:', giden.includes('10000000146'), '| HASTA ADI GİTTİ Mİ:', !!hastaAdi && giden.includes('DENEME'),
    '| HEKİM ADI GİTTİ Mİ:', giden.includes('HEKİMOĞLU'), '| DİPLOMA:', giden.includes('98765'), '| LDL GİTTİ:', giden.includes('LDL 195'), '| YAŞ:', /yaş \d+/.test(giden));
  const ilkIstek = yzIstekler.find(i => i.govde && i.govde.messages);
  if (ilkIstek) console.log('YZ RAPOR ÖZETİ:', JSON.stringify((ilkIstek.govde.messages[0].content.match(/<rapor>([\s\S]*?)<\/rapor>/) || [])[1]));
  if (process.env.EKRAN14) await (await win.$('#raporSonuc')).screenshot({ path: process.env.EKRAN14 });
  await win.click('[data-sekme=ayarlar]');
  await win.uncheck('[data-ayar=yzAcik]');
  await win.click('#ayarKaydet');
  await win.waitForTimeout(500);
  await win.click('[data-sekme=liste]');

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
  yzSunucu.close();
})().catch(e => { console.error(e); process.exit(1); });
