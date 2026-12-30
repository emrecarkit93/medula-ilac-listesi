// İlaç listesi kuralları. Medula'dan bağımsızdır, testle doğrulanır.
(function (root) {
  'use strict';

  const DAY = 86400000;
  const TR_MAP = { 'İ': 'I', 'I': 'I', 'ı': 'I', 'i': 'I', 'Ş': 'S', 'ş': 'S', 'Ğ': 'G', 'ğ': 'G', 'Ü': 'U', 'ü': 'U', 'Ö': 'O', 'ö': 'O', 'Ç': 'C', 'ç': 'C' };

  // Karşılaştırma için: Türkçe harfleri sadeleştir, büyük harf yap, boşlukları tekle.
  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/[İIıiŞşĞğÜüÖöÇç]/g, c => TR_MAP[c])
      .toUpperCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // ---------- Tarih ----------
  function ymd(y, m, d) { return new Date(Date.UTC(y, m - 1, d)); }
  function valid(y, m, d) {
    const dt = ymd(y, m, d);
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? dt : null;
  }
  function today() { const n = new Date(); return ymd(n.getFullYear(), n.getMonth() + 1, n.getDate()); }
  function parseDate(s) {
    const t = String(s || '');
    let m = t.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
    if (m) return valid(+m[3], +m[2], +m[1]);
    m = t.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return valid(+m[1], +m[2], +m[3]);
    return null;
  }
  function addDays(d, n) { return new Date(d.getTime() + n * DAY); }
  function addMonths(d, n) {
    const y = d.getUTCFullYear(), m = d.getUTCMonth() + n;
    const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), last)));
  }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function fmt(d) {
    if (!d) return '';
    const p = n => String(n).padStart(2, '0');
    return `${p(d.getUTCDate())}.${p(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}`;
  }
  const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  function gunAdi(d) { return GUNLER[d.getUTCDay()]; }

  // "01.01.2026" veya "20.03.2026 - 22.03.2026" satırlarından tatil kümesi.
  function parseHolidays(text) {
    const set = new Set();
    for (const raw of String(text || '').split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const dates = [...line.matchAll(/(\d{1,2})\.(\d{1,2})\.(\d{4})/g)]
        .map(m => valid(+m[3], +m[2], +m[1])).filter(Boolean);
      if (dates.length === 1) set.add(iso(dates[0]));
      else if (dates.length >= 2) {
        for (let d = dates[0]; d <= dates[1]; d = addDays(d, 1)) set.add(iso(d));
      }
    }
    return set;
  }
  function isWorkday(d, hol) {
    const w = d.getUTCDay();
    return w !== 0 && w !== 6 && !hol.has(iso(d));
  }
  // Bugün dahil n. iş günü (bugün iş günü değilse sayım sonraki iş gününden başlar).
  function workdayLimit(start, n, hol) {
    let d = start, c = 0;
    for (let i = 0; i < 400; i++) {
      if (isWorkday(d, hol) && ++c >= n) return d;
      d = addDays(d, 1);
    }
    return d;
  }

  // ---------- Doz ve kutu ----------
  // "2 x 1" + "Günde" -> { a:2, b:1, gunluk:2, etiket:'Günde 2x1' }
  function parseDose(dozText, periyotText) {
    const num = '(\\d+(?:[.,]\\d+)?)';
    const re = new RegExp(num + '\\s*[X×*]\\s*' + num);
    const all = norm((dozText || '') + ' ' + (periyotText || ''));
    const m = all.match(re);
    if (!m) return null;
    const a = parseFloat(m[1].replace(',', '.'));
    const b = parseFloat(m[2].replace(',', '.'));
    const units = [
      [/(\d+)?\s*(GUNDE|GUNLUK|GUN)\b/, 1, 'Günde'],
      [/(\d+)?\s*(HAFTADA|HAFTALIK|HAFTA)\b/, 7, 'Haftada'],
      [/(\d+)?\s*(AYDA|AYLIK|AY)\b/, 30, 'Ayda'],
      [/(\d+)?\s*(YILDA|YILLIK|YIL)\b/, 365, 'Yılda']
    ];
    const rest = all.replace(m[0], ' ');
    let unitDays = 1, word = 'Günde', count = 1;
    for (const [rx, days, w] of units) {
      const pm = rest.match(rx);
      if (pm) { count = pm[1] ? parseInt(pm[1], 10) || 1 : 1; unitDays = days; word = w; break; }
    }
    const show = x => String(x).replace('.', ',');
    const etiket = (count > 1 ? `${count} ${word}` : word) + ` ${show(a)}x${show(b)}`;
    return { a, b, gunluk: (a * b) / (unitDays * count), etiket };
  }

  // Kutudaki adet: önce sütundan, yoksa ilaç adından ("30 FILM TABLET", "28 KAPSUL").
  function parseBoxSize(name, explicit) {
    const e = parseFloat(String(explicit || '').replace(',', '.'));
    if (e > 0) return e;
    const n = norm(name);
    const mod = '(?:(?:FILM|ENTERIK|EFERVESAN|CIGNEME|AGIZDA|DAGILAN|DAGILABILIR|SUDA|UZATILMIS|MODIFIYE|KONTROLLU|SALIMLI|SALINIMLI|SERT|YUMUSAK|JELATIN|KAPLI|MIKROPELLET|PELLET|ORAL|DILALTI|BUKKAL|YUM|KONT|KONTR|SAL|UZT|UZAT|MOD|RETARD|DAG|EFF|EFERV|CIG|ENT|KPL|MR|SR|XR|XL|CR|ER|LA)\\s*)*';
    const form = '(?:TABLETI|TABLET|TBL|TB|TAB|F\\.?\\s?TB|FTB|FT|KAPSULU|KAPSUL|KAPS|KAP|KPS|DRAJE|SASE|PASTIL|ADET|STRIP|STRIBI|STRIPI|CUBUK)';
    const re = new RegExp('(\\d+)\\s*' + mod + form + '(?![A-Z])', 'g');
    let last = null, m;
    while ((m = re.exec(n))) last = m;
    return last ? parseInt(last[1], 10) : null;
  }

  // ---------- Tıbbi malzeme (şeker ölçüm çubuğu, insülin iğne ucu) ----------
  // kod: raporda aranacak SGK kodu, ifade: raporda aranacak ad
  const MALZEME = {
    seker: { ad: 'Şeker ölçüm cihazı ve çubukları', kod: 'SGKF0A', kodRx: /SGKF[O0]A/, ifade: 'SEKER OLCUM',
      adRx: /(^|[^A-Z])(STRIP|STRIB|STR\.|BLOOD GLUCOSE|KAN SEKER|KAN GLUKOZ|OLCUM CUBU|TEST CUBU|GLUKOZ TEST)/ },
    igne: { ad: 'İnsülin kalem iğne ucu', kod: 'SGKF5M', kodRx: /SGKF5M/, ifade: 'IGNE UCU',
      adRx: /(^|[^A-Z])(IGNE( |$|SI|LERI)|IGNE UCU|KALEM UCU|PEN NEEDLE)/ }
  };
  function malzemeTuru(ad) {
    const n = norm(ad);
    for (const [k, m] of Object.entries(MALZEME)) if (m.adRx.test(n)) return k;
    return null;
  }
  // Uzun veya okunamayan etken madde adlarını kısaltır (ör. aşılarda suş adları)
  const ASI = { J07BB: 'grip (influenza) aşısı', J07AL: 'pnömokok aşısı', J07BC: 'hepatit aşısı', J07AM: 'tetanoz aşısı',
    J07BM: 'HPV aşısı', J07BK: 'suçiçeği/zona aşısı', J07AJ: 'boğmaca aşısı', J07BD: 'kızamık aşısı' };
  function etkenKisa(etken, atc) {
    const a = norm(atc).replace(/\s/g, '');
    if (/^J07/.test(a)) return ASI[a.slice(0, 5)] || 'aşı';
    const e = String(etken || '').replace(/\s+/g, ' ').trim();
    return e.length > 80 ? e.slice(0, 77) + '...' : e;
  }

  // ---------- Sınıflandırma ----------
  // Grip aşıları (Vaxigrip grubu): ATC J07BB. ATC bilinmiyorsa ilaç adına bakılır.
  const GRIP_ASI_RE = /(^|[^A-Z0-9])(VAXIGRIP|INFLUVAC|FLUARIX|EFLUELDA|ANFLU|AGRIPPAL|INFLEXAL)/;
  const gripAsisi = d => /^J07BB/.test(norm(d.atc).replace(/\s/g, '')) || GRIP_ASI_RE.test(norm(d.ad));
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function hasKeyword(nameN, list) {
    return (list || []).some(k => {
      const kn = norm(k);
      return kn && new RegExp('(^|[^A-Z0-9])' + esc(kn)).test(nameN);
    });
  }
  function classify(name, atc, s, etken) {
    const n = norm(name);
    const a = norm(atc).replace(/\s/g, '');
    const kw = s.anahtarlar || {}, at = s.atc || {};
    const atcIs = list => !!a && (list || []).some(p => p && a.startsWith(norm(p)));
    if (/^J07/.test(a) || GRIP_ASI_RE.test(n)) return 'asi';
    const solid = /(^|[^A-Z])(TABLETI?|TBL?|TAB|FTB|KAPSULU?|KAP|DRAJE)(?![A-Z])/.test(n);
    // Antiasitler (Rennie gibi) akut mide ilacıdır: 3 aylık hesaplanmaz, 1 kutu
    if (atcIs(at.mideAkut) || hasKeyword(n, kw.antiasit)) return 'mideAkut';
    if (atcIs(at.mide) || hasKeyword(n, kw.mide)) return hasKeyword(n, kw.mideAkut) ? 'mideAkut' : 'mide';
    if (atcIs(at.grip) || hasKeyword(n, kw.grip) || (etken && hasKeyword(norm(etken), kw.grip))) return 'grip';
    if (atcIs(at.akut) || hasKeyword(n, kw.akut)) return 'akut';
    if (!solid && hasKeyword(n, kw.akutForm)) return 'akut';
    if (atcIs(at.antibiyotik) || hasKeyword(n, kw.antibiyotik)) return 'antibiyotik';
    if (atcIs(at.kas) || hasKeyword(n, kw.kas)) return 'kas';
    // Ateş düşürücü ağrı kesiciler (parasetamol, metamizol vb.) öteki ağrı kesicilerden önce bakılır
    if (atcIs(at.ates) || hasKeyword(n, kw.ates)) return 'ates';
    if (atcIs(at.agri) || hasKeyword(n, kw.agri)) return 'agri';
    return 'diger';
  }
  // İlaç, Ayarlar'daki gruplardan birinde mi (ATC kodu, ilaç adı veya etken madde)
  function gruptaMi(d, grup, s) {
    const a = norm(d.atc).replace(/\s/g, '');
    const kelime = (s.anahtarlar || {})[grup];
    return (!!a && ((s.atc || {})[grup] || []).some(p => p && a.startsWith(norm(p))))
      || hasKeyword(norm(d.ad), kelime) || (!!d.etken && hasKeyword(norm(d.etken), kelime));
  }
  const KATEGORI_ADI = {
    antibiyotik: 'antibiyotik', agri: 'ağrı kesici', ates: 'ağrı kesici / ateş düşürücü', kas: 'kas gevşetici', mide: 'mide koruyucu',
    mideAkut: 'akut mide ilacı', grip: 'grip / soğuk algınlığı ilacı', akut: 'akut ilaç', malzeme: 'tıbbi malzeme', asi: 'aşı', diger: ''
  };

  // Tiyokolşikosid (kas gevşetici) içeren ilaç. Etken maddeden bakılır (ör. MUSCOFLEX DUO, DEXCORIL, MAJEZIK DUO).
  const TIYO_RE = /TIYOKOLSIKO[SZ]ID|THIOCOLCHICOSID/;
  function tiyoIcerir(d) {
    return TIYO_RE.test(norm(d.etken || '')) || TIYO_RE.test(norm(d.ad || ''));
  }

  // ---------- Medula tablosu -> ilaç kayıtları ----------
  function mapColumns(headers, aliases) {
    const H = headers.map(norm);
    const order = ['verilebilecek', 'alim', 'periyotBirim', 'periyot', 'rapor', 'barkod', 'atc', 'kutuBoyu', 'adet', 'doz', 'ad'];
    const map = {}, used = new Set();
    for (const pass of ['exact', 'contains']) {
      for (const f of order) {
        if (map[f] != null) continue;
        const al = (aliases[f] || []).map(norm).filter(Boolean).sort((x, y) => y.length - x.length);
        for (const a of al) {
          const idx = H.findIndex((h, i) => !used.has(i) && (pass === 'exact' ? h === a : h.includes(a)));
          if (idx >= 0) { map[f] = idx; used.add(idx); break; }
        }
      }
    }
    return map;
  }
  function isRaporlu(text) {
    const t = norm(text);
    if (!t) return false;
    if (/^(-+|YOK|HAYIR|0|RAPORSUZ.*|FALSE|NONE)$/.test(t)) return false;
    return true;
  }
  function rowsToDrugs(table, aliases) {
    const map = mapColumns(table.headers || [], aliases || {});
    const get = (row, f) => (map[f] != null ? String(row[map[f]] == null ? '' : row[map[f]]).trim() : '');
    const drugs = [];
    for (const row of table.rows || []) {
      let ad = get(row, 'ad');
      let barkod = get(row, 'barkod');
      // Medula ilaç adının sonuna barkodu ekler: "... (8699786030367)". Barkod yoksa "(0)" yazar.
      const bm = ad.match(/\s*\((\d{8,14}|0+)\)\s*$/);
      if (bm) { ad = ad.slice(0, bm.index).trim(); if (!barkod && !/^0+$/.test(bm[1])) barkod = bm[1]; }
      if (!ad) continue;
      const vText = get(row, 'verilebilecek');
      drugs.push({
        ad,
        satirlar: [(row || []).map(c => String(c == null ? '' : c)).join('\u0001')],  // Medula satırının anahtarı
        verilebilecekText: vText,
        verilebilecek: parseDate(vText),
        alim: get(row, 'alim'),
        dozText: get(row, 'doz'),
        periyotText: (get(row, 'periyot') + ' ' + get(row, 'periyotBirim')).trim(),
        raporText: get(row, 'rapor'),
        raporlu: map.rapor != null ? isRaporlu(get(row, 'rapor')) : null,
        barkod,
        atc: get(row, 'atc'),
        kutuBoyuText: get(row, 'kutuBoyu'),
        adetText: get(row, 'adet')
      });
    }
    return { drugs, map };
  }

  // İlacın dozu (ör. "50 MCG", "500 MG+60 MG"). Kutudaki tablet sayısı ve hacim (ML, G) alınmaz.
  function dozlar(ad) {
    const n = norm(ad).replace(/,/g, '.');
    const out = [];
    for (const m of n.matchAll(/(\d+(?:\.\d+)?)\s*(MG|MCG|MIKROGRAM|UG|IU|UI|IU\/ML|MG\/ML)(?![A-Z])/g)) out.push(parseFloat(m[1]) + m[2].replace('MIKROGRAM', 'MCG').replace('UG', 'MCG'));
    for (const m of n.matchAll(/%\s*(\d+(?:\.\d+)?)/g)) out.push('%' + parseFloat(m[1]));
    return out.sort().join('+');
  }
  // Aynı tedavi: aynı etken madde (yoksa ATC kodu, o da yoksa ilaç adının ilk kelimesi) ve aynı doz.
  // Ör. TRIBEKSOL 30 FTB ile TRIBEKSOL 50 FTB aynı ilaçtır. EUTHYROX 25 MCG ile 50 MCG ayrıdır.
  function tedaviAnahtari(d) {
    if (d.malzeme) return null;
    const ilk = (norm(d.ad).match(/[A-Z]{3,}/) || [''])[0];
    const e = d.etken ? 'E' + norm(d.etken) : (d.atc && String(d.atc).length >= 7 ? 'A' + norm(d.atc) : (ilk ? 'N' + ilk : null));
    return e ? e + '|' + dozlar(d.ad) : null;
  }

  // Aynı ilaç birden çok satırda varsa en geç "verilebileceği tarih"li satır kalır.
  // Aynı ilacın başka kutu boyutu (ör. 30 ve 50 tablet) da aynı ilaç sayılır.
  function dedupe(drugs) {
    const sonra = (d, p) => d.verilebilecek && (!p.verilebilecek || d.verilebilecek > p.verilebilecek);
    const birles = (a, b) => [...new Set([...(a || []), ...(b || [])])];
    // Son alım: alım tarihi en geç olan satır (tarih yoksa verilebileceği tarih). Adedi kutu sayısı için saklanır.
    const alimT = d => parseDate(d.alim) || d.verilebilecek || null;
    const adetSay = d => { const n = parseInt(String(d.adetText || '').replace(/\D/g, ''), 10); return n > 0 && n < 100 ? n : null; };
    const sonAlim = (a, b) => !a ? b : !b ? a : ((alimT(b) || 0) > (alimT(a) || 0) ? b : a);
    const m = new Map(), anah = new Map(), son = new Map();
    for (const d of drugs) {
      const k = d.barkod ? 'B' + norm(d.barkod) : 'N' + norm(d.ad);
      const p = m.get(k);
      anah.set(k, birles(anah.get(k), d.satirlar));
      if (adetSay(d)) son.set(k, sonAlim(son.get(k), d));
      if (!p || sonra(d, p)) m.set(k, d);
    }
    for (const [k, d] of m) { const s0 = son.get(k); if (s0) m.set(k, { ...d, sonAdet: adetSay(s0), sonAlimT: alimT(s0) }); }
    const g = new Map(), tek = [];
    for (const [k0, d0] of m) {
      const d = { ...d0, ayniIlac: [], satirlar: anah.get(k0) };
      const k = tedaviAnahtari(d);
      if (!k) { tek.push(d); continue; }
      const p = g.get(k);
      if (!p) { g.set(k, d); continue; }
      const [kalan, giden] = sonra(d, p) ? [d, p] : [p, d];
      // Aynı ilacın diğer kutusu daha sonra alındıysa onun adedi esas alınır
      if (giden.sonAdet && (!kalan.sonAdet || (giden.sonAlimT || 0) > (kalan.sonAlimT || 0))) { kalan.sonAdet = giden.sonAdet; kalan.sonAlimT = giden.sonAlimT; }
      kalan.ayniIlac = [...kalan.ayniIlac, giden.ad, ...giden.ayniIlac].filter((x, i, a) => norm(x) !== norm(kalan.ad) && a.indexOf(x) === i);
      kalan.satirlar = birles(kalan.satirlar, giden.satirlar);
      g.set(k, kalan);
    }
    // Satır sırası korunur
    const kalanlar = new Set([...g.values(), ...tek]);
    return [...m.values()].map(d0 => [...kalanlar].find(d => d.barkod === d0.barkod && d.ad === d0.ad)).filter(Boolean);
  }

  // ---------- Kuralların uygulanması ----------
  function assess(d, ctx) {
    const s = ctx.settings;
    const kategori = d.malzeme ? 'malzeme' : classify(d.ad, d.atc, s, d.etken);
    const raporlu = d.raporlu === true;
    const doz = parseDose(d.dozText, d.periyotText);
    // Şeker ölçüm çubukları 50'lik kutudur
    const kutuBoyu = parseBoxSize(d.ad, d.kutuBoyuText) || (d.malzeme === 'seker' ? 50 : null);
    const out = {
      ad: d.ad, barkod: d.barkod || '', etken: d.etken || '', etkenKod: d.etkenKod || [], kodDb: d.kodDb || d.etkenKod || [], kodElle: !!d.kodElle, etkenElle: !!d.etkenElle, atc: d.atc || '', malzeme: d.malzeme || null, raporTakip: (String(d.raporText || '').match(/\d{6,}/) || [''])[0], raporlu, kategori, verilebilecek: d.verilebilecek, efektif: null,
      surekli: false, gun: null, doz, kutuBoyu, kutu: null, sonAdet: d.sonAdet || null, tiyo: tiyoIcerir(d), ucAyYok: gruptaMi(d, 'ucAyYok', s), listeDisi: gruptaMi(d, 'listeDisi', s), uyarilar: [], neden: null
    };
    if (d.raporlu == null) out.uyarilar.push('Rapor sütunu okunamadı, raporsuz kabul edildi');

    if (d.verilebilecek) {
      out.efektif = raporlu ? addDays(d.verilebilecek, -s.raporluGunOnce) : d.verilebilecek;
      out.surekli = d.verilebilecek >= ctx.surekliSinir;
      // Pinix, Lomotil ve Diafuryl grubu elle eklenince, sürekli kullanılsa da 3 aylık yazılmaz
      out.gun = out.surekli && !out.ucAyYok ? s.surekliGun : s.ilkAlimGun;
    }

    kutuHesapla(out, s);

    if (kategori === 'akut' && raporlu) out.uyarilar.push('Akut ilaç olabilir (sprey, gargara, krem vb.) ama raporlu, kontrol edin');
    if (ctx.mode === 'raporlu' && !raporlu) out.neden = 'Raporsuz ("İlaçlara bak" yalnız raporluları gösterir)';
    // Tiyokolşikosid içeren ilaçlar listeye girmez; "Listeye girmeyenler" bölümünden elle eklenir (1 kutu)
    else if (out.tiyo) out.neden = 'Tiyokolşikosid (kas gevşetici), gerekirse elle ekleyin';
    else if (out.listeDisi) out.neden = 'Dicetel grubu (listeye girmeyen ilaç), gerekirse elle ekleyin';
    else if (out.ucAyYok) out.neden = 'Pinix, Lomotil, Diafuryl grubu (listeye girmeyen ilaç), gerekirse elle ekleyin';
    else if (kategori === 'asi' && gripAsisi(d)) out.neden = 'Grip aşısı, gerekirse elle ekleyin';
    else if (kategori === 'grip') out.neden = 'Grip / soğuk algınlığı ilacı';
    else if (kategori === 'mideAkut' || (kategori === 'akut' && !raporlu)) out.neden = 'Akut ilaç (gargara, sprey, krem, balgam söktürücü vb.)';
    // Ateş düşürücü (ates) raporsuz da listeye girer (1 kutu)
    else if (!raporlu && ['antibiyotik', 'agri', 'kas'].includes(kategori)) out.neden = 'Raporsuz ' + KATEGORI_ADI[kategori];
    else if (!d.verilebilecek) out.neden = 'Verilebileceği tarih okunamadı' + (d.verilebilecekText ? ` ("${d.verilebilecekText}")` : '');
    else if (out.efektif > ctx.limit) out.neden = `Zamanı gelmedi (${fmt(out.efektif)} ${gunAdi(out.efektif)})`;
    // Aynı ilacın başka kutusu: listede tek satır kalır, en son alınan kutunun tarihi esas alınır
    out.ayniIlac = d.ayniIlac || [];
    out.satirlar = d.satirlar || [];
    if (out.ayniIlac.length) {
      const yazi = 'Aynı ilacın diğer kutusu: ' + out.ayniIlac.join(', ') + ' (en son alınan kutunun tarihi esas alındı)';
      if (out.neden) out.neden += '. ' + yazi; else out.uyarilar.push(yazi);
    }
    return out;
  }

  // Kutu sayısı: (günlük doz × gün) ÷ kutudaki adet, yukarı yuvarlanır.
  const SABIT_KUTU_GRUPLARI = ['grip', 'akut', 'mideAkut', 'antibiyotik', 'ates'];
  function kutuHesapla(out, s) {
    const { doz, kutuBoyu, kategori } = out;
    out.kutu = null;
    out.uyarilar = out.uyarilar.filter(u => !/okunamadı, kutuyu|okunamadı, son alımdaki|okunamadı, 1 kutu|en fazla \d+ kutu|^Dozu yazın|^Doz okunamadı$/.test(u));
    // Sabit kutu: doz, kutudaki adet ve 30/90 gün ne olursa olsun.
    // Ağrı kesici ve kas gevşetici 2 kutu; ateş düşürücü, grip, akut ilaç ve antibiyotik 1 kutu (Ayarlar'dan değişir).
    const sabit = out.tiyo ? (Number(s.akutKutu) || 1)
      : (kategori === 'agri' || kategori === 'kas') ? (Number(s.agriKasMaxKutu) || 2)
      : SABIT_KUTU_GRUPLARI.includes(kategori) ? (Number(s.akutKutu) || 1) : 0;
    out.sabitKutu = !!sabit;
    if (sabit) {
      out.kutu = Math.max(1, sabit);
      if (!doz) out.uyarilar.push(out.elle ? 'Dozu yazın (ör. 1x1)' : 'Doz okunamadı');
      return out;
    }
    if (doz && kutuBoyu && out.gun) {
      out.kutu = Math.max(1, Math.ceil(doz.gunluk * out.gun / kutuBoyu - 1e-9));
    } else if (!kutuBoyu && out.ucAyYok) {
      // Şurup gibi, kutudaki adedi olmayan ilaç: son alımdaki adet 3 aylık olabilir, 1 kutu yazılır
      out.kutu = 1;
      out.uyarilar.push('Kutudaki adet okunamadı, 1 kutu yazıldı');
    } else if (!kutuBoyu && out.sonAdet > 0) {
      // Kutudaki adet bilinmiyor: en son alımdaki kutu sayısı yazılır
      out.kutu = out.sonAdet;
      out.uyarilar.push(`Kutudaki adet okunamadı, son alımdaki adet yazıldı (${out.sonAdet} kutu)`);
    } else {
      if (!doz) out.uyarilar.push(out.elle ? 'Dozu yazın (ör. 1x1)' : 'Doz okunamadı, kutuyu elle girin');
      if (!kutuBoyu) out.uyarilar.push('Kutudaki adet okunamadı, kutuyu elle girin');
    }
    // Aşı: tek doz, 1 kutu
    if (kategori === 'asi') {
      out.kutu = 1;
      out.uyarilar = out.uyarilar.filter(u => !/okunamadı/.test(u));
    }
    return out;
  }

  // Aramadan elle eklenen ilaç: raporsuz, ilk alım (30 gün) kabul edilir.
  // d: { ad, barkod, etken, atc, malzeme, sgk, pasif, dozText }
  function elleIlac(d, opt) {
    const s = opt.settings;
    const out = assess(Object.assign({}, d, { raporlu: false, verilebilecek: null, raporText: '' }),
      { settings: s, mode: 'tum', limit: null, surekliSinir: null });
    out.neden = null;
    out.eklendi = true;
    out.elle = true;
    out.barkod = d.barkod || '';
    out.gun = s.ilkAlimGun;
    out.uyarilar = [];
    kutuHesapla(out, s);
    if (!out.tiyo && ['antibiyotik', 'agri', 'kas', 'akut', 'mideAkut', 'grip'].includes(out.kategori)) out.uyarilar.push(`Bu ilaç ${KATEGORI_ADI[out.kategori]}. Kurallara göre listeye girmez, elle eklendi`);
    if (out.tiyo && !out.uyarilar.some(u => /Tiyokol/.test(u))) out.uyarilar.push('Tiyokolşikosid içerir (kas gevşetici), 1 kutu eklendi');
    if (out.listeDisi || out.ucAyYok) out.uyarilar.push('Bu ilaç kurallara göre listeye girmez, elle eklendi');
    if (d.pasif) out.uyarilar.push('Ruhsatı pasif (piyasada olmayabilir)');
    if (d.sgk === false && !d.malzeme) out.uyarilar.push('SGK ödeme listesinde (EK-4/A) yok');
    return out;
  }
  // Elle eklenen ilacın dozu değişince doz ve kutu yeniden hesaplanır.
  // periyotText verilirse Medula'daki gibi ayrı alanlardan gelir (ör. "1 Günde", "2 Haftada").
  function elleDoz(it, dozText, s, periyotText) {
    const t = String(dozText || '').trim();
    if (periyotText != null) it.doz = t ? parseDose(/[X×*]/i.test(t) ? t : t + ' x 1', periyotText) : null;
    else it.doz = t ? parseDose(/[X×*]/i.test(t) ? t : t + ' x 1', /GUN|HAFTA|AY|YIL/.test(norm(t)) ? '' : 'Günde') : null;
    return kutuHesapla(it, s);
  }

  // İlaç adı ile arama. index: [{ ad, n (norm ad), e (norm etken), ... }]
  function ilacAra(index, q, limit) {
    const kel = norm(q).replace(/[^A-Z0-9%.,/ ]/g, ' ').split(' ').filter(Boolean);
    if (!kel.length || (kel.length === 1 && kel[0].length < 2)) return [];
    const bas = new RegExp('^' + esc(kel[0]));
    const kelBas = kel.map(k => new RegExp('(^|[^A-Z0-9])' + esc(k)));
    const bulunan = [];
    for (const x of index) {
      let puan = 0, tamam = true;
      for (let i = 0; i < kel.length; i++) {
        if (kelBas[i].test(x.n)) puan += 3;
        else if (x.n.includes(kel[i])) puan += 1;
        else if (x.e && kelBas[i].test(x.e)) puan += 1;
        else { tamam = false; break; }
      }
      if (!tamam) continue;
      if (bas.test(x.n)) puan += 10;
      if (x.pasif) puan -= 6;
      if (x.sgk === false && !x.malzeme) puan -= 2;
      bulunan.push({ x, puan });
    }
    bulunan.sort((a, b) => b.puan - a.puan || a.x.n.length - b.x.n.length || (a.x.n < b.x.n ? -1 : 1));
    return bulunan.slice(0, limit || 30).map(b => b.x);
  }

  function evaluate(drugs, opt) {
    const s = opt.settings;
    const t = opt.today || today();
    const hol = parseHolidays(s.tatiller);
    const ctx = {
      settings: s, mode: opt.mode || 'tum',
      limit: workdayLimit(t, s.isGunuSayisi, hol),
      surekliSinir: addMonths(t, -s.surekliAy)
    };
    const included = [], excluded = [];
    for (const [i, d] of dedupe(drugs).entries()) {
      const r = assess(d, ctx);
      r.sira = i;  // Medula tablosundaki sıra
      (r.neden ? excluded : included).push(r);
    }
    return { today: t, limit: ctx.limit, raporluLimit: addDays(ctx.limit, s.raporluGunOnce), included, excluded };
  }

  function trUpper(s) { return String(s || '').toLocaleUpperCase('tr-TR'); }

  // Listenin verisi: metin (formatList) ve yazıcı çıktısı (yazdir.js) bunu kullanır
  function listeVerisi(hasta, tarih, items, s, tc, not) {
    return {
      hasta: trUpper(hasta) || 'HASTA',
      tc: /^\d{11}$/.test(String(tc || '')) ? String(tc) : '',
      tarih: fmt(tarih),
      satirlar: items.map(it => {
        const show = s.tarihGoster === 'her-zaman' || (s.tarihGoster === 'gelecek' && it.efektif && it.efektif > tarih);
        return {
          ad: it.ad,
          kutu: it.kutu == null ? '?' : String(it.kutu),
          doz: it.doz ? it.doz.etiket : (it.kategori === 'asi' ? 'Tek doz' : 'Doz ?'),
          tarih: show && it.efektif ? fmt(it.efektif) : ''
        };
      }),
      not: String(not || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean)
    };
  }

  // tc verilirse hasta adının yanına yazılır: "AYŞE DENEME (TC: 12345678901) - İLAÇ LİSTESİ (16.12.2026)"
  function formatList(...a) {
    const v = listeVerisi(...a);
    const lines = [`${v.hasta}${v.tc ? ` (TC: ${v.tc})` : ''} - İLAÇ LİSTESİ (${v.tarih})`];
    v.satirlar.forEach((x, i) => lines.push(`${i + 1}. ${x.ad} - ${x.kutu} kutu - ${x.doz}${x.tarih ? ` - (${x.tarih})` : ''}`));
    // Liste notu: listenin altına "NOT:" ile eklenir
    if (v.not.length) lines.push('', 'NOT: ' + v.not[0], ...v.not.slice(1));
    return lines.join('\n');
  }

  // T.C. kimlik numarası kontrolü.
  function tcGecerli(tc) {
    if (!/^[1-9]\d{10}$/.test(tc)) return false;
    const d = tc.split('').map(Number);
    const tek = d[0] + d[2] + d[4] + d[6] + d[8];
    const cift = d[1] + d[3] + d[5] + d[7];
    const d10 = ((tek * 7 - cift) % 10 + 10) % 10;
    const d11 = d.slice(0, 10).reduce((x, y) => x + y, 0) % 10;
    return d[9] === d10 && d[10] === d11;
  }

  function mergeSettings(defaults, saved) {
    const out = JSON.parse(JSON.stringify(defaults));
    for (const [k, v] of Object.entries(saved || {})) {
      if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object') Object.assign(out[k], v);
      else if (v !== undefined) out[k] = v;
    }
    return out;
  }

  // Liste sürümü artınca varsayılan listelerdeki yeni kelimeleri kayıtlı listelere ekle.
  function listeleriGuncelle(ayar, kayitli, defaults) {
    if ((Number(kayitli && kayitli.listeSurum) || 1) >= defaults.listeSurum) return false;
    for (const grup of ['anahtarlar', 'atc', 'basliklar']) {
      for (const [k, liste] of Object.entries(defaults[grup] || {})) {
        const mevcut = Array.isArray(ayar[grup][k]) ? ayar[grup][k] : [];
        const set = new Set(mevcut.map(norm));
        ayar[grup][k] = mevcut.concat(liste.filter(x => !set.has(norm(x))));
      }
    }
    ayar.listeSurum = defaults.listeSurum;
    return true;
  }

  // ---------- Rapor kontrolü: ilacın etken maddesi raporda var mı ----------
  // Yazım farklarını giderir (clopidogrel = KLOPIDOGREL, hydrochlorothiazide = HIDROKLOROTIYAZID).
  function fonetik(w) {
    let t = norm(w).replace(/[^A-Z]/g, '');
    t = t.replace(/PH/g, 'F').replace(/TH/g, 'T').replace(/CH/g, 'K').replace(/QU/g, 'KV').replace(/X/g, 'KS')
      .replace(/C(?=[EIY])/g, 'S').replace(/C/g, 'K').replace(/Y/g, 'I').replace(/Z/g, 'S').replace(/W/g, 'V').replace(/(.)\1+/g, '$1');
    if (t.length > 5) t = t.replace(/E$/, '');
    return t;
  }
  const TUZ = new Set(['HIDROKLORUR', 'HKL', 'HIDROBROMUR', 'SODIUM', 'POTASIUM', 'MAGNESIUM', 'KALSIUM', 'FUMARAT', 'HEMIFUMARAT',
    'MALEAT', 'BESILAT', 'MESILAT', 'TARTARAT', 'SUKSINAT', 'SUKINAT', 'SITRAT', 'KITRAT', 'ASETAT', 'AKETAT', 'FOSFAT', 'SULFAT',
    'BISULFAT', 'HIDROJENSULFAT', 'MONOHIDRAT', 'DIHIDRAT', 'TRIHIDRAT', 'SESKIHIDRAT', 'SESKUIHIDRAT', 'HEMIHIDRAT', 'HIDRAT',
    'ANHIDR', 'ANHIDRAT', 'ANHIDRIT', 'ASIT', 'AKID', 'BROMUR', 'KLORUR', 'NITRAT', 'LAKTAT', 'GLUKONAT', 'PROPIONAT',
    'DIPROPIONAT', 'SILEKSETIL', 'MEDOKSOMIL', 'DISOPROKSIL', 'ERBUMIN', 'TOSILAT', 'OKSALAT', 'HIDROKSIT', 'KARBONAT',
    'TABLET', 'KAPSUL', 'ORAL', 'FORM', 'KOMBINASION', 'KOMBINASIONS', 'KOMBINATIONS', 'VITAMIN', 'VITAMINI', 'EKSKL', 'BASKA', 'DIGER']);
  // "VITAMIN D3" gibi adlarda harf ve rakam kısa olduğu için kaybolurdu, her vitamin birbirine benzerdi.
  // Bu yüzden harf ve rakam kelimenin başına yazılır (D3 -> DVITAMIN, B12 -> BLVITAMIN). Kolekalsiferol = D vitamini.
  function vitaminKelime(metin) {
    const ad = v => {
      const m = v.replace(/\s/g, '').match(/^([A-Z])(\d*)$/);
      const harf = m[1] === 'C' ? 'S' : m[1];
      return ` ${harf}${m[1] === 'B' && m[2] ? String.fromCharCode(64 + Math.min(26, Number(m[2]))) : ''}VITAMIN `;
    };
    return metin.replace(/\bVIT(?:AMIN)?\.?\s*(B\s?\d{1,2}|[ABCDEK]\d?)(?![A-Z0-9])/g, (_, v) => ad(v))
      .replace(/\b(B\d{1,2}|D3)\s+VITAMINI?(?![A-Z])/g, (_, v) => ad(v))
      .replace(/\b(?:KOLEKALSIFEROL|[CK]H?OLECALCIFEROL)\b/g, 'KOLEKALSIFEROL DVITAMIN');
  }
  // Etken maddeyi bileşenlerine ayırır; her bileşen için asıl kelimeler (tuz adları hariç).
  function etkenParcalari(etken) {
    return vitaminKelime(norm(etken)).split(/\s*(?:[,+\/;]|\bVE\b|\bAND\b|\bILE\b)\s*/).map(p => {
      const kel = p.split(/[^A-Z]+/).map(fonetik).filter(k => k.length >= 4);
      const asil = kel.filter(k => !TUZ.has(k));
      return asil.length ? asil : kel;
    }).filter(p => p.length);
  }
  const kelimeEs = (a, b) => a === b || (Math.min(a.length, b.length) >= 6 && (a.startsWith(b) || b.startsWith(a)));
  function raporKelimeleri(r) {
    const kaynak = (r.etkenler || []).join(' ') + ' ' + (r.metin || '');
    return [...new Set(vitaminKelime(norm(kaynak)).split(/[^A-Z]+/).map(fonetik).filter(k => k.length >= 4))];
  }
  function raporIceriyor(r, parcalar, kelimeler) {
    kelimeler = kelimeler || raporKelimeleri(r);
    return parcalar.length > 0 && parcalar.every(p => p.some(k => kelimeler.some(x => kelimeEs(k, x))));
  }

  // ---------- Benzer ilaçlar: etken maddesi aynı veya ortak olan ilaçlar ----------
  // SGK koduna bakılmaz: veritabanında ilgisiz iki ilaç aynı kodu taşıyabiliyor.
  const VITAMIN_ADI = [
    [/^(KOLEKALSIFEROL|ERGOKALSIFEROL)/, 'D'], [/^(TIAMIN|BENFOTIAMIN)/, 'B1'], [/^RIBOFLAVIN/, 'B2'], [/^PIRIDOKSIN/, 'B6'],
    [/^(SIANOKOBALAMIN|HIDROKSOKOBALAMIN|METILKOBALAMIN|MEKOBALAMIN|KOBALAMIN)/, 'B12'], [/^ASKORBIK/, 'C'], [/^TOKOFEROL/, 'E']
  ];
  // Tek başına etken maddeyi belirtmeyen kelimeler
  const GENEL = new Set(['VITAMIN', 'VITAMINI', 'VITAMINLER', 'INSULIN', 'ALFA', 'BETA', 'KOMBINATION', 'OTER', 'DRUGS', 'WIT', 'DIFERENT', 'SALTS',
    'HEKSAHIDRAT', 'PENTAHIDRAT', 'TETRAHIDRAT', 'HEPTAHIDRAT', 'MIKRONISE', 'SOLUSION', 'SOSELTI', 'SUSPANSION', 'EKSTRE', 'EKSTRESI', 'KURU', 'ESDEGER', 'KOMPLEKS',
    'INSAN', 'REKOMBINANT', 'INAKTIF', 'INAKTIV', 'ANTI', 'SUSUS', 'BENSIL', 'PROTEIN', 'MINERAL', 'MINERALS', 'PURIFIED', 'DISODIUM', 'TRISODIUM', 'HIDROLISE', 'SAFLASTIRILMIS']);
  const MINERAL = ['KALSIUM', 'MAGNESIUM', 'POTASIUM'];
  // -> [{ yazi, kel }]: kel ilk kelimesi asıl madde olan kelime listesi
  function etkenBilesenleri(etken) {
    const out = [];
    const ekle = (yazi, kel) => { if (!out.some(x => x.kel.join() === kel.join())) out.push({ yazi, kel }); };
    const vitamin = v => { v = /^D/.test(v) ? 'D' : v; ekle('vitamin ' + v, ['VIT_' + v]); return ' , '; };
    const metin = norm(etken).replace(/ASETIL\s+(?=S[AI]|C[IY])/g, 'ASETIL')
      .replace(/\bVIT(?:AMIN)?\.?\s*(B\s?\d{1,2}|[ACDEK]\d?)(?![A-Z0-9])/g, (_, v) => vitamin(v.replace(/\s/g, '')))
      .replace(/(^|[^A-Z0-9])(B\d{1,2}|D3)\s+VITAMINI?(?![A-Z])/g, (_, bas, v) => bas + vitamin(v));
    for (const p of metin.split(/[,+\/;()]|\s-\s|(?<=[A-Z0-9]{2})-(?=[A-Z]{4})|\b(?:VE|AND|OR|ILE|WITH)\b/)) {
      const kel = p.split(/[^A-Z]+/).map(fonetik).filter(k => k.length >= 4 && !GENEL.has(k));
      const asil = kel.filter(k => !TUZ.has(k)).map(k => (/^(FERIK|FEROS)$/.test(k) ? 'DEMIR' : k === 'SINK' ? 'SINKO' : k));
      const vit = asil.length && VITAMIN_ADI.find(([rx]) => rx.test(asil[0]));
      const yazi = p.replace(/^[\s%\d.]+/, '').replace(/\s+/g, ' ').trim().toLocaleLowerCase('en');
      if (vit) vitamin(vit[1]);
      else if (asil.length) ekle(yazi, asil);
      else if (kel.length) ekle(yazi, [MINERAL.find(m => kel.includes(m)) || kel.join(' ')]);
    }
    return out;
  }
  // Aynı madde: birebir aynı ad veya tuz adı bitişik yazılmış uzun ad (ör. ROSUVASTATINKALSIUM). B1 ile B12 ayrıdır.
  const maddeEs = (a, b) => a === b || (!/[_ ]/.test(a + b) && Math.min(a.length, b.length) >= 9 && (a.startsWith(b) || b.startsWith(a)));
  // Ortak etken maddelerin adları. Ortak madde yoksa boş dizi.
  function ortakEtken(a, b) {
    const atc = d => norm(d.atc).replace(/\s/g, '');
    const ayniAtc = atc(a).length >= 7 && atc(a) === atc(b);
    if (a.malzeme || b.malzeme) return [];
    if (/^J07/.test(atc(a)) || /^J07/.test(atc(b))) return ayniAtc ? [a.etken || atc(a)] : [];
    const ba = etkenBilesenleri(a.etken), bb = etkenBilesenleri(b.etken);
    const ortak = ba.filter(x => bb.some(y => maddeEs(x.kel[0], y.kel[0]))).map(x => x.yazi);
    if (ortak.length) return ortak;
    if (ayniAtc) return [a.etken || b.etken || atc(a)];
    // Etken maddesi bilinmeyen ilaçta marka adına bakılır (ör. APIKOBAL ile APIKOBAL PLUS)
    const marka = d => (norm(d.ad).match(/^(?=[A-Z-]{4})(?:[A-Z]{1,3}-)?[A-Z]{3,}/) || [''])[0];
    return (!ba.length || !bb.length) && marka(a) && marka(a) === marka(b) ? ['aynı marka: ' + marka(a)] : [];
  }
  // Listedeki benzer ilaç çiftleri: [{ a, b, ortak }]
  function benzerIlaclar(items) {
    const out = [];
    items.forEach((a, i) => items.slice(i + 1).forEach(b => {
      const ortak = ortakEtken(a, b);
      if (ortak.length) out.push({ a, b, ortak });
    }));
    return out;
  }

  // SGK etken madde kodları (SGKF98 gibi). O harfi ile 0 rakamı farklı kodlardır.
  const KOD_RX = /\bSGK[A-Z0-9]{3}\b/g;
  function kodlariBul(metin) { return String(metin || '').toUpperCase().match(KOD_RX) || []; }
  function raporKodlari(r) { return new Set(kodlariBul((r.etkenler || []).join(' ') + ' ' + (r.metin || ''))); }
  // İlacın etken madde kodları: etken alanına elle kod yazıldıysa o kod, yoksa veritabanındaki kodlar.
  function ilacKodlari(d) {
    const elle = kodlariBul(d.etken);
    if (elle.length) return [...new Set(elle)];
    const k = Array.isArray(d.etkenKod) ? d.etkenKod.join(' ') : d.etkenKod;
    return [...new Set(kodlariBul(k))];
  }

  // drugs: listeye girenler; raporlar: [{no, takip, baslangic, bitis, etkenler, metin}]
  // Önce etken madde kodları karşılaştırılır. İlacın kodu yoksa etken madde adı ile aranır.
  function raporKontrol(drugs, raporlar, opt) {
    opt = opt || {};
    const t = opt.today || today();
    const ay = opt.ay == null ? 3 : opt.ay;
    const sinir = addMonths(t, ay);
    const rs = (raporlar || []).map(r => ({ ...r, bitisT: parseDate(r.bitis), basT: parseDate(r.baslangic), kel: raporKelimeleri(r), kod: raporKodlari(r) }));
    return drugs.map(d => {
      const out = { ad: d.ad, etken: d.etken || '', raporlu: !!d.raporlu, durum: 'yok', raporlar: [], bitis: null, kalanGun: null, not: '', uyari: false,
        kodlar: [], kod: '', eslesme: '', kodUyari: false, ogrenilenKod: '' };
      const m = d.malzeme && MALZEME[d.malzeme];
      const kodlar = m ? [] : ilacKodlari(d);
      const elleKod = !m && kodlariBul(d.etken).length > 0;
      const parcalar = m || elleKod ? [] : etkenParcalari(d.etken || '');
      out.kodlar = kodlar;
      if (m) out.etken = `${m.ad} (${m.kod})`;
      if (!m && !parcalar.length && !kodlar.length) {
        out.durum = 'bilinmiyor';
        out.not = 'Etken madde bilinmiyor, raporu elle kontrol edin.';
        out.uyari = true;
        return out;
      }
      let es;
      if (m) {
        es = rs.filter(r => {
          const metin = norm((r.etkenler || []).join(' ') + ' ' + (r.metin || ''));
          return m.kodRx.test(metin.replace(/[^A-Z0-9]/g, '')) || metin.includes(m.ifade);
        });
        out.eslesme = 'malzeme';
      } else {
        const kodEs = kodlar.length ? rs.filter(r => kodlar.some(k => r.kod.has(k))) : [];
        if (kodEs.length) {
          es = kodEs;
          out.eslesme = 'kod';
        } else {
          es = parcalar.length ? rs.filter(r => raporIceriyor(r, parcalar, r.kel)) : [];
          out.eslesme = es.length ? 'ad' : '';
          // Rapor kodlu, ilaç kodlu, ama kod uyuşmuyor: ad ile bulunsa da dikkat gerekir.
          if (es.length && kodlar.length && es.some(r => r.kod.size)) out.kodUyari = true;
          // İlacın kodu yok: raporda etken madde adı eşleşen satırın kodu öğrenilir
          if (es.length && !kodlar.length && !elleKod) out.ogrenilenKod = koduOgren(es, parcalar);
        }
      }
      out.raporlar = es.map(r => ({ no: r.takip || r.no || '', bitis: r.bitisT ? fmt(r.bitisT) : (r.bitis || '') }));
      if (!es.length) {
        const kodYazi = kodlar.length ? `, kod ${kodlar.join(' / ')}` : '';
        const ne = m ? `${m.ad} (${m.kod})` : `Etken madde (${d.etken || kodlar.join(' / ')}${elleKod ? '' : kodYazi})`;
        out.not = d.raporlu ? `${ne} hastanın raporlarında bulunamadı.` : `Açılan raporlarda yok (raporsuz, ${m ? 'malzeme' : 'etken madde'}: ${m ? m.ad + ' ' + m.kod : (d.etken || '') + (elleKod ? '' : kodYazi)}).`;
        out.uyari = !!d.raporlu;
        return out;
      }
      out.durum = 'var';
      // En geç biten rapor esas alınır
      const tarihli = es.filter(r => r.bitisT).sort((a, b) => b.bitisT - a.bitisT);
      const r = tarihli[0] || es[0];
      if (out.eslesme === 'kod') out.kod = kodlar.filter(k => es.some(x => x.kod.has(k))).join(' / ');
      const kimlik = [r.takip || r.no ? 'rapor ' + (r.takip || r.no) : '', out.kod ? 'kod ' + out.kod : ''].filter(Boolean).join(', ');
      const no = kimlik ? ` (${kimlik})` : '';
      if (!r.bitisT) { out.durum = 'tarihsiz'; out.not = `Raporda var${no}, ama bitiş tarihi okunamadı. Raporun bitiş tarihini kontrol edin.`; out.uyari = true; return kodNotu(out); }
      out.bitis = r.bitisT;
      out.kalanGun = Math.round((r.bitisT - t) / DAY);
      if (r.bitisT < t) {
        out.durum = 'bitmis';
        out.not = `Raporun süresi dolmuş${no}: bitiş ${fmt(r.bitisT)}. Rapor yenilenmeli.`;
        out.uyari = true;
      } else if (r.bitisT < sinir) {
        out.durum = 'az';
        out.not = `Raporun bitimine ${out.kalanGun} gün kaldı${no}: bitiş ${fmt(r.bitisT)}. Rapor yenilenmeli.`;
        out.uyari = true;
      } else {
        out.not = `Raporda var${no}, bitiş ${fmt(r.bitisT)}.`;
      }
      return kodNotu(out);
    });
  }
  // Raporun etken madde satırlarında ilacın etken maddesi ile birebir eşleşen satırın kodunu verir.
  // Satırdaki etken madde sayısı ilacınki ile aynı olmalı (ör. timolol, latanoprost+timolol satırını almaz).
  // Birden çok farklı kod çıkarsa öğrenilmez.
  function koduOgren(raporlar, parcalar) {
    const bulunan = new Set();
    for (const r of raporlar) {
      for (const satir of r.etkenler || []) {
        const kod = kodlariBul(satir);
        if (kod.length !== 1) continue;
        const ad = String(satir).toUpperCase().split(kod[0]).slice(1).join(' ');
        const arti = (ad.match(/\+/g) || []).length;
        if (arti + 1 !== parcalar.length) continue;
        const kel = [...new Set(norm(ad).split(/[^A-Z]+/).map(fonetik).filter(k => k.length >= 4))];
        if (parcalar.every(p => p.some(k => kel.some(x => kelimeEs(k, x))))) bulunan.add(kod[0]);
      }
    }
    return bulunan.size === 1 ? [...bulunan][0] : '';
  }
  function kodNotu(out) {
    if (!out.kodUyari) return out;
    out.not += ` Dikkat: ilacın etken madde kodu (${out.kodlar.join(' / ')}) raporda yok, rapor etken madde adı ile eşleşti. Medula ilacı kabul etmeyebilir, raporu kontrol edin.`;
    out.uyari = true;
    return out;
  }

  const api = {
    norm, parseDate, addDays, addMonths, fmt, iso, gunAdi, today, ymd, parseHolidays, isWorkday,
    workdayLimit, parseDose, parseBoxSize, classify, mapColumns, rowsToDrugs, dedupe, tedaviAnahtari, evaluate,
    formatList, listeVerisi, tcGecerli, mergeSettings, listeleriGuncelle, trUpper, KATEGORI_ADI,
    fonetik, etkenParcalari, raporIceriyor, raporKontrol, raporKodlari, ilacKodlari, kodlariBul, raporKelimeleri, MALZEME, malzemeTuru, etkenKisa,
    etkenBilesenleri, benzerIlaclar, kutuHesapla, elleIlac, elleDoz, ilacAra
  };
  root.MedulaRules = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
