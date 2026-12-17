import menu from './menu.png';
import print from './print.png';
import formats from './export.png';
import './obs.css';

const steps = [
    { image: menu, id: 'menu', text: 'Genel İşlemler menüsünden Ders Programı’nı açın.', alt: 'Sol menüde Ders Programı' },
    { image: print, id: 'print', text: 'Yazdır menüsünden Detay Yazdır’ı seçin.', alt: 'Yazdır menüsünün en altındaki Detay Yazdır seçeneği' },
    { image: formats, id: 'formats', text: 'Excel’i seçin. İnen dosyayı değiştirmeden yükleyin.', alt: 'Raporu Dışa Aktar penceresinde üst ortadaki Excel seçeneği' },
];

export default function Guide() {
    return <section className="obs-guide">
        <h2>OBS’den ders programı nasıl indirilir?</h2>
        <ol>{steps.map(({ image, id, text, alt }) =>
            <li key={id}>
                <p>{text}</p>
                <div className={'obs-shot obs-' + id}>
                    <img src={image} alt={alt} />
                </div>
            </li>)}</ol>
    </section>;
}
