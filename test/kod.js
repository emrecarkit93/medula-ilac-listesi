// Uçtan uca deneme: kodu olmayan ilaçların kodunu Medula'dan alma (İlaç Ara > İlaç Bilgi).
// Yerel bir sunucu iki farklı Medula ekranını taklit eder:
//  A) ad yazılır, "İlaç Bilgi" aynı pencerede bilgi ekranını açar
//  B) arama ayrı pencerededir, "Ara" sonrası satır işaretlenir, "İlaç Bilgi" yeni pencere açar
//  C) "İlaç Ara" reçete ekranında yazısı olmayan bir kutucuk açar, "İlaç Bilgi" reçete ekranındadır, bilgi aynı sayfada kutuda açılır
//  D) C gibi, ama "İlaç Ara" sayfayı yeniden yükler
//  E) "İlaç Ara" tarayıcının kendi yazı kutusunu (prompt) açar
const path = require('path');
const fs = require('fs');
const os = require('os');
const http = require('http');
const assert = require('node:assert/strict');
const { _electron: electron } = require('playwright-core');

const db = require('../data/ilaclar.json').ilaclar;
const kodsuz = Object.entries(db).filter(([, r]) => r[3] && !r[4] && !r[5] && r[1]).sort((x, y) => x[1][0].localeCompare(y[1][0], 'tr'));
const kod = b => 'SGK' + (Number(b) % 46656).toString(36).toUpperCase().padStart(3, 'X');
const sayfa = g => `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Medula</title></head><body><form onsubmit="return false">${g}</form></body></html>`;
const yasak = '<input type="button" value="Kaydet" onclick="fetch(\'/yasak?Kaydet\')"> <input type="button" value="Ekle" onclick="fetch(\'/yasak?Ekle\')">';
let ekran = 'A', yasakBasilan = [];
const [kodsuzMedulada, yanlisAcilan, farkliAdli, ikiKodlu] = [1, 2, 3, 4].map(i => kodsuz[i][0]);
const cokSayi = Object.values(db).filter(r => r[3] && !r[4] && / /.test(r[5] || '')).length, toplam = 160 + cokSayi;

function bilgiSayfasi(b, geri) {
  // Yanlış ilaç açılırsa kod kaydedilmemeli
  const g = b === yanlisAcilan ? kodsuz[9][0] : b;
  return sayfa(`<h3>İlaç Bilgileri</h3>${geri}<table><tr><td>Barkod</td><td>${g}</td></tr><tr><td>İlaç Adı</td><td>${db[g][0]}</td></tr>
    <tr><td>Etken Madde Kodu</td><td><input readonly value="${g === kodsuzMedulada ? '' : g === ikiKodlu ? kod(g) + ' SGKZZZ' : kod(g)}"></td></tr></table><p>Eşdeğer: SGKAAA</p>`);
}
// C, D ve E: reçete ekranı. Hasta alanlarına yazılırsa veya hastanın ilaç tablosuna dokunulursa /yasak çağrılır
const recete = q => sayfa(`<table><tr><td>T.C. Kimlik No</td><td><input type="text" id="f:t1" name="f:t1" value="${q.get('kutu') ? '' : '10000000146'}" onchange="fetch('/yasak?TC')"></td>
    <td>Reçete No</td><td><input type="text" id="f:t2" name="f:t2" onchange="fetch('/yasak?ReceteNo')"></td><td><input type="button" value="Sorgula" onclick="fetch('/yasak?Sorgula')"></td></tr></table>
  <table border="1"><tr><th></th><th>Barkod</th><th>İlaç Adı</th><th>Etken Madde</th></tr>${kodsuz.slice(0, 8).map(([b, r]) => `<tr><td><input type="checkbox" onclick="fetch('/yasak?Satir')"></td><td>${b}</td><td>${r[0]}</td><td></td></tr>`).join('')}</table>
  <input type="button" value="İlaç Ara" onclick="${ekran === 'C' ? "document.getElementById('kutu').style.display='block'" : ekran === 'D' ? "location='/giris?kutu=1'" : "ad=prompt('İlaç adı')||''"}">
  <input type="button" value="İlaç Bilgi" onclick="bilgi()"> ${yasak}
  <div id="kutu" style="display:${q.get('kutu') ? 'block' : 'none'};position:absolute;top:50px;left:50px;background:#ffd;padding:20px"><input type="text" name="f:x9"></div>
  <div id="modal" style="position:absolute;top:120px;left:80px;background:#dfd"></div>
  <script>var ad=''; async function bilgi(){ const k=document.getElementById('kutu'); const q=k.style.display==='block'?k.querySelector('input').value:ad;
    if(!q){alert('İlaç adı giriniz');return;} const t=await (await fetch('/parca?ad='+encodeURIComponent(q))).text(); if(!t){alert('İlaç bulunamadı');return;}
    document.getElementById('modal').innerHTML=t; k.style.display='none'; k.querySelector('input').value=''; }</script>`);
const ara = q => kodsuz.filter(([b, r]) => r[0].startsWith(q) && !(b === farkliAdli && q.length > 12));
const sunucu = http.createServer((istek, cevap) => {
  const u = new URL(istek.url, 'http://x'), q = (u.searchParams.get('ad') || '').trim(), b = u.searchParams.get('b');
  if (u.pathname === '/yasak') { yasakBasilan.push(u.search); return cevap.end(); }
  let h;
  if (u.pathname === '/bilgi') h = bilgiSayfasi(b, u.searchParams.get('p') ? '' : '<input type="button" value="Geri Dön" onclick="location=\'/ara\'">');
  else if (u.pathname === '/parca') { const l = q ? ara(q) : []; h = l.length ? bilgiSayfasi(l[0][0], '').replace(/^[\s\S]*<form[^>]*>|<\/form>[\s\S]*$/g, '') : ''; }
  else if (u.pathname === '/ara' && ekran === 'A') {
    if (q) { const l = ara(q); if (l.length) { cevap.writeHead(302, { Location: '/bilgi?b=' + l[0][0] }); return cevap.end(); } }
    h = sayfa(`<table><tr><td>İlaç Adı :</td><td><input type="text" id="ad"></td></tr></table><input type="button" value="İlaç Bilgi" onclick="location='/ara?ad='+encodeURIComponent(document.getElementById('ad').value)"> ${yasak}
      ${q ? '<script>alert("İlaç bulunamadı")</script>' : ''}`);
  } else if (u.pathname === '/ara') {
    h = sayfa(`<table><tr><td>Barkod</td><td><input type="text" id="bk"></td></tr><tr><td>İlaç Adı</td><td><input type="text" id="ad" value="${q}"></td></tr></table>
      <input type="button" value="Ara" onclick="location='/ara?ad='+encodeURIComponent(document.getElementById('ad').value)">
      <input type="button" value="İlaç Bilgi" onclick="const s=document.querySelector('input[name=s]:checked'); if(!s) alert('İlaç seçiniz'); else window.open('/bilgi?p=1&b='+s.value,'bilgi'+Date.now())"> ${yasak}
      <table border="1"><tr><th></th><th>Barkod</th><th>İlaç Adı</th><th></th></tr>${q ? ara(q).map(([x, r]) => `<tr><td><input type="radio" name="s" value="${x}"></td><td>${x}</td><td>${r[0]}</td><td><a href="/yasak?Sec">Seç</a></td></tr>`).join('') : ''}</table>`);
  } else if (u.pathname === '/bos') h = sayfa('<p>Ana sayfa</p>');
  else if ('CDE'.includes(ekran)) h = recete(u.searchParams);
  else h = sayfa(`<p>Reçete Giriş</p><input type="button" value="İlaç Ara" onclick="${ekran === 'A' ? "location='/ara'" : "window.open('/ara','ara')"}"> ${yasak}`);
  cevap.setHeader('Content-Type', 'text/html; charset=utf-8');
  cevap.end(h);
});

async function dene(ad, adres, is) {
  const klasor = fs.mkdtempSync(path.join(os.tmpdir(), 'mil-kod-'));
  const app = await electron.launch({ args: ['--no-sandbox', path.join(__dirname, '..')], env: { ...process.env, XDG_CONFIG_HOME: klasor, MEDULA_ADRES: adres } });
  try {
    await app.firstWindow();
    let win = null;
    for (let i = 0; i < 50 && !win; i++) { win = app.windows().find(w => w.url().includes('/ui/index.html')) || null; if (!win) await new Promise(r => setTimeout(r, 100)); }
    await win.waitForFunction(() => document.getElementById('kodlarSayi').textContent.length > 0);
    await win.waitForTimeout(1500);
    await win.click('[data-sekme=ayarlar]');
    await win.click('#katlaIlac > summary');
    await is(win, app, async () => JSON.parse(fs.readFileSync(path.join(klasor, 'Medula Ilac Listesi', 'elle-kod.json'), 'utf8')));
    console.log(ad + ' TAMAM');
  } finally { await app.close(); }
}
const bekleBitti = win => win.waitForFunction(() => document.getElementById('kodlarDur').classList.contains('gizli') && /bakıldı|kapalı/.test(document.getElementById('kodlarDurum').textContent), null, { timeout: 90000 });

(async () => {
  await new Promise(r => sunucu.listen(0, '127.0.0.1', r));
  const kokAdres = 'http://127.0.0.1:' + sunucu.address().port;
  for (const e of (process.env.KODEKRAN || 'ABCDE')) {
    ekran = e; yasakBasilan = [];
    await dene('Ekran ' + e, kokAdres + '/giris', async (win, app, kayit) => {
      assert.ok((await win.textContent('#kodlarSayi')).includes(`kodu olmayan 160 ilaç ve birden çok kodu olan ${cokSayi} ilaç`));
      await win.click('#kodlarAl');
      assert.ok(await win.isDisabled('#listele') && await win.isDisabled('#raporKontrol'));
      await win.waitForFunction(() => Number((document.getElementById('kodlarDurum').textContent.match(/Bulunan kod: (\d+)/) || [])[1]) >= 5, null, { timeout: 90000 });
      if (process.env.EKRANKOD) await win.locator('#katlaIlac').screenshot({ path: process.env.EKRANKOD });
      await win.click('#kodlarDur');
      await bekleBitti(win);
      const k = await kayit(), metin = await win.textContent('#kodlarDurum');
      const kayitli = Object.keys(k).filter(a => a[0] === 'B').map(a => a.slice(1));
      assert.ok(kayitli.length >= 5);
      for (const b of kayitli) { assert.equal(k['B' + b].kod, kod(b)); assert.equal(k['B' + b].kaynak, 'medula'); }
      assert.ok(!kayitli.includes(kodsuzMedulada) && !kayitli.includes(ikiKodlu) && !kayitli.includes(yanlisAcilan), 'kodu olmayan veya yanlış açılan ilaç kaydedildi');
      assert.ok(kayitli.includes(farkliAdli), 'adı Medula\'da farklı olan ilaç bulunamadı');
      assert.ok(metin.startsWith('Durduruldu.') && metin.includes(db[kodsuzMedulada][0]) && metin.includes(db[ikiKodlu][0] + ' (' + kod(ikiKodlu) + ' SGKZZZ)') && metin.includes(db[yanlisAcilan][0]), metin);
      assert.deepEqual(yasakBasilan, []);
      // A ekranında her şey ana Medula sayfasında açılır, B ekranında ek pencereler kapanmalı
      if (e === 'B') assert.equal(app.windows().filter(w => /\/(bilgi|ara)/.test(w.url())).length, 0, 'açılan pencere kapanmadı');
      const kalan = await win.evaluate(() => api.kodlarSayi());
      assert.equal(kalan.toplam, toplam - kayitli.length);
      assert.ok(!await win.isDisabled('#listele'));
      await win.click('#kodlarKopyala');
      await win.waitForFunction(() => /kopyalandı/.test(document.getElementById('kodlarDurum').textContent));
      const pano = (await win.evaluate(() => api.panoOku())).split(/\r?\n/);
      assert.equal(pano.length, kayitli.length);
      assert.match(pano[0], /^\d{13}\t.+\tSGK[A-Z0-9]{3}$/);
      console.log('  ' + metin.slice(0, 150));
    });
  }
  // "İlaç Ara" butonu olmayan sayfada iki denemeden sonra durur, hiçbir şey kaydetmez
  await dene('İlaç Ara yok', kokAdres + '/bos', async win => {
    await win.click('#kodlarAl');
    await bekleBitti(win);
    assert.match(await win.textContent('#kodlarDurum'), /"İlaç Ara" butonu bulunamadı.* 0 kod kaydedildi/);
  });
  sunucu.close();
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
