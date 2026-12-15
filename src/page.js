// Medula sayfasının içinde (her çerçevede) çalışan fonksiyonlar.
// Her fonksiyon kendi içinde tamdır: program onları metne çevirip sayfaya gönderir.
(function (root) {
  'use strict';

  // T.C. numarasını "Reçete Sahibi T.C." alanına yazar ve "İlaç" butonuna basar.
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
    let btn = null;
    if (cfg.ilacSecici) btn = document.querySelector(cfg.ilacSecici);
    if (!btn) {
      const ir = input.getBoundingClientRect();
      const cands = [...document.querySelectorAll('button,input[type=button],input[type=submit],input[type=image],a,[role=button],[onclick]')]
        .filter(visible)
        .filter(el => norm(el.value || el.textContent || el.title || el.alt).replace(/[^A-Z]/g, '') === 'ILAC')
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
      if (hi < 0 || rows[hi].querySelector('.mil-ek') || /RAPORLU RECETE GIRIS/.test(norm(rows[hi].textContent))) continue;
      const hc = [...rows[hi].cells];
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
        const cells = [...r.cells];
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

  // Giriş sayfasında kullanıcı adı ve şifre alanlarını doldurur (boşsa). Giriş butonuna basmaz.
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
    return true;
  }

  const api = { pageFill, pageRead, pageEkSutun, pageGiris };
  root.MedulaPage = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
