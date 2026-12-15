"""Kullanma talimatından çıkarılan aç/tok bilgisini data/ilaclar.json dosyasına ekler.

Kullanım: python3 -I kt_ekle.py data/ilaclar.json sonuc.json "TİTCK KÜB/KT listesi 15.12.2026"
"""
import json, sys

DB, SONUC, KAYNAK = sys.argv[1:4]
d = json.load(open(DB, encoding='utf-8'))
s = json.load(open(SONUC, encoding='utf-8'))
d['kullanim'] = dict(sorted(s.items()))
d['kaynak']['kt'] = KAYNAK
with open(DB, 'w', encoding='utf-8') as f:
    json.dump(d, f, ensure_ascii=False, separators=(',', ':'))
print(len(s), 'etken madde için kullanım bilgisi eklendi')
