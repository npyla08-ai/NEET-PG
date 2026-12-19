import type { CatalogSource } from '../services/catalogApi';
import { useLanguage } from '../features/i18n/translationContext';

type Props = { source: CatalogSource; loading: boolean; error: string | null; retry: () => void };

export function CatalogConnection({ source, loading, error, retry }: Props) {
  const { t } = useLanguage();

  // Hide the technical SQLite status banner during normal online operation.
  if (!loading && source === 'api') {
    return null;
  }

  return (
    <div className="notice connection" role="status" aria-live="polite">
      <div>
        <strong>{loading ? t('Connecting to catalog…') : t('Offline catalog active')}</strong>
        <div>{loading ? t('Checking the local API.') : error ? t(error) : t('Using the bundled Anatomy inventory.')}</div>
      </div>
      {!loading && source === 'offline' && (
        <button type="button" className="secondary-action" onClick={retry}>
          {t('Retry connection')}
        </button>
      )}
    </div>
  );
}
