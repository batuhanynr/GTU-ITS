import { useEffect, useState } from 'react';
import api from '../services/api';

export function useTerms(setError) {
    const [terms, setTerms] = useState([]);
    const [selectedTerm, setSelectedTerm] = useState('');
    useEffect(() => {
        const fetchTerms = async () => {
            try {
                const response = await api.get('/terms');
                setTerms(response.data);
                if (response.data.length > 0) {
                    setSelectedTerm(response.data[0].id.toString());
                }
            } catch (error) {
                console.error('Error fetching terms:', error);
                setError('Dönemler yüklenirken hata oluştu.');
            }
        };
        fetchTerms();
    }, [setError]);
    return { terms, selectedTerm, setSelectedTerm };
}
