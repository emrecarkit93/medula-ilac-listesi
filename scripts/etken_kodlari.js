// İlaç veritabanına (data/ilaclar.json) SGK etken madde kodlarını ekler (ör. SGKFHC = olanzapin, ağızdan katı).
//
// Kaynaklar:
//  1. SGK "E-Rapor Uygulaması" etken madde listesi: EK-1 (kod -> etken madde, form) ve
//     EK-2 (ilaç barkodu -> eşdeğer grubu ve etken madde kodu). PDF, pdftotext -layout ile metne çevrilir.
//  2. SGK Bedeli Ödenecek İlaçlar Listesi (EK-4/A): güncel barkod, eski barkodlar, eşdeğer ilaç grubu.
//
// Eşleştirme sırası (ilk bulunan kullanılır):
//  a) Barkod veya eski barkod EK-2'de var.
//  b) Eşdeğer ilaç grubu (EK-4/A) EK-2'deki bir grupla aynı.
//  c) Etken madde adı (TİTCK) ve ilaç formu EK-1'deki bir kodla aynı.
//
// Kullanım: node scripts/etken_kodlari.js ETKIN_MADDE.txt EK4A.xlsx "liste tarihi"
'use strict';
const fs = require('fs');
const path = require('path');
const R = require('../src/rules');
const { xlsxOku } = require('../src/xlsx');

const [metinDosyasi, ek4aDosyasi, listeTarihi] = process.argv.slice(2);
if (!metinDosyasi || !ek4aDosyasi) { console.error('Kullanım: node scripts/etken_kodlari.js ETKIN_MADDE.txt EK4A.xlsx "tarih"'); process.exit(1); }

// ---------- 1) EK-1 ve EK-2 ----------
const satirlar = fs.readFileSync(metinDosyasi, 'utf8').split('\n');
const ek2Bas = satirlar.findIndex(l => /EŞLEŞTİRİLMİŞ LİSTESİ/.test(l));
const ek1 = {};
for (const l of satirlar.slice(0, ek2Bas)) {
  const m = l.match(/^\s*(SGK[A-Z0-9]{3})\s+(.*)$/);
  if (!m) continue;
  const p = m[2].trim().split(/\s{2,}/);
  ek1[m[1]] = { ad: p[0], form: p.length > 1 ? p[p.length - 1] : '' };
}
const ek2 = {}, esdKod = {};
let bekleyen = null;
for (const l of satirlar.slice(ek2Bas)) {
  const b = l.match(/^\s*(\d{12,14})\s+(.*)$/);
  const k = l.match(/\b(SGK[A-Z0-9]{3})\b/);
  if (!b) { if (k) bekleyen = k[1]; continue; }
  const kod = k ? k[1] : bekleyen;
  bekleyen = null;
  if (!kod) continue;
  const esd = (' ' + l + ' ').match(/\s(E\d{3}[A-Z]?)\s/);
  (ek2[b[1]] = ek2[b[1]] || new Set()).add(kod);
  if (esd) (esdKod[esd[1]] = esdKod[esd[1]] || new Set()).add(kod);
}

// ---------- 2) EK-4/A: barkod -> eşdeğer grubu, eski barkodlar ----------
const esdeger = {}, eskiler = {};
for (const sf of xlsxOku(fs.readFileSync(ek4aDosyasi))) {
  const bas = sf.satirlar.findIndex(r => r.some(c => /Güncel Barkod/i.test(c)));
  if (bas < 0) continue;
  const h = sf.satirlar[bas];
  const bi = h.findIndex(c => /Güncel Barkod/i.test(c)), ei = h.findIndex(c => /Eski Barkod/i.test(c)), gi = h.findIndex(c => /Eşdeğer/i.test(c));
  for (const r of sf.satirlar.slice(bas + 1)) {
    const b = String(r[bi] || '').trim();
    if (!/^\d{8,14}$/.test(b)) continue;
    if (gi >= 0 && /^E\d{3}/.test(String(r[gi] || '').trim())) esdeger[b] = String(r[gi]).trim();
    eskiler[b] = String(r[ei] || '').split(/[^0-9]+/).filter(x => x.length >= 8);
  }
}

// ---------- 3) Etken madde adı + form -> EK-1 kodu ----------
const formTuru = s => {
  const n = R.norm(s);
  if (/AGIZDAN KATI/.test(n)) return 'katı';
  if (/AGIZDAN SIVI/.test(n)) return 'sıvı';
  if (/PARENTERAL/.test(n)) return 'parenteral';
  if (/TOPIKAL|DERMOTOLOJIK/.test(n) && !/NAZAL|ORAL/.test(n)) return 'topikal';
  if (/OFTALMIK/.test(n)) return 'göz';
  if (/AKCIGER/.test(n)) return 'akciğer';
  if (/NAZAL/.test(n)) return 'burun';
  if (/VAJINAL/.test(n)) return 'vajinal';
  if (/RECTAL|REKTAL/.test(n)) return 'rektal';
  return '';
};
const ilacFormu = ad => {
  const n = ' ' + R.norm(ad) + ' ';
  if (/GOZ|OFTALM|\bOFT\b/.test(n)) return 'göz';
  if (/INHAL|ROTACAP|DISKUS|TURBUHALER|NEBUL|\bNEB\b|AEROSOL|BREEZHALER|ELLIPTA|GENUAIR|HANDIHALER|EASYHALER/.test(n)) return 'akciğer';
  if (/NAZAL|BURUN/.test(n)) return 'burun';
  if (/VAJINAL|OVUL/.test(n)) return 'vajinal';
  if (/SUPOZITUAR|REKTAL|LAVMAN/.test(n)) return 'rektal';
  if (/\b(AMP|AMPUL|FLK|FLAKON|ENJ|ENJEKSIYON|ENF|INFUZYON|IV|IM|SC|KALEM|SIRINGA|KARTUS|PEN|FLEXPEN|SOLOSTAR)\b/.test(n)) return 'parenteral';
  if (/\b(KREM|POMAD|JEL|MERHEM|LOSYON|SAMPUAN)\b/.test(n)) return 'topikal';
  if (/\b(TABLETI?|TB|TBL|TAB|FTB|KAPSUL|KAP|KPS|DRAJE|EFERVESAN|EFF|SASE|POSET|GRANUL|VELOTAB)\b/.test(n)) return 'katı';
  if (/\b(SURUP|SUSP|SUSPANSIYON|DAMLA|SOLUSYON|SOL|ORAL)\b/.test(n)) return 'sıvı';
  return '';
};
// İmza: her bileşenin asıl kelimesi (tuz adları atılır), sıralı
const imza = etken => R.etkenParcalari(etken).map(p => p[0]).sort().join('+');
const adKod = {};
for (const [kod, v] of Object.entries(ek1)) {
  const i = imza(v.ad.replace(/\(.*?\)/g, ' '));
  if (i) (adKod[i] = adKod[i] || []).push({ kod, form: formTuru(v.form) });
}

// ---------- 4) Veritabanına ekle ----------
const dbYolu = path.join(__dirname, '..', 'data', 'ilaclar.json');
const db = JSON.parse(fs.readFileSync(dbYolu, 'utf8'));
const eskiTers = {};
for (const [o, b] of Object.entries(db.eski || {})) (eskiTers[b] = eskiTers[b] || []).push(o);
const KOD_ALANI = 5;
db.alanlar = ['ad', 'etken', 'atc', 'sgk', 'pasif', 'kod'];
const say = { barkod: 0, esdeger: 0, ad: 0, yok: 0 };
for (const [b, r] of Object.entries(db.ilaclar)) {
  let kodlar = null, yol = 'yok';
  for (const x of [b, ...(eskiler[b] || []), ...(eskiTers[b] || [])]) if (ek2[x]) { kodlar = [...ek2[x]]; yol = 'barkod'; break; }
  if (!kodlar && esdeger[b] && esdKod[esdeger[b]]) { kodlar = [...esdKod[esdeger[b]]]; yol = 'esdeger'; }
  if (!kodlar && r[1]) {
    const aday = adKod[imza(r[1])] || [];
    const f = ilacFormu(r[0]);
    const uygun = f ? aday.filter(a => a.form === f || !a.form) : aday;
    if (uygun.length) { kodlar = [...new Set(uygun.map(a => a.kod))]; yol = 'ad'; }
  }
  say[yol]++;
  r.length = 5;
  if (kodlar) r[KOD_ALANI] = kodlar.join(' ');
}
db.kaynak.etkenKod = `SGK E-Rapor etken madde listesi (EK-1, EK-2)${listeTarihi ? ' ' + listeTarihi : ''}`;
fs.writeFileSync(dbYolu, JSON.stringify(db), 'utf8');
console.log('EK-1:', Object.keys(ek1).length, 'EK-2 barkod:', Object.keys(ek2).length, 'eşdeğer grubu:', Object.keys(esdKod).length);
console.log('Eşleşme:', JSON.stringify(say), 'toplam:', Object.keys(db.ilaclar).length);
