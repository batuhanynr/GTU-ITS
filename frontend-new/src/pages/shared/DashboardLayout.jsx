import { CurrentUser } from '../../services/currentUser';
import { useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../../components/Header';
import authService from '../../services/authService';

function AdminHome({ user }) {
    return (
        <div>
            <div className="info-bar">
                <i className="fa-solid fa-circle-info"></i>
                <strong>Bilgilendirme:</strong> Staj Takip Sistemi Admin Paneline hoş geldiniz.
            </div>
            <h2>Ana Sayfa</h2>
            <p>Hoş geldiniz, <strong>{user.name || user.username}</strong>!</p>
            <div className="card-container">
                <div className="card">
                    <h3>Kullanıcı Bilgileri</h3>
                    <p><strong>E-posta:</strong> {user.email}</p>
                    <p><strong>Rol:</strong> {user.role?.name}</p>
                    {user.department && <p><strong>Bölüm:</strong> {user.department.name}</p>}
                </div>
            </div>
        </div>
    );
}

function CommissionHome({ user, title }) {
    return (
        <div>
            <div className="info-bar">
                <i className="fa-solid fa-circle-info"></i>
                <strong>Bilgilendirme:</strong> {title} Paneline hoş geldiniz.
            </div>
            <h2>Ana Sayfa</h2>
            <p>Hoş geldiniz, <strong>{user.name || user.username}</strong>!</p>
            <div className="card-container">
                <div className="card">
                    <h3>Kullanıcı Bilgileri</h3>
                    <p><strong>İsim:</strong> {user.name || user.username}</p>
                    <p><strong>E-posta:</strong> {user.email}</p>
                    <p><strong>Rol:</strong> {user.role?.name}</p>
                    {user.department && <p><strong>Bölüm:</strong> {user.department.name}</p>}
                </div>
                <div className="card">
                    <h3>Hızlı İşlemler</h3>
                    <p>Soldaki menüden yapmak istediğiniz işlemi seçebilirsiniz.</p>
                </div>
            </div>
        </div>
    );
}

export default function DashboardLayout({ title, pages, isAdmin = false }) {
    const user = useContext(CurrentUser);
    const navigate = useNavigate();
    const [activePage, setActivePage] = useState('home');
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
                            <a href="#!" className="nav-icon" title="Ana Sayfa" onClick={(e) => { e.preventDefault(); setActivePage('home'); }}>
                                <i className="fa-solid fa-house"></i>
                            </a>
                        </div>
                        <div className="nav-right">
                            <div className="profile-menu">
                                <i className="fa-solid fa-circle-user profile-icon"></i>
                                <span className="profile-name">{(user.name || user.username).toUpperCase()}</span>
                            </div>
                            <button className="logout-button-small" onClick={handleLogout}>
                                <i className="fa-solid fa-right-from-bracket"></i> Çıkış
                            </button>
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
