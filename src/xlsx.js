// Basit .xlsx okuyucu: tüm sayfaları satır ve hücre metni olarak verir.
// Ek paket kullanmaz: .xlsx bir zip arşividir, içindeki XML dosyaları okunur.
'use strict';
const zlib = require('zlib');

function zipAc(buf) {
  let son = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { son = i; break; }
  }
  if (son < 0) throw new Error('Dosya bir Excel (.xlsx) dosyası değil.');
  const adet = buf.readUInt16LE(son + 10);
  let p = buf.readUInt32LE(son + 16);
  const dosyalar = {};
  for (let n = 0; n < adet; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const yontem = buf.readUInt16LE(p + 10);
    const boy = buf.readUInt32LE(p + 20);
    const adBoy = buf.readUInt16LE(p + 28), ekBoy = buf.readUInt16LE(p + 30), notBoy = buf.readUInt16LE(p + 32);
    const yerel = buf.readUInt32LE(p + 42);
    const ad = buf.toString('utf8', p + 46, p + 46 + adBoy);
    dosyalar[ad] = { yontem, boy, yerel };
    p += 46 + adBoy + ekBoy + notBoy;
  }
  return ad => {
    const d = dosyalar[ad];
    if (!d) return null;
    const bas = d.yerel + 30 + buf.readUInt16LE(d.yerel + 26) + buf.readUInt16LE(d.yerel + 28);
    const veri = buf.subarray(bas, bas + d.boy);
    if (d.yontem === 0) return veri.toString('utf8');
    if (d.yontem === 8) return zlib.inflateRawSync(veri).toString('utf8');
    throw new Error('Desteklenmeyen sıkıştırma: ' + d.yontem);
  };
}

const varlik = s => String(s)
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const metinler = xml => [...String(xml).replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(m => varlik(m[1])).join('');
const sutunNo = ref => { let n = 0; for (const c of String(ref).replace(/\d+/g, '')) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };

// Sayı olarak kaydedilen T.C. (ör. 1.0000000146E10) düz rakama çevrilir
function sayi(v) {
  if (/e/i.test(v)) { const n = Number(v); if (Number.isFinite(n) && Number.isInteger(n)) return n.toFixed(0); }
  return v;
}

// Sonuç: [{ ad: sayfa adı, satirlar: [[hücre, ...], ...] }, ...]
function xlsxOku(buf) {
  const oku = zipAc(buf);
  const paylasilan = [...String(oku('xl/sharedStrings.xml') || '').matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(m => metinler(m[1]));

  // Sayfa adları ve dosyaları (workbook.xml + ilişkiler)
  const iliski = {};
  for (const m of String(oku('xl/_rels/workbook.xml.rels') || '').matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const id = (m[1].match(/\bId="([^"]+)"/) || [])[1], hedef = (m[1].match(/\bTarget="([^"]+)"/) || [])[1];
    if (id && hedef) iliski[id] = hedef.replace(/^\/?(xl\/)?/, 'xl/');
  }
  const sayfalar = [];
  for (const m of String(oku('xl/workbook.xml') || '').matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const ad = varlik((m[1].match(/\bname="([^"]*)"/) || [])[1] || '');
    const rid = (m[1].match(/\br:id="([^"]+)"/) || m[1].match(/\bid="([^"]+)"/) || [])[1];
    if (rid && iliski[rid]) sayfalar.push({ ad, dosya: iliski[rid] });
  }
  if (!sayfalar.length) sayfalar.push({ ad: 'Sayfa1', dosya: 'xl/worksheets/sheet1.xml' });

  return sayfalar.map(s => {
    const xml = String(oku(s.dosya) || '');
    const satirlar = [];
    for (const r of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const satir = [];
      let sira = 0;
      for (const c of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = (c[1].match(/\br="([A-Z]+\d*)"/) || [])[1];
        const i = ref ? sutunNo(ref) : sira;
        sira = i + 1;
        const tur = (c[1].match(/\bt="([^"]+)"/) || [])[1] || 'n';
        const ic = c[2] || '';
        const v = (ic.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        let deger = '';
        if (tur === 's') deger = paylasilan[+v] || '';
        else if (tur === 'inlineStr') deger = metinler(ic);
        else if (v != null) deger = tur === 'n' ? sayi(varlik(v)) : varlik(v);
        satir[i] = String(deger).trim();
      }
      for (let i = 0; i < satir.length; i++) if (satir[i] == null) satir[i] = '';
      satirlar.push(satir);
    }
    return { ad: s.ad, satirlar };
  });
}

module.exports = { xlsxOku };
