import Select from '../../components/Select';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import api from '../../services/api';
import type { NamedRecord } from '../../services/models';

type Thresholds = { STAJ1: number; STAJ2: number };

function RuleForm({ department }: { department: NamedRecord }) {
    const queryClient = useQueryClient();
    const queryKey = ['rules', department.id];
    const path = '/departments/' + department.id + '/rules';
    const { data, isError } = useQuery({
        queryKey, queryFn: async () => (await api.get<Thresholds>(path)).data,
    });
    const [draft, setDraft] = useState<Thresholds>();
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useState('');
    if (isError) return <p role="alert">Bölüm kuralları alınamadı.</p>;
    if (!data) return <p>Kurallar yükleniyor…</p>;
    const values = draft ?? data;
    return <form className="rule-form" data-unsaved={!!draft} onSubmit={async event => {
        event.preventDefault();
        setSaving(true);
        try {
            const response = await api.put<Thresholds>(path, values);
            queryClient.setQueryData(queryKey, response.data);
            setDraft(undefined);
            setNotice(department.name + ' için AKTS koşulları kaydedildi.');
        } catch {
            setNotice('Kurallar kaydedilemedi. Değerleri kontrol edip tekrar deneyin.');
        } finally { setSaving(false); }
    }}>
        {(['STAJ1', 'STAJ2'] as const).map((key, i) => <label key={key}>
            {i + 1}. staj için en az AKTS
            <input type="number" min={1} required disabled={saving} value={values[key] || ''}
                onChange={event => {
                    setDraft({ ...values, [key]: Number(event.target.value) });
                    setNotice('');
                }} />
        </label>)}
        <button type="submit" className="btn-settings" disabled={!draft || saving}>
            {saving ? 'Kaydediliyor…' : 'Kuralları kaydet'}
        </button>
        <p role="status">{notice}</p>
    </form>;
}

export default function DepartmentRules() {
    const { data = [], isError, isLoading } = useQuery({
        queryKey: ['departments'], queryFn: async () => (await api.get<NamedRecord[]>('/departments')).data,
    });
    const [choice, setChoice] = useState('');
    const selected = data.find(item => String(item.id) === choice) || data[0];
    return <section>
        <h2>Bölüm kuralları</h2>
        <p>AKTS koşulları yalnızca seçili bölümdeki yeni transkript kontrollerine uygulanır.</p>
        {isLoading ? <p>Yükleniyor…</p> : isError || !selected ? <p role="alert">Bölümler alınamadı.</p> :
            <div className="filters-card rules">
                <label htmlFor="rule-department">Bölüm</label>
                <Select id="rule-department" value={selected.id} onChange={event => {
                    if (document.querySelector('.rule-form[data-unsaved=true]') &&
                        !window.confirm('Kaydedilmemiş değişikliklerden vazgeçilsin mi?')) return;
                    setChoice(event.target.value);
                }}>
                    {data.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </Select>
                <RuleForm key={selected.id} department={selected} />
            </div>}
    </section>;
}
