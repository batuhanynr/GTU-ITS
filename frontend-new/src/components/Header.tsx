import '@fortawesome/fontawesome-free/css/fontawesome.min.css';
import '@fortawesome/fontawesome-free/css/solid.min.css';
import { t } from '../i18n';
import ReleaseNotes, { useEnvironment } from './ReleaseNotes';
import type { User } from '../services/models';

const Header = ({ user, onLogout, onProfileClick }: {
    user?: User | null;
    onLogout?: () => void;
    onProfileClick?: () => void;
}) => {
    const environment = useEnvironment();
    return (
        <header className="gtu-header">
            <div className="container">
                <img src="/gtu-logo.png" alt={t('universityLogo')} className="gtu-logo" />
                <span className="brand-title">{t('appName')}</span>
                <ReleaseNotes environment={environment} staff={Boolean(user)} />
                {user && (
                    <div className="header-user">
                        <button type="button" className="header-profile" onClick={onProfileClick} title={t('settings')} aria-label={t('settings')}>
                            <i className="fa-solid fa-circle-user"></i>
                            <span className="header-profile-name">{(user.name || user.username)}</span>
                        </button>
                        {onLogout && (
                            <button className="header-logout" onClick={onLogout}>
                                <i className="fa-solid fa-right-from-bracket"></i> {t('logout')}
                            </button>
                        )}
                    </div>
                )}
            </div>
        </header>
    );
};

export default Header;
