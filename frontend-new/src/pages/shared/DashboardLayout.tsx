import type { ReactNode, CSSProperties, MouseEvent as ReactMouseEvent } from 'react';
import { Menu, X, ArrowRight } from 'lucide-react';
import { t } from '../../i18n';
import { CurrentUser } from '../../services/currentUser';
import { useContext, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../../components/Header';
import Settings from './Settings';
import authService from '../../services/authService';

export default function DashboardLayout({ title, pages, isAdmin = false }: {
    title: string;
    pages: { id: string; label: string; icon: string; screen?: ReactNode }[];
    isAdmin?: boolean;
}) {
    const user = useContext(CurrentUser);
    const navigate = useNavigate();
    const [activePage, setActivePage] = useState('home');
    const content = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    const canLeave = () => !document.querySelector('[data-unsaved="true"]') || window.confirm(t('discardEdits'));
    const go = (id: string) => {
        if (id !== activePage && !canLeave()) return;
        setActivePage(id);
        setOpen(false);
        content.current?.scrollTo(0, 0);
        if (open) content.current?.focus({ preventScroll: true });
    };
    const [collapsed, setCollapsed] = useState(false);
    const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
        const saved = Number(localStorage.getItem('sidebarWidth'));
        return saved >= 180 && saved <= 420 ? saved : 278;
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
        if (!canLeave()) return;
        authService.logout();
        navigate('/personel');
    };

    const renderScreen = () => {
        if (activePage === 'settings') return <Settings user={user} />;
        if (page?.screen) return page.screen;
        return <section className="admin-home">
            <h2>Bölüm yönetimi</h2>
            {pages.filter(item => item.screen).map(item =>
                <button className="action" key={item.id} onClick={() => go(item.id)}>
                    <i className={'fa-solid ' + item.icon} />{item.label}<ArrowRight />
                </button>)}
        </section>;
    };

    return (
        <div className="dashboard-body">
            <Header user={user} onLogout={handleLogout} onProfileClick={() => go('settings')} />

            <button className="mobile-menu" aria-expanded={open} onClick={() => setOpen(!open)}>
                {open ? <X /> : <Menu />} Menü
                <span>{page?.label || t('settings')}</span>
            </button>
            <div className="dashboard-container">
                {/* Sidebar */}
                <aside className={'sidebar' + (collapsed ? ' collapsed' : '') + (open ? ' open' : '')}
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
                    {[
                        { group: isAdmin ? 'Yönetim' : 'Staj işlemleri', links: pages.filter(item => !['add-member', 'rules'].includes(item.id)) },
                        { group: 'Ayarlar', links: [...pages.filter(item => ['add-member', 'rules'].includes(item.id)),
                            { id: 'settings', icon: 'fa-gear', label: 'Hesap ve şifre' }] },
                    ].map(({ group, links }) =>
                        <nav key={group} aria-label={group} className="task-nav">
                            <h4>{group}</h4>
                            {links.map(({ id, icon, label }) =>
                                <button key={id} title={label} aria-label={label}
                                    aria-current={activePage === id ? 'page' : undefined} onClick={() => go(id)}>
                                    <i className={'fa-solid ' + icon} /><span>{label}</span>
                                </button>)}
                        </nav>)}
                    {!collapsed && <div className="sidebar-resize-handle" onMouseDown={startResize} />}
                </aside>

                {/* Main Content */}
                <main className="main-content">
                    <div className="content-area" ref={content} tabIndex={-1}>
                        {renderScreen()}
                    </div>
                </main>
            </div>
        </div>
    );
}
