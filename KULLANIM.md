# Medula İlaç Listesi: kullanım kılavuzu

Bu program, hastanın yazılma günü gelen ilaçlarını Medula'dan okur ve listeler. Program kuralları sizin yerinize uygular.

## Kurulum

1. Programı şu bağlantıdan indirin: https://github.com/emrecarkit93/medula-ilac-listesi/releases/latest/download/MedulaIlacListesi.exe
2. Dosyayı çift tıklayın. Kurulum gerekmez.

Her sürümün dosya adında sürüm numarası vardır, ör. `MedulaIlacListesiv37.exe`. Tüm sürümler şu sayfadadır: https://github.com/emrecarkit93/medula-ilac-listesi/releases . Yukarıdaki bağlantı her zaman en son sürümü indirir. Programın sürüm numarası pencerenin başlığında da yazar, ör. "Medula İlaç Listesi v37".

3. Windows "Bilinmeyen yayımcı" uyarısı gösterebilir. "Ek bilgi" ve sonra "Yine de çalıştır" seçin. Program imzalı olmadığı için bu uyarı çıkar.

### Açılış süresi

Her yeni sürümün **ilk** açılışı daha uzun sürer. Program bu sırada dosyalarını bilgisayara çıkarır ve "İlk açılış hazırlanıyor, lütfen bekleyin..." yazar. Sonraki açılışlarda program bu işi yapmaz ve hemen açılır.

- Dosyalar şu klasördedir: `%LOCALAPPDATA%\MedulaIlacListesi\program` . Klasör yaklaşık 320 MB yer tutar.
- Yeni sürümü açınca program eski sürümün dosyalarını siler.
- Klasörü silerseniz bir şey kaybolmaz. Program sonraki açılışta dosyaları yeniden çıkarır. Hasta rehberi ve ayarlar bu klasörde durmaz.
- Program bu klasöre yazamazsa `%USERPROFILE%\MedulaIlacListesi\program` klasörünü kullanır. Oraya da yazamazsa geçici klasörden çalışır. O zaman her açılış yavaş olur.
- "İlk açılış hazırlanıyor" yazısı her açılışta çıkıyorsa Ayarlar > İleri düzey > "Tanı bilgisini kopyala" butonuna basın ve bilgiyi geliştiriciye gönderin. Program son 10 açılışın süresini ve dosyaları neden yeniden çıkardığını bu bilgiye yazar.

Programın simgesi kırmızı beyaz bir ilaç kapsülüdür. Yeni sürümü eski dosyanın üzerine kaydederseniz Windows eski simgeyi göstermeye devam edebilir. Windows simgeleri bir önbellekte saklar. Simgeyi yenilemek için:

1. <kbd>Windows</kbd> + <kbd>R</kbd> tuşlarına basın.
2. `ie4uinit.exe -show` yazın ve <kbd>Enter</kbd> tuşuna basın.
3. Simge değişmezse bilgisayarı yeniden başlatın.

Görev çubuğuna eski sürümü sabitlediyseniz sabitlemeyi kaldırın. Sonra yeni sürümü açın ve yeniden sabitleyin.

## Ekran

- **Sol taraf:** Medula sayfası. Medula'ya her zamanki gibi giriş yapın.
- **Üst çubuk:** Geri, ileri, yenile ve "Medula" (ana sayfa) butonları. Yanında Medula sayfasının boyutu için −, + ve "Sığdır" butonları var. "Sığdır" açıkken program sayfayı pencereye kendisi sığdırır, yatay kaydırma gerekmez. Program sayfayı yalnız sayfa pencereden taşarsa küçültür. Sayfa sığıyorsa boyut değişmez. Pencereyi büyütürseniz program sayfayı yeniden sığdırır. − veya + butonuna basınca otomatik sığdırma kapanır. Tekrar açmak için "Sığdır" butonuna basın.
- **Yazdır:** "Medula" butonunun yanındaki buton. Soldaki Medula panelinde açık olan sayfayı yazdırır. Yazıcı seçme penceresi açılır. Yazıcıyı ve sayfa ayarlarını seçin, sonra "Yazdır" butonuna basın. Medula'nın ayrı pencerede açtığı sayfalar bu butonla yazdırılmaz.
- **Ekran görüntüsü:** "Medula'yı kapat" butonunun sağındaki ince çerçeveli fotoğraf makinesi ikonu. Soldaki Medula sayfasının tamamının görüntüsünü alır ve panoya kopyalar. Ekranda görünmeyen, aşağı kaydırınca çıkan kısım da görüntüye girer. Çekim sırasında sayfa çok kısa bir süre değişir, sonra eski haline döner. Görüntüyü istediğiniz yere (ör. Word, e-posta veya WhatsApp) yapıştırabilirsiniz. Program görüntüyü dosyaya kaydetmez, yalnız panoya alır.
- **Sağ panel:** T.C. alanı, ilaç listesi ve ayarlar.
- **Medula'yı kapat / Medula'yı aç:** Üst çubukta "Medula'yı yenile" butonunun sağındaki buton. "Medula'yı kapat" soldaki Medula sayfasını kapatır. "Medula'yı aç" Medula'yı giriş sayfasından yeniden açar. Medula bir hata verip ilerlemezse bu butonla sayfayı kapatıp yeniden açın. Kapatınca program eski Medula oturumunu ve önbelleği siler. Açınca giriş sayfası temiz gelir ve yeni bir güvenlik kodu ister. Sayfa boyutu da sıfırlanır ve program sayfayı yeniden sığdırır. Kapatınca sağ paneldeki hasta bilgileri ve ilaç listesi de temizlenir. Ayarlar ve hasta rehberi silinmez.
- **Medula'yı yenile:** Üst çubukta "Yazdır" butonunun sağındaki buton. Medula sayfasını kapatıp hemen yeniden açar. Kapatmadaki gibi oturum, önbellek ve sağ paneldeki hasta bilgileri silinir. Giriş sayfası temiz gelir.

## İlk açılışta: Medula girişi

1. Sağ paneldeki **Ayarlar** sekmesini açın.
2. "Medula girişi" bölümüne kullanıcı adını ve şifreyi yazın.
3. "Kaydet" butonuna basın.

Bundan sonra program, Medula giriş sayfasında kullanıcı adı ve şifre alanlarını kendisi doldurur. Program "Güvenlik Anahtarı" alanında kalan eski kodu siler ve imleci bu alana getirir. KVKK kutusu işaretli gelir. Bilgiler yalnız bu bilgisayarda ve şifreli saklanır.

1. Resimdeki güvenlik kodunu yazın.
2. <kbd>Enter</kbd> tuşuna basın. Program "Giriş Yap" butonuna basar.

Program güvenlik kodunu kendisi okumaz. Bu kod, Medula'ya bir kişinin girdiğini doğrulamak için vardır.

### Girişten sonra: günlük reçete listesi

Giriş yapınca Medula ana sayfası (Duyurular) açılır. Program bundan sonra bu adımları kendisi ve hızlıca yapar:

1. Soldaki menüde alttaki (2.) "Reçete Listesi" bağlantısına basar. "Reçete Listesi Sorgulama (Günlük)" ekranı açılır.
2. "Sorgula" butonuna basar. "Fatura Türü" ve "Dönem" alanları Medula'nın seçtiği gibi kalır.
3. Listelenen reçetelerden rastgele birini açar.

Ekran 3 saniyede gelmezse program bağlantıya bir kez daha basar.

Program her adımı sağ paneldeki durum satırına yazar (ör. "Günlük listeden 2. reçete açıldı"). Listede reçete yoksa program bunu yazar ve durur. Program bu işi her girişte bir kez yapar: program açılınca, Medula'ya giriş yapınca ve "Medula'yı aç" butonundan sonra. Medula sayfayı yeniden yüklemeden değiştirse de program menüyü her saniye arar ve bulur.

Ayarlar sekmesindeki "Girişten sonra menüde alttaki Reçete Listesi bağlantısına bas, Sorgula butonuna bas" kutusu bu işi açar veya kapatır. Yanındaki "Şimdi dene" butonu bu işi hemen yapar. Medula'ya giriş yaptıktan sonra bu butonu kullanın.

**Çalışmazsa:**

1. Durum satırındaki uyarıyı okuyun. Uyarı, programın hangi adımda durduğunu söyler.
2. Ayarlar > İleri düzey > "Tanı bilgisini kopyala" butonuna basın.
3. Kopyalanan metni geliştiriciye gönderin. Metinde programın adımları ve Medula sayfasının yapısı (menü, butonlar, tablo başlıkları) yazar. T.C. numaraları ve hasta adları gizlenir.

## "Reçete Giriş ekranına yeniden giriş yapınız" uyarısı

- Bu uyarı genellikle tarayıcının geri tuşu kullanılınca çıkar. Programın üst çubuktaki ◀ butonu artık önce Medula'nın "Geri Dön" butonuna basar. Bu buton yoksa tarayıcı geri tuşunu kullanır.
- Uyarı yine çıkarsa program menüden "Reçete Giriş" ekranını kendisi açar ve son hastanın T.C. numarasını yazar. "İlaç" butonuna basmaz.
- Program bir ekranda butona yalnız bir kez basar. Ekranda birden çok çerçeve olsa da aynı buton iki kez tıklanmaz.

## Medula tablosunda renkler ve radyo butonları

Bir hastayı listelediğinizde, Medula'daki ilaç tablosunda:

- Yeşil satır: ilacın yazılma günü geldi.
- Kırmızı satır: ilacın yazılma günü gelmedi.
- Her satırın solunda bir radyo butonu vardır. Program listeye eklediği ilaçların radyo butonunu işaretler.

Radyo butonuna basarsanız ilaç sağ paneldeki listeye eklenir. İşaretli bir radyo butonuna yeniden basarsanız ilaç listeden çıkar. Sağ paneldeki × ve "Ekle" butonları da radyo butonlarını günceller.

Renk yalnız tarihe göredir. Günü gelen bir grip ilacı veya raporsuz antibiyotik de yeşil görünür, ama listeye girmez. Nedeni "Listeye girmeyenler" bölümünde yazar.

**Günü gelmedi uyarısı:** Listeye günü gelmemiş bir ilaç eklerseniz (radyo butonu, "Ekle" butonu veya "İlaç ekle" araması ile), ilacın satırında kırmızı bir uyarı çıkar, ör. "Günü gelmedi, yazılabileceği tarih: 25.12.2026 Cuma". "İlaç ekle" araması ile eklediğiniz ilaçta program, hastanın Medula kayıtlarındaki aynı ilaca bakar (aynı barkod, aynı ad veya aynı etken madde ve doz).

Programın liste yapmasını istemiyorsanız: Ayarlar > "Program liste yapmasın, ilaçları Medula tablosundaki radyo butonları ile kendim seçeyim" kutusunu işaretleyin ve "Kaydet" butonuna basın. O zaman liste boş başlar ve ilaçları siz seçersiniz.

## Hasta rehberi: hastayı adıyla bulma

T.C. alanına numara yerine hastanın adını yazabilirsiniz. Program eşleşen hastaları altta gösterir. Bir hastaya tıklayın, liste çıkar. Tek hasta eşleşirse Enter tuşu yeterlidir. Adın ve soyadın ilk harfleri de yeter, örneğin "emi ays".

Rehber iki yolla dolar:

- **Kendiliğinden:** Program her listede hastanın adını ve T.C. numarasını rehbere kaydeder.
- **İçe aktararak:** Ayarlar > Hasta rehberi bölümünde "Excel dosyasından içe aktar (.xlsx veya CSV)" butonuna basın ve dosyayı seçin. Bir hasta listesini kopyalayıp kutuya da yapıştırabilirsiniz.

Excel dosyası için kurallar:

- Dosyada T.C. ve ad soyad sütunları olmalı. Başlıklar `hasta_ad`, `hasta_soyad`, `hasta_tc` veya "Adı", "Soyadı", "T.C. Kimlik No" gibi olabilir.
- Adı ve soyadı boş olan T.C. numaraları alınmaz.
- Geçersiz T.C. numaraları alınmaz.
- "Not" veya "Açıklama" sütunu varsa, program o sütunu hasta notu olarak alır.
- Telefon sütunları alınmaz.
- Eski Excel biçimi (.xls) okunmaz. Dosyayı Excel'de açın, "Farklı Kaydet" ile ".xlsx" olarak kaydedin.
- Aynı dosyayı yeniden içe aktarırsanız kayıtlar çoğalmaz. Yazdığınız notlar silinmez.

### Hasta notu

Her hastaya kısa bir not yazabilirsiniz (en çok 500 harf).

1. Arama kutusuna hastanın adını veya T.C. numarasını yazın.
2. Öneri satırının sağındaki "Not yaz" butonuna basın. Notu olan hastada bu buton "Not düzenle" olarak görünür.
3. Aynı satırda açılan küçük alana notu yazın.
4. "Kaydet" butonuna basın (veya Enter). Notu silmek için "Sil" butonuna basın.

Not, arama önerilerinde hastanın adının altında küçük yazıyla görünür.

### Rehberi başka bilgisayara taşıma

Hastalar, programın (`.exe`) yanındaki `hasta-rehberi.json` dosyasında durur. Program bu dosyayı kendisi oluşturur ve günceller.

**Dikkat:** Bu dosya şifresizdir. Dosyayı açan herkes hasta adlarını, T.C. numaralarını ve notları okuyabilir. Dosyayı e-posta veya WhatsApp ile göndermeyin. Programı başka birine verirken yalnız `.exe` dosyasını verin.

1. Eski bilgisayarda programı bir kez açın. Ayarlar > Hasta rehberi bölümünde hasta dosyasının yeri yazar.
2. Programı kapatın.
3. `.exe` dosyasını ve `hasta-rehberi.json` dosyasını birlikte kopyalayın.
4. Yeni bilgisayarda iki dosyayı aynı klasöre koyun ve programı açın.
5. Taşıma bitince dosyayı USB bellekten silin.

- Program ayrıca Windows kullanıcı klasöründe şifreli bir kopya tutar. Programı başka bir klasöre koyarsanız hastalar kaybolmaz, program dosyayı yeni klasörde yeniden oluşturur. Eski klasördeki dosyayı elle silin.
- Yeni bilgisayarda zaten hasta varsa iki rehber birleşir. Hiçbir hasta silinmez.
- "Rehberi sil" butonu programın yanındaki dosyayı da siler.
- Program klasöre yazamazsa Ayarlar > Hasta rehberi bölümünde kırmızı bir uyarı çıkar. Programı yazma izni olan bir klasöre taşıyın, ör. Belgeler.
- Medula şifresi, ayarlar ve elle yazılan etken madde bilgileri bu dosyada yoktur.

### Parolalı yedek

Hastaları parola ile korunan bir dosya ile taşımak isterseniz:

1. Ayarlar > Hasta rehberi bölümünde "Yedek parolası" kutusuna en az 8 karakterli bir parola yazın.
2. "Yedek al" butonuna basın ve dosyayı kaydedin.
3. Öteki bilgisayarda aynı parolayı yazın, "Yedekten yükle" butonuna basın ve dosyayı seçin.

- Yedek; hasta adlarını, T.C. numaralarını, notları ve son listelenme tarihlerini içerir. Ayarları, Medula şifresini ve elle yazılan etken madde bilgilerini içermez.
- Yeni bilgisayardaki kayıtlar silinmez. Bir hastanın iki tarafta da notu varsa yeni bilgisayardaki not kalır.
- Parolayı unutursanız yedek açılamaz.
- Yükleme bitince yedek dosyasını USB bellekten silin.

### T.C. numarası ile arama

Kutuya T.C. numarasının en az 3 hanesini yazdığınızda, bu rakamlarla başlayan numaralar listelenir. Rakamla aramada numaranın tamamı görünür. 11 haneyi yazıp Enter tuşuna basarsanız program listeyi hemen yapar.

Rehber, programın yanındaki şifresiz `hasta-rehberi.json` dosyasında saklanır. Program TEBEOS veritabanını okumaz ve değiştirmez.

Güvenlik kontrolü: Medula sayfasında T.C. numarasının ilk 8 hanesi görünür. Program bunu yazdığınız numara ile karşılaştırır. Numaralar tutmazsa kırmızı bir uyarı gösterir ve adı rehbere kaydetmez.

## İlaç bilgileri: etken madde

Program, ilaçların etken maddesini ve ATC kodunu kendi veritabanından bulur. Veritabanı iki resmi listeden hazırlandı:

- TİTCK "Ruhsatlı Beşeri Tıbbi Ürünler Listesi" (11.12.2026)
- SGK "Bedeli Ödenecek İlaçlar Listesi" (EK-4/A, 29.08.2026)

Program ilacı Medula'daki barkoddan bulur. Etken madde ve ATC kodu, listede ilacın adının altında görünür.

### SGK etken madde kodları

Veritabanında ilaçların SGK etken madde kodları da var (ör. `SGKF98` = klopidogrel, ağızdan katı). Kodlar şu resmi kaynaklardan bulundu:

- SGK E-Rapor uygulaması etken madde listesi (EK-1: kod ve etken madde, EK-2: ilaç barkodu ve kod, 29.12.2010)
- SGK EK-4/A listesindeki eşdeğer ilaç grupları (aynı gruptaki yeni barkodlar aynı kodu alır)
- Etken madde adı ve ilaç formu (tablet, şurup, enjeksiyon gibi)

- Eczanede bulunup programa eklenen kodlar (2010'dan sonra çıkan ilaçlar, ör. empagliflozin `SGKGB1`, apiksaban `SGKG0H`, dapagliflozin `SGKG37`)

SGK listesindeki 7475 aktif ilacın 7315'inin kodu var. Kodu olmayan ilaçlarda Rapor Kontrol etken madde adı ile yapılır. Program bu ilaçların kodunu rapordan öğrenir veya siz kodu elle yazabilirsiniz.

İlacın kodu listede, ilacın adının altında "SGK kodu: SGKF98" gibi yazar. Kodun yanında ince çerçeveli bir kalem ikonu vardır. Bu ikona basarak kodu elle düzeltebilirsiniz. İkon her ilaçta çıkar, veritabanından gelen kodlar dahil. Yanlış bir kodu böyle düzeltirsiniz.

### Kodu rapordan öğrenme

İlacın kodu yoksa program Rapor Kontrol'de etken madde adını arar. Raporda etken madde adı birebir eşleşen satır varsa, program o satırdaki kodu öğrenir ve kaydeder. Sonuçta "SGK kodu rapordan öğrenildi ve kaydedildi: SGKGB1" gibi yazar.

- Program yalnız tek bir kod bulursa öğrenir. Birden çok farklı kod bulursa öğrenmez.
- Satırdaki etken madde sayısı ilacınki ile aynı olmalı. Örneğin tek etkenli timolol, "LATANOPROST+TIMOLOL" satırının kodunu almaz.
- Öğrenilen kodun yanında "(rapordan öğrenildi)" yazar. Kodu kalem ikonu ile değiştirebilir veya silebilirsiniz.

### SGK kodlarını Medula'dan alma

SGK listesindeki bazı ilaçların kodu yok, bazılarında birden çok kod yazıyor. Bir ilacın tek bir etken madde kodu olur. Program doğru kodu Medula'dan okuyabilir.

**Uyarı:** Yarım kalan reçeteniz varsa önce onu kaydedin. İş sürerken Medula'ya dokunmayın.

1. Medula'da giriş yapın ve "İlaç Ara" butonu görünen ekranı açın.
2. Ayarlar > İlaç bilgileri bölümünü açın.
3. "Kodları Medula'dan al" butonuna basın.

Program her ilaç için şu adımları yapar:

1. "İlaç Ara" butonuna basar.
2. Çıkan kutucuğa ilacın adını yazar.
3. "İlaç Bilgi" butonuna basar.
4. Gelen ekrandaki etken madde kodunu kaydeder.

Program yaptığı adımı butonların altına yazar. T.C., reçete ve hekim alanlarına yazmaz. "Kaydet", "Ekle" gibi reçeteyi değiştiren butonlara basmaz.

- Program kodu yalnız ekrandaki ilaç aranan ilaçsa kaydeder. Bunu barkoddan, barkod yoksa ilacın tam adından anlar.
- Ekranda birden çok kod okursa hiçbirini kaydetmez ve ilacı size gösterir.
- "Durdur" butonu işi durdurur. Kaydedilen kodlar silinmez. Yeniden başlatınca program kodu kaydedilmiş ilaçlara bakmaz.
- Ekran beklenen gibi değilse program birkaç ilaçtan sonra kendisi durur ve hangi adımda kaldığını yazar. O zaman Ayarlar > İleri düzey > "Tanı bilgisini kopyala" ile bilgiyi geliştiriciye gönderin.
- "Alınan kodları kopyala" barkod, ilaç adı ve kodu panoya kopyalar. Listeyi geliştiriciye gönderirseniz kodlar sonraki sürümde programın içinde gelir.
- Kodun yanında "(Medula'dan alındı)" yazar. Kodlar bu bilgisayarda kayıtlıdır.

### SGK kodunu elle kaydetme

Program ilacın kodunu bulamazsa ilacın hemen altında "SGK kodu bulunamadı:" alanı açılır.

1. Kodu kutuya yazın (ör. `SGKF98`). Küçük harf de yazabilirsiniz. Birden çok kod varsa aralarına boşluk koyun.
2. "Kaydet" butonuna veya <kbd>Enter</kbd> tuşuna basın.

Kod "SGK" ile başlar ve 6 karakterdir. Yanlış yazarsanız alanın altında uyarı çıkar. Program kodu kaydeder. Bu ilaç sonraki listelerde de bu kod ile kontrol edilir ve kodun yanında "(elle yazıldı)" yazar.

Kodu değiştirmek için kodun yanındaki kalem ikonuna basın. Açılan alanda yeni kodu yazın ve "Kaydet" butonuna basın. "Sil" butonu yalnız elle veya rapordan kayıtlı kod varsa çıkar ve o kaydı siler. Silince ilaç veritabanındaki koduna geri döner. Kayıtlı kodları Ayarlar > İlaç bilgileri bölümünde de görebilir ve silebilirsiniz. Bu bölüm kapalı gelir. "İlaç bilgileri" başlığına tıklayınca açılır. Rapor Kontrol yapıldıysa sonuç yeni koda göre hemen güncellenir.

Program ilacın grubunu (antibiyotik, ağrı kesici, kas gevşetici, mide koruyucu) önce ATC koduna göre bulur. ATC kodu yoksa ilacın adına bakar.

## Rapor Kontrol

Liste hazır olunca, siyah liste bölümünün altındaki **Rapor Kontrol** butonuna basın. Program şunları yapar:

1. Medula'da sağ üstteki "Geri Dön" butonuna basar.
2. Hastanın T.C. numarasını yazar ve "Rapor" butonuna basar.
3. Raporları tek tek açar. Her raporun etken maddelerini ve bitiş tarihini okur.
4. Listedeki her ilacın SGK etken madde kodunu raporlarda arar. İlacın kodu yoksa etken madde adını arar.

Program zaman kazanmak için raporları bu sırayla açar:

- Önce süresi devam eden raporları açar. En geç biten raporu önce açar.
- Listedeki bütün ilaçlar bulununca durur. Kalan raporları açmaz. Raporsuz görünen ilaçlar da aranır, çünkü bu ilaçlar hastanın başka bir raporunda olabilir. Kodu olan ilaç, kodu raporda bulununca bulunmuş sayılır.
- Raporsuz bir ilaç raporlarda yoksa program süresi devam eden bütün raporları açar. Bu durumda kontrol biraz uzun sürer.
- Süresi dolmuş raporları yalnız bulunamayan raporlu ilaç varsa açar.
- Etken maddesi bilinmeyen raporlu ilaç varsa bütün raporları açar.
- Aynı rapor listede birden çok satırda olsa da bir kez açılır.

Açılmayan raporlar sonucun altında bitiş tarihi ile yazar.

Sonuç, butonun altında ve ilaç tablosunda ilacın altında görünür:

- **Raporda var:** rapor numarası, eşleşen etken madde kodu ve bitiş tarihi yazar, ör. "Raporda var (rapor 556113617, kod SGKFI5), bitiş 30.09.2027."
- **Kod raporda yok, ama etken madde adı var:** program ilacı raporda bulur, ama kırmızı not çıkar: "Dikkat: ilacın etken madde kodu (SGKFUZ) raporda yok, rapor etken madde adı ile eşleşti. Medula ilacı kabul etmeyebilir, raporu kontrol edin." Bu durum çoğu zaman kombine ilaçlarda olur (ör. raporda valsartan kodu var, ilaç valsartan + hidroklorotiyazid).
- **Raporun bitimine 3 aydan az kaldı:** kırmızı not çıkar, ör. "Raporun bitimine 57 gün kaldı: bitiş 10.02.2027. Rapor yenilenmeli."
- **Raporun süresi dolmuş:** kırmızı not çıkar.
- **Bitiş tarihi okunamadı:** kırmızı not çıkar. Raporun bitiş tarihini Medula'da kontrol edin.
- **Raporlu ilacın etken maddesi raporlarda yok:** kırmızı not çıkar.
- **Raporsuz ilaç raporda yok:** yalnız bilgi olarak yazar.
- **Hastanın hiç raporu yok:** program her ilaç için "Raporu yok" uyarısı yazar. Listede raporlu görünen ilaçlarda ayrıca "Kontrol edin" yazar.

### Etken madde bilinmiyor

İlacın barkodu ilaç veritabanında yoksa program "Etken madde bilinmiyor, raporu elle kontrol edin." yazar. Bu notun altında bir kutu açılır.

1. Raporda aranacak bilgiyi kutuya yazın: etken madde adı (ör. `METOPROLOL`) veya rapordaki SGK kodu (ör. `SGKFDX`).
2. "Kaydet" butonuna veya <kbd>Enter</kbd> tuşuna basın.
3. Program açılan raporlarda bu bilgiyi hemen arar ve sonucu yazar.

Program bu bilgiyi kaydeder. Bu ilaç sonraki listelerde de bu bilgi ile kontrol edilir. İlaç tablosunda etken maddenin yanında "(elle yazıldı)" yazar. Bilgiyi değiştirmek için Rapor Kontrol sonucundaki kutuya yeni bilgiyi yazın. Kayıtlı bilgileri Ayarlar > İlaç bilgileri bölümünde görebilir ve silebilirsiniz.

Kutuya SGK kodu yazarsanız program yalnız kodu karşılaştırır. Etken madde adı yazarsanız program adı arar.

Etken madde adı ile aramada program yazım farklarını dikkate alır (ör. "clopidogrel" ve "KLOPİDOGREL"). Kombine ilaçlarda bütün etken maddeler raporda olmalı.

Kontrolden sonra Medula rapor ekranında kalır. Yeni bir liste yaptığınızda program "Geri Dön" butonuna kendisi basar ve T.C. ekranına döner.

Program rapor ekranlarını okuyamazsa butonun altında hata yazar. Bu durumda rapor ekranını açık bırakın. Sonra Ayarlar > İleri düzey > "Tanı bilgisini kopyala" butonuna basın ve metni geliştiriciye gönderin.

## İlaç ekle (arama kutusu)

Hasta listede olmayan bir ilaç isterse siyah listenin üstündeki "İlaç ekle" kutusunu kullanın.

1. Kutuya ilacın adını yazın (ör. `parol 500`). Adın bir bölümü yeterlidir.
2. Açılan listeden ilacı seçin. <kbd>Enter</kbd> ilk sonucu seçer. Ok tuşları ile listede gezebilirsiniz.
3. İlaç "Günde 1x1" dozu ile eklenir. Doz sütununda bir açılır liste (Günde, Haftada, Ayda, Yılda) ve yanında doz kutusu vardır. İmleç doz kutusuna gelir. Gerekirse dozu değiştirin (ör. `3x1`).
4. Program kutu sayısını hesaplar. Kutu sayısını isterseniz elle değiştirin.

- Elle eklenen ilaç raporsuz ve ilk alım (30 gün) kabul edilir.
- Hastanın Medula kayıtlarında olan ama listeye girmeyen ilaçlar sonuçlarda önce gelir ("Hastanın kayıtlarında"). Bunlar Medula'daki doz ve tarihleri ile eklenir. Dozu yanındaki alanlardan değiştirebilirsiniz.
- Listede zaten olan ilaç "Listede var" olarak gösterilir ve tekrar eklenmez.
- "pasif" ve "SGK listesinde yok" etiketleri dikkat içindir.
- Ağrı kesici (ateş düşürücüler hariç), kas gevşetici ve antibiyotik eklerseniz program bir uyarı yazar. Ateş düşürücü ağrı kesicilere (ör. Vermidon, Parol, Novalgin) 1 kutu, öteki ağrı kesici ve kas gevşeticilere 2 kutu yazılır. Tiyokolşikosid içeren ilaçlara (ör. Muscoril, Muscoflex Duo) 1 kutu yazılır ve uyarı çıkmaz.
- Arama şeker ölçüm çubuklarını ve insülin iğne uçlarını da bulur.
- Yeni hasta listelendiğinde elle eklenen ilaçlar silinir.

## Tıbbi malzeme ve aşılar

- Program şeker ölçüm çubuklarını ve insülin kalem iğne uçlarını tanır.
- Tanıma için önce barkod listesine bakar (`data/malzeme.json`). Barkod listede yoksa ürün adına bakar (STRIP, IGNE UCU, PEN NEEDLE vb.).
- Rapor Kontrol, şeker çubukları için raporda `SGKF0A - SEKER OLCUM CIHAZ VE CUBUKLARI` satırını arar. Kod SGKF0A veya SGKFOA olarak yazılsa da bulunur.
- Rapor Kontrol, iğne uçları için raporda `SGKF5M - IGNE UCU` satırını arar.
- Kutu sayısı: şeker çubuğu kutusunda adet yazmıyorsa 50 adet kabul edilir. İğne ucu kutusunda adet yazmıyorsa kutu sayısı "?" olur. Bu durumda kutu sayısını elle yazın.
- Aşılar (örnek: Vaxigrip) kısa adla gösterilir (örnek: "grip (influenza) aşısı"). Aşı her zaman 1 kutu ve "Tek doz" olarak yazılır.

## Raporlu Reçete Giriş Tarihi sütunu

Program, Medula'daki ilaç tablosunun sonuna "Raporlu Reçete Giriş Tarihi" sütununu ekler. Bu tarih, raporlu ilaçlarda "Verilebileceği Tarih"in 15 gün öncesidir. Yanında gün adı da yazar (ör. 18/3/2027 Perşembe). Raporsuz ilaçlarda bu sütun boş kalır. Sütunu Ayarlar sekmesinden kapatabilirsiniz.

## Kullanım

1. Medula'da "Reçete Sahibi T.C." alanının olduğu ekranı açın.
2. Hastanın T.C. numarasını kopyalayın.
3. "Yapıştır ve listele" butonuna basın. Program panodaki numarayı kutuya yazar ve listeler.
   - Numarayı veya hasta adını kutuya elle yazdıysanız "Listele" butonuna basın. Bu buton panoyu kullanmaz. <kbd>Enter</kbd> tuşu da aynı işi yapar.
4. Program numarayı Medula'daki alana yazar ve "İlaç" butonuna basar. Tablo gelince listeyi hazırlar.
5. Listeyi kontrol edin. Gerekirse kutu sayısını değiştirin, × ile ilaç çıkarın veya "Listeye girmeyenler" bölümünden ilaç ekleyin.
   - "Listeye girmeyenler" bölümünden "Ekle" ile eklenen ilaçta doz alanları açılır: [Günde ▼] [1x1]. Alanlarda Medula'daki doz yazar. Dozu değiştirince kutu sayısı yeniden hesaplanır. Medula'da doz yoksa "Günde 1x1" yazar.
6. "Kopyala" ile listeyi panoya alın, "Metin belgesi" ile yeni bir metin penceresinde açın veya "Yazdır" ile yazıcıya gönderin.
   - "Kopyala", "Metin belgesi" ve "Yazdır" butonları, yanlarındaki "Veresiyeye Bakıldı" işaretlenmeden çalışmaz. Önce hastanın veresiye kaydına bakın, sonra işaretleyin. Her yeni hastada işaret kalkar. Yanlışlıkla işaretlerseniz bir daha tıklayın.
   - Yazıcı çıktısında hasta adı, T.C. numarası ve tarih üstte yazar. İlaçlar tablo olarak çıkar: ilaç, kutu, kullanım. Yazılma tarihi bugünden sonra olan ilaç varsa tarih sütunu da çıkar. Liste notu en altta kutu içinde yazar.

**Kısayol** (program arkada açıkken de çalışır): T.C. numarasını kopyalayın, sonra `Ctrl+Shift+L` tuşlarına basın.

İlaç tablosu ekranda zaten açıksa "Açık listeyi oku" butonuna basın.

"Metin belgesi" penceresindeki yazıyı değiştirebilir ve kopyalayabilirsiniz. Değişiklikler sağ paneldeki listeye geçmez. Program bu metni hiçbir yere kaydetmez: pencereyi veya programı kapatınca metin kaybolur. Eski sürümlerin `Belgeler\İlaç Listeleri` klasörüne kaydettiği dosyalar silinmez, isterseniz elle silin.

## Uygulanan kurallar

**Tarih**

- Raporsuz ilaç: "verilebileceği tarih" ekranda göründüğü gibi kullanılır.
- Raporlu ilaç: "verilebileceği tarih"ten 15 gün önceki tarih kullanılır.
- Bugün dahil 4 iş günü içinde yazılabilecek ilaçlar listeye girer. Hafta sonu ve resmi tatiller sayılmaz.
- Raporlu ilaçlarda sınır 15 gün + 4 iş günüdür.

**Kutu sayısı**

- "Verilebileceği tarih" son 3 ay içindeyse ilaç sürekli sayılır ve 90 günlük verilir. Değilse ilk alım sayılır ve 30 günlük verilir.
- Pinix, Lomotil ve Diafuryl grubu ilaçlar listeye kendiliğinden girmez. Elle eklerseniz 3 aylık yazılmaz, raporlu ve sürekli kullanılsalar da 30 günlük yazılır. Şurup ve damlada kutudaki adet okunamazsa 1 kutu yazılır.
- Kutu = (günlük doz × gün) ÷ kutudaki adet. Sonuç her zaman yukarı yuvarlanır.
- Ateş düşürücü ağrı kesicilere (ör. Vermidon, Parol, Novalgin; ATC N02B), grip ve soğuk algınlığı ilaçlarına, akut ilaçlara (ör. Dramamine, Metpamid gibi bulantı ve kusma ilaçları, Rennie gibi antiasitler) ve antibiyotiklere her zaman 1 kutu yazılır. Program bu ilaçlarda dozu, kutudaki adedi ve 30/90 günü hesaba katmaz. Listede bu ilaçların yanında "Sabit · 1 kutu" yazar. Kutu sayısını Ayarlar sekmesinden değiştirebilirsiniz.
- Öteki ağrı kesici ve kas gevşeticilere (ör. Arveles, Majezik, Muskazon) her zaman 2 kutu yazılır. Program bu ilaçlarda dozu ve kutudaki adedi hesaba katmaz. Raporlu ve sürekli olsalar da 3 aylık hesaplanmazlar. Kutu sayısını Ayarlar sekmesinden değiştirebilirsiniz.
- Tiyokolşikosid içeren ilaçlar (ör. Muscoril, Muscoflex Duo, Dexcoril, Majezik Duo, Tiyokas) listeye kendiliğinden girmez. Program bunu etken maddeden bulur. Bu ilaçlar "Listeye girmeyenler" bölümünde "Tiyokolşikosid (kas gevşetici), gerekirse elle ekleyin" notu ile çıkar. Gerekirse "Ekle" butonu ile listeye ekleyin. Eklenen ilaca 1 kutu yazılır. Kutu sayısı Ayarlar'daki akut ilaç kutu sayısına bağlıdır.
- Program ilacın grubunu ATC koduna göre bulur. Bu nedenle baklofen ve tizanidin gibi kas gevşeticiler de 2 kutu yazılır. Bu ilaçlar tiyokolşikosid içermez.
- Program bir ilacı tanımazsa onu normal ilaç sayar. Bu durumda ilacın adını Ayarlar > İlaç grupları bölümünde doğru listeye ekleyin.
- Kutudaki adet ilaç adından okunur (ör. "30 FILM TABLET"). Okunamazsa program Medula tablosundaki "Adet" sütununa bakar ve ilacın en son alımındaki kutu sayısını yazar. Bu durumda ilacın altında "Kutudaki adet okunamadı, son alımdaki adet yazıldı (2 kutu)" notu çıkar. Kutu sayısını kontrol edin, gerekirse değiştirin.
- Son alımdaki adet de yoksa kutu alanı sarı görünür ve "Kutudaki adet okunamadı, kutuyu elle girin" yazar. Kutuyu elle girin.

**Listeye girmeyenler**

- Raporsuz antibiyotik, ağrı kesici ve kas gevşetici. Ateş düşürücüler (ör. Vermidon, Parol, Novalgin) bu kurala girmez: raporsuz da listeye girer ve 1 kutu yazılır.
- Tiyokolşikosid içeren ilaçlar (ör. Muscoril, Muscoflex Duo, Dexcoril). Raporlu olsalar da listeye girmez. Gerekirse "Ekle" ile elle ekleyin, 1 kutu yazılır.
- Grip ve soğuk algınlığı ilaçları (ör. Tylol Hot, Gripin, Theraflu, Brufen Cold&Flu, Sudafed, öksürük kesiciler). Bu ilaçlar raporlu olsa da listeye girmez. Program bu ilaçları ATC kodundan (R05X, R05D, R05F, R01B), adından ve etken maddeden (ör. psödoefedrin) bulur. Listeyi Ayarlar > İlaç grupları > "Grip / soğuk algınlığı" bölümünde değiştirebilirsiniz.
- Grip antiviralleri (Enfluvir grubu: oseltamivir, zanamivir, peramivir ve baloksavir içeren ilaçlar). Raporlu olsalar da listeye girmez. Gerekirse "Ekle" ile elle ekleyin, 1 kutu yazılır.
- Grip aşıları (Vaxigrip grubu, ATC J07BB; ör. Vaxigrip, Influvac, Fluarix, Efluelda). Gerekirse "Ekle" ile elle ekleyin, 1 kutu yazılır. Öteki aşılar listeye girer.
- Dicetel grubu (pinaveryum içeren ilaçlar, ATC A03AX04; ör. Dicetel, Arpin, Disaver, Pinades, Pingastro, Pivertel, Solopina, Upslack, Zonpas). Raporlu olsalar da listeye girmez. Gerekirse "Ekle" ile elle ekleyin.
- Pinix, Lomotil ve Diafuryl grupları. Raporlu olsalar da listeye girmez. Gerekirse "Ekle" ile elle ekleyin.
  - Pinix grubu: otilonyum + simetikon ve yalnız simetikon içeren ilaçlar (ATC A03AX13; ör. Dolospas, Simflat, Spazolit, Metsil, Metigast).
  - Lomotil grubu: difenoksilat ve loperamid (ATC A07DA; ör. Lopermid).
  - Diafuryl grubu: nifuroksazid (ATC A07AX03; ör. Ercefuryl, Erfulyn, Diaridex).
- Akut ilaçlar: gargara, ağız ve burun spreyi, pastil, kulak damlası, vajinal ilaç, balgam söktürücü, krem, bulantı ve kusma ilaçları (ör. Dramamine, Metpamid, Zofran, Motilium), Bizmopen gibi çiğneme tabletleri, Rennie, Talcid, Maalox ve Gaviscon gibi antiasit ve reflü ilaçları (ATC A02A). Astım inhalerleri ve göz damlaları listeye girer.
- Raporlu bir sprey veya krem listede kalır, ama yanında "Akut ilaç olabilir" uyarısı çıkar.
- Mide koruyucular raporsuz olsa da listeye girer.
- Aynı ilaç birden çok satırda varsa en son tarihli satır kullanılır.
- Aynı ilacın farklı kutu boyutu (ör. TRIBEKSOL 30 FTB ve TRIBEKSOL 50 FTB) aynı ilaç sayılır. Etken madde ve doz (mg, mcg) aynıysa program yalnız en son alınan kutunun tarihine bakar. Doz farklıysa (ör. EUTHYROX 25 MCG ve 50 MCG) ilaçlar ayrı sayılır.

**Benzer ilaç uyarısı**

- Listede etken maddesi aynı veya ortak olan ilaçlar varsa listenin üstünde sarı bir uyarı çıkar. Uyarı iki ilacın adını ve ortak etken maddeyi yazar. İlaçların altında da "Benzer ilaç var: ..." yazar.
- Marka, doz veya kutu farklı olsa da uyarı çıkar. Örnekler: Apikobal ile Apikobal Plus, D-Colefor ile Devit-3, Ator 20 mg ile Alvastin 40 mg.
- Program hiçbir ilacı bu nedenle listeden çıkarmaz. Gerekirse × ile siz çıkarın.
- Uyarı yalnız listeye giren ilaçlara bakar. "Listeye girmeyenler" bölümündeki ilaçlara bakmaz. Bir ilacı listeye eklerseniz program yeniden bakar.
- Etken maddesi farklı ama aynı gruptan olan ilaçlarda (ör. atorvastatin ile rosuvastatin) uyarı çıkmaz.
- Etken maddesi bilinmeyen ilaçta program yalnız marka adına bakar (ör. Trental ile Trental-CR). Bu ilaçlarda farklı markalı benzer ilacı bulamayabilir.
- Uyarı kopyalanan metinde ve yazıcı çıktısında yer almaz.

**Liste biçimi**

```
HASTA ADI (TC: KİMLİK NO) - İLAÇ LİSTESİ (tarih)
1. İLAÇ ADI - N kutu - Günde AxB
2. İLAÇ ADI - N kutu - Günde AxB

NOT: liste notu
```

"İlaç ekle" bölümünün altındaki "Liste notu" alanına yazdığınız not, listenin en altına "NOT:" ile eklenir. Kopyala, Metin belgesi ve Yazdır butonları notu da alır. Yeni bir hastayı listelediğinizde veya Medula'yı kapattığınızda bu alan boşalır.

T.C. numarası, listeyi T.C. numarası ile veya kutuya hastanın adını yazarak yaptığınızda yazılır. Kutuda numara yoksa program hastanın adını hasta rehberinde arar. Ad rehberde tek bir hasta ile tutarsa o numarayı yazar. Medula ekranındaki numara bu numara ile tutmazsa program numarayı yazmaz.

Yazılma tarihi bugünden sonra olan ilaçlarda satırın sonuna o tarih eklenir. Bunu Ayarlar sekmesinden değiştirebilirsiniz.

## Ayarlar

Ayarlar sekmesindeki bölümler (Medula girişi, İlaç bilgileri, Hasta rehberi, Kurallar, Resmi tatiller, İlaç grupları, İleri düzey) kapalı gelir. Bir bölümü açmak için başlığına tıklayın. Kapatmak için başlığa yeniden tıklayın. Başlığın solundaki üçgen bölümün açık mı kapalı mı olduğunu gösterir.

Ayarlar sekmesinde şunları değiştirebilirsiniz:

- Gün sayıları (4 iş günü, 15 gün, 3 ay, 30/90 gün, sabit kutu sayıları).
- Resmi tatiller. 2027 dini bayram tarihlerini Diyanet takviminden kontrol edin.
- İlaç grupları. Program bir ilacı yanlış gruba koyarsa, ilacın adını doğru listeye ekleyin. Listeye girmeyen ilaçların (Pinix, Lomotil, Diafuryl ve Dicetel grupları) listeleri de buradadır.
- Medula girişi: kullanıcı adı ve şifre.
- Hasta rehberi: Excel dosyasından içe aktarma, başka bilgisayara taşımak için yedek alma ve yükleme, otomatik kaydı kapatma, rehberi silme.
- İleri düzey: Medula adresi ve tablo sütun başlıkları.

## Program tabloyu okuyamazsa

Program, Medula ekranını görmeden yazıldı. Alan, buton ve sütun adlarını otomatik bulur. Bulamazsa:

1. Medula'da ilaç tablosunu ekrana getirin.
2. Ayarlar > İleri düzey > "Tanı bilgisini kopyala" butonuna basın.
3. Kopyalanan metni geliştiriciye gönderin. Metinde T.C. numaraları gizlenir.

İlk günlerde listeyi Medula ekranı ile karşılaştırarak kontrol edin.

## Gizlilik

Program hiçbir veriyi internete göndermez. İlaç bilgileri programın içindedir, program bunları internetten almaz. Yalnız Medula sayfasını açar. Hasta rehberi, programın yanındaki `hasta-rehberi.json` dosyasında şifresiz durur. Bu dosyayı kopyalarsanız hasta bilgileri de kopyalanır. "Yedek al" ile kaydettiğiniz dosya parola ile şifrelenir.

## Geliştirici notları

```bash
npm install
```

```bash
npm start
```

İlaç veritabanını yenilemek için TİTCK ve SGK listelerinin yeni xlsx dosyalarını indirin. Sonra bu komutu çalıştırın:

```bash
python3 scripts/ilac_veritabani.py RUHSATLI.xlsx EK4A.xlsx "TİTCK tarihi" "SGK tarihi"
```

Komut `data/ilaclar.json` dosyasını yeniden yazar. Sonra SGK etken madde kodlarını ekleyin. SGK E-Rapor etken madde kodları PDF dosyasını `pdftotext -layout` ile metne çevirin ve bu komutu çalıştırın:

```bash
node scripts/etken_kodlari.js etkin-madde-kodlari.txt EK4A.xlsx "29.12.2010"
```

Sonra eczanede bulunan kodları (`data/ek-kodlar.json`, barkod ve kod) ekleyin:

```bash
node scripts/kod_ekle.js
```

```bash
npm test
```

```bash
npm run dist
```
