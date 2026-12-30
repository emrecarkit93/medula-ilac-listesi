// Medula İlaç Listesi: ana süreç.
// Solda Medula sayfası (gömülü tarayıcı), sağda ilaç listesi paneli.
const { app, BrowserWindow, WebContentsView, ipcMain, clipboard, ClipboardItem, globalShortcut, Menu, safeStorage, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const DEFAULTS = require('./src/defaults');
const R = require('./src/rules');
const P = require('./src/page');
const H = require('./src/rehber');
const X = require('./src/xlsx');
const Y = require('./src/yedek');
const { listeHtml, belgeHtml } = require('./src/yazdir');

// Windows görev çubuğu programı bu kimlikle tanır ve exe simgesini gösterir
if (process.platform === 'win32') app.setAppUserModelId('tr.eczane.medulailaclistesi');

const PANEL_W = 480;
const BAR_H = 46;

let win = null;
let medula = null;

// Açılış süreleri: program yavaş açılırsa nedeni tanı bilgisinden görülür (son 10 açılış, kişisel bilgi yok)
const acilis = { tarih: new Date().toISOString(), surum: '', baslatici: process.env.MEDULA_BASLATICI || '', ms: {} };
const acilisDosyasi = () => path.join(app.getPath('userData'), 'acilis.json');
const surecBasi = (process.getCreationTime && process.getCreationTime()) || Date.now();
function acilisOku() { try { return JSON.parse(fs.readFileSync(acilisDosyasi(), 'utf8')).slice(0, 10); } catch { return []; } }
let acilisYazildi = false;
function acilisAni(ad) {
  if (ad in acilis.ms) return;
  acilis.ms[ad] = Math.round(Date.now() - surecBasi);
  if (acilisYazildi || !('panel' in acilis.ms) || !('medula' in acilis.ms)) return;
  acilisYazildi = true;
  acilis.surum = SURUM;
  try { fs.writeFileSync(acilisDosyasi(), JSON.stringify([acilis, ...acilisOku()].slice(0, 10), null, 1)); } catch {}
}
const popups = new Set(); // Medula'nın açtığı ek pencereler

// ---------- Ayarlar ----------
const ayarDosyasi = () => path.join(app.getPath('userData'), 'ayarlar.json');
const ESKI_ADRES = 'https://medeczane.sgk.gov.tr/';
const sifrele = t => {
  if (!t) return '';
  return safeStorage.isEncryptionAvailable() ? 'enc:' + safeStorage.encryptString(t).toString('base64') : 'txt:' + t;
};
const coz = t => {
  if (!t) return '';
  try {
    if (t.startsWith('enc:')) return safeStorage.decryptString(Buffer.from(t.slice(4), 'base64'));
    if (t.startsWith('txt:')) return t.slice(4);
  } catch {}
  return '';
};
function ayarlariOku() {
  let kayitli = {};
  try { kayitli = JSON.parse(fs.readFileSync(ayarDosyasi(), 'utf8')); } catch {}
  const a = R.mergeSettings(DEFAULTS, kayitli);
  R.listeleriGuncelle(a, kayitli, DEFAULTS);
  if (a.medulaAdres === ESKI_ADRES) a.medulaAdres = DEFAULTS.medulaAdres;
  a.sifre = coz(kayitli.sifreSakli);
  delete a.sifreSakli;
  return a;
}
function ayarlariYaz(a) {
  const k = { ...a, sifreSakli: sifrele(a.sifre || '') };
  delete k.sifre;
  fs.mkdirSync(path.dirname(ayarDosyasi()), { recursive: true });
  fs.writeFileSync(ayarDosyasi(), JSON.stringify(k, null, 2), 'utf8');
}

// Her sayfa yüklenince: giriş alanlarını doldur, ilaç tablosuna giriş tarihi sütununu ekle.
function sayfaHazir(wc) {
  const islem = () => {
    if (wc.isDestroyed()) return;
    const a = ayarlariOku();
    if (a.kullaniciAdi || a.sifre) {
      tumCercevelerde(wc, `(${P.pageGiris.toString()})(${JSON.stringify(a.kullaniciAdi)}, ${JSON.stringify(a.sifre)})`)
        .then(r => {
          if (r.some(x => x && x.giris)) gunlukBekliyor = true;
          if (r.some(x => x && x.odak) && !wc.isDestroyed()) wc.focus();
        });
    }
    yenidenGirisKontrol(wc);
    if (a.gunlukListe !== false) gunlukListeAc(wc);
    if (a.girisSutunu) tumCercevelerde(wc, `(${P.pageEkSutun.toString()})(${Number(a.raporluGunOnce) || 0})`);
    if (a.otomatikSigdir && medula && wc === medula.webContents) sigdir(false);
    if (secimHaritasi) secimUygula(wc);
  };
  // Medula tablosundaki radyo butonu: sayfa console.log ile "__MIL_SECIM__<id>" yazar
  wc.on('console-message', (e, ...eski) => {
    const mesaj = typeof (e && e.message) === 'string' ? e.message : String(eski[1] || '');
    if (!mesaj.startsWith('__MIL_SECIM__')) return;
    if (win && !win.isDestroyed()) win.webContents.send('medula:secim', mesaj.slice(13));
  });
  const gecikmeli = () => { islem(); setTimeout(islem, 1500); setTimeout(islem, 4000); };
  wc.on('did-frame-finish-load', gecikmeli);
  wc.on('did-navigate-in-page', gecikmeli);
  hazirIslemler.add(islem);
  wc.on('destroyed', () => hazirIslemler.delete(islem));
}
const hazirIslemler = new Set();

// Medula ilaç tablosunda renk ve radyo butonları. Panel her çizimde haritayı gönderir.
// Sayfa yenilenince harita yeniden uygulanır.
let secimHaritasi = null;
const secimKodu = () => `(${P.pageSecim.toString()})(${JSON.stringify(secimHaritasi)})`;
function secimUygula(wc) { return tumCercevelerde(wc, secimKodu()); }

// Medula "Reçete Giriş ekranına yeniden giriş yapınız" derse: menüden "Reçete Giriş"
// ekranını yeniden açar ve son T.C. numarasını yazar (butona basmaz).
let sonTc = '';
let sonKurtarma = 0;
async function yenidenGirisKontrol(wc) {
  if (!medula || kodMesgul || wc !== medula.webContents || Date.now() - sonKurtarma < 20000) return;
  const uyari = (await tumCercevelerde(wc, `(${P.pageYenidenGiris.toString()})()`)).find(r => r && r.ok);
  if (!uyari || Date.now() - sonKurtarma < 20000) return;
  sonKurtarma = Date.now();
  const bildir = m => { if (win && !win.isDestroyed()) win.webContents.send('medula:bilgi', m); };
  const menu = await herSayfada(`(${P.pageButon.toString()})(['RECETEGIRIS'])`, r => r.ok);
  if (!menu) { bildir('Medula "Reçete Giriş ekranına yeniden giriş yapınız" dedi. Soldaki menüden "Reçete Giriş" ekranını açın.'); return; }
  if (!sonTc) { bildir('Medula "yeniden giriş" istedi. Program "Reçete Giriş" ekranını yeniden açtı.'); return; }
  const kod = `(${P.pageFill.toString()})(${JSON.stringify(sonTc)}, { tikla: false })`;
  await bekle(800);
  const x = await bekleSonuc(kod, r => r.ok, 10000, 400);
  bildir(x ? 'Medula "yeniden giriş" istedi. Program "Reçete Giriş" ekranını yeniden açtı ve T.C. numarasını yazdı.'
    : 'Medula "yeniden giriş" istedi. Program "Reçete Giriş" ekranını yeniden açtı.');
}

// Girişten sonra (ana sayfa açılınca): alttaki "Reçete Listesi" > Sorgula > listeden rastgele bir reçete.
// Program açılınca, Medula giriş sayfası görülünce ve "Medula'yı aç" ile bir kez çalışır.
// Sayfa yüklenince ve ayrıca her saniye denenir (Medula sayfayı yeniden yüklemeden değiştirebilir).
let gunlukBekliyor = true;
let gunlukMesgul = false;
let gunlukGirisYok = 0; // giriş formu olmayan bir sayfanın ilk görüldüğü an
let gunlukKayit = { adimlar: [], sayfalar: [] }; // tanı bilgisi
const gunlukKod = (adim, sira) => `(${P.pageGunluk.toString()})(${JSON.stringify(adim)}, ${Number(sira) || 0})`;
async function gunlukTani(not) {
  gunlukKayit.adimlar.push(`${new Date().toLocaleTimeString('tr-TR')} ${not}`);
  if (gunlukKayit.adimlar.length > 40) gunlukKayit.adimlar.shift();
  const sayfalar = [];
  for (const wc of tumSayfalar()) {
    let url = '';
    try { url = new URL(wc.getURL()).pathname; } catch {}
    for (const r of await tumCercevelerde(wc, gunlukKod('tani'))) if (r) sayfalar.push({ pencere: url, ...r });
  }
  gunlukKayit.sayfalar = sayfalar;
}
async function gunlukListeAc(wc, elle) {
  if (!medula || wc !== medula.webContents || !medulaAcik || gunlukMesgul || raporMesgul) return { ok: false };
  if (!gunlukBekliyor && !elle) return { ok: false };
  gunlukMesgul = true;
  const bildir = m => { if (win && !win.isDestroyed()) win.webContents.send('medula:bilgi', m); };
  const G = gunlukKod;
  const adim = m => { gunlukKayit.adimlar.push(`${new Date().toLocaleTimeString('tr-TR')} ${m}`); bildir(m); };
  try {
    let menu = await herSayfada(G('menu', -1), r => r.ok);
    if (!menu) {
      // Giriş sayfasında menü yoktur. Giriş formu olmayan sayfada 10 saniye menü bulunamazsa uyarı verilir.
      const giris = (await tumCercevelerde(wc, `!![...document.querySelectorAll('input[type=password]')].length`)).some(Boolean);
      if (giris || wc.isLoading()) { gunlukGirisYok = 0; }
      else if (!gunlukGirisYok) gunlukGirisYok = Date.now();
      if (elle || (gunlukGirisYok && Date.now() - gunlukGirisYok > 10000)) {
        gunlukBekliyor = false;
        await gunlukTani('menü bulunamadı');
        bildir('Günlük liste: Medula menüsünde "Reçete Listesi" bulunamadı. Ayarlar > İleri düzey > "Tanı bilgisini kopyala" ile bilgiyi geliştiriciye gönderin.');
      }
      return { ok: false };
    }
    gunlukBekliyor = false;
    gunlukGirisYok = 0;
    gunlukKayit.adimlar = [];
    adim(`Günlük liste: alttaki "Reçete Listesi" açılıyor (${menu.r.adet} bağlantı, ${menu.r.etiket}).`);
    let son = Date.now() + 15000;
    let sec = null, bosIlk = 0, menuTekrar = false, sorgulandi = false;
    await bekle(400);
    while (Date.now() < son) {
      // Reçeteler listelendiyse rastgele birine basılır
      const x = await herSayfada(G('sec'), r => r.ok || r.bos);
      if (x && x.r.ok) { sec = x; break; }
      // "Reçete Listesi Sorgulama (Günlük)" ekranı: "Sorgula" butonuna bir kez basılır
      if (!sorgulandi) {
        const s = await herSayfada(G('sorgula'), r => r.ok);
        if (s) {
          sorgulandi = true;
          bosIlk = 0;
          son = Date.now() + 20000;
          adim(`Günlük liste: "Sorgula" butonuna basıldı (${s.r.etiket}), reçeteler bekleniyor.`);
          await bekle(600);
          continue;
        }
      }
      if (x && x.r.bos) {
        // Liste boş görünüyor: reçeteler geç gelebilir, 3 saniye daha beklenir
        if (!bosIlk) bosIlk = Date.now();
        else if (Date.now() - bosIlk > 3000) { sec = x; break; }
      } else if (!sorgulandi && !menuTekrar && Date.now() > son - 12000 && !wc.isLoading()) {
        // 3 saniyede ekran gelmezse alttaki "Reçete Listesi" bağlantısına bir kez daha basılır
        menuTekrar = true;
        if (await herSayfada(G('menu', -1), r => r.ok)) adim('Günlük liste: ekran gelmedi, alttaki "Reçete Listesi" bağlantısına yeniden basıldı.');
      }
      await bekle(200);
    }
    if (!sec) {
      await gunlukTani(sorgulandi ? 'sorgula sonrası reçete listesi bulunamadı' : 'sorgulama ekranı veya reçete listesi bulunamadı');
      bildir(sorgulandi
        ? 'Günlük liste: "Sorgula" butonuna basıldı ama reçete listesi okunamadı. Bir reçeteyi kendiniz açın. Ayarlar > İleri düzey > "Tanı bilgisini kopyala" ile bilgiyi geliştiriciye gönderin.'
        : 'Günlük liste: "Reçete Listesi" açıldı ama "Sorgula" butonu bulunamadı. Ayarlar > İleri düzey > "Tanı bilgisini kopyala" ile bilgiyi geliştiriciye gönderin.');
      return { ok: false };
    }
    if (sec.r.bos) { adim('Günlük liste: listede reçete yok.'); return { ok: true, bos: true }; }
    adim(`Günlük listeden ${sec.r.sira}. reçete açıldı (rastgele seçildi, listede ${sec.r.adet} reçete var).`);
    return { ok: true };
  } catch (e) {
    gunlukKayit.adimlar.push('hata: ' + (e && e.message));
    return { ok: false };
  } finally {
    gunlukMesgul = false;
  }
}
setInterval(() => {
  if (!gunlukBekliyor || !medula || !medulaAcik) return;
  if (ayarlariOku().gunlukListe === false) return;
  gunlukListeAc(medula.webContents);
}, 1000);
ipcMain.handle('gunluk:calistir', async () => {
  if (!medula) return { ok: false };
  gunlukKayit.adimlar = [];
  return gunlukListeAc(medula.webContents, true);
});

// ---------- Pencere ----------
function yerlesim() {
  if (!win || !medula) return;
  const [w, h] = win.getContentSize();
  medula.setBounds({ x: 0, y: BAR_H, width: Math.max(300, w - PANEL_W), height: Math.max(200, h - BAR_H) });
}

function sagTikMenusu(wc) {
  wc.on('context-menu', (_e, p) => {
    const t = [];
    if (p.isEditable) t.push({ role: 'cut', label: 'Kes' }, { role: 'copy', label: 'Kopyala' }, { role: 'paste', label: 'Yapıştır' }, { type: 'separator' });
    else if (p.selectionText) t.push({ role: 'copy', label: 'Kopyala' }, { type: 'separator' });
    t.push(
      { label: 'Geri', enabled: wc.navigationHistory.canGoBack(), click: () => herSayfada(GERI_KODU(), r => r.ok).then(x => { if (!x && wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack(); }) },
      { label: 'İleri', enabled: wc.navigationHistory.canGoForward(), click: () => wc.navigationHistory.goForward() },
      { label: 'Yenile', click: () => wc.reload() }
    );
    Menu.buildFromTemplate(t).popup();
  });
}

function popupIzle(wc) {
  wc.setWindowOpenHandler(() => ({ action: 'allow', overrideBrowserWindowOptions: { width: 1150, height: 820, autoHideMenuBar: true } }));
  wc.on('did-create-window', child => {
    // Pencere kapandıktan sonra child.webContents okunamaz (hata verir): baştan saklanır
    const cwc = child.webContents;
    popups.add(cwc);
    sayfaHazir(cwc);
    sagTikMenusu(cwc);
    popupIzle(cwc);
    child.on('closed', () => popups.delete(cwc));
  });
}

// Sürüm numarası derlemede package.json'a yazılır (ör. 37). Pencere başlığında görünür.
const SURUM = (() => { try { return String(require('./package.json').surum || ''); } catch { return ''; } })();
const PENCERE_BASLIGI = 'Medula İlaç Listesi' + (SURUM ? ' v' + SURUM : '');

function pencereAc() {
  const ayarlar = ayarlariOku();
  win = new BrowserWindow({
    width: 1500, height: 950, minWidth: 1000, minHeight: 600,
    title: PENCERE_BASLIGI,
    icon: path.join(__dirname, 'ui', 'simge.png'),
    autoHideMenuBar: true,
    backgroundColor: '#f4f6f8',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  win.webContents.once('did-finish-load', () => acilisAni('panel'));
  win.on('page-title-updated', e => e.preventDefault());  // başlık sayfanın <title> değeri ile değişmesin
  win.loadFile(path.join(__dirname, 'ui', 'index.html'));

  medula = new WebContentsView({
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, partition: 'persist:medula' }
  });
  win.contentView.addChildView(medula);
  yerlesim();
  let boyutZaman = null;
  win.on('resize', () => {
    yerlesim();
    clearTimeout(boyutZaman);
    boyutZaman = setTimeout(() => { if (ayarlariOku().otomatikSigdir) sigdir(true); }, 400);
  });

  const wc = medula.webContents;
  sagTikMenusu(wc);
  popupIzle(wc);
  sayfaHazir(wc);
  const adresGonder = () => { if (win && !win.isDestroyed()) win.webContents.send('nav', wc.getURL()); };
  wc.on('did-navigate', adresGonder);
  wc.on('did-navigate-in-page', adresGonder);
  wc.on('did-stop-loading', () => acilisAni('medula'));
  wc.on('did-finish-load', () => {
    if (!medulaAcik || wc.getURL().startsWith('about:')) return;
    const a = ayarlariOku();
    wc.setZoomFactor(a.medulaYakinlik || 1);
    yakinlikGonder();
    if (a.otomatikSigdir) {
      // Açılıştaki ilk sayfada sıfırdan sığdır (eski kayıtlı ölçek çok küçük kalmasın), sonra yalnız taşmada küçült.
      const ilk = !ilkSigdirmaYapildi;
      ilkSigdirmaYapildi = true;
      setTimeout(() => sigdir(ilk), 300);
      setTimeout(() => sigdir(false), 1500);
    }
  });
  wc.on('did-fail-load', (_e, code, desc, url, isMain) => {
    if (isMain && code !== -3) win.webContents.send('nav-hata', `${desc} (${url})`);
  });
  wc.loadURL(process.env.MEDULA_ADRES || ayarlar.medulaAdres).catch(() => {});

  // Ana pencere kapanınca metin pencereleri de kapanır, yoksa program açık kalır
  win.on('closed', () => { win = null; medula = null; for (const b of belgeler) b.destroy(); });
}

// ---------- Yakınlık: Medula sayfasını pencereye sığdırma ----------
function yakinlikGonder() {
  if (win && !win.isDestroyed() && medula) {
    win.webContents.send('yakinlik', { yuzde: Math.round(medula.webContents.getZoomFactor() * 100), otomatik: !!ayarlariOku().otomatikSigdir });
  }
}
function yakinlikKaydet(z, otomatik) {
  const a = ayarlariOku();
  a.medulaYakinlik = Math.round(z * 100) / 100;
  if (otomatik !== undefined) a.otomatikSigdir = otomatik;
  ayarlariYaz(a);
}
// Sayfayı pencereye sığdırma.
// - Yalnız yatay taşma varsa küçültür; taşma yoksa hiçbir şey yapmaz (ölçek kendiliğinden değişmez).
// - sifirla=true: önce %100'e döner, sonra sığana kadar küçültür (pencere boyutu değişince, Sığdır butonunda).
const bekle = ms => new Promise(r => setTimeout(r, ms));
let sigdirMesgul = false;
let medulaAcik = true; // "Medula'yı kapat" ile false olur
let ilkSigdirmaYapildi = false;
let bekleyen = null; // ölçüm sürerken gelen istek: null, false (küçült) veya true (sıfırla)
async function sigdir(sifirla) {
  if (!medula || !medulaAcik) return; // kapalı (gizli) sayfa ölçülmez
  if (sigdirMesgul) { bekleyen = bekleyen || !!sifirla; return; }
  sigdirMesgul = true;
  const wc = medula.webContents;
  try {
    const z0 = wc.getZoomFactor();
    if (sifirla && z0 !== 1) { wc.setZoomFactor(1); await bekle(300); }
    const olc = `(() => { const d = document.documentElement, b = document.body; if (!d) return null;
      return [d.clientWidth, Math.max(d.scrollWidth, b ? b.scrollWidth : 0)]; })()`;
    for (let tur = 0; tur < 4; tur++) {
      const olculer = (await tumCercevelerde(wc, olc)).filter(x => x && x[0] > 200);
      const tasan = olculer.filter(([c, sw]) => sw - c > 1);
      if (!tasan.length) break;
      const oran = Math.min(...tasan.map(([c, sw]) => c / sw));
      const z = wc.getZoomFactor();
      const yeni = Math.max(0.5, Math.floor(z * oran * 100 - 0.5) / 100);
      if (yeni >= z) break;
      wc.setZoomFactor(yeni);
      await bekle(300);
    }
    if (Math.abs(wc.getZoomFactor() - (ayarlariOku().medulaYakinlik || 1)) >= 0.005) yakinlikKaydet(wc.getZoomFactor());
  } catch {}
  finally {
    sigdirMesgul = false;
    yakinlikGonder();
    if (bekleyen !== null) { const b = bekleyen; bekleyen = null; sigdir(b); }
  }
}
ipcMain.handle('yakinlik', async (_e, cmd) => {
  if (!medula) return;
  const wc = medula.webContents;
  if (cmd === 'sigdir') { yakinlikKaydet(wc.getZoomFactor(), true); await sigdir(true); return; }
  const z = Math.max(0.5, Math.min(1.5, wc.getZoomFactor() + (cmd === 'arti' ? 0.05 : -0.05)));
  wc.setZoomFactor(z);
  yakinlikKaydet(z, false);
  yakinlikGonder();
});

// ---------- Yazdırma ----------
ipcMain.handle('yazdir', async (_e, veri) => {
  const html = listeHtml(veri);
  const pw = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true } });
  try {
    await pw.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    return await new Promise(res => pw.webContents.print({ silent: false, printBackground: true }, (ok, hata) => res({ ok, hata })));
  } finally {
    if (!pw.isDestroyed()) pw.close();
  }
});

// ---------- Medula sayfasında kod çalıştırma ----------
const tumSayfalar = () => [medula && medula.webContents, ...popups].filter(w => w && !w.isDestroyed());

// Her çerçevede kodu çalıştırır. Yenilenmekte olan bir çerçeve hiç cevap vermeyebilir:
// bu yüzden her çerçeve için en fazla 3 saniye beklenir.
async function tumCercevelerde(wc, code, sure = 3000) {
  if (!wc || wc.isDestroyed() || !wc.mainFrame) return [];
  let frames = [];
  try { frames = wc.mainFrame.framesInSubtree; } catch { return []; }
  return Promise.all(frames.map(f => {
    let zaman;
    const sinir = new Promise(r => { zaman = setTimeout(() => r(null), sure); });
    const is = Promise.resolve().then(() => f.executeJavaScript(code)).catch(() => null);
    return Promise.race([is, sinir]).finally(() => clearTimeout(zaman));
  }));
}

ipcMain.handle('medula:doldur', async (_e, tc) => {
  if (kodMesgul) return { ok: false };
  sonTc = tc;
  const a = ayarlariOku();
  const code = `(${P.pageFill.toString()})(${JSON.stringify(tc)}, ${JSON.stringify({ tcSecici: a.tcSecici, ilacSecici: a.ilacSecici })})`;
  const ilk = await herSayfada(code, r => r.ok);
  if (ilk) return ilk.r;
  // T.C. alanı yoksa (ör. ilaç veya rapor ekranı açık) "Geri Dön" butonuna bas (en çok 3 kez)
  for (let k = 0; k < 3; k++) {
    const geri = await herSayfada(GERI_KODU(), r => r.ok);
    if (!geri) return { ok: false };
    const x = await bekleSonuc(code, r => r.ok, 6000);
    if (x) return x.r;
  }
  return { ok: false };
});

ipcMain.handle('medula:isaretle', async (_e, harita) => {
  secimHaritasi = harita && Object.keys(harita).length ? harita : null;
  let n = 0;
  for (const wc of tumSayfalar()) for (const r of await tumCercevelerde(wc, `(${P.pageSecim.toString()})(${JSON.stringify(secimHaritasi)})`)) n += Number(r) || 0;
  return n;
});

ipcMain.handle('medula:oku', async () => {
  const code = `(${P.pageRead.toString()})()`;
  let best = null, hasta = '', tcOnEk = '', imza = 0;
  const tani = [];
  for (const wc of tumSayfalar()) {
    for (const r of await tumCercevelerde(wc, code)) {
      if (!r) continue;
      tani.push(r.tani);
      imza = (imza * 31 + r.imza) | 0;
      if (r.hasta && !hasta) hasta = r.hasta;
      if (r.tcOnEk && !tcOnEk) tcOnEk = r.tcOnEk;
      for (const t of r.tables) if (!best || t.rows.length > best.rows.length) best = t;
    }
  }
  // Rapor ekranları için tanı bilgisi (T.C. numaraları gizlenir)
  const raporTani = [];
  const gizle = x => JSON.parse(JSON.stringify(x).replace(/\d{11}/g, '***********'));
  for (const wc of tumSayfalar()) {
    for (const k of ['liste', 'detay']) {
      for (const r of await tumCercevelerde(wc, `(${P.pageRapor.toString()})('${k}')`)) {
        if (r && (r.tablo || r.var)) raporTani.push(gizle({ ekran: k, ...r, metin: r.metin ? r.metin.slice(0, 1500) : undefined }));
      }
    }
  }
  return { table: best, hasta, tcOnEk, imza, tani, raporTani, gunluk: gunlukKayit, ilacKodu: kodKayit, acilis: acilisYazildi ? acilisOku() : [acilis, ...acilisOku()] };
});

// ---------- Rapor kontrolü ----------
// Geri Dön > T.C. yaz > Rapor > raporları tek tek aç ve oku.
// Kodu çerçevelerde sırayla çalıştırır ve ilk kabul edilen sonuçta durur.
// Böylece bir buton yalnız bir kez tıklanır (iki çerçevede aynı ekran olsa bile).
async function herSayfada(code, kabul) {
  for (const wc of tumSayfalar()) {
    let frames = [];
    try { frames = wc.mainFrame.framesInSubtree; } catch { continue; }
    for (const f of frames) {
      let zaman;
      const sinir = new Promise(r => { zaman = setTimeout(() => r(null), 3000); });
      const r = await Promise.race([Promise.resolve().then(() => f.executeJavaScript(code)).catch(() => null), sinir]).finally(() => clearTimeout(zaman));
      if (r && kabul(r)) return { r, wc };
    }
  }
  return null;
}
async function bekleSonuc(code, kabul, sure, aralik = 250) {
  const son = Date.now() + sure;
  for (;;) {
    const x = await herSayfada(code, kabul);
    if (x) return x;
    if (Date.now() > son) return null;
    await bekle(aralik);
  }
}
// Bir tıklamadan sonra sayfa yüklenmeye başlarsa yüklenmenin bitmesini bekler.
// Yükleme başlamazsa (aynı sayfada değişiklik) en çok "baslamaSure" ms bekler.
function gezintiBekle(baslamaSure = 1200, sure = 15000) {
  const wc = medula && medula.webContents;
  if (!wc) return Promise.resolve();
  return new Promise(resolve => {
    let bitti = false;
    const son = () => { if (bitti) return; bitti = true; wc.removeListener('did-start-loading', basla); wc.removeListener('did-stop-loading', son); clearTimeout(z1); clearTimeout(z2); resolve(); };
    const basla = () => { clearTimeout(z1); };
    wc.on('did-start-loading', basla);
    wc.on('did-stop-loading', son);
    const z1 = setTimeout(son, baslamaSure);
    const z2 = setTimeout(son, sure);
  });
}
const GERI_KODU = () => `(${P.pageButon.toString()})(['GERIDON'])`;
let raporMesgul = false;
ipcMain.handle('rapor:kontrol', async (e, istek) => {
  if (raporMesgul) return { ok: false, hata: 'Rapor kontrolü zaten çalışıyor.' };
  raporMesgul = true;
  const tc = typeof istek === 'string' ? istek : istek.tc;
  const ilaclar = (istek && istek.ilaclar) || [];
  const durum = m => { try { e.sender.send('rapor:durum', m); } catch {} };
  const a = ayarlariOku();
  const liste = `(${P.pageRapor.toString()})('liste')`;
  const detay = `(${P.pageRapor.toString()})('detay')`;
  const basla = Date.now();
  try {
    // 1) Sağ üstteki "Geri Dön" butonu
    durum('Medula: "Geri Dön" butonuna basılıyor...');
    const yukleme = gezintiBekle();
    const geri = await herSayfada(GERI_KODU(), r => r.ok);
    if (geri) await yukleme;

    // 2) T.C. alanını doldur ve "Rapor" butonuna bas
    durum('Medula: T.C. yazılıyor ve "Rapor" butonuna basılıyor...');
    const dolKodu = `(${P.pageFill.toString()})(${JSON.stringify(tc)}, ${JSON.stringify({ tcSecici: a.tcSecici, buton: 'RAPOR', butonSecici: a.raporSecici })})`;
    const dol = await bekleSonuc(dolKodu, r => r.ok, 12000);
    if (!dol) return { ok: false, hata: geri ? 'Geri dönüldü ama "Reçete Sahibi T.C." alanı bulunamadı.' : '"Geri Dön" butonu ve "Reçete Sahibi T.C." alanı bulunamadı. Medula\'da T.C. ekranını açın.' };
    if (!dol.r.buton) return { ok: false, hata: '"Rapor" butonu bulunamadı.' };

    // 3) Rapor listesi
    durum('Medula: rapor listesi bekleniyor...');
    const l = await bekleSonuc(liste, r => r.tablo || r.yok, 20000);
    if (!l) return { ok: false, hata: 'Rapor listesi okunamadı. Ayarlar > İleri düzey > "Tanı bilgisini kopyala" ile bilgi gönderin.' };
    if (!l.r.tablo) return { ok: true, raporlar: [], raporYok: true };
    const satirlar = l.r.satirlar;
    if (!satirlar || !satirlar.length) return { ok: true, raporlar: [], raporYok: true };
    if (l.r.etkenSutunu) return { ok: true, raporlar: satirlar };

    // 4) Hangi raporlar açılacak: önce süresi devam edenler (en geç biten önce), sonra gerekirse bitmişler
    const bugun = R.today();
    const bit = s0 => R.parseDate(s0.bitis);
    const aktif = satirlar.filter(s0 => !bit(s0) || bit(s0) >= bugun).sort((x, y) => (bit(y) || 9e15) - (bit(x) || 9e15));
    const bitmis = satirlar.filter(s0 => bit(s0) && bit(s0) < bugun).sort((x, y) => bit(y) - bit(x));
    // Aranan: etken maddesi veya kodu bilinen ilaçlar. Raporsuz görünen ilaç da hastanın raporunda olabilir,
    // bu yüzden süresi devam eden raporlarda o da aranır (aşı hariç).
    const aranan = ilaclar.filter(d => (d.raporlu || d.kategori !== 'asi') && (d.etken || d.malzeme || R.ilacKodlari(d).length)).map(d => ({ d, bulundu: false }));
    const raporluAranan = aranan.filter(x => x.d.raporlu);
    // Etken maddesi bilinmeyen raporlu ilaç varsa süresi devam eden raporların hepsi açılır
    // (etken madde sonra elle yazılınca tekrar açmaya gerek kalmaz)
    const bilinmeyen = ilaclar.some(d => d.raporlu && !d.etken && !d.malzeme && !R.ilacKodlari(d).length);
    const hepsiBulundu = () => !bilinmeyen && aranan.length > 0 && aranan.every(x => x.bulundu);
    const okunan = new Map(); // satır no -> rapor
    let onceki = null, acilan = 0;
    // Aynı rapor listede birden çok satırda olabilir (her tanı için bir satır): bir kez açılır
    const gorulen = new Set();
    const sira = aktif.concat(bitmis).filter(s0 => {
      const k = s0.takip || s0.no || ('#' + s0.i);
      if (gorulen.has(k)) return false;
      gorulen.add(k);
      return true;
    }).slice(0, 20);
    for (let n = 0; n < sira.length; n++) {
      const s0 = sira[n];
      if (hepsiBulundu()) break;
      // Süresi dolmuş raporlar yalnız bulunamayan raporlu ilaç için açılır
      if (bitmis.includes(s0) && raporluAranan.length === 0) break;
      if (bitmis.includes(s0) && raporluAranan.every(x => x.bulundu) && !bilinmeyen) break;
      acilan++;
      durum(`Medula: rapor ${acilan} açılıyor${s0.takip ? ' (' + s0.takip + ')' : ''}...`);
      // Liste ekranında değilsek listeye dön
      if (!await herSayfada(liste, r => r.tablo)) {
        const y = gezintiBekle();
        const g = await herSayfada(GERI_KODU(), r => r.ok);
        if (!g && medula.webContents.navigationHistory.canGoBack()) medula.webContents.navigationHistory.goBack();
        await y;
        if (!await bekleSonuc(liste, r => r.tablo, 12000)) { durum('Rapor listesine dönülemedi.'); break; }
      }
      const eskiPopup = new Set(popups);
      const y = gezintiBekle(800);
      const ac = await herSayfada(`(${P.pageRapor.toString()})('ac', ${s0.i})`, r => r.ok);
      if (!ac) { okunan.set(s0.i, { ...s0, okunamadi: true }); continue; }
      await y;
      const t0 = Date.now();
      const d = await bekleSonuc(detay, r => r.var && (r.imza !== onceki || Date.now() - t0 > 5000), 15000);
      let rapor;
      if (!d) rapor = { ...s0, okunamadi: true };
      else {
        onceki = d.r.imza;
        rapor = { takip: d.r.takip || s0.takip, no: d.r.no || s0.no, baslangic: d.r.baslangic || s0.baslangic,
          bitis: d.r.bitis || s0.bitis, etkenler: d.r.etkenler, metin: d.r.metin };
        // Kodu olan ilaç, kodu raporda bulununca bulunmuş sayılır (yalnız adla eşleşirse diğer raporlara da bakılır).
        for (const x of aranan) {
          if (x.bulundu) continue;
          const k = R.raporKontrol([x.d], [rapor], { today: bugun })[0];
          if (k.raporlar.length && !k.kodUyari) x.bulundu = true;
        }
      }
      okunan.set(s0.i, rapor);
      // Açılan pencereyi kapat
      for (const w of [...popups]) if (!eskiPopup.has(w) && !w.isDestroyed()) { try { BrowserWindow.fromWebContents(w).close(); } catch {} }
    }
    // Açılmayan raporlar da (bitiş tarihi ile) listede görünsün
    const anahtar = s0 => s0.takip || s0.no || ('#' + s0.i);
    const acilanlar = new Set(sira.filter(s0 => okunan.has(s0.i)).map(anahtar));
    const ilkSatir = new Map();
    for (const s0 of satirlar) if (!ilkSatir.has(anahtar(s0))) ilkSatir.set(anahtar(s0), s0.i);
    const raporlar = satirlar.map(s0 => okunan.get(s0.i) ||
      (ilkSatir.get(anahtar(s0)) !== s0.i || acilanlar.has(anahtar(s0)) ? { ...s0, ayni: true } : { ...s0, atlandi: true }));
    return { ok: true, raporlar, sure: Math.round((Date.now() - basla) / 1000) };
  } catch (err) {
    return { ok: false, hata: 'Rapor kontrolü sırasında hata: ' + (err && err.message || err) };
  } finally {
    raporMesgul = false;
  }
});

// Medula sayfasını kapatır (boş sayfa, görünüm gizlenir) veya yeniden açar (giriş sayfası).
ipcMain.handle('medula:goster', async (_e, ac) => {
  if (!medula) return false;
  const wc = medula.webContents;
  if (ac) {
    medulaAcik = true;
    gunlukBekliyor = true;
    medula.setVisible(true);
    yerlesim();
    ilkSigdirmaYapildi = false; // açılan ilk sayfada sığdırma baştan yapılır
    wc.loadURL(process.env.MEDULA_ADRES || ayarlariOku().medulaAdres).catch(() => {});
    return true;
  }
  medulaAcik = false;
  secimHaritasi = null;
  for (const w of [...popups]) { try { BrowserWindow.fromWebContents(w).close(); } catch {} }
  await wc.loadURL('about:blank').catch(() => {});
  medula.setVisible(false);
  // Tarayıcıyı kapatıp açmak gibi: eski oturum (çerezler) ve önbellek silinir.
  // Böylece yeniden açınca Medula yeni bir güvenlik kodu ister ve eski kod kalmaz.
  try {
    await wc.session.clearCache();
    await wc.session.clearStorageData({ storages: ['cookies', 'cachestorage', 'serviceworkers'] });
    wc.navigationHistory.clear();
  } catch {}
  return false;
});

// Sayfanın tamamı (ekranda görünmeyen kısım dahil). Sayfa kısa süre tam boya açılır, çekimden sonra eski haline döner.
// Tam çekim yapılamazsa yalnız görünen kısım alınır (tam: false).
let ekranMesgul = false;
async function tumSayfaGoruntusu(wc) {
  if (ekranMesgul) throw new Error('önceki görüntü hazırlanıyor, biraz bekleyin.');
  ekranMesgul = true;
  const oncekiMesgul = sigdirMesgul;
  sigdirMesgul = true; // çekim sırasında otomatik sığdırma ölçüm yapmasın
  const dbg = wc.debugger;
  let bagli = false;
  try {
    dbg.attach('1.3'); bagli = true;
    const z = wc.getZoomFactor();
    const g = medula.getBounds();
    let en = g.width, boy = g.height, enCok = 16000;
    for (let tur = 0; tur < 6; tur++) {
      const o = await wc.mainFrame.executeJavaScript(`(${P.pageTamBoy.toString()})()`);
      const yeniEn = Math.max(en, Math.ceil(o.en * z)), yeniBoy = Math.min(enCok, Math.max(boy, Math.ceil(o.boy * z)) + Math.ceil(o.eksik * z));
      if (tur && yeniEn <= en + 1 && yeniBoy <= boy + 1) break;
      en = yeniEn; boy = yeniBoy;
      await dbg.sendCommand('Emulation.setDeviceMetricsOverride', { width: en, height: boy, deviceScaleFactor: 0, mobile: false });
      await bekle(150);
    }
    const r = await dbg.sendCommand('Page.captureScreenshot', { format: 'png' });
    return { png: Buffer.from(r.data, 'base64'), tam: true };
  } catch (e) {
    console.error('Tüm sayfa görüntüsü alınamadı:', e && e.message);
    return { png: (await wc.capturePage()).toPNG(), tam: false };
  } finally {
    if (bagli) {
      await dbg.sendCommand('Emulation.clearDeviceMetricsOverride').catch(() => {});
      await wc.mainFrame.executeJavaScript(`(${P.pageTamBoyGeri.toString()})()`).catch(() => {});
      try { dbg.detach(); } catch {}
    }
    sigdirMesgul = oncekiMesgul;
    ekranMesgul = false;
  }
}

ipcMain.handle('nav', (_e, cmd) => {
  if (!medula) return;
  const wc = medula.webContents;
  // Tarayıcı geri tuşu Medula'da "yeniden giriş yapınız" hatası verir; önce Medula'nın Geri Dön butonu denenir.
  if (cmd === 'geri') {
    return herSayfada(GERI_KODU(), r => r.ok).then(x => { if (!x && wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack(); });
  }
  else if (cmd === 'ileri' && wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward();
  else if (cmd === 'yenile') wc.reload();
  else if (cmd === 'ana') wc.loadURL(ayarlariOku().medulaAdres).catch(() => {});
  // Medula'da açık sayfayı yazdırır: yazıcı seçme penceresi açılır.
  else if (cmd === 'yazdir') {
    if (!medulaAcik || /^about:/.test(wc.getURL())) return { ok: false, hata: 'Medula sayfası kapalı.' };
    return new Promise(res => wc.print({ silent: false, printBackground: true }, (ok, hata) => res({ ok, hata: ok ? '' : hata })));
  }
  // Medula'da açık sayfanın tamamının görüntüsünü alır ve panoya kopyalar.
  else if (cmd === 'ekran') {
    if (!medulaAcik || /^about:/.test(wc.getURL())) return { ok: false, hata: 'Medula sayfası kapalı.' };
    return tumSayfaGoruntusu(wc).then(async ({ png, tam }) => {
      if (!png.length) return { ok: false, hata: 'görüntü boş geldi, yeniden deneyin.' };
      // Electron 45 panosu: write() ClipboardItem dizisi ister ve Promise döndürür. Beklenmezse hata görünmez.
      await clipboard.write([new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) })]);
      return { ok: true, tam };
    }).catch(e => ({ ok: false, hata: String((e && e.message) || e) }));
  }
});

// ---------- Ayarlar, pano, dosya ----------
ipcMain.handle('ayarlar:oku', () => ayarlariOku());
ipcMain.handle('ayarlar:yaz', (_e, a) => { ayarlariYaz(a); hazirIslemler.forEach(f => f()); return ayarlariOku(); });
ipcMain.handle('ayarlar:varsayilan', () => { try { fs.unlinkSync(ayarDosyasi()); } catch {} return ayarlariOku(); });
ipcMain.handle('pano:oku', () => clipboard.readText());
ipcMain.handle('pano:yaz', (_e, t) => clipboard.writeText(String(t)));

// Listeyi ayrı bir metin penceresinde açar. Diske hiçbir şey yazılmaz, pencere kapanınca metin kaybolur.
const belgeler = new Set();
ipcMain.handle('belge:ac', async (_e, { baslik, metin }) => {
  const b = new BrowserWindow({
    width: 760, height: 640, show: false, title: String(baslik || 'Metin belgesi'),
    icon: path.join(__dirname, 'ui', 'simge.png'), autoHideMenuBar: true, backgroundColor: '#ffffff',
    webPreferences: { sandbox: true, contextIsolation: true, javascript: false, spellcheck: false, partition: 'belge' } // "persist:" yok: yalnız bellekte
  });
  belgeler.add(b);
  b.on('closed', () => belgeler.delete(b));
  b.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  b.webContents.on('context-menu', () => Menu.buildFromTemplate([
    { role: 'undo', label: 'Geri al' }, { type: 'separator' },
    { role: 'cut', label: 'Kes' }, { role: 'copy', label: 'Kopyala' }, { role: 'paste', label: 'Yapıştır' }, { type: 'separator' },
    { role: 'selectAll', label: 'Tümünü seç' }
  ]).popup({ window: b }));
  await b.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(belgeHtml(baslik, metin)));
  if (!b.isDestroyed()) b.show();
  return true;
});

// ---------- İlaç veritabanı (TİTCK + SGK EK-4/A) ve kullanım bilgisi ----------
let ilacDb = null;
function ilacDbOku() {
  if (!ilacDb) {
    try { ilacDb = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'ilaclar.json'), 'utf8')); }
    catch { ilacDb = { ilaclar: {}, eski: {}, kaynak: {} }; }
  }
  return ilacDb;
}
// Tıbbi malzeme barkodları (şeker ölçüm çubuğu, insülin iğne ucu)
let malzemeDb = null;
function malzemeOku() {
  if (!malzemeDb) {
    malzemeDb = new Map();
    try {
      const m = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'malzeme.json'), 'utf8'));
      for (const tur of ['seker', 'igne']) for (const b of m[tur] || []) malzemeDb.set(String(b).replace(/^0+/, ''), tur);
    } catch {}
  }
  return malzemeDb;
}
ipcMain.handle('ilac:bilgi', (_e, barkodlar) => {
  const db = ilacDbOku(), md = malzemeOku(), out = {};
  for (const b of barkodlar || []) {
    const g = db.ilaclar[b] ? b : db.eski[b];
    const r = g && db.ilaclar[g];
    const tur = md.get(String(b).replace(/^0+/, ''));
    if (tur) out[b] = { malzeme: tur };
    else if (r) out[b] = { ad: r[0], etken: r[1], atc: r[2], sgk: !!r[3], pasif: !!r[4], kod: r[5] ? String(r[5]).split(' ') : [] };
  }
  return out;
});
// İlaç adıyla arama dizini (ilaç veritabanı + tıbbi malzeme adları)
let aramaDizini = null;
function aramaDiziniOku() {
  if (aramaDizini) return aramaDizini;
  const db = ilacDbOku(), md = malzemeOku();
  aramaDizini = [];
  let adlar = {};
  try { adlar = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'malzeme.json'), 'utf8')).adlar || {}; } catch {}
  for (const [b, ad] of Object.entries(adlar)) {
    const tur = md.get(b);
    if (tur) aramaDizini.push({ barkod: b, ad, n: R.norm(ad), malzeme: tur });
  }
  for (const [b, r] of Object.entries(db.ilaclar || {})) {
    if (md.has(String(b).replace(/^0+/, ''))) continue;
    aramaDizini.push({ barkod: b, ad: r[0], etken: r[1], atc: r[2], sgk: !!r[3], pasif: !!r[4], kod: r[5] ? String(r[5]).split(' ') : [], n: R.norm(r[0]), e: R.norm(r[1]) });
  }
  return aramaDizini;
}
ipcMain.handle('ilac:ara', (_e, q) => R.ilacAra(aramaDiziniOku(), String(q || '').slice(0, 80), 30)
  .map(({ n, e, ...x }) => x));
ipcMain.handle('ilac:kaynak', () => ({ ...ilacDbOku().kaynak, kayit: Object.keys(ilacDbOku().ilaclar).length }));

// ---------- Elle girilen etken maddeler (etkeni bilinmeyen ilaçlar için) ----------
const elleEtkenDosyasi = () => path.join(app.getPath('userData'), 'elle-etken.json');
function elleEtkenOku() { try { return JSON.parse(fs.readFileSync(elleEtkenDosyasi(), 'utf8')) || {}; } catch { return {}; } }
function elleEtkenYaz(k) {
  fs.mkdirSync(path.dirname(elleEtkenDosyasi()), { recursive: true });
  fs.writeFileSync(elleEtkenDosyasi(), JSON.stringify(k, null, 1), 'utf8');
}
const etkenAnahtarlari = ({ barkod, ad }) => [barkod ? 'B' + String(barkod).replace(/^0+/, '') : null, ad ? 'N' + R.norm(ad) : null].filter(Boolean);
ipcMain.handle('etken:oku', () => elleEtkenOku());
ipcMain.handle('etken:kaydet', (_e, { barkod, ad, etken }) => {
  const k = elleEtkenOku();
  const e = String(etken || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  for (const a of etkenAnahtarlari({ barkod, ad })) {
    if (e) k[a] = { ad: String(ad || ''), etken: e, tarih: new Date().toISOString().slice(0, 10) };
    else delete k[a];
  }
  elleEtkenYaz(k);
  return k;
});
ipcMain.handle('etken:sil', (_e, ad) => {
  const k = elleEtkenOku();
  for (const [a, v] of Object.entries(k)) if (R.norm(v.ad) === R.norm(ad)) delete k[a];
  elleEtkenYaz(k);
  return k;
});

// ---------- Elle girilen SGK etken madde kodları (kodu bulunamayan ilaçlar için) ----------
const elleKodDosyasi = () => path.join(app.getPath('userData'), 'elle-kod.json');
function elleKodOku() { try { return JSON.parse(fs.readFileSync(elleKodDosyasi(), 'utf8')) || {}; } catch { return {}; } }
function elleKodYaz(k) {
  fs.mkdirSync(path.dirname(elleKodDosyasi()), { recursive: true });
  fs.writeFileSync(elleKodDosyasi(), JSON.stringify(k, null, 1), 'utf8');
}
ipcMain.handle('kod:oku', () => elleKodOku());
ipcMain.handle('kod:kaydet', (_e, v) => kodKaydet(v));
function kodKaydet({ barkod, ad, kod, kaynak }) {
  const k = elleKodOku();
  const kodlar = [...new Set(R.kodlariBul(kod))].slice(0, 5).join(' ');
  for (const a of etkenAnahtarlari({ barkod, ad })) {
    if (kodlar) k[a] = { ad: String(ad || ''), kod: kodlar, kaynak: ['rapor', 'medula'].includes(kaynak) ? kaynak : 'elle', tarih: new Date().toISOString().slice(0, 10) };
    else delete k[a];
  }
  elleKodYaz(k);
  return k;
}
ipcMain.handle('kod:sil', (_e, ad) => {
  const k = elleKodOku();
  for (const [a, v] of Object.entries(k)) if (R.norm(v.ad) === R.norm(ad)) delete k[a];
  elleKodYaz(k);
  return k;
});

// ---------- Kodu olmayan ilaçların kodunu Medula'dan alma ----------
// Medula'da her ilaç için: "İlaç Ara" > ilaç adı > "İlaç Bilgi" > etken madde kodu.
// Kod yalnız bilgi ekranındaki barkod (veya barkod yoksa tam ad) aranan ilacınkiyse kaydedilir.
let kodMesgul = false, kodDur = false;
let kodKayit = { adimlar: [], sayfalar: [] }; // tanı bilgisi
// SGK listesindeki aktif ilaçlardan kodu olmayanlar ve birden çok kodu olanlar (bir ilacın tek kodu olur)
function kodsuzIlaclar() {
  const db = ilacDbOku(), md = malzemeOku(), kayitli = elleKodOku();
  const eski = {};
  for (const [o, b] of Object.entries(db.eski || {})) (eski[b] = eski[b] || []).push(o);
  return Object.entries(db.ilaclar)
    .filter(([b, r]) => r[3] && !r[4] && (!r[5] || /\s/.test(r[5].trim())) && !md.has(b.replace(/^0+/, '')) && !etkenAnahtarlari({ barkod: b, ad: r[0] }).some(a => kayitli[a]))
    .map(([b, r]) => ({ barkod: b, ad: r[0], etken: r[1], cok: !!r[5], barkodlar: [b, ...(eski[b] || [])] }))
    // Sıra: kodu olmayanlar, birden çok kodu olanlar, etken maddesi bilinmeyenler (beslenme ürünü, alerji aşısı)
    .sort((x, y) => (!x.etken - !y.etken) || (x.cok - y.cok) || x.ad.localeCompare(y.ad, 'tr'));
}
async function ilacKoduBul(d, yol, baslangicPopup, adimYaz) {
  const tamAd = d.ad.split(' (')[0].trim();
  // Kutucuk: "İlaç Ara" butonuna basınca çıkan yazı alanı. eski: butondan önce görünen alanlar
  const kutucuk = { eski: null, kutu: yol.kutu || '', zorla: false };
  const K = (islem, ad, ek) => `(${P.pageIlacKod.toString()})(${JSON.stringify(islem)}, ${JSON.stringify({ ad, tamAd, barkodlar: d.barkodlar, ...kutucuk, ...ek })})`;
  const dogruBilgi = r => r.bilgi && r.bilgi.dogru;
  let adim = '', istem = false;
  const adimaGec = x => { adim = x; adimYaz(x); };
  // "İlaç Ara" butonuna basar ve kutucuğu bekler
  const aramaAc = async ad => {
    istem = false;
    if (await herSayfada(K('durum'), r => r.alan)) return true;
    adimaGec('"İlaç Ara" butonuna basılıyor');
    const eski = [];
    for (const wc of tumSayfalar()) for (const r of await tumCercevelerde(wc, K('isaretle'))) if (r) eski.push(...r.anahtarlar);
    let b = await herSayfada(K('ilacara', ad), r => r.ok);
    if (!b && await herSayfada(K('geri'), r => r.ok)) {
      const x = await bekleSonuc(K('durum'), r => r.alan || r.ilacAra, 5000);
      if (x && x.r.alan) return true;
      if (x) b = await herSayfada(K('ilacara', ad), r => r.ok);
    }
    if (!b) { adim = '"İlaç Ara" butonu bulunamadı'; return false; }
    kutucuk.eski = eski;
    adimaGec('kutucuk bekleniyor');
    let x = await bekleSonuc(K('durum', ad), r => r.alan || r.istem, 8000);
    // Yeni alan çıkmadı: ilaç adı alanı butona basmadan önce de görünüyor olabilir
    if (!x) { kutucuk.zorla = true; x = await herSayfada(K('durum', ad), r => r.alan); }
    if (!x) { adim = '"İlaç Ara" butonuna basıldı ama ilaç adı yazılacak kutucuk bulunamadı'; return false; }
    istem = !x.r.alan;
    return true;
  };
  // Önce tam ad, sonra ilk iki kelime, sonra marka adı ile aranır
  const kel = tamAd.split(/\s+/);
  const adlar = [...new Set([tamAd, kel.slice(0, 2).join(' '), kel[0]])].filter(x => x.length >= 3);
  let bilgi = null, satirYok = true, ekranYok = false, uyari = '';
  for (const ad of adlar) {
    if (kodDur) return { durum: 'durdu' };
    if (!await aramaAc(ad)) { ekranYok = true; break; }
    if (!istem) {
      adimaGec('ilaç adı kutucuğa yazılıyor');
      const yaz = await bekleSonuc(K('yaz', ad), r => r.ok, 4000);
      if (!yaz) { adim = 'ilaç adı kutucuğa yazılamadı'; ekranYok = true; break; }
      if (yaz.r.kutu) kutucuk.kutu = yol.kutu = yaz.r.kutu;
    }
    await bekle(300);
    // a) Ad yazılınca doğrudan "İlaç Bilgi". Önce kutucuğun olduğu sayfadaki buton, yoksa öteki sayfadaki
    let bilgiBasildi = false;
    if (yol.tur !== 'liste') {
      adimaGec('"İlaç Bilgi" butonuna basılıyor');
      bilgiBasildi = !!(await herSayfada(K('bilgi', ad, { yalnizKutu: true }), r => r.ok) || await herSayfada(K('bilgi', ad), r => r.ok));
      if (bilgiBasildi) {
        adimaGec('ilaç bilgi ekranı bekleniyor');
        const x = await bekleSonuc(K('durum'), r => dogruBilgi(r) || r.uyari, 5000);
        if (x && dogruBilgi(x.r)) { bilgi = x.r.bilgi; yol.tur = 'dogrudan'; break; }
        if (x) uyari = x.r.uyari;
      }
    }
    // b) "Ara" > sonuç satırını işaretle > "İlaç Bilgi"
    if (yol.tur !== 'dogrudan') {
      const ara = await herSayfada(K('ara'), r => r.ok);
      const s = await bekleSonuc(K('sec'), r => r.ok || r.secilemez, ara ? 6000 : 800);
      if (s) satirYok = false;
      if (s && s.r.ok) {
        await bekle(300);
        if (!s.r.bilgi) bilgiBasildi = !!await bekleSonuc(K('bilgi'), r => r.ok, 3000);
        adimaGec('ilaç bilgi ekranı bekleniyor');
        const x = await bekleSonuc(K('durum'), dogruBilgi, 8000);
        if (x) { bilgi = x.r.bilgi; yol.tur = 'liste'; break; }
      } else if (!bilgiBasildi && !ara) { adim = 'ilaç adı yazıldı ama "İlaç Bilgi" butonu bulunamadı'; ekranYok = true; break; }
    }
    adim = 'ilaç bilgi ekranında aranan ilaç bulunamadı' + (uyari ? ` (Medula: ${uyari.replace(/\s+/g, ' ').slice(0, 80)})` : '');
  }
  let sonuc;
  if (bilgi) sonuc = bilgi.kod.length === 1 ? { durum: 'bulundu', kod: bilgi.kod[0] } : bilgi.kod.length ? { durum: 'cokKod', kod: bilgi.kod.join(' ') } : { durum: 'kodYok' };
  else sonuc = { durum: ekranYok ? 'ekran' : satirYok ? 'yok' : 'acilamadi', adim };
  if (sonuc.durum !== 'bulundu' && kodKayit.sayfalar.length < 12) {
    for (const wc of tumSayfalar()) for (const r of await tumCercevelerde(wc, K('tani'))) if (r) kodKayit.sayfalar.push({ ilac: d.ad, durum: sonuc.durum, ...r });
  }
  // Bilgi penceresini kapat, arama penceresi açık kalsın
  for (const w of [...popups]) {
    if (baslangicPopup.has(w) || w.isDestroyed()) continue;
    if (!(await tumCercevelerde(w, K('durum'))).some(r => r && (r.alan || r.ilacAra))) { try { BrowserWindow.fromWebContents(w).close(); } catch {} }
  }
  return sonuc;
}
ipcMain.handle('kodlar:sayi', () => { const l = kodsuzIlaclar(); return { toplam: l.length, cok: l.filter(d => d.cok).length }; });
ipcMain.handle('kodlar:dur', () => { kodDur = true; });
// Medula'dan alınan kodlar: barkod, ilaç adı, kod (sekme ile ayrılmış, Excel'e yapıştırılabilir)
ipcMain.handle('kodlar:kopyala', () => {
  const l = Object.entries(elleKodOku()).filter(([a, v]) => a[0] === 'B' && v.kaynak === 'medula').map(([a, v]) => [a.slice(1), v.ad, v.kod].join('\t'));
  if (l.length) clipboard.writeText(l.join('\n'));
  return l.length;
});
ipcMain.handle('kodlar:al', async e => {
  if (kodMesgul || raporMesgul || gunlukMesgul) return { hata: 'Program şu anda Medula\'da başka bir iş yapıyor. Biraz sonra yeniden deneyin.' };
  if (!medula || !medulaAcik) return { hata: 'Medula kapalı. Önce Medula\'yı açın ve giriş yapın.' };
  const liste = kodsuzIlaclar();
  const s = { toplam: liste.length, bakilan: 0, bulundu: 0, kodYok: [], cokKod: [], bulunamadi: [] };
  if (!liste.length) return s;
  kodMesgul = raporMesgul = true;
  kodDur = false;
  kodKayit = { adimlar: [], sayfalar: [] };
  const baslangicPopup = new Set(popups);
  const yol = { tur: '' };
  const bildir = m => { try { e.sender.send('kodlar:durum', m); } catch {} };
  let ustUste = 0;
  try {
    for (const d of liste) {
      if (kodDur || !medulaAcik) break;
      const yazi = `${s.bakilan + 1} / ${s.toplam}: ${d.ad} aranıyor. Bulunan kod: ${s.bulundu}`;
      bildir(yazi);
      const x = await ilacKoduBul(d, yol, baslangicPopup, adim => bildir(`${yazi}. Adım: ${adim}.`));
      if (x.durum === 'durdu') break;
      s.bakilan++;
      kodKayit.adimlar.push(`${d.ad}: ${x.durum}${x.kod ? ' ' + x.kod : ''}${x.adim ? ' - ' + x.adim : ''}`);
      if (x.durum === 'bulundu') { kodKaydet({ barkod: d.barkod, ad: d.ad, kod: x.kod, kaynak: 'medula' }); s.bulundu++; ustUste = 0; }
      else if (x.durum === 'cokKod') { s.cokKod.push(`${d.ad} (${x.kod})`); ustUste = 0; }
      else if (x.durum === 'kodYok') { s.kodYok.push(d.ad); ustUste = 0; }
      else { s.bulunamadi.push(d.ad); ustUste++; }
      // Ekran beklenen gibi değilse Medula'da boşuna işlem yapılmaz
      if (x.durum === 'ekran' && ustUste >= 2) { s.durdu = `Medula ekranı beklenen gibi değil: ${x.adim}.`; break; }
      if (!s.bulundu && ustUste >= 5) { s.durdu = `İlk 5 ilaçta kod okunamadı: ${x.adim}.`; break; }
      if (ustUste >= 15) { s.durdu = 'Üst üste 15 ilaç bulunamadı.'; break; }
      await bekle(400);
    }
    s.iptal = kodDur;
    return s;
  } catch (err) {
    return { ...s, durdu: 'Hata: ' + (err && err.message || err) };
  } finally {
    for (const w of [...popups]) if (!baslangicPopup.has(w) && !w.isDestroyed()) { try { BrowserWindow.fromWebContents(w).close(); } catch {} }
    for (const wc of tumSayfalar()) await tumCercevelerde(wc, `(${P.pageIlacKod.toString()})('birak')`);
    kodMesgul = raporMesgul = false;
  }
});

// ---------- Hasta rehberi ----------
// İki yerde durur:
//  1) Programın (.exe) yanındaki hasta-rehberi.json: ŞİFRESİZ. Programla birlikte kopyalanınca hastalar taşınır.
//  2) Windows kullanıcı klasöründeki şifreli kopya: dosya yoksa veya yazılamazsa kayıp olmaz.
const rehberDosyasi = () => path.join(app.getPath('userData'), 'hasta-rehberi.dat');
// PORTABLE_EXECUTABLE_DIR: taşınabilir .exe'nin bulunduğu klasör (electron-builder verir)
// Program görev çubuğuna sabitlenip oradan açılırsa bu bilgi gelmez. Başlatıcı (build/baslatici.nsi) klasörü dosyaya da yazar.
function exeKlasoru() {
  if (process.env.PORTABLE_EXECUTABLE_DIR) return process.env.PORTABLE_EXECUTABLE_DIR;
  if (!app.isPackaged) return '';
  try {
    const k = fs.readFileSync(path.join(path.dirname(process.execPath), '..', 'exe-klasoru.txt'), 'utf16le').replace(/^\uFEFF/, '').trim();
    return k && fs.existsSync(k) ? k : '';
  } catch { return ''; }
}
const yanKlasor = exeKlasoru();
const yanDosya = yanKlasor ? path.join(yanKlasor, 'hasta-rehberi.json') : '';
let yanHata = '';
let yanOkunamadi = false; // dosya var ama okunamadı: üzerine yazılmaz
let rehberOnbellek = null;
function yanOku() {
  if (!yanDosya || !fs.existsSync(yanDosya)) return {};
  let metin;
  try { metin = fs.readFileSync(yanDosya, 'utf8'); }
  catch (e) { yanOkunamadi = true; yanHata = e.message; return {}; }
  try { return JSON.parse(metin.replace(/^\uFEFF/, '')) || {}; }
  catch {
    // Bozuk dosya silinmez, adı değişir
    try { fs.renameSync(yanDosya, yanDosya.replace(/\.json$/, '.bozuk.json')); }
    catch (e) { yanOkunamadi = true; yanHata = e.message; }
    return {};
  }
}
function yanYaz(r) {
  if (!yanDosya || yanOkunamadi) return;
  try {
    if (!Object.keys(r).length) fs.rmSync(yanDosya, { force: true });
    else {
      // Önce geçici dosya: USB bellek yazarken çıkarılırsa eski dosya bozulmaz
      fs.writeFileSync(yanDosya + '.tmp', JSON.stringify(r, null, 1), 'utf8');
      fs.renameSync(yanDosya + '.tmp', yanDosya);
    }
    yanHata = '';
  } catch (e) { yanHata = e.message; }
}
function rehberOku() {
  if (rehberOnbellek) return rehberOnbellek;
  const zaman = d => { try { return fs.statSync(d).mtimeMs; } catch { return 0; } };
  const yanYeni = !!yanDosya && zaman(yanDosya) >= zaman(rehberDosyasi());
  const yan = yanOku();
  let yerel = {};
  try { yerel = JSON.parse(coz(fs.readFileSync(rehberDosyasi(), 'utf8')) || '{}'); } catch {}
  // İki kayıt birleşir, hiçbir hasta silinmez. Notlarda son yazılan dosya önceliklidir.
  const r = {};
  for (const k of yanYeni ? [yan, yerel] : [yerel, yan]) H.birlestir(r, k);
  rehberOnbellek = r;
  const ayni = k => JSON.stringify(Object.entries(k).sort()) === JSON.stringify(Object.entries(r).sort());
  if (yanDosya && Object.keys(r).length && !(ayni(yan) && ayni(yerel))) rehberYaz(r);
  return r;
}
function rehberYaz(r) {
  rehberOnbellek = r;
  fs.mkdirSync(path.dirname(rehberDosyasi()), { recursive: true });
  fs.writeFileSync(rehberDosyasi(), sifrele(JSON.stringify(r)), 'utf8');
  yanYaz(r);
}
function iceAktar(metin) {
  const r = rehberOku();
  const say = { eklendi: 0, guncellendi: 0, ayni: 0, atlandi: 0 };
  for (const x of H.ayristir(metin)) say[H.ekle(r, x.tc, x.ad, '', x.not)]++;
  rehberYaz(r);
  return { ...say, toplam: Object.keys(r).length };
}
ipcMain.handle('rehber:ara', (_e, q) => H.ara(rehberOku(), q));
ipcMain.handle('rehber:sayi', () => Object.keys(rehberOku()).length);
ipcMain.handle('rehber:konum', () => { rehberOku(); return { dosya: yanDosya, hata: yanHata }; });
ipcMain.handle('rehber:kaydet', (_e, { tc, ad }) => {
  const r = rehberOku();
  const sonuc = H.ekle(r, tc, ad, new Date().toISOString().slice(0, 10));
  if (sonuc !== 'atlandi') rehberYaz(r);
  return sonuc;
});
ipcMain.handle('rehber:iceAktar', (_e, metin) => iceAktar(metin));
ipcMain.handle('rehber:not', (_e, { tc, ad, not }) => {
  const r = rehberOku();
  if (!r[tc] && ad) H.ekle(r, tc, ad, new Date().toISOString().slice(0, 10));
  if (!H.notYaz(r, tc, not)) return { ok: false };
  rehberYaz(r);
  return { ok: true, not: (r[tc] && r[tc].not) || '' };
});
ipcMain.handle('rehber:dosya', async () => {
  const sec = await dialog.showOpenDialog(win, {
    title: 'Hasta listesi dosyası seçin',
    filters: [{ name: 'Excel veya CSV', extensions: ['xlsx', 'csv', 'txt'] }, { name: 'Tüm dosyalar', extensions: ['*'] }],
    properties: ['openFile']
  });
  if (sec.canceled || !sec.filePaths[0]) return null;
  const buf = fs.readFileSync(sec.filePaths[0]);
  if (buf.length > 4 && buf.readUInt32LE(0) === 0x04034b50) {
    // .xlsx: tüm sayfalar okunur
    let sayfalar;
    try { sayfalar = X.xlsxOku(buf); } catch (e) { return { hata: 'Excel dosyası okunamadı: ' + e.message }; }
    const r = rehberOku();
    const say = { eklendi: 0, guncellendi: 0, ayni: 0, atlandi: 0 };
    for (const sf of sayfalar) for (const x of H.ayristir(sf.satirlar)) say[H.ekle(r, x.tc, x.ad, '', x.not)]++;
    rehberYaz(r);
    return { ...say, toplam: Object.keys(r).length };
  }
  if (buf.length > 4 && buf.readUInt32LE(0) === 0xe011cfd0) {
    return { hata: 'Bu dosya eski Excel biçiminde (.xls). Excel\'de dosyayı açın, "Farklı Kaydet" ile "Excel Çalışma Kitabı (.xlsx)" olarak kaydedin ve yeniden deneyin.' };
  }
  // Excel'in Türkçe CSV dosyaları çoğunlukla Windows-1254 kodlamasındadır.
  let metin = new TextDecoder('utf-8').decode(buf);
  if (metin.includes('�')) metin = new TextDecoder('windows-1254').decode(buf);
  return iceAktar(metin.replace(/^﻿/, ''));
});
// Rehberi başka bilgisayara taşımak için parolalı yedek
const YEDEK_FILTRE = [{ name: 'Hasta rehberi yedeği', extensions: ['milyedek'] }];
ipcMain.handle('rehber:yedekAl', async (_e, parola) => {
  if (String(parola || '').length < Y.EN_AZ_PAROLA) return { hata: `Yedek için en az ${Y.EN_AZ_PAROLA} karakterli bir parola yazın.` };
  const r = rehberOku();
  const adet = Object.keys(r).length;
  if (!adet) return { hata: 'Rehberde hasta yok. Yedek alınmadı.' };
  const sec = await dialog.showSaveDialog(win, {
    title: 'Hasta rehberi yedeğini kaydet',
    defaultPath: path.join(app.getPath('documents'), `hasta-rehberi-${new Date().toISOString().slice(0, 10)}.milyedek`),
    filters: YEDEK_FILTRE
  });
  if (sec.canceled || !sec.filePath) return null;
  try { fs.writeFileSync(sec.filePath, Y.paketle(r, parola), 'utf8'); }
  catch (e) { return { hata: 'Yedek kaydedilemedi: ' + e.message }; }
  return { adet, dosya: sec.filePath };
});
ipcMain.handle('rehber:yedekYukle', async (_e, parola) => {
  if (!parola) return { hata: 'Yedeği alırken yazdığınız parolayı yazın.' };
  const sec = await dialog.showOpenDialog(win, {
    title: 'Hasta rehberi yedeğini seçin',
    filters: [...YEDEK_FILTRE, { name: 'Tüm dosyalar', extensions: ['*'] }],
    properties: ['openFile']
  });
  if (sec.canceled || !sec.filePaths[0]) return null;
  try {
    const gelen = Y.ac(fs.readFileSync(sec.filePaths[0], 'utf8'), parola);
    const r = rehberOku();
    const say = H.birlestir(r, gelen);
    rehberYaz(r);
    return { ...say, toplam: Object.keys(r).length };
  } catch (e) { return { hata: e.message }; }
});
ipcMain.handle('rehber:sil', () => { rehberYaz({}); return 0; });

// ---------- Uygulama ----------
app.whenReady().then(() => {
  acilisAni('hazir');
  pencereAc();
  acilisAni('pencere');
  // Panodaki T.C. ile liste: Ctrl+Shift+L
  const kisayol = () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show(); win.focus();
    win.webContents.send('kisayol');
  };
  try { globalShortcut.register('CommandOrControl+Shift+L', kisayol); } catch {}
});
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
