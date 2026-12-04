import { AlertTriangle, Clock, Database, RefreshCw } from 'lucide-react';
import { formatDateTime } from '../utils/format';

export function LoadingState({ message = 'Chargement des données du marché...' }) {
  return (
    <div className="theme-surface rounded-2xl p-8 flex flex-col items-center justify-center gap-3 text-center">
      <RefreshCw className="w-7 h-7 animate-spin" style={{ color: 'var(--accent)' }} />
      <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
        {message}
      </p>
    </div>
  );
}

export function ErrorState({ message, onRetry, title = 'Erreur de récupération des données' }) {
  return (
    <div
      className="theme-surface rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      style={{ borderColor: 'var(--negative)' }}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--negative)' }} />
        <div>
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {message}
          </p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2 shrink-0 cursor-pointer transition-opacity hover:opacity-90"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-contrast)',
          }}
        >
          <RefreshCw className="w-4 h-4" />
          Réessayer
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title = 'Aucun résultat', description = 'Essayez de modifier vos filtres.' }) {
  return (
    <div className="theme-surface rounded-2xl p-8 text-center">
      <p className="text-base font-semibold">{title}</p>
      <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
        {description}
      </p>
    </div>
  );
}

export function WarningBanner({ message }) {
  if (!message) return null;
  return (
    <div
      className="rounded-xl px-4 py-3 text-xs sm:text-sm flex items-center gap-2.5"
      style={{
        backgroundColor: 'rgba(242, 140, 130, 0.14)',
        border: '1px solid var(--negative)',
        color: 'var(--text-primary)',
      }}
    >
      <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: 'var(--negative)' }} />
      <span>{message}</span>
    </div>
  );
}

export function SourceBadge({ source, updatedAt, isStale = false }) {
  return (
    <div
      className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs"
      style={{ color: 'var(--text-secondary)' }}
    >
      {source && (
        <span className="inline-flex items-center gap-1.5">
          <Database className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          <span>Source : {source}</span>
        </span>
      )}
      {updatedAt && (
        <span className="inline-flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          <span>
            Mise à jour : {formatDateTime(updatedAt)}
            {isStale ? ' (données en cache)' : ''}
          </span>
        </span>
      )}
    </div>
  );
}
