import type { Term } from '../services/models';
import { t } from '../i18n';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../services/api';

export function useTerms() {
    const [choice, setSelectedTerm] = useState('');
    const { data: terms = [], isError } = useQuery({
        queryKey: ['terms'],
        queryFn: async () => (await api.get<Term[]>('/terms')).data,
    });
    const selectedTerm = choice || String(terms[0]?.id ?? '');
    return { terms, selectedTerm, setSelectedTerm, termsError: isError && t('termsFailed') };
}
