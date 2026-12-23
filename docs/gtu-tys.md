# GTÜ Staj Takip Sistemi için Kampüs OAuth2 erişim talebi

Bilgi İşlem Daire Başkanlığına,

Danışmanlığını yürüttüğüm CSE 496 projesi kapsamında GTÜ Staj Takip Sistemi’ni (ITS) geliştiriyoruz. Öğrencilerin staj başvurularını kendi GTÜ hesaplarıyla takip edebilmeleri ve komisyon üyelerinin kendilerine atanmış başvuruları inceleyebilmeleri için Kampüs üzerinden giriş yapmak istiyoruz.

Kullanıcının kurum hesabını doğrulamak ve mevcut ITS hesabıyla eşleştirmek için GENEL servisine ihtiyacımız var. Öğrencinin kendi başvurusundaki öğrenci numarasını ve kayıtlı olduğu programı doğrulamak için de OGRENCILIK servisine erişim talep ediyoruz. Bu aşamada T.C. kimlik numarası talep etmiyoruz.

Uygulamamız için aşağıdaki başlangıç ve dönüş adreslerinin (redirect_uri) tanımlanmasını rica ederim.

| Ortam | Başlangıç adresi | Dönüş adresi |
| --- | --- | --- |
| Yerel geliştirme | http://localhost:3001/api/auth/gtu/start | http://localhost:3001/api/auth/gtu/callback |
| Test | https://gtu-its.com.tr/api/auth/gtu/start | https://gtu-its.com.tr/api/auth/gtu/callback |
| Canlı | https://bmstaj.gtu.edu.tr/api/auth/gtu/start | https://bmstaj.gtu.edu.tr/api/auth/gtu/callback |

Mümkünse canlı ortam için ayrı bir istemci tanımlanmasını ve yerel geliştirme adresinin yalnızca test istemcisine eklenmesini rica ederim. Test için kullanabileceğimiz örnek hesaplar varsa erişim süreci hakkında bilgi verebilir misiniz? İstemci bilgilerinin (client_id ve client_secret) güvenli bir kanaldan iletilmesini rica ederim.

Gereğini arz ederim.

Doç. Dr. Habil Kalkan
