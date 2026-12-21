// SGK Sağlık Uygulama Tebliği (SUT) metnini maddelere böler ve data/sut.json dosyasını yazar.
// Yapay zeka rapor kontrolü bu dosyadaki resmi metni okur.
//
// Kullanım:
//   1. SGK sitesinden "İşlenmiş Güncel 2013 SUT" zip dosyasını indirin ve açın.
//   2. SUT docx dosyasını ve EK-4/F dosyasını markdown biçimine çevirin:
//        pandoc SUT.docx -t markdown --wrap=none -o sut.md
//        soffice --headless --convert-to docx EK-4F.doc && pandoc EK-4F.docx -t markdown --wrap=none -o ek4f.md
//      (Üstü çizili eski metin markdown içinde ~~ ile işaretlenir. Betik bu metni atar.)
//   3. node scripts/sut_ayristir.js sut.md ek4f.md "12.12.2026" "<duyuru adresi>"
'use strict';
const fs = require('fs');
const path = require('path');

const [sutYol, ek4fYol, tarih, adres] = process.argv.slice(2);
if (!sutYol || !ek4fYol || !tarih) {
  console.error('Kullanım: node scripts/sut_ayristir.js sut.md ek4f.md "GG.AA.YYYY" [adres]');
  process.exit(1);
}

// Markdown işaretlerini ve üstü çizili (yürürlükten kalkmış) metni temizle.
function temizle(t) {
  return t
    .replace(/^\uFEFF/, '')
    .replace(/~~[\s\S]*?~~/g, '')
    .replace(/\[([^\]]*)\]\{[^}]*\}/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/(^|\n)>\s?/g, '$1')
    .replace(/\\([^\w\s])/g, '$1')
    .replace(/\\\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    // Satır içindeki değişiklik notları: "(Ek: RG-10/05/2018-30417/ 17-a md. Yürürlük:18/05/2018)"
    .replace(/[ \t]*-?\(?(?:Değişik|Ek|Mülga|İptal)\s*:\s*RG[^)\n]*\)[ \t]*-?/g, ' ')
    .replace(/[ \t]{2,}/g, ' ');
}

// "(Değişik: RG-...)" gibi sadece değişiklik bilgisi olan satırları at.
function satirlariSadele(t) {
  return t.split('\n')
    .filter(s => !/^\s*\((Değişik|Ek|Mülga|İptal|Yürürlük)[^)]*\)\s*[-–]?\s*$/i.test(s))
    .filter(s => !/^\s*[-–]\s*$/.test(s))
    .join('\n')
    .replace(/^[\s\u00A0]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function sutBolumleri(md) {
  const t = temizle(md);
  const satir = t.split('\n');
  // Gövde: ikinci "DÖRDÜNCÜ BÖLÜM" (ilki içindekiler) ile "4.3 -" başlığı arası.
  const dort = satir.map((s, i) => /^\s*DÖRDÜNCÜ BÖLÜM\s*$/.test(s) ? i : -1).filter(i => i >= 0);
  const bas = dort.length ? dort[dort.length - 1] : 0;
  let son = satir.findIndex((s, i) => i > bas && /^\s*4\.3\s*[-–]/.test(s));
  if (son < 0) son = satir.length;
  // Başlık: "4.2.35 - ..." ya da "4.2.35- ...". Alt madde (4.2.35.1, 4.2.1.A) başlık sayılmaz.
  // Bazı başlıklarda tire yoktur: "4.2.30 Pulmoner ...", "4.2.71. Amiloidoz ...".
  const BASLIK = /^\s*(4\.[12](?:\.\d+)?)(?:\s*[-–]\s*|\.?\s+(?=[A-ZÇĞİÖŞÜ“"(]))(.*)$/;
  const ALT = /^[A-ZÇ]\s*[-–.]/; // "4.2.30. A- ..." alt maddedir.
  const bolumler = [];
  let cari = null;
  for (let i = bas + 1; i < son; i++) {
    const s = satir[i];
    const m = s.match(BASLIK);
    if (m && !ALT.test(m[2])) {
      if (cari) bolumler.push(cari);
      cari = { no: m[1], baslik: m[2].replace(/[;:]\s*$/, '').trim(), satirlar: [] };
      continue;
    }
    if (cari) cari.satirlar.push(s);
  }
  if (cari) bolumler.push(cari);
  // Aynı numara iki kez geçerse birleştir (eski başlık silinince kalan parçalar).
  const harita = new Map();
  for (const b of bolumler) {
    const metin = satirlariSadele(b.satirlar.join('\n'));
    const v = harita.get(b.no);
    if (v) { v.metin = (v.metin + '\n\n' + metin).trim(); if (!v.baslik) v.baslik = b.baslik; }
    else harita.set(b.no, { no: b.no, baslik: b.baslik, metin });
  }
  return [...harita.values()].filter(b => b.metin || b.baslik);
}

const sut = sutBolumleri(fs.readFileSync(sutYol, 'utf8'));
const ek4f = satirlariSadele(temizle(fs.readFileSync(ek4fYol, 'utf8')));
sut.push({ no: 'EK-4/F', baslik: 'Ayakta tedavide sağlık raporu ile verilebilecek ilaçlar listesi', metin: ek4f });

const cikti = {
  kaynak: {
    ad: 'SGK İşlenmiş Güncel 2013 Sağlık Uygulama Tebliği',
    tarih,
    adres: adres || 'https://www.sgk.gov.tr/Arama/Index/sut',
    olusturma: new Date().toISOString().slice(0, 10),
  },
  bolumler: sut,
};
const hedef = path.join(__dirname, '..', 'data', 'sut.json');
fs.writeFileSync(hedef, JSON.stringify(cikti));
const boy = sut.reduce((a, b) => a + b.metin.length, 0);
console.log(`${sut.length} bölüm yazıldı, toplam ${boy} karakter: ${hedef}`);
for (const b of sut) if (b.metin.length > 40000) console.log(`  uzun bölüm: ${b.no} (${b.metin.length})`);
