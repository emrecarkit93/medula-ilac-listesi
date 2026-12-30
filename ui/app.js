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
    sonTc: '',
    elle: [],         // arama ile elle eklenen ilaçlar
    elleEtken: {},    // kullanıcının yazdığı etken maddeler (barkod/ad -> etken)
    elleKod: {},      // kullanıcının yazdığı SGK etken madde kodları (barkod/ad -> kod)
    raporMeta: null   // son rapor kontrolünde açılan raporlar
  };

  // Elle yazılmış etken madde: önce barkoda, sonra ilaç adına göre
  function elleEtkenBul(d) {
    const k = st.elleEtken || {};
    return (d.barkod && k['B' + String(d.barkod).replace(/^0+/, '')]) || k['N' + R.norm(d.ad)] || null;
  }

  // Elle yazılmış SGK etken madde kodu: önce barkoda, sonra ilaç adına göre
  function elleKodBul(d) {
    const k = st.elleKod || {};
    return (d.barkod && k['B' + String(d.barkod).replace(/^0+/, '')]) || k['N' + R.norm(d.ad)] || null;
  }
  // İlaca elle yazılmış kodu uygular. Kayıt silindiyse veritabanındaki koda döner.
  function kodUygula(d) {
    if (d.malzeme) return;
    if (!d.kodDb) d.kodDb = d.etkenKod || [];
    const k = elleKodBul(d);
    if (k) { d.etkenKod = k.kod.split(' '); d.kodElle = true; d.kodKaynak = k.kaynak || 'elle'; }
    else if (d.kodElle) { d.etkenKod = d.kodDb; d.kodElle = false; d.kodKaynak = ''; }
  }

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  function durum(msg, tur) { const el = $('durum'); el.textContent = msg || ''; el.className = 'durum ' + (tur || ''); }
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  // ---------- Üst çubuk ----------
  $('geri').onclick = () => api.nav('geri');
  $('ileri').onclick = () => api.nav('ileri');
  $('yenile').onclick = () => api.nav('yenile');
  $('ana').onclick = () => api.nav('ana');
  $('medulaYazdir').onclick = async () => {
    const r = await api.nav('yazdir');
    // Kullanıcı yazdırma penceresini kapatırsa (cancelled) uyarı gösterilmez.
    if (r && !r.ok && r.hata && !/cancel/i.test(r.hata)) durum(/printer/i.test(r.hata) ? 'Yazdırılamadı: bilgisayarda yazıcı bulunamadı.' : 'Yazdırılamadı: ' + r.hata, 'hata');
  };
  $('medulaEkran').onclick = async () => {
    const r = await api.nav('ekran');
    if (r && r.ok) durum(r.tam ? 'Tüm sayfanın görüntüsü panoya kopyalandı. İstediğiniz yere yapıştırabilirsiniz.' : 'Sayfanın tamamı alınamadı. Yalnız görünen kısım panoya kopyalandı.', r.tam ? 'tamam' : 'uyari');
    else if (r && r.hata) durum(r.hata === 'Medula sayfası kapalı.' ? 'Önce "Medula\'yı aç" butonuna basın.' : 'Ekran görüntüsü alınamadı: ' + r.hata, 'hata');
  };
  $('kucult').onclick = () => api.yakinlik('eksi');
  $('buyut').onclick = () => api.yakinlik('arti');
  $('sigdir').onclick = () => api.yakinlik('sigdir');
  api.onYakinlik(v => {
    $('yakinlikYuzde').textContent = '%' + v.yuzde;
    $('sigdir').classList.toggle('aktif', v.otomatik);
    $('sigdir').title = v.otomatik ? 'Otomatik sığdırma açık' : 'Medula sayfasını pencereye sığdır';
  });
  api.onNav(() => { $('navHata').textContent = ''; });
  api.onNavHata(m => { $('navHata').textContent = 'Sayfa açılamadı: ' + m; });

  // ---------- Medula sayfasını kapat / aç ----------
  let medulaAcik = true;
  async function medulaGoster(ac) {
    medulaAcik = await api.medulaGoster(ac);
    $('medulaAcKapat').textContent = medulaAcik ? "Medula'yı kapat" : "Medula'yı aç";
    $('medulaAcKapat').classList.toggle('kapali', !medulaAcik);
    $('medulaKapali').classList.toggle('gizli', medulaAcik);
  }
  // Medula kapatılınca sağ paneldeki hasta ve liste bilgileri temizlenir (ayarlar kalır)
  function panelTemizle() {
    Object.assign(st, { sonTablo: null, sonuc: null, girenler: [], girmeyenler: [], sonTani: null, sonTc: '', hastaTc: '', elle: [], rapor: null, raporMeta: null });
    for (const id of ['tc', 'hasta', 'ilacAra', 'listeNotu']) $(id).value = '';
    for (const id of ['girenler', 'girmeyenler', 'benzerUyari', 'cikti', 'sinir', 'adet', 'disAdet', 'raporListe', 'raporOzet', 'raporDurum']) $(id).textContent = '';
    onerileriGizle();
    ilacSonucGizle();
    veresiyeSifirla();
    $('raporSonuc').classList.add('gizli');
    $('sonuc').classList.add('gizli');
    durum('');
    api.isaretle(null);
  }
  $('medulaAcKapat').onclick = () => { if (medulaAcik) panelTemizle(); medulaGoster(!medulaAcik); };
  // Medula'yı yenile: kapatıp yeniden açar (kapatmadaki gibi oturum ve önbellek silinir, panel temizlenir)
  $('medulaYenile').onclick = async () => {
    $('medulaYenile').disabled = true;
    try {
      panelTemizle();
      if (medulaAcik) await medulaGoster(false);
      await medulaGoster(true);
    } finally { $('medulaYenile').disabled = false; }
  };
  $('medulaAc').onclick = () => medulaGoster(true);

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

  const harfVar = t => /[A-Za-zÇĞİÖŞÜçğıöşü]/.test(t);

  async function listele(tcGiris) {
    if (st.mesgul) return;
    const giris = String(tcGiris != null ? tcGiris : $('tc').value).trim();
    // Ad yazıldıysa rehberde ara
    if (harfVar(giris) && !/\d{11}/.test(giris)) {
      $('tc').value = giris;
      const bulunan = await api.rehberAra(giris);
      if (bulunan.length === 1) return listele(bulunan[0].tc);
      onerileriGoster(bulunan, giris);
      durum(bulunan.length ? 'Birden çok hasta bulundu. Listeden seçin.' : 'Bu ad hasta rehberinde yok. T.C. numarasını yazın.', 'uyari');
      return;
    }
    onerileriGizle();
    if (!medulaAcik) { durum('Medula sayfası kapalı. Önce "Medula\'yı aç" butonuna basın ve giriş yapın.', 'hata'); return; }
    const tc = tcTemizle(giris);
    $('tc').value = tc;
    if (tc.length !== 11) { durum('T.C. numarası 11 haneli olmalı.', 'hata'); $('tc').focus(); return; }
    const gecersiz = !R.tcGecerli(tc);

    st.sonTc = tc;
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
    const yazili = tcTemizle($('tc').value);
    st.sonTc = yazili.length === 11 ? yazili : '';
    if (!r.table) { st.sonTani = r.tani; durum('Medula sayfasında ilaç tablosu bulunamadı ("Verilebileceği Tarih" sütunu olan tablo).', 'hata'); return; }
    isle(r);
  }

  function butonlar(acik) { ['listele', 'yapistir', 'oku'].forEach(id => $(id).disabled = !acik); }

  // Liste başlığındaki T.C.: yazılan numara, yoksa hasta adı ile rehberden bulunan numara.
  // Medula'daki gizli numaranın ilk haneleri tutmazsa T.C. yazılmaz.
  async function hastaTcBul(r) {
    const tutar = tc => !r.tcOnEk || tc.startsWith(r.tcOnEk);
    if (st.sonTc) return tutar(st.sonTc) ? st.sonTc : '';
    const ad = R.norm(r.hasta || '');
    if (!ad) return '';
    try {
      const aday = (await api.rehberAra(r.hasta)).filter(h => R.norm(h.ad) === ad && tutar(h.tc));
      return aday.length === 1 ? aday[0].tc : '';
    } catch (e) { return ''; }
  }

  async function isle(r) {
    st.sonTani = r.tani;
    st.sonTablo = r.table;
    st.elle = [];
    veresiyeSifirla();
    $('hasta').value = R.trUpper(r.hasta || '');
    $('listeNotu').value = '';  // yeni hastada liste notu boş başlar
    st.hastaTc = await hastaTcBul(r);
    hesapla();
    const tutmuyor = st.sonTc && r.tcOnEk && !st.sonTc.startsWith(r.tcOnEk);
    if (tutmuyor) {
      durum(`Dikkat: Medula sayfasındaki T.C. (${r.tcOnEk}****) yazdığınız numara ile tutmuyor. Ekrandaki liste başka bir hastaya ait olabilir.`, 'hata');
    } else if (st.ayarlar.rehberKaydet && st.sonTc && r.hasta) {
      api.rehberKaydet({ tc: st.sonTc, ad: r.hasta }).then(rehberSayiGoster);
    }
  }

  // ---------- Hasta rehberi önerileri ----------
  const maskele = tc => tc.slice(0, 8) + '***';
  function onerileriGizle() { $('oneriler').classList.add('gizli'); $('oneriler').textContent = ''; }
  let sonSorgu = '';
  function onerileriGoster(liste, q) {
    sonSorgu = q;
    const kutu = $('oneriler');
    kutu.textContent = '';
    if (!liste.length) {
      kutu.append(el('div', 'oneri-yok', `"${q}" rehberde bulunamadı.`));
    }
    for (const h of liste) {
      const satir = el('div', 'oneri-satir');
      const b = el('button', 'oneri');
      b.type = 'button';
      b.append(el('span', null, h.ad), el('span', 'oneri-tc', /^\d+$/.test(q) ? h.tc : maskele(h.tc)));
      if (h.not) b.append(el('span', 'oneri-not', 'Not: ' + h.not));
      b.onclick = () => { $('tc').value = h.tc; onerileriGizle(); listele(h.tc); };
      const n = el('button', 'oneri-notbtn', h.not ? 'Not düzenle' : 'Not yaz');
      n.type = 'button';
      n.onclick = () => notDuzenle(satir, h);
      satir.append(b, n);
      kutu.append(satir);
    }
    kutu.classList.remove('gizli');
  }
  async function aramaYenile() { if (sonSorgu) onerileriGoster(await api.rehberAra(sonSorgu), sonSorgu); }

  // Hasta notu: öneri satırında küçük, tek satırlık yazma alanı
  function notDuzenle(satir, h) {
    satir.textContent = '';
    satir.classList.add('not-duzen');
    const ad = el('span', 'not-ad', h.ad);
    const girdi = el('input', 'not-girdi');
    girdi.maxLength = 500;
    girdi.placeholder = 'Kısa not, ör. ilaçlarını kızı alır';
    girdi.value = h.not || '';
    const kaydet = async metin => { await api.rehberNot({ tc: h.tc, ad: h.ad, not: metin }); await aramaYenile(); $('tc').focus(); };
    const dugme = (yazi, fn) => { const d = el('button', 'not-btn', yazi); d.type = 'button'; d.onclick = fn; return d; };
    satir.append(ad, girdi, dugme('Kaydet', () => kaydet(girdi.value)));
    if (h.not) satir.append(dugme('Sil', () => kaydet('')));
    satir.append(dugme('Vazgeç', () => aramaYenile()));
    girdi.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); kaydet(girdi.value); }
      if (e.key === 'Escape') { e.preventDefault(); aramaYenile(); }
    });
    girdi.focus();
  }

  // Arama: ad yazılırsa (en az 2 harf) veya T.C. yazılırsa (en az 3 hane) eşleşen hastalar listelenir
  let aramaZaman = null;
  $('tc').addEventListener('input', () => {
    clearTimeout(aramaZaman);
    const q = $('tc').value.trim();
    const rakam = q.replace(/\s/g, '');
    const ara = harfVar(q) ? (q.length >= 2 ? q : '') : (/^\d{3,11}$/.test(rakam) ? rakam : '');
    if (!ara) { onerileriGizle(); return; }
    aramaZaman = setTimeout(async () => onerileriGoster(await api.rehberAra(ara), ara), 150);
  });
  $('tc').addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { const ilk = $('oneriler').querySelector('.oneri'); if (ilk) { e.preventDefault(); ilk.focus(); } }
    if (e.key === 'Escape') onerileriGizle();
  });
  $('oneriler').addEventListener('keydown', e => {
    const hepsi = [...$('oneriler').querySelectorAll('.oneri')];
    const s1 = document.activeElement.closest('.oneri-satir');
    const i = hepsi.indexOf(s1 ? s1.querySelector('.oneri') : null);
    if (e.key === 'ArrowDown' && hepsi[i + 1]) { e.preventDefault(); hepsi[i + 1].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); (hepsi[i - 1] || $('tc')).focus(); }
    if (e.key === 'Escape') { onerileriGizle(); $('tc').focus(); }
  });

  async function hesapla() {
    if (!st.sonTablo) return;
    const { drugs, map } = R.rowsToDrugs(st.sonTablo, st.ayarlar.basliklar);
    if (map.ad == null || map.verilebilecek == null) {
      durum('İlaç tablosundaki sütunlar tanınmadı (' + st.sonTablo.headers.join(', ') + '). Ayarlar > İleri düzey > Sütun başlıkları bölümünü düzenleyin.', 'hata');
      return;
    }
    // Barkoddan etken madde, ATC kodu ve kullanım bilgisi (TİTCK + SGK listesi)
    const bilgi = await api.ilacBilgi(drugs.map(d => d.barkod).filter(Boolean));
    for (const d of drugs) {
      const b = bilgi[d.barkod];
      // Tıbbi malzeme: barkod listesinden veya adından (veritabanında ilaç olarak yoksa)
      d.malzeme = (b && b.malzeme) || (!b || !b.atc ? R.malzemeTuru(d.ad) : null);
      if (d.malzeme) { d.etken = `${R.MALZEME[d.malzeme].ad} · ${R.MALZEME[d.malzeme].kod}`; continue; }
      if (!b) continue;
      if (!d.atc) d.atc = b.atc;
      d.etken = R.etkenKisa(b.etken, d.atc);
      d.etkenKod = b.kod || [];
    }
    for (const d of drugs) {
      const e = !d.malzeme && elleEtkenBul(d);
      if (e) { d.etken = e.etken; d.etkenElle = true; }
      kodUygula(d);
    }
    const res = R.evaluate(drugs, { settings: st.ayarlar, mode: 'tum' });
    st.sonuc = res;
    st.rapor = null;
    st.raporMeta = null;
    $('raporSonuc').classList.add('gizli');
    // Önceki seçim (aynı Medula tablosu yeniden hesaplanırsa, ör. ayar değişince) korunur
    const secili = st.secimTablo === st.sonTablo ? new Set(st.girenler.filter(x => !x.elle).flatMap(x => x.satirlar || [])) : new Set();
    st.secimTablo = st.sonTablo;
    const hepsi = res.included.concat(res.excluded).sort((a, b) => a.sira - b.sira);
    hepsi.forEach((it, i) => {
      it.id = 'i' + i;
      it.gunuGeldi = !!(it.efektif && it.efektif <= res.limit);
      it.nedenAsil = it.neden;
    });
    if (st.ayarlar.kendimSecerim) {
      // Program liste yapmaz: kullanıcı Medula tablosundaki radyo butonu veya "Ekle" ile seçer
      st.girenler = [...st.elle];
      st.girmeyenler = hepsi;
      for (const it of hepsi) if (!it.neden) it.neden = it.nedenAsil = 'Günü geldi';
      for (const it of hepsi) if ((it.satirlar || []).some(k => secili.has(k))) girmeyenEkle(it);
    } else {
      st.girenler = res.included.concat(st.elle);
      st.girmeyenler = res.excluded;
    }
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

    // Benzer ilaçlar (ortak etken madde): üstte özet, her ilacın altında uyarı. Listeden ilaç çıkarılmaz.
    const benzer = R.benzerIlaclar(st.girenler);
    const bu = $('benzerUyari');
    bu.classList.toggle('gizli', !benzer.length);
    bu.textContent = '';
    if (benzer.length) {
      bu.append(el('b', null, 'Dikkat: listede benzer ilaçlar var'));
      for (const x of benzer) bu.append(el('div', null, `${x.a.ad} ↔ ${x.b.ad} (${/^aynı marka/.test(x.ortak[0]) ? '' : 'ortak: '}${x.ortak.join(', ')})`));
    }

    const tb = $('girenler');
    tb.textContent = '';
    st.girenler.forEach((it, i) => {
      const tr = el('tr');
      const ad = el('td');
      ad.append(el('div', 'ad', it.ad));
      const et = el('div', 'etiketler');
      et.append(el('span', 'etiket' + (it.raporlu ? ' rapor' : ''), it.raporlu ? 'Raporlu' : 'Raporsuz'));
      et.append(el('span', 'etiket', it.sabitKutu ? `Sabit · ${it.kutu} kutu` : it.surekli ? 'Sürekli · ' + it.gun + ' gün' + (it.ucAyYok ? ' (3 aylık yazılmaz)' : '') : 'İlk alım · ' + it.gun + ' gün'));
      if (it.kategori !== 'diger') et.append(el('span', 'etiket', R.KATEGORI_ADI[it.kategori]));
      if (it.eklendi) et.append(el('span', 'etiket', 'Elle eklendi'));
      ad.append(et);
      if (it.etken) ad.append(el('div', 'etken', it.etken + (it.atc ? ' · ' + it.atc : '') + (it.etkenElle ? ' (elle yazıldı)' : '')));
      if (!it.malzeme && it.kategori !== 'asi') ad.append(kodSatiri(it));
      const gun = gunuGelmedi(it);
      if (gun) ad.append(el('div', 'gun-uyari', `Günü gelmedi, yazılabileceği tarih: ${R.fmt(gun)} ${R.gunAdi(gun)}`));
      const es = benzer.filter(x => x.a === it || x.b === it).map(x => (x.a === it ? x.b : x.a).ad);
      if (es.length) ad.append(el('div', 'benzer-not', 'Benzer ilaç var: ' + es.join(', ')));
      it.uyarilar.forEach(u => ad.append(el('div', 'uyari-yazi', u)));
      const rk = st.rapor && st.rapor.find(x => x.ad === it.ad);
      if (rk && (rk.uyari || rk.durum === 'var')) ad.append(el('div', 'rapor-not ' + (rk.uyari ? 'uyari' : 'tamam'), rk.not));
      tr.append(ad);
      const tarih = el('td', 'nowrap');
      tarih.append(el('div', it.raporlu ? 'soluk' : null, R.fmt(it.verilebilecek)));
      if (it.raporlu && it.efektif) {
        tarih.append(el('div', 'giris-tarihi', R.fmt(it.efektif)));
        tarih.append(el('div', 'soluk', R.gunAdi(it.efektif)));
      }
      tr.append(tarih);
      const kt = el('td');
      const inp = el('input', 'kutu' + (it.kutu == null ? ' bos' : ''));
      inp.type = 'number'; inp.min = '1'; inp.value = it.kutu == null ? '' : it.kutu;
      inp.oninput = () => { const v = parseInt(inp.value, 10); it.kutu = v > 0 ? v : null; inp.classList.toggle('bos', it.kutu == null); cikti(); };
      const sil = el('td');
      const b = el('button', 'sil', '×'); b.title = 'Listeden çıkar';
      b.onclick = () => cikar(it);
      sil.append(b);
      if ((it.elle || it.dozForm) && it.kategori !== 'asi') {
        // Elle eklenen veya listeye girmeyenlerden eklenen ilaç: [Günde ▼] [1x1] doz alanları,
        // kutu kendiliğinden hesaplanır
        tr.append(dozHucresi(it, inp));
        kt.append(inp);
        tr.append(kt);
        tr.append(sil);
        tb.append(tr);
        return;
      }
      tr.append(el('td', 'nowrap', it.doz ? it.doz.etiket : (it.kategori === 'asi' ? 'Tek doz' : '?')));
      kt.append(inp);
      tr.append(kt);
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
      b.onclick = () => { girmeyenEkle(it); ciz(); dozOdakla(it); };
      td.append(b);
      tr.append(td);
      ex.append(tr);
    });
    $('disAdet').textContent = st.girmeyenler.length;
    cikti();
    isaretleGonder();
  }

  // Listedeki ilacın günü gelmediyse yazılabileceği tarihi verir (gelmişse null).
  // Elle aranıp eklenen ilaçta hastanın Medula kayıtlarındaki aynı ilaca bakılır
  // (aynı barkod, aynı ad veya aynı etken madde ve doz).
  function gunuGelmedi(it) {
    if (!st.sonuc) return null;
    let t = it.efektif || null;
    if (!t && it.elle) {
      const k = R.tedaviAnahtari(it);
      for (const x of st.sonuc.included.concat(st.sonuc.excluded)) {
        if (!x.efektif) continue;
        const ayni = (it.barkod && x.barkod && it.barkod === x.barkod) || R.norm(it.ad) === R.norm(x.ad) || (k && k === R.tedaviAnahtari(x));
        if (ayni && (!t || x.efektif > t)) t = x.efektif;
      }
    }
    return t && t > st.sonuc.limit ? t : null;
  }

  // Listeden çıkar. Seçim modunda ilaç "Listeye girmeyenler" bölümünde eski yerine döner.
  function cikar(it) {
    st.girenler = st.girenler.filter(x => x !== it);
    if (it.elle) { st.elle = st.elle.filter(x => x !== it); ciz(); return; }
    if (st.ayarlar.kendimSecerim) {
      it.neden = it.nedenAsil || 'Günü geldi';
      st.girmeyenler.push(it);
      st.girmeyenler.sort((a, b) => (a.sira == null ? 1e9 : a.sira) - (b.sira == null ? 1e9 : b.sira));
    } else {
      it.neden = 'Elle çıkarıldı';
      st.girmeyenler.unshift(it);
    }
    ciz();
  }

  // Medula tablosu: günü gelen satır yeşil, gelmeyen kırmızı, solda radyo butonu (listedeki ilaçlar işaretli)
  let isaretZaman = null;
  function isaretleGonder() {
    clearTimeout(isaretZaman);
    isaretZaman = setTimeout(() => {
      if (!st.ayarlar || !st.sonuc) { api.isaretle(null); return; }
      const harita = {};
      for (const it of st.girenler.concat(st.girmeyenler)) {
        for (const k of it.satirlar || []) {
          harita[k] = { id: it.id, durum: it.efektif ? (it.gunuGeldi ? 'gelen' : 'gelmeyen') : '', secili: st.girenler.includes(it) };
        }
      }
      api.isaretle(harita);
    }, 80);
  }
  // Medula tablosundaki radyo butonuna basıldı: ilacı listeye ekle veya listeden çıkar
  api.onSecim(id => {
    const g = st.girenler.find(x => x.id === id);
    if (g) { cikar(g); return; }
    const it = st.girmeyenler.find(x => x.id === id);
    if (!it) return;
    girmeyenEkle(it);
    ciz();
  });

  // Uyarıları yenilemek için yeniden çizer; odaktaki doz alanı korunur (Tab ile geçişte).
  function cizOdakli() {
    setTimeout(() => {
      const ak = document.activeElement;
      const tr = ak && ak.closest && ak.closest('#girenler tr');
      const sinif = tr && ['birim', 'doz', 'kutu'].find(c => ak.classList.contains(c));
      const sira = sinif ? [...$('girenler').children].indexOf(tr) : -1;
      ciz();
      const yeni = sira >= 0 && $('girenler').children[sira];
      const hedef = yeni && yeni.querySelector('.' + sinif);
      if (hedef) { hedef.focus(); if (hedef.select) hedef.select(); }
    }, 0);
  }

  // Elle eklenen ilaçta doz: [Günde ▼] [1x1]
  function dozGuncelle(it) {
    const f = it.dozForm;
    const t = f.doz.trim();
    R.elleDoz(it, /^\d/.test(t) ? t.replace(/\s*[xX×*]\s*/, ' x ') : '', st.ayarlar, (f.sayi || 1) + ' ' + f.birim);
  }
  // Listeye girmeyenlerden eklenen ilaç: Medula'daki doz düzenlenebilir alanlara yazılır
  function girmeyenEkle(it) {
    st.girmeyenler = st.girmeyenler.filter(x => x !== it);
    it.neden = null; it.eklendi = true;
    if (it.kategori !== 'asi' && !it.dozForm) {
      const m = it.doz && String(it.doz.etiket).match(/^(?:(\d+) )?(Günde|Haftada|Ayda|Yılda) (.+)$/);
      it.dozForm = m ? { sayi: m[1] ? Number(m[1]) : 1, birim: m[2], doz: m[3] } : { birim: 'Günde', doz: it.doz ? '' : '1x1' };
      if (!it.gun) it.gun = st.ayarlar.ilkAlimGun;
      if (!m) dozGuncelle(it);
      else R.kutuHesapla(it, st.ayarlar);
    }
    st.girenler.push(it);
    st.girenler.sort((a, b) => (a.sira == null ? 1e9 : a.sira) - (b.sira == null ? 1e9 : b.sira));
  }
  function dozOdakla(it) {
    const di = document.querySelector(`#girenler input.mdoz.doz[data-elle="${st.girenler.indexOf(it)}"]`);
    if (di) { di.focus(); di.select(); }
  }
  function dozHucresi(it, kutuInp) {
    const f = it.dozForm || (it.dozForm = { birim: 'Günde', doz: '1x1' });
    const td = el('td', 'nowrap');
    const kap = el('div', 'doz-hucre');
    const sira = String(st.girenler.indexOf(it));
    const birim = el('select', 'mdoz birim');
    for (const b of ['Günde', 'Haftada', 'Ayda', 'Yılda']) { const o = el('option', null, b); o.value = b; birim.append(o); }
    birim.value = f.birim; birim.title = 'Periyot';
    birim.dataset.elle = sira;
    const doz = el('input', 'mdoz doz' + (it.doz ? '' : ' bos'));
    doz.type = 'text'; doz.value = f.doz; doz.title = 'Doz, ör. 1x1, 2x1, 1x0,5';
    doz.dataset.elle = sira;
    const degisti = () => {
      f.birim = birim.value; f.doz = doz.value;
      dozGuncelle(it);
      doz.classList.toggle('bos', !it.doz);
      kutuInp.value = it.kutu == null ? '' : it.kutu;
      kutuInp.classList.toggle('bos', it.kutu == null);
      cikti();
    };
    doz.oninput = degisti;
    doz.onchange = cizOdakli;
    birim.onchange = () => { degisti(); cizOdakli(); };
    kap.append(birim, doz);
    td.append(kap);
    return td;
  }

  function cikti() {
    if (!st.sonuc) return;
    const veri = [$('hasta').value, st.sonuc.today, st.girenler, st.ayarlar, st.hastaTc, $('listeNotu').value];
    $('cikti').textContent = R.formatList(...veri);
    st.yazdirVeri = R.listeVerisi(...veri);
  }

  // ---------- İlaç ekle (arama) ----------
  const ayniIlac = (a, b) => (a.barkod && b.barkod && a.barkod === b.barkod) || R.norm(a.ad) === R.norm(b.ad);
  function ilacSonucGizle() { $('ilacSonuc').classList.add('gizli'); $('ilacSonuc').textContent = ''; }

  function elleEkle(x) {
    const d = { ad: x.ad, barkod: x.barkod, atc: x.atc || '', malzeme: x.malzeme || null, sgk: x.sgk, pasif: x.pasif, etkenKod: x.kod || [] };
    if (d.malzeme) d.etken = `${R.MALZEME[d.malzeme].ad} · ${R.MALZEME[d.malzeme].kod}`;
    else d.etken = R.etkenKisa(x.etken, x.atc);
    const e = !d.malzeme && elleEtkenBul(d);
    if (e) { d.etken = e.etken; d.etkenElle = true; }
    kodUygula(d);
    const it = R.elleIlac(d, { settings: st.ayarlar });
    // Varsayılan doz: Günde 1x1 (aşıda tek doz)
    if (it.kategori !== 'asi') { it.dozForm = { birim: 'Günde', doz: '1x1' }; dozGuncelle(it); }
    st.elle.push(it);
    st.girenler.push(it);
    return it;
  }

  async function ilacAra() {
    const q = $('ilacAra').value.trim();
    if (R.norm(q).length < 2) { ilacSonucGizle(); return; }
    const db = await api.ilacAra(q);
    if ($('ilacAra').value.trim() !== q) return;
    // Hastanın Medula kayıtlarında olup listeye girmeyen ilaçlar önce gelir
    const hasta = R.ilacAra(st.girmeyenler.map(x => ({ ad: x.ad, n: R.norm(x.ad), e: R.norm(x.etken), kayit: x })), q, 10);
    const kutu = $('ilacSonuc');
    kutu.textContent = '';
    const satir = (ad, alt, onclick, kapali) => {
      const b = el('button', 'oneri ilac-sonuc');
      b.type = 'button';
      b.append(el('div', 'ilac-sonuc-ad', ad));
      const a = el('div', 'ilac-sonuc-alt');
      alt.forEach(p => a.append(typeof p === 'string' ? el('span', null, p) : p));
      b.append(a);
      if (kapali) b.disabled = true; else b.onclick = onclick;
      kutu.append(b);
    };
    for (const h of hasta) {
      const it = h.kayit;
      satir(it.ad, [el('span', 'etiket hasta', 'Hastanın kayıtlarında'), it.neden || ''], () => {
        girmeyenEkle(it);
        $('ilacAra').value = ''; ilacSonucGizle(); ciz(); dozOdakla(it);
        durum(`${it.ad} listeye eklendi. Dozu gerekirse değiştirin.`, 'tamam');
      });
    }
    for (const x of db) {
      if (hasta.some(h => ayniIlac(h.kayit, x))) continue;
      const listede = st.girenler.some(g => ayniIlac(g, x));
      const alt = [];
      if (listede) alt.push(el('span', 'etiket hasta', 'Listede var'));
      if (x.malzeme) alt.push(el('span', 'etiket', 'tıbbi malzeme'));
      else if (x.etken) alt.push(R.etkenKisa(x.etken, x.atc) + (x.atc ? ' · ' + x.atc : ''));
      if (x.pasif) alt.push(el('span', 'etiket dikkat', 'pasif'));
      if (x.sgk === false && !x.malzeme) alt.push(el('span', 'etiket dikkat', 'SGK listesinde yok'));
      satir(x.ad, alt, () => {
        const it = elleEkle(x);
        $('ilacAra').value = ''; ilacSonucGizle(); ciz();
        durum(`${it.ad} listeye eklendi (Günde 1x1). Dozu gerekirse değiştirin.`, 'tamam');
        dozOdakla(it);
      }, listede);
    }
    if (!kutu.children.length) kutu.append(el('div', 'oneri-yok', `"${q}" adlı ilaç bulunamadı.`));
    kutu.classList.remove('gizli');
  }
  let ilacAramaZaman = null;
  $('ilacAra').addEventListener('input', () => { clearTimeout(ilacAramaZaman); ilacAramaZaman = setTimeout(ilacAra, 150); });
  $('ilacAra').addEventListener('keydown', e => {
    const ilk = $('ilacSonuc').querySelector('.oneri:not(:disabled)');
    if (e.key === 'ArrowDown' && ilk) { e.preventDefault(); ilk.focus(); }
    if (e.key === 'Enter' && ilk) { e.preventDefault(); ilk.click(); }
    if (e.key === 'Escape') ilacSonucGizle();
  });
  $('ilacSonuc').addEventListener('keydown', e => {
    const a = document.activeElement;
    const sonraki = n => { while (n && n.disabled) n = e.key === 'ArrowDown' ? n.nextElementSibling : n.previousElementSibling; return n; };
    if (e.key === 'ArrowDown') { e.preventDefault(); const n = sonraki(a.nextElementSibling); if (n) n.focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); (sonraki(a.previousElementSibling) || $('ilacAra')).focus(); }
    if (e.key === 'Escape') { ilacSonucGizle(); $('ilacAra').focus(); }
  });

  // ---------- Rapor kontrolü ----------
  const raporDurumu = (m, c) => { $('raporDurum').textContent = m; $('raporDurum').className = 'durum ' + (c || ''); };
  async function raporKontrol() {
    const tc = st.sonTc || st.hastaTc || (tcTemizle($('tc').value).length === 11 ? tcTemizle($('tc').value) : '');
    $('raporSonuc').classList.remove('gizli');
    $('raporListe').textContent = '';
    $('raporOzet').textContent = '';
    if (!tc) { raporDurumu('Önce hastanın T.C. numarası ile listeyi yapın.', 'hata'); return; }
    if (!medulaAcik) { raporDurumu('Medula sayfası kapalı. Önce "Medula\'yı aç" butonuna basın.', 'hata'); return; }
    if (!st.girenler || !st.girenler.length) { raporDurumu('Listede ilaç yok.', 'uyari'); return; }
    $('raporKontrol').disabled = true;
    raporDurumu('Rapor kontrolü başladı...');
    try {
      const r = await api.raporKontrol({ tc, ilaclar: st.girenler.map(x => ({ ad: x.ad, etken: x.etken, etkenKod: x.etkenKod || [], raporlu: x.raporlu, malzeme: x.malzeme, kategori: x.kategori })) });
      if (!r.ok) { raporDurumu(r.hata, 'hata'); return; }
      const acilan = r.raporlar.filter(x => !x.atlandi && !x.ayni);
      const atlanan = [];
      for (const x of r.raporlar.filter(x => x.atlandi)) {
        const k = x.takip || x.no;
        if (!k || !atlanan.some(y => (y.takip || y.no) === k)) atlanan.push(x);
      }
      st.raporMeta = { bilgi: r.bilgi, sure: r.sure, acilan, atlanan, raporYok: !!r.raporYok };
      raporSonucGoster();
      ciz();
    } finally {
      $('raporKontrol').disabled = false;
    }
  }

  // Rapor kontrol sonucunu gösterir. Etken maddesi bilinmeyen ilacın yanında giriş kutusu açılır.
  function raporSonucGoster() {
    const m = st.raporMeta;
    if (!m) return;
    const sonuc = R.raporKontrol(st.girenler, m.acilan, { today: st.sonuc.today, ay: 3 });
    // Hastanın hiç raporu yoksa listedeki her ilaç için uyarı
    if (m.raporYok) {
      for (const x of sonuc) {
        x.durum = 'raporYok';
        x.uyari = true;
        x.not = x.raporlu
          ? 'Raporu yok. Hastanın Medula\'da hiç raporu yok, ama ilaç listede raporlu görünüyor. Kontrol edin.'
          : 'Raporu yok. Hastanın Medula\'da hiç raporu yok.';
      }
    }
    st.rapor = sonuc;
    kodlariOgren(sonuc);
    const okunamayan = m.acilan.filter(x => x.okunamadi).length;
    const uyariSay = sonuc.filter(x => x.uyari).length;
    if (m.raporYok) raporDurumu(`Hastanın Medula'da hiç raporu yok. Listedeki ${sonuc.length} ilacın raporu yok.`, 'hata');
    else raporDurumu(m.bilgi || (uyariSay ? `${uyariSay} ilaç için dikkat notu var.` : 'Rapor kontrolü tamam. Raporu biten veya 3 aydan kısa sürede bitecek ilaç yok.'), uyariSay ? 'uyari' : 'tamam');
    $('raporListe').textContent = '';
    sonuc.forEach((x, i) => {
      const it = st.girenler[i];
      const li = el('li', x.uyari ? 'uyari' : (x.durum === 'var' ? 'tamam' : 'soluk'));
      li.append(el('b', null, x.ad));
      let not = x.not;
      if (it && it.etkenElle && x.durum === 'yok' && x.raporlu && m.atlanan.length) not += ' Bazı raporlar açılmadı. "Rapor Kontrol" butonuna yeniden basın.';
      li.append(el('div', null, not));
      if (it && !it.malzeme && !m.raporYok && (x.durum === 'bilinmiyor' || it.etkenElle)) li.append(etkenFormu(it, x.durum === 'bilinmiyor'));
      $('raporListe').append(li);
    });
    const ad = x => (x.takip || x.no || 'Rapor') + (x.bitis ? ' (bitiş ' + x.bitis + ')' : '');
    if (m.raporYok) { $('raporOzet').textContent = 'Medula rapor ekranında rapor bulunamadı.'; return; }
    $('raporOzet').textContent = `${m.acilan.length - okunamayan} rapor okundu` +
      (okunamayan ? `, ${okunamayan} rapor açılamadı` : '') +
      (m.sure != null ? ` (${m.sure} sn)` : '') + '. ' +
      m.acilan.filter(x => !x.okunamadi).map(ad).join(', ') +
      (m.atlanan.length ? `. Gerek olmadığı için açılmayan raporlar: ${m.atlanan.map(ad).join(', ')}.` : '');
  }

  // Kodu olmayan ilacın kodu raporda bulunduysa kaydedilir. Sonraki kontrollerde kod karşılaştırılır.
  async function kodlariOgren(sonuc) {
    const yeni = [];
    sonuc.forEach((x, i) => {
      const it = st.girenler[i];
      if (!x.ogrenilenKod || !it || it.malzeme || elleKodBul(it)) return;
      x.not += ` SGK kodu rapordan öğrenildi ve kaydedildi: ${x.ogrenilenKod}.`;
      yeni.push({ barkod: it.barkod, ad: it.ad, kod: x.ogrenilenKod, kaynak: 'rapor' });
    });
    if (!yeni.length) return;
    for (const v of yeni) st.elleKod = await api.kodKaydet(v);
    for (const x of st.girenler.concat(st.girmeyenler)) kodUygula(x);
    ciz();
    elleEtkenListesi();
  }

  // Raporda aranacak etken maddeyi (veya SGK kodunu) kullanıcı yazar; program kaydeder.
  function etkenFormu(it, bilinmiyor) {
    const kap = el('div', 'etken-gir');
    kap.append(el('label', null, bilinmiyor ? 'Raporda aranacak etken madde veya SGK kodu:' : 'Elle yazılan etken madde (değiştirebilirsiniz):'));
    const satir = el('div', 'etken-gir-satir');
    const inp = el('input');
    inp.placeholder = 'ör. METOPROLOL veya SGKFDX';
    inp.value = it.etkenElle ? it.etken : '';
    inp.spellcheck = false;
    const b = el('button', 'ana-buton', 'Kaydet');
    b.type = 'button';
    const kaydet = async () => {
      const v = inp.value.trim();
      if (!v) { inp.focus(); return; }
      st.elleEtken = await api.etkenKaydet({ barkod: it.barkod, ad: it.ad, etken: v });
      for (const x of st.girenler.concat(st.girmeyenler)) {
        if (!x.malzeme && elleEtkenBul(x)) { x.etken = elleEtkenBul(x).etken; x.etkenElle = true; }
      }
      raporSonucGoster();
      ciz();
      elleEtkenListesi();
    };
    b.onclick = kaydet;
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') kaydet(); });
    satir.append(inp, b);
    kap.append(satir);
    return kap;
  }

  // İlacın altında SGK etken madde kodu satırı. Kod yoksa kodu yazma alanı açık gelir.
  function kodSatiri(it) {
    const kodlar = R.ilacKodlari(it);
    if (!kodlar.length) return kodFormu(it);
    const kap = el('div', 'kod-satir');
    kap.append(el('span', null, 'SGK kodu: '), el('b', null, kodlar.join(' / ')));
    if (it.kodElle) kap.append(el('span', 'soluk', it.kodKaynak === 'rapor' ? ' (rapordan öğrenildi)' : it.kodKaynak === 'medula' ? ' (Medula\'dan alındı)' : ' (elle yazıldı)'));
    // Kalem ikonu: her ilaçta (veritabanı kodu dahil) kodu elle düzeltmek için
    const b = el('button', 'kod-duzenle');
    b.type = 'button';
    b.title = 'SGK kodunu düzelt';
    b.setAttribute('aria-label', 'SGK kodunu düzelt');
    b.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.4 2.6a1.5 1.5 0 0 1 2.1 2.1l-9 9-3 .9.9-3z"/></svg>';
    b.onclick = () => { const f = kodFormu(it, true); kap.replaceWith(f); f.querySelector('input').focus(); };
    kap.append(b);
    return kap;
  }
  function kodFormu(it, duzenle) {
    const kap = el('div', 'kod-gir');
    kap.append(el('span', 'kod-etiket', duzenle ? 'SGK kodu:' : 'SGK kodu bulunamadı:'));
    const inp = el('input', 'kod-girdi');
    inp.placeholder = 'ör. SGKF98';
    inp.maxLength = 40;
    inp.spellcheck = false;
    if (duzenle) inp.value = R.ilacKodlari(it).join(' ');
    const b = el('button', 'kod-btn', 'Kaydet');
    b.type = 'button';
    const hata = el('div', 'kod-hata');
    const yenile = () => {
      for (const x of st.girenler.concat(st.girmeyenler)) kodUygula(x);
      if (st.raporMeta) raporSonucGoster();
      ciz();
      elleEtkenListesi();
    };
    const kaydet = async () => {
      const kodlar = inp.value.toLocaleUpperCase('en').split(/[\s,;\/]+/).filter(Boolean);
      if (!kodlar.length) { inp.focus(); return; }
      if (kodlar.some(k => !/^SGK[A-Z0-9]{3}$/.test(k))) {
        hata.textContent = 'Kod SGK ile başlar ve 6 karakterdir (ör. SGKF98).';
        inp.focus();
        return;
      }
      st.elleKod = await api.kodKaydet({ barkod: it.barkod, ad: it.ad, kod: kodlar.join(' ') });
      yenile();
    };
    b.onclick = kaydet;
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') kaydet();
      if (e.key === 'Escape' && duzenle) ciz();
    });
    inp.addEventListener('input', () => { hata.textContent = ''; });
    kap.append(inp, b);
    if (duzenle) {
      // Sil yalnız elle/rapordan kayıtlı kod varsa: veritabanı koduna geri döndürür
      if (it.kodElle) {
        const sil = el('button', 'kod-btn', 'Sil');
        sil.type = 'button';
        sil.title = 'Elle yazılan kodu sil, veritabanı koduna dön';
        sil.onclick = async () => { st.elleKod = await api.kodSil(it.ad); yenile(); };
        kap.append(sil);
      }
      const vaz = el('button', 'kod-btn', 'Vazgeç');
      vaz.type = 'button';
      vaz.onclick = () => ciz();
      kap.append(vaz);
    }
    kap.append(hata);
    return kap;
  }

  // Ayarlar: kayıtlı elle etken maddeler ve SGK kodları
  function elleEtkenListesi() {
    const ul = $('elleEtkenListe');
    if (!ul) return;
    ul.textContent = '';
    const gorulen = new Set();
    for (const v of Object.values(st.elleEtken || {})) {
      const k = R.norm(v.ad);
      if (gorulen.has(k)) continue;
      gorulen.add(k);
      const li = el('li');
      li.append(el('span', null, `${v.ad}: `), el('b', null, v.etken));
      const b = el('button', 'sil', '×');
      b.type = 'button'; b.title = 'Sil';
      b.onclick = async () => {
        st.elleEtken = await api.etkenSil(v.ad);
        elleEtkenListesi();
        if (st.sonTablo) hesapla();
      };
      li.append(b);
      ul.append(li);
    }
    const gorulenKod = new Set();
    for (const v of Object.values(st.elleKod || {})) {
      const k = R.norm(v.ad);
      if (gorulenKod.has(k)) continue;
      gorulenKod.add(k);
      const li = el('li');
      li.append(el('span', null, `${v.ad}: `), el('b', null, v.kod + (v.kaynak === 'rapor' ? ' (SGK kodu, rapordan)' : v.kaynak === 'medula' ? ' (SGK kodu, Medula\'dan)' : ' (SGK kodu)')));
      const b = el('button', 'sil', '×');
      b.type = 'button'; b.title = 'Sil';
      b.onclick = async () => {
        st.elleKod = await api.kodSil(v.ad);
        for (const x of st.girenler.concat(st.girmeyenler)) kodUygula(x);
        elleEtkenListesi();
        if (st.sonuc) ciz();
      };
      li.append(b);
      ul.append(li);
    }
    if (!gorulen.size && !gorulenKod.size) ul.append(el('li', 'soluk', 'Kayıt yok.'));
  }

  // Ayarlar: SGK kodu olmayan ilaçların kodunu Medula'dan alma
  async function kodlarSayiGoster() {
    const n = await api.kodlarSayi();
    $('kodlarSayi').textContent = n.toplam ? `SGK listesinde kodu olmayan ${n.toplam - n.cok} ilaç ve birden çok kodu olan ${n.cok} ilaç var.` : 'SGK listesindeki her ilacın tek bir kodu var.';
    $('kodlarAl').disabled = !n.toplam;
  }
  function kodlarDurumu(m, tur) { $('kodlarDurum').textContent = m; $('kodlarDurum').className = 'durum ' + (tur || ''); }
  api.onKodlarDurum(m => kodlarDurumu(m));
  $('kodlarDur').onclick = () => { $('kodlarDur').disabled = true; api.kodlarDur(); };
  $('kodlarKopyala').onclick = async () => {
    const n = await api.kodlarKopyala();
    kodlarDurumu(n ? `${n} ilacın kodu panoya kopyalandı.` : 'Medula\'dan alınmış kod yok.', n ? 'tamam' : 'uyari');
  };
  $('kodlarAl').onclick = async () => {
    // Kod alınırken Medula'yı kullanan butonlar kapalı kalır
    const kapat = ['listele', 'yapistir', 'raporKontrol', 'kodlarAl', 'medulaYenile', 'medulaAcKapat'].map($).filter(b => !b.disabled);
    kapat.forEach(b => { b.disabled = true; });
    $('kodlarDur').disabled = false;
    $('kodlarDur').classList.remove('gizli');
    kodlarDurumu('Başlıyor...');
    let s;
    try { s = await api.kodlarAl(); } finally {
      kapat.forEach(b => { b.disabled = false; });
      $('kodlarDur').classList.add('gizli');
    }
    st.elleKod = await api.kodOku();
    for (const x of st.girenler.concat(st.girmeyenler)) kodUygula(x);
    elleEtkenListesi();
    if (st.sonuc) ciz();
    await kodlarSayiGoster();
    if (s.hata) { kodlarDurumu(s.hata, 'hata'); return; }
    const p = [`${s.toplam} ilaçtan ${s.bakilan} tanesine bakıldı, ${s.bulundu} kod kaydedildi.`];
    if (s.cokKod.length) p.push(`Medula ekranında birden çok kod okunan, kaydedilmeyen (${s.cokKod.length}): ${s.cokKod.join(', ')}.`);
    if (s.kodYok.length) p.push(`Medula'da kodu olmayan (${s.kodYok.length}): ${s.kodYok.join(', ')}.`);
    if (s.bulunamadi.length) p.push(`Bulunamayan (${s.bulunamadi.length}): ${s.bulunamadi.join(', ')}.`);
    if (s.durdu) p.unshift(s.durdu + ' Program durdu. Ayarlar > İleri düzey > "Tanı bilgisini kopyala" ile bilgiyi geliştiriciye gönderin.');
    else if (s.iptal) p.unshift('Durduruldu.');
    kodlarDurumu(p.join(' '), s.durdu ? 'hata' : 'tamam');
  };

  $('raporKontrol').onclick = raporKontrol;
  api.onMedulaBilgi(m => durum(m, 'uyari'));
  api.onRaporDurum(m => raporDurumu(m));

  // ---------- Olaylar ----------
  // "Listele": kutuya elle yazılan numarayı veya adı listeler, panoyu kullanmaz
  $('listele').onclick = () => listele();
  $('oku').onclick = () => acikListeyiOku();
  $('tc').addEventListener('keydown', e => { if (e.key === 'Enter') listele(); });
  $('tc').addEventListener('paste', () => setTimeout(() => {
    const m = $('tc').value.match(/\d{11}/);
    if (m) $('tc').value = m[0];
  }, 0));
  $('yapistir').onclick = async () => listele(await api.panoOku());
  $('hasta').oninput = cikti;
  $('listeNotu').oninput = cikti;

  $('kopyala').onclick = async () => {
    if (!$('veresiye').checked) { durum('Kopyalamak için önce "Veresiyeye Bakıldı" kutusunu işaretleyin.', 'uyari'); return; }
    await api.panoYaz($('cikti').textContent);
    durum('Liste panoya kopyalandı.', 'tamam');
  };
  $('belge').onclick = async () => {
    if (!$('veresiye').checked) { durum('Metin belgesini açmak için önce "Veresiyeye Bakıldı" kutusunu işaretleyin.', 'uyari'); return; }
    await api.belgeAc({ baslik: `Metin belgesi - ${st.yazdirVeri.hasta}`, metin: $('cikti').textContent });
  };
  // Kopyala, Metin belgesi ve Yazdır, "Veresiyeye Bakıldı" işaretlenmeden çalışmaz. Her yeni hastada işaret kalkar.
  function veresiyeButonlari() { for (const id of ['kopyala', 'belge', 'yazdir']) $(id).disabled = !$('veresiye').checked; }
  function veresiyeSifirla() { $('veresiye').checked = false; veresiyeButonlari(); }
  let veresiyeOnce = false;
  $('veresiye').addEventListener('mousedown', () => { veresiyeOnce = $('veresiye').checked; });
  $('veresiye').addEventListener('click', () => {
    if (veresiyeOnce) $('veresiye').checked = false; // ikinci tıklamada işaret kalkar
    veresiyeOnce = false;
    veresiyeButonlari();
  });
  veresiyeSifirla();
  $('yazdir').onclick = async () => {
    if (!$('veresiye').checked) { durum('Yazdırmak için önce "Veresiyeye Bakıldı" kutusunu işaretleyin.', 'uyari'); return; }
    const r = await api.yazdir(st.yazdirVeri);
    if (r && r.ok) durum('Liste yazıcıya gönderildi.', 'tamam');
    else if (r && r.hata && !/cancel/i.test(r.hata)) durum('Yazdırılamadı: ' + r.hata, 'hata');
  };

  api.onKisayol(async () => listele(await api.panoOku()));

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
    const metin = JSON.stringify({ tarih: new Date().toISOString(), sayfalar: r.tani, rapor: r.raporTani, gunlukListe: r.gunluk, ilacKodu: r.ilacKodu, acilis: r.acilis }, null, 2);
    await api.panoYaz(metin);
    $('ayarDurum').textContent = 'Tanı bilgisi panoya kopyalandı.';
    $('ayarDurum').className = 'durum tamam';
  };

  // Günlük reçete listesi akışını hemen çalıştırır (Medula'ya giriş yapılmış olmalı)
  $('gunlukDene').onclick = async e => {
    e.preventDefault();
    $('ayarDurum').textContent = 'Günlük liste deneniyor...';
    $('ayarDurum').className = 'durum';
    const r = await api.gunlukCalistir();
    $('ayarDurum').textContent = r && r.ok ? 'Günlük liste açıldı. Sonuç Liste sekmesindeki durum satırında yazar.' : 'Günlük liste açılamadı. Durum satırındaki uyarıya bakın, sonra "Tanı bilgisini kopyala" butonuna basın.';
    $('ayarDurum').className = 'durum ' + (r && r.ok ? 'tamam' : 'uyari');
  };

  $('sifreGoster').onclick = () => {
    const i = document.querySelector('[data-ayar=sifre]');
    i.type = i.type === 'password' ? 'text' : 'password';
    $('sifreGoster').textContent = i.type === 'password' ? 'Göster' : 'Gizle';
  };

  async function kaynakGoster() {
    const k = await api.ilacKaynak();
    $('ilacKaynak').textContent = k.kayit
      ? `${k.titck}; ${k.sgk}. Toplam ${k.kayit} ilaç.`
      : 'İlaç veritabanı yüklenemedi.';
  }

  async function rehberSayiGoster() {
    const sayi = await api.rehberSayi();
    const { dosya, hata } = await api.rehberKonum();
    $('rehberSayi').textContent = `Rehberde ${sayi} hasta var.`;
    $('rehberKonum').textContent = hata
      ? `Hasta dosyası güncellenemedi: ${dosya} (${hata}). Rehber yalnız bu bilgisayarda kayıtlı. Programı yazma izni olan bir klasöre taşıyın, ör. Belgeler.`
      : dosya && sayi ? `Hasta dosyası: ${dosya}` : '';
    $('rehberKonum').className = hata ? 'durum hata' : 'ipucu';
  }
  function rehberSonuc(r) {
    if (!r) return;
    if (r.hata) { $('rehberDurum').textContent = r.hata; $('rehberDurum').className = 'durum hata'; return; }
    $('rehberDurum').textContent = `${r.eklendi} hasta eklendi, ${r.guncellendi} hasta güncellendi, ${r.ayni} hasta zaten vardı.` +
      (r.eklendi + r.guncellendi + r.ayni === 0 ? ' Satırlarda geçerli T.C. ve ad bulunamadı.' : '');
    $('rehberDurum').className = 'durum ' + (r.eklendi + r.guncellendi + r.ayni ? 'tamam' : 'uyari');
    rehberSayiGoster();
    kaynakGoster();
  }
  $('rehberAktar').onclick = async () => {
    rehberSonuc(await api.rehberIceAktar($('rehberMetin').value));
    $('rehberMetin').value = '';
  };
  $('rehberDosya').onclick = async () => rehberSonuc(await api.rehberDosya());
  $('rehberYedekAl').onclick = async () => {
    const r = await api.rehberYedekAl($('yedekParola').value);
    if (!r) return;
    if (!r.hata) $('yedekParola').value = '';
    $('rehberDurum').textContent = r.hata || `${r.adet} hasta yedeklendi: ${r.dosya}`;
    $('rehberDurum').className = 'durum ' + (r.hata ? 'hata' : 'tamam');
  };
  $('rehberYedekYukle').onclick = async () => {
    const r = await api.rehberYedekYukle($('yedekParola').value);
    if (r && !r.hata) $('yedekParola').value = '';
    rehberSonuc(r);
  };
  $('rehberSil').onclick = async () => {
    if (!confirm('Hasta rehberindeki tüm kayıtlar ve programın yanındaki hasta dosyası silinsin mi? (TEBEOS etkilenmez)')) return;
    await api.rehberSil();
    const { dosya, hata } = await api.rehberKonum();
    $('rehberDurum').textContent = hata ? `Rehber bu bilgisayardan silindi, ama hasta dosyası silinemedi. Dosyayı elle silin: ${dosya}` : 'Rehber silindi.';
    $('rehberDurum').className = 'durum ' + (hata ? 'hata' : 'tamam');
    rehberSayiGoster();
    kaynakGoster();
  };

  // ---------- Başlangıç ----------
  (async () => {
    st.ayarlar = await api.ayarlarOku();
    st.elleEtken = await api.etkenOku();
    st.elleKod = await api.kodOku();
    elleEtkenListesi();
    kodlarSayiGoster();
    ayarlariDoldur();
    rehberSayiGoster();
    kaynakGoster();
    $('tc').focus();
  })();
})();
