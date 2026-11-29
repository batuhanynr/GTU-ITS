import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import './CommissionStatus.css';

const CommissionStatus = () => {
    const { data: commissionData = [], isLoading: loading, isError } = useQuery({
        queryKey: ['commission-status'],
        queryFn: async () => (await api.get('/commission-status')).data,
    });
    const error = isError && 'Komisyon durumu yüklenirken bir hata oluştu.';

    const handleExportPDF = () => {
        window.print();
    };

    if (loading) {
        return <div>Yükleniyor...</div>;
    }

    return (
        <div>
            <h2>Komisyon Durumu Görüntüle</h2>

            <div className="table-container-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                    <div>
                        <h3>Tüm Komisyonlar</h3>
                        <p>Her bölümdeki komisyon başkanı ve üyeleri</p>
                    </div>
                    <button className="btn-export" onClick={handleExportPDF}>
                        <i className="fa-solid fa-file-pdf"></i>
                        PDF İndir
                    </button>
                </div>

                {error && <div className="error-message">{error}</div>}

                {commissionData.length === 0 ? (
                    <div className="info-bar">
                        <i className="fa-solid fa-circle-info"></i>
                        Henüz atanmış komisyon bulunmamaktadır.
                    </div>
                ) : (
                    <table className="styled-table">
                        <thead>
                            <tr>
                                <th>Bölüm</th>
                                <th>Başkan</th>
                                <th>Üye 1</th>
                                <th>Üye 2</th>
                            </tr>
                        </thead>
                        <tbody>
                            {commissionData.map((item, index) => (
                                <tr key={index}>
                                    <td>{item.departmentName}</td>
                                    <td>{item.chairName || '-'}</td>
                                    <td>{item.member1 || '-'}</td>
                                    <td>{item.member2 || '-'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
};

export default CommissionStatus;
