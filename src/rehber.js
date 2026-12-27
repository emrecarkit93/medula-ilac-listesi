// Hasta rehberi: T.C. ve ad. Arama ve içe aktarma (Excel'den yapıştırma veya CSV).
// Program verileri internete göndermez. TEBEOS veritabanına dokunulmaz.
'use strict';
const R = require('./rules');

const temizAd = s => R.trUpper(String(s || '').replace(/\s+/g, ' ').trim());

// Rehbere ekle veya güncelle. rehber: { [tc]: { ad, son, not } }
// Var olan not korunur. not verilirse (boş değilse) yazılır.
function ekle(rehber, tc, ad, tarih, not) {
  ad = temizAd(ad);
  if (!R.tcGecerli(tc) || !ad) return 'atlandi';
  const eski = rehber[tc];
  const yeniNot = notTemizle(not) || (eski && eski.not) || '';
  rehber[tc] = { ad, son: tarih || (eski && eski.son) || '' };
  if (yeniNot) rehber[tc].not = yeniNot;
  if (!eski) return 'eklendi';
  return eski.ad === ad && (eski.not || '') === yeniNot ? 'ayni' : 'guncellendi';
}

const notTemizle = n => String(n == null ? '' : n).replace(/\s+/g, ' ').trim().slice(0, 500);

// Hastanın notunu yaz veya sil (boş not silinir)
function notYaz(rehber, tc, not) {
  const h = rehber[tc];
  if (!h) return false;
  const n = notTemizle(not);
  if (n) h.not = n; else delete h.not;
  return true;
}

// 30 000 hastada hızlı arama için normalleştirilmiş adlar önbellekte tutulur
const normOnbellek = new Map();
function normKelimeler(ad) {
  let k = normOnbellek.get(ad);
  if (!k) { k = R.norm(ad).split(' '); if (normOnbellek.size > 200000) normOnbellek.clear(); normOnbellek.set(ad, k); }
  return k;
}

// Ada göre ara: her kelime, addaki bir kelimenin başıyla eşleşmeli. Rakam yazılırsa T.C. başı aranır.
function ara(rehber, q, limit = 12) {
  const qn = R.norm(q);
  if (!qn) return [];
  const sorgu = qn.split(' ');
  const out = [];
  for (const [tc, h] of Object.entries(rehber)) {
    let uyar;
    if (/^\d+$/.test(qn)) uyar = tc.startsWith(qn);
    else {
      const kelimeler = normKelimeler(h.ad);
      uyar = sorgu.every(q1 => kelimeler.some(k => k.startsWith(q1)));
    }
    if (uyar) out.push({ tc, ad: h.ad, son: h.son || '', not: h.not || '' });
  }
  out.sort((a, b) => (b.son || '').localeCompare(a.son || '') || a.ad.localeCompare(b.ad, 'tr'));
  return out.slice(0, limit);
}

// Excel'den kopyalanan satırlar, CSV metni veya .xlsx satırları -> [{tc, ad, not}]
function ayristir(girdi) {
  let satirlar;
  if (Array.isArray(girdi)) satirlar = girdi.map(r => (r || []).map(c => String(c == null ? '' : c).trim())).filter(r => r.some(Boolean));
  else {
    const ayrac = l => (l.includes('\t') ? '\t' : l.includes(';') ? ';' : ',');
    satirlar = String(girdi || '').split(/\r?\n/).filter(l => l.trim())
      .map(l => l.split(ayrac(l)).map(c => c.replace(/^"|"$/g, '').trim()));
  }
  if (!satirlar.length) return [];

  // Başlık satırı varsa (ilk 10 satırdan biri) sütunları başlıktan bul
  let tcI = -1, adSoyadI = -1, adI = -1, soyadI = -1, notI = -1, basSatir = -1;
  for (let k = 0; k < Math.min(10, satirlar.length) && basSatir < 0; k++) {
    const bas = satirlar[k].map(h => R.norm(String(h).replace(/[_\-.]+/g, ' ')).replace(/\s+/g, ' ').trim());
    const bul = rx => bas.findIndex(h => rx.test(h));
    const t = bul(/^(HASTA )?(T ?C|TCKN|KIMLIK)|KIMLIK N/);
    const as = bul(/^(HASTA(NIN)? )?(ADI? ?\/? ?SOYADI?|AD SOYAD|ADI VE SOYADI|ISIM SOYISIM|ISIM|HASTA ADI|HASTA)$/);
    const a = bul(/^(HASTA )?(ADI?|ISIM|ISMI)$/);
    if (t >= 0 && (as >= 0 || a >= 0)) {
      basSatir = k; tcI = t; adSoyadI = as === a ? -1 : as; adI = a;
      soyadI = bul(/^(HASTA )?(SOYADI?|SOYISIM|SOYISMI)$/);
      if (adSoyadI < 0 && adI < 0) adSoyadI = as;
      notI = bul(/^(NOT|NOTU|NOTLAR|ACIKLAMA|ACIKLAMALAR|HASTA NOTU)$/);
    }
  }
  // "AD" sütunu tek başına varsa ve soyad sütunu yoksa ad soyad olarak al
  if (basSatir >= 0 && adSoyadI < 0 && soyadI < 0) { adSoyadI = adI; adI = -1; }

  const sonuc = [];
  for (const c of basSatir >= 0 ? satirlar.slice(basSatir + 1) : satirlar) {
    let tc, ad, not = '';
    if (basSatir >= 0) {
      tc = (c[tcI] || '').replace(/\D/g, '');
      ad = adSoyadI >= 0 ? c[adSoyadI] : [c[adI], soyadI >= 0 ? c[soyadI] : ''].join(' ');
      if (notI >= 0) not = notTemizle(c[notI]);
    } else {
      // Başlık yoksa: geçerli 11 haneli T.C. içeren hücre, ad için harf içeren ilk iki hücre
      const tcH = c.find(x => R.tcGecerli(x.replace(/\D/g, '')) && /^\D*\d{11}\D*$/.test(x));
      if (!tcH) continue;
      tc = tcH.replace(/\D/g, '');
      ad = c.filter(x => x !== tcH && /[A-Za-zÇĞİÖŞÜçğıöşü]/.test(x) && !/\d/.test(x)).slice(0, 2).join(' ');
    }
    // Adı ve soyadı olmayan (harf içermeyen) numaralar alınmaz
    if (R.tcGecerli(tc) && /[A-Za-zÇĞİÖŞÜçğıöşü]/.test(temizAd(ad))) sonuc.push(not ? { tc, ad: temizAd(ad), not } : { tc, ad: temizAd(ad) });
  }
  return sonuc;
}

// Yedekteki veya öteki dosyadaki rehberi var olan rehbere kat. Var olan kayıt silinmez, yazılmış not korunur.
// Ad farklıysa son listelenme tarihi yeni olan ad kalır.
function birlestir(rehber, gelen) {
  const say = { eklendi: 0, guncellendi: 0, ayni: 0, atlandi: 0 };
  for (const [tc, g] of Object.entries(gelen || {})) {
    const eski = rehber[tc], son = String((g && g.son) || '');
    const yeni = !eski || son > (eski.son || '');
    say[ekle(rehber, tc, yeni ? g && g.ad : eski.ad, yeni ? son : '', (eski && eski.not) || (g && g.not))]++;
  }
  return say;
}

module.exports = { birlestir, ekle, ara, ayristir, temizAd, notYaz };
