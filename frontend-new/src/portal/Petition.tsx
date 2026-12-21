import { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { client } from './model';

export default function Petition({ id }: { id: string }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let link: string | undefined;
    setFailed(false);
    client.get<Blob>('/' + id + '/petition', { responseType: 'blob', signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        link = URL.createObjectURL(data);
        setUrl(link);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => {
      controller.abort();
      if (link) URL.revokeObjectURL(link);
    };
  }, [id, attempt]);
  if (failed) return <button onClick={() => retry(attempt + 1)}>Dilekçe hazırlanamadı. Tekrar dene</button>;
  if (!url) return <span role="status">Dilekçe hazırlanıyor…</span>;
  return <a className="pf-petition" href={url} download="Staj_Dilekcesi.docx">
    <FileText size={16} aria-hidden /> Dilekçe taslağını indir (Word)
  </a>;
}
