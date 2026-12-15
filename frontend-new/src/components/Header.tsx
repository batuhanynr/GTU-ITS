import { t } from '../i18n';
import type { User } from '../services/models';

const Header = ({ user, onLogout, onProfileClick }: {
    user?: User | null;
    onLogout?: () => void;
    onProfileClick?: () => void;
}) => {
    return (
        <header className="gtu-header">
            <div className="container">
                <img src="/gtu-logo.png" alt={t('universityLogo')} className="gtu-logo" />
                <span className="brand-title">{t('appName')}</span>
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
            <div className="gtu-strip-container">
                <div className="strip strip-orange"></div>
                <div className="strip strip-red"></div>
                <div className="strip strip-blue"></div>
            </div>
        </header>
    );
};

export default Header;
