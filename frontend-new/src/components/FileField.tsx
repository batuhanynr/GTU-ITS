import { FileUp } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import './controls.css';

/** File input in our own look and language. The real input covers it, so clicking and dropping both work. */
export default function FileField({ hint, onChange, ...props }: Omit<ComponentProps<'input'>, 'type'> & { hint: string }) {
    const [names, setNames] = useState<string[]>([]);
    return <span className="file-field">
        <FileUp size={22} aria-hidden="true" />
        <span aria-hidden="true"><strong>{names.length > 1 ? `${names.length} dosya seçildi` : names[0] ?? 'Dosya seçin veya buraya bırakın'}</strong>{hint}</span>
        <input {...props} type="file" onChange={event => {
            setNames(Array.from(event.target.files ?? [], file => file.name));
            onChange?.(event);
        }} />
    </span>;
}
