// Yazıcı çıktısı ve metin penceresi. Yazıcı çıktısı ilaç listesinin HTML sayfasıdır. Siyah beyaz yazıcıda da okunur (renk yalnız süstür).
'use strict';
const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// veri: rules.js listeVerisi sonucu { hasta, tc, tarih, satirlar: [{ ad, kutu, doz, tarih }], not: [] }
function listeHtml(veri) {
  const satirlar = veri.satirlar || [], not = veri.not || [];
  const tarihVar = satirlar.some(x => x.tarih); // tarih sütunu yalnız gerekirse çıkar
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>${esc(veri.hasta)} - İlaç listesi (${esc(veri.tarih)})</title>
<style>
  @page { margin: 14mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 11.5pt/1.35 "Segoe UI", Arial, sans-serif; color: #1f1b18; -webkit-print-color-adjust: exact; }
  header { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; padding-bottom: 9px; border-bottom: 3px solid #d97757; }
  .tur { font-size: 9.5pt; font-weight: 700; letter-spacing: 1.5px; color: #a8461f; }
  h1 { margin: 2px 0 0; font-size: 18pt; line-height: 1.15; overflow-wrap: anywhere; }
  .kimlik { flex: none; text-align: right; font-size: 10.5pt; font-variant-numeric: tabular-nums; }
  .kimlik b { display: block; font-size: 12.5pt; }
  table { width: 100%; margin-top: 12px; border-collapse: collapse; }
  th { padding: 6px 8px; text-align: left; font-size: 9.5pt; color: #7a3216; background: #fbede6; border-bottom: 1.5px solid #d97757; }
  td { padding: 8px; border-bottom: 1px solid #d8cfc3; vertical-align: middle; }
  tr { break-inside: avoid; }
  .no { width: 30px; color: #6b6358; text-align: right; }
  .ad { font-weight: 600; overflow-wrap: anywhere; }
  .kutu { width: 78px; text-align: center; white-space: nowrap; }
  td.kutu b { display: inline-block; min-width: 34px; padding: 1px 7px; border: 1.5px solid #a8461f; border-radius: 6px; font-size: 13pt; }
  .doz, .tarih { white-space: nowrap; }
  .toplam { margin: 9px 8px 0; text-align: right; font-size: 10pt; color: #6b6358; }
  .not { margin-top: 14px; padding: 8px 12px; border: 1px solid #d8cfc3; border-left: 4px solid #d97757; border-radius: 4px; break-inside: avoid; overflow-wrap: anywhere; }
  .not b { color: #a8461f; }
</style></head><body>
<header>
  <div><div class="tur">İLAÇ LİSTESİ</div><h1>${esc(veri.hasta)}</h1></div>
  <div class="kimlik"><b>${esc(veri.tarih)}</b>${veri.tc ? `TC: ${esc(veri.tc)}` : ''}</div>
</header>
<table>
<thead><tr><th class="no">#</th><th>İlaç</th><th class="kutu">Kutu</th><th>Kullanım</th>${tarihVar ? '<th>Yazılma tarihi</th>' : ''}</tr></thead>
<tbody>${satirlar.map((x, i) => `
<tr><td class="no">${i + 1}</td><td class="ad">${esc(x.ad)}</td><td class="kutu"><b>${esc(x.kutu)}</b></td><td class="doz">${esc(x.doz)}</td>${tarihVar ? `<td class="tarih">${esc(x.tarih)}</td>` : ''}</tr>`).join('')}
</tbody></table>
<p class="toplam">Toplam ${satirlar.length} ilaç</p>
${not.length ? `<div class="not"><b>NOT:</b> ${not.map(esc).join('<br>')}</div>` : ''}
</body></html>`;
}

// "Metin belgesi" penceresi: düzenlenebilen düz metin
function belgeHtml(baslik, metin) {
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>${esc(baslik)}</title>
<style>
  html, body { margin: 0; height: 100%; }
  textarea { display: block; box-sizing: border-box; width: 100%; height: 100%; padding: 14px 16px; border: 0; outline: 0; resize: none;
    font: 16px/1.6 Calibri, Carlito, "Segoe UI", sans-serif; color: #1f1b18; background: #fff; }
</style></head><body><textarea spellcheck="false" autofocus aria-label="Liste metni">
${esc(metin)}</textarea></body></html>`;
}

module.exports = { listeHtml, belgeHtml };
