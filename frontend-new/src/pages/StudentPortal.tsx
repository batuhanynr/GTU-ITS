import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, FileText, FileUp, CheckCircle2, CalendarDays, CircleAlert, RotateCcw } from 'lucide-react';
import Ribbon from '../components/Ribbon';

const types = ['Staj başvuru formu', 'Transkript', 'Ders programı', 'Staj raporu', 'Dilekçe'];
const conflicts = ['8 Aralık', '15 Aralık', '22 Aralık', '29 Aralık'];

function DocumentRow({ label, onChange, locked }: {
    label: string;
    onChange: (exists: boolean) => void;
    locked: boolean;
}) {
    const [file, setFile] = useState<File>();
    const [error, setError] = useState('');
    const [url, setUrl] = useState('');
    const input = useRef<HTMLInputElement>(null);
    useEffect(() => {
        if (!file) return;
        const local = URL.createObjectURL(file);
        setUrl(local);
        return () => URL.revokeObjectURL(local);
    }, [file]);
    function choose(next?: File) {
        if (next && next.type !== 'application/pdf') {
            setError('PDF biçiminde bir dosya seçin.');
            return;
        }
        setError('');
        setFile(next);
        onChange(Boolean(next));
    }
    return <div className="document-row">
        <FileText size={25} aria-hidden />
        <div>
            <strong>{label}</strong>
            {file ? <a href={url} target="_blank" rel="noreferrer">{file.name} · Aç</a>
                : <span>Dosya seçilmedi</span>}
            {error && <span role="alert">{error}</span>}
        </div>
        <input hidden type="file" ref={input} accept="application/pdf" aria-label={label}
            onChange={event => {
                const next = event.target.files?.[0];
                if (next) choose(next);
                event.target.value = '';
            }} />
        {!locked && <div className="file-actions">
            {file && <button aria-label={label + ' kaldır'} onClick={() => choose()}>Kaldır</button>}
            <button onClick={() => input.current?.click()} aria-label={label + (file ? ' değiştir' : ' yükle')}>
                <FileUp size={19} />{file ? 'Değiştir' : 'PDF yükle'}
            </button>
        </div>}
    </div>;
}

export default function StudentPortal() {
    const [present, setPresent] = useState<Record<string, boolean>>({});
    const [extra, setExtra] = useState(false);
    const [sent, setSent] = useState(false);
    const [sample, setSample] = useState(false);
    const remaining = types.slice(0, 3).filter(label => !present[label]);
    const schedule = present[types[2]] || sample;
    return <div className="portal">
        <header className="gtu-header">
            <div className="container">
                <img src="/gtu-logo.png" className="gtu-logo" alt="Gebze Teknik Üniversitesi" />
                <span className="brand-title">Öğrenci portalı</span>
                <a href="/"><ArrowLeft size={18} /> Girişe dön</a>
            </div>
        </header>
        <main>
            <section className="student-heading">
                <h1>Staj başvurum</h1>
                <p>Deniz Kaya · Bilgisayar Mühendisliği</p>
                <strong>1. Zorunlu Staj · 7 Aralık 2026 – 1 Ocak 2027</strong>
                <Ribbon />
            </section>
            <p className="notice"><strong>Örnek başvuru.</strong> Dosyalar yalnızca bu sekmede açılır. Sayfadan ayrıldığınızda seçimler silinir.</p>
            <div className="student-grid">
                <section className="documents">
                    <h2>Başvuru belgeleri</h2>
                    {types.slice(0, extra ? types.length : 3).map(label =>
                        <DocumentRow key={label} label={label} locked={sent} onChange={exists => {
                            setPresent(prev => ({ ...prev, [label]: exists }));
                            if (label === types[2]) setSample(false);
                        }} />)}
                    {!extra && !sent && <button className="extra" onClick={() => setExtra(true)}>Rapor veya dilekçe ekle</button>}
                    <div className="submission">
                        <p role="status">{sent ? 'Örnek başvuru incelemede. Komisyona veri iletilmedi.' :
                            remaining.length ? remaining.length + ' zorunlu belge eksik' : 'Zorunlu belgeler tamamlandı.'}</p>
                        {sent ? <button onClick={() => setSent(false)}><RotateCcw size={18} /> Düzenle</button> :
                            <button className="primary" disabled={!!remaining.length} onClick={() => setSent(true)}>Gönderimi dene</button>}
                    </div>
                </section>
                <section className="schedule">
                    <h2><CalendarDays /> Ders çakışmaları</h2>
                    <p>Örnek hesapta hafta içi 20 gün var. Resmî tatiller hesaba katılmadı.</p>
                    {!schedule ? <button onClick={() => setSample(true)}>Örnek sonucu göster</button> : <>
                        <h3><CircleAlert size={21} /> 4 gün dersle çakışıyor</h3>
                        <p>Bu sonuç örnek verilere dayanır. PDF içeriği okunmadı.</p>
                        <ul>{conflicts.map(day => <li key={day}><strong>{day} Salı</strong><span>10.00 – 12.00</span></li>)}</ul>
                        <h3><CheckCircle2 size={21} /> 16 gün çakışma yok</h3>
                        <p>Staj tarihlerini kesinleştirmeden önce komisyonunuzla görüşün.</p>
                    </>}
                </section>
            </div>
        </main>
    </div>;
}
