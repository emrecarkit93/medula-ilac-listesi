// Panel: T.C. girişi, Medula'yı çalıştırma, listeyi gösterme ve ayarlar.
(function () {
  'use strict';
  const R = window.MedulaRules;
  const api = window.api;
  const $ = id => document.getElementById(id);

  const st = {
    ayarlar: null,
    sonTablo: null,   // en son okunan Medula tablosu
    sonuc: null,      // R.evaluate sonucu
    girenler: [],
    girmeyenler: [],
    mesgul: false,
    sonTani: null,
    kayitYolu: ''
  };

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  function durum(msg, tur) { const el = $('durum'); el.textContent = msg || ''; el.className = 'durum ' + (tur || ''); }
  const mod = () => document.querySelector('input[name=mod]:checked').value;
  function modSec(m) { const r = document.querySelector(`input[name=mod][value="${m}"]`); if (r) r.checked = true; }
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  // ---------- Üst çubuk ----------
  $('geri').onclick = () => api.nav('geri');
  $('ileri').onclick = () => api.nav('ileri');
  $('yenile').onclick = () => api.nav('yenile');
  $('ana').onclick = () => api.nav('ana');
  $('adres').addEventListener('keydown', e => { if (e.key === 'Enter') api.nav('git', $('adres').value.trim()); });
  api.onNav(url => { $('adres').value = url; $('navHata').textContent = ''; });
  api.onNavHata(m => { $('navHata').textContent = 'Sayfa açılamadı: ' + m; });

  // ---------- Sekmeler ----------
  document.querySelectorAll('.sekme').forEach(b => b.onclick = () => {
    document.querySelectorAll('.sekme').forEach(x => x.classList.toggle('aktif', x === b));
    $('sek-liste').classList.toggle('gizli', b.dataset.sekme !== 'liste');
    $('sek-ayarlar').classList.toggle('gizli', b.dataset.sekme !== 'ayarlar');
  });

  // ---------- Listeleme ----------
  function tcTemizle(t) {
    const m = String(t || '').match(/\d{11}/);
    return m ? m[0] : String(t || '').replace(/\D/g, '');
  }

  async function listele(tcGiris) {
    if (st.mesgul) return;
    const tc = tcTemizle(tcGiris != null ? tcGiris : $('tc').value);
    $('tc').value = tc;
    if (tc.length !== 11) { durum('T.C. numarası 11 haneli olmalı.', 'hata'); $('tc').focus(); return; }
    const gecersiz = !R.tcGecerli(tc);

    st.mesgul = true;
    butonlar(false);
    try {
      const once = await api.oku();
      const f = await api.doldur(tc);
      if (!f.ok) {
        durum('Medula sayfasında "Reçete Sahibi T.C." alanı bulunamadı. Soldaki Medula sayfasında bu alanın olduğu ekranı açın.', 'hata');
        return;
      }
      const onEk = gecersiz ? 'Uyarı: numaranın kontrol hanesi tutmuyor. ' : '';
      durum(onEk + (f.buton
        ? 'Numara yazıldı, "İlaç" butonuna basıldı. Liste bekleniyor...'
        : 'Numara yazıldı ama "İlaç" butonu bulunamadı. Lütfen butona siz basın. Liste bekleniyor...'), gecersiz || !f.buton ? 'uyari' : '');

      const bas = Date.now();
      while (Date.now() - bas < 30000) {
        await sleep(1000);
        const r = await api.oku();
        const yeni = r.imza !== once.imza;
        if (r.table && (yeni || (r.table.rows.length && Date.now() - bas > 6000))) { isle(r); return; }
      }
      durum('30 saniye içinde ilaç listesi gelmedi. Liste ekrana gelince "Açık listeyi oku" butonuna basın.', 'hata');
    } catch (e) {
      durum('Hata: ' + e.message, 'hata');
    } finally {
      st.mesgul = false;
      butonlar(true);
    }
  }

  async function acikListeyiOku() {
    if (st.mesgul) return;
    const r = await api.oku();
    if (!r.table) { st.sonTani = r.tani; durum('Medula sayfasında ilaç tablosu bulunamadı ("Verilebileceği Tarih" sütunu olan tablo).', 'hata'); return; }
    isle(r);
  }

  function butonlar(acik) { ['listele', 'oku', 'yapistir'].forEach(id => $(id).disabled = !acik); }

  function isle(r) {
    st.sonTani = r.tani;
    st.sonTablo = r.table;
    $('hasta').value = R.trUpper(r.hasta || '');
    hesapla();
  }

  function hesapla() {
    if (!st.sonTablo) return;
    const { drugs, map } = R.rowsToDrugs(st.sonTablo, st.ayarlar.basliklar);
    if (map.ad == null || map.verilebilecek == null) {
      durum('İlaç tablosundaki sütunlar tanınmadı (' + st.sonTablo.headers.join(', ') + '). Ayarlar > İleri düzey > Sütun başlıkları bölümünü düzenleyin.', 'hata');
      return;
    }
    const res = R.evaluate(drugs, { settings: st.ayarlar, mode: mod() });
    st.sonuc = res;
    st.girenler = res.included;
    st.girmeyenler = res.excluded;
    const uyarilar = [];
    if (map.rapor == null) uyarilar.push('Rapor sütunu bulunamadı, tüm ilaçlar raporsuz kabul edildi.');
    if (!drugs.length) durum('Hastanın ilaç kaydı yok.', 'uyari');
    else durum(uyarilar.join(' ') || `${drugs.length} satır okundu.`, uyarilar.length ? 'uyari' : 'tamam');
    ciz();
  }

  // ---------- Çizim ----------
  function ciz() {
    const res = st.sonuc;
    $('sonuc').classList.remove('gizli');
    $('sinir').textContent =
      `Bugün ${R.fmt(res.today)} ${R.gunAdi(res.today)}. Raporsuz ilaçlarda sınır ${R.fmt(res.limit)} ${R.gunAdi(res.limit)}, ` +
      `raporlu ilaçlarda verilebileceği tarih ${R.fmt(res.raporluLimit)} ve öncesi.`;

    const tb = $('girenler');
    tb.textContent = '';
    st.girenler.forEach((it, i) => {
      const tr = el('tr');
      const ad = el('td');
      ad.append(el('div', 'ad', it.ad));
      const et = el('div', 'etiketler');
      et.append(el('span', 'etiket' + (it.raporlu ? ' rapor' : ''), it.raporlu ? 'Raporlu' : 'Raporsuz'));
      et.append(el('span', 'etiket', it.surekli ? 'Sürekli · ' + it.gun + ' gün' : 'İlk alım · ' + it.gun + ' gün'));
      if (it.kategori !== 'diger') et.append(el('span', 'etiket', R.KATEGORI_ADI[it.kategori]));
      if (it.eklendi) et.append(el('span', 'etiket', 'Elle eklendi'));
      ad.append(et);
      it.uyarilar.forEach(u => ad.append(el('div', 'uyari-yazi', u)));
      tr.append(ad);
      const tarih = el('td', 'nowrap');
      tarih.append(el('div', it.raporlu ? 'soluk' : null, R.fmt(it.verilebilecek)));
      if (it.raporlu && it.efektif) {
        tarih.append(el('div', 'giris-tarihi', R.fmt(it.efektif)));
        tarih.append(el('div', 'soluk', R.gunAdi(it.efektif)));
      }
      tr.append(tarih);
      tr.append(el('td', 'nowrap', it.doz ? it.doz.etiket : '?'));
      const kt = el('td');
      const inp = el('input', 'kutu' + (it.kutu == null ? ' bos' : ''));
      inp.type = 'number'; inp.min = '1'; inp.value = it.kutu == null ? '' : it.kutu;
      inp.oninput = () => { const v = parseInt(inp.value, 10); it.kutu = v > 0 ? v : null; inp.classList.toggle('bos', it.kutu == null); cikti(); };
      kt.append(inp);
      tr.append(kt);
      const sil = el('td');
      const b = el('button', 'sil', '×'); b.title = 'Listeden çıkar';
      b.onclick = () => { st.girenler.splice(i, 1); it.neden = 'Elle çıkarıldı'; st.girmeyenler.unshift(it); ciz(); };
      sil.append(b);
      tr.append(sil);
      tb.append(tr);
    });
    $('adet').textContent = st.girenler.length;

    const ex = $('girmeyenler');
    ex.textContent = '';
    st.girmeyenler.forEach((it, i) => {
      const tr = el('tr');
      tr.append(el('td', 'ad', it.ad));
      tr.append(el('td', null, it.neden));
      const td = el('td');
      const b = el('button', null, 'Ekle'); b.title = 'Listeye ekle';
      b.onclick = () => { st.girmeyenler.splice(i, 1); it.neden = null; it.eklendi = true; st.girenler.push(it); ciz(); };
      td.append(b);
      tr.append(td);
      ex.append(tr);
    });
    $('disAdet').textContent = st.girmeyenler.length;
    cikti();
  }

  function cikti() {
    if (!st.sonuc) return;
    $('cikti').textContent = R.formatList($('hasta').value, st.sonuc.today, st.girenler, st.ayarlar);
    $('kayitYolu').textContent = '';
    $('klasor').classList.add('gizli');
  }

  // ---------- Olaylar ----------
  $('listele').onclick = () => listele();
  $('oku').onclick = () => acikListeyiOku();
  $('tc').addEventListener('keydown', e => { if (e.key === 'Enter') listele(); });
  $('tc').addEventListener('paste', () => setTimeout(() => { $('tc').value = tcTemizle($('tc').value); }, 0));
  $('yapistir').onclick = async () => listele(await api.panoOku());
  document.querySelectorAll('input[name=mod]').forEach(r => r.onchange = () => { if (st.sonTablo) hesapla(); });
  $('hasta').oninput = cikti;

  $('kopyala').onclick = async () => {
    await api.panoYaz($('cikti').textContent);
    durum('Liste panoya kopyalandı.', 'tamam');
  };
  $('kaydet').onclick = async () => {
    const yol = await api.txtKaydet({ hasta: $('hasta').value, tarih: R.fmt(st.sonuc.today), icerik: $('cikti').textContent });
    st.kayitYolu = yol;
    $('kayitYolu').textContent = 'Kaydedildi: ' + yol;
    $('klasor').classList.remove('gizli');
  };
  $('klasor').onclick = () => st.kayitYolu && api.dosyaGoster(st.kayitYolu);

  api.onKisayol(async m => {
    modSec(m);
    listele(await api.panoOku());
  });

  // ---------- Ayarlar ----------
  const satirlar = t => String(t || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);

  function ayarlariDoldur() {
    const a = st.ayarlar;
    document.querySelectorAll('[data-ayar]').forEach(i => {
      const v = a[i.dataset.ayar];
      if (i.type === 'checkbox') i.checked = !!v; else i.value = v == null ? '' : v;
    });
    document.querySelectorAll('[data-liste]').forEach(t => { t.value = (a.anahtarlar[t.dataset.liste] || []).join('\n'); });
    $('basliklar').value = JSON.stringify(a.basliklar, null, 2);
    $('atc').value = JSON.stringify(a.atc, null, 2);
  }

  $('ayarKaydet').onclick = async () => {
    const a = JSON.parse(JSON.stringify(st.ayarlar));
    try {
      document.querySelectorAll('[data-ayar]').forEach(i => {
        a[i.dataset.ayar] = i.type === 'checkbox' ? i.checked : i.type === 'number' ? Math.max(0, parseInt(i.value, 10) || 0) : i.value.trim();
      });
      document.querySelectorAll('[data-liste]').forEach(t => { a.anahtarlar[t.dataset.liste] = satirlar(t.value); });
      a.basliklar = JSON.parse($('basliklar').value);
      a.atc = JSON.parse($('atc').value);
    } catch (e) {
      $('ayarDurum').textContent = 'Kaydedilmedi: JSON alanında hata var (' + e.message + ').';
      $('ayarDurum').className = 'durum hata';
      return;
    }
    if (a.isGunuSayisi < 1) a.isGunuSayisi = 1;
    st.ayarlar = await api.ayarlarYaz(a);
    ayarlariDoldur();
    $('ayarDurum').textContent = 'Ayarlar kaydedildi.';
    $('ayarDurum').className = 'durum tamam';
    if (st.sonTablo) hesapla();
  };

  $('ayarVarsayilan').onclick = async () => {
    if (!confirm('Tüm ayarlar varsayılana dönsün mü?')) return;
    st.ayarlar = await api.ayarlarVarsayilan();
    ayarlariDoldur();
    $('ayarDurum').textContent = 'Varsayılan ayarlar yüklendi.';
    $('ayarDurum').className = 'durum tamam';
    if (st.sonTablo) hesapla();
  };

  $('tani').onclick = async () => {
    const r = await api.oku();
    const metin = JSON.stringify({ tarih: new Date().toISOString(), sayfalar: r.tani }, null, 2);
    await api.panoYaz(metin);
    $('ayarDurum').textContent = 'Tanı bilgisi panoya kopyalandı.';
    $('ayarDurum').className = 'durum tamam';
  };

  $('sifreGoster').onclick = () => {
    const i = document.querySelector('[data-ayar=sifre]');
    i.type = i.type === 'password' ? 'text' : 'password';
    $('sifreGoster').textContent = i.type === 'password' ? 'Göster' : 'Gizle';
  };

  // ---------- Başlangıç ----------
  (async () => {
    st.ayarlar = await api.ayarlarOku();
    ayarlariDoldur();
    $('adres').value = await api.adres();
    $('tc').focus();
  })();
})();
