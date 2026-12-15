// Hasta rehberi: T.C. ve ad. Arama ve içe aktarma (Excel'den yapıştırma veya CSV).
// Veriler yalnız bu bilgisayarda saklanır. TEBEOS veritabanına dokunulmaz.
'use strict';
const R = require('./rules');

const temizAd = s => R.trUpper(String(s || '').replace(/\s+/g, ' ').trim());

// Rehbere ekle veya güncelle. rehber: { [tc]: { ad, son } }
function ekle(rehber, tc, ad, tarih) {
  ad = temizAd(ad);
  if (!R.tcGecerli(tc) || !ad) return 'atlandi';
  const eski = rehber[tc];
  rehber[tc] = { ad, son: tarih || (eski && eski.son) || '' };
  if (!eski) return 'eklendi';
  return eski.ad === ad ? 'ayni' : 'guncellendi';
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
      const kelimeler = R.norm(h.ad).split(' ');
      uyar = sorgu.every(q1 => kelimeler.some(k => k.startsWith(q1)));
    }
    if (uyar) out.push({ tc, ad: h.ad, son: h.son || '' });
  }
  out.sort((a, b) => (b.son || '').localeCompare(a.son || '') || a.ad.localeCompare(b.ad, 'tr'));
  return out.slice(0, limit);
}

// Excel'den kopyalanan satırlar veya CSV metni -> [{tc, ad}]
function ayristir(metin) {
  const satirlar = String(metin || '').split(/\r?\n/).filter(l => l.trim());
  if (!satirlar.length) return [];
  const ayrac = l => (l.includes('\t') ? '\t' : l.includes(';') ? ';' : ',');
  const hucreler = l => l.split(ayrac(l)).map(c => c.replace(/^"|"$/g, '').trim());

  // Başlık satırı varsa sütunları başlıktan bul
  const bas = hucreler(satirlar[0]).map(R.norm);
  const bul = rx => bas.findIndex(h => rx.test(h));
  let tcI = bul(/(T\.? ?C|KIMLIK)/);
  let adSoyadI = bul(/^(HASTA )?(ADI? ?\/? ?SOYADI?|AD SOYAD|HASTA ADI|ISIM SOYISIM|HASTA)$/);
  let adI = bul(/^(HASTA )?(ADI?|ISIM|ISMI)$/);
  let soyadI = bul(/^(HASTA )?(SOYADI?|SOYISIM|SOYISMI)$/);
  const baslikVar = tcI >= 0 && (adSoyadI >= 0 || adI >= 0);

  const sonuc = [];
  for (const l of baslikVar ? satirlar.slice(1) : satirlar) {
    const c = hucreler(l);
    let tc, ad;
    if (baslikVar) {
      tc = (c[tcI] || '').replace(/\D/g, '');
      ad = adSoyadI >= 0 ? c[adSoyadI] : [c[adI], soyadI >= 0 ? c[soyadI] : ''].join(' ');
    } else {
      // Başlık yoksa: geçerli 11 haneli T.C. içeren hücre, ad için harf içeren ilk iki hücre
      const tcH = c.find(x => R.tcGecerli(x.replace(/\D/g, '')) && /^\D*\d{11}\D*$/.test(x));
      if (!tcH) continue;
      tc = tcH.replace(/\D/g, '');
      ad = c.filter(x => x !== tcH && /[A-Za-zÇĞİÖŞÜçğıöşü]/.test(x) && !/\d/.test(x)).slice(0, 2).join(' ');
    }
    if (R.tcGecerli(tc) && temizAd(ad)) sonuc.push({ tc, ad: temizAd(ad) });
  }
  return sonuc;
}

module.exports = { ekle, ara, ayristir, temizAd };
