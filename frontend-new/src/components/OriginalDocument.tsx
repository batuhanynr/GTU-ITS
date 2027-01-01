import type { Internship } from '../services/models';
import { t } from '../i18n';
import { useState } from 'react';
import api from '../services/api';

export default function OriginalDocument({ internship }: { internship: Internship }) {
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const download = async () => {
        setBusy(true);
        setError('');
        try {
            // Fetch privately stored PDFs with the same token used for internship access.
            const response = await api.get<Blob>(`/internship/${internship.id}/document`, {
                responseType: 'blob'
            });
            const url = URL.createObjectURL(response.data);
            const link = document.createElement('a');
            link.href = url;
            link.download = `staj-${internship.id}.pdf`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch { setError(t('documentFailed')); }
        finally { setBusy(false); }
    };
    if (!internship.hasOriginalDocument) return <span className="no-data">{t('pdfMissing')}</span>;
    return <><button disabled={busy} onClick={download}>{t('downloadPdf')}</button>{error && <span role="alert">{error}</span>}</>;
}
