import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import api from '../../services/api';
import type { NamedRecord } from '../../services/models';

function RuleForm({ department }: { department: NamedRecord }) {
    const key = 'pilot:department:' + department.id;
    const [saved, setSaved] = useState(() => sessionStorage.getItem(key) || '20');
    const [days, setDays] = useState(saved);
    const [notice, setNotice] = useState('');
    return <form className="rule-form" data-unsaved={days !== saved} onSubmit={event => {
        event.preventDefault();
        sessionStorage.setItem(key, days);
        setSaved(days);
        setNotice(department.name + ' için ' + days + ' iş günü kaydedildi.');
    }}>
        <label htmlFor="minimum-days">En az kaç iş günü staj yapılmalı?</label>
        <input id="minimum-days" type="number" min={1} max={365} required value={days}
            onChange={event => { setDays(event.target.value); setNotice(''); }} />
        <button type="submit" className="btn-settings" disabled={days === saved}>Kuralı kaydet</button>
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
        <p>Örnek ayarlar yalnızca bu sekmede saklanır. Gerçek başvuruları etkilemez.</p>
        {isLoading ? <p>Yükleniyor…</p> : isError || !selected ? <p role="alert">Bölümler alınamadı.</p> :
            <div className="filters-card rules">
                <label htmlFor="rule-department">Bölüm</label>
                <select id="rule-department" value={selected.id} onChange={event => {
                    if (document.querySelector('.rule-form[data-unsaved=true]') &&
                        !window.confirm('Kaydedilmemiş değişikliklerden vazgeçilsin mi?')) return;
                    setChoice(event.target.value);
                }}>
                    {data.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
                <RuleForm key={selected.id} department={selected} />
            </div>}
    </section>;
}
