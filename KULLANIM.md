# Medula İlaç Listesi: kullanım kılavuzu

Bu program, hastanın yazılma günü gelen ilaçlarını Medula'dan okur ve listeler. Program kuralları sizin yerinize uygular.

## Kurulum

1. Programı şu bağlantıdan indirin: https://github.com/emrecarkit93/medula-ilac-listesi/releases/latest/download/MedulaIlacListesi.exe
2. Dosyayı çift tıklayın. Kurulum gerekmez.
3. Windows "Bilinmeyen yayımcı" uyarısı gösterebilir. "Ek bilgi" ve sonra "Yine de çalıştır" seçin. Program imzalı olmadığı için bu uyarı çıkar.

## Ekran

- **Sol taraf:** Medula sayfası. Medula'ya her zamanki gibi giriş yapın.
- **Üst çubuk:** Geri, ileri, yenile ve "Medula" (ana sayfa) butonları. Yanında Medula sayfasının boyutu için −, + ve "Sığdır" butonları var. "Sığdır" açıkken program sayfayı pencereye kendisi sığdırır, yatay kaydırma gerekmez. − veya + butonuna basınca otomatik sığdırma kapanır. Tekrar açmak için "Sığdır" butonuna basın.
- **Sağ panel:** T.C. alanı, ilaç listesi ve ayarlar.

## İlk açılışta: Medula girişi

1. Sağ paneldeki **Ayarlar** sekmesini açın.
2. "Medula girişi" bölümüne kullanıcı adını ve şifreyi yazın.
3. "Kaydet" butonuna basın.

Bundan sonra program, Medula giriş sayfasında kullanıcı adı ve şifre alanlarını kendisi doldurur. "Giriş" butonuna siz basarsınız. Güvenlik kodu varsa onu siz yazarsınız. Bilgiler yalnız bu bilgisayarda ve şifreli saklanır.

## Hasta rehberi: hastayı adıyla bulma

T.C. alanına numara yerine hastanın adını yazabilirsiniz. Program eşleşen hastaları altta gösterir. Bir hastaya tıklayın, liste çıkar. Tek hasta eşleşirse Enter tuşu yeterlidir. Adın ve soyadın ilk harfleri de yeter, örneğin "emi ays".

Rehber iki yolla dolar:

- **Kendiliğinden:** Program her listede hastanın adını ve T.C. numarasını rehbere kaydeder.
- **İçe aktararak:** Ayarlar > Hasta rehberi bölümünde bir hasta listesini yapıştırın veya bir CSV dosyası seçin. Listede T.C. ve ad soyad sütunları olmalı. Örneğin TEBEOS'un kendi "Excel'e aktar" özelliği ile aldığınız listeyi kullanabilirsiniz.

Rehber yalnız bu bilgisayarda ve şifreli saklanır. Program TEBEOS veritabanını okumaz ve değiştirmez.

Güvenlik kontrolü: Medula sayfasında T.C. numarasının ilk 8 hanesi görünür. Program bunu yazdığınız numara ile karşılaştırır. Numaralar tutmazsa kırmızı bir uyarı gösterir ve adı rehbere kaydetmez.

## Raporlu Reçete Giriş Tarihi sütunu

Program, Medula'daki ilaç tablosunun sonuna "Raporlu Reçete Giriş Tarihi" sütununu ekler. Bu tarih, raporlu ilaçlarda "Verilebileceği Tarih"in 15 gün öncesidir. Yanında gün adı da yazar (ör. 18/3/2027 Perşembe). Raporsuz ilaçlarda bu sütun boş kalır. Sütunu Ayarlar sekmesinden kapatabilirsiniz.

## Kullanım

1. Medula'da "Reçete Sahibi T.C." alanının olduğu ekranı açın.
2. Hastanın T.C. numarasını kopyalayın.
3. Panelde listenin türünü seçin:
   - **Tüm İlaçları Listele:** "ilaç listesine bak", "ilaç listesi yap" için.
   - **Sadece Raporlu İlaçlar:** yalnız raporlu ilaçlar için.
4. "Yapıştır ve listele" butonuna basın. Numarayı T.C. kutusuna yazıp "Listele" butonuna da basabilirsiniz.
5. Program numarayı Medula'daki alana yazar ve "İlaç" butonuna basar. Tablo gelince listeyi hazırlar.
6. Listeyi kontrol edin. Gerekirse kutu sayısını değiştirin, × ile ilaç çıkarın veya "Listeye girmeyenler" bölümünden ilaç ekleyin.
7. "Kopyala" ile listeyi panoya alın, "TXT kaydet" ile dosya yapın veya "Yazdır" ile yazıcıya gönderin.

**Kısayollar** (program arkada açıkken de çalışır): T.C. numarasını kopyalayın, sonra:

- `Ctrl+Shift+L`: tüm liste
- `Ctrl+Shift+R`: yalnız raporlu ilaçlar

İlaç tablosu ekranda zaten açıksa "Açık listeyi oku" butonuna basın.

TXT dosyaları `Belgeler\İlaç Listeleri` klasörüne kaydedilir.

## Uygulanan kurallar

**Tarih**

- Raporsuz ilaç: "verilebileceği tarih" ekranda göründüğü gibi kullanılır.
- Raporlu ilaç: "verilebileceği tarih"ten 15 gün önceki tarih kullanılır.
- Bugün dahil 4 iş günü içinde yazılabilecek ilaçlar listeye girer. Hafta sonu ve resmi tatiller sayılmaz.
- Raporlu ilaçlarda sınır 15 gün + 4 iş günüdür.

**Kutu sayısı**

- "Verilebileceği tarih" son 3 ay içindeyse ilaç sürekli sayılır ve 90 günlük verilir. Değilse ilk alım sayılır ve 30 günlük verilir.
- Kutu = (günlük doz × gün) ÷ kutudaki adet. Sonuç her zaman yukarı yuvarlanır.
- Ağrı kesici ve kas gevşeticiye (ör. Muskazon) en fazla 2 kutu yazılır. Raporlu ve sürekli olsalar da 3 aylık hesaplanmazlar.
- Program bir ilacı tanımazsa onu normal ilaç sayar. Bu durumda ilacın adını Ayarlar > İlaç grupları bölümünde doğru listeye ekleyin.
- Kutudaki adet ilaç adından okunur (ör. "30 FILM TABLET"). Okunamazsa kutu alanı sarı görünür. Kutuyu elle girin.

**Listeye girmeyenler**

- Raporsuz antibiyotik, ağrı kesici ve kas gevşetici.
- Akut ilaçlar: balgam söktürücü, krem, Bizmopen gibi çiğneme tabletleri.
- Mide koruyucular raporsuz olsa da listeye girer.
- Aynı ilaç birden çok satırda varsa en son tarihli satır kullanılır.

**Liste biçimi**

```
HASTA ADI - İLAÇ LİSTESİ (tarih)
İLAÇ ADI - N kutu - Günde AxB
```

Yazılma tarihi bugünden sonra olan ilaçlarda satırın sonuna o tarih eklenir. Bunu Ayarlar sekmesinden değiştirebilirsiniz.

## Ayarlar

Ayarlar sekmesinde şunları değiştirebilirsiniz:

- Gün sayıları (4 iş günü, 15 gün, 3 ay, 30/90 gün, en fazla 2 kutu).
- Resmi tatiller. 2027 dini bayram tarihlerini Diyanet takviminden kontrol edin.
- İlaç grupları. Program bir ilacı yanlış gruba koyarsa, ilacın adını doğru listeye ekleyin.
- Medula girişi: kullanıcı adı ve şifre.
- Hasta rehberi: içe aktarma, otomatik kaydı kapatma, rehberi silme.
- İleri düzey: Medula adresi ve tablo sütun başlıkları.

## Program tabloyu okuyamazsa

Program, Medula ekranını görmeden yazıldı. Alan, buton ve sütun adlarını otomatik bulur. Bulamazsa:

1. Medula'da ilaç tablosunu ekrana getirin.
2. Ayarlar > İleri düzey > "Tanı bilgisini kopyala" butonuna basın.
3. Kopyalanan metni geliştiriciye gönderin. Metinde T.C. numaraları gizlenir.

İlk günlerde listeyi Medula ekranı ile karşılaştırarak kontrol edin.

## Gizlilik

Program hiçbir veriyi internete göndermez. Yalnız Medula sayfasını açar. Hasta bilgileri yalnız bu bilgisayarda kalır.

## Geliştirici notları

```bash
npm install
```

```bash
npm start
```

```bash
npm test
```

```bash
npm run dist
```
