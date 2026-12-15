// Medula İlaç Listesi: ana süreç.
// Solda Medula sayfası (gömülü tarayıcı), sağda ilaç listesi paneli.
const { app, BrowserWindow, WebContentsView, ipcMain, clipboard, globalShortcut, shell, Menu, safeStorage, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const DEFAULTS = require('./src/defaults');
const R = require('./src/rules');
const P = require('./src/page');
const H = require('./src/rehber');

const PANEL_W = 480;
const BAR_H = 46;

let win = null;
let medula = null;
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
    if (a.kullaniciAdi || a.sifre) tumCercevelerde(wc, `(${P.pageGiris.toString()})(${JSON.stringify(a.kullaniciAdi)}, ${JSON.stringify(a.sifre)})`);
    if (a.girisSutunu) tumCercevelerde(wc, `(${P.pageEkSutun.toString()})(${Number(a.raporluGunOnce) || 0})`);
  };
  const gecikmeli = () => { islem(); setTimeout(islem, 1500); setTimeout(islem, 4000); };
  wc.on('did-frame-finish-load', gecikmeli);
  wc.on('did-navigate-in-page', gecikmeli);
  hazirIslemler.add(islem);
  wc.on('destroyed', () => hazirIslemler.delete(islem));
}
const hazirIslemler = new Set();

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
      { label: 'Geri', enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() },
      { label: 'İleri', enabled: wc.navigationHistory.canGoForward(), click: () => wc.navigationHistory.goForward() },
      { label: 'Yenile', click: () => wc.reload() }
    );
    Menu.buildFromTemplate(t).popup();
  });
}

function popupIzle(wc) {
  wc.setWindowOpenHandler(() => ({ action: 'allow', overrideBrowserWindowOptions: { width: 1150, height: 820, autoHideMenuBar: true } }));
  wc.on('did-create-window', child => {
    popups.add(child.webContents);
    sayfaHazir(child.webContents);
    sagTikMenusu(child.webContents);
    popupIzle(child.webContents);
    child.on('closed', () => popups.delete(child.webContents));
  });
}

function pencereAc() {
  const ayarlar = ayarlariOku();
  win = new BrowserWindow({
    width: 1500, height: 950, minWidth: 1000, minHeight: 600,
    title: 'Medula İlaç Listesi',
    autoHideMenuBar: true,
    backgroundColor: '#f4f6f8',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false }
  });
  win.loadFile(path.join(__dirname, 'ui', 'index.html'));

  medula = new WebContentsView({
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, partition: 'persist:medula' }
  });
  win.contentView.addChildView(medula);
  yerlesim();
  win.on('resize', yerlesim);

  const wc = medula.webContents;
  sagTikMenusu(wc);
  popupIzle(wc);
  sayfaHazir(wc);
  const adresGonder = () => { if (win && !win.isDestroyed()) win.webContents.send('nav', wc.getURL()); };
  wc.on('did-navigate', adresGonder);
  wc.on('did-navigate-in-page', adresGonder);
  wc.on('did-fail-load', (_e, code, desc, url, isMain) => {
    if (isMain && code !== -3) win.webContents.send('nav-hata', `${desc} (${url})`);
  });
  wc.loadURL(process.env.MEDULA_ADRES || ayarlar.medulaAdres).catch(() => {});

  win.on('closed', () => { win = null; medula = null; });
}

// ---------- Medula sayfasında kod çalıştırma ----------
const tumSayfalar = () => [medula && medula.webContents, ...popups].filter(w => w && !w.isDestroyed());

async function tumCercevelerde(wc, code) {
  const frames = wc.mainFrame ? wc.mainFrame.framesInSubtree : [];
  return Promise.all(frames.map(f => f.executeJavaScript(code).catch(() => null)));
}

ipcMain.handle('medula:doldur', async (_e, tc) => {
  const a = ayarlariOku();
  const code = `(${P.pageFill.toString()})(${JSON.stringify(tc)}, ${JSON.stringify({ tcSecici: a.tcSecici, ilacSecici: a.ilacSecici })})`;
  for (const wc of tumSayfalar()) {
    for (const r of await tumCercevelerde(wc, code)) if (r && r.ok) return r;
  }
  return { ok: false };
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
  return { table: best, hasta, tcOnEk, imza, tani };
});

ipcMain.handle('nav:adres', () => (medula ? medula.webContents.getURL() : ''));
ipcMain.handle('nav', (_e, cmd, url) => {
  if (!medula) return;
  const wc = medula.webContents;
  if (cmd === 'geri' && wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack();
  else if (cmd === 'ileri' && wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward();
  else if (cmd === 'yenile') wc.reload();
  else if (cmd === 'ana') wc.loadURL(ayarlariOku().medulaAdres).catch(() => {});
  else if (cmd === 'git' && url) wc.loadURL(/^https?:\/\//i.test(url) ? url : 'https://' + url).catch(() => {});
});

// ---------- Ayarlar, pano, dosya ----------
ipcMain.handle('ayarlar:oku', () => ayarlariOku());
ipcMain.handle('ayarlar:yaz', (_e, a) => { ayarlariYaz(a); hazirIslemler.forEach(f => f()); return ayarlariOku(); });
ipcMain.handle('ayarlar:varsayilan', () => { try { fs.unlinkSync(ayarDosyasi()); } catch {} return ayarlariOku(); });
ipcMain.handle('pano:oku', () => clipboard.readText());
ipcMain.handle('pano:yaz', (_e, t) => clipboard.writeText(String(t)));

ipcMain.handle('txt:kaydet', (_e, { hasta, tarih, icerik }) => {
  const klasor = path.join(app.getPath('documents'), 'İlaç Listeleri');
  fs.mkdirSync(klasor, { recursive: true });
  const ad = (String(hasta || 'HASTA').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'HASTA') + ` - İLAÇ LİSTESİ ${tarih}.txt`;
  const dosya = path.join(klasor, ad);
  fs.writeFileSync(dosya, '﻿' + String(icerik).replace(/\r?\n/g, '\r\n'), 'utf8');
  return dosya;
});
ipcMain.handle('dosya:goster', (_e, p) => shell.showItemInFolder(p));

// ---------- Hasta rehberi (yalnız bu bilgisayarda, şifreli) ----------
const rehberDosyasi = () => path.join(app.getPath('userData'), 'hasta-rehberi.dat');
let rehberOnbellek = null;
function rehberOku() {
  if (rehberOnbellek) return rehberOnbellek;
  try { rehberOnbellek = JSON.parse(coz(fs.readFileSync(rehberDosyasi(), 'utf8')) || '{}'); }
  catch { rehberOnbellek = {}; }
  return rehberOnbellek;
}
function rehberYaz(r) {
  rehberOnbellek = r;
  fs.mkdirSync(path.dirname(rehberDosyasi()), { recursive: true });
  fs.writeFileSync(rehberDosyasi(), sifrele(JSON.stringify(r)), 'utf8');
}
function iceAktar(metin) {
  const r = rehberOku();
  const say = { eklendi: 0, guncellendi: 0, ayni: 0, atlandi: 0 };
  for (const x of H.ayristir(metin)) say[H.ekle(r, x.tc, x.ad)]++;
  rehberYaz(r);
  return { ...say, toplam: Object.keys(r).length };
}
ipcMain.handle('rehber:ara', (_e, q) => H.ara(rehberOku(), q));
ipcMain.handle('rehber:sayi', () => Object.keys(rehberOku()).length);
ipcMain.handle('rehber:kaydet', (_e, { tc, ad }) => {
  const r = rehberOku();
  const sonuc = H.ekle(r, tc, ad, new Date().toISOString().slice(0, 10));
  if (sonuc !== 'atlandi') rehberYaz(r);
  return sonuc;
});
ipcMain.handle('rehber:iceAktar', (_e, metin) => iceAktar(metin));
ipcMain.handle('rehber:dosya', async () => {
  const sec = await dialog.showOpenDialog(win, {
    title: 'Hasta listesi dosyası seçin',
    filters: [{ name: 'CSV veya metin', extensions: ['csv', 'txt'] }],
    properties: ['openFile']
  });
  if (sec.canceled || !sec.filePaths[0]) return null;
  const buf = fs.readFileSync(sec.filePaths[0]);
  // Excel'in Türkçe CSV dosyaları çoğunlukla Windows-1254 kodlamasındadır.
  let metin = new TextDecoder('utf-8').decode(buf);
  if (metin.includes('�')) metin = new TextDecoder('windows-1254').decode(buf);
  return iceAktar(metin.replace(/^﻿/, ''));
});
ipcMain.handle('rehber:sil', () => { rehberYaz({}); return 0; });

// ---------- Uygulama ----------
app.whenReady().then(() => {
  pencereAc();
  // Panodaki T.C. ile liste: Ctrl+Shift+L (tümü), Ctrl+Shift+R (yalnız raporlu)
  const kisayol = mod => () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show(); win.focus();
    win.webContents.send('kisayol', mod);
  };
  try { globalShortcut.register('CommandOrControl+Shift+L', kisayol('tum')); } catch {}
  try { globalShortcut.register('CommandOrControl+Shift+R', kisayol('raporlu')); } catch {}
});
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
