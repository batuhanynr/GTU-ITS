import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import Guide from '../obs/Guide';
import sample from '../obs/ornek-ders-programi.csv?url';

export const helpText = {
    'Staj başvuru formu': {
        title: 'Staj başvuru formu nereden alınır?',
        text: 'Bölümünüzün staj sayfasındaki güncel başvuru formunu kullanın. Formu doldurduktan sonra PDF olarak kaydedin.',
    },
    'Transkript': {
        title: 'Transkript nereden alınır?',
        text: 'Öğrenci Bilgi Sistemi’nde (OBS) transkript belgenizi açın. Güncel not dökümünü PDF olarak indirin.',
    },
    'Ders programı': null,
};

export type HelpTopic = keyof typeof helpText;

export default function DocumentHelp({ topic, close }: { topic: HelpTopic; close: () => void }) {
    const panel = useRef<HTMLElement>(null);
    const content = helpText[topic];
    useEffect(() => {
        panel.current?.focus({ preventScroll: true });
        const top = panel.current?.getBoundingClientRect().top ?? 0;
        if (top < 0 || top > window.innerHeight - 240) {
            panel.current?.scrollIntoView?.({ block: 'start' });
        }
        const escape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') close();
        };
        document.addEventListener('keydown', escape);
        return () => document.removeEventListener('keydown', escape);
    }, [topic, close]);

    return <aside className="schedule document-help" tabIndex={-1} id="document-help" ref={panel}
        aria-label={topic + ' yardımı'}>
        <button className="close-help" aria-label="Yardımı kapat" onClick={close}><X size={21} /></button>
        {content ? <><h2>{content.title}</h2><p>{content.text}</p></> : <>
            <Guide />
            <div className="obs-links"><a href={sample} download="ornek-ders-programi.csv">Örnek CSV indir</a></div>
        </>}
    </aside>;
}
