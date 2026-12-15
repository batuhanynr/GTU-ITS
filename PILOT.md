# Yerel pilot

Bu çalışma klasöründe yerel PostgreSQL örnek verileri, bağımlılıklar ve Git dışında kalan ortam dosyaları hazır. Yeniden başlatmak için proje kökünden iki terminal açın.

```sh
cd backend && npm start
```

```sh
cd frontend-new && npm run dev -- --host 127.0.0.1 --port 5176 --strictPort
```

[Başlangıç ekranında](http://127.0.0.1:5176/) Komisyon, Üye veya Yönetici düğmesi yerel örnek hesapla oturum açar. Notlar yerel veritabanına yazılır. Deneme sırasında kaydetmek istemediğiniz notları Geri al ile temizleyin.

[Öğrenci portalında](http://127.0.0.1:5176/ogrenci) üç farklı belge seçin ve birini yeniden açın. Öğrenci bilgileri ve ders sonuçları örnektir. PDF dosyaları sunucuya gitmez. Yönetici bölüm kuralları sekme boyunca saklanır.

Pilot bağlantıları yalnızca Vite geliştirme modunda VITE_PILOT=true ile açılır. VITE_DEMO_PASSWORD yalnızca yalıtılmış örnek veritabanındaki sahte hesaplar için kullanılmalıdır. Tarayıcıdan okunabilir.
