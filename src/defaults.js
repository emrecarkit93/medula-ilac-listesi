// Varsayılan ayarlar. Ayarlar sayfasından değiştirilebilir.
(function (root) {
  'use strict';

  const DEFAULTS = {
    // Programın açtığı Medula adresi.
    medulaAdres: 'https://medeczane.sgk.gov.tr/eczane/PostLogoutRedirectServlet',
    // Medula giriş bilgileri. Program bunları bilgisayarda şifreli saklar.
    kullaniciAdi: '',
    sifre: '',
    // Medula ilaç tablosuna "Raporlu Reçete Giriş Tarihi" sütununu ekle.
    girisSutunu: true,
    // Listelenen hastanın adını ve T.C. numarasını hasta rehberine kaydet.
    rehberKaydet: true,
    // İlacın kullanım bilgisini (aç/tok) listeye yaz.
    // Bugün dahil kaç iş günü içinde yazılabilecek ilaçlar listeye girer.
    isGunuSayisi: 4,
    // Raporlu ilaçlarda "verilebileceği tarih"ten kaç gün önce yazılabilir.
    raporluGunOnce: 15,
    // "Verilebileceği tarih" son kaç ay içindeyse ilaç sürekli sayılır.
    surekliAy: 3,
    // İlk alımda ve sürekli kullanımda kaç günlük ilaç verilir.
    ilkAlimGun: 30,
    surekliGun: 90,
    // Ağrı kesici ve kas gevşeticide en fazla kutu.
    agriKasMaxKutu: 2,
    // Grip / soğuk algınlığı, akut ilaç (bulantı, kusma vb.) ve antibiyotik: her zaman bu kadar kutu
    akutKutu: 1,
    // Listede her ilacın tarihini göster: 'gelecek' (yalnız bugünden sonra), 'her-zaman', 'hic'
    tarihGoster: 'gelecek',

    // Resmi tatiller. Her satıra bir tarih veya "başlangıç - bitiş" aralığı.
    // Yarım gün arifeler iş günü sayılır. # ile başlayan satır açıklamadır.
    tatiller: [
      '# 2026',
      '01.01.2026  Yılbaşı',
      '20.03.2026 - 22.03.2026  Ramazan Bayramı',
      '23.04.2026',
      '01.05.2026',
      '19.05.2026',
      '27.05.2026 - 30.05.2026  Kurban Bayramı',
      '15.07.2026',
      '30.08.2026',
      '29.10.2026',
      '# 2027 (dini bayramları Diyanet takviminden kontrol edin)',
      '01.01.2027  Yılbaşı',
      '09.03.2027 - 11.03.2027  Ramazan Bayramı',
      '23.04.2027',
      '01.05.2027',
      '16.05.2027 - 19.05.2027  Kurban Bayramı',
      '15.07.2027',
      '30.08.2027',
      '29.10.2027'
    ].join('\n'),

    // İlaç grupları, ATC kodları ve sütun başlıkları listelerinin sürümü.
    // Artınca yeni kelimeler kullanıcının kayıtlı listelerine eklenir.
    listeSurum: 9,

    // Medula sayfasının yakınlığı ve pencereye otomatik sığdırma.
    medulaYakinlik: 0.85,
    otomatikSigdir: true,
    // Girişten sonra alttaki "Reçete Listesi" > Sorgula > rastgele bir reçete
    gunlukListe: true,
    kendimSecerim: false, // true: program liste yapmaz, ilaçları kullanıcı seçer (Medula tablosundaki radyo butonları)

    // İlaç adında aranan kelimeler (kelime başında eşleşir, Türkçe harf farkı yok sayılır).
    anahtarlar: {
      antibiyotik: [
        'AMOKSISILIN', 'AMOKSILIN', 'AUGMENTIN', 'KLAMOKS', 'LARGOPEN', 'AMOKLAVIN', 'CROXILEX',
        'DUOCID', 'ALFOXIL', 'SULTAMISILIN', 'AMPISID', 'SEFUROKSIM', 'ZINNAT', 'AKSEF', 'CEFAKS',
        'SEFIKSIM', 'SUPRAX', 'SEFDINIR', 'SEFPODOKSIM', 'SEFPROZIL', 'SEFALEKSIN', 'KLARITROMISIN',
        'KLACID', 'MACROL', 'AZITROMISIN', 'ZITROMAX', 'AZRO', 'AZOMAX', 'ERITROMISIN',
        'SIPROFLOKSASIN', 'CIPROXIN', 'CIPRO', 'LEVOFLOKSASIN', 'TAVANIC', 'LEVOXIN',
        'MOKSIFLOKSASIN', 'AVELOX', 'OFLOKSASIN', 'TARIVID', 'DOKSISIKLIN', 'MONODOKS', 'TETRADOX',
        'METRONIDAZOL', 'FLAGYL', 'NITROFURANTOIN', 'FURADANTIN', 'FOSFOMISIN', 'MONUROL',
        'BACTRIM', 'TRIMETOPRIM', 'KLINDAMISIN', 'CLEOCIN', 'LINEZOLID'
      ],
      agri: [
        'PAROL', 'PARASETAMOL', 'PARACETAMOL', 'MINOSET', 'TYLOL', 'CALPOL', 'MAJEZIK', 'FLURBIPROFEN',
        'ARVELES', 'DEKSKETOPROFEN', 'DEXKETOPROFEN', 'DIKLOFENAK', 'DICLOFENAC', 'VOLTAREN',
        'CATAFLAM', 'DIKLORON', 'DOLOREX', 'APRANAX', 'NAPROKSEN', 'NAPROSYN', 'IBUPROFEN', 'BRUFEN',
        'NUROFEN', 'PEDIFEN', 'ETODOLAK', 'ETOL', 'LORNOKSIKAM', 'XEFO', 'MELOKSIKAM', 'MELOX',
        'TENOKSIKAM', 'TILCOTIL', 'PIROKSIKAM', 'FELDENE', 'METAMIZOL', 'NOVALGIN', 'TRAMADOL',
        'CONTRAMAL', 'KETOPROFEN', 'PROFENID', 'ASEKLOFENAK', 'ACEKLOFENAK', 'BIOFENAC',
        'INDOMETAZIN', 'ENDOL', 'NIMESULID', 'MESULID', 'SELEKOKSIB', 'CELEBREX', 'ETORIKOKSIB',
        'ARCOXIA', 'DEXOFEN', 'DOLVEN', 'NOVALJIN', 'DEKSALGIN', 'DIKLORON'
      ],
      // Ateş düşürücü ağrı kesiciler (parasetamol, metamizol vb.): raporsuz da listeye girer, 1 kutu yazılır
      ates: [
        'VERMIDON', 'PAROL', 'PARASETAMOL', 'PARACETAMOL', 'MINOSET', 'CALPOL', 'PANADOL', 'TYLOL', 'REMIDON',
        'GERALGINE', 'AFEBRYL', 'DOLADAMON', 'PARAMIDON', 'PANALGINE', 'NOVALGIN', 'NOVALJIN', 'METAMIZOL'
      ],
      kas: [
        'TIYOKOLSIKOSID', 'MUSCORIL', 'MUSCOFLEX', 'MYORIL', 'COLTRAMYL', 'TIZANIDIN', 'SIRDALUD',
        'KLORZOKSAZON', 'MUSKAZON', 'MUSCAZON', 'PARAFON', 'ADOLORIN', 'METOKARBAMOL', 'EPERIZON'
      ],
      mide: [
        'PANTOPRAZOL', 'PANTPAS', 'PULCET', 'LANSOPRAZOL', 'LANSOR', 'OMEPRAZOL', 'LOSEC',
        'ESOMEPRAZOL', 'NEXIUM', 'RABEPRAZOL', 'PARIET', 'DEKSLANSOPRAZOL', 'DEXILANT',
        'FAMOTIDIN', 'FAMODIN', 'RANITIDIN', 'NIZATIDIN', 'SUKRALFAT', 'ANTEPSIN', 'BIZMOPEN'
      ],
      // Mide ilacı olsa da akut kullanılan, listeye girmeyenler.
      mideAkut: ['BIZMOPEN', 'CIGNEME'],
      // Antiasit ve reflü ilaçları (Rennie gibi): akut mide ilacı sayılır, listeye girmez, 1 kutu yazılır.
      antiasit: ['RENNIE', 'TALCID', 'MAALOX', 'GAVISCON', 'ANTASIT', 'HIDROTALSIT'],
      // Grip ve soğuk algınlığı ilaçları (raporlu olsa da listeye girmez).
      // Etken maddede de aranır (ör. psödoefedrin).
      grip: [
        'GRIP', 'GRIBEX', 'GRIBEKS', 'GRIBO', 'THERAFLU', 'TERAGRIP', 'KATARIN', 'KATACOLD', 'A-FERIN', 'AFERIN',
        'COLD', 'IBUCOLD', 'MULTICOLD', 'MEDICOLD', 'TRICOLD', 'PENCOLD', 'DAYCOLD', 'COLDREX',
        'DEFLU', 'DROFLU', 'FORFLU', 'CETAFLU', 'PAFEFLU', 'SUDAFED', 'ACTIFED', 'VICKS', 'TYLOL HOT', 'TYLOLHOT',
        'TYLOLFEN HOT', 'PAROL HOT', 'VERMIDON HOT', 'MAXIHOT', 'GERALGINE-HOT', 'SINECOD', 'SOGUK ALGINLIGI',
        'PSODOEFEDRIN', 'PSEUDOEFEDRIN', 'PSEUDOEPHEDRINE', 'DEKSTROMETORFAN', 'BUTAMIRAT', 'LEVODROPROPIZIN',
        // Grip antiviralleri (Enfluvir grubu)
        'OSELTAMIVIR', 'ZANAMIVIR', 'PERAMIVIR', 'BALOKSAVIR', 'ENFLUVIR', 'TAMIFLU', 'CYOVEL', 'ENZAFLU', 'ETAMIVIR',
        'FLUZAVIR', 'NOVAVIR', 'OSEFLU', 'OSELMIR', 'RELIFLU', 'SELTAVIR', 'OVIREFLU', 'FLUSELTA', 'RELENZA', 'XOFLUZA', 'INFLUVIRAN'
      ],
      // Akut ilaçlar (balgam söktürücü vb.). Listeye girmez.
      akut: [
        'ASETILSISTEIN', 'ASIST', 'FLUIMUCIL', 'AMBROKSOL', 'MUCOSOLVAN', 'ERDOSTEIN',
        'KARBOSISTEIN', 'GUAIFENESIN', 'BROMHEKSIN',
        // Bulantı ve kusma ilaçları
        'METPAMID', 'METOKLOPRAMID', 'ONDANSETRON', 'ZOFRAN', 'DOMPERIDON', 'MOTILIUM', 'GRANISETRON',
        'DRAMAMINE', 'DIMENHIDRINAT', 'MEKLIFEM'
      ],
      // Pinix, Lomotil ve Diafuryl grubu: listeye kendiliğinden girmez. Elle eklenirse 3 aylık yazılmaz, ilk alım günü (30) kadar yazılır.
      // Etken maddede de aranır.
      ucAyYok: [
        'PINIX', 'DOLOSPAS', 'OTILIKS PLUS', 'SIMEPAZM', 'SIMFLAT', 'SIMLINOX', 'SIMOTRAN', 'SPASMOFLAT', 'SPAZOLIT',
        'METSIL', 'METIGAST', 'METLINOX', 'SIMEXIL', 'SIMFIX', 'WELLSIMET',
        'LOMOTIL', 'DIFENOKSILAT', 'LOPERMID', 'LOPERAMID',
        'DIAFURYL', 'DIARIDEX', 'ERCEFURYL', 'ERFULYN', 'NIFUROKSAZID', 'NIFUROXAZIDE'
      ],
      // Listeye kendiliğinden girmeyen, gerekirse elle eklenen ilaçlar (Dicetel grubu). Etken maddede de aranır.
      listeDisi: [
        'DICETEL', 'ARPIN', 'DISAVER', 'PINADES', 'PINGASTRO', 'PIVERTEL', 'SOLOPINA', 'UPSLACK', 'ZONPAS', 'PINAVERYUM', 'PINAVERIUM'
      ],
      // Akut ilaç formları. Adında TABLET/KAPSÜL geçmeyen ilaçlarda aranır.
      akutForm: ['KREM', 'POMAD', 'MERHEM', 'JEL', 'LOSYON', 'GARGARA', 'SPREY', 'PASTIL', 'BURUN DAMLASI',
        'KULAK DAMLASI', 'VAJINAL', 'OVUL', 'AGIZ BAKIM', 'AGIZ YIKAMA']
    },

    // İlaç tablosunda ATC kodu varsa bu kodlarla başlayanlar da o gruba girer.
    atc: {
      antibiyotik: ['J01'],
      // N02B ağrı kesici ve ateş düşürücü (parasetamol, metamizol, aspirin 500)
      ates: ['N02B'],
      agri: ['M01', 'N02'],
      kas: ['M03'],
      mide: ['A02B'],
      // A02A antiasitler (Rennie, Talcid): akut mide ilacı
      mideAkut: ['A02A'],
      // R05C balgam söktürücü, R01A burun spreyi/damlası, R02A boğaz, A01AD ağız/gargara,
      // D01A deri mantar, M02A ağrı jeli/spreyi, S02 kulak, G01A vajinal
      // R05X soğuk algınlığı karışımları, R05D öksürük kesici, R05F karışımlar, R01B ağızdan burun açıcı
      // J05AH ve J05AX25 grip antiviralleri (oseltamivir, zanamivir, peramivir, baloksavir)
      grip: ['R05X', 'R05D', 'R05F', 'R01B', 'J05AH', 'J05AX25'],
      // A03FA bulantı/mide boşaltıcı (metoklopramid, domperidon), A04A bulantı-kusma (ondansetron),
      // R06AA11/R06AA52 dimenhidrinat (Dramamine), R06AE55 meklizin karışımı (gebelik bulantısı)
      akut: ['R05C', 'R01A', 'R02A', 'A01AD', 'D01A', 'M02A', 'S02', 'G01A', 'A03FA', 'A04A', 'R06AA11', 'R06AA52', 'R06AE55'],
      // A03AX13 otilonyum + simetikon ve simetikon (Pinix), A07DA difenoksilat ve loperamid (Lomotil), A07AX03 nifuroksazid (Diafuryl)
      ucAyYok: ['A03AX13', 'A07DA', 'A07AX03'],
      // A03AX04 pinaveryum (Dicetel)
      listeDisi: ['A03AX04']
    },

    // Medula tablosundaki sütun başlıkları (Türkçe harf ve büyük/küçük harf farkı yok sayılır).
    basliklar: {
      ad: ['ILAC ADI', 'ILAC', 'ILAC ISMI', 'URUN ADI'],
      verilebilecek: ['VERILEBILECEGI TARIH', 'VERILEBILECEGI TARIHI', 'VERILEBILECEK TARIH', 'VERILEBILIR TARIH', 'VERILEBILECEGI'],
      alim: ['ILAC ALIM TARIHI', 'ILAC ALIM TAR', 'ALIM TARIHI', 'ALIM TAR'],
      doz: ['ILAC KULLANIMI', 'KULLANIM DOZU', 'DOZ', 'DOZU', 'KULLANIM'],
      periyot: ['KULLANIM PERIYODU', 'PERIYOT', 'PERIYOD'],
      periyotBirim: ['PERIYOT BIRIMI', 'PERIYOD BIRIMI', 'BIRIM'],
      rapor: ['RAP. TESHISI/ RAP. TAK. NO', 'RAP. TESHISI', 'RAP. TAK. NO', 'RAPOR', 'RAPOR NO', 'RAPOR KODU', 'RAPOR TAKIP NO', 'RAPOR BILGISI'],
      barkod: ['BARKOD', 'BARKODU'],
      atc: ['ATC', 'ATC KODU'],
      kutuBoyu: ['AMBALAJ MIKTARI', 'KUTUDAKI ADET'],
      // Reçetede verilen kutu sayısı. Kutudaki adet bilinmezse son alımdaki bu sayı yazılır.
      adet: ['ADET', 'KUTU ADEDI', 'KUTU SAYISI', 'VERILEN ADET', 'ALINAN ADET']
    },

    // Otomatik bulma çalışmazsa CSS seçici girilebilir (boş = otomatik).
    tcSecici: '',
    ilacSecici: ''
  };

  root.MedulaDefaults = DEFAULTS;
  if (typeof module !== 'undefined' && module.exports) module.exports = DEFAULTS;
})(typeof globalThis !== 'undefined' ? globalThis : this);
