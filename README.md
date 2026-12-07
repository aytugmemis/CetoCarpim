# Çarpım Atölyesi

[Çarpım oyununu oyna](https://aytugmemis.github.io/CetoCarpim/)

Ortaokul öğrencileri için tam sayılarda çarpma alıştırmaları. Her tur 10 sorudan oluşur. Üç zorluk seviyesi, işaret kuralları, ipuçları ve cihazda saklanan ilerleme bilgileri bulunur.

1’e 1 modunda iki oyuncu aynı cihazda sırayla 60 saniye oynar. Alıştırmada ve 1’e 1 modunda ilk doğru cevap 10 puan kazandırır. Art arda her doğru cevap bir öncekinden 5 puan fazla getirir. Yanlış cevap seriyi sıfırlar. Yanıt verildiğinde sıradaki soru otomatik açılır.

Oyun modlarında **Tam ekran** düğmesi oyun alanını genişletir. Tarayıcı izin veriyorsa sistemin tam ekran modu da açılır. Alıştırmadaki doğru cevaplar Kolay’da 10, Orta’da 16, Zor’da 25 XP verir. Bir seride her ardışık doğru cevap, bir öncekinden 3 XP daha fazla kazandırır. Pati seviyen ve XP’n cihazda saklanır.

Pati 20 XP ile 2. seviyeye çıkar. Sonraki seviyeler için sırasıyla 40, 60, 80 XP daha gerekir. Toplam 99.000 XP’de **Usta Turu** açılır. Bu tek oyunculu modda 60 saniyede zor soruları cevaplayıp seri bonuslarıyla puan toplayabilirsin.
Patinin kas hattı her seviyede değişir. 1, 3, 10, 25, 45, 65, 85 ve 100. seviyelerde farklı pati çizimleri kullanılır.

## GitHub Pages ile yayınlama

1. GitHub’da herkese açık bir depo oluştur. Bu klasörün içeriğini, `index.html` ana dizinde olacak şekilde `main` dalına yükle.
2. Depoda **Settings → Pages** bölümünü aç.
3. **Source** için **Deploy from a branch** seç. Dalı **main**, klasörü **/ (root)** olarak ayarla ve **Save** düğmesine bas.
4. Yayın tamamlandığında aynı ekranda gösterilen HTTPS bağlantısını aç.

## Safari ile ana ekrana ekleme

1. GitHub Pages bağlantısını iPhone veya iPad’de Safari ile aç.
2. **Paylaş → Ana Ekrana Ekle** seçeneğine dokun.
3. Görünüyorsa **Web Uygulaması Olarak Aç** seçeneğini etkinleştir, ardından **Ekle**’ye dokun.

Uygulamayı ana ekran simgesinden aç. Dosyalar ilk açılışta önbelleğe alındığında çevrimdışı da alıştırma yapabilirsin. Safari’de ve ana ekran uygulamasında ilerleme ayrı saklanabilir.

## Yerelde çalıştırma

Bu klasörde `python3 -m http.server 3000` komutunu çalıştır ve tarayıcıda `http://localhost:3000` adresini aç.
