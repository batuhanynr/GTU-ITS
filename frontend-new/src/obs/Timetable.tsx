import { useRef, useState } from 'react';
import Guide from './Guide';
import { conflictDates, type Group, readTimetable, weekdays } from './schedule';

export default function Timetable() {
    const input = useRef<HTMLInputElement>(null);
    const [groups, setGroups] = useState<Group[]>([]);
    const [filename, setFilename] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [start, setStart] = useState('');
    const [end, setEnd] = useState('');

    async function choose(file?: File) {
        setGroups([]);
        setFilename('');
        setError('');
        if (!file) return;
        setBusy(true);
        try {
            setGroups(await readTimetable(file));
            setFilename(file.name);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Dosya okunamadı.');
        } finally {
            setBusy(false);
        }
    }

    const csv = /\.csv$/i.test(filename);
    const ready = groups.length > 0 && groups.every(group => group.day);
    const dateError = end && start && Date.parse(end) < Date.parse(start)
        ? 'Bitiş tarihi başlangıçtan önce olamaz.'
        : Date.parse(end) - Date.parse(start) > 366 * 86400000 ? 'Tek seferde en fazla bir yılı kontrol edebilirsiniz.' : '';
    const showResults = ready && start && end && !dateError;
    const conflicts = showResults ? conflictDates(start, end, groups) : [];

    return <main className="obs-check">
        <a href="/">Girişe dön</a>
        <h1>Staj ve ders çakışmaları</h1>
        <p>Staj tarihlerinizi girin ve OBS’den indirdiğiniz ders programını seçin. Dosya yalnızca tarayıcınızda okunur.</p>
        <div className="obs-layout">
            <section className="obs-form">
                <h2>Staj tarihleri</h2>
                <div className="obs-dates">
                    <label>Başlangıç<input type="date" value={start} onChange={e => setStart(e.target.value)} /></label>
                    <label>Bitiş<input type="date" value={end} min={start} onChange={e => setEnd(e.target.value)} /></label>
                </div>
                {dateError && <p role="alert">{dateError}</p>}
                <h2>Ders programı</h2>
                <p>Excel (.xlsx) dosyasında günler otomatik okunur. CSV için ders günlerini seçmeniz gerekir. En fazla 1 MB.</p>
                <input hidden ref={input} type="file" accept=".xlsx,.csv" aria-label="Ders programı" onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) choose(file);
                    e.target.value = '';
                }} />
                <button disabled={busy} onClick={() => input.current?.click()}>
                    {busy ? 'Okunuyor…' : filename ? 'Dosyayı değiştir' : 'Ders programı yükle'}
                </button>
                {error && <p role="alert">{error}</p>}
                {filename && <>
                    <button className="obs-remove" onClick={() => choose()}>Kaldır</button>
                    <p>{filename}</p>
                    {groups.map(({ day, lessons }, index) => {
                        const codes = [...new Set(lessons.map(item => item.code))].join(', ');
                        return <div className="obs-block" key={index}>
                            {csv ? <label>{codes}
                                <select value={day} onChange={e => setGroups(groups.map((group, i) =>
                                    i === index ? { ...group, day: e.target.value } : group))}>
                                    <option value="">Gün seçin</option>
                                    {weekdays.map(name => <option key={name} disabled={groups.some((item, i) =>
                                        i !== index && item.day === name)}>{name}</option>)}
                                </select>
                            </label> : <strong>{day} · {codes}</strong>}
                            <details>
                                <summary>{lessons.length} ders saati</summary>
                                {lessons.map(({ code, start, end }, i) => <div key={i}>{code} · {start} – {end}</div>)}
                            </details>
                        </div>;
                    })}
                </>}
            </section>
            {showResults ? <section className="obs-result" aria-live="polite">
                <h2>{conflicts.length ? conflicts.length + ' gün dersle çakışıyor' : 'Hafta içi çakışma yok'}</h2>
                <p>Haftalık program seçilen aralıkta tekrar eder. Hafta sonları hariçtir. Resmî tatiller ve dönem sınırları kontrol edilmez.</p>
                {conflicts.map(({ day, label, lessons }) => <div className="obs-block" key={label}>
                    <strong>{label} {day}</strong>
                    <div>{[...new Set(lessons.map(item => item.code))].join(', ')}</div>
                </div>)}
            </section> : <Guide />}
        </div>
    </main>;
}
