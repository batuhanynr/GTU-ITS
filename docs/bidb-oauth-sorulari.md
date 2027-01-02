# BİDB'ye gönderilecek OAuth soru notu

Kampüs girişini (OAuth2) açabilmek için BİDB'den netleştirilmesi gereken maddeler. Teknik plan ve adresler ayrı belgede: [gtu-oauth.md](gtu-oauth.md). Aşağıdaki metin doğrudan bir e-postaya / görüşme gündemine alınabilir.

---

**Konu:** GTÜ Staj Takip Sistemi (ITS) için Kampüs (OAuth2) entegrasyonu — birkaç soru

Merhaba,

Bilgisayar Mühendisliği CSE 496 bitirme projesi kapsamında geliştirdiğimiz Staj Takip Sistemi'nde, öğrenci ve personel girişini Kampüs OAuth2 servisi üzerinden yapmayı planlıyoruz. `GTU_Oauth2_ServisleriV1_1` kılavuzunu inceledik; başvuru öncesinde aşağıdaki noktaları netleştirmek istiyoruz.

**İstemci kaydı ve ortamlar**
1. Bize bir `client_id` / `client_secret` tanımlanabilir mi? Yerel geliştirme için `http://localhost` redirect adresi ve ayrı bir canlı/staging istemcisi kabul ediliyor mu? (Uygulamamızda arayüz 3000, API 3001 portunda; OAuth isteklerini doğrudan API'ye yöneltmeyi düşünüyoruz.)
2. Her ortamın yalnızca kendi kayıtlı `redirect_uri`'sine dönüş yapacağını varsayıyoruz; doğru mu?

**Protokol ayrıntıları**
3. `dogrulama` ve `sorgu` uçlarının POST gövdesi form-encoded mı, JSON mı? Mümkünse birer **anonim örnek istek/yanıt** ve bir **iptal/başarısız dönüş** örneği paylaşabilir misiniz?
4. PKCE'de kılavuzdaki küçük harf `s256` ve standart Base64 dolgu karakterleri mi bekleniyor, yoksa Base64URL / büyük harf `S256` de kabul mü? (Standart istemciler genelde Base64URL üretir.)

**Kimlik eşleme**
5. `GENEL` kapsamındaki kişi kodu (`kimlik_no_unique_id`) hesap adı değişince sabit kalıyor mu, farklı istemcilerde aynı mı? Birden çok programa kayıtlı öğrencinin yanıtı hangi biçimde geliyor?
6. Öğrenci eşlemesi için `OgrenciNo` (baştaki sıfırlar korunur) ve `ProgramYoksisID` → bölüm eşleşmesini kullanmak istiyoruz. Güncel `ProgramYoksisID` ↔ bölüm listesini alabilir miyiz?

**Gizlilik**
7. TCKN'yi saklamayı planlamıyoruz; kişi kodunu kullanacağız. Resmî bir işlem TCKN gerektirirse `TC_KIMLIK_NO` kapsamı hangi koşullarda ve nasıl açılıyor?

**Test**
8. Deneme için **öğrenci**, **personel** ve **hem öğrenci hem personel** statüsü taşıyan örnek/test hesapları sağlanabilir mi?

Bu maddeler netleştiğinde entegrasyonu staging'de sahte servisle test edip canlı adresi sonradan ekleyebiliriz. İlgi ve yardımınız için şimdiden teşekkürler.

İyi çalışmalar.

---

> Not: Bu madde listesi [#118](https://github.com/batuhanynr/GTU-ITS/issues/118) bloklu olduğu sürece kod yazılmadan önce yanıtlanmalı. Teknik uygulama sırası ve güvenlik notları [gtu-oauth.md](gtu-oauth.md) içindedir.
