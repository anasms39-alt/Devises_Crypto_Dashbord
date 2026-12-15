import { escapeHtml, formatNumber } from './format.js';

/**
 * Affiche un graphique aire/courbe interactif en SVG pur avec infobulle au survol.
 */
export function renderAreaChart(container, points, options = {}) {
  if (!container) return;
  const {
    valueKey = 'value',
    labelKey = 'label',
    unitLabel = '',
    decimals = 2,
    height = 250,
  } = options;

  if (!Array.isArray(points) || points.length === 0) {
    container.innerHTML = `<div class="chart-empty">Aucune donnée historique disponible.</div>`;
    return;
  }

  const width = 820;
  const pad = { top: 14, right: 16, bottom: 28, left: 72 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const values = points.map((p) => Number(p[valueKey])).filter((v) => Number.isFinite(v));
  if (values.length === 0) {
    container.innerHTML = `<div class="chart-empty">Aucune donnée historique valide.</div>`;
    return;
  }

  let minVal = Math.min(...values);
  let maxVal = Math.max(...values);
  if (minVal === maxVal) {
    minVal *= 0.99;
    maxVal *= 1.01;
  } else {
    const margin = (maxVal - minVal) * 0.08;
    minVal -= margin;
    maxVal += margin;
  }

  const coords = points.map((pt, idx) => {
    const x =
      points.length === 1
        ? pad.left + plotW / 2
        : pad.left + (idx / (points.length - 1)) * plotW;
    const val = Number(pt[valueKey]);
    const ratio = (val - minVal) / (maxVal - minVal || 1);
    const y = pad.top + plotH - ratio * plotH;
    return {
      x,
      y,
      val,
      label: String(pt[labelKey] ?? ''),
    };
  });

  const linePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(2)},${c.y.toFixed(2)}`)
    .join(' ');
  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(2)},${(pad.top + plotH).toFixed(2)} L${coords[0].x.toFixed(2)},${(pad.top + plotH).toFixed(2)} Z`;

  // Grille horizontale (4 niveaux)
  const gridLines = [];
  for (let i = 0; i <= 3; i++) {
    const t = i / 3;
    const y = pad.top + t * plotH;
    const val = maxVal - t * (maxVal - minVal);
    gridLines.push(`
      <line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${width - pad.right}" y2="${y.toFixed(1)}"
        stroke="rgba(165, 229, 217, 0.16)" stroke-dasharray="3 3" />
      <text x="${pad.left - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end"
        fill="var(--text-secondary)" font-size="11">${escapeHtml(formatNumber(val, decimals))}</text>
    `);
  }

  // Étiquettes axe X (max 5 repères)
  const xTickIndices =
    coords.length <= 5
      ? coords.map((_, i) => i)
      : [0, 0.25, 0.5, 0.75, 1].map((r) => Math.round(r * (coords.length - 1)));
  const uniqueXIndices = [...new Set(xTickIndices)];
  const xLabels = uniqueXIndices
    .map((idx) => {
      const c = coords[idx];
      return `<text x="${c.x.toFixed(1)}" y="${height - 6}" text-anchor="middle"
        fill="var(--text-secondary)" font-size="11">${escapeHtml(c.label)}</text>`;
    })
    .join('');

  const gradId = `cfxGrad-${Math.random().toString(36).slice(2, 8)}`;

  container.innerHTML = `
    <div class="chart-wrap">
      <svg class="chart-svg" viewBox="0 0 ${width} ${height}" style="height: ${height}px;">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stop-color="#35B9B0" stop-opacity="0.42" />
            <stop offset="95%" stop-color="#35B9B0" stop-opacity="0.02" />
          </linearGradient>
        </defs>
        ${gridLines.join('')}
        ${xLabels}
        <path d="${areaPath}" fill="url(#${gradId})" />
        <path d="${linePath}" fill="none" stroke="#35B9B0" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" />
        <line class="hover-line" x1="0" y1="${pad.top}" x2="0" y2="${pad.top + plotH}"
          stroke="var(--accent)" stroke-width="1" stroke-dasharray="3 3" style="display:none;" />
        <circle class="hover-dot" cx="0" cy="0" r="5" fill="#35B9B0" stroke="var(--bg-surface)" stroke-width="2" style="display:none;" />
        <rect class="hover-overlay" x="${pad.left}" y="${pad.top}" width="${plotW}" height="${plotH}"
          fill="transparent" style="cursor: crosshair;" />
      </svg>
      <div class="chart-tooltip" style="display:none;"></div>
    </div>
  `;

  const wrap = container.querySelector('.chart-wrap');
  const svgEl = container.querySelector('.chart-svg');
  const overlay = container.querySelector('.hover-overlay');
  const hoverLine = container.querySelector('.hover-line');
  const hoverDot = container.querySelector('.hover-dot');
  const tooltip = container.querySelector('.chart-tooltip');

  const handleMove = (clientX) => {
    const rect = svgEl.getBoundingClientRect();
    if (!rect.width) return;
    const relX = ((clientX - rect.left) / rect.width) * width;
    let nearest = coords[0];
    let bestDist = Infinity;
    for (const c of coords) {
      const dist = Math.abs(c.x - relX);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = c;
      }
    }

    hoverLine.setAttribute('x1', nearest.x.toFixed(2));
    hoverLine.setAttribute('x2', nearest.x.toFixed(2));
    hoverLine.style.display = 'block';

    hoverDot.setAttribute('cx', nearest.x.toFixed(2));
    hoverDot.setAttribute('cy', nearest.y.toFixed(2));
    hoverDot.style.display = 'block';

    const leftPct = (nearest.x / width) * 100;
    const topPct = (nearest.y / height) * 100;
    tooltip.style.left = `${Math.max(12, Math.min(88, leftPct))}%`;
    tooltip.style.top = `${Math.max(18, topPct)}%`;
    tooltip.style.display = 'block';
    tooltip.innerHTML = `
      <div class="muted">${escapeHtml(nearest.label)}</div>
      <div style="font-weight:700;">${escapeHtml(formatNumber(nearest.val, decimals))}${unitLabel ? ` ${escapeHtml(unitLabel)}` : ''}</div>
    `;
  };

  overlay.addEventListener('mousemove', (e) => handleMove(e.clientX));
  overlay.addEventListener('touchmove', (e) => {
    if (e.touches[0]) handleMove(e.touches[0].clientX);
  }, { passive: true });
  wrap.addEventListener('mouseleave', () => {
    hoverLine.style.display = 'none';
    hoverDot.style.display = 'none';
    tooltip.style.display = 'none';
  });
}
