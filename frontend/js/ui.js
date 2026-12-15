import { escapeHtml, formatDateTime, formatNumber } from './format.js';
import { icons } from './icons.js';

export function loadingHtml(message = 'Chargement des données du marché...') {
  return `
    <div class="card state-loading">
      <span class="spin" style="color: var(--accent); display: inline-flex;">${icons.refresh(26)}</span>
      <p class="muted" style="font-size: 14px; font-weight: 500;">${escapeHtml(message)}</p>
    </div>
  `;
}

export function errorHtml(message, { title = 'Erreur de récupération des données', retryId = '' } = {}) {
  return `
    <div class="card state-error">
      <div class="state-error-body">
        <span style="color: var(--negative); display: inline-flex; margin-top: 2px;">${icons.alertTriangle(20)}</span>
        <div>
          <h3 style="font-size: 14px; font-weight: 600;">${escapeHtml(title)}</h3>
          <p class="muted" style="font-size: 14px; margin-top: 2px;">${escapeHtml(message)}</p>
        </div>
      </div>
      ${
        retryId
          ? `<button type="button" id="${escapeHtml(retryId)}" class="btn-primary">${icons.refresh(16)} Réessayer</button>`
          : ''
      }
    </div>
  `;
}

export function emptyHtml(title = 'Aucun résultat', description = 'Essayez de modifier vos filtres.') {
  return `
    <div class="card" style="padding: 32px; text-align: center;">
      <p style="font-size: 16px; font-weight: 600;">${escapeHtml(title)}</p>
      <p class="muted" style="font-size: 14px; margin-top: 4px;">${escapeHtml(description)}</p>
    </div>
  `;
}

export function warningHtml(message) {
  if (!message) return '';
  return `
    <div class="warning-banner">
      <span style="color: var(--negative); display: inline-flex; flex-shrink: 0;">${icons.alertTriangle(16)}</span>
      <span>${escapeHtml(message)}</span>
    </div>
  `;
}

export function sourceBadgeHtml({ source, updatedAt, isStale = false }) {
  return `
    <div class="source-badge">
      ${
        source
          ? `<span class="source-item"><span style="color: var(--accent); display: inline-flex;">${icons.database(14)}</span><span>Source : ${escapeHtml(source)}</span></span>`
          : ''
      }
      ${
        updatedAt
          ? `<span class="source-item"><span style="color: var(--accent); display: inline-flex;">${icons.clock(14)}</span><span>Mise à jour : ${escapeHtml(formatDateTime(updatedAt))}${isStale ? ' (données en cache)' : ''}</span></span>`
          : ''
      }
    </div>
  `;
}

/**
 * Badge affiché quand CoinGecko ne gère pas nativement la devise demandée
 * (ex. MAD) et que les prix ont été convertis depuis une autre devise.
 */
export function conversionBadgeHtml({ convertedFrom, rate, source } = {}) {
  if (!convertedFrom) return '';
  const rateText = Number.isFinite(Number(rate)) ? formatNumber(rate, 6) : '—';
  const tooltip = `Taux appliqué : 1 ${convertedFrom} = ${rateText}${source ? ` (${source})` : ''}`;
  return `
    <span class="conversion-badge" title="${escapeHtml(tooltip)}" role="note">
      ${icons.refresh(12)}
      Prix convertis depuis ${escapeHtml(convertedFrom)}
    </span>
  `;
}
