// Synthetic demo data shaped like the MF Dilekçe SGK list. No real student or staff data.
export const DEMO_BOLUM = 'Bilgisayar Mühendisliği';
export const DEMO_DONEM = '2028 Yaz';
export const DEMO_KOD = 'demo1234';

const ADLAR = ['Deniz Yıldız', 'Ada Çelik', 'Ege Korkmaz', 'Nil Aydın', 'Can Erdoğan', 'Ela Güneş'];
const FIRMALAR = ['Örnek Yazılım A.Ş.', 'Anka Teknoloji', 'Veri Bilişim', 'Mavi Sistemler', 'Deniz Robotik', 'Kuzey Mühendislik'];

// Six approved internships; the student number and application number are stable so a re-run updates.
export function ornekStajlar(bolum: string, donem: string) {
  return ADLAR.map((adSoyad, i) => ({
    basvuruNo: `MF-2028-STJ-${1001 + i}`,
    ogrenciNo: `20900${1001 + i}`,
    adSoyad,
    donem,
    bolum,
    firma: FIRMALAR[i],
    tur: i % 3 === 2 ? 'STAJ2' : 'STAJ1',
    gun: 20,
    baslangic: '2028-06-15',
    bitis: '2028-07-12',
    talepEdilenSure: 20,
    onaylananSure: 20,
    durum: 'İŞE GİRİŞ YAPILDI',
  }));
}

export function ornekKomisyon(bolum: string) {
  return [
    { bolum, adSoyad: 'Prof. Dr. Derya Arslan', eposta: 'baskan@demo.gtu.local', gorev: 'Başkan' },
    { bolum, adSoyad: 'Doç. Dr. Kerem Yalçın', eposta: 'uye1@demo.gtu.local', gorev: 'Üye' },
    { bolum, adSoyad: 'Dr. Öğr. Üyesi Selin Bulut', eposta: 'uye2@demo.gtu.local', gorev: 'Üye' },
  ];
}
