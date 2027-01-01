import Select from '../../components/Select';
import type { User } from '../../services/models';
import { t } from '../../i18n';
import { useNavigate } from 'react-router-dom';

export default function Settings({ user }: { user: User }) {
    const navigate = useNavigate();
    return (
        <div>
            <h2>{t('settings')}</h2>
            <div className="card-container">
                <div className="card">
                    <h3>{t('accountSettings')}</h3>
                    <p><strong>{t('firstName')}</strong> {user.name || user.username}</p>
                    <p><strong>{t('emailLabel')}</strong> {user.email}</p>
                    <p><strong>{t('roleLabel')}</strong> {({ 'Commission Chair': 'Komisyon başkanı', 'Commission Member': 'Komisyon üyesi', 'General Admin': 'Genel yönetici' } as Record<string, string>)[user.role.name] || user.role.name}</p>
                    {user.department && <p><strong>{t('departmentLabel')}</strong> {user.department.name}</p>}
                </div>
                <div className="card">
                    <h3>{t('security')}</h3>
                    <p>{t('changePasswordHint')}</p>
                    <button type="button" className="btn-settings" onClick={() => navigate('/personel/sifre-degistir')}>
                        <i className="fa-solid fa-key"></i> {t('changePasswordAction')}
                    </button>
                </div>
                <div className="card">
                    <h3>{t('language')}</h3>
                    <Select aria-label={t('language')} className="settings-select" defaultValue="tr">
                        <option value="tr">{t('turkish')}</option>
                        <option value="en" disabled>{t('englishSoon')}</option>
                    </Select>
                </div>
            </div>
        </div>
    );
}
