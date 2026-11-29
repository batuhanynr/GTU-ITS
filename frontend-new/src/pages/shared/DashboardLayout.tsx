import type { ReactNode } from 'react';
import type { User } from '../../services/models';
import { t } from '../../i18n';
import { CurrentUser } from '../../services/currentUser';
import { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../../components/Header';
import authService from '../../services/authService';

function AdminHome({ user }: { user: User }) {
    return (
        <div>
            <div className="info-bar">
                <i className="fa-solid fa-circle-info"></i>
                <strong>{t('information')}</strong>{t('adminWelcome')}</div>
            <h2>{t('home')}</h2>
            <p>{t('welcome')}<strong>{user.name || user.username}</strong>!</p>
            <div className="card-container">
                <div className="card">
                    <h3>{t('userInfo')}</h3>
                    <p><strong>{t('emailLabel')}</strong> {user.email}</p>
                    <p><strong>{t('roleLabel')}</strong> {user.role?.name}</p>
                    {user.department && <p><strong>{t('departmentLabel')}</strong> {user.department.name}</p>}
                </div>
            </div>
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
                    <h3>{t('userInfo')}</h3>
                    <p><strong>{t('firstName')}</strong> {user.name || user.username}</p>
                    <p><strong>{t('emailLabel')}</strong> {user.email}</p>
                    <p><strong>{t('roleLabel')}</strong> {user.role?.name}</p>
                    {user.department && <p><strong>{t('departmentLabel')}</strong> {user.department.name}</p>}
                </div>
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
    if (!user) return null;
    const page = pages.find(item => item.id === activePage);
    const handleLogout = () => {
        authService.logout();
        navigate('/');
    };

    return (
        <div className="dashboard-body">
            <Header />
            
            <div className="dashboard-container">
                {/* Sidebar */}
                <aside className="sidebar">
                    <div className="sidebar-header">
                        <h3>{title}</h3>
                    </div>
                    <nav className="sidebar-nav">
                        <ul>
                            {pages.map(({ id, icon, label }) => (
                                <li key={id}>
                                    <a href="#!" className={activePage === id ? 'active' : ''}
                                        onClick={event => { event.preventDefault(); setActivePage(id); }}>
                                        <i className={'fa-solid ' + icon}></i><span>{label}</span>
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </nav>
                </aside>

                {/* Main Content */}
                <main className="main-content">
                    {/* Top Navbar */}
                    <nav className="top-navbar">
                        <div className="nav-left">
                            <a href="#!" className="nav-icon" title={t('home')} onClick={(e) => { e.preventDefault(); setActivePage('home'); }}>
                                <i className="fa-solid fa-house"></i>
                            </a>
                        </div>
                        <div className="nav-right">
                            <div className="profile-menu">
                                <i className="fa-solid fa-circle-user profile-icon"></i>
                                <span className="profile-name">{(user.name || user.username).toUpperCase()}</span>
                            </div>
                            <button className="logout-button-small" onClick={handleLogout}>
                                <i className="fa-solid fa-right-from-bracket"></i>{t('logout')}</button>
                        </div>
                    </nav>

                    {/* Content Area */}
                    <div className="content-area">
                        {page?.screen || (isAdmin ? <AdminHome user={user} /> : <CommissionHome user={user} title={title} />)}
                    </div>
                </main>
            </div>
        </div>
    );
}
