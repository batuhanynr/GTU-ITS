import { CalendarDays, CheckCircle2, CircleAlert } from 'lucide-react';
import Guide from './Guide';
import { type Group, weekdays, conflictDates } from './schedule';
import sample from './ornek-ders-programi.csv?url';

export default function SchedulePanel({ groups, change, locked }: {
    groups: Group[];
    change: (groups: Group[]) => void;
    locked: boolean;
}) {
    const ready = groups.length > 0 && groups.every(group => group.day);
    const conflicts = conflictDates('2026-12-07', '2027-01-01', groups);
    return <section className="schedule" id="obs-guide" tabIndex={-1}>
        {groups.length === 0 ? <>
            <Guide />
            <div className="obs-links"><a href={sample} download="ornek-ders-programi.csv">Örnek CSV indir</a></div>
        </> : <>
            <h2><CalendarDays /> Ders günleri</h2>
            <p>Ders günlerini OBS ile karşılaştırın. CSV yüklediyseniz her gruba bir gün seçin.</p>
            <ul>{groups.map(({ lessons, day }, index) => {
                const codes = [...new Set(lessons.map(item => item.code))].join(' · ');
                return <li className="obs-group" key={index}>
                    <label htmlFor={'day-' + index}>{codes}</label>
                    <select id={'day-' + index} value={day} disabled={locked}
                        onChange={event => change(groups.map((group, i) => i === index ?
                            { ...group, day: event.target.value } : group))}>
                        <option value="">Gün seçin</option>
                        {weekdays.map(name => <option key={name} disabled={groups.some((item, i) =>
                            i !== index && item.day === name)}>{name}</option>)}
                    </select>
                    <details><summary>{lessons.length} ders saati</summary>
                        {lessons.map(({ code, start, end }, i) => <small key={i}>{code} · {start} – {end}</small>)}
                    </details>
                </li>;
            })}</ul>
            {ready && <div aria-live="polite">
                <h2>Ders çakışmaları</h2>
                <p>Örnek staj döneminde hafta içi 20 gün var. Resmî tatiller hesaba katılmadı.</p>
                {conflicts.length > 0 && <>
                    <h3><CircleAlert size={21} /> {conflicts.length} gün dersle çakışıyor</h3>
                    <ul>{conflicts.map(({ day, label }) => <li key={label}><strong>{label}</strong>{day}</li>)}</ul>
                </>}
                <h3><CheckCircle2 size={21} /> {20 - conflicts.length} gün çakışma yok</h3>
            </div>}
        </>}
    </section>;
}
