/* ============================================================================
   APP.JS — LÓGICA PRINCIPAL DO SPA (SEM CDN, SEM ONCLICK INLINE)
   ============================================================================ */
(function () {
  'use strict';

  const D = window.PROTOCOLO_DATA;
  const S = window.PROTOCOLO_STORAGE;
  const UI = window.PROTOCOLO_UI;
  const { escapeHtml, normalizeText, formatNumber, formatDateBR, formatDateFullBR, showToast } = UI;

  const boot = S.loadState();
  let state = boot.state;
  let lastCalcWaterL = 3.84;
  let lastTargetKcal = 3045;
  let lastTargetProt = 168;
  let lastTargetCarb = 431;
  let lastTargetFat = 72;

  // Persistência imediata (evita writes redundantes durante o boot)
  let isBooting = true;
  function persist() {
    if (!isBooting) S.saveState(state);
  }

  // =========================================================================
  // 1. NAVEGAÇÃO, HASH ROUTING E DRAWER ACESSÍVEL
  // =========================================================================
  function navigateTo(viewId, opts) {
    const safeView = D.VALID_VIEWS.includes(viewId) ? viewId : 'dashboard';
    state.activeView = safeView;

    document.querySelectorAll('.app-view').forEach(el => el.classList.add('hidden'));
    const target = document.getElementById('view-' + safeView);
    if (target) target.classList.remove('hidden');

    document.querySelectorAll('.main-nav-btn').forEach(btn => {
      const isActive = btn.dataset.nav === safeView;
      btn.classList.toggle('active', isActive);
      if (isActive) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    document.querySelectorAll('.drawer-nav-btn').forEach(btn => {
      const isActive = btn.dataset.nav === safeView;
      btn.classList.toggle('active', isActive);
      if (isActive) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    const options = opts || {};
    if (!options.skipHash && location.hash !== '#' + safeView) {
      history.pushState(null, '', '#' + safeView);
    }

    persist();
    if (!options.skipScroll) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function isDrawerOpen() {
    return document.getElementById('specialist-drawer').classList.contains('open');
  }

  let lastFocusBeforeDrawer = null;

  function getDrawerFocusable() {
    const drawer = document.getElementById('specialist-drawer');
    if (!drawer) return [];
    return Array.from(drawer.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
      .filter(el => el.offsetParent !== null);
  }

  function toggleDrawer(open) {
    const overlay = document.getElementById('drawer-overlay');
    const drawer = document.getElementById('specialist-drawer');
    const openBtn = document.getElementById('open-drawer-btn');

    if (open) {
      if (!isDrawerOpen()) lastFocusBeforeDrawer = document.activeElement;
      overlay.classList.remove('hidden');
      drawer.setAttribute('aria-hidden', 'false');
      overlay.setAttribute('aria-hidden', 'false');
      openBtn.setAttribute('aria-expanded', 'true');
      document.body.classList.add('drawer-open');
      requestAnimationFrame(() => {
        overlay.classList.add('open');
        drawer.classList.add('open');
      });
      setTimeout(() => {
        const closeBtn = document.getElementById('close-drawer-btn');
        if (closeBtn) closeBtn.focus();
      }, 60);
    } else {
      overlay.classList.remove('open');
      drawer.classList.remove('open');
      drawer.setAttribute('aria-hidden', 'true');
      overlay.setAttribute('aria-hidden', 'true');
      openBtn.setAttribute('aria-expanded', 'false');
      document.body.classList.remove('drawer-open');
      if (lastFocusBeforeDrawer && typeof lastFocusBeforeDrawer.focus === 'function') {
        lastFocusBeforeDrawer.focus();
      }
      lastFocusBeforeDrawer = null;
      setTimeout(() => {
        if (!drawer.classList.contains('open')) overlay.classList.add('hidden');
      }, 260);
    }
  }

  // =========================================================================
  // 2. HEADER & ADERÊNCIA DIÁRIA / STREAK
  // =========================================================================
  function updateHeaderSubtitle() {
    const goalLabels = {
      bulking: `Meta ${formatNumber(state.bioTargetWeight, 0)}kg Limpo`,
      cutting: `Definição → ${formatNumber(state.bioTargetWeight, 0)}kg`,
      maintenance: `Manutenção ${formatNumber(state.bioWeight, 0)}kg`
    };
    const sub = document.getElementById('header-subtitle');
    sub.textContent = `Protocolo Científico | ${goalLabels[state.bioGoal]} (${formatNumber(state.bioAge, 0)}a • ${formatNumber(state.bioWeight, 1)}kg • ${formatNumber(state.bioHeight / 100, 2)}m)`;
  }

  function renderDailyAdherence() {
    const today = new Date();
    const todayMeta = D.WEEKLY_MAP.find(w => w.dayIdx === today.getDay());
    const dayLabel = todayMeta ? todayMeta.name : 'Hoje';
    const snap = S.computeDailySnapshot(state);
    const { streak } = S.getStreak(state);

    document.getElementById('today-banner-title').textContent = `${dayLabel} — ${formatDateFullBR(S.todayKey(today))}`;
    document.getElementById('streak-badge').textContent = `${streak} ${streak === 1 ? 'dia seguido' : 'dias seguidos'}`;
    document.getElementById('adherence-pct-badge').textContent = `${snap.pct}% aderência`;
    document.getElementById('adherence-bar').style.width = `${snap.pct}%`;

    const subText = todayMeta
      ? (todayMeta.workoutKey
          ? `Hoje: Treino ${todayMeta.workoutKey}${todayMeta.runDay ? ' + Corrida Z2' : ''} • ${todayMeta.goal}`
          : (todayMeta.runDay ? `Hoje: ${todayMeta.morning}` : `Hoje: ${todayMeta.goal}`))
      : 'Hoje: Recuperação e supercompensação.';
    document.getElementById('today-banner-sub').textContent = subText;

    const todayBtn = document.getElementById('open-today-workout-btn');
    if (todayMeta && todayMeta.workoutKey) {
      todayBtn.textContent = `Abrir Treino ${todayMeta.workoutKey}`;
      todayBtn.dataset.todayWorkout = todayMeta.workoutKey;
    } else {
      todayBtn.textContent = 'Ver Fichas de Treino';
      todayBtn.dataset.todayWorkout = state.activeWorkout;
    }

    const pillars = [
      {
        action: 'open-water',
        title: 'Hidratação',
        meta: `${snap.waterPct}%`,
        done: snap.waterPct >= 100
      },
      {
        action: 'toggle-creatine',
        title: 'Creatina 5g',
        meta: state.creatineDone ? 'Tomada' : 'Marcar',
        done: state.creatineDone
      },
      {
        action: 'open-diet',
        title: 'Refeições',
        meta: `${snap.mealsCount}/${snap.mealsTotal}`,
        done: snap.mealsTotal > 0 && snap.mealsCount >= snap.mealsTotal
      }
    ];

    if (todayMeta && todayMeta.workoutKey) {
      pillars.push({
        action: 'open-workout',
        title: `Treino ${todayMeta.workoutKey}`,
        meta: snap.workoutDone ? 'Concluído' : 'Abrir',
        done: snap.workoutDone
      });
    }
    if (todayMeta && todayMeta.runDay) {
      pillars.push({
        action: 'toggle-run',
        title: 'Corrida Z2',
        meta: state.runDone ? 'Feita' : 'Marcar',
        done: state.runDone
      });
    }
    if (todayMeta && !todayMeta.workoutKey && !todayMeta.runDay) {
      pillars.push({
        action: 'rest',
        title: 'Descanso',
        meta: 'Recuperação',
        done: true
      });
    }

    document.getElementById('daily-pillars').innerHTML = pillars.map(p => `
      <button type="button" class="pillar-btn ${p.done ? 'done' : ''}" data-pillar="${p.action}">
        <span class="text-xs font-bold ${p.done ? 'text-emerald' : 'text-white'}">${escapeHtml(p.title)}</span>
        <span class="badge ${p.done ? 'badge-emerald' : 'badge-slate'} tabular-nums">${escapeHtml(p.meta)}</span>
      </button>
    `).join('');
  }

  // Verifica a virada do dia também com o app aberto (PWA em segundo plano/24h)
  function ensureCurrentDay() {
    if (isBooting) return false;
    const today = S.todayKey();
    if (!state.lastDate || state.lastDate === today) return false;
    S.checkDailyReset(state);
    renderH2O();
    setDietScenario(state.dietScenario);
    selectWorkout(state.activeWorkout);
    renderDailyAdherence();
    persist();
    showToast('Novo dia iniciado! Checklist diário zerado (histórico preservado).', { type: 'success' });
    return true;
  }

  // =========================================================================
  // 3. RASTREADOR DE HIDRATAÇÃO (H2O)
  // =========================================================================
  function setBottleCount(val) {
    const n = Math.max(1, Math.min(20, parseInt(val, 10) || 8));
    state.bottleCount = n;
    state.bottlesDone = state.bottlesDone.filter(idx => idx < n);
    renderH2O();
    renderDailyAdherence();
    persist();
  }

  function setBottleVolume(val) {
    const v = parseInt(val, 10);
    state.bottleVol = [300, 500, 600, 750, 1000].includes(v) ? v : 500;
    renderH2O();
    renderDailyAdherence();
    persist();
  }

  function toggleBottle(idx) {
    if (state.bottlesDone.includes(idx)) {
      state.bottlesDone = state.bottlesDone.filter(i => i !== idx);
    } else {
      state.bottlesDone.push(idx);
    }
    renderH2O();
    renderDailyAdherence();
    persist();
  }

  function resetBottles() {
    if (!state.bottlesDone.length) return;
    const prev = [...state.bottlesDone];
    state.bottlesDone = [];
    renderH2O();
    renderDailyAdherence();
    persist();
    showToast('Garrafas resetadas.', {
      actionLabel: 'Desfazer',
      onAction: () => {
        state.bottlesDone = prev;
        renderH2O();
        renderDailyAdherence();
        persist();
      }
    });
  }

  function renderH2O() {
    document.getElementById('h2o-count-input').value = state.bottleCount;
    document.getElementById('h2o-vol-select').value = String(state.bottleVol);

    const consumedL = (state.bottlesDone.length * state.bottleVol) / 1000;
    const goalL = (state.bottleCount * state.bottleVol) / 1000;
    const pct = goalL > 0 ? Math.min(100, Math.round((consumedL / goalL) * 100)) : 0;

    const fullLabel = `${formatNumber(consumedL, 1)} / ${formatNumber(goalL, 1)} L`;
    const compactLabel = `${formatNumber(consumedL, 1)}/${formatNumber(goalL, 1)} L`;
    document.getElementById('h2o-progress-text').textContent = fullLabel;
    document.getElementById('h2o-progress-pct').textContent = `${pct}%`;
    document.getElementById('h2o-progress-bar').style.width = `${pct}%`;
    document.getElementById('header-water-badge').textContent = compactLabel;
    document.getElementById('dash-water-live').textContent = fullLabel;

    let html = '';
    for (let i = 0; i < state.bottleCount; i++) {
      const isDone = state.bottlesDone.includes(i);
      html += `
        <button type="button" class="bottle-btn ${isDone ? 'done' : ''}" data-bottle="${i}" aria-pressed="${isDone}" aria-label="Garrafa ${i + 1} de ${state.bottleVol} ml">
          <svg class="svg-md" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 3h6m-5 0v2.5L7.5 8.5A2 2 0 007 9.8V19a2 2 0 002 2h6a2 2 0 002-2V9.8a2 2 0 00-.5-1.3L14 5.5V3" />
          </svg>
          <span class="text-xs font-bold">${i + 1}</span>
        </button>
      `;
    }
    document.getElementById('h2o-bottles-grid').innerHTML = html;
    document.getElementById('h2o-congrats').classList.toggle('hidden', !(state.bottlesDone.length >= state.bottleCount && state.bottleCount > 0));
  }

  // =========================================================================
  // 4. LOGÍSTICA ADAPTÁVEL + CRONÔMETRO DA JANELA (TIMESTAMP REAL)
  // =========================================================================
  let windowEndTime = null;
  let windowStartTime = null;
  let windowTickId = null;

  function renderLogistics() {
    const mode = D.LOGISTICS_MODES[state.suppMode] || D.LOGISTICS_MODES.lunch;
    document.getElementById('logistics-title').textContent = mode.title;
    document.getElementById('logistics-subtitle').textContent = mode.subtitle;
    document.getElementById('logistics-badge').textContent = mode.badge;

    let currentIdx = -1;
    if (windowStartTime !== null && windowEndTime !== null) {
      const elapsedMin = (Date.now() - windowStartTime) / 60000;
      let acc = 0;
      for (let i = 0; i < mode.segments.length; i++) {
        acc += mode.segments[i].minutes;
        if (elapsedMin < acc) {
          currentIdx = i;
          break;
        }
      }
    }

    document.getElementById('logistics-bar').innerHTML = mode.segments.map((seg, i) => {
      const width = ((seg.minutes / mode.totalMin) * 100).toFixed(2);
      const stateCls = currentIdx === -1 ? '' : (i === currentIdx ? 'current' : 'dim');
      const shortTxt = seg.minutes >= 40 ? `${seg.minutes}m Musculação` : `${seg.minutes}m`;
      const tip = seg.label + ': ' + seg.title + (seg.desc ? ' — ' + seg.desc : '') + ' (' + seg.minutes + ' min)';
      return `<div class="timeline-seg ${seg.cls} ${stateCls}" style="width:${width}%" title="${escapeHtml(tip)}">${escapeHtml(shortTxt)}</div>`;
    }).join('');

    document.getElementById('logistics-grid').innerHTML = mode.segments.map((seg, i) => {
      const colorCls = seg.boxCls === 'emerald' ? 'text-emerald' : seg.boxCls === 'cyan' ? 'text-cyan' : seg.boxCls === 'violet' ? 'text-violet' : 'text-muted';
      const activeBorder = i === currentIdx ? 'style="border-color:#fff;"' : '';
      return `
        <div class="inset-box ${seg.boxCls}" ${activeBorder}>
          <span class="text-xs font-semibold ${colorCls}">${escapeHtml(seg.label)} (${seg.minutes}m)</span>
          <p class="text-xs text-white font-semibold" style="margin-top:2px;">${escapeHtml(seg.title)}</p>
          ${seg.desc ? `<p class="text-xs text-muted" style="margin-top:2px;">${escapeHtml(seg.desc)}</p>` : ''}
        </div>
      `;
    }).join('');
  }

  function formatMMSS(totalSec) {
    const s = Math.max(0, Math.ceil(totalSec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function updateWindowCountdown() {
    const mode = D.LOGISTICS_MODES[state.suppMode] || D.LOGISTICS_MODES.lunch;
    const statusLabel = document.getElementById('window-status-label');
    const statusTime = document.getElementById('window-status-time');
    const toggleBtn = document.getElementById('window-toggle-btn');
    const stopBtn = document.getElementById('window-stop-btn');

    if (!windowEndTime || !windowStartTime) {
      statusLabel.textContent = 'Cronômetro da Janela';
      statusTime.textContent = `Pronto (${mode.totalMin} min)`;
      toggleBtn.textContent = 'Iniciar Janela';
      toggleBtn.disabled = false;
      stopBtn.classList.add('hidden');
      renderLogistics();
      return;
    }

    const now = Date.now();
    const remainingSec = (windowEndTime - now) / 1000;
    if (remainingSec <= 0) {
      stopWindowCountdown();
      statusLabel.textContent = 'Janela Finalizada!';
      statusTime.textContent = 'Retorno concluído';
      playGentleBeep();
      triggerVibrate([180, 90, 180]);
      showToast('Janela concluída!', { type: 'success' });
      return;
    }

    const elapsedMin = (now - windowStartTime) / 60000;
    let acc = 0;
    let stage = mode.segments[0];
    let stageRemainSec = 0;
    for (const seg of mode.segments) {
      acc += seg.minutes;
      if (elapsedMin < acc) {
        stage = seg;
        stageRemainSec = (acc - elapsedMin) * 60;
        break;
      }
    }

    statusLabel.textContent = `Etapa: ${stage.title}`;
    statusTime.textContent = `${formatMMSS(stageRemainSec)} na etapa • ${formatMMSS(remainingSec)} total`;
    toggleBtn.textContent = 'Em andamento';
    toggleBtn.disabled = true;
    stopBtn.classList.remove('hidden');
    renderLogistics();
  }

  function startWindowCountdown() {
    unlockAudio();
    const mode = D.LOGISTICS_MODES[state.suppMode] || D.LOGISTICS_MODES.lunch;
    if (windowEndTime) return;
    windowStartTime = Date.now();
    windowEndTime = windowStartTime + mode.totalMin * 60000;
    updateWindowCountdown();
    windowTickId = setInterval(updateWindowCountdown, 1000);
    showToast(`Janela iniciada (${mode.totalMin} min).`, { type: 'success' });
  }

  function stopWindowCountdown() {
    clearInterval(windowTickId);
    windowTickId = null;
    windowStartTime = null;
    windowEndTime = null;
    updateWindowCountdown();
  }

  // =========================================================================
  // 5. MAPA SEMANAL
  // =========================================================================
  function renderWeeklyMap() {
    const today = new Date().getDay();
    document.getElementById('weekly-map-body').innerHTML = D.WEEKLY_MAP.map(row => {
      const isToday = row.dayIdx === today;
      const lunchCell = row.workoutKey
        ? `<button type="button" class="text-left ${isToday ? 'text-emerald' : 'text-white'} font-semibold" data-open-workout="${escapeHtml(row.workoutKey)}" style="text-decoration:underline; text-decoration-color:rgba(52,211,153,0.45); text-underline-offset:3px;">${escapeHtml(row.lunch)}</button>`
        : `<span class="text-muted">${escapeHtml(row.lunch)}</span>`;
      return `
        <tr class="${isToday ? 'row-today' : ''}">
          <td class="font-bold ${isToday ? 'text-cyan' : 'text-white'} whitespace-nowrap">
            ${escapeHtml(row.name)} ${isToday ? '<span class="badge badge-cyan" style="margin-left:6px;">HOJE</span>' : ''}
          </td>
          <td class="text-secondary">${escapeHtml(row.morning)}</td>
          <td>${lunchCell}</td>
          <td class="text-muted">${escapeHtml(row.goal)}</td>
        </tr>
      `;
    }).join('');
  }

  // =========================================================================
  // 6. DIÁRIO DE PESO & GRÁFICO SVG
  // =========================================================================
  function renderWeightJournal() {
    const analysis = UI.analyzeWeightLog(state.weightLog);
    const statsGrid = document.getElementById('weight-stats-grid');
    const insightBox = document.getElementById('weight-insight-box');
    const chartWrap = document.getElementById('weight-chart-container');
    const recentList = document.getElementById('weight-recent-list');
    const useLatestBtn = document.getElementById('bio-use-latest-weight-btn');

    if (analysis.latest) {
      useLatestBtn.classList.remove('hidden');
      useLatestBtn.textContent = `Usar último peso (${formatNumber(analysis.latest.weight, 1)} kg)`;
    } else {
      useLatestBtn.classList.add('hidden');
    }

    const latestTxt = analysis.latest ? `${formatNumber(analysis.latest.weight, 1)} kg` : '—';
    const maTxt = analysis.ma7 !== null ? `${formatNumber(analysis.ma7, 1)} kg` : '—';
    const rateTxt = analysis.weeklyRate !== null
      ? `${analysis.weeklyRate >= 0 ? '+' : ''}${formatNumber(analysis.weeklyRate, 2)} kg/sem`
      : '—';
    const diffTarget = analysis.latest ? (state.bioTargetWeight - analysis.latest.weight) : (state.bioTargetWeight - state.bioWeight);
    const diffTxt = `${diffTarget >= 0 ? '+' : ''}${formatNumber(diffTarget, 1)} kg`;

    statsGrid.innerHTML = `
      <div class="inset-box"><span class="text-xs text-muted" style="display:block;">Último Peso</span><span class="text-base font-extrabold text-white tabular-nums">${latestTxt}</span></div>
      <div class="inset-box emerald"><span class="text-xs text-muted" style="display:block;">Média Móvel (7d)</span><span class="text-base font-extrabold text-emerald tabular-nums">${maTxt}</span></div>
      <div class="inset-box cyan"><span class="text-xs text-muted" style="display:block;">Ritmo Semanal</span><span class="text-base font-extrabold text-cyan tabular-nums">${rateTxt}</span></div>
      <div class="inset-box violet"><span class="text-xs text-muted" style="display:block;">Distância p/ Meta</span><span class="text-base font-extrabold text-violet tabular-nums">${diffTxt}</span></div>
    `;

    let insight = '<strong class="text-white">Dica de Precisão:</strong> pese-se 3x a 7x por semana em jejum após ir ao banheiro. Com pelo menos 4 dias registrados, o painel calcula sua tendência real e sugere ajustes calóricos.';
    insightBox.className = 'inset-box text-xs text-secondary';
    if (analysis.weeklyRate !== null) {
      const r = analysis.weeklyRate;
      if (state.bioGoal === 'bulking') {
        if (r >= 0.30 && r <= 0.50) {
          insight = `<strong class="text-emerald">No alvo de Bulking Limpo!</strong> Seu ritmo real (${rateTxt}) está dentro da faixa ideal (0,3–0,5 kg/sem). Mantenha as calorias atuais.`;
          insightBox.className = 'inset-box emerald text-xs text-secondary';
        } else if (r < 0.25) {
          insight = `<strong class="text-amber">Ganho abaixo do alvo (${rateTxt}).</strong> Considere adicionar <strong>+150 a +200 kcal/dia</strong> (~40–50g de farinha de arroz/arroz) se o peso seguir estável por mais 1 semana.`;
          insightBox.className = 'inset-box amber text-xs text-secondary';
        } else {
          insight = `<strong class="text-amber">Ganho acelerado (${rateTxt}).</strong> Acima de 0,5 kg/sem tende a elevar gordura. Considere reduzir <strong>-150 kcal/dia</strong> e monitorar.`;
          insightBox.className = 'inset-box amber text-xs text-secondary';
        }
      } else if (state.bioGoal === 'cutting') {
        if (r <= -0.35 && r >= -0.75) {
          insight = `<strong class="text-emerald">No alvo de Definição!</strong> Perda semanal (${rateTxt}) preserva massa magra. Mantenha proteína alta e cargas.`;
          insightBox.className = 'inset-box emerald text-xs text-secondary';
        } else if (r > -0.35) {
          insight = `<strong class="text-amber">Perda lenta (${rateTxt}).</strong> Considere reduzir <strong>-150 a -200 kcal/dia</strong> ou elevar passos diários.`;
          insightBox.className = 'inset-box amber text-xs text-secondary';
        } else {
          insight = `<strong class="text-rose">Perda muito rápida (${rateTxt}).</strong> Risco de perda muscular; considere subir <strong>+150 kcal/dia</strong>.`;
          insightBox.className = 'inset-box rose text-xs text-secondary';
        }
      } else {
        insight = Math.abs(r) <= 0.2
          ? `<strong class="text-emerald">Manutenção estável!</strong> Variação semanal dentro da margem fisiológica (${rateTxt}).`
          : `<strong class="text-cyan">Tendência atual: ${rateTxt}.</strong> Ajuste ±150 kcal caso queira estabilizar totalmente o peso.`;
      }
    }
    insightBox.innerHTML = insight;

    chartWrap.innerHTML = UI.renderWeightChartSVG(analysis.maPoints, state.bioTargetWeight);

    const recent = [...analysis.sorted].reverse().slice(0, 8);
    recentList.innerHTML = recent.map(e => `
      <span class="badge badge-slate tabular-nums" style="padding:5px 10px; gap:8px;">
        ${escapeHtml(formatDateBR(e.date))}: <strong class="text-white">${formatNumber(e.weight, 1)} kg</strong>
        <button type="button" data-del-weight="${escapeHtml(e.date)}" aria-label="Remover pesagem de ${escapeHtml(formatDateFullBR(e.date))}" style="color:#fda4af; font-weight:800;">×</button>
      </span>
    `).join('');
  }

  function addWeightEntry(dateStr, weightVal) {
    const w = parseFloat(String(weightVal).replace(',', '.'));
    if (!dateStr || !Number.isFinite(w) || w < 35 || w > 220) {
      showToast('Informe um peso válido entre 35 e 220 kg.', { type: 'error' });
      return;
    }
    const existingIdx = state.weightLog.findIndex(e => e.date === dateStr);
    if (existingIdx >= 0) state.weightLog[existingIdx].weight = w;
    else state.weightLog.push({ date: dateStr, weight: w });
    state.weightLog.sort((a, b) => a.date.localeCompare(b.date));
    renderWeightJournal();
    persist();
    showToast(`Peso registrado: ${formatNumber(w, 1)} kg (${formatDateBR(dateStr)}).`, { type: 'success' });
  }

  function deleteWeightEntry(dateStr) {
    const removed = state.weightLog.find(e => e.date === dateStr);
    if (!removed) return;
    state.weightLog = state.weightLog.filter(e => e.date !== dateStr);
    renderWeightJournal();
    persist();
    showToast(`Pesagem de ${formatDateBR(dateStr)} removida.`, {
      actionLabel: 'Desfazer',
      onAction: () => {
        state.weightLog.push(removed);
        state.weightLog.sort((a, b) => a.date.localeCompare(b.date));
        renderWeightJournal();
        persist();
      }
    });
  }

  // =========================================================================
  // 7. SUPLEMENTAÇÃO (3 MODOS + AUDITORIA DA BASE ÚNICA)
  // =========================================================================
  function setSuppMode(mode) {
    const nextMode = D.SUPP_MODES[mode] ? mode : 'lunch';
    const modeChanged = nextMode !== state.suppMode;
    state.suppMode = nextMode;
    // Se a janela estiver rodando, reinicia para não misturar tempos de logísticas diferentes
    if (modeChanged && windowEndTime !== null) {
      stopWindowCountdown();
      showToast('Modo de treino alterado: cronômetro da janela foi reiniciado.', { duration: 3000 });
    }
    document.querySelectorAll('.supp-mode-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.suppMode === state.suppMode);
    });

    const cards = D.SUPP_MODES[state.suppMode];
    document.getElementById('supp-mode-content').innerHTML = cards.map(c => `
      <div class="panel interactive-card stack-sm">
        <div class="row-between" style="align-items:flex-start;">
          <h3 class="text-sm font-bold text-white">${escapeHtml(c.slot)}</h3>
          <span class="badge badge-emerald">${escapeHtml(c.badge)}</span>
        </div>
        ${c.alert ? `<div class="inset-box amber text-xs text-amber">${escapeHtml(c.alert)}</div>` : ''}
        <ul class="bullet-list">
          ${c.items.map(it => `<li><span class="dot dot-cyan"></span><span>${escapeHtml(it)}</span></li>`).join('')}
        </ul>
      </div>
    `).join('');

    updateWindowCountdown();
    persist();
  }

  function renderAuditTable() {
    const rows = D.SUPPLEMENTS_DB.filter(item => item.audit);
    document.getElementById('audit-table-body').innerHTML = rows.map(item => `
      <tr>
        <td class="font-bold text-white">${escapeHtml(item.audit.label)}</td>
        <td><span class="badge ${escapeHtml(item.audit.tagCls)}">${escapeHtml(item.audit.tag)}</span></td>
        <td class="text-secondary">${escapeHtml(item.audit.reason)}</td>
      </tr>
    `).join('');
  }

  // =========================================================================
  // 8. PLANO ALIMENTAR (TOTAIS DINÂMICOS, CHECKLIST & LISTA DE COMPRAS)
  // =========================================================================
  function setDietScenario(sc) {
    state.dietScenario = D.DIET_SCENARIOS[sc] ? sc : 'c1';
    document.querySelectorAll('.diet-btn').forEach(btn => {
      const active = btn.dataset.diet === state.dietScenario;
      btn.classList.toggle('active-emerald', active);
    });

    const data = D.DIET_SCENARIOS[state.dietScenario];
    const totals = D.getDietTotals(state.dietScenario);
    const diffKcal = totals.kcal - lastTargetKcal;
    const diffLabel = `${diffKcal >= 0 ? '+' : ''}${formatNumber(diffKcal, 0)} kcal vs. meta`;
    const macroLabel = `Macros ≈ ${formatNumber(totals.macroKcal, 0)} kcal`;

    document.getElementById('diet-totals-bar').innerHTML = `
      <div class="inset-box emerald">
        <span class="text-xs text-muted" style="display:block;">Calorias do Cardápio</span>
        <span class="text-lg font-extrabold text-emerald tabular-nums">${formatNumber(totals.kcal, 0)} kcal</span>
        <span class="text-xs text-muted tabular-nums" style="display:block;">${escapeHtml(diffLabel)} • ${escapeHtml(macroLabel)}</span>
      </div>
      <div class="inset-box">
        <span class="text-xs text-muted" style="display:block;">Proteínas</span>
        <span class="text-lg font-extrabold text-white tabular-nums">${formatNumber(totals.p, 0)} g</span>
        <span class="text-xs text-muted tabular-nums" style="display:block;">Meta Bio: ${formatNumber(lastTargetProt, 0)} g</span>
      </div>
      <div class="inset-box cyan">
        <span class="text-xs text-muted" style="display:block;">Carboidratos</span>
        <span class="text-lg font-extrabold text-cyan tabular-nums">${formatNumber(totals.c, 0)} g</span>
        <span class="text-xs text-muted tabular-nums" style="display:block;">Meta Bio: ${formatNumber(lastTargetCarb, 0)} g</span>
      </div>
      <div class="inset-box violet">
        <span class="text-xs text-muted" style="display:block;">Gorduras</span>
        <span class="text-lg font-extrabold text-violet tabular-nums">${formatNumber(totals.g, totals.g % 1 === 0 ? 0 : 1)} g</span>
        <span class="text-xs text-muted tabular-nums" style="display:block;">Meta Bio: ${formatNumber(lastTargetFat, 0)} g</span>
      </div>
    `;

    // Soma consumida hoje
    const consumed = data.meals.reduce((acc, m) => {
      if (state.mealsDone.includes(m.id)) {
        acc.count++;
        acc.kcal += m.kcal;
        acc.p += m.p;
        acc.c += m.c;
        acc.g += m.g;
      }
      return acc;
    }, { count: 0, kcal: 0, p: 0, c: 0, g: 0 });

    document.getElementById('diet-consumed-bar').innerHTML = `
      <span class="text-xs text-secondary">
        <strong class="text-white">Consumido Hoje:</strong>
        <span class="text-emerald font-bold tabular-nums">${formatNumber(consumed.kcal, 0)} kcal</span> •
        <span class="tabular-nums">${formatNumber(consumed.p, 0)}g P</span> •
        <span class="tabular-nums">${formatNumber(consumed.c, 0)}g C</span> •
        <span class="tabular-nums">${formatNumber(consumed.g, consumed.g % 1 === 0 ? 0 : 1)}g G</span>
      </span>
      <span class="badge ${consumed.count === data.meals.length ? 'badge-emerald' : 'badge-cyan'} tabular-nums">${consumed.count}/${data.meals.length} refeições</span>
    `;

    document.getElementById('diet-meals-list').innerHTML = data.meals.map(m => {
      const done = state.mealsDone.includes(m.id);
      return `
        <article class="panel interactive-card meal-card ${done ? 'done' : ''} stack-xs">
          <div class="row-between" style="flex-wrap:wrap; gap:6px;">
            <label class="row" style="cursor:pointer; gap:8px;">
              <input type="checkbox" class="wk-check" data-meal="${escapeHtml(m.id)}" ${done ? 'checked' : ''} />
              <span class="badge badge-emerald tabular-nums">${escapeHtml(m.time)}</span>
            </label>
            <span class="text-xs font-semibold text-cyan tabular-nums">${formatNumber(m.kcal, 0)} kcal • ${formatNumber(m.p, 0)}g P • ${formatNumber(m.c, 0)}g C • ${formatNumber(m.g, m.g % 1 === 0 ? 0 : 1)}g G</span>
          </div>
          <h3 class="text-sm font-bold text-white">${escapeHtml(m.title)}</h3>
          <p class="text-xs text-secondary">${escapeHtml(m.desc)}</p>
        </article>
      `;
    }).join('');

    // Atualiza legenda do cardápio no Dashboard
    document.getElementById('dash-kcal-sub').textContent = `Cardápio: ${formatNumber(totals.kcal, 0)} kcal`;

    // Atualiza Lista de Compras
    document.getElementById('shopping-scenario-label').textContent = data.name;
    document.getElementById('shopping-list-grid').innerHTML = data.shopping.map((item, idx) => {
      const key = `${state.dietScenario}_${idx}`;
      const done = Boolean(state.shoppingDone[key]);
      return `
        <label class="shopping-item ${done ? 'done' : ''}">
          <input type="checkbox" class="wk-check" style="width:16px; height:16px;" data-shop="${escapeHtml(key)}" ${done ? 'checked' : ''} />
          <span>${escapeHtml(item)}</span>
        </label>
      `;
    }).join('');

    renderDailyAdherence();
    persist();
  }

  // =========================================================================
  // 9. CRONÔMETRO PRECISO (TIMESTAMP + AUDIOCONTEXT REUSADO + WAKE LOCK + PILL)
  // =========================================================================
  let timerPresetSec = 90;
  let timerRemainSec = 90;
  let timerEndTime = null;
  let timerIntervalId = null;
  let timerLabelText = 'Padrão 90s';
  let timerPillVisible = false;
  let sharedAudioCtx = null;
  let wakeLockSentinel = null;

  function unlockAudio() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
      if (sharedAudioCtx.state === 'suspended') sharedAudioCtx.resume().catch(() => {});
    } catch (e) {}
  }

  function playGentleBeep() {
    try {
      unlockAudio();
      if (!sharedAudioCtx) return;
      const now = sharedAudioCtx.currentTime;
      const osc = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(784, now);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(sharedAudioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.45);
    } catch (e) {}
  }

  function triggerVibrate(pattern) {
    try {
      if (navigator.vibrate) navigator.vibrate(pattern || [150, 80, 150]);
    } catch (e) {}
  }

  async function requestWakeLock() {
    if (!state.wakeLockEnabled || !('wakeLock' in navigator)) return;
    try {
      if (!wakeLockSentinel) {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
        wakeLockSentinel.addEventListener('release', () => { wakeLockSentinel = null; });
      }
    } catch (e) {}
  }

  function releaseWakeLock() {
    if (wakeLockSentinel) {
      wakeLockSentinel.release().catch(() => {});
      wakeLockSentinel = null;
    }
  }

  function syncTimerUI(finished) {
    const formatted = formatMMSS(timerRemainSec);
    const pct = timerPresetSec > 0 ? Math.max(0, Math.min(100, Math.round((timerRemainSec / timerPresetSec) * 100))) : 0;
    const running = timerIntervalId !== null;

    document.getElementById('timer-display').textContent = formatted;
    document.getElementById('timer-bar').style.width = `${pct}%`;
    document.getElementById('timer-label').textContent = timerLabelText;
    document.getElementById('timer-start-btn').textContent = running ? 'Pausar' : (timerRemainSec < timerPresetSec && timerRemainSec > 0 ? 'Retomar' : 'Iniciar');

    const pill = document.getElementById('floating-timer');
    pill.classList.toggle('hidden', !timerPillVisible);
    pill.classList.toggle('done', Boolean(finished));
    document.getElementById('ftimer-label').textContent = finished ? `Finalizado — ${timerLabelText}` : timerLabelText;
    document.getElementById('ftimer-display').textContent = formatted;
    document.getElementById('ftimer-bar').style.width = `${pct}%`;
    document.getElementById('ftimer-toggle-btn').textContent = running ? 'Pausar' : (timerRemainSec <= 0 ? 'Repetir' : 'Retomar');
  }

  function tickTimer() {
    if (!timerEndTime) return;
    timerRemainSec = Math.max(0, (timerEndTime - Date.now()) / 1000);
    if (timerRemainSec <= 0) {
      clearInterval(timerIntervalId);
      timerIntervalId = null;
      timerEndTime = null;
      timerRemainSec = 0;
      releaseWakeLock();
      syncTimerUI(true);
      playGentleBeep();
      triggerVibrate([160, 80, 160, 80, 220]);
      showToast(`Descanso concluído (${timerLabelText})!`, { type: 'success' });
      return;
    }
    syncTimerUI(false);
  }

  function startTimerNow(sec, label) {
    unlockAudio();
    if (typeof sec === 'number' && sec > 0) {
      timerPresetSec = sec;
      timerRemainSec = sec;
      timerLabelText = label || `${sec}s`;
    } else if (timerRemainSec <= 0) {
      timerRemainSec = timerPresetSec;
    }
    clearInterval(timerIntervalId);
    timerEndTime = Date.now() + timerRemainSec * 1000;
    timerPillVisible = true;
    timerIntervalId = setInterval(tickTimer, 250);
    requestWakeLock();
    syncTimerUI(false);
  }

  function pauseTimer() {
    if (!timerIntervalId) return;
    timerRemainSec = Math.max(0, (timerEndTime - Date.now()) / 1000);
    clearInterval(timerIntervalId);
    timerIntervalId = null;
    timerEndTime = null;
    releaseWakeLock();
    syncTimerUI(false);
  }

  function toggleTimer() {
    if (timerIntervalId) pauseTimer();
    else startTimerNow();
  }

  function addTimer15s() {
    timerPresetSec = Math.max(timerPresetSec, Math.ceil(timerRemainSec + 15));
    timerRemainSec += 15;
    if (timerEndTime) {
      timerEndTime += 15000;
    }
    syncTimerUI(false);
  }

  function resetTimer() {
    clearInterval(timerIntervalId);
    timerIntervalId = null;
    timerEndTime = null;
    timerRemainSec = timerPresetSec;
    releaseWakeLock();
    syncTimerUI(false);
  }

  function stopAllTimers() {
    clearInterval(windowTickId);
    windowTickId = null;
    windowStartTime = null;
    windowEndTime = null;
    clearInterval(timerIntervalId);
    timerIntervalId = null;
    timerEndTime = null;
    timerRemainSec = timerPresetSec;
    timerPillVisible = false;
    releaseWakeLock();
    syncTimerUI(false);
  }

  // =========================================================================
  // 10. FICHA DE TREINO (DESKTOP TABLE + MOBILE CARDS + BI-SETS + PROGRESSÃO)
  // =========================================================================
  function getPreviousLoadsMap(wkKey) {
    // Ignora sessões sem nenhuma carga salva para não apagar a comparação de progressão
    const prev = state.workoutSessions.find(s =>
      s.workoutKey === wkKey && s.loads && Object.keys(s.loads).length > 0
    );
    return prev && prev.loads ? prev.loads : null;
  }

  function buildDeltaHtml(fieldKey, currentVal, prevMap) {
    if (!prevMap || prevMap[fieldKey] === undefined || prevMap[fieldKey] === '') return '';
    const prevNum = parseFloat(String(prevMap[fieldKey]).replace(',', '.'));
    if (!Number.isFinite(prevNum)) return '';
    const curNum = parseFloat(String(currentVal).replace(',', '.'));
    if (!Number.isFinite(curNum) || currentVal === '') {
      return `<span class="load-prev tabular-nums">Ant: ${formatNumber(prevNum, prevNum % 1 === 0 ? 0 : 1)}</span>`;
    }
    const diff = curNum - prevNum;
    if (Math.abs(diff) < 0.05) {
      return `<span class="load-prev tabular-nums">Ant: ${formatNumber(prevNum, 1)} <span class="delta-eq">=</span></span>`;
    }
    const arrow = diff > 0 ? '↑ +' : '↓ ';
    const cls = diff > 0 ? 'delta-up' : 'delta-down';
    return `<span class="load-prev tabular-nums">Ant: ${formatNumber(prevNum, 1)} <span class="${cls}">${arrow}${formatNumber(diff, 1)}</span></span>`;
  }

  function renderLoadFields(row, prevMap) {
    const isBiset = row.loadFields.length > 1;
    return `<div class="load-group">` + row.loadFields.map(f => {
      const val = state.workoutLoads[f.key] ?? '';
      const delta = buildDeltaHtml(f.key, val, prevMap);
      return `
        <div class="load-field">
          ${isBiset ? `<span class="text-xs text-muted">${escapeHtml(f.label)}</span>` : ''}
          <input
            type="number"
            step="0.5"
            min="0"
            placeholder="${escapeHtml(f.label)}"
            value="${escapeHtml(val)}"
            data-load-key="${escapeHtml(f.key)}"
            aria-label="Carga ${escapeHtml(row.name)} - ${escapeHtml(f.label)}"
            class="field-input field-input-compact"
            style="width:90px;"
          />
          <span class="delta-slot" data-delta-for="${escapeHtml(f.key)}">${delta}</span>
        </div>
      `;
    }).join('') + `</div>`;
  }

  function updateWorkoutProgress() {
    const wk = D.WORKOUTS_DATA[state.activeWorkout];
    const total = wk.rows.length;
    const done = wk.rows.filter(r => state.workoutChecks[r.id]).length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    document.getElementById('workout-progress-label').textContent = `${done}/${total} feitos (${pct}%)`;
    document.getElementById('workout-progress-bar').style.width = `${pct}%`;
    renderDailyAdherence();
  }

  function selectWorkout(wkKey) {
    state.activeWorkout = D.WORKOUTS_DATA[wkKey] ? wkKey : 'A';
    document.querySelectorAll('.wk-tab-btn').forEach(btn => {
      btn.classList.toggle('active-emerald', btn.dataset.workout === state.activeWorkout);
    });

    const wk = D.WORKOUTS_DATA[state.activeWorkout];
    document.getElementById('workout-active-subtitle').textContent = wk.subtitle;

    const bannerEl = document.getElementById('workout-context-banner');
    if (wk.banner) {
      bannerEl.textContent = wk.banner;
      bannerEl.classList.remove('hidden');
    } else {
      bannerEl.classList.add('hidden');
    }

    const prevMap = getPreviousLoadsMap(state.activeWorkout);

    // Desktop Table
    document.getElementById('workout-table-body').innerHTML = wk.rows.map(r => {
      const checked = Boolean(state.workoutChecks[r.id]);
      const rpSec = r.rpSec || 15;
      return `
        <tr class="${r.rp ? 'rest-pause-row' : ''} ${checked ? 'checked' : ''}" data-row-id="${escapeHtml(r.id)}">
          <td style="text-align:center;">
            <input type="checkbox" class="wk-check" data-wk-check="${escapeHtml(r.id)}" ${checked ? 'checked' : ''} aria-label="Concluir ${escapeHtml(r.name)}" />
          </td>
          <td>
            <div class="row-wrap">
              <span class="font-bold text-white wk-ex-name">${escapeHtml(r.name)}</span>
              ${r.rp ? `<button type="button" class="badge badge-emerald badge-clickable" data-start-timer="${rpSec}" data-timer-label="Rest/Pause ${rpSec}s" title="Iniciar Rest/Pause de ${rpSec}s">REST/PAUSE ${rpSec}s</button>` : ''}
            </div>
            <p class="text-xs text-muted" style="margin-top:3px;">${escapeHtml(r.obs)}</p>
          </td>
          <td class="font-semibold text-cyan whitespace-nowrap">${escapeHtml(r.sets)}</td>
          <td class="whitespace-nowrap">
            <button type="button" class="btn btn-cyan btn-sm" data-start-timer="${r.restSec}" data-timer-label="${escapeHtml(r.name.split(' ')[0] + ' • ' + r.rest)}" title="Disparar cronômetro de ${escapeHtml(r.rest)}">
              ${escapeHtml(r.rest)}
            </button>
          </td>
          <td>${renderLoadFields(r, prevMap)}</td>
        </tr>
      `;
    }).join('');

    // Mobile Cards
    document.getElementById('workout-cards-body').innerHTML = wk.rows.map(r => {
      const checked = Boolean(state.workoutChecks[r.id]);
      const rpSec = r.rpSec || 15;
      return `
        <article class="wk-card ${r.rp ? 'rest-pause-row' : ''} ${checked ? 'checked' : ''}" data-row-id="${escapeHtml(r.id)}">
          <div class="row" style="align-items:flex-start; justify-content:space-between;">
            <label class="row" style="align-items:flex-start; flex:1; cursor:pointer;">
              <input type="checkbox" class="wk-check" data-wk-check="${escapeHtml(r.id)}" ${checked ? 'checked' : ''} style="margin-top:2px;" />
              <div>
                <span class="text-sm font-bold text-white wk-ex-name" style="display:block;">${escapeHtml(r.name)}</span>
                <span class="text-xs text-muted">${escapeHtml(r.obs)}</span>
              </div>
            </label>
          </div>
          <div class="row-wrap">
            <span class="badge badge-slate">${escapeHtml(r.sets)}</span>
            <button type="button" class="btn btn-cyan btn-sm" data-start-timer="${r.restSec}" data-timer-label="${escapeHtml(r.rest)}">Descanso: ${escapeHtml(r.rest)}</button>
            ${r.rp ? `<button type="button" class="badge badge-emerald badge-clickable" data-start-timer="${rpSec}" data-timer-label="Rest/Pause ${rpSec}s">R/P ${rpSec}s</button>` : ''}
          </div>
          ${renderLoadFields(r, prevMap)}
        </article>
      `;
    }).join('');

    updateWorkoutProgress();
    renderWorkoutHistory();
    persist();
  }

  function updateCheckStateInDOM(exId, checked) {
    // Atualiza APENAS o exercício alterado (sem perder foco nem scroll!)
    document.querySelectorAll(`[data-row-id="${CSS.escape(exId)}"]`).forEach(node => {
      node.classList.toggle('checked', checked);
    });
    document.querySelectorAll(`[data-wk-check="${CSS.escape(exId)}"]`).forEach(input => {
      input.checked = checked;
    });
  }

  function finishCurrentWorkout() {
    const wkKey = state.activeWorkout;
    const wk = D.WORKOUTS_DATA[wkKey];
    const completed = wk.rows.filter(r => state.workoutChecks[r.id]).length;
    const already = state.workoutSessions.some(s => s.date === S.todayKey() && s.workoutKey === wkKey);
    const confirmMsg = `${already ? `Já existe uma sessão de Treino ${wkKey} salva hoje. ` : ''}Finalizar Treino ${wkKey} (${completed}/${wk.rows.length} exercícios) e salvar no histórico?`;
    if (!window.confirm(confirmMsg)) return;
    const loadsSnapshot = {};
    wk.rows.forEach(r => {
      r.loadFields.forEach(f => {
        if (state.workoutLoads[f.key] !== undefined && state.workoutLoads[f.key] !== '') {
          loadsSnapshot[f.key] = state.workoutLoads[f.key];
        }
      });
    });

    state.workoutSessions.unshift({
      id: Date.now().toString(36),
      date: S.todayKey(),
      workoutKey: wkKey,
      completed,
      total: wk.rows.length,
      loads: loadsSnapshot
    });
    if (state.workoutSessions.length > 60) state.workoutSessions.length = 60;

    renderWorkoutHistory();
    renderDailyAdherence();
    persist();
    showToast(`Sessão ${wkKey} salva no histórico (${completed}/${wk.rows.length})!`, { type: 'success' });
  }

  function renderWorkoutHistory() {
    const listEl = document.getElementById('workout-history-list');
    document.getElementById('sessions-count-badge').textContent = `${state.workoutSessions.length} ${state.workoutSessions.length === 1 ? 'sessão' : 'sessões'}`;

    if (!state.workoutSessions.length) {
      listEl.innerHTML = `<div class="inset-box text-xs text-muted span-full" style="text-align:center;">Nenhuma sessão finalizada ainda. Ao terminar seu treino, clique em <strong>Finalizar Sessão</strong> para acompanhar sua progressão de carga.</div>`;
      return;
    }

    listEl.innerHTML = state.workoutSessions.slice(0, 6).map(s => {
      const filledCount = Object.keys(s.loads || {}).length;
      return `
        <div class="inset-box row-between">
          <div>
            <span class="text-sm font-bold text-white" style="display:block;">Treino ${escapeHtml(s.workoutKey)}</span>
            <span class="text-xs text-muted">${escapeHtml(formatDateFullBR(s.date))} • ${filledCount} cargas salvas</span>
          </div>
          <span class="badge ${s.completed >= s.total ? 'badge-emerald' : 'badge-cyan'} tabular-nums">${s.completed}/${s.total}</span>
        </div>
      `;
    }).join('');
  }

  function resetCurrentWorkoutChecks() {
    const wk = D.WORKOUTS_DATA[state.activeWorkout];
    const snapshot = {};
    let hadAny = false;
    wk.rows.forEach(r => {
      if (state.workoutChecks[r.id]) {
        snapshot[r.id] = true;
        hadAny = true;
        delete state.workoutChecks[r.id];
      }
    });
    if (!hadAny) {
      showToast('Nenhum check marcado nesta ficha.');
      return;
    }
    selectWorkout(state.activeWorkout);
    showToast(`Checks da ficha ${state.activeWorkout} limpos.`, {
      actionLabel: 'Desfazer',
      onAction: () => {
        Object.assign(state.workoutChecks, snapshot);
        selectWorkout(state.activeWorkout);
      }
    });
  }

  // =========================================================================
  // 11. BIO CALCULADORA (MIFFLIN-ST JEOR + DIREÇÃO CORRETA DA META)
  // =========================================================================
  function calculateBio() {
    const sex = document.getElementById('bio-sex').value;
    const age = Math.max(16, Math.min(85, parseFloat(document.getElementById('bio-age').value) || 29));
    const weight = Math.max(35, Math.min(220, parseFloat(document.getElementById('bio-weight').value) || 80));
    const height = Math.max(140, Math.min(220, parseFloat(document.getElementById('bio-height').value) || 178));
    const targetWeight = Math.max(35, Math.min(220, parseFloat(document.getElementById('bio-target-weight').value) || 90));
    const goal = document.getElementById('bio-goal').value;
    const routine = document.getElementById('bio-routine').value;

    state.bioSex = sex;
    state.bioAge = age;
    state.bioWeight = weight;
    state.bioHeight = height;
    state.bioTargetWeight = targetWeight;
    state.bioGoal = goal;
    state.bioRoutine = routine;

    const tmb = Math.round((10 * weight) + (6.25 * height) - (5 * age) + (sex === 'M' ? 5 : -161));
    const multMap = { comum: 1.30, balanceada: 1.42, alta: 1.52 };
    const get = Math.round(tmb * (multMap[routine] || 1.52));

    let targetKcal = get;
    if (goal === 'bulking') targetKcal = get + 350;
    else if (goal === 'cutting') targetKcal = Math.max(tmb, 1200, get - 450);

    let protFactor = 1.6;
    if (routine === 'balanceada') protFactor = 1.9;
    else if (routine === 'alta') protFactor = (goal === 'cutting' ? 2.2 : 2.1);

    const protG = Math.round(weight * protFactor);
    const fatG = Math.round(weight * 0.9);
    const remKcal = Math.max(0, targetKcal - (protG * 4) - (fatG * 9));
    const carbG = Math.round(remKcal / 4);

    const waterMlKg = routine === 'comum' ? 35 : (routine === 'balanceada' ? 42 : 48);
    lastCalcWaterL = (weight * waterMlKg) / 1000;
    lastTargetKcal = targetKcal;
    lastTargetProt = protG;
    lastTargetCarb = carbG;
    lastTargetFat = fatG;

    document.getElementById('res-kcal').textContent = `${formatNumber(targetKcal)} kcal`;
    document.getElementById('res-tmb-get').textContent = `TMB: ${formatNumber(tmb)} | GET: ${formatNumber(get)}`;
    document.getElementById('res-prot').textContent = `${protG} g`;
    document.getElementById('res-prot-meal').textContent = `~${Math.round(protG / 5)} g / refeição (5x)`;
    document.getElementById('res-carb').textContent = `${carbG} g`;
    document.getElementById('res-carb-kg').textContent = `${formatNumber(carbG / weight, 1)} g/kg corporal`;
    document.getElementById('res-fat').textContent = `${fatG} g`;
    document.getElementById('res-water').textContent = `${formatNumber(lastCalcWaterL, 2)} L`;

    // Sincroniza Dashboard dinamicamente (faixa derivada do fator de proteína calculado)
    const protLow = Math.round(weight * Math.max(1.2, protFactor - 0.15));
    const protHigh = Math.round(weight * Math.min(2.4, protFactor + 0.15));
    document.getElementById('dash-kcal').textContent = `${formatNumber(targetKcal)} kcal`;
    document.getElementById('dash-prot').textContent = `${protG} g/dia`;
    document.getElementById('dash-prot-sub').textContent = `Faixa: ${protLow}–${protHigh}g (${formatNumber(protFactor, 1)} g/kg)`;
    document.getElementById('dash-carb').textContent = `${carbG} g/dia`;
    document.getElementById('dash-carb-sub').textContent = `Faixa: ${Math.round(carbG * 0.93)}–${Math.round(carbG * 1.07)}g`;
    document.getElementById('dash-fat').textContent = `${fatG} g/dia`;
    document.getElementById('dash-fat-sub').textContent = `Faixa: ${Math.round(weight * 0.8)}–${Math.round(weight * 1.0)}g`;

    updateHeaderSubtitle();

    // Prazo realista respeitando direção da meta
    const signedDiff = targetWeight - weight;
    const absDiff = Math.abs(signedDiff);
    const timelineEl = document.getElementById('res-timeline');

    const formatMonths = (wks) => {
      const m = wks / 4.33;
      if (m < 1) return `${wks} semanas`;
      return `${formatNumber(m, m < 3 ? 1 : 0)} ${Math.round(m) === 1 && m < 1.5 ? 'mês' : 'meses'}`;
    };

    if (absDiff < 0.5 || goal === 'maintenance') {
      timelineEl.innerHTML = `<strong class="text-white">Estimativa de Prazo:</strong> Foco em manutenção/recomposição corporal com estabilidade próxima a <strong>${formatNumber(weight, 1)} kg</strong>.`;
    } else if (goal === 'bulking' && signedDiff < 0) {
      timelineEl.innerHTML = `<strong class="text-amber">Atenção à Coerência da Meta:</strong> seu Peso Meta (${formatNumber(targetWeight, 1)} kg) está <strong>abaixo</strong> do Peso Atual (${formatNumber(weight, 1)} kg), mas o objetivo selecionado é <strong>Ganho de Massa</strong>. Ajuste o objetivo para <em>Definição</em> ou atualize o Peso Meta.`;
    } else if (goal === 'cutting' && signedDiff > 0) {
      timelineEl.innerHTML = `<strong class="text-amber">Atenção à Coerência da Meta:</strong> seu Peso Meta (${formatNumber(targetWeight, 1)} kg) está <strong>acima</strong> do Peso Atual (${formatNumber(weight, 1)} kg), mas o objetivo selecionado é <strong>Definição</strong>. Ajuste o objetivo para <em>Ganho de Massa</em> ou atualize o Peso Meta.`;
    } else if (goal === 'bulking') {
      const minWks = Math.ceil(absDiff / 0.5);
      const maxWks = Math.ceil(absDiff / 0.3);
      timelineEl.innerHTML = `<strong class="text-emerald">Estimativa Realista (Bulking Limpo):</strong> Para ganhar <strong class="text-white">${formatNumber(absDiff, 1)} kg</strong> a 0,3–0,5 kg/semana, o prazo fisiológico estimado é de <strong class="text-white">${minWks} a ${maxWks} semanas</strong> (${formatMonths(minWks)} a ${formatMonths(maxWks)}).`;
    } else {
      const minWks = Math.ceil(absDiff / 0.7);
      const maxWks = Math.ceil(absDiff / 0.4);
      timelineEl.innerHTML = `<strong class="text-cyan">Estimativa Realista (Definição):</strong> Para reduzir <strong class="text-white">${formatNumber(absDiff, 1)} kg</strong> preservando massa magra (0,4–0,7 kg/semana), o prazo estimado é de <strong class="text-white">${minWks} a ${maxWks} semanas</strong> (${formatMonths(minWks)} a ${formatMonths(maxWks)}).`;
    }

    if (!isBooting) {
      setDietScenario(state.dietScenario);
      renderWeightJournal();
    }
    persist();
  }

  // =========================================================================
  // 12. LISTA DE SUPLEMENTOS & DICIONÁRIO (BASE ÚNICA + BUSCA SEM ACENTOS)
  // =========================================================================
  function filterSuppsList(filter) {
    state.suppsListFilter = ['all', 'aprovado', 'condicional', 'cortado'].includes(filter) ? filter : 'all';
    document.querySelectorAll('.slist-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.slist === state.suppsListFilter);
    });

    const listItems = D.SUPPLEMENTS_DB.filter(i => i.listStatus);
    const items = state.suppsListFilter === 'all' ? listItems : listItems.filter(i => i.listStatus === state.suppsListFilter);

    document.getElementById('supps-list-grid').innerHTML = items.map(i => {
      const badgeCls = i.listStatus === 'aprovado' ? 'badge-emerald' : i.listStatus === 'condicional' ? 'badge-cyan' : 'badge-rose';
      return `
        <article class="panel interactive-card stack-sm" style="justify-content:space-between;">
          <div class="stack-xs">
            <div class="row-between" style="align-items:flex-start;">
              <h3 class="text-sm font-bold text-white">${escapeHtml(i.name)}</h3>
              <span class="badge ${badgeCls}">${escapeHtml(i.badge)}</span>
            </div>
            <p class="text-xs text-secondary">${escapeHtml(i.verdict)}</p>
          </div>
          <div class="divider-top row-between text-xs">
            <span class="text-muted">Dose Clínica:</span>
            <span class="font-bold text-cyan">${escapeHtml(i.dose)}</span>
          </div>
        </article>
      `;
    }).join('');
    persist();
  }

  function setDictFilter(filter) {
    state.dictFilter = ['all', 'forte', 'moderada', 'fraca'].includes(filter) ? filter : 'all';
    document.querySelectorAll('.dict-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.dict === state.dictFilter);
    });
    renderDictionary();
    persist();
  }

  function renderDictionary() {
    const searchInput = document.getElementById('dict-search');
    const clearBtn = document.getElementById('dict-clear-btn');
    const rawQ = searchInput.value || '';
    const q = normalizeText(rawQ);
    clearBtn.classList.toggle('hidden', !rawQ.length);

    const entries = D.SUPPLEMENTS_DB.filter(d => d.inDictionary);
    const list = entries.filter(d => {
      const matchFilter = state.dictFilter === 'all' || d.level === state.dictFilter;
      if (!matchFilter) return false;
      if (!q) return true;
      const haystack = normalizeText([d.name, d.origin, d.science, d.hype, d.safety, d.usage, d.badge].join(' '));
      return haystack.includes(q);
    });

    document.getElementById('dict-count-label').textContent = `${list.length} de ${entries.length} compostos`;

    const grid = document.getElementById('dict-grid');
    if (!list.length) {
      grid.innerHTML = `<div class="panel span-full text-xs text-muted" style="text-align:center; padding:32px;">Nenhum composto encontrado para "<strong>${escapeHtml(rawQ)}</strong>".</div>`;
      return;
    }

    grid.innerHTML = list.map(d => {
      const lvl = d.level === 'forte'
        ? { text: 'Evidência Forte', cls: 'badge-emerald' }
        : d.level === 'moderada'
          ? { text: 'Moderada / Condicional', cls: 'badge-cyan' }
          : { text: 'Fraca / Ineficaz / Risco', cls: 'badge-rose' };
      return `
        <article class="panel interactive-card stack-xs" style="justify-content:space-between;">
          <div class="stack-xs">
            <div class="row-between" style="align-items:flex-start;">
              <div>
                <h3 class="text-sm font-bold text-white">${escapeHtml(d.name)}</h3>
                <p class="text-xs text-muted">${escapeHtml(d.origin)}</p>
              </div>
              <span class="badge ${lvl.cls}">${lvl.text}</span>
            </div>
            <p class="text-xs text-secondary"><strong class="text-emerald">Ciência:</strong> ${escapeHtml(d.science)}</p>
            <p class="text-xs text-secondary"><strong class="text-amber">Marketing vs. Realidade:</strong> ${escapeHtml(d.hype)}</p>
            <p class="text-xs text-muted"><strong class="text-rose">Segurança:</strong> ${escapeHtml(d.safety)}</p>
          </div>
          <div class="inset-box text-xs text-cyan" style="padding:9px 11px;">
            <strong class="text-white">Como e Quando Usar (ou Evitar):</strong> ${escapeHtml(d.usage)}
          </div>
        </article>
      `;
    }).join('');
  }

  // =========================================================================
  // 13. DELEGAÇÃO DE EVENTOS & LISTENERS
  // =========================================================================
  function bindEvents() {
    // Cliques globais delegados
    document.addEventListener('click', (e) => {
      ensureCurrentDay();
      const navBtn = e.target.closest('[data-nav]');
      if (navBtn) {
        navigateTo(navBtn.dataset.nav);
        if (navBtn.dataset.closeDrawer === 'true') toggleDrawer(false);
        return;
      }

      const openWk = e.target.closest('[data-open-workout]');
      if (openWk) {
        selectWorkout(openWk.dataset.openWorkout);
        navigateTo('ficha-treino');
        return;
      }

      const bottleBtn = e.target.closest('[data-bottle]');
      if (bottleBtn) {
        toggleBottle(parseInt(bottleBtn.dataset.bottle, 10));
        return;
      }

      const pillarBtn = e.target.closest('[data-pillar]');
      if (pillarBtn) {
        const act = pillarBtn.dataset.pillar;
        if (act === 'open-water') toggleDrawer(true);
        else if (act === 'toggle-creatine') {
          state.creatineDone = !state.creatineDone;
          renderDailyAdherence();
          persist();
          showToast(state.creatineDone ? 'Creatina registrada hoje!' : 'Creatina desmarcada.', { type: state.creatineDone ? 'success' : '' });
        } else if (act === 'toggle-run') {
          state.runDone = !state.runDone;
          renderDailyAdherence();
          persist();
          showToast(state.runDone ? 'Corrida registrada hoje!' : 'Corrida desmarcada.', { type: state.runDone ? 'success' : '' });
        } else if (act === 'open-diet') navigateTo('plano-alimentar');
        else if (act === 'open-workout') {
          const todayMeta = D.WEEKLY_MAP.find(w => w.dayIdx === new Date().getDay());
          if (todayMeta && todayMeta.workoutKey) selectWorkout(todayMeta.workoutKey);
          navigateTo('ficha-treino');
        }
        return;
      }

      const suppBtn = e.target.closest('[data-supp-mode]');
      if (suppBtn) {
        setSuppMode(suppBtn.dataset.suppMode);
        return;
      }

      const dietBtn = e.target.closest('[data-diet]');
      if (dietBtn) {
        setDietScenario(dietBtn.dataset.diet);
        return;
      }

      const wkTab = e.target.closest('[data-workout]');
      if (wkTab) {
        selectWorkout(wkTab.dataset.workout);
        return;
      }

      const startTimerBtn = e.target.closest('[data-start-timer]');
      if (startTimerBtn) {
        const sec = parseInt(startTimerBtn.dataset.startTimer, 10) || 90;
        startTimerNow(sec, startTimerBtn.dataset.timerLabel || `${sec}s`);
        showToast(`Cronômetro: ${sec}s`, { duration: 1800 });
        return;
      }

      const presetBtn = e.target.closest('.timer-preset-btn');
      if (presetBtn) {
        const sec = parseInt(presetBtn.dataset.sec, 10) || 90;
        timerPresetSec = sec;
        timerRemainSec = sec;
        timerLabelText = presetBtn.dataset.label || `${sec}s`;
        clearInterval(timerIntervalId);
        timerIntervalId = null;
        timerEndTime = null;
        releaseWakeLock();
        syncTimerUI(false);
        return;
      }

      const slistBtn = e.target.closest('[data-slist]');
      if (slistBtn) {
        filterSuppsList(slistBtn.dataset.slist);
        return;
      }

      const dictBtn = e.target.closest('[data-dict]');
      if (dictBtn) {
        setDictFilter(dictBtn.dataset.dict);
        return;
      }

      const delWeightBtn = e.target.closest('[data-del-weight]');
      if (delWeightBtn) {
        deleteWeightEntry(delWeightBtn.dataset.delWeight);
      }
    });

    // Inputs delegados (mantém foco e cursor!)
    document.addEventListener('change', (e) => {
      ensureCurrentDay();
      const target = e.target;
      if (target.dataset.wkCheck) {
        const id = target.dataset.wkCheck;
        state.workoutChecks[id] = target.checked;
        updateCheckStateInDOM(id, target.checked);
        updateWorkoutProgress();
        persist();
      } else if (target.dataset.meal) {
        const mid = target.dataset.meal;
        if (target.checked) {
          if (!state.mealsDone.includes(mid)) state.mealsDone.push(mid);
        } else {
          state.mealsDone = state.mealsDone.filter(x => x !== mid);
        }
        setDietScenario(state.dietScenario);
      } else if (target.dataset.shop) {
        const key = target.dataset.shop;
        state.shoppingDone[key] = target.checked;
        const lbl = target.closest('.shopping-item');
        if (lbl) lbl.classList.toggle('done', target.checked);
        persist();
      }
    });

    document.addEventListener('input', (e) => {
      ensureCurrentDay();
      const target = e.target;
      if (target.dataset.loadKey) {
        const key = target.dataset.loadKey;
        const val = target.value;
        state.workoutLoads[key] = val;
        // Sincroniza outro campo espelho (desktop <-> mobile) e atualiza delta sem re-render
        document.querySelectorAll(`[data-load-key="${CSS.escape(key)}"]`).forEach(el => {
          if (el !== target) el.value = val;
        });
        const prevMap = getPreviousLoadsMap(state.activeWorkout);
        const deltaHtml = buildDeltaHtml(key, val, prevMap);
        document.querySelectorAll(`[data-delta-for="${CSS.escape(key)}"]`).forEach(slot => {
          slot.innerHTML = deltaHtml;
        });
        persist();
      }
    });

    // Controles específicos
    document.getElementById('open-drawer-btn').addEventListener('click', () => toggleDrawer(true));
    document.getElementById('header-water-btn').addEventListener('click', () => toggleDrawer(true));
    document.getElementById('dash-bottles-btn').addEventListener('click', () => toggleDrawer(true));
    document.getElementById('close-drawer-btn').addEventListener('click', () => toggleDrawer(false));
    document.getElementById('drawer-overlay').addEventListener('click', () => toggleDrawer(false));

    // Tecla ESC fecha Drawer + armadilha de foco (Tab) dentro do diálogo
    document.addEventListener('keydown', (e) => {
      if (!isDrawerOpen()) return;
      if (e.key === 'Escape') {
        toggleDrawer(false);
        return;
      }
      if (e.key === 'Tab') {
        const focusables = getDrawerFocusable();
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        } else if (!document.getElementById('specialist-drawer').contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    // H2O
    document.getElementById('h2o-dec-btn').addEventListener('click', () => setBottleCount(state.bottleCount - 1));
    document.getElementById('h2o-inc-btn').addEventListener('click', () => setBottleCount(state.bottleCount + 1));
    document.getElementById('h2o-count-input').addEventListener('change', (e) => setBottleCount(e.target.value));
    document.getElementById('h2o-vol-select').addEventListener('change', (e) => setBottleVolume(e.target.value));
    document.getElementById('h2o-reset-btn').addEventListener('click', resetBottles);

    // Abrir treino de hoje
    document.getElementById('open-today-workout-btn').addEventListener('click', (e) => {
      const wk = e.currentTarget.dataset.todayWorkout || state.activeWorkout;
      selectWorkout(wk);
      navigateTo('ficha-treino');
    });

    // Logística timer
    document.getElementById('window-toggle-btn').addEventListener('click', startWindowCountdown);
    document.getElementById('window-stop-btn').addEventListener('click', stopWindowCountdown);

    // Peso
    document.getElementById('weight-form').addEventListener('submit', (e) => {
      e.preventDefault();
      ensureCurrentDay();
      addWeightEntry(
        document.getElementById('weight-date-input').value,
        document.getElementById('weight-val-input').value
      );
      document.getElementById('weight-val-input').value = '';
    });

    // Accordions
    document.getElementById('audit-toggle-btn').addEventListener('click', (e) => {
      const body = document.getElementById('audit-box-body');
      const chev = document.getElementById('audit-chevron');
      const willOpen = body.classList.contains('hidden');
      body.classList.toggle('hidden', !willOpen);
      chev.classList.toggle('open', willOpen);
      e.currentTarget.setAttribute('aria-expanded', String(willOpen));
    });

    document.getElementById('shopping-toggle-btn').addEventListener('click', (e) => {
      const body = document.getElementById('shopping-box-body');
      const chev = document.getElementById('shopping-chevron');
      const willOpen = body.classList.contains('hidden');
      body.classList.toggle('hidden', !willOpen);
      chev.classList.toggle('open', willOpen);
      e.currentTarget.setAttribute('aria-expanded', String(willOpen));
    });

    document.getElementById('shopping-reset-btn').addEventListener('click', () => {
      const prefix = state.dietScenario + '_';
      Object.keys(state.shoppingDone).forEach(k => {
        if (k.startsWith(prefix)) delete state.shoppingDone[k];
      });
      setDietScenario(state.dietScenario);
      showToast('Itens da lista de compras desmarcados.');
    });

    // Timer controls (principal + pill flutuante)
    document.getElementById('timer-start-btn').addEventListener('click', toggleTimer);
    document.getElementById('timer-add15-btn').addEventListener('click', addTimer15s);
    document.getElementById('timer-reset-btn').addEventListener('click', resetTimer);
    document.getElementById('ftimer-toggle-btn').addEventListener('click', toggleTimer);
    document.getElementById('ftimer-add15-btn').addEventListener('click', addTimer15s);
    document.getElementById('ftimer-close-btn').addEventListener('click', () => {
      timerPillVisible = false;
      pauseTimer();
      syncTimerUI(false);
    });

    document.getElementById('wakelock-toggle').addEventListener('change', (e) => {
      state.wakeLockEnabled = e.target.checked;
      if (state.wakeLockEnabled && timerIntervalId) requestWakeLock();
      else if (!state.wakeLockEnabled) releaseWakeLock();
      persist();
    });

    // Reativa Wake Lock quando usuário volta à aba com timer rodando e verifica virada do dia
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        ensureCurrentDay();
        if (timerEndTime) tickTimer();
        if (windowEndTime) updateWindowCountdown();
        if (timerIntervalId) requestWakeLock();
      }
    });

    // Ficha de Treino
    document.getElementById('finish-workout-btn').addEventListener('click', finishCurrentWorkout);
    document.getElementById('reset-workout-btn').addEventListener('click', resetCurrentWorkoutChecks);
    document.getElementById('print-workout-btn').addEventListener('click', () => window.print());

    // Bio Calculadora
    ['bio-sex', 'bio-age', 'bio-weight', 'bio-height', 'bio-target-weight', 'bio-goal', 'bio-routine'].forEach(id => {
      const el = document.getElementById(id);
      el.addEventListener('input', calculateBio);
      el.addEventListener('change', calculateBio);
    });

    document.getElementById('bio-use-latest-weight-btn').addEventListener('click', () => {
      const analysis = UI.analyzeWeightLog(state.weightLog);
      if (analysis.latest) {
        document.getElementById('bio-weight').value = analysis.latest.weight;
        calculateBio();
        showToast(`Peso atualizado para ${formatNumber(analysis.latest.weight, 1)} kg.`, { type: 'success' });
      }
    });

    document.getElementById('apply-water-btn').addEventListener('click', () => {
      const bottles = Math.max(1, Math.min(20, Math.round((lastCalcWaterL * 1000) / state.bottleVol)));
      setBottleCount(bottles);
      toggleDrawer(true);
      const appliedL = (bottles * state.bottleVol) / 1000;
      showToast(`Meta aplicada: ${bottles} × ${state.bottleVol} ml = ${formatNumber(appliedL, 1)} L (estimativa ${formatNumber(lastCalcWaterL, 2)} L).`, { type: 'success', duration: 4500 });
    });

    // Dicionário
    document.getElementById('dict-search').addEventListener('input', renderDictionary);
    document.getElementById('dict-clear-btn').addEventListener('click', () => {
      document.getElementById('dict-search').value = '';
      renderDictionary();
      document.getElementById('dict-search').focus();
    });

    // Backup Export / Import
    document.getElementById('export-backup-btn').addEventListener('click', () => {
      S.exportBackup(state);
      showToast('Backup JSON exportado!', { type: 'success' });
    });

    document.getElementById('import-backup-btn').addEventListener('click', () => {
      document.getElementById('import-backup-file').click();
    });

    document.getElementById('import-backup-file').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = S.parseBackupFile(String(reader.result || ''));
          if (!window.confirm('Importar backup e substituir todos os dados atuais deste navegador?')) return;
          stopAllTimers();
          state = imported;
          const didReset = S.checkDailyReset(state);
          S.saveState(state);
          hydrateAll();
          showToast(didReset ? 'Backup restaurado! O checklist diário do backup foi arquivado e zerado para hoje.' : 'Backup restaurado com sucesso!', { type: 'success' });
          toggleDrawer(false);
        } catch (err) {
          showToast('Falha ao importar: arquivo JSON inválido.', { type: 'error' });
        } finally {
          e.target.value = '';
        }
      };
      reader.readAsText(file);
    });

    // Hash routing (botão Voltar do navegador) — hash vazio volta para o Dashboard
    window.addEventListener('hashchange', () => {
      const hashView = location.hash.replace('#', '').trim();
      const targetView = D.VALID_VIEWS.includes(hashView) ? hashView : 'dashboard';
      if (targetView !== state.activeView) {
        navigateTo(targetView, { skipHash: true });
      }
    });
  }

  // =========================================================================
  // 14. HIDRATAÇÃO INICIAL & SERVICE WORKER PWA
  // =========================================================================
  function hydrateAll() {
    isBooting = true;
    document.getElementById('bio-sex').value = state.bioSex;
    document.getElementById('bio-age').value = state.bioAge;
    document.getElementById('bio-weight').value = state.bioWeight;
    document.getElementById('bio-height').value = state.bioHeight;
    document.getElementById('bio-target-weight').value = state.bioTargetWeight;
    document.getElementById('bio-goal').value = state.bioGoal;
    document.getElementById('bio-routine').value = state.bioRoutine;
    document.getElementById('wakelock-toggle').checked = state.wakeLockEnabled;
    document.getElementById('weight-date-input').value = S.todayKey();

    renderH2O();
    renderWeeklyMap();
    calculateBio();
    renderAuditTable();
    setSuppMode(state.suppMode);
    setDietScenario(state.dietScenario);
    renderWeightJournal();
    syncTimerUI(false);
    selectWorkout(state.activeWorkout);
    filterSuppsList(state.suppsListFilter);
    setDictFilter(state.dictFilter);

    const hashView = location.hash.replace('#', '').trim();
    const initialView = D.VALID_VIEWS.includes(hashView) ? hashView : state.activeView;
    navigateTo(initialView, { skipHash: true, skipScroll: true });
    isBooting = false;
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    hydrateAll();
    registerServiceWorker();
    // Reset diário automático também com o app aberto (verifica a cada 30s e ao voltar o foco)
    setInterval(ensureCurrentDay, 30000);
    window.addEventListener('focus', ensureCurrentDay);
    if (boot.didReset) {
      showToast('Novo dia iniciado! Checklist diário zerado (histórico preservado).', { type: 'success' });
    }
  });
})();
