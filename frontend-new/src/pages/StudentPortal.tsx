import DocumentHelp, { type HelpTopic } from './DocumentHelp';
import Delivery from './Delivery';
import SchedulePanel from '../obs/SchedulePanel';
import { type Group, readTimetable } from '../obs/schedule';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, FilePenLine, FolderCheck, FileText, FileUp, FileSpreadsheet, RotateCcw, CheckCircle2, CircleHelp, Plus } from 'lucide-react';
import Ribbon from '../components/Ribbon';

const types = ['Staj başvuru formu', 'Transkript', 'Ders programı', 'Staj raporu', 'Dilekçe'] as const;


function DocumentRow({ label, onChange, locked, onSchedule, helpOpen, showDays, toggleHelp }: {
    showDays: boolean;
    helpOpen: boolean;
    toggleHelp?: (button: HTMLButtonElement) => void;
    label: string;
    onChange: (exists: boolean) => void;
    locked: boolean;
    onSchedule?: (file?: File) => Promise<void>;
}) {
    const [busy, setBusy] = useState(false);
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
    async function choose(next?: File) {
        if (onSchedule) {
            setBusy(true);
            try {
                await onSchedule(next);
            } catch (err) {
                setError(err instanceof Error ? err.message : 'Dosya okunamadı.');
                return;
            } finally {
                setBusy(false);
            }
        } else if (next && next.type !== 'application/pdf') {
            setError('PDF biçiminde bir dosya seçin.');
            return;
        }
        setError('');
        setFile(next);
        onChange(Boolean(next));
    }
    return <div className="document-row" data-ready={Boolean(file)} aria-busy={busy}>
        {file ? <CheckCircle2 size={25} aria-label="Dosya seçildi" /> : onSchedule ? <FileSpreadsheet size={25} aria-hidden /> : <FileText size={25} aria-hidden />}
        <div>
            <div className="document-title">
                <strong>{label}{onSchedule && ' (Excel veya CSV)'}</strong>
                {toggleHelp && <button type="button" className="help-trigger"
                    aria-label={label + ' için yardım'} aria-expanded={helpOpen}
                    aria-controls={helpOpen ? 'document-help' : undefined}
                    onClick={event => toggleHelp(event.currentTarget)}>
                    <CircleHelp size={21} aria-hidden />
                </button>}
            </div>
            {file ? <a href={url} download={onSchedule ? file.name : undefined} target="_blank" rel="noreferrer">{file.name} · {onSchedule ? 'İndir' : 'Aç'}</a>
                : <span>Dosya seçilmedi</span>}
            {onSchedule && file && !locked && showDays && <button className="guide-link" onClick={() => {
                const panel = document.getElementById('obs-guide');
                panel?.focus({ preventScroll: true });
                panel?.scrollIntoView({ block: 'start' });
            }}>Ders günlerini kontrol et</button>}
            {error && <span role="alert">{error}</span>}
        </div>
        <input hidden type="file" ref={input} accept={onSchedule ? '.xlsx,.csv' : 'application/pdf'} aria-label={label}
            onChange={event => {
                const next = event.target.files?.[0];
                if (next) choose(next);
                event.target.value = '';
            }} />
        {!locked && <div className="file-actions">
            {file && <button disabled={busy} aria-label={label + ' kaldır'} onClick={() => choose()}>Kaldır</button>}
            <button disabled={busy} onClick={() => input.current?.click()} aria-label={label + (file ? ' değiştir' : ' yükle')}>
                <FileUp size={19} />{busy ? 'Okunuyor…' : file ? 'Değiştir' : onSchedule ? 'Program yükle' : 'PDF yükle'}
            </button>
        </div>}
    </div>;
}

export default function StudentPortal() {
    const [help, setHelp] = useState<HelpTopic | null>(null);
    const trigger = useRef<HTMLButtonElement | null>(null);
    const closeHelp = useCallback(() => {
        setHelp(null);
        trigger.current?.focus();
    }, []);
    const [delivery, setDelivery] = useState(location.hash === '#teslim');
    useEffect(() => {
        const sync = () => {
            setHelp(null);
            setDelivery(location.hash === '#teslim');
        };
        window.addEventListener('hashchange', sync);
        return () => window.removeEventListener('hashchange', sync);
    }, []);
    const [present, setPresent] = useState<Record<string, boolean>>({});
    const [extra, setExtra] = useState(false);
    const [sent, setSent] = useState(false);
    const [reading, setReading] = useState(false);
    const [groups, setGroups] = useState<Group[]>([]);
    const remaining = types.slice(0, 3).filter(label => !present[label]);
    async function loadSchedule(file?: File) {
        setReading(true);
        try {
            setGroups(file ? await readTimetable(file) : []);
        } finally {
            setReading(false);
        }
    }
    const needsDays = groups.some(group => !group.day);
    return <div className="portal">
        <header className="gtu-header">
            <div className="container">
                <img src="/gtu-logo.png" className="gtu-logo" alt="Gebze Teknik Üniversitesi" />
                <span className="brand-title">Öğrenci portalı</span>
                <a href="/personel"><ArrowLeft size={18} /> Girişe dön</a>
            </div>
        </header>
        <main>
            <section className="student-heading">
                <h1>{delivery ? 'Staj teslimim' : 'Staj başvurum'}</h1>
                <p>Deniz Kaya · Bilgisayar Mühendisliği</p>
                <strong>1. Zorunlu Staj · 7 Aralık 2026 – 1 Ocak 2027</strong>
                <Ribbon />
            </section>
            <nav className="portal-pages" aria-label="Staj işlemleri">
                <a href="#basvuru" aria-current={!delivery ? 'page' : undefined}>
                    <FilePenLine size={19} aria-hidden /> Staj başvurusu
                </a>
                <a href="#teslim" aria-current={delivery ? 'page' : undefined}>
                    <FolderCheck size={20} aria-hidden /> Staj teslimi
                </a>
            </nav>
            {delivery && <p className="notice"><strong>Yerel pilot.</strong> Belgeler bu bilgisayarda saklanır ve aynı tarayıcıdan açılır. Teams’e veya komisyona gönderilmez.</p>}
            <div hidden={delivery}>
                <p className="notice"><strong>Örnek başvuru.</strong> Dosyalar yalnızca bu sekmede açılır. Sayfadan ayrıldığınızda seçimler silinir.</p>
                <div className={'student-grid' + (help || groups.length ? '' : ' without-panel')}>
                    <section className="documents">
                        <div className="document-heading">
                            <h2>Başvuru belgeleri</h2>
                            <span>{3 - remaining.length} / 3 belge seçildi</span>
                        </div>
                        {types.slice(0, extra ? types.length : 3).map(label =>
                            <DocumentRow key={label} label={label} locked={sent}
                                onSchedule={label === types[2] ? loadSchedule : undefined}
                                helpOpen={help === label} showDays={!help}
                                toggleHelp={label === 'Staj raporu' || label === 'Dilekçe' ? undefined : button => {
                                    trigger.current = button;
                                    setHelp(help === label ? null : label);
                                }}
                                onChange={exists => {
                                    if (help === label || label === types[2]) setHelp(null);
                                    setPresent(prev => ({ ...prev, [label]: exists }));
                                }} />)}
                        {!extra && !sent && <button className="extra" onClick={() => setExtra(true)}><Plus size={18} /> Rapor veya dilekçe ekle</button>}
                        <div className="submission">
                            <p role="status">{sent ? 'Örnek başvuru incelemede. Komisyona veri iletilmedi.' :
                                remaining.length ? remaining.length + ' zorunlu belge eksik' : needsDays ? 'Ders günlerini seçin.' : 'Zorunlu belgeler tamamlandı.'}</p>
                            {sent ? <button onClick={() => setSent(false)}><RotateCcw size={18} /> Düzenle</button> :
                                <button className="primary" disabled={reading || !!remaining.length || needsDays} onClick={() => setSent(true)}>Gönderimi dene</button>}
                        </div>
                    </section>
                    {help && <DocumentHelp key={help} topic={help} close={closeHelp} />}
                    {!help && groups.length > 0 && <SchedulePanel groups={groups} change={setGroups} locked={sent} />}
                </div>
            </div>
            {delivery && <Delivery />}
        </main>
    </div>;
}
