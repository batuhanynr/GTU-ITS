import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import tr from './tr.json';

i18n.use(initReactI18next).init({
    lng: 'tr',
    fallbackLng: 'tr',
    resources: { tr: { translation: tr } },
    interpolation: { escapeValue: false },
});

export const t = i18n.t.bind(i18n);
export default i18n;
