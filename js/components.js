/* ============================================================================
   COMPONENTS.JS — UTILITÁRIOS DE SEGURANÇA, FORMATAÇÃO, TOAST E GRÁFICO SVG
   ============================================================================ */
(function (global) {
  'use strict';

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeText(value) {
    return String(value ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  function formatNumber(val, decimals) {
    const n = Number(val);
    if (!Number.isFinite(n)) return '0';
    return n.toLocaleString('pt-BR', {
      minimumFractionDigits: decimals ?? 0,
      maximumFractionDigits: decimals ?? 0
    });
  }

  function formatDateBR(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '';
    const [y, m, d] = isoDate.split('-');
    return `${d}/${m}`;
  }

  function formatDateFullBR(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '';
    const [y, m, d] = isoDate.split('-');
    return `${d}/${m}/${y}`;
  }

  function showToast(message, options) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const opts = options || {};
    const el = document.createElement('div');
    el.className = `toast ${opts.type || ''}`;
    el.setAttribute('role', 'status');

    const text = document.createElement('span');
    text.textContent = message;
    el.appendChild(text);

    if (opts.actionLabel && typeof opts.onAction === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-cyan btn-sm';
      btn.textContent = opts.actionLabel;
      btn.addEventListener('click', () => {
        opts.onAction();
        el.remove();
      });
      el.appendChild(btn);
    }

    container.appendChild(el);
    const timeout = opts.duration || (opts.onAction ? 5500 : 3200);
    setTimeout(() => {
      if (el.parentNode) el.remove();
    }, timeout);
  }

  /**
   * Calcula média móvel de 7 dias e variação semanal real (kg/sem)
   */
  function analyzeWeightLog(log) {
    const sorted = [...log].sort((a, b) => a.date.localeCompare(b.date));
    if (!sorted.length) {
      return { sorted: [], maPoints: [], latest: null, ma7: null, weeklyRate: null };
    }
    const maPoints = sorted.map((entry, idx) => {
      const refTime = new Date(entry.date + 'T12:00:00').getTime();
      const windowEntries = sorted.slice(0, idx + 1).filter(other => {
        const diffDays = (refTime - new Date(other.date + 'T12:00:00').getTime()) / 86400000;
        return diffDays >= 0 && diffDays < 7;
      });
      const avg = windowEntries.reduce((s, e) => s + Number(e.weight), 0) / windowEntries.length;
      return { date: entry.date, weight: Number(entry.weight), ma: avg };
    });

    const latest = maPoints[maPoints.length - 1];
    let weeklyRate = null;
    if (maPoints.length >= 2) {
      const first = maPoints[0];
      const daysSpan = (new Date(latest.date + 'T12:00:00').getTime() - new Date(first.date + 'T12:00:00').getTime()) / 86400000;
      if (daysSpan >= 3) {
        // Prefere janela mais recente de ~14 a 28 dias se disponível
        const recent = maPoints.find(p => {
          const d = (new Date(latest.date + 'T12:00:00').getTime() - new Date(p.date + 'T12:00:00').getTime()) / 86400000;
          return d >= 7 && d <= 28;
        }) || first;
        const span = (new Date(latest.date + 'T12:00:00').getTime() - new Date(recent.date + 'T12:00:00').getTime()) / 86400000;
        if (span >= 3) {
          weeklyRate = ((latest.ma - recent.ma) / span) * 7;
        }
      }
    }

    return { sorted, maPoints, latest, ma7: latest.ma, weeklyRate };
  }

  /**
   * Renderiza gráfico SVG responsivo de tendência de peso (pontos diários + média móvel + linha de meta)
   */
  function renderWeightChartSVG(maPoints, targetWeight) {
    if (!maPoints.length) {
      return '<div class="text-xs text-muted" style="text-align:center; padding: 26px 12px;">Registre seu peso acima para visualizar o gráfico de evolução e média móvel de 7 dias.</div>';
    }

    const W = 680;
    const H = 220;
    const padL = 46;
    const padR = 18;
    const padT = 18;
    const padB = 30;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const values = maPoints.flatMap(p => [p.weight, p.ma]);
    if (Number.isFinite(targetWeight)) values.push(targetWeight);
    let minV = Math.min(...values);
    let maxV = Math.max(...values);
    if (maxV - minV < 1) {
      minV -= 1;
      maxV += 1;
    } else {
      const margin = (maxV - minV) * 0.14;
      minV -= margin;
      maxV += margin;
    }

    // Eixo X proporcional à data real (evita distorcer intervalos maiores entre pesagens)
    const times = maPoints.map(p => new Date(p.date + 'T12:00:00').getTime());
    const minT = Math.min(...times);
    const maxT = Math.max(...times);
    const xOf = (i) => {
      if (maPoints.length === 1 || maxT === minT) return padL + plotW / 2;
      return padL + ((times[i] - minT) / (maxT - minT)) * plotW;
    };
    const yOf = (v) => padT + ((maxV - v) / (maxV - minV)) * plotH;

    // Grid horizontal (4 linhas)
    let gridSvg = '';
    for (let i = 0; i <= 3; i++) {
      const v = minV + ((maxV - minV) * i) / 3;
      const y = yOf(v);
      gridSvg += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="rgba(148,163,184,0.16)" stroke-width="1" />`;
      gridSvg += `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" fill="#94a3b8" font-size="11" text-anchor="end">${v.toFixed(1).replace('.', ',')}</text>`;
    }

    // Linha tracejada da meta
    let targetSvg = '';
    if (Number.isFinite(targetWeight) && targetWeight >= minV && targetWeight <= maxV) {
      const ty = yOf(targetWeight);
      targetSvg = `
        <line x1="${padL}" y1="${ty.toFixed(1)}" x2="${W - padR}" y2="${ty.toFixed(1)}" stroke="#8b5cf6" stroke-width="1.5" stroke-dasharray="5 5" opacity="0.85" />
        <text x="${W - padR - 4}" y="${(ty - 5).toFixed(1)}" fill="#c4b5fd" font-size="11" font-weight="700" text-anchor="end">Meta ${formatNumber(targetWeight, 1)} kg</text>
      `;
    }

    // Área sob a média móvel
    const maPath = maPoints.map((p, i) => `${i === 0 ? 'M' : 'L'}${xOf(i).toFixed(1)},${yOf(p.ma).toFixed(1)}`).join(' ');
    const areaPath = maPoints.length > 1
      ? `${maPath} L${xOf(maPoints.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} L${xOf(0).toFixed(1)},${(padT + plotH).toFixed(1)} Z`
      : '';

    const dots = maPoints.map((p, i) => {
      const cx = xOf(i).toFixed(1);
      const cy = yOf(p.weight).toFixed(1);
      return `<circle cx="${cx}" cy="${cy}" r="3.5" fill="#22d3ee" stroke="#06070d" stroke-width="1.2"><title>${escapeHtml(formatDateFullBR(p.date))}: ${formatNumber(p.weight, 1)} kg (Média 7d: ${formatNumber(p.ma, 1)} kg)</title></circle>`;
    }).join('');

    // Labels X (máx 6 labels para não encavalar)
    const step = Math.max(1, Math.ceil(maPoints.length / 6));
    let xLabels = '';
    maPoints.forEach((p, i) => {
      if (i === 0 || i === maPoints.length - 1 || i % step === 0) {
        xLabels += `<text x="${xOf(i).toFixed(1)}" y="${H - 8}" fill="#94a3b8" font-size="11" text-anchor="middle">${escapeHtml(formatDateBR(p.date))}</text>`;
      }
    });

    return `
      <svg class="weight-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de tendência de peso corporal">
        <defs>
          <linearGradient id="weightAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#10b981" stop-opacity="0.28" />
            <stop offset="100%" stop-color="#10b981" stop-opacity="0" />
          </linearGradient>
        </defs>
        ${gridSvg}
        ${targetSvg}
        ${areaPath ? `<path d="${areaPath}" fill="url(#weightAreaGrad)" />` : ''}
        <path d="${maPath}" fill="none" stroke="#10b981" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
        ${dots}
        ${xLabels}
      </svg>
    `;
  }

  global.PROTOCOLO_UI = {
    escapeHtml,
    normalizeText,
    formatNumber,
    formatDateBR,
    formatDateFullBR,
    showToast,
    analyzeWeightLog,
    renderWeightChartSVG
  };
})(window);
