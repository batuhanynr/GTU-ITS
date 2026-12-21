import { useEffect, useId, useRef, useState } from 'react';
import { ScrollText, X } from 'lucide-react';
import { API_URL } from '../services/config';
import authService from '../services/authService';
import './ReleaseNotes.css';

type Release = { title: string; groups: { title: string; items: string[] }[] };

function releasesFromMarkdown(markdown: string) {
  const releases: Release[] = [];
  for (const line of markdown.split(/\r?\n/)) {
    const release = releases.at(-1);
    if (line.startsWith('## ')) releases.push({ title: line.slice(3), groups: [] });
    else if (line.startsWith('### ')) release?.groups.push({ title: line.slice(4), items: [] });
    else if (line.startsWith('- ')) release?.groups.at(-1)?.items.push(line.slice(2));
  }
  return releases.filter(release => release.groups.length > 0);
}

export function useEnvironment() {
  const [value, setValue] = useState<'production' | 'staging' | 'local'>();
  useEffect(() => {
    const controller = new AbortController();
    void fetch(API_URL + '/environment', { signal: controller.signal })
      .then(async (response) => {
        if (response.ok) setValue((await response.json()).environment);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  return value;
}

export default function ReleaseNotes({
  environment,
  staff = false,
}: {
  environment: ReturnType<typeof useEnvironment>;
  staff?: boolean;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const request = useRef<AbortController>(undefined);
  const [releases, setReleases] = useState<Release[]>();
  const [error, setError] = useState(false);
  useEffect(() => () => request.current?.abort(), []);
  if (!environment || (environment !== 'staging' && !staff)) return null;

  const loadNotes = async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setError(false);
    const token = staff ? authService.getToken() : null;
    try {
      const response = await fetch(API_URL + '/changelog', {
        signal: controller.signal,
        headers: token ? { Authorization: 'Bearer ' + token } : undefined,
      });
      if (!response.ok) throw new Error('Sürüm notları açılamadı.');
      const entries = releasesFromMarkdown(await response.text());
      if (!entries.length) throw new Error('Sürüm notları bulunamadı.');
      if (!controller.signal.aborted) setReleases(entries);
    } catch {
      if (!controller.signal.aborted) setError(true);
    }
  };

  return (
    <div className="release-tools">
      {environment === 'staging' && <span className="release-environment">Staging</span>}
      <button
        type="button"
        className="release-trigger"
        aria-haspopup="dialog"
        ref={trigger}
        onClick={() => {
          setReleases(undefined);
          dialog.current?.showModal();
          void loadNotes();
        }}
      >
        <ScrollText size={16} aria-hidden="true" />
        Sürüm notları
      </button>
      <dialog
        ref={dialog}
        className="release-dialog"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onClose={() => {
          request.current?.abort();
          trigger.current?.focus();
        }}
      >
        <header className="release-dialog-header">
          <div>
            <h2 id={titleId}>Sürüm notları</h2>
            <p id={descriptionId}>En yeni sürümden geçmişe</p>
          </div>
          <button type="button" aria-label="Sürüm notlarını kapat" onClick={() => dialog.current?.close()}>
            <X size={22} aria-hidden="true" />
          </button>
        </header>
        <div className="release-history">
          {error && (
            <div className="release-error">
              <p role="alert">Sürüm notları yüklenemedi.</p>
              <button type="button" onClick={() => void loadNotes()}>
                Tekrar dene
              </button>
            </div>
          )}
          {!error && !releases && <p role="status">Sürüm notları yükleniyor…</p>}
          {releases?.map((release) => (
            <article key={release.title} className="release-version">
              <h3>{release.title}</h3>
              {release.groups.map((group) => (
                <section key={group.title}>
                  <h4>{group.title}</h4>
                  <ul>
                    {group.items.map((item, index) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ul>
                </section>
              ))}
            </article>
          ))}
        </div>
      </dialog>
    </div>
  );
}
