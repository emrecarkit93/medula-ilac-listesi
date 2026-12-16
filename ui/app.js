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
    kayitYolu: '',
    sonTc: '',
    elle: []          // arama ile elle eklenen ilaçlar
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
  $('kucult').onclick = () => api.yakinlik('eksi');
  $('buyut').onclick = () => api.yakinlik('arti');
  $('sigdir').onclick = () => api.yakinlik('sigdir');
  api.onYakinlik(v => {
    $('yakinlikYuzde').textContent = '%' + v.yuzde;
    $('sigdir').classList.toggle('aktif', v.otomatik);
    $('sigdir').title = v.otomatik ? 'Otomatik sığdırma açık' : 'Medula sayfasını pencereye sığdır';
  });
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

  function butonlar(acik) { ['listele', 'oku', 'yapistir'].forEach(id => $(id).disabled = !acik); }

  function isle(r) {
    st.sonTani = r.tani;
    st.sonTablo = r.table;
    st.elle = [];
    $('hasta').value = R.trUpper(r.hasta || '');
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
  function onerileriGoster(liste, q) {
    const kutu = $('oneriler');
    kutu.textContent = '';
    if (!liste.length) {
      kutu.append(el('div', 'oneri-yok', `"${q}" rehberde bulunamadı.`));
    }
    for (const h of liste) {
      const b = el('button', 'oneri');
      b.type = 'button';
      b.append(el('span', null, h.ad), el('span', 'oneri-tc', maskele(h.tc)));
      b.onclick = () => { $('tc').value = h.tc; onerileriGizle(); listele(h.tc); };
      kutu.append(b);
    }
    kutu.classList.remove('gizli');
  }
  let aramaZaman = null;
  $('tc').addEventListener('input', () => {
    clearTimeout(aramaZaman);
    const q = $('tc').value.trim();
    if (!harfVar(q) || q.length < 2) { onerileriGizle(); return; }
    aramaZaman = setTimeout(async () => onerileriGoster(await api.rehberAra(q), q), 150);
  });
  $('tc').addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { const ilk = $('oneriler').querySelector('.oneri'); if (ilk) { e.preventDefault(); ilk.focus(); } }
    if (e.key === 'Escape') onerileriGizle();
  });
  $('oneriler').addEventListener('keydown', e => {
    const a = document.activeElement;
    if (e.key === 'ArrowDown' && a.nextElementSibling) { e.preventDefault(); a.nextElementSibling.focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); (a.previousElementSibling || $('tc')).focus(); }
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
    }
    const res = R.evaluate(drugs, { settings: st.ayarlar, mode: mod() });
    st.sonuc = res;
    st.rapor = null;
    $('raporSonuc').classList.add('gizli');
    st.girenler = res.included.concat(st.elle);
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
      if (it.etken) ad.append(el('div', 'etken', it.etken + (it.atc ? ' · ' + it.atc : '')));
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
      b.onclick = () => {
        st.girenler.splice(i, 1);
        if (it.elle) { st.elle = st.elle.filter(x => x !== it); ciz(); return; }
        it.neden = 'Elle çıkarıldı'; st.girmeyenler.unshift(it); ciz();
      };
      sil.append(b);
      if (it.elle && it.kategori !== 'asi') {
        // Elle eklenen ilaç: Medula'daki gibi Adet / Periyot / Doz alanları
        tr.classList.add('elle-ust');
        const dozYazi = el('td', 'nowrap', it.doz ? it.doz.etiket : '?');
        const kutuYazi = el('td', 'nowrap kutu-yazi', it.kutu == null ? '?' : String(it.kutu));
        tr.append(dozYazi, kutuYazi, sil);
        tb.append(tr);
        tb.append(dozSatiri(it, dozYazi, kutuYazi));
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
      b.onclick = () => { st.girmeyenler.splice(i, 1); it.neden = null; it.eklendi = true; st.girenler.push(it); ciz(); };
      td.append(b);
      tr.append(td);
      ex.append(tr);
    });
    $('disAdet').textContent = st.girmeyenler.length;
    cikti();
  }

  // Uyarıları yenilemek için yeniden çizer; odaktaki doz alanı korunur (Tab ile geçişte).
  function cizOdakli() {
    setTimeout(() => {
      const ak = document.activeElement;
      const sinif = ak && ak.classList && ak.classList.contains('mdoz') ? [...ak.classList].find(c => c !== 'mdoz' && c !== 'bos') : null;
      const satirlar = () => [...$('girenler').querySelectorAll('tr.doz-satir')];
      const sira = sinif ? satirlar().indexOf(ak.closest('tr.doz-satir')) : -1;
      ciz();
      const hedef = sira >= 0 && satirlar()[sira] && satirlar()[sira].querySelector('.mdoz.' + sinif);
      if (hedef) { hedef.focus(); if (hedef.select) hedef.select(); }
    }, 0);
  }

  // Medula "Adet / Periyot / Doz" alanları: [adet] / [periyot] [Günde▼] / [a] x [b]
  function dozSatiri(it, dozYazi, kutuYazi) {
    const f = it.dozForm || (it.dozForm = { periyot: '1', birim: 'Günde', a: '', b: '1' });
    const tr = el('tr', 'doz-satir');
    const td = el('td');
    td.colSpan = 5;
    const sayi = (cls, deger, baslik, ondalik) => {
      const i = el('input', 'mdoz ' + cls);
      i.type = 'text'; i.inputMode = ondalik ? 'decimal' : 'numeric';
      i.value = deger; i.title = baslik;
      return i;
    };
    const adet = sayi('adet', it.kutu == null ? '' : String(it.kutu), 'Adet (kutu sayısı)');
    const periyot = sayi('periyot', f.periyot, 'Periyot');
    const birim = el('select', 'mdoz birim');
    for (const b of ['Günde', 'Haftada', 'Ayda', 'Yılda']) { const o = el('option', null, b); o.value = b; birim.append(o); }
    birim.value = f.birim; birim.title = 'Periyot birimi';
    const a = sayi('doz-a', f.a, 'Doz: kaç kez', true);
    a.dataset.elle = String(st.elle.indexOf(it));
    const bb = sayi('doz-b', f.b, 'Doz: kaç adet', true);
    const goster = () => {
      dozYazi.textContent = it.doz ? it.doz.etiket : '?';
      kutuYazi.textContent = it.kutu == null ? '?' : String(it.kutu);
      adet.classList.toggle('bos', it.kutu == null);
      a.classList.toggle('bos', !it.doz);
      cikti();
    };
    const dozDegisti = () => {
      Object.assign(f, { periyot: periyot.value.trim(), birim: birim.value, a: a.value.trim(), b: bb.value.trim() });
      const n = parseFloat(f.a.replace(',', '.'));
      const m = parseFloat((f.b || '1').replace(',', '.'));
      const p = parseInt(f.periyot, 10) > 0 ? parseInt(f.periyot, 10) : 1;
      R.elleDoz(it, n > 0 ? `${f.a} x ${m > 0 ? f.b || '1' : '1'}` : '', st.ayarlar, `${p} ${f.birim}`);
      adet.value = it.kutu == null ? '' : String(it.kutu);
      goster();
    };
    [periyot, a, bb].forEach(i => { i.oninput = dozDegisti; i.onchange = cizOdakli; });
    birim.onchange = () => { dozDegisti(); cizOdakli(); };
    adet.oninput = () => { const v = parseInt(adet.value, 10); it.kutu = v > 0 ? v : null; goster(); };
    const ayrac = t => el('span', 'mdoz-ayrac', t);
    const kutu = el('div', 'mdoz-alan');
    kutu.append(el('span', 'mdoz-baslik', 'Adet / Periyot / Doz'), adet, ayrac('/'), periyot, birim, ayrac('/'), a, ayrac('x'), bb);
    td.append(kutu);
    tr.append(td);
    adet.classList.toggle('bos', it.kutu == null);
    a.classList.toggle('bos', !it.doz);
    return tr;
  }

  function cikti() {
    if (!st.sonuc) return;
    $('cikti').textContent = R.formatList($('hasta').value, st.sonuc.today, st.girenler, st.ayarlar);
    $('kayitYolu').textContent = '';
    $('klasor').classList.add('gizli');
  }

  // ---------- İlaç ekle (arama) ----------
  const ayniIlac = (a, b) => (a.barkod && b.barkod && a.barkod === b.barkod) || R.norm(a.ad) === R.norm(b.ad);
  function ilacSonucGizle() { $('ilacSonuc').classList.add('gizli'); $('ilacSonuc').textContent = ''; }

  function elleEkle(x) {
    const d = { ad: x.ad, barkod: x.barkod, atc: x.atc || '', malzeme: x.malzeme || null, sgk: x.sgk, pasif: x.pasif };
    if (d.malzeme) d.etken = `${R.MALZEME[d.malzeme].ad} · ${R.MALZEME[d.malzeme].kod}`;
    else d.etken = R.etkenKisa(x.etken, x.atc);
    const it = R.elleIlac(d, { settings: st.ayarlar });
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
        st.girmeyenler = st.girmeyenler.filter(x => x !== it);
        it.neden = null; it.eklendi = true; st.girenler.push(it);
        $('ilacAra').value = ''; ilacSonucGizle(); ciz();
        durum(`${it.ad} listeye eklendi.`, 'tamam');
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
        durum(`${it.ad} listeye eklendi. Dozu yazın.`, 'tamam');
        const di = document.querySelector(`input.doz-a[data-elle="${st.elle.indexOf(it)}"]`);
        if (di) di.focus();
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
  async function raporKontrol() {
    const tc = st.sonTc || (tcTemizle($('tc').value).length === 11 ? tcTemizle($('tc').value) : '');
    $('raporSonuc').classList.remove('gizli');
    $('raporListe').textContent = '';
    $('raporOzet').textContent = '';
    const rd = (m, c) => { $('raporDurum').textContent = m; $('raporDurum').className = 'durum ' + (c || ''); };
    if (!tc) { rd('Önce hastanın T.C. numarası ile listeyi yapın.', 'hata'); return; }
    if (!st.girenler || !st.girenler.length) { rd('Listede ilaç yok.', 'uyari'); return; }
    $('raporKontrol').disabled = true;
    rd('Rapor kontrolü başladı...');
    try {
      const r = await api.raporKontrol({ tc, ilaclar: st.girenler.map(x => ({ ad: x.ad, etken: x.etken, raporlu: x.raporlu, malzeme: x.malzeme })) });
      if (!r.ok) { rd(r.hata, 'hata'); return; }
      const acilan = r.raporlar.filter(x => !x.atlandi);
      const sonuc = R.raporKontrol(st.girenler, acilan, { today: st.sonuc.today, ay: 3 });
      st.rapor = sonuc;
      const okunamayan = r.raporlar.filter(x => x.okunamadi).length;
      const atlanan = r.raporlar.filter(x => x.atlandi);
      const uyariSay = sonuc.filter(x => x.uyari).length;
      rd(r.bilgi || (uyariSay ? `${uyariSay} ilaç için dikkat notu var.` : 'Rapor kontrolü tamam. Raporu biten veya 3 aydan kısa sürede bitecek ilaç yok.'), uyariSay ? 'uyari' : 'tamam');
      for (const x of sonuc) {
        const li = el('li', x.uyari ? 'uyari' : (x.durum === 'var' ? 'tamam' : 'soluk'));
        li.append(el('b', null, x.ad));
        li.append(el('div', null, x.not));
        $('raporListe').append(li);
      }
      const ad = x => (x.takip || x.no || 'Rapor') + (x.bitis ? ' (bitiş ' + x.bitis + ')' : '');
      $('raporOzet').textContent = `${acilan.length - okunamayan} rapor okundu` +
        (okunamayan ? `, ${okunamayan} rapor açılamadı` : '') +
        (r.sure != null ? ` (${r.sure} sn)` : '') + '. ' +
        acilan.filter(x => !x.okunamadi).map(ad).join(', ') +
        (atlanan.length ? `. Gerek olmadığı için açılmayan raporlar: ${atlanan.map(ad).join(', ')}.` : '');
      ciz();
    } finally {
      $('raporKontrol').disabled = false;
    }
  }
  $('raporKontrol').onclick = raporKontrol;
  api.onMedulaBilgi(m => durum(m, 'uyari'));
  api.onRaporDurum(m => { $('raporDurum').textContent = m; $('raporDurum').className = 'durum'; });

  // ---------- Olaylar ----------
  $('listele').onclick = () => listele();
  $('oku').onclick = () => acikListeyiOku();
  $('tc').addEventListener('keydown', e => { if (e.key === 'Enter') listele(); });
  $('tc').addEventListener('paste', () => setTimeout(() => {
    const m = $('tc').value.match(/\d{11}/);
    if (m) $('tc').value = m[0];
  }, 0));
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
  $('yazdir').onclick = async () => {
    const r = await api.yazdir($('cikti').textContent);
    if (r && r.ok) durum('Liste yazıcıya gönderildi.', 'tamam');
    else if (r && r.hata && !/cancel/i.test(r.hata)) durum('Yazdırılamadı: ' + r.hata, 'hata');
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
    const metin = JSON.stringify({ tarih: new Date().toISOString(), sayfalar: r.tani, rapor: r.raporTani }, null, 2);
    await api.panoYaz(metin);
    $('ayarDurum').textContent = 'Tanı bilgisi panoya kopyalandı.';
    $('ayarDurum').className = 'durum tamam';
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
    $('rehberSayi').textContent = `Rehberde ${await api.rehberSayi()} hasta var.`;
  }
  function rehberSonuc(r) {
    if (!r) return;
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
  $('rehberSil').onclick = async () => {
    if (!confirm('Hasta rehberindeki tüm kayıtlar silinsin mi? (TEBEOS etkilenmez)')) return;
    await api.rehberSil();
    $('rehberDurum').textContent = 'Rehber silindi.';
    $('rehberDurum').className = 'durum tamam';
    rehberSayiGoster();
    kaynakGoster();
  };

  // ---------- Başlangıç ----------
  (async () => {
    st.ayarlar = await api.ayarlarOku();
    ayarlariDoldur();
    $('adres').value = await api.adres();
    rehberSayiGoster();
    kaynakGoster();
    $('tc').focus();
  })();
})();
