// Kullanıcının bulduğu SGK etken madde kodlarını ilaç veritabanına (data/ilaclar.json) ekler.
// Kaynak: data/ek-kodlar.json ({ barkod: "SGKxxx [SGKyyy]" }). Kodu olmayan ilaçların
// listesi Excel ile verildi, kodlar eczanede elle bulunup geri alındı.
//
// 1) Barkodu listede olan ilaca kod yazılır (kodu yoksa).
// 2) Aynı etken madde ve formdaki, kodu olmayan diğer ilaçlar da aynı kodu alır.
//
// Sıra: scripts/ilac_veritabani.py, sonra scripts/etken_kodlari.js, sonra bu betik.
// Kullanım: node scripts/kod_ekle.js
'use strict';
const fs = require('fs');
const path = require('path');
const R = require('../src/rules');
const { ilacFormu } = require('./ilac_formu');

const dbYolu = path.join(__dirname, '..', 'data', 'ilaclar.json');
const ekYolu = path.join(__dirname, '..', 'data', 'ek-kodlar.json');
const db = JSON.parse(fs.readFileSync(dbYolu, 'utf8'));
const ek = JSON.parse(fs.readFileSync(ekYolu, 'utf8'));
const anahtar = r => (r[1] ? R.norm(r[1]) : '') + '|' + ilacFormu(r[0]);

let barkodla = 0, grupla = 0, gecersiz = 0, yok = 0;
const grup = new Map();
for (const [b, k] of Object.entries(ek)) {
  const kod = [...new Set(R.kodlariBul(k))].join(' ');
  if (!kod) { gecersiz++; continue; }
  const r = db.ilaclar[b] || (db.eski[b] && db.ilaclar[db.eski[b]]);
  if (!r) { yok++; continue; }
  if (!r[5]) { r[5] = kod; barkodla++; }
  if (r[1]) { const a = anahtar(r); if (!grup.has(a)) grup.set(a, new Set()); grup.get(a).add(kod); }
}
for (const r of Object.values(db.ilaclar)) {
  if (r[5] || !r[1]) continue;
  const g = grup.get(anahtar(r));
  if (g && g.size === 1) { r[5] = [...g][0]; grupla++; }
}
db.alanlar = ['ad', 'etken', 'atc', 'sgk', 'pasif', 'kod'];
db.kaynak = db.kaynak || {};
db.kaynak.ekKod = `Eczanede bulunan kodlar: ${Object.keys(ek).length} barkod`;
fs.writeFileSync(dbYolu, JSON.stringify(db));
const sgk = Object.values(db.ilaclar).filter(r => r[3] && !r[4]);
console.log({ barkodla, grupla, gecersiz, veritabanindaYok: yok, sgkAktif: sgk.length, sgkKodlu: sgk.filter(r => r[5]).length });
