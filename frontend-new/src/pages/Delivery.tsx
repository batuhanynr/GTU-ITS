import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, FileText, FileUp, Download } from 'lucide-react';
import { API_URL } from '../services/config';

const documents = [
    { kind: 'summary', label: 'Staj özeti', name: 'staj-ozeti.pdf', hint: 'Staj 1 veya Staj 2 olduğunu belirtin.' },
    { kind: 'journal', label: 'Staj günlüğü', name: 'staj-gunlugu.pdf', hint: 'Her staj günü için en az bir sayfa hazırlayın. Sayfaları tarih sırasına koyun.' },
] as const;
type Item = typeof documents[number];
type Stored = { size: number; updated: string };
type Files = Record<Item['kind'], Stored | null>;

async function request(path = '', method = 'GET', body?: FormData) {
    const storage = 'its-pilot-delivery-key';
    const key = localStorage.getItem(storage) || crypto.randomUUID();
    localStorage.setItem(storage, key);
    const response = await fetch(API_URL + '/pilot/delivery' + path, {
        method, body, headers: { 'X-Pilot-Key': key }, cache: 'no-store',
    });
    if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || 'İşlem tamamlanamadı. Lütfen tekrar deneyin.');
    }
    return response;
}

function DeliveryRow({ item, file, update }: {
    item: Item; file: Stored | null; update: (file: Stored | null) => void;
}) {
    const input = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState('');
    const [error, setError] = useState('');
    async function run(message: string, action: () => Promise<void>) {
        setBusy(message);
        setError('');
        try { await action(); }
        catch (err) { setError(err instanceof Error && !(err instanceof TypeError) ? err.message : 'Sunucuya erişilemedi. Tekrar deneyin.'); }
        finally { setBusy(''); }
    }
    const path = '/' + item.kind;
    function upload(next: File) {
        if (next.type !== 'application/pdf' || next.size > 20 * 1024 * 1024) {
            setError('En fazla 20 MB boyutunda bir PDF seçin.');
            return;
        }
        void run('Yükleniyor…', async () => {
            const data = new FormData();
            data.append('file', next);
            const response = await request(path, 'PUT', data);
            update(await response.json());
        });
    }
    function download() {
        void run('İndiriliyor…', async () => {
            const link = document.createElement('a');
            link.href = URL.createObjectURL(await (await request(path)).blob());
            link.download = item.name;
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 30000);
        });
    }
    function remove() {
        if (!window.confirm(item.label + ' silinsin mi?')) return;
        void run('Siliniyor…', async () => { await request(path, 'DELETE'); update(null); });
    }
    return <div className="document-row" aria-busy={!!busy} data-ready={!!file}>
        {file ? <CheckCircle2 aria-hidden /> : <FileText aria-hidden />}
        <div>
            <strong>{item.label}</strong>
            <span>{item.hint}</span>
            {file && <span>Yüklendi · {new Date(file.updated).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })} · {Math.ceil(file.size / 1024)} KB</span>}
            {busy && <span>{busy}</span>}
            {error && <span role="alert">{error}</span>}
        </div>
        <div className="file-actions">
            <input ref={input} hidden type="file" accept="application/pdf" aria-label={item.label} onChange={event => {
                const next = event.target.files?.[0];
                event.target.value = '';
                if (next) upload(next);
            }} />
            {file && <button disabled={!!busy} onClick={download} aria-label={item.label + ' indir'}><Download size={18} /> İndir</button>}
            <button disabled={!!busy} onClick={() => input.current?.click()} aria-label={item.label + (file ? ' değiştir' : ' yükle')}>
                <FileUp size={18} />{file ? 'Değiştir' : 'PDF yükle'}
            </button>
            {file && <button disabled={!!busy} onClick={remove} aria-label={item.label + ' sil'}>Sil</button>}
        </div>
    </div>;
}

export default function Delivery() {
    const [files, setFiles] = useState<Files>();
    const [error, setError] = useState(false);
    const [retry, setRetry] = useState(0);
    useEffect(() => {
        let active = true;
        request().then(res => res.json()).then(data => { if (active) setFiles(data); })
            .catch(() => { if (active) setError(true); });
        return () => { active = false; };
    }, [retry]);
    const count = documents.filter(item => files?.[item.kind]).length;
    return <div className="student-grid delivery">
        <section className="documents">
            <div className="document-heading">
                <h2>Dijital teslim</h2>
                {files && <span role="status">{count} / 2 PDF yüklendi</span>}
            </div>
            <p>İki belgeyi ayrı PDF dosyaları olarak yükleyin. Dijital kopyalarda imza ve mühür gerekmez. Tarama kabul edilmez. Dosya başına en fazla 20 MB yükleyebilirsiniz.</p>
            {error ? <div role="alert">Belgeler alınamadı. <button onClick={() => { setError(false); setRetry(value => value + 1); }}>Tekrar dene</button></div>
                : files ? documents.map(item => <DeliveryRow key={item.kind} item={item} file={files[item.kind]}
                    update={file => setFiles(prev => prev && ({ ...prev, [item.kind]: file }))} />)
                : <p>Belgeler yükleniyor…</p>}
            {count === 2 && <p className="delivery-complete">İki PDF de yerel pilota kaydedildi.</p>}
        </section>
        <aside className="schedule">
            <h2>Teslim kontrol listesi</h2>
            <p>BM Staj Teams grubundaki staj bilgi formunu doldurun.</p>
            <h3>Staj özetinde</h3>
            <ul>
                <li>Staj 2 için ilk stajın yerini ve tarihlerini yazın.</li>
                <li>İki stajı aynı yerde yaptıysanız nedenini açıklayın.</li>
                <li>Dönem içinde staj yaptıysanız bu durumu açıklayın.</li>
            </ul>
            <h3>Fiziksel teslimde</h3>
            <p>Özeti ve günlük sayfalarını imzalayın. Günlük sayfalarında mentor imzası ve firma mührü olmalı.</p>
            <p>Stajı ve staj yerini değerlendirdiğiniz formları hazırlayın. Firmanın sizi değerlendirdiği formu mühürlü, kapalı zarfta teslim edin.</p>
        </aside>
    </div>;
}
