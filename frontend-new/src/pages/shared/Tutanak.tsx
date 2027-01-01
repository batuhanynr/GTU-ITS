import Select from '../../components/Select';
import DateField from '../../components/DateField';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import FilterHead, { TableCount, useTableFilters, type Column } from '../../components/FilterHead';
import SearchField from '../../components/SearchField';
import { typeName } from '../../components/studentColumns';
import { matchesStudent } from '../../services/matchesStudent';
import GradePill, { gradeName } from '../../components/GradePill';
import { useTerms } from '../../hooks/useTerms';
import api from '../../services/api';
import authService from '../../services/authService';
import type { Internship, NamedRecord } from '../../services/models';
import { reportError } from '../../services/reportError';
import './Tutanak.css';

interface MinutesList {
    chair: string | null;
    members: string[];
    internships: (Pick<Internship, 'id' | 'grade' | 'internshipOrder'> & {
        isReported: boolean;
        student: { id: string; name: string };
        company: Pick<NamedRecord, 'name'>;
    })[];
}

type Row = MinutesList['internships'][number];
const columns: Record<string, Column<Row>> = {
    student: { label: 'Öğrenci', value: row => `${row.student.name} · ${row.student.id}` },
    company: { label: 'Staj yeri', value: row => row.company.name },
    type: { label: 'Tür', value: row => typeName(row.internshipOrder) },
    grade: { label: 'Not', value: row => gradeName(row.grade) },
    reported: { label: 'Tutanak', value: row => row.isReported ? 'Daha önce alındı' : 'Bekliyor' },
};

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });

export default function Tutanak({ termId, internshipIds }: { termId?: string; internshipIds?: number[] }) {
    const department = authService.getCurrentUser()?.department?.id;
    const { terms, selectedTerm, setSelectedTerm, termsError } = useTerms();
    const term = termId ?? selectedTerm;
    const [meetingDate, setMeetingDate] = useState(today);
    const [choice, setChoice] = useState<number[] | undefined>(internshipIds);
    const [preview, setPreview] = useState<{ url: string; print: boolean } | null>(null);
    const [query, setQuery] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const { data, isLoading, isError, refetch } = useQuery({
        queryKey: ['tutanak', department, term],
        enabled: Boolean(department && term),
        staleTime: 0,
        queryFn: async () => (await api.get<MinutesList>(`/tutanak?termId=${term}&departmentId=${department}`)).data,
    });
    useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);

    const rows = data?.internships ?? [];
    // Start with the internships that have not been in any minutes yet.
    const selected = rows.filter(row => choice ? choice.includes(row.id) : !row.isReported).map(row => row.id);
    const table = useTableFilters(rows.filter(row => matchesStudent(row.student, query)), columns, term);
    const visibleIds = table.visible.map(row => row.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every(id => selected.includes(id));
    const hiddenCount = selected.filter(id => !visibleIds.includes(id)).length;
    const select = (ids: number[]) => { setChoice(ids); setPreview(null); };
    const missing = data && (!data.chair || data.members.length !== 2);

    const create = async (action: 'preview' | 'print' | 'pdf' | 'docx') => {
        setBusy(true);
        setError('');
        try {
            const response = await api.post<Blob>('/tutanak', {
                termId: Number(term), departmentId: department, meetingDate, internshipIds: selected,
                format: action === 'docx' ? 'docx' : 'pdf', preview: action === 'preview',
            }, { responseType: 'blob' });
            const url = URL.createObjectURL(response.data);
            if (action === 'preview' || action === 'print') setPreview({ url, print: action === 'print' });
            else {
                const link = document.createElement('a');
                link.href = url;
                link.download = `Staj_Tutanak_${meetingDate}.${action}`;
                document.body.appendChild(link);
                link.click();
                link.remove();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
            }
            if (action !== 'preview') {
                // Keep this selection after its rows become reported, so the same minutes can be downloaded again.
                setChoice(selected);
                refetch();
            }
        } catch (cause) {
            setError(await reportError(cause, 'Tutanak oluşturulamadı. Tekrar deneyin.'));
        } finally {
            setBusy(false);
        }
    };

    const message = error || (!department && 'Hesabınıza bağlı bölüm yok.') || termsError ||
        (isError && 'Notlandırılmış stajlar yüklenemedi.');
    const blocked = busy || !selected.length || !meetingDate;

    return <section className="minutes">
        <h2>Değerlendirme tutanağı</h2>
        <p>Tutanağa girecek stajları seçin. Önizleme kayıtları değiştirmez. İndirilen veya yazdırılan stajlar tutanağa girmiş sayılır.</p>
        {message && <div className="error-message" role="alert">{message}</div>}

        <div className="filters-card filter-row">
            {!termId && <div className="filter-group">
                <label htmlFor="minutes-term">Dönem</label>
                <Select id="minutes-term" value={term} disabled={busy}
                    onChange={event => { setSelectedTerm(event.target.value); setChoice(undefined); setPreview(null); }}>
                    {terms.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </Select>
            </div>}
            <div className="filter-group">
                <label htmlFor="minutes-date">Toplantı tarihi</label>
                <DateField id="minutes-date" value={meetingDate} disabled={busy}
                    onChange={event => { setMeetingDate(event.target.value); setPreview(null); }} />
            </div>
            <SearchField value={query} onChange={setQuery} />
        </div>

        {data && <dl className="minutes-commission">
            <div><dt>Komisyon başkanı</dt><dd>{data.chair ?? 'Tanımlı değil'}</dd></div>
            <div><dt>Üyeler</dt><dd>{data.members.join(', ') || 'Tanımlı değil'}</dd></div>
        </dl>}
        {missing && <p className="minutes-warning" role="status">Tutanakta bir başkan ve iki üye için imza alanı var. Eksik isimlerin alanı boş kalır, ikiden sonraki üyeler yazılmaz.</p>}

        <div className="table-container-card">
            <div className="table-header-info">
                <h3>Notlandırılmış stajlar</h3>
                <TableCount shown={table.visible.length} total={rows.length} noun="staj" filtered={table.filtered} clear={table.clear} />
            </div>
            <table className="styled-table stack">
                <thead><tr>
                    <th><input type="checkbox" aria-label="Listedeki tüm stajları seç" disabled={busy || !visibleIds.length} checked={allSelected}
                        // Only the rows on screen change; selections hidden by a filter stay as they are.
                        onChange={() => select(allSelected ? selected.filter(id => !visibleIds.includes(id)) : [...new Set([...selected, ...visibleIds])])} /></th>
                    {Object.keys(columns).map(key => <FilterHead key={key} {...table.head(key)} />)}
                </tr></thead>
                <tbody>
                    {table.visible.map(row => <tr key={row.id}>
                        <td><input type="checkbox" disabled={busy} checked={selected.includes(row.id)}
                            aria-label={`${row.student.name}, ${typeName(row.internshipOrder)}`}
                            onChange={() => select(selected.includes(row.id) ? selected.filter(id => id !== row.id) : [...selected, row.id])} /></td>
                        <td><strong>{row.student.name}</strong><small>{row.student.id}</small></td><td>{row.company.name}</td>
                        <td>{typeName(row.internshipOrder)}</td><td><GradePill grade={row.grade} /></td>
                        <td><span className="pill" data-tone={row.isReported ? 'good' : undefined}>{row.isReported ? 'Daha önce alındı' : 'Bekliyor'}</span></td>
                    </tr>)}
                    {!table.visible.length && <tr><td colSpan={6}>{isLoading ? 'Yükleniyor…' : rows.length ? 'Filtrelere uyan staj yok.' : 'Bu dönemde notlandırılmış staj yok.'}</td></tr>}
                </tbody>
            </table>
        </div>

        <div className="minutes-actions">
            <span role="status">{busy ? 'Tutanak hazırlanıyor…' : `${selected.length} staj seçildi` + (hiddenCount ? `, ${hiddenCount} tanesi filtre nedeniyle görünmüyor` : '')}</span>
            <button className="btn-generate-report" disabled={blocked} onClick={() => create('preview')}>Önizle</button>
            <button disabled={blocked} onClick={() => create('pdf')}>PDF indir</button>
            <button disabled={blocked} onClick={() => create('print')}>Yazdır</button>
            <button disabled={blocked} onClick={() => create('docx')}>Word indir</button>
        </div>
        {preview && <iframe key={preview.url} className="minutes-preview" title="Tutanak önizlemesi" src={preview.url}
            onLoad={event => { if (preview.print) event.currentTarget.contentWindow?.print(); }} />}
    </section>;
}
