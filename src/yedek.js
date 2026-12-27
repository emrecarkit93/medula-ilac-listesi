// Hasta rehberinin taşınabilir yedeği: başka bilgisayarda da açılması için parola ile şifrelenir.
// (Programın kendi kaydı Windows kullanıcısına bağlıdır, dosya kopyalanınca başka bilgisayarda açılmaz.)
'use strict';
const crypto = require('crypto');

const TUR = 'medula-ilac-listesi-rehber-yedegi';
const EN_AZ_PAROLA = 8;
const anahtar = (parola, tuz) =>
  crypto.scryptSync(String(parola).normalize('NFC'), tuz, 32, { N: 65536, r: 8, p: 1, maxmem: 128 * 1024 * 1024 });

// rehber -> yedek dosyasının metni
function paketle(rehber, parola) {
  const tuz = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', anahtar(parola, tuz), iv);
  const veri = Buffer.concat([c.update(JSON.stringify(rehber), 'utf8'), c.final()]);
  const b64 = b => b.toString('base64');
  return JSON.stringify({ tur: TUR, surum: 1, tuz: b64(tuz), iv: b64(iv), etiket: b64(c.getAuthTag()), veri: b64(veri) });
}

// yedek dosyasının metni -> rehber. Açılamazsa kullanıcıya gösterilecek hatayı fırlatır.
function ac(metin, parola) {
  let y;
  try { y = JSON.parse(metin); } catch {}
  if (!y || y.tur !== TUR) throw new Error('Bu dosya bir hasta rehberi yedeği değil.');
  if (y.surum !== 1) throw new Error('Bu yedek daha yeni bir sürümle alınmış. Programın son sürümünü indirin.');
  try {
    const b = s => Buffer.from(s, 'base64');
    const d = crypto.createDecipheriv('aes-256-gcm', anahtar(parola, b(y.tuz)), b(y.iv), { authTagLength: 16 });
    d.setAuthTag(b(y.etiket));
    return JSON.parse(Buffer.concat([d.update(b(y.veri)), d.final()]).toString('utf8'));
  } catch {
    throw new Error('Yedek açılamadı. Parola yanlış veya dosya bozuk.');
  }
}

module.exports = { paketle, ac, EN_AZ_PAROLA };
