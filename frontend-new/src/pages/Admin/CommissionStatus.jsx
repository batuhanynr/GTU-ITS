import { t } from '../../i18n';
import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';
import './CommissionStatus.css';

const CommissionStatus = () => {
    const { data: commissionData = [], isLoading: loading, isError } = useQuery({
        queryKey: ['commission-status'],
        queryFn: async () => (await api.get('/commission-status')).data,
    });
    const error = isError && t('statusFailed');

    const handleExportPDF = () => {
        window.print();
    };

    if (loading) {
        return <div>{t('loading')}</div>;
    }

    return (
        <div>
            <h2>{t('commissionStatus')}</h2>

            <div className="table-container-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                    <div>
                        <h3>{t('allCommissions')}</h3>
                        <p>{t('commissionSummary')}</p>
                    </div>
                    <button className="btn-export" onClick={handleExportPDF}>
                        <i className="fa-solid fa-file-pdf"></i>{t('exportPdf')}</button>
                </div>

                {error && <div className="error-message">{error}</div>}

                {commissionData.length === 0 ? (
                    <div className="info-bar">
                        <i className="fa-solid fa-circle-info"></i>{t('noCommissions')}</div>
                ) : (
                    <table className="styled-table">
                        <thead>
                            <tr>
                                <th>{t('department')}</th>
                                <th>{t('chair')}</th>
                                <th>{t('memberOne')}</th>
                                <th>{t('memberTwo')}</th>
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
