// İlacın adından ilaç formunu bulur (katı, sıvı, parenteral, topikal, göz, akciğer, burun, vajinal, rektal).
'use strict';
const R = require('../src/rules');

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

module.exports = { ilacFormu };
