# Uygulama simgesi: kırmızı beyaz ilaç kapsülü.
# Çıktı: build/icon.ico (16-256 px), build/icon.png (512 px), ui/simge.png (256 px)
# Çalıştırma: python3 scripts/simge_ciz.py
import os
from PIL import Image, ImageDraw, ImageFilter, ImageChops

K = 1024  # çizim boyutu (sonra küçültülür, kenarlar yumuşar)
KIRMIZI = (214, 40, 40, 255)
KIRMIZI_KOYU = (150, 20, 24, 255)
BEYAZ = (250, 250, 250, 255)
GRI = (196, 200, 206, 255)
CIZGI = (90, 96, 104, 255)

kok = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


def kapsul():
    w, h = 950, 385
    x0, y0 = (K - w) // 2, (K - h) // 2
    x1, y1 = x0 + w, y0 + h
    r = h // 2
    orta = K // 2

    maske = Image.new('L', (K, K), 0)
    ImageDraw.Draw(maske).rounded_rectangle([x0, y0, x1, y1], radius=r, fill=255)

    katman = Image.new('RGBA', (K, K), (0, 0, 0, 0))
    # Kırmızı yarı (solda), beyaz yarı (sağda); dikey renk geçişi ile hacim
    for y in range(y0, y1 + 1):
        t = (y - y0) / h
        golge = 1 - 0.28 * max(0.0, t - 0.35) / 0.65
        kr = tuple(int(c * golge) for c in KIRMIZI[:3]) + (255,)
        by = tuple(int(c * (1 - 0.16 * max(0.0, t - 0.35) / 0.65)) for c in BEYAZ[:3]) + (255,)
        ImageDraw.Draw(katman).line([(x0, y), (orta, y)], fill=kr)
        ImageDraw.Draw(katman).line([(orta, y), (x1, y)], fill=by)
    katman.putalpha(ImageChops.multiply(katman.getchannel('A'), maske))

    d = ImageDraw.Draw(katman)
    # Orta ayırma çizgisi
    d.line([(orta, y0 + 6), (orta, y1 - 6)], fill=CIZGI, width=10)
    # Parlama
    parlak = Image.new('L', (K, K), 0)
    ImageDraw.Draw(parlak).rounded_rectangle([x0 + 70, y0 + 48, x1 - 70, y0 + 120], radius=36, fill=150)
    parlak = parlak.filter(ImageFilter.GaussianBlur(10))
    beyaz_katman = Image.new('RGBA', (K, K), (255, 255, 255, 0))
    beyaz_katman.putalpha(ImageChops.multiply(parlak, maske))
    katman = Image.alpha_composite(katman, beyaz_katman)
    # Dış çizgi (beyaz zeminde de görünsün)
    ImageDraw.Draw(katman).rounded_rectangle([x0, y0, x1, y1], radius=r, outline=CIZGI, width=14)
    return katman


def simge():
    k = kapsul().rotate(38, resample=Image.BICUBIC)
    # Yumuşak gölge
    golge = Image.new('RGBA', (K, K), (0, 0, 0, 0))
    golge.putalpha(k.getchannel('A').point(lambda a: int(a * 0.35)))
    golge = golge.filter(ImageFilter.GaussianBlur(18))
    zemin = Image.new('RGBA', (K, K), (0, 0, 0, 0))
    zemin.alpha_composite(golge, (8, 14))
    zemin.alpha_composite(k)
    return zemin


def ico_yaz(kaynak, yol, boyutlar=(16, 20, 24, 32, 40, 48, 64, 96, 128, 256)):
    """Windows simge dosyası: 256 piksel PNG, daha küçükler 32 bit BMP (Windows Gezgini her görünümde okur)."""
    import io
    import struct
    parcalar = []
    for b in boyutlar:
        im = kaynak.resize((b, b), Image.LANCZOS).convert('RGBA')
        if b >= 256:
            tampon = io.BytesIO()
            im.save(tampon, 'PNG')
            parcalar.append((b, tampon.getvalue()))
            continue
        px = im.load()
        renk = bytearray()
        for y in range(b - 1, -1, -1):  # BMP satırları alttan üste
            for x in range(b):
                r, g, bl, a = px[x, y]
                renk += bytes((bl, g, r, a))
        satir = ((b + 31) // 32) * 4
        maske = bytearray()
        for y in range(b - 1, -1, -1):
            bitler = bytearray(satir)
            for x in range(b):
                if px[x, y][3] == 0:
                    bitler[x // 8] |= 0x80 >> (x % 8)
            maske += bitler
        bas = struct.pack('<IiiHHIIiiII', 40, b, b * 2, 1, 32, 0, len(renk) + len(maske), 0, 0, 0, 0)
        parcalar.append((b, bas + bytes(renk) + bytes(maske)))
    cikti = struct.pack('<HHH', 0, 1, len(parcalar))
    yer = 6 + 16 * len(parcalar)
    for b, veri in parcalar:
        cikti += struct.pack('<BBBBHHII', b % 256, b % 256, 0, 0, 1, 32, len(veri), yer)
        yer += len(veri)
    for _, veri in parcalar:
        cikti += veri
    with open(yol, 'wb') as f:
        f.write(cikti)


def main():
    s = simge()
    os.makedirs(os.path.join(kok, 'build'), exist_ok=True)
    s.resize((512, 512), Image.LANCZOS).save(os.path.join(kok, 'build', 'icon.png'))
    s.resize((256, 256), Image.LANCZOS).save(os.path.join(kok, 'ui', 'simge.png'))
    ico_yaz(s, os.path.join(kok, 'build', 'icon.ico'))
    print('tamam')


if __name__ == '__main__':
    main()
