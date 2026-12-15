export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatNumber(value, decimals = 2) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  const num = Number(value);
  let maxFrac = decimals;
  if (Math.abs(num) > 0 && Math.abs(num) < 0.01) {
    maxFrac = 6;
  } else if (Math.abs(num) > 0 && Math.abs(num) < 1) {
    maxFrac = Math.max(decimals, 4);
  }
  return new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: Math.min(decimals, maxFrac),
    maximumFractionDigits: maxFrac,
  }).format(num);
}

export function formatCurrency(value, currency = 'USD', decimals = 2) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  const num = Number(value);
  let maxFrac = decimals;
  if (Math.abs(num) > 0 && Math.abs(num) < 0.01) {
    maxFrac = 6;
  } else if (Math.abs(num) > 0 && Math.abs(num) < 1) {
    maxFrac = Math.max(decimals, 4);
  }
  try {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: currency.toUpperCase(),
      minimumFractionDigits: Math.min(decimals, maxFrac),
      maximumFractionDigits: maxFrac,
    }).format(num);
  } catch {
    return `${formatNumber(num, maxFrac)} ${currency.toUpperCase()}`;
  }
}

export function formatCompactCurrency(value, currency = 'USD') {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  try {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: currency.toUpperCase(),
      notation: 'compact',
      maximumFractionDigits: 2,
    }).format(Number(value));
  } catch {
    return `${formatNumber(value, 2)} ${currency.toUpperCase()}`;
  }
}

export function formatPercent(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—';
  }
  const num = Number(value);
  const sign = num > 0 ? '+' : '';
  return `${sign}${num.toFixed(2)}%`;
}

export function formatDateTime(isoString) {
  if (!isoString) return '—';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return String(isoString);
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(dt);
}
