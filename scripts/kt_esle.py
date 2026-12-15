"""SGK listesindeki ağızdan alınan ilaçları TİTCK KÜB/KT listesiyle eşler.

Kullanım: python3 -I kt_esle.py data/ilaclar.json LISTE_KLASORU secim.json
LISTE_KLASORU: TİTCK getkubktviewdatatable cevaplarının (s0.json, s1.json ...) olduğu klasör.
Her etken madde için bir kullanma talimatı (KT) seçer.
"""
import json,glob,re,sys,collections,unicodedata
DB,LISTE,OUT=sys.argv[1:4]
TR=str.maketrans('İIıiŞşĞğÜüÖöÇç','IIIISSGGUUOOCC')
def norm(s):
    s=(s or '').translate(TR).upper()
    s=''.join(c for c in unicodedata.normalize('NFD',s) if not unicodedata.combining(c))
    return re.sub(r'\s+',' ',s).strip()
def anahtar(s): return re.sub(r'[^A-Z0-9]','',norm(s))
ORAL=re.compile(r'\b(TABLET|TB|FTB|KAPSUL|KAP|SURUP|SUSP|SUSPANSIYON|SASE|GRANUL|ORAL|DRAJE|PASTIL|EFERVESAN|SOLUSYON)\b')
NOT_ORAL=re.compile(r'\b(ENJ|ENJEKSIYON|INFUZYON|AMPUL|FLAKON|KREM|POMAD|JEL|GOZ|KULAK|BURUN|INHALASYON|SPREY|VAJINAL|SUPOZITUAR|REKTAL|TOPIKAL|DERMAL|FLASTER|TRANSDERMAL)\b')
d=json.load(open(DB))
L=[]
for f in glob.glob(LISTE+'/s*.json'): L+=json.load(open(f))['data']
kt={}
for x in L:
    m=re.search(r'href="([^"]+)"',x.get('documentPathKt') or '')
    if not m: continue
    n=norm(x['name'])
    if NOT_ORAL.search(n) or not ORAL.search(n.replace('TABLET','TABLET ')): continue
    marka=re.split(r'[^A-Z0-9-]',n)[0]
    kt.setdefault(marka,[]).append((m.group(1),x['confirmationDateKt'] or '',set(re.findall(r'\d+(?:[.,]\d+)?',n)),x['name']))
gruplar=collections.defaultdict(list)
for b,v in d['ilaclar'].items():
    if not v[3] or not v[1]: continue
    ad=norm(v[0])
    if NOT_ORAL.search(ad) or not ORAL.search(ad): continue
    gruplar[norm(v[1])].append(v[0])
sec={};yok=[]
def tarih(t):
    p=t.split('/'); return p[2]+p[1]+p[0] if len(p)==3 else ''
for et,adlar in gruplar.items():
    aday=[]
    for a in adlar:
        na=norm(a); marka=re.split(r'[^A-Z0-9-]',na)[0]; sa=set(re.findall(r'\d+(?:[.,]\d+)?',na))
        for u,t,sn,kn in kt.get(marka,[]): aday.append((len(sa&sn),tarih(t),kn,u))
    if aday:
        aday.sort(reverse=True); sec[et]={'ad':aday[0][2],'url':aday[0][3],'tarih':aday[0][1]}
    else: yok.append(et)
json.dump(sec,open(OUT,'w'),ensure_ascii=False,indent=1)
print('oral etken',len(gruplar),'kt bulundu',len(sec),'yok',len(yok))
print('ornek yok',yok[:25])
