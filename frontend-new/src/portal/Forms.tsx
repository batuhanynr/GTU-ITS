import { Download } from 'lucide-react';

const folder = 'https://www.gtu.edu.tr/fileman/Files/UserFiles/kalite/Formlar/Formlar-T%C3%BCrk%C3%A7e/';
// shortcut: fixed list, read it from the admin catalogue when #121 is ready.
const forms = [
  { code: 'FR-0069', name: 'Staj defteri kapağı', filledBy: 'Öğrenci', purpose: 'Staj defterinizin ilk sayfasıdır.', file: 'FR-0069_Staj_Defteri_Kapak.docx' },
  { code: 'FR-0080', name: 'Stajyer değerlendirme anketi', filledBy: 'İşveren', purpose: 'Staj yaptığınız kurum sizi değerlendirir. Doldurulmuş anketi bu portala yüklemeyin.', file: 'FR-0080%20Staj%20Yerinin%20Stajyeri%20De%C4%9Ferlendirme%20Anketi%20R1.docx' },
  { code: 'FR-0185', name: 'Staj değerlendirme anketi', filledBy: 'Öğrenci', purpose: 'Kendi stajınızı değerlendirirsiniz.', file: 'FR-0185_Staj_Degerlendirme_Anketi_1.docx' },
  { code: 'FR-0186', name: 'Kurum değerlendirme anketi', filledBy: 'Öğrenci', purpose: 'Staj yaptığınız kurumu değerlendirirsiniz.', file: 'FR-0186_Stajyerin_Kurumu_Degerlendirme_Anketi_1.docx' },
];

export default function Forms() {
  return (
    <section>
      <h2>Boş formlar</h2>
      <p>Form indirmek teslim etmek sayılmaz. Hangi formların zorunlu olduğunu ve nasıl teslim edileceğini bölümünüzün staj komisyonundan öğrenin.</p>
      {forms.map((form) => (
        <article className="student-item" key={form.code}>
          <div className="pf-row">
            <div>
              <h3>{form.name}</h3>
              <p>{form.purpose}</p>
              <small>{form.code} · {form.filledBy} doldurur</small>
            </div>
            <a className="form-download" href={folder + form.file} target="_blank" rel="noopener noreferrer"
              aria-label={`${form.code} formunu indir`}>
              <Download size={18} /> Formu indir (Word)
            </a>
          </div>
        </article>
      ))}
      <p>
        Aradığınız form listede yoksa <a href="https://www.gtu.edu.tr/kategori/2669/0/display.aspx" target="_blank" rel="noopener noreferrer">fakültenin staj formları sayfasına</a> bakın.
      </p>
    </section>
  );
}
