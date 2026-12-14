import type { ReactNode, CSSProperties, MouseEvent as ReactMouseEvent } from 'react';
import type { User } from '../../services/models';
import { t } from '../../i18n';
import { CurrentUser } from '../../services/currentUser';
import { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../../components/Header';
import Settings from './Settings';
import authService from '../../services/authService';

function AdminHome({ user }: { user: User }) {
    return (
        <div>
            <div className="info-bar">
                <i className="fa-solid fa-circle-info"></i>
                <strong>{t('information')}</strong>{t('adminWelcome')}</div>
            <h2>{t('home')}</h2>
            <p>{t('welcome')}<strong>{user.name || user.username}</strong>!</p>
        </div>
    );
}

function CommissionHome({ user, title }: { user: User; title: string }) {
    return (
        <div>
            <div className="info-bar">
                <i className="fa-solid fa-circle-info"></i>
                <strong>{t('information')}</strong> {title}{t('panelWelcome')}</div>
            <h2>{t('home')}</h2>
            <p>{t('welcome')}<strong>{user.name || user.username}</strong>!</p>
            <div className="card-container">
                <div className="card">
                    <h3>{t('quickActions')}</h3>
                    <p>{t('menuHint')}</p>
                </div>
            </div>
        </div>
    );
}

export default function DashboardLayout({ title, pages, isAdmin = false }: {
    title: string;
    pages: { id: string; label: string; icon: string; screen?: ReactNode }[];
    isAdmin?: boolean;
}) {
    const user = useContext(CurrentUser);
    const navigate = useNavigate();
    const [activePage, setActivePage] = useState('home');
    const [collapsed, setCollapsed] = useState(false);
    const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
        const saved = Number(localStorage.getItem('sidebarWidth'));
        return saved >= 180 && saved <= 420 ? saved : 220;
    });

    // Drag the right edge of the sidebar to resize it; the width is remembered.
    const startResize = (event: ReactMouseEvent) => {
        event.preventDefault();
        const onMove = (moveEvent: MouseEvent) => {
            setSidebarWidth(Math.min(420, Math.max(180, moveEvent.clientX)));
        };
        const onUp = () => {
            document.removeEventListener('mousemove', onMove);
            document.removeEventListener('mouseup', onUp);
            document.body.style.userSelect = '';
            setSidebarWidth(width => { localStorage.setItem('sidebarWidth', String(width)); return width; });
        };
        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
        document.body.style.userSelect = 'none';
    };

    if (!user) return null;
    const page = pages.find(item => item.id === activePage);
    const handleLogout = () => {
        authService.logout();
        navigate('/');
    };

    const renderScreen = () => {
        if (activePage === 'settings') return <Settings user={user} />;
        if (page?.screen) return page.screen;
        return isAdmin ? <AdminHome user={user} /> : <CommissionHome user={user} title={title} />;
    };

    return (
        <div className="dashboard-body">
            <Header user={user} onLogout={handleLogout} onProfileClick={() => setActivePage('settings')} />

            <div className="dashboard-container">
                {/* Sidebar */}
                <aside className={'sidebar' + (collapsed ? ' collapsed' : '')}
                    style={{ '--sidebar-width': `${sidebarWidth}px` } as CSSProperties}>
                    <div className="sidebar-header">
                        <h3>{title}</h3>
                        <button
                            type="button"
                            className="sidebar-toggle"
                            onClick={() => setCollapsed(value => !value)}
                            aria-label={collapsed ? t('expandMenu') : t('collapseMenu')}
                            title={collapsed ? t('expandMenu') : t('collapseMenu')}
                        >
                            <i className={'fa-solid ' + (collapsed ? 'fa-angles-right' : 'fa-angles-left')}></i>
                        </button>
                    </div>
                    <nav className="sidebar-nav">
                        <ul>
                            {pages.map(({ id, icon, label }) => (
                                <li key={id}>
                                    <a href="#!" title={label} className={activePage === id ? 'active' : ''}
                                        onClick={event => { event.preventDefault(); setActivePage(id); }}>
                                        <i className={'fa-solid ' + icon}></i><span>{label}</span>
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </nav>
                    {/* Settings pinned to the bottom of the sidebar */}
                    <nav className="sidebar-nav sidebar-bottom">
                        <ul>
                            <li>
                                <a href="#!" title={t('settings')} className={activePage === 'settings' ? 'active' : ''}
                                    onClick={event => { event.preventDefault(); setActivePage('settings'); }}>
                                    <i className="fa-solid fa-gear"></i><span>{t('settings')}</span>
                                </a>
                            </li>
                        </ul>
                    </nav>
                    {!collapsed && <div className="sidebar-resize-handle" onMouseDown={startResize} />}
                </aside>

                {/* Main Content */}
                <main className="main-content">
                    <div className="content-area">
                        {renderScreen()}
                    </div>
                </main>
            </div>
        </div>
    );
}
