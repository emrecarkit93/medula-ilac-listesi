// Medula sayfasının içinde (her çerçevede) çalışan fonksiyonlar.
// Her fonksiyon kendi içinde tamdır: program onları metne çevirip sayfaya gönderir.
(function (root) {
  'use strict';

  // T.C. numarasını "Reçete Sahibi T.C." alanına yazar ve "İlaç" (veya cfg.buton, ör. "RAPOR") butonuna basar.
  function pageFill(tc, cfg) {
    cfg = cfg || {};
    const TR = { 'İ': 'I', 'ı': 'I', 'i': 'I', 'Ş': 'S', 'ş': 'S', 'Ğ': 'G', 'ğ': 'G', 'Ü': 'U', 'ü': 'U', 'Ö': 'O', 'ö': 'O', 'Ç': 'C', 'ç': 'C' };
    const norm = s => String(s || '').replace(/[İıiŞşĞğÜüÖöÇç]/g, c => TR[c]).toUpperCase().replace(/\s+/g, ' ').trim();
    const visible = el => {
      const r = el.getBoundingClientRect();
      const st = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none';
    };
    const TEXT_INPUT = 'input:not([type]),input[type=text],input[type=number],input[type=tel],input[type=search]';
    const after = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

    function inputNear(lab) {
      if (lab.tagName === 'LABEL' && lab.htmlFor) {
        const el = document.getElementById(lab.htmlFor);
        if (el && el.matches(TEXT_INPUT)) return el;
      }
      const tr = lab.closest('tr');
      if (tr) {
        const list = [...tr.querySelectorAll(TEXT_INPUT)].filter(visible);
        const next = list.find(i => after(lab, i));
        if (next || list[0]) return next || list[0];
      }
      return [...document.querySelectorAll(TEXT_INPUT)].filter(visible).find(i => after(lab, i)) || null;
    }

    let input = null;
    if (cfg.tcSecici) input = document.querySelector(cfg.tcSecici);
    if (!input) {
      const labels = [...document.querySelectorAll('td,th,label,span,div,b,strong,font,p,legend')]
        .filter(el => {
          const t = norm(el.textContent);
          return t.length < 60 && /RECETE SAHIBI T\.? ?C/.test(t);
        })
        .sort((a, b) => a.textContent.length - b.textContent.length);
      for (const lab of labels) { input = inputNear(lab); if (input) break; }
    }
    if (!input) return { ok: false };

    // "İlaç" butonu: tam metni İLAÇ olan, tercihen T.C. alanının üstündeki en yakın buton.
    const hedef = cfg.buton || 'ILAC';
    let btn = null;
    const secici = hedef === 'ILAC' ? cfg.ilacSecici : cfg.butonSecici;
    if (secici) btn = document.querySelector(secici);
    if (!btn) {
      const ir = input.getBoundingClientRect();
      const cands = [...document.querySelectorAll('button,input[type=button],input[type=submit],input[type=image],a,[role=button],[onclick]')]
        .filter(visible)
        .filter(el => norm(el.value || el.textContent || el.title || el.alt).replace(/[^A-Z]/g, '') === hedef)
        .map(el => {
          const r = el.getBoundingClientRect();
          const above = r.bottom <= ir.top + 4;
          return { el, above, dy: Math.abs(ir.top - r.bottom), dx: Math.abs((r.left + r.right) / 2 - (ir.left + ir.right) / 2) };
        })
        .sort((a, b) => (b.above - a.above) || (a.dy - b.dy) || (a.dx - b.dx));
      if (cands[0]) btn = cands[0].el;
    }

    input.focus();
    input.value = tc;
    for (const type of ['input', 'change', 'keyup']) input.dispatchEvent(new Event(type, { bubbles: true }));
    input.dispatchEvent(new Event('blur'));

    if (cfg.tikla === false) return { ok: true, buton: false };
    if (btn) setTimeout(() => btn.click(), 250);
    return { ok: true, buton: !!btn };
  }

  // Sayfadaki ilaç tablolarını ve hasta adını okur.
  function pageRead() {
    const TR = { 'İ': 'I', 'ı': 'I', 'i': 'I', 'Ş': 'S', 'ş': 'S', 'Ğ': 'G', 'ğ': 'G', 'Ü': 'U', 'ü': 'U', 'Ö': 'O', 'ö': 'O', 'Ç': 'C', 'ç': 'C' };
    const norm = s => String(s || '').replace(/[İıiŞşĞğÜüÖöÇç]/g, c => TR[c]).toUpperCase().replace(/\s+/g, ' ').trim();
    const clean = s => String(s || '').replace(/\s+/g, ' ').trim();

    function cellText(el) {
      const parts = [];
      const t = clean(el.innerText !== undefined ? el.innerText : el.textContent);
      if (t) parts.push(t);
      el.querySelectorAll('input,select,textarea').forEach(i => {
        if (i.type === 'checkbox' || i.type === 'radio') parts.push(i.checked ? 'EVET' : '');
        else if (i.type !== 'hidden' && i.type !== 'button' && i.type !== 'submit' && i.value) parts.push(i.value);
      });
      el.querySelectorAll('img[alt],img[title]').forEach(img => parts.push(img.alt || img.title));
      return clean(parts.filter(Boolean).join(' '));
    }

    const tables = [];
    const all = [...document.querySelectorAll('table')];
    for (const table of all) {
      const rows = [...table.rows];
      let hi = -1;
      for (let i = 0; i < Math.min(3, rows.length); i++) {
        const t = norm(rows[i].textContent);
        if (/VERILEBIL/.test(t) && /(ILAC|URUN)/.test(t) && rows[i].cells.length >= 3 && !rows[i].querySelector('table')) { hi = i; break; }
      }
      if (hi < 0) continue;
      const own = r => [...r.cells].filter(c => !c.classList.contains('mil-ek'));
      const headers = own(rows[hi]).map(c => clean(c.innerText !== undefined ? c.innerText : c.textContent));
      const take = list => list
        .filter(r => !r.querySelector('table'))
        .map(r => own(r).map(cellText))
        .filter(c => c.length >= Math.max(2, headers.length / 2) && c.some(Boolean));
      let data = take(rows.slice(hi + 1));
      // Başlık ve veri ayrı tablolardaysa sonraki uygun tabloyu kullan.
      if (!data.length) {
        const next = all.find(t2 => t2 !== table && (table.compareDocumentPosition(t2) & Node.DOCUMENT_POSITION_FOLLOWING) &&
          t2.rows.length && t2.rows[0].cells.length === headers.length);
        if (next) data = take([...next.rows]);
      }
      tables.push({ headers, rows: data });
    }

    // Hasta adı
    let hasta = '';
    const nameRx = /^(HASTA )?(ADI? ?\/? ?SOYADI?|HASTA ADI)\s*:?\s*(.*)$/;
    const labs = [...document.querySelectorAll('td,th,label,span,b,strong,div,font')]
      .filter(el => { const t = norm(el.textContent); return t.length < 60 && nameRx.test(t); })
      .sort((a, b) => a.textContent.length - b.textContent.length);
    for (const lab of labs) {
      let v = '';
      const inline = clean(lab.textContent).match(/:\s*(.+)$/);
      if (inline) v = inline[1];
      // Etiketten sonraki ilk dolu hücre (yalnız ":" olan hücreler atlanır)
      for (let sib = (lab.closest('td,th') || lab).nextElementSibling; !v && sib; sib = sib.nextElementSibling) {
        v = cellText(sib).replace(/^[:\s]+/, '');
      }
      if (v && !/\d{5}/.test(v) && v.length < 60) { hasta = v; break; }
    }

    let h = 0;
    const sig = JSON.stringify(tables);
    for (let i = 0; i < sig.length; i++) h = (h * 31 + sig.charCodeAt(i)) | 0;

    // Tanı bilgisi (T.C. numaraları gizlenir)
    const mask = s => String(s).replace(/\d{11}/g, '***********');
    const tani = {
      adres: location.origin + location.pathname,
      tcEtiketi: [...document.querySelectorAll('td,th,label,span,div')].some(el => /RECETE SAHIBI T/.test(norm(el.textContent)) && el.textContent.length < 60),
      ilacButonlari: [...document.querySelectorAll('button,input[type=button],input[type=submit],a')]
        .filter(el => norm(el.value || el.textContent).replace(/[^A-Z]/g, '') === 'ILAC')
        .map(el => el.outerHTML.slice(0, 200)),
      butonlar: [...document.querySelectorAll('button,input[type=button],input[type=submit],input[type=image],a')]
        .map(el => clean(el.value || el.textContent || el.title || el.alt)).filter(t => t && t.length < 40).slice(0, 60),
      tablolar: all.slice(0, 40).map(t => mask(clean(t.rows[0] ? t.rows[0].textContent : '').slice(0, 160))).filter(Boolean),
      ilacTablolari: tables.map(t => ({ basliklar: t.headers, ornek: t.rows.slice(0, 3).map(r => r.map(mask)) }))
    };

    // Sayfadaki gizli T.C. (ör. "63307322****"): ilk 8 hane
    let tcOnEk = '';
    const tm = (document.body ? document.body.innerText : '').match(/(\d{6,10})\s?\*{2,5}/);
    if (tm) tcOnEk = tm[1];

    return { tables, hasta, tcOnEk, imza: h, tani };
  }


  // Medula ilaç tablosuna "Raporlu Reçete Giriş Tarihi" sütununu ekler
  // (raporlu ilaçlarda verilebileceği tarihin gunOnce gün öncesi).
  function pageEkSutun(gunOnce) {
    const TR = { 'İ': 'I', 'ı': 'I', 'i': 'I', 'Ş': 'S', 'ş': 'S', 'Ğ': 'G', 'ğ': 'G', 'Ü': 'U', 'ü': 'U', 'Ö': 'O', 'ö': 'O', 'Ç': 'C', 'ç': 'C' };
    const norm = s => String(s || '').replace(/[İıiŞşĞğÜüÖöÇç]/g, c => TR[c]).toUpperCase().replace(/\s+/g, ' ').trim();
    const GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
    let eklenen = 0;
    for (const table of document.querySelectorAll('table')) {
      const rows = [...table.rows];
      let hi = -1;
      for (let i = 0; i < Math.min(3, rows.length); i++) {
        const t = norm(rows[i].textContent);
        if (/VERILEBIL/.test(t) && /(ILAC|URUN)/.test(t) && rows[i].cells.length >= 3 && !rows[i].querySelector('table')) { hi = i; break; }
      }
      if (hi < 0 || rows[hi].querySelector('.mil-ek:not(.mil-sec)') || /RAPORLU RECETE GIRIS/.test(norm(rows[hi].textContent))) continue;
      const sec = c => !c.classList.contains('mil-sec');
      const hc = [...rows[hi].cells].filter(sec);
      const vi = hc.findIndex(c => /VERILEBIL/.test(norm(c.textContent)));
      const ri = hc.findIndex(c => /^RAP\b|RAPOR|RAP\. ?TES|RAP\. ?TAK/.test(norm(c.textContent)) && !/GIRIS/.test(norm(c.textContent)));
      if (vi < 0) continue;
      const last = hc[hc.length - 1];
      const th = last.cloneNode(false);
      th.classList.add('mil-ek');
      th.removeAttribute('id');
      th.textContent = 'Raporlu Reçete Giriş Tarihi';
      last.after(th);
      for (const r of rows.slice(hi + 1)) {
        const cells = [...r.cells].filter(sec);
        if (cells.length < Math.max(2, hc.length / 2) || r.querySelector('table')) continue;
        const td = cells[cells.length - 1].cloneNode(false);
        td.classList.add('mil-ek');
        td.removeAttribute('id');
        td.style.fontWeight = 'bold';
        const rapor = ri >= 0 && cells[ri] ? norm(cells[ri].textContent) : '';
        const m = cells[vi] ? cells[vi].textContent.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4})/) : null;
        if (m && rapor && !/^(-+|YOK|HAYIR|0)$/.test(rapor)) {
          const d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1] - gunOnce));
          td.append(`${d.getUTCDate()}/${d.getUTCMonth() + 1}/${d.getUTCFullYear()}`, document.createElement('br'), GUN[d.getUTCDay()]);
        }
        cells[cells.length - 1].after(td);
      }
      eklenen++;
    }
    return eklenen;
  }

  // İlaç tablosunda satırları renklendirir ve her satırın soluna radyo butonu ekler.
  // harita: { [satır anahtarı]: { id, durum: 'gelen' | 'gelmeyen' | '', secili } } veya null (temizle).
  // Satır anahtarı pageRead'in okuduğu hücre metinleridir (aynı yöntemle hesaplanır).
  // Radyo butonuna basılınca console.log ile "__MIL_SECIM__<id>" yazılır; ana süreç bunu panele iletir.
  function pageSecim(harita) {
    const TR = { 'İ': 'I', 'ı': 'I', 'i': 'I', 'Ş': 'S', 'ş': 'S', 'Ğ': 'G', 'ğ': 'G', 'Ü': 'U', 'ü': 'U', 'Ö': 'O', 'ö': 'O', 'Ç': 'C', 'ç': 'C' };
    const norm = s => String(s || '').replace(/[İıiŞşĞğÜüÖöÇç]/g, c => TR[c]).toUpperCase().replace(/\s+/g, ' ').trim();
    const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
    function cellText(el) {
      const parts = [];
      const t = clean(el.innerText !== undefined ? el.innerText : el.textContent);
      if (t) parts.push(t);
      el.querySelectorAll('input,select,textarea').forEach(i => {
        if (i.type === 'checkbox' || i.type === 'radio') parts.push(i.checked ? 'EVET' : '');
        else if (i.type !== 'hidden' && i.type !== 'button' && i.type !== 'submit' && i.value) parts.push(i.value);
      });
      el.querySelectorAll('img[alt],img[title]').forEach(img => parts.push(img.alt || img.title));
      return clean(parts.filter(Boolean).join(' '));
    }
    const RENK = { gelen: '#8ee09c', gelmeyen: '#f59a9a' };
    const own = r => [...r.cells].filter(c => !c.classList.contains('mil-ek'));
    let isaretli = 0;

    const all = [...document.querySelectorAll('table')];
    for (const table of all) {
      const rows = [...table.rows];
      let hi = -1;
      for (let i = 0; i < Math.min(3, rows.length); i++) {
        const t = norm(rows[i].textContent);
        if (/VERILEBIL/.test(t) && /(ILAC|URUN)/.test(t) && rows[i].cells.length >= 3 && !rows[i].querySelector('table')) { hi = i; break; }
      }
      if (hi < 0) continue;
      const hcount = own(rows[hi]).length;
      let veri = rows.slice(hi + 1).filter(r => !r.querySelector('table'));
      const uygun = r => { const c = own(r).map(cellText); return c.length >= Math.max(2, hcount / 2) && c.some(Boolean); };
      if (!veri.some(uygun)) {
        const next = all.find(t2 => t2 !== table && (table.compareDocumentPosition(t2) & Node.DOCUMENT_POSITION_FOLLOWING) &&
          t2.rows.length && t2.rows[0].cells.length === hcount);
        if (next) veri = [...next.rows];
      }

      // Başlığa boş bir sütun ekle (bir kez)
      if (harita && !rows[hi].querySelector('.mil-sec')) {
        const ilk = rows[hi].cells[0];
        const th = ilk.cloneNode(false);
        th.removeAttribute('id');
        th.classList.add('mil-ek', 'mil-sec');
        th.textContent = 'Seç';
        th.style.width = '28px';
        ilk.before(th);
      }
      for (const r of veri) {
        if (!uygun(r)) continue;
        const key = own(r).map(cellText).join('\u0001');
        const bilgi = harita && harita[key];
        let td = r.querySelector('td.mil-sec');
        // Eski renkleri geri al
        if (r.dataset.milRenk) {
          [...r.cells].forEach(c => c.style.removeProperty('background-color'));
          delete r.dataset.milRenk;
        }
        if (!bilgi) { if (td) td.remove(); continue; }
        if (!td) {
          const ilk = r.cells[0];
          td = ilk.cloneNode(false);
          td.removeAttribute('id');
          td.removeAttribute('onclick');
          td.classList.add('mil-ek', 'mil-sec');
          td.style.textAlign = 'center';
          const rb = document.createElement('input');
          rb.type = 'radio';
          rb.style.cssText = 'width:18px;height:18px;cursor:pointer;margin:2px;';
          rb.title = 'Sağ paneldeki listeye ekle veya çıkar';
          rb.addEventListener('click', e => {
            e.stopPropagation();
            rb.checked = rb.dataset.secili === '1';   // durumu panel belirler
            console.log('__MIL_SECIM__' + rb.dataset.id);
          });
          rb.addEventListener('mousedown', e => e.stopPropagation());
          td.addEventListener('click', e => { if (e.target === td) { e.stopPropagation(); rb.click(); } });
          td.append(rb);
          ilk.before(td);
        }
        const rb = td.querySelector('input');
        rb.dataset.id = bilgi.id;
        rb.dataset.secili = bilgi.secili ? '1' : '';
        rb.checked = !!bilgi.secili;
        const renk = RENK[bilgi.durum];
        if (renk) {
          [...r.cells].forEach(c => c.style.setProperty('background-color', renk, 'important'));
          r.dataset.milRenk = '1';
        } else td.style.removeProperty('background-color');
        isaretli++;
      }
      if (!harita) rows[hi].querySelectorAll('.mil-sec').forEach(x => x.remove());
    }
    return isaretli;
  }

  // Giriş sayfasında kullanıcı adı ve şifre alanlarını doldurur (boşsa). Güvenlik kodunu kullanıcı yazar.
  function pageGiris(kullanici, sifre) {
    const visible = el => { const r = el.getBoundingClientRect(); const st = getComputedStyle(el); return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none'; };
    const pw = [...document.querySelectorAll('input[type=password]')].filter(visible)[0];
    if (!pw) return false;
    const set = (el, v) => {
      if (!el || !v || el.value) return;
      el.value = v;
      for (const t of ['input', 'change']) el.dispatchEvent(new Event(t, { bubbles: true }));
    };
    const texts = [...document.querySelectorAll('input:not([type]),input[type=text],input[type=email],input[type=tel],input[type=number]')]
      .filter(visible)
      .filter(i => i.compareDocumentPosition(pw) & Node.DOCUMENT_POSITION_FOLLOWING);
    set(texts[texts.length - 1], kullanici);
    set(pw, sifre);
    // Güvenlik kodu alanı: şifreden sonraki ilk yazı alanı. Kodu kullanıcı yazar.
    const kod = [...document.querySelectorAll('input:not([type]),input[type=text],input[type=tel],input[type=number]')]
      .filter(visible)
      .find(i => pw.compareDocumentPosition(i) & Node.DOCUMENT_POSITION_FOLLOWING);
    let odak = false;
    // Sayfa açılınca alanda kalmış eski güvenlik kodu silinir (her sayfada yeni kod gelir)
    if (kod && !window.__mKodTemiz) {
      window.__mKodTemiz = true;
      if (kod.value && document.activeElement !== kod) {
        kod.value = '';
        kod.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    // KVKK taahhüt kutusu işaretli gelir (sayfa başına bir kez; kullanıcı kaldırırsa yeniden işaretlenmez)
    if (!window.__mKvkk) {
      const TRK = { 'İ': 'I', 'ı': 'I', 'i': 'I', 'Ş': 'S', 'ş': 'S', 'Ğ': 'G', 'ğ': 'G', 'Ü': 'U', 'ü': 'U', 'Ö': 'O', 'ö': 'O', 'Ç': 'C', 'ç': 'C' };
      const buyuk = x => String(x || '').replace(/[İıiŞşĞğÜüÖöÇç]/g, c => TRK[c]).toUpperCase();
      const kvkk = [...document.querySelectorAll('input[type=checkbox]')].filter(visible).find(cb => {
        const yer = cb.closest('label') || cb.closest('tr') || cb.parentElement;
        const etiket = cb.id ? document.querySelector(`label[for="${CSS.escape(cb.id)}"]`) : null;
        return /KVKK|KISISEL VERILERIN/.test(buyuk((yer ? yer.textContent : '') + ' ' + (etiket ? etiket.textContent : '')));
      });
      if (kvkk) {
        window.__mKvkk = true;
        if (!kvkk.checked) kvkk.click();
        if (!kvkk.checked) { kvkk.checked = true; kvkk.dispatchEvent(new Event('change', { bubbles: true })); }
      }
    }
    if (kod) {
      // Kod yazılıp Enter'a basılınca "Giriş Yap" butonuna basılır
      if (!kod.dataset.mGiris) {
        kod.dataset.mGiris = '1';
        kod.addEventListener('keydown', e => {
          if (e.key !== 'Enter' || !kod.value.trim()) return;
          const TR = { 'İ': 'I', 'ı': 'I', 'i': 'I', 'Ş': 'S', 'ş': 'S', 'Ğ': 'G', 'ğ': 'G', 'Ü': 'U', 'ü': 'U', 'Ö': 'O', 'ö': 'O', 'Ç': 'C', 'ç': 'C' };
          const harf = x => String(x || '').replace(/[İıiŞşĞğÜüÖöÇç]/g, c => TR[c]).toUpperCase().replace(/[^A-Z]/g, '');
          const btn = [...document.querySelectorAll('button,input[type=submit],input[type=button],input[type=image],a')]
            .filter(visible)
            .find(b => /^(GIRISYAP|GIRIS|OTURUMAC|LOGIN)$/.test(harf(b.value || b.textContent || b.title || b.alt)));
          if (!btn) return;
          e.preventDefault();
          btn.click();
        });
      }
      // Kullanıcı adı ve şifre doluysa imleç güvenlik kodu alanına gelir (sayfa başına bir kez)
      const bosta = !document.activeElement || document.activeElement === document.body;
      if (!window.__mKodOdak && pw.value && !kod.value && bosta) {
        window.__mKodOdak = true;
        kod.focus();
        odak = true;
      }
    }
    return { giris: true, odak };
  }


  // Medula "Reçete Giriş ekranına yeniden giriş yapınız" uyarısını arar.
  function pageYenidenGiris() {
    const TR = { 'İ': 'I', 'ı': 'I', 'i': 'I', 'Ş': 'S', 'ş': 'S', 'Ğ': 'G', 'ğ': 'G', 'Ü': 'U', 'ü': 'U', 'Ö': 'O', 'ö': 'O', 'Ç': 'C', 'ç': 'C' };
    const t = String(document.body ? document.body.innerText : '').replace(/[İıiŞşĞğÜüÖöÇç]/g, c => TR[c]).toUpperCase().replace(/\s+/g, ' ');
    return /YENIDEN GIRIS YAPINIZ/.test(t) ? { ok: true, metin: (t.match(/[^.!\n]{0,80}YENIDEN GIRIS YAPINIZ/) || [''])[0].trim() } : { ok: false };
  }

  // Metni verilen butonlardan birine basar (ör. GERIDON). Birden çok varsa sağ üst köşedekini seçer.
  function pageButon(metinler) {
    const TR = { 'İ': 'I', 'ı': 'I', 'i': 'I', 'Ş': 'S', 'ş': 'S', 'Ğ': 'G', 'ğ': 'G', 'Ü': 'U', 'ü': 'U', 'Ö': 'O', 'ö': 'O', 'Ç': 'C', 'ç': 'C' };
    const harf = s => String(s || '').replace(/[İıiŞşĞğÜüÖöÇç]/g, c => TR[c]).toUpperCase().replace(/[^A-Z]/g, '');
    const visible = el => { const r = el.getBoundingClientRect(); const st = getComputedStyle(el); return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none'; };
    const list = [...document.querySelectorAll('button,input[type=button],input[type=submit],input[type=image],a,[role=button],[onclick]')]
      .filter(visible)
      .filter(el => metinler.includes(harf(el.value || el.textContent || el.title || el.alt)))
      .map(el => ({ el, r: el.getBoundingClientRect() }))
      .sort((a, b) => (Math.round(a.r.top / 40) - Math.round(b.r.top / 40)) || (b.r.right - a.r.right));
    if (!list.length) return { ok: false };
    setTimeout(() => list[0].el.click(), 100);
    return { ok: true, metin: (list[0].el.value || list[0].el.textContent || '').trim() };
  }

  // Girişten sonra: alttaki "Reçete Listesi" > Sorgula > listeden rastgele bir reçete.
  // adim: 'menu' (sira. "Reçete Listesi" menüsüne bas, -1: alttaki), 'sorgula' ("Sorgula" butonuna bas),
  // 'sec' (listeden rastgele bir reçeteye bas), 'tani' (sayfa yapısı).
  function pageGunluk(adim, sira) {
    const TR = { 'İ': 'I', 'ı': 'I', 'i': 'I', 'Ş': 'S', 'ş': 'S', 'Ğ': 'G', 'ğ': 'G', 'Ü': 'U', 'ü': 'U', 'Ö': 'O', 'ö': 'O', 'Ç': 'C', 'ç': 'C' };
    const buyuk = s => String(s || '').replace(/[İıiŞşĞğÜüÖöÇç]/g, c => TR[c]).toUpperCase().replace(/\s+/g, ' ').trim();
    const harf = s => buyuk(s).replace(/[^A-Z]/g, '');
    const visible = el => { const r = el.getBoundingClientRect(); const st = getComputedStyle(el); return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none'; };
    // Fare basma, bırakma ve tıklama olayları (bazı menüler basma olayını dinler)
    const bas = el => setTimeout(() => {
      try {
        for (const t of ['mouseover', 'mousedown', 'mouseup']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window }));
      } catch (e) {}
      el.click();
    }, 50);
    const tiklanir = 'a,button,input[type=button],input[type=submit],input[type=image],[onclick]';
    const yazi = el => (el.tagName === 'INPUT' ? el.value : el.textContent) || el.title || '';
    const MENU = /^RECETELISTESI(GUNLUK)?$/;
    // Menüdeki "Reçete Listesi" öğeleri (en içteki öğe, sayfadaki sırayla)
    const menuler = () => [...document.querySelectorAll('a,td,th,div,span,li,font,b,label,button,input[type=image],input[type=button],input[type=submit]')]
      .filter(el => MENU.test(harf(yazi(el))) && visible(el))
      .filter(el => ![...el.children].some(c => MENU.test(harf(yazi(c)))));
    // Menü öğesinin basılacak butonu. Medula'da her öğe bir resim butonudur (input type=image,
    // onclick="hX_6.runEvent"), yanındaki yazı (span) tıklamaya cevap vermez. "_MOUSE" ile biten
    // ikinci resim yalnız fare üstündeyken görünür: önce asıl buton seçilir.
    const dugme = m => {
      const asil = l => l.find(x => !/MOUSE/i.test(x.id || '')) || l[0];
      if (m.matches('input,button')) {
        if (!/MOUSE/i.test(m.id || '')) return m;
      } else if (m.matches('a[href],a[onclick],[onclick]')) return m;
      let p = m;
      for (let k = 0; k < 4 && p.parentElement; k++) {
        p = p.parentElement;
        const l = [...p.querySelectorAll('input[type=image],input[type=submit],input[type=button],button,a[href],a[onclick],[onclick]')]
          .filter(x => MENU.test(harf(yazi(x) || x.alt || '')) || !harf(yazi(x) || x.alt || ''));
        if (l.length) return asil(l);
        if (p.matches('a[href],a[onclick],[onclick]')) return p;
      }
      return m.closest(tiklanir) || m;
    };
    const govde = () => buyuk(document.body ? document.body.innerText : '');
    // Reçete listesi tablosunun başlık hücresi (ör. "Reçete No", "Reçete Tarihi", "E-Reçete No")
    const BASLIK = /^E?RECETE(NO|NUMARASI|TARIHI?|TAR|SIRANO|TURU|ID)$|^(E|SGK)?TAKIPNO$|^RECETESAHIBI/;
    const BASLIK2 = /^(TC|TCNO|TCKIMLIKNO|TCKIMLIKNUMARASI|HASTAADI|HASTAADISOYADI|HASTA|ADISOYADI|ADSOYAD|ADSOYADI|TUTAR|TOPLAMTUTAR|FATURATURU|DOKTOR|DOKTORADI|DOKTORADISOYADI|TESIS|TESISADI|TARIH|ISLEMTARIHI|SIRA|SIRANO|DURUM|DURUMU)$/;
    const baslikSatiri = r => {
      if (r.cells.length < 3) return false;
      const h = [...r.cells].map(c => harf(c.innerText));
      return h.some(x => BASLIK.test(x)) || h.filter(x => BASLIK2.test(x)).length >= 3;
    };
    const listeTablosu = () => {
      for (const table of document.querySelectorAll('table')) {
        if (!visible(table)) continue;
        if ([...table.querySelectorAll('a,td')].some(el => MENU.test(harf(el.textContent)))) continue;
        const rows = [...table.rows];
        const bi = rows.slice(0, 4).findIndex(baslikSatiri);
        if (bi < 0) continue;
        const veri = rows.slice(bi + 1).filter(r => r.cells.length >= 3 && visible(r) && harf(r.innerText).length + (r.innerText.match(/\d/g) || []).length > 3 && !r.querySelector('th'));
        return { table, veri };
      }
      return null;
    };

    if (adim === 'menu') {
      // Her menü öğesi bir kez sayılır (yazı ve resim butonu aynı öğedir)
      const ogeler = [];
      for (const el of menuler()) {
        const d = dugme(el);
        const var_ = ogeler.find(o => o.d === d);
        if (var_) { var_.ad += ' ' + harf(yazi(el) + ' ' + (el.title || '')); continue; }
        ogeler.push({ d, ad: harf(yazi(el) + ' ' + (el.title || '')) });
      }
      // Alttaki öğe "Reçete Listesi (Günlük)" adını taşır: önce bu ad aranır, yoksa en alttaki seçilir
      const gunluk = ogeler.find(o => /GUNLUK/.test(o.ad));
      const o = sira < 0 ? (gunluk || ogeler[ogeler.length - 1]) : ogeler[sira || 0];
      if (!o) return { ok: false };
      const hedef = o.d;
      bas(hedef);
      return { ok: true, adet: ogeler.length, etiket: hedef.tagName + (hedef.type ? ':' + hedef.type : '') + (hedef.id ? ' #' + hedef.id : '') + (hedef.getAttribute('onclick') ? ' onclick' : '') };
    }
    if (adim === 'sorgula') {
      // Yalnız "Reçete Listesi Sorgulama" ekranında "Sorgula" butonuna basılır
      if (!/RECETE LISTESI SORGULA|SONLANDIRILMAMIS RECETELER/.test(govde())) return { ok: false };
      const b = [...document.querySelectorAll('button,input[type=button],input[type=submit],input[type=image],a')]
        .filter(visible).find(el => harf((el.tagName === 'INPUT' ? el.value : el.textContent) || el.title || el.alt) === 'SORGULA');
      if (!b) return { ok: false };
      bas(b);
      return { ok: true, etiket: b.tagName + (b.type ? ':' + b.type : '') + (b.id ? ' #' + b.id : '') };
    }
    if (adim === 'sec') {
      const lt = listeTablosu();
      if (lt) {
        if (!lt.veri.length) return { ok: false, bos: true };
        // Listeden rastgele bir reçete seçilir
        const sira = Math.floor(Math.random() * lt.veri.length);
        const r = lt.veri[sira];
        // Önce bağlantı veya buton, sonra tıklanan satır/hücre, en son seçim kutusu
        const hedef = r.querySelector('a[href],a[onclick],button,input[type=button],input[type=submit],input[type=image]')
          || r.querySelector('[onclick]')
          || (r.onclick || r.getAttribute('onclick') ? r : null)
          || r.querySelector('input[type=radio],input[type=checkbox]')
          || [...r.cells].find(c => /^[0-9A-Z]{5,10}$/.test(buyuk(c.innerText))) || r.cells[0];
        bas(hedef);
        return { ok: true, adet: lt.veri.length, sira: sira + 1, etiket: hedef.tagName };
      }
      if (/KAYIT BULUNAMADI|RECETE BULUNAMADI|SONUC BULUNAMADI|LISTELENECEK RECETE YOK|KAYIT YOK/.test(govde())) return { ok: false, bos: true };
      return { ok: false };
    }
    if (adim === 'tani') {
      // Sayfa yapısı (geliştirici için). T.C. ve uzun sayılar gizlenir, tablo satırlarının yalnız ilk 3'ü alınır.
      const gizle = x => String(x || '').replace(/\s+/g, ' ').trim().replace(/\d{6,}/g, m => '#'.repeat(m.length)).slice(0, 60);
      const lt = listeTablosu();
      const tiklananlar = [...document.querySelectorAll(tiklanir)].filter(visible).filter(el => !(lt && lt.table.contains(el))).slice(0, 120).map(el => {
        const o = { t: el.tagName.toLowerCase(), y: gizle(yazi(el) || el.alt) };
        if (el.getAttribute('href')) o.href = gizle(el.getAttribute('href'));
        if (el.getAttribute('onclick')) o.onclick = gizle(el.getAttribute('onclick'));
        if (el.type) o.type = el.type;
        return o;
      }).filter(o => o.y || o.href || o.onclick);
      const menuAdaylari = [...document.querySelectorAll('*')].filter(el => /^RECETELISTES/.test(harf(yazi(el))) && el.children.length < 4)
        .slice(0, 10).map(el => ({ t: el.tagName.toLowerCase(), y: gizle(yazi(el)), gorunur: visible(el), html: gizle(el.outerHTML).slice(0, 60) }));
      const tablolar = [...document.querySelectorAll('table')].filter(visible).slice(0, 25).map(t => ({
        satir: t.rows.length,
        // Başlık satırı olduğu gibi, öteki satırlarda kelimeler gizlenir (hasta adı görünmez)
        ilk: [...t.rows].slice(0, 3).map(r => {
          const baslik = r.querySelector('th') || baslikSatiri(r);
          return [...r.cells].slice(0, 10).map(c => {
            const x = gizle(c.innerText).slice(0, 25);
            return baslik ? x : x.replace(/[A-Za-zÇĞİÖŞÜçğıöşü]{2,}/g, w => w[0] + '*');
          }).concat(baslik ? [] : [[...r.querySelectorAll('a,input,button,[onclick]')].map(e => e.tagName.toLowerCase() + (e.type ? ':' + e.type : '')).join(',')]);
        })
      }));
      return { ok: true, adres: location.pathname, baslik: gizle(govde().slice(0, 200)).slice(0, 60), cerceve: window !== window.top, menuAdaylari, tiklananlar, tablolar };
    }
    return { ok: false };
  }

  // Rapor ekranları. islem: 'liste' (rapor listesini oku), 'ac' (i. raporu aç), 'detay' (açık raporu oku).
  function pageRapor(islem, i) {
    const TR = { 'İ': 'I', 'ı': 'I', 'i': 'I', 'Ş': 'S', 'ş': 'S', 'Ğ': 'G', 'ğ': 'G', 'Ü': 'U', 'ü': 'U', 'Ö': 'O', 'ö': 'O', 'Ç': 'C', 'ç': 'C' };
    const norm = s => String(s || '').replace(/[İıiŞşĞğÜüÖöÇç]/g, c => TR[c]).toUpperCase().replace(/\s+/g, ' ').trim();
    const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
    const visible = el => { const r = el.getBoundingClientRect(); const st = getComputedStyle(el); return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none'; };
    const metin = el => {
      const parts = [clean(el.innerText !== undefined ? el.innerText : el.textContent)];
      el.querySelectorAll('input,select,textarea').forEach(x => { if (!/^(hidden|button|submit|image|radio|checkbox)$/.test(x.type) && x.value) parts.push(x.value); });
      return clean(parts.filter(Boolean).join(' '));
    };
    // Tarih: 10/02/2027, 10.02.2027, 2027-02-10 veya 10.02.27
    const tarih = s => {
      const t = String(s || '');
      let m = t.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/);
      if (m) return `${m[1]}/${m[2]}/${m[3]}`;
      m = t.match(/\b(\d{4})[./-](\d{1,2})[./-](\d{1,2})\b/);
      if (m) return `${m[3]}/${m[2]}/${m[1]}`;
      m = t.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{2})\b/);
      return m ? `${m[1]}/${m[2]}/20${m[3]}` : '';
    };
    const bodyText = () => norm(document.body ? document.body.innerText : '');

    // Başlık satırı ilk 3 satırda olan tablolar
    function tablolar(test) {
      const out = [];
      for (const table of document.querySelectorAll('table')) {
        const rows = [...table.rows];
        for (let h = 0; h < Math.min(3, rows.length); h++) {
          if (rows[h].querySelector('table') || rows[h].cells.length < 2) continue;
          const basliklar = [...rows[h].cells].map(c => norm(c.textContent));
          if (test(basliklar)) {
            const veri = rows.slice(h + 1).filter(r => !r.querySelector('table') && r.cells.length >= Math.max(2, basliklar.length / 2) && clean(r.textContent));
            out.push({ table, basliklar, veri });
            break;
          }
        }
      }
      return out;
    }
    const sutun = (b, rx) => b.findIndex(x => rx.test(x));

    const listeAdaylari = () => tablolar(b => b.some(x => /BITIS/.test(x)) && b.some(x => /RAPOR|TAKIP|BASLANGIC/.test(x)) &&
        !b.some(x => /^(ETKIN|ETKEN) MADDE/.test(x)) && !b.some(x => x === ':'));
    function listeTablosu() {
      // Etiket tablolarını (Bitiş Tarihi : ...) dışarıda bırak: başlıkta ":" olmamalı, bitiş sütununda tarih olmalı.
      const t = listeAdaylari()
        .filter(t => { const k = t.basliklar.findIndex(x => /BITIS/.test(x)); return t.veri.some(r => r.cells[k] && tarih(metin(r.cells[k]))); })
        .sort((a, b) => b.veri.length - a.veri.length);
      return t[0] || null;
    }
    // Rapor listesi tablosu var ama hiç dolu satırı yok: hastanın raporu yok
    const bosListe = () => { const a = listeAdaylari(); return a.length > 0 && a.every(t => !t.veri.some(r => String(r.textContent || '').trim())); };

    if (islem === 'liste') {
      const lt = listeTablosu();
      const yok = /(RAPOR(U|LARI)? (KAYDI )?BULUNAMADI|KAYIT BULUNAMADI|SONUC BULUNAMADI|RAPORU? (BULUNMAMAKTADIR|YOKTUR)|RAPOR YOK|AIT (HICBIR )?RAPOR (YOK|BULUNAMADI|BULUNMAMAKTADIR))/.test(bodyText());
      if (!lt) return { tablo: false, yok: yok || bosListe() };
      const b = lt.basliklar;
      const iTakip = sutun(b, /TAKIP/), iNo = sutun(b, /RAPOR ?NO|^NO$/), iBas = sutun(b, /BASLANGIC/), iBit = sutun(b, /BITIS/);
      const iEtken = sutun(b, /(ETKIN|ETKEN) MADDE/);
      const satirlar = lt.veri.map((r, k) => {
        const c = [...r.cells].map(metin);
        return {
          i: k, hucreler: c.slice(0, 12),
          takip: iTakip >= 0 ? (c[iTakip] || '').replace(/\D/g, '') : '',
          no: iNo >= 0 ? c[iNo] || '' : '',
          baslangic: iBas >= 0 ? tarih(c[iBas]) : '',
          bitis: iBit >= 0 ? tarih(c[iBit]) : '',
          etkenler: iEtken >= 0 ? [c[iEtken]].filter(Boolean) : []
        };
      });
      return { tablo: true, basliklar: b, satirlar, etkenSutunu: iEtken >= 0 };
    }

    if (islem === 'ac') {
      const lt = listeTablosu();
      if (!lt || !lt.veri[i]) return { ok: false };
      const r = lt.veri[i];
      const tik = el => { el.scrollIntoView({ block: 'center' }); setTimeout(() => el.click(), 100); };
      const tiklanir = [...r.querySelectorAll('a,button,input[type=button],input[type=submit],input[type=image],img[onclick],[onclick]')].filter(visible);
      const tercih = tiklanir.find(el => /GOSTER|GORUNTULE|DETAY|INCELE|^AC$|SEC|BAK|ACIKLAMA/.test(norm(el.value || el.textContent || el.title || el.alt)));
      if (tercih || tiklanir.length) { tik(tercih || tiklanir[0]); return { ok: true, yol: 'buton' }; }
      const secim = r.querySelector('input[type=radio],input[type=checkbox]');
      if (secim) {
        secim.click();
        const dis = [...document.querySelectorAll('button,input[type=button],input[type=submit],a')].filter(visible)
          .find(el => !lt.table.contains(el) && /RAPOR ?(GOSTER|GORUNTULE|DETAY)|GOSTER|GORUNTULE|DETAY|INCELE/.test(norm(el.value || el.textContent)));
        if (dis) { tik(dis); return { ok: true, yol: 'secim' }; }
        return { ok: false, yol: 'secim-buton-yok' };
      }
      const hucre = r.cells[1] || r.cells[0];
      hucre.click();
      hucre.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      return { ok: true, yol: 'satir' };
    }

    if (islem === 'detay') {
      const et = tablolar(b => b.some(x => /(ETKIN|ETKEN) MADDE/.test(x)));
      const etkenler = [];
      // Satırın tamamı alınır: etken madde adı, kodun yanında veya ayrı sütunda olabilir.
      for (const t of et) {
        for (const r of t.veri) {
          const v = [...r.cells].map(metin).join(' ');
          if (v) etkenler.push(v);
        }
      }
      // Etiketli alanlar (Bitiş Tarihi : 10/02/2027 gibi)
      const alan = rx => {
        const labs = [...document.querySelectorAll('td,th,label,span,b,strong,div,font')]
          .filter(el => { const t = norm(el.textContent); return t.length < 50 && rx.test(t); })
          .sort((a, b) => a.textContent.length - b.textContent.length);
        for (const lab of labs) {
          const inline = clean(lab.textContent).match(/:\s*(.+)$/);
          if (inline && inline[1].replace(/[:\s]/g, '')) return inline[1];
          const hucre = lab.closest('td,th') || lab;
          for (let sib = hucre.nextElementSibling; sib; sib = sib.nextElementSibling) {
            const v = metin(sib).replace(/^[:\s]+/, '');
            if (v) return v;
          }
          // Değer alt satırda, aynı sütunda olabilir
          const tr = hucre.closest('tr');
          const alt = tr && tr.nextElementSibling;
          if (alt && alt.cells && alt.cells[hucre.cellIndex]) {
            const v = metin(alt.cells[hucre.cellIndex]);
            if (v) return v;
          }
        }
        return '';
      };
      // Tablolarda "Bitiş" sütunu altındaki ilk tarih
      const sutunTarihi = rx => {
        for (const t of tablolar(b => b.some(x => rx.test(x)))) {
          const k = t.basliklar.findIndex(x => rx.test(x));
          for (const r of t.veri) { const v = r.cells[k] && tarih(metin(r.cells[k])); if (v) return v; }
        }
        return '';
      };
      const txt = bodyText();
      const varMi = etkenler.length > 0 || /(ETKIN|ETKEN) MADDE/.test(txt);
      if (!varMi) return { var: false };
      const bitis = tarih(alan(/BITIS TARIHI|RAPOR BITIS|^BITIS/)) || sutunTarihi(/BITIS/);
      const baslangic = tarih(alan(/BASLANGIC TARIHI|RAPOR BASLANGIC|^BASLANGIC/)) || sutunTarihi(/BASLANGIC/);
      const takip = alan(/RAPOR TAKIP NO|TAKIP NO/).replace(/\D/g, '');
      const no = alan(/^RAPOR NO/);
      let h = 0;
      const sig = JSON.stringify([etkenler, bitis, takip, no, txt.length]);
      for (let k = 0; k < sig.length; k++) h = (h * 31 + sig.charCodeAt(k)) | 0;
      return { var: true, etkenler, bitis, baslangic, takip, no, metin: txt.slice(0, 20000), imza: h, listeVar: !!listeTablosu() };
    }
    return null;
  }

  // Tüm sayfanın ekran görüntüsü için: çerçeveleri ve kaydırılan kutuları içeriklerinin tam boyuna açar.
  // { en, boy, eksik } döner. eksik: <frameset> çerçevelerinin sığması için gereken ek boy (stil ile açılamazlar).
  // Eski haline pageTamBoyGeri döndürür.
  function pageTamBoy() {
    const kayit = window.__tamBoy || (window.__tamBoy = { stil: new Map(), kaydirma: [] });
    let eksik = 0;
    const olc = doc => {
      const d = doc.documentElement, b = doc.body;
      return [Math.max(d.scrollWidth, b ? b.scrollWidth : 0), Math.max(d.scrollHeight, b ? b.scrollHeight : 0)];
    };
    const stilVer = (e, s) => {
      if (!kayit.stil.has(e)) kayit.stil.set(e, e.getAttribute('style'));
      for (const k in s) e.style.setProperty(k, s[k], 'important');
    };
    const ac = (e, en, boy) => {
      const cs = e.ownerDocument.defaultView.getComputedStyle(e);
      const kutu = cs.boxSizing === 'border-box';
      const ek = (a, b2) => kutu ? 0 : -(parseFloat(cs[a]) || 0) - (parseFloat(cs[b2]) || 0);
      if (boy > e.clientHeight + 1) stilVer(e, { 'max-height': 'none', height: (kutu ? boy + e.offsetHeight - e.clientHeight : boy + ek('paddingTop', 'paddingBottom')) + 'px' });
      if (en > e.clientWidth + 1) stilVer(e, { 'max-width': 'none', width: (kutu ? en + e.offsetWidth - e.clientWidth : en + ek('paddingLeft', 'paddingRight')) + 'px' });
    };
    const gez = doc => {
      const w = doc.defaultView;
      if (!w || !doc.documentElement) return;
      if (!kayit.kaydirma.some(k => k[0] === w)) kayit.kaydirma.push([w, w.scrollX, w.scrollY]);
      w.scrollTo(0, 0);
      // Tersten: içteki kutular dıştakilerden önce açılır
      for (const e of [...doc.querySelectorAll('body *')].reverse()) {
        const ad = e.tagName;
        if (ad === 'IFRAME' || ad === 'FRAME') {
          let ic = null;
          try { ic = e.contentDocument; } catch {}
          if (!ic || !ic.documentElement || e.clientHeight < 40 || e.clientWidth < 40) continue;
          gez(ic);
          const [en, boy] = olc(ic);
          if (ad === 'FRAME') { eksik = Math.max(eksik, boy - e.clientHeight); continue; }
          ac(e, en, boy);
          // Çerçeveyi saran sabit boylu kutular içeriği kesmesin
          for (let u = e.parentElement; u && u !== doc.body; u = u.parentElement) {
            if (!/^(TABLE|TBODY|TR|TD|TH)$/.test(u.tagName) && u.scrollHeight > u.clientHeight + 1 && w.getComputedStyle(u).display !== 'inline') ac(u, 0, u.scrollHeight);
          }
          continue;
        }
        if (e.clientHeight < 40 || /^(TEXTAREA|SELECT|INPUT)$/.test(ad)) continue;
        const tasanBoy = e.scrollHeight > e.clientHeight + 1, tasanEn = e.scrollWidth > e.clientWidth + 1;
        if (!tasanBoy && !tasanEn) continue;
        const cs = w.getComputedStyle(e), kayar = v => v === 'auto' || v === 'scroll';
        const bY = tasanBoy && kayar(cs.overflowY), bX = tasanEn && kayar(cs.overflowX);
        if (!bY && !bX) continue;
        if (!kayit.kaydirma.some(k => k[0] === e)) kayit.kaydirma.push([e, e.scrollLeft, e.scrollTop]);
        ac(e, bX ? e.scrollWidth : 0, bY ? e.scrollHeight : 0);
      }
      // <frameset> sayfasında body yerine frameset vardır
      if (doc.body && doc.body.tagName === 'FRAMESET') {
        for (const f of doc.querySelectorAll('frame')) {
          try { gez(f.contentDocument); eksik = Math.max(eksik, olc(f.contentDocument)[1] - f.clientHeight); } catch {}
        }
      }
    };
    gez(document);
    const [en, boy] = olc(document);
    return { en, boy, eksik: Math.max(0, eksik) };
  }
  function pageTamBoyGeri() {
    const kayit = window.__tamBoy;
    if (!kayit) return false;
    delete window.__tamBoy;
    for (const [e, s] of kayit.stil) { try { if (s == null) e.removeAttribute('style'); else e.setAttribute('style', s); } catch {} }
    for (const [h, x, y] of kayit.kaydirma) { try { h.scrollTo(x, y); } catch {} }
    return true;
  }

  // İlaç Ara > ilaç adı > İlaç Bilgi ekranları (SGK etken madde kodunu okumak için).
  // islem: 'durum' (ekranda ne var), 'yaz' (ilaç adını yaz), 'ara' (arama butonu), 'sec' (sonuç satırındaki
  // ilacı işaretle), 'bilgi' ("İlaç Bilgi" butonu), 'geri' (bilgi ekranından dön), 'tani', 'birak'.
  // v: { ad, tamAd, barkodlar }. Reçeteyi değiştirebilecek hiçbir butona veya bağlantıya basmaz.
  function pageIlacKod(islem, v) {
    v = v || {};
    const TR = { 'İ': 'I', 'ı': 'I', 'i': 'I', 'Ş': 'S', 'ş': 'S', 'Ğ': 'G', 'ğ': 'G', 'Ü': 'U', 'ü': 'U', 'Ö': 'O', 'ö': 'O', 'Ç': 'C', 'ç': 'C' };
    const buyuk = s => String(s || '').replace(/[İıiŞşĞğÜüÖöÇç]/g, c => TR[c]).toUpperCase();
    const harf = s => buyuk(s).replace(/[^A-Z]/g, '');
    const yalin = s => buyuk(s).replace(/[^A-Z0-9]/g, '');
    const visible = el => { const r = el.getBoundingClientRect(); const st = getComputedStyle(el); return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && st.display !== 'none'; };
    if (!document.body) return null;
    // Uyarı kutuları programı durdurmasın: metin saklanır, onay sorusuna "Hayır" denir
    if (islem === 'birak') {
      if (window.__milKutu) { window.alert = window.__milKutu.alert; window.confirm = window.__milKutu.confirm; window.prompt = window.__milKutu.prompt; delete window.__milKutu; delete window.__milUyari; delete window.__milIstem; }
      return { ok: true };
    }
    if (!window.__milKutu) {
      window.__milKutu = { alert: window.alert, confirm: window.confirm, prompt: window.prompt };
      window.alert = m => { window.__milUyari = String(m); };
      window.confirm = m => { window.__milUyari = String(m); return false; };
    }
    // "İlaç Ara" tarayıcının kendi yazı kutusunu açarsa (prompt) ilaç adı doğrudan verilir
    if (v.ad) window.prompt = () => { window.__milIstem = true; return v.ad; };
    const TIKLANIR = 'button,input[type=button],input[type=submit],input[type=image],a,[role=button]';
    const yazi = el => el.value || el.textContent || el.title || el.alt || '';
    const butonlar = (adlar, kok) => [...(kok || document).querySelectorAll(TIKLANIR)].filter(el => !el.disabled && adlar.includes(harf(yazi(el))) && visible(el));
    const bas = el => { setTimeout(() => el.click(), 60); return { ok: true, metin: yazi(el).trim() }; };
    const BILGI = ['ILACBILGI', 'ILACBILGISI', 'ILACBILGILERI'];
    const ARA = ['ARA', 'BUL', 'SORGULA', 'LISTELE'];
    const ILACARA = ['ILACARA', 'ILACARAMA'];
    const metinAlani = i => i.matches('input:not([type]),input[type=text],input[type=search]') && !i.disabled && !i.readOnly && visible(i);
    // Ayrı arama ekranındaki ilaç adı alanı (aynı sayfada "İlaç Bilgi" veya "Ara" butonu olmalı)
    const ekranAlani = () => {
      const bilgi = butonlar(BILGI).length > 0;
      if (!bilgi && !butonlar(ARA).length) return null;
      const inputlar = [...document.querySelectorAll('input')].filter(metinAlani);
      const ETIKET = /^(ILAC|URUN)(IN)?(ADI|ISMI|AD)$/;
      for (const lab of document.querySelectorAll('td,th,label,span,b,font,div')) {
        if (!ETIKET.test(harf(lab.textContent)) || !visible(lab)) continue;
        if (lab.tagName === 'LABEL' && lab.htmlFor) { const x = document.getElementById(lab.htmlFor); if (x && inputlar.includes(x)) return x; }
        const tr = lab.closest('tr');
        const x = inputlar.find(i => (!tr || tr.contains(i)) && (lab.compareDocumentPosition(i) & Node.DOCUMENT_POSITION_FOLLOWING));
        if (x) return x;
      }
      const x = inputlar.find(i => /ILAC_?(ADI|ISMI|AD)/.test(buyuk([i.id, i.name, i.placeholder, i.title].join(' '))));
      return x || (bilgi && inputlar.length === 1 ? inputlar[0] : null);
    };
    // "İlaç Ara" butonuna basınca çıkan kutucuk: basmadan önce görünmeyen yazı alanı.
    // v.eski: butona basmadan önce görünen alanların anahtarları, v.kutu: daha önce bulunan kutucuğun anahtarı
    const anahtar = i => i.id || i.name ? i.id + '|' + i.name : '';
    const eskiMi = i => i.hasAttribute('data-mil-eski') || (!!anahtar(i) && (v.eski || []).includes(anahtar(i)));
    const etiketi = i => {
      const h = i.closest('td,th'), o = h ? h.previousElementSibling : i.previousElementSibling;
      const l = i.id && [...document.querySelectorAll('label')].find(x => x.htmlFor === i.id);
      return buyuk([i.id, i.name, i.placeholder, i.title, l ? l.textContent : '', o && o.textContent.length < 40 ? o.textContent : ''].join(' '));
    };
    const ilacAraVar = () => butonlar(ILACARA).length > 0;
    const kutu = () => {
      const hepsi = [...document.querySelectorAll('input')].filter(metinAlani);
      const bilinen = hepsi.find(i => i.hasAttribute('data-mil-ara')) || (v.kutu && hepsi.find(i => anahtar(i) === v.kutu));
      if (bilinen) return bilinen;
      const anaEkran = ilacAraVar();
      if (v.eski) {
        // Hasta, reçete ve hekim alanlarına ve dolu alanlara hiçbir zaman yazılmaz
        const yeni = hepsi.filter(i => !eskiMi(i) && !(anaEkran && i.value) && !/KIMLIK|TCK|T\.C|HASTA|HEKIM|DOKTOR|PROTOKOL|TESIS|SIFRE|TARIH|RECETE/.test(etiketi(i)));
        const adli = yeni.find(i => /ILAC ?_?(ADI|ISMI|AD\b)|URUN ?_?ADI/.test(etiketi(i)));
        const uygun = yeni.filter(i => !/BARKOD/.test(etiketi(i)));
        const x = adli || uygun.find(i => i === document.activeElement) || uygun[0];
        if (x) return x;
      }
      return !anaEkran || v.zorla ? ekranAlani() : null;
    };
    // Kutucuğun bulunduğu bölüm. Reçete ekranında, eski alanları içine almayan en geniş bölümdür.
    const bolum = i => {
      if (!ilacAraVar()) return document.body;
      let p = i.parentElement;
      while (p && p.parentElement && p.parentElement !== document.body && !butonlar(ILACARA, p.parentElement).length &&
        ![...p.parentElement.querySelectorAll('input')].some(x => x !== i && metinAlani(x) && eskiMi(x))) p = p.parentElement;
      return p || document.body;
    };
    const barkodlar = t => t.match(/(?<!\d)\d{13}(?!\d)/g) || [];
    const bizim = b => (v.barkodlar || []).includes(b);
    const kodlar = t => [...new Set(buyuk(t).match(/\bSGK[A-Z0-9]{3}\b/g) || [])];
    const ETKEN = /ETKE?I?N ?MADDE/;
    // Ekrandaki yazılar ve (arama alanı dışındaki) kutuların içindeki değerler
    const metin = kok => (kok.innerText || '') + ' ' + [...kok.querySelectorAll('input:not([type=hidden]):not([type=password]),textarea')]
      .filter(i => !i.matches('[type=button],[type=submit],[type=image],[data-mil-ara]') && visible(i)).map(i => i.value).join(' ');
    // İlaç bilgi ekranı: "etken madde" yazısı var ve ekrandaki ilaç aranan ilaç
    const bilgiOku = () => {
      if (!ETKEN.test(buyuk(metin(document.body)))) return null;
      const ad = yalin(v.tamAd);
      // Bilgi, reçete ekranının üstünde bir kutuda açılabilir. "Etken madde" yazısından dışa doğru gidilir:
      // ilaç barkodu veya adı bulunan ilk bölüm, bilgi bölümüdür. Başka ilacın bölümüyse kod alınmaz.
      let kok = document.body, dogru = '';
      for (const h of [...document.querySelectorAll('td,th,label,span,div,b,p,h1,h2,h3,h4,legend')].filter(h => (h.textContent || '').length < 80 && ETKEN.test(buyuk(h.textContent)) && visible(h))) {
        for (let p = h; p; p = p === document.body ? null : p.parentElement) {
          const pt = metin(p), pb = barkodlar(pt), adVar = ad.length >= 8 && yalin(pt).includes(ad);
          if (!pb.length && !adVar) continue;
          // Başka barkodlar da varsa (ör. hastanın ilaç tablosu) bilgi bölümü sayılmaz. Ayrı bilgi ekranında
          // eşdeğer ilaçlar listelenebilir, bu yüzden orada kabul edilir.
          dogru = pb.some(bizim) && (pb.every(bizim) || !ilacAraVar()) ? 'barkod' : !pb.length ? 'ad' : '';
          kok = p;
          break;
        }
        if (dogru) break;
      }
      if (!dogru) kok = document.body;
      const t = metin(kok), b = barkodlar(t);
      // Kod yalnız "Etken Madde Kodu" etiketinin yanından (veya başlıksa altındaki hücreden) okunur.
      // Bu etiket var ama kod boşsa sayfadaki başka bir kod (ör. eşdeğer ilacın kodu) alınmaz.
      let kod = [], etiketVar = false;
      for (const h of kok.querySelectorAll('td,th,label,span,div,b,p')) {
        const m = buyuk(h.innerText);
        if (m.length > 80 || !/ETKE?I?N ?MADDE.{0,15}KOD/.test(m) || !visible(h)) continue;
        etiketVar = true;
        const kendi = kodlar(m);
        if (kendi.length) { kod.push(...kendi); continue; }
        const hucre = h.closest('td,th'), tr = hucre && hucre.closest('tr');
        if (!tr) { if (h.nextElementSibling) kod.push(...kodlar(metin(h.nextElementSibling) + ' ' + (h.nextElementSibling.value || ''))); continue; }
        // Aynı satırda etiketten sonraki ilk dolu hücre
        const yan = [...tr.cells].slice(hucre.cellIndex + 1).map(metin).find(x => yalin(x));
        const yanKod = kodlar(yan || '');
        if (yanKod.length) { kod.push(...yanKod); continue; }
        // Başlık satırı: altındaki satırda aynı sütun (satır başka ilacın değilse)
        const alt = tr.nextElementSibling;
        if (alt && alt.cells && alt.cells.length === tr.cells.length && (tr.cells.length > 2 || [...tr.cells].every(c => c.tagName === 'TH')) && !barkodlar(metin(alt)).some(x => !bizim(x))) kod.push(...kodlar(metin(alt.cells[hucre.cellIndex])));
      }
      kod = [...new Set(kod)];
      if (!etiketVar && !b.some(x => !bizim(x))) {
        // Etiket yok: sayfada tek bir kod varsa o kod alınır
        const hepsi = kodlar(t);
        if (hepsi.length === 1) kod = hepsi;
      }
      return { dogru, kod, barkodVar: b.length > 0 };
    };
    if (islem === 'durum') {
      const k = kutu();
      return { alan: !!k, istem: !!window.__milIstem, ilacAra: ilacAraVar(), bilgiButonu: butonlar(BILGI).length > 0, bilgi: bilgiOku(), uyari: window.__milUyari || '' };
    }
    if (islem === 'isaretle') {
      const l = [...document.querySelectorAll('input')].filter(i => metinAlani(i) && !i.hasAttribute('data-mil-ara') && !(v.kutu && anahtar(i) === v.kutu));
      l.forEach(i => i.setAttribute('data-mil-eski', '1'));
      window.__milUyari = ''; window.__milIstem = false;
      return { anahtarlar: l.map(anahtar).filter(Boolean) };
    }
    if (islem === 'ilacara') {
      const b = butonlar(ILACARA)[0];
      return b ? bas(b) : { ok: false };
    }
    if (islem === 'yaz') {
      const i = kutu();
      if (!i) return { ok: false };
      window.__milUyari = '';
      i.setAttribute('data-mil-ara', '1');
      i.focus();
      i.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true }));
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, v.ad);
      i.dispatchEvent(new Event('input', { bubbles: true }));
      i.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
      i.dispatchEvent(new Event('change', { bubbles: true }));
      return { ok: true, kutu: anahtar(i) };
    }
    if (islem === 'ara') {
      const i = kutu();
      const b = i && butonlar(ARA, bolum(i))[0];
      return b ? bas(b) : { ok: false };
    }
    if (islem === 'sec') {
      // Reçete ekranındaki hasta ilaçları tablosuna dokunulmaz: yalnız kutucuğun bölümüne bakılır
      const i = kutu();
      if (ilacAraVar() && !i) return { ok: false };
      const yer = i ? bolum(i) : document.body;
      const adT = yalin(v.tamAd);
      for (const l of [...yer.querySelectorAll('select')].filter(visible)) {
        const o = [...l.options].find(o => barkodlar(o.text).some(bizim)) || [...l.options].find(o => adT.length >= 8 && yalin(o.text) === adT);
        if (o) { l.value = o.value; l.dispatchEvent(new Event('change', { bubbles: true })); return { ok: true }; }
      }
      const satirlar = [...yer.querySelectorAll('tr')].filter(tr => !tr.querySelector('tr') && visible(tr) && !tr.querySelector('[data-mil-ara]'));
      const ad = yalin(v.tamAd);
      const tr = satirlar.find(x => barkodlar(x.innerText).some(bizim)) ||
        satirlar.find(x => !barkodlar(x.innerText).length && ad.length >= 8 && [...x.cells].some(c => yalin(c.innerText) === ad));
      if (!tr) return { ok: false };
      const b = butonlar(BILGI, tr)[0];
      if (b) return { ...bas(b), bilgi: true };
      const r = [...tr.querySelectorAll('input[type=radio],input[type=checkbox]')].find(x => !x.disabled);
      if (!r) return { ok: false, secilemez: true };
      if (!r.checked) r.click();
      return { ok: true };
    }
    if (islem === 'bilgi') {
      // Önce kutucuğun yanındaki buton, sonra sayfadaki buton. v.yalnizKutu: kutucuk olmayan sayfaya bakılmaz
      const i = kutu();
      if (v.yalnizKutu && !i) return { ok: false };
      const b = (i && butonlar(BILGI, bolum(i))[0]) || butonlar(BILGI)[0];
      return b ? bas(b) : { ok: false };
    }
    if (islem === 'geri') {
      if (kutu() || !bilgiOku()) return { ok: false };
      const b = butonlar(['GERIDON', 'GERI', 'KAPAT'])[0];
      return b ? bas(b) : { ok: false };
    }
    // Tanı: yalnız sayfa yapısı. Kutuların içi ve tablo hücreleri (hasta bilgisi olabilir) alınmaz.
    const kisa = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 40).replace(/\d{6,}/g, '***');
    return {
      sayfa: location.pathname.split('/').pop(),
      butonlar: [...document.querySelectorAll(TIKLANIR)].filter(visible).filter(el => el.tagName !== 'A').slice(0, 60).map(el => kisa(yazi(el))),
      alanlar: [...document.querySelectorAll('input,select')].filter(i => !i.matches('[type=hidden],[type=button],[type=submit],[type=image]') && visible(i)).slice(0, 40).map(i => [i.type, i.id, i.name].map(kisa).join('|')),
      basliklar: [...document.querySelectorAll('th')].filter(visible).slice(0, 40).map(x => kisa(x.innerText)),
      etkenYazisi: ETKEN.test(buyuk(document.body.innerText)), kutucuk: (k => k ? kisa(anahtar(k)) || 'adsız' : '')(kutu()), yaziKutusu: !!window.__milIstem,
      ilacLinkleri: [...document.querySelectorAll('a')].filter(visible).map(a => kisa(yazi(a))).filter(x => /^ILAC/.test(buyuk(x))).slice(0, 10),
      etkenEtiketleri: [...document.querySelectorAll('td,th,label,span')].filter(h => h.textContent.length < 60 && ETKEN.test(buyuk(h.textContent))).slice(0, 5).map(h => kisa(h.textContent)), uyari: kisa(window.__milUyari)
    };
  }

  const api = { pageIlacKod, pageFill, pageRead, pageEkSutun, pageSecim, pageGiris, pageButon, pageRapor, pageYenidenGiris, pageGunluk, pageTamBoy, pageTamBoyGeri };
  root.MedulaPage = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
