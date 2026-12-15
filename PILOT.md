# Yerel pilot

Bu çalışma klasöründe yerel PostgreSQL örnek verileri, bağımlılıklar ve Git dışında kalan ortam dosyaları hazır. Yeniden başlatmak için proje kökünden iki terminal açın.

```sh
cd backend && npm start
```

```sh
cd frontend-new && npm run dev -- --host 127.0.0.1 --port 5176 --strictPort
```

[Başlangıç ekranında](http://127.0.0.1:5176/) Komisyon, Üye veya Yönetici düğmesi yerel örnek hesapla oturum açar. Notlar yerel veritabanına yazılır. Deneme sırasında kaydetmek istemediğiniz notları Geri al ile temizleyin.

[Öğrenci portalında](http://127.0.0.1:5176/ogrenci) üç farklı belge seçin ve birini yeniden açın. Öğrenci bilgileri ve ders sonuçları örnektir. Başvuru sekmesindeki dosyalar tarayıcıda kalır. Yönetici bölüm kuralları sekme boyunca saklanır.

Pilot bağlantıları yalnızca Vite geliştirme modunda VITE_PILOT=true ile açılır. VITE_DEMO_PASSWORD yalnızca yalıtılmış örnek veritabanındaki sahte hesaplar için kullanılmalıdır. Tarayıcıdan okunabilir.

[Staj teslimi](http://127.0.0.1:5176/ogrenci#teslim) iki ayrı PDF’yi yerel API’ye kaydeder. API, backend/.env içindeki PILOT_DELIVERY_DIR klasörünü yalnızca HOST=127.0.0.1 ve geliştirme ortamında kullanır. Bu makinede klasör ~/.local/share/gtu-its-geist/delivery olarak ayarlandı.

Tarayıcının yerel anahtarı aynı profildeki dosyalara erişim sağlar. Ortak bilgisayarda gerçek öğrenci verisi kullanmayın. Tarayıcı verileri temizlenirse anahtar kaybolur, sunucudaki dosyalar kalır. Bu pilot Teams’e gönderim yapmaz. Metin bulunmayan PDF’ler reddedilir. OCR uygulanmış taramaları ayırt etmez.
