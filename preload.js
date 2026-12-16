// Panelin ana süreçle konuşması için güvenli köprü.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  ayarlarOku: () => ipcRenderer.invoke('ayarlar:oku'),
  ayarlarYaz: a => ipcRenderer.invoke('ayarlar:yaz', a),
  ayarlarVarsayilan: () => ipcRenderer.invoke('ayarlar:varsayilan'),
  doldur: tc => ipcRenderer.invoke('medula:doldur', tc),
  oku: () => ipcRenderer.invoke('medula:oku'),
  adres: () => ipcRenderer.invoke('nav:adres'),
  nav: (cmd, url) => ipcRenderer.invoke('nav', cmd, url),
  panoOku: () => ipcRenderer.invoke('pano:oku'),
  panoYaz: t => ipcRenderer.invoke('pano:yaz', t),
  txtKaydet: v => ipcRenderer.invoke('txt:kaydet', v),
  dosyaGoster: p => ipcRenderer.invoke('dosya:goster', p),
  rehberAra: q => ipcRenderer.invoke('rehber:ara', q),
  rehberSayi: () => ipcRenderer.invoke('rehber:sayi'),
  rehberKaydet: v => ipcRenderer.invoke('rehber:kaydet', v),
  rehberIceAktar: t => ipcRenderer.invoke('rehber:iceAktar', t),
  rehberDosya: () => ipcRenderer.invoke('rehber:dosya'),
  rehberSil: () => ipcRenderer.invoke('rehber:sil'),
  yakinlik: cmd => ipcRenderer.invoke('yakinlik', cmd),
  yazdir: t => ipcRenderer.invoke('yazdir', t),
  onYakinlik: f => ipcRenderer.on('yakinlik', (_e, v) => f(v)),
  ilacBilgi: b => ipcRenderer.invoke('ilac:bilgi', b),
  ilacKaynak: () => ipcRenderer.invoke('ilac:kaynak'),
  ilacAra: q => ipcRenderer.invoke('ilac:ara', q),
  onNav: f => ipcRenderer.on('nav', (_e, url) => f(url)),
  onNavHata: f => ipcRenderer.on('nav-hata', (_e, m) => f(m)),
  raporKontrol: tc => ipcRenderer.invoke('rapor:kontrol', tc),
  onRaporDurum: f => ipcRenderer.on('rapor:durum', (_e, m) => f(m)),
  onMedulaBilgi: f => ipcRenderer.on('medula:bilgi', (_e, m) => f(m)),
  onKisayol: f => ipcRenderer.on('kisayol', (_e, mod) => f(mod))
});
