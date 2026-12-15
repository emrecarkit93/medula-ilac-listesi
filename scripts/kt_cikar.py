"""Kullanma talimatı metninden aç/tok bilgisini çıkarır.

Kullanım: python3 -I kt_cikar.py secim.json urls.txt txt_klasoru cikti.json
"""
import json, re, sys, hashlib

SECIM, URLS, TXT, OUT = sys.argv[1:5]

G = r'(yemek|yiyecek|besin|öğün|gıda|içecek)'   # yiyecek kelimeleri
YEMEK = r'(boş mide|mide(niz)? boş|yemek|öğün|yiyecek|besin|gıda|aç karn|tok karn|kahvaltı|aç mideye|tok mideye|akşam yemeği)'
HARIC = re.compile(r'(greyfurt|alkol|yan etki|iştah|bulantı|kusma|ağırlık|şikayet|doz aşımı|emzir|hamile|süt ürün|kafein|sindirim|hazımsızlık|kilo|beslenme|diyet|gıda takviyesi|potasyum|tuz)', re.I)
ETKI = re.compile(r'(gösterebil|değiştirebil|etkileyebil|azaltabil|artırabil|geciktir|başlayabil|bildirilmemiş|bilinmemekte)')
OLUMSUZ = re.compile(r'(azaltacak|azaltır|önerilmemekte|önerilmez|tavsiye edilmez|alınmaması|alınmamalı|almamaya|almayınız|kullanmayınız|kullanılmamal|uygulanmamal|almamalısınız|vermeyiniz|almayın)', re.I)

FARKETMEZ = [
    r'\baç\s*(ya da|veya|veyahut|yahut|ve)\s*tok', r'\btok\s*(ya da|veya|veyahut|yahut)\s*aç', r'(veya|ya da)\s+tok\s+karn',
    G + r'\w*\s+(\w+\s+){0,3}bağımsız', r'bağımsız\s+olarak\s+(\w+\s+){0,2}' + G,
    G + r'\w*\s+(\d+\s+\w+\s+)?önce\s*,?\s*(ya da|veya)?\s*(\w+\s+){0,3}sonra', r'önce\s*,\s*(sırasında|sonra)',
    r'sonra\s+(veya|ya da)\s+aç\s+karn', r'aç\s+karn\w*\s+(veya|ya da)\s+(\w+\s+){0,2}(yemek|tok|yiyecek|besin|gıda)',
    r'yemek\w*\s+(\w+\s+){0,2}sonra\s*(ya da|veya)\s*(\w+\s+){0,2}önce',
    G + r'\w*\s+(ile\s+)?(birlikte|beraber|sırasında)\s*(ya da|veya|veyahut)\s*(\w+\s+){0,3}(ayrı|dışı|aç|açken|olmadan|olmaksızın|bağımsız|ara|tek başına)',
    G + r'\w*\s+(ile\s+)?(ya da|veya)\s+aç\b', r'tek başına\s+(veya|ya da)\s+(\w+\s+){0,2}' + G,
    r'(etkisini|emilimini)\s+(\w+\s+)?(değiştirmez|etkilemez)', r'etkilenme(z|diğinden|mekte)',
    r'fark\s*etme(z|mektedir)', r'farketme(z|mektedir)', r'önemli değil',
    G + r'\w*\s+(\w+\s+){0,3}(ilişkisi|ilişkili)\s+olmaksızın',
    G + r'\w*\s+(\w+\s+){0,2}(etkisi yoktur|bir etkisi olmaz)',
    r'yemek\w*\s+(birlikte\s+)?(veya|ya da)\s+yemek\s+(aralarında|arasında|dışında)',
]
AC = [r'boş\s+mide', r'mide(niz)?\s+boş', r'aldıktan\s+(en az\s+)?\d+\s+(dakika|saat)\s+sonra', r'\baç\s+karn', r'\baç\s+mideye',
      G + r'\w*\s+(\w+\s+){0,4}önce', r'kahvaltı\w*\s+(\w+\s+){0,4}önce', r'yemek\w*\s+(\w+\s+){0,2}en az\s+\d+\s+saat\s+sonra']
TOK = [r'\btok\s+karn', r'\btok\s+mideye', r'(yemek|yiyecek|besin|öğün|gıda|kahvaltı)\w*\s+(\w+\s+){0,2}(birlikte|beraber|sırasında|esnasında)',
       r'(yemek|yiyecek|besin|öğün|gıda)(\w*)?\s+ile\s+(alın|kullan|yutul)',
       r'yemek\w*\s+(\w+\s+){0,3}sonra', r'öğün\w*\s+(\w+\s+){0,3}sonra', r'kahvaltı\w*\s+(\w+\s+){0,3}sonra', r'yemek(le|lerle)\s+(alın|kullan|yutul)']


def kucuk(c):
    return c.replace('I', 'ı').replace('İ', 'i').lower()


def bul(desenler, c):
    return any(re.search(d, c, re.I) for d in desenler)


def cumleler(metin):
    metin = re.sub(r'-\s*\n\s*', '', metin)
    out = []
    for blok in re.split(r'\n\s*\n|\n\s*(?=\d+\s+[A-ZÇĞİÖŞÜ])|\n\s*(?=[•\-–]\s)', metin):
        blok = re.sub(r'\s+', ' ', blok)
        out += [c.strip() for c in re.split(r'(?<=[.!?:])\s+(?=[A-ZÇĞİÖŞÜ•])|\s•\s', blok) if c.strip()]
    return out


def bolumler(metin):
    alt = metin.lower()
    parcalar = []
    i = alt.rfind('yiyecek ve içecek ile')
    if i < 0:
        i = alt.rfind('yiyecek ve içecekler ile')
    if i >= 0:
        son = len(alt)
        for s in ('hamilelik', 'emzirme', 'araç ve makine'):
            j = alt.find(s, i)
            if j > 0:
                son = min(son, j)
        parcalar.append(('yiyecek', metin[i:min(son, i + 2500)]))
    i = alt.rfind('nasıl kullanılır')
    j = alt.rfind('olası yan etkiler')
    if i >= 0:
        parcalar.append(('kullanim', metin[i:j if j > i else i + 6000]))
    return parcalar


def etiket(tur, c):
    lc = kucuk(c)
    if tur == 'farketmez':
        if re.search(r'(sabah|kahvaltı)', lc) and not re.search(r'(akşam|öğle)', lc):
            return 'Sabah, aç veya tok karnına'
        return 'Aç veya tok karnına'
    if tur == 'ac' and 'bir süre önce' in lc:
        return 'Yemek aralarında (aç karnına)'
    if tur == 'tok' and 'ilk lokma' in lc:
        return 'Yemeğin ilk lokmasıyla'
    if tur == 'ac':
        m = re.search(r'(\d+)\s*(-\s*\d+\s*)?(dakika|dk|saat)\s+önce', lc) or re.search(r'(yarım|bir|otuz)\s+(saat|dakika)\s+önce', lc)
        sabah = ('sabah' in lc or 'kahvaltı' in lc) and not re.search(r'(akşam|öğle)', lc)
        if m:
            sayi = {'bir': '1', 'otuz': '30'}.get(m.group(1), m.group(1))
            sure = sayi + ' ' + ('dk' if m.group(m.lastindex).startswith('d') else 'saat')
            if sure == 'yarım saat':
                sure = '30 dk'
            return ('Sabah ' if sabah else '') + 'Yemekten ' + sure + ' önce, aç karnına'
        if sabah:
            return 'Sabah aç karnına'
        return 'Aç karnına (yemekten önce)' if re.search(r'(yemek|öğün)\w*\s+(\w+\s+){0,3}önce', lc) else 'Aç karnına'
    sabah = 'Sabah ' if 'kahvaltı' in lc and not re.search(r'(akşam|öğle)', lc) else ''
    if 'sonra' in lc and re.search(r'(yemek|öğün|kahvaltı)\w*\s+(\w+\s+){0,3}sonra', lc):
        m = re.search(r'(\d+|bir|yarım)\s+(saat|dakika)\s+sonra', lc)
        if m:
            sure = {'bir': '1', 'yarım': '0,5'}.get(m.group(1), m.group(1)) + (' saat' if m.group(2) == 'saat' else ' dk')
            return sabah + 'Yemekten ' + sure + ' sonra'
        return sabah + 'Tok karnına (yemekten sonra)'
    return sabah + 'Tok karnına (yemekle birlikte)'


def siniflandir(metin):
    adaylar = []
    for bolum, parca in bolumler(metin):
        for c0 in cumleler(parca):
            c = kucuk(c0)
            if not re.search(YEMEK, c, re.I) or len(c) > 400:
                continue
            if HARIC.search(c) and not re.search(r'(aç|tok)\s+karn', c, re.I):
                continue
            if ETKI.search(c) and not OLUMSUZ.search(c) and not re.search(r'(abilirsiniz|ebilirsiniz|alınabilir|kullanılabilir)', c):
                continue
            if (re.search(r'(boş\s+mide|aç\s+karn)', c) and re.search(r'saat\s+önce', c) and not OLUMSUZ.search(c)) or \
                    re.search(r'saat\s+önce\s*(veya|ya da)\s*(\w+\s+){0,2}(\d+\s*)?(-\s*\d+\s*)?saat\s+sonra', c) or \
                    re.search(r'bir süre önce\s+(veya|ya da)\s+sonra', c):
                adaylar.append(('ac', bolum, c0))
                continue
            if re.search(r'ilk\s+lokma', c) or (re.search(r'hemen\s+(önce|sonra)', c) and re.search(r'yemek(le|ler(le|i)?)\s+(birlikte|beraber)', c)):
                adaylar.append(('tok', bolum, c0))
                continue
            if bul(FARKETMEZ, c):
                adaylar.append(('farketmez', bolum, c0))
                continue
            a, t = bul(AC, c), bul(TOK, c)
            if re.search(r'aldıktan\s+(en az\s+)?\d+\s+(dakika|saat)\s+sonra', c):
                t = False
            if a and t and re.search(r'\b(veya|ya da)\b', c) and not OLUMSUZ.search(c):
                adaylar.append(('farketmez', bolum, c0))
                continue
            if OLUMSUZ.search(c):
                if a and not t:
                    a, t = False, True
                elif t and not a:
                    a, t = True, False
                else:
                    continue
            if a and not t:
                adaylar.append(('ac', bolum, c0))
            elif t and not a:
                adaylar.append(('tok', bolum, c0))
    if not adaylar:
        return None
    turler = {t for t, _, _ in adaylar}
    if 'farketmez' in turler:
        sec = next(x for x in adaylar if x[0] == 'farketmez')
    elif len(turler) == 1:
        sec = next((x for x in adaylar if x[1] == 'kullanim'), adaylar[0])
    else:
        # Çelişki: "nasıl kullanılır" bölümündeki tek tür varsa onu al, yoksa boş bırak.
        kt = {t for t, b, _ in adaylar if b == 'kullanim'}
        if len(kt) != 1:
            return None
        sec = next(x for x in adaylar if x[1] == 'kullanim')
    return {'tur': sec[0], 'etiket': etiket(sec[0], sec[2]), 'cumle': sec[2]}


def temizle(c):
    # Cümlenin başına yapışan bölüm başlığı parçalarını ve özel simgeleri sil
    c = re.sub(r'[\ue000-\uf8ff\ufffd]', '', c).strip()
    c = re.sub(r'^.{0,60}?(içecek(ler)?\s+ile\s+(birlikte\s+)?kullan\w*|ile\s+kullan[ıi]lmas[ıi]?)\s+', '', c)
    c = re.sub(r'^\S{0,12}(lması|lmas|ması|sı)\s+(?=\S)', '', c)
    c = re.sub(r'^(Uygulama yolu ve metodu\s*:\s*|Belge Doğrulama\s+|[•\-–]\s*)+', '', c)
    return c.strip()


def main():
    secim = json.load(open(SECIM, encoding='utf-8'))
    h = {}
    for satir in open(URLS, encoding='utf-8'):
        k, u = satir.rstrip('\n').split(' ', 1)
        h[u] = k
    from urllib.parse import quote
    sonuc, sayac = {}, {'ac': 0, 'tok': 0, 'farketmez': 0, 'yok': 0, 'pdf_yok': 0}
    onbellek = {}
    for et, v in secim.items():
        k = h.get(quote(v['url'], safe=':/%?=&+~')) or h.get(v['url'])
        try:
            metin = open(f'{TXT}/{k}.txt', encoding='utf-8', errors='replace').read()
        except Exception:
            sayac['pdf_yok'] += 1
            continue
        if k not in onbellek:
            onbellek[k] = siniflandir(metin)
        r = onbellek[k]
        if not r:
            sayac['yok'] += 1
            continue
        sayac[r['tur']] += 1
        e = r['etiket']
        if e.startswith('Sabah ') and len(e) > 6:
            e = 'Sabah ' + e[6].lower() + e[7:]
        sonuc[et] = [e, temizle(r['cumle'])[:300], v['ad']]
    # Bilgi bulunamayan tek bileşenli etken maddeyi, aynı adla başlayan
    # tek bileşenli kardeşlerinden tamamla (hepsi aynı bilgiyi veriyorsa).
    tek = lambda e: not re.search(r'[,+/;]|\bVE\b|\bAND\b|COMBINATION', e)
    for et in secim:
        if et in sonuc or not tek(et):
            continue
        kok = et.split()[0]
        if len(kok) < 5:
            continue
        kardes = [v for e, v in sonuc.items() if tek(e) and e.split()[0] == kok and not v[0].startswith('~')]
        if kardes and len({v[0] for v in kardes}) == 1:
            sonuc[et] = list(kardes[0])
            sayac['kardes'] = sayac.get('kardes', 0) + 1
    json.dump(sonuc, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(sayac)


if __name__ == '__main__':
    main()
