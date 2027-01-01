import Select from '../components/Select';
import { useEffect, useState } from 'react';
import { API_URL } from '../services/config';

export function useSampleDocuments() {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    void fetch(API_URL + '/demo/features', { signal: abort.signal })
      .then(async (response) => {
        if (response.ok) setAvailable((await response.json()).sampleDocuments === true);
      })
      .catch(() => {});
    return () => abort.abort();
  }, []);
  return available;
}

export async function sampleFile(name: string) {
  const response = await fetch(API_URL + '/demo/samples/' + encodeURIComponent(name));
  if (!response.ok) throw new Error('Örnek belge alınamadı. Bağlantınızı kontrol edip tekrar deneyin.');
  const data = await response.blob();
  return new File([data], name, { type: data.type });
}

export type Sample = { name: string; label: string };

export function SampleDocuments({
  samples,
  useFile,
  disabled,
  onError,
}: {
  samples: Sample[];
  useFile: (file: File) => void | Promise<void>;
  disabled?: boolean;
  onError: (error: Error) => void;
}) {
  const [selected, select] = useState('');
  const [loading, setLoading] = useState(false);
  const upload = async (name: string) => {
    setLoading(true);
    try {
      await useFile(await sampleFile(name));
    } catch (error) {
      onError(error instanceof Error ? error : new Error('Örnek belge alınamadı.'));
    } finally {
      setLoading(false);
    }
  };
  if (samples.length === 1) {
    return (
      <button type="button" disabled={disabled || loading} onClick={() => void upload(samples[0].name)}>
        {loading ? 'Açılıyor…' : 'Örnek belge kullan'}
      </button>
    );
  }
  return (
    <div className="pf-samples">
      <Select
        aria-label="Örnek belge seçin"
        value={selected}
        onChange={(e) => select(e.target.value)}
        disabled={disabled || loading}
      >
        <option value="">Örnek belge seçin</option>
        {samples.map(({ label, name }) => (
          <option key={name} value={name}>
            {label}
          </option>
        ))}
      </Select>
      <button type="button" disabled={!selected || disabled || loading} onClick={() => void upload(selected)}>
        {loading ? 'Açılıyor…' : 'Örneği kullan'}
      </button>
    </div>
  );
}

export const formSamples = [{ name: 'basvuru.pdf', label: 'Staj başvuru formu' }];
export const transcriptSamples = [
  { name: 'transkript.pdf', label: 'Yeterli AKTS' },
  { name: 'transkript-dusuk.pdf', label: 'Yetersiz AKTS ve başarısız ders' },
];
