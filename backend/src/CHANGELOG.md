# Sürüm notları

Her sürüm için en yeni bölümü başa ekleyin. Etiket oluşana kadar “Yayına hazırlanan sürüm” başlığını kullanın. Her madde tek satırda olsun.

## Yayına hazırlanan sürüm

### Eklenenler
- Komisyon, değerlendirme tutanağını fakülte şablonuyla PDF olarak önizleyebilir, indirebilir ve yazdırabilir. Word olarak indirme de sürüyor.
- Tutanakta toplantı tarihi seçilir, başkan ve üyeler komisyon kaydından gelir.
- Öğrenciler boş staj formlarını Belgeler ve formlar sayfasından indirebilir.

### Değişenler
- Öğrenci tabloları sütun başlığından sıralanabilir ve filtrelenebilir. Başvurular da artık tabloda listelenir.
- Seçim listeleri, tarih alanları ve dosya seçici her tarayıcıda aynı görünür. Tarihler gg.aa.yyyy biçiminde yazılır.
- Personel ekranları /personel, öğrenci ekranları /ogrenci adresinde açılır. Eski bağlantılar çalışmaya devam eder.
- Komisyon, yönetici ve öğrenci ekranlarının görünümü yenilendi. Öğrenci stajının hangi aşamada olduğunu görebilir.
- Tutanağa yalnızca notlandırılmış stajlar girer. Önizleme kayıtları değiştirmez.
- Giriş, şifre ve yönetim sayfaları artık Türkçe adresler kullanıyor. Eski bağlantılar çalışmaya devam ediyor.
- Öğrenciler başvurularına ve belgelerine ayrı bağlantılardan ulaşabilir.

## v1.0.0-rc.7

### Eklenenler
- Öğrenciler OBS haftalık ders programını PDF olarak yükleyebilir.
- Rapor ön kontrolü dersle çakışan, tekrarlanan ve plan dışında kalan çalışma tarihlerini gösterir.

### Değişenler
- Transkript ön kontrolü dönem AKTS toplamlarını ve sayfa sırasını kontrol eder. Ders listesi doğrulandığında eksik İSG dersini belirtir.

### Düzeltmeler
- OBS transkriptlerinde birleşik ve ayrı sütun başlıkları, muafiyetler ve henüz not verilmemiş tekrar dersleri doğru okunur.

## v1.0.0-rc.6

### Eklenenler
- Dönem içinde 30 veya 40 iş günü staj yapacak öğrenciler Word dilekçesi indirebilir.
- Yönetici bölümün AKTS sınırlarını kaydedebilir. Öğrenci ve komisyon transkript ön kontrolünü görebilir.
- Rapor ön kontrolü numaralı çalışma günlerini sayar ve metinde belirtilen imza eksiklerini gösterir. Islak imzalar ayrıca kontrol edilir.
- Öğrenciler staj başvurusu açabilir, belgelerini yükleyebilir ve komisyon kararını takip edebilir.
- OBS ders programı, dönem içi staj için uygun günleri hesaplar.
- Komisyon, aranabilir PDF olarak gönderilen staj raporunu teslim alabilir veya düzeltme isteyebilir.
- Staging’de örnek belgeler ve öğrenci senaryoları bulunur.
- Sürüm notları üst menüden açılır.

### Değişenler
- Komisyon ekranında bekleyen stajlar öne çıkarıldı.
- Staj planındaki tarih alanları ve OBS yükleme adımı yeniden düzenlendi.

### Düzeltmeler
- Varsayılan komisyon tutanağı yalnızca not verilen stajları içerir.
- Dar ekranlarda tablolar kaydırılabilir. Staj düzenleme alanları ve klavye odağı daha görünür hâle geldi.
- Başarısız staj notu çarpı işaretiyle gösteriliyor.
- PDF yüklemelerinde dosya imzası kontrol ediliyor.

## v1.0.0-rc.5

### Eklenenler
- Komisyonun belge inceleme ekranında transkript yükleme ve uygunluk sonucu gösterimi eklendi.

## v1.0.0-rc.4

### Değişenler
- Ön yüz Vite ve TypeScript’e taşındı.
- Türkçe ve İngilizce çeviriler merkezi dosyalarda toplandı.
- Komisyon başkanı ve üye ekranları ortak bileşenleri kullanıyor.

## v1.0.0-rc.3

### Düzeltmeler
- Staging’de Nginx imajı sürüm özetiyle sabitlendi.

## v1.0.0-rc.2

### Eklenenler
- Test edilen sürümü ayrı staging ortamında çalıştıran dağıtım akışı eklendi.

## v1.0.0-rc.1

### Eklenenler
- İlk sürüm adayı, etiket üzerinden oluşturulan dağıtım akışıyla hazırlandı.
- Staj uygunluğu için transkript ve müfredat kontrolleri eklendi.

## deploy-2026-11-05

### Eklenenler
- HTTPS ve otomatik sertifika yenileme yapılandırıldı.
