# Kampüs girişi için hazırlık

[Habil Hoca’nın Talep Yönetim Sistemi (TYS) üzerinden iletebileceği metin](gtu-tys.md) proje amacını, servisleri ve kaydedilecek tam adresleri içeriyor. [BİDB sayfasındaki](https://www.gtu.edu.tr/kategori/1045/8/display.aspx) [OAuth kılavuzunun](https://www.gtu.edu.tr/fileman/Files/UserFiles/bim/OAuth/GTU_Oauth2_ServisleriV1_1.pdf) başlığında v1.2 yazıyor. Bölüm 2, başlangıç adresi ve redirect_uri istiyor. Başvuru öncesinde çalışan bir OAuth ekranı şartı belirtmiyor. Görüşmeye göre canlı adres sonradan da eklenebiliyor.

## Adresler

Kılavuzun 3. bölümündeki Türkçe adlandırmayı izliyoruz. Bu tercih bize ait. GTÜ, uygulama yollarının dilini belirlemiyor.

| İşlem | Yöntem ve yol |
| --- | --- |
| Kampüs girişini başlatma | `GET /api/oauth/giris` |
| Kampüs dönüşünü işleme | `GET /api/oauth/donus` |
| ITS oturumunu kapatma | `POST /api/oauth/cikis` |

Bu yollar entegrasyon planına aittir. Çıkış adresi TYS’ye kaydedilmez. Kampüs genelinde oturumu kapatan bir servis kılavuzda tanımlanmıyor.

## Başvuru öncesi

- TYS tablosundaki yollar öneridir. Başlangıç, Kampüs’ten veya giriş düğmesinden tarayıcının açacağı GET adresidir. Dönüş, GTÜ’nün aynı tarayıcıyı göndereceği GET adresidir. Her ortam yalnızca kendi kayıtlı dönüş adresini yollar. Sondaki eğik çizgi, port ve alan adı dahil tam adresi koruyun.
- Vite varsayılan olarak 3000 portunda çalışıyor. OAuth isteklerini doğrudan Express’e (3001) gönderelim. Yerelde iki uygulamayı da localhost ile açalım. BİDB yalnızca 3000 kabul ederse iki yolu da Vite üzerinden Express’e yönlendirip başvuruyu ve yapılandırmayı birlikte güncelleyelim.
- 23 Aralık 2026 kontrolünde iki alan adı da HTTPS üzerinden ana sayfayı ve sağlıklı API yanıtını döndürdü. Bu kontrol OAuth kaydını veya yolların yayında olduğunu göstermez. Tekrar kontrol için depo kökünde `node ops/check-gtu-oauth.mjs --online` çalıştırın. Bayraksız komut yalnızca başvuru tablosunu denetler.
- GENEL içindeki `kimlik_no_unique_id` kişiye özel bir koddur. TCKN biçiminde saklamayın. TCKN gerektiren belirli bir resmi işlem çıkarsa Habil Hoca gerekçesiyle ayrıca `TC_KIMLIK_NO` isteyebilir. Görüşmede bu iznin verileceği kesinleşmedi.

## BİDB ile netleştirilecekler

1. Doğrulama ve sorgu POST gövdeleri form mu, JSON mı? Birer anonim örnek ve iptal dönüşü örneği isteyin.
2. Kılavuzdaki küçük harfli `s256` ve standart Base64 dolgu karakterleri geçerli mi? Sıradan bir PKCE istemcisi büyük harf ve Base64URL kullanabilir.
3. Kişi kodu hesap adı değişince sabit kalıyor mu? Farklı istemcilerde aynı mı? Birden çok programı olan öğrencinin yanıtı hangi biçimde geliyor?
4. Yerel HTTP adresi ve ayrı canlı istemcisi kabul ediliyor mu? Test hesaplarında öğrenci, personel ve iki statüyü birden taşıyan kullanıcı bulunuyor mu?

## Uygulama sırası

1. [Express rotalarına](../backend/src/routes/authRoutes.ts) iki GET yolu ekleyin. Router zaten /api altında. Önerilen sunucu değişkenleri `GTU_OAUTH_ENABLED`, `GTU_CLIENT_ID`, `GTU_CLIENT_SECRET` ve `GTU_REDIRECT_URI`. Varsayılan kapalı olsun. Açıkken eksik ayar veya ortamla uyuşmayan adresle başlamayın. Adresi Host başlığından türetmeyin. Sırrı frontend paketine, Git’e veya issue’ya koymayın.
2. Her başlangıçta bağımsız rastgele state ve 43-128 karakterlik code_verifier üretin. Örneğin 32 rastgele baytın Base64URL çıktısı 43 karakterdir. Bunları kısa ömürlü sunucu kaydında tarayıcıya bağlayın. Tarayıcıya HttpOnly, SameSite=Lax ve HTTPS üzerinde Secure nitelikli rastgele işlem çerezi verin.
3. Tarayıcıyı `https://kampus.gtu.edu.tr/oauth/yetki` adresine yönlendirin. Sorguda `response_type=code`, client_id, redirect_uri, state, `code_challenge_method=s256` ve code_challenge yer alır. Kılavuz §5.1 uyarınca doğrulayıcının SHA-256 özetini standart Base64’e çevirin. URLSearchParams ile bir kez kodlayın. Verifier sunucuda kalır.
4. Dönüşte state, tarayıcı bağı ve süreyi doğrulayın. İşlemi atomik olarak tek seferde tüketin. Eksik veya yinelenen parametreleri reddedin. Kod 20 saniye geçerli. Hemen `https://kampus.gtu.edu.tr/oauth/dogrulama` adresine client_id, client_secret, code ve code_verifier gövdesiyle POST yapın.
5. Üç dakika geçerli access_token ile `https://kampus.gtu.edu.tr/oauth/sorgu` adresine client_id, access_token ve kapsam gönderin (POST). Önce GENEL, öğrenci girişi için ayrıca OGRENCILIK çağırın. Servis yalnızca giriş yapan kişiyi sorgular. Komisyon hesabıyla başka öğrencilerin bilgilerini topluca çekmeyi planlamayın. HTTP hatalarını ve gövdedeki error alanını kontrol edin. Süre aşımında yeni giriş başlatın.
6. GTÜ tokenını sorgudan sonra bırakın. Başarılı dönüşte tarayıcıya bağlı, kısa ömürlü ve tek kullanımlık bir çerezle sabit frontend yoluna dönün. Frontend aynı ortamın API’sine POST yaparak çerezi mevcut ITS oturumuyla değiştirsin. Origin kontrolü yapın. Yerelde izinli frontend kaynağını ve credentials ayarını doğrulayın. URL’ye uygulama anahtarı koymayın. Dönüşte no-store ve no-referrer kullanın. Nginx ve uygulama günlüklerinden sorgu dizesini, istek gövdesini ve kişisel verileri çıkarın.

## Hesap ve yetki sınırları

[Staging şemasında](../backend/prisma/schema.prisma) iki ayrı hesap var. İlk pilotta yalnızca önceden onaylanmış hesapları bağlayın. Sağlayıcı, istemci ve kişi kodu birleşimini benzersiz tutan bir ilişki tablosu öneriyoruz. Bir kişinin iki rolü varsa bağları ayrı doğrulayın. E-postayla otomatik hesap birleştirmeyin.

- [Personel](../backend/src/controllers/authController.ts) User üzerinden JWT alıyor. Kurumsal e-posta ve personel statüsünü doğrulayın. Rol ve bölüm mevcut atamadan gelsin. Akademik personele kendiliğinden komisyon yetkisi vermeyin.
- [Öğrenci portalı](../backend/src/portal/router.ts) PortalAccount için sekiz saatlik oturum anahtarının özetini saklıyor. GENEL bayraklarını açıkça "TRUE" ve "FALSE" olarak ayrıştırın. OgrenciNo değerini baştaki sıfırları koruyarak PortalAccount.number ile karşılaştırın. ProgramYoksisID için onaylı bölüm eşlemesi kullanın. Çakışma veya belirsiz programda erişimi durdurun. Student kaydı tek başına giriş yetkisi vermez.
- İlk sürümde yeni hesap açılmayacağı için zorunlu password ve codeHash alanlarına sahte değer yazılması gerekmez. Mevcut giriş yöntemlerini kapatma kararını pilot sonrasına bırakın.

## Yayına geçiş ölçütleri

- [ ] Sahte servisle başarılı iki giriş türünü, yanlış tarayıcıyı, süresi geçmiş ve tekrar kullanılan kodu, iptali, hatalı servis yanıtını ve yetkisiz hesabı sınayın. Başarısız işlemlerde oturum oluşmadığını doğrulayın.
- [ ] Staging’de [demo verisi](../ops/staging/README.md) kullanılıyor. Gerçek hesapları demo hesaplarına bağlamayın. Testi yalıtılmış hesaplarla yürütün. Her iki sunucudan Kampüs’e HTTPS çıkışını ve iki yolun API’ye ulaştığını doğrulayın.
- [ ] Staging’de Kampüs’ten ve ITS’den giriş, çıkış, başkasının başvurusuna erişim reddi ve log kontrolü geçsin. Canlıya gidecek sürümde portal rotalarını ve veritabanı geçişlerini ayrıca doğrulayın.
- [ ] Canlıda yalnızca canlı adresini ve o ortama ait sırları kullanın. Sorun çıkarsa özelliği kapatıp mevcut giriş yöntemlerini yeniden sınayın.
