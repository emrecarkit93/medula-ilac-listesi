"""İlaç veritabanını üretir: data/ilaclar.json

Kaynaklar (ikisi de herkese açık resmi listeler):
  1. TİTCK "Ruhsatlı Beşeri Tıbbi Ürünler Listesi" (barkod, ürün adı, etkin madde, ATC kodu)
     https://www.titck.gov.tr/dinamikmodul/85
  2. SGK "Bedeli Ödenecek İlaçlar Listesi (EK-4/A)" (SUT değişiklik duyurularının Ek-1 dosyası)
     https://www.sgk.gov.tr/duyuru

Kullanım:
  python3 scripts/ilac_veritabani.py RUHSATLI.xlsx EK4A.xlsx "TİTCK tarihi" "SGK tarihi"

Bu komuttan sonra SGK etken madde kodlarını eklemek için scripts/etken_kodlari.js çalıştırılır
(6. alan: kod).
"""
import json
import re
import sys
import unicodedata

import openpyxl

TR = str.maketrans({'İ': 'I', 'ı': 'I', 'i': 'I', 'Ş': 'S', 'ş': 'S', 'Ğ': 'G', 'ğ': 'G',
                    'Ü': 'U', 'ü': 'U', 'Ö': 'O', 'ö': 'O', 'Ç': 'C', 'ç': 'C'})


def norm(s):
    s = str(s or '').translate(TR).upper()
    s = unicodedata.normalize('NFD', s)
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'\s+', ' ', s).strip()


def barkodlar(v):
    return [x for x in re.split(r'[^0-9]+', str(v or '')) if len(x) >= 8]


def temiz(v):
    return re.sub(r'\s+', ' ', str(v or '').replace('\xa0', ' ')).strip()


def marka(ad):
    """İlaç adının ilk kelimesi (marka). Kısa veya sayısal başlangıçlarda boş."""
    w = norm(ad).split(' ')
    return w[0] if w and len(w[0]) >= 4 and not w[0][0].isdigit() and not w[0].startswith('%') else ''


def main(ruhsatli, ek4a, titck_tarih, sgk_tarih):
    # 1) TİTCK: barkod -> (ad, etken, atc)
    ws = openpyxl.load_workbook(ruhsatli, read_only=True).worksheets[0]
    titck = {}
    for i, r in enumerate(ws.iter_rows(values_only=True)):
        if i < 2 or not r[1]:
            continue
        titck[str(r[1]).strip()] = (temiz(r[2]), temiz(r[3]).lower(), temiz(r[4]).replace(' ', '').upper())

    # Marka -> {(etken, atc)}: yalnız tek anlamlıysa adla eşleştirmede kullanılır
    marka_map = {}
    for ad, etken, atc in titck.values():
        m = marka(ad)
        if m and etken:
            marka_map.setdefault(m, set()).add((etken, atc))

    # 2) SGK EK-4/A
    ws = openpyxl.load_workbook(ek4a, read_only=True).worksheets[0]
    ilaclar, eski = {}, {}
    say = {'sgk': 0, 'barkod': 0, 'eski_barkod': 0, 'marka': 0, 'bulunamadi': 0}
    for i, r in enumerate(ws.iter_rows(values_only=True)):
        if i < 3 or not r[1]:
            continue
        b = str(r[1]).strip()
        ad = temiz(r[2])
        olds = barkodlar(r[3])
        say['sgk'] += 1
        kaynak = titck.get(b) or next((titck[o] for o in olds if o in titck), None)
        if kaynak and kaynak[1]:
            say['barkod' if b in titck else 'eski_barkod'] += 1
            etken, atc = kaynak[1], kaynak[2]
        else:
            secenek = marka_map.get(marka(ad), set())
            if len(secenek) == 1:
                etken, atc = next(iter(secenek))
                say['marka'] += 1
            else:
                etken, atc = '', ''
                say['bulunamadi'] += 1
        pasif = 1 if r[8] else 0
        ilaclar[b] = [ad, etken, atc, 1, pasif]
        for o in olds:
            eski[o] = b

    # 3) SGK listesinde olmayan TİTCK ürünleri (Medula'da görünebilir)
    for b, (ad, etken, atc) in titck.items():
        if b not in ilaclar and b not in eski:
            ilaclar[b] = [ad, etken, atc, 0, 0]

    out = {
        'kaynak': {
            'titck': f'TİTCK Ruhsatlı Beşeri Tıbbi Ürünler Listesi {titck_tarih}',
            'sgk': f'SGK Bedeli Ödenecek İlaçlar Listesi (EK-4/A) {sgk_tarih}',
        },
        'alanlar': ['ad', 'etken', 'atc', 'sgk', 'pasif'],
        'ilaclar': ilaclar,
        'eski': eski,
    }
    with open('data/ilaclar.json', 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    print(say, 'toplam kayıt:', len(ilaclar), 'eski barkod:', len(eski))


if __name__ == '__main__':
    main(*sys.argv[1:5])
