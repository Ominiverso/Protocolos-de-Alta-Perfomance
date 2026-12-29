/* ============================================================================
   STORAGE.JS — ESTADO, VALIDAÇÃO, RESET DIÁRIO, HISTÓRICO E BACKUP JSON
   ============================================================================ */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'protocolos_alta_performance_v3';
  const LEGACY_KEYS = ['protocolos_alta_performance_v2'];
  const D = global.PROTOCOLO_DATA;

  function todayKey(dateObj) {
    const d = dateObj || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function createDefaultState() {
    return {
      version: 3,
      lastDate: todayKey(),
      activeView: 'dashboard',
      suppMode: 'lunch',
      dietScenario: 'c1',
      activeWorkout: 'A',
      suppsListFilter: 'all',
      dictFilter: 'all',
      wakeLockEnabled: false,
      // H2O
      bottleCount: 8,
      bottleVol: 500,
      bottlesDone: [],
      // Checklist Diário
      creatineDone: false,
      runDone: false,
      mealsDone: [],
      shoppingDone: {},
      // Bio Calculadora
      bioSex: 'M',
      bioAge: 29,
      bioWeight: 80,
      bioHeight: 178,
      bioTargetWeight: 90,
      bioGoal: 'bulking',
      bioRoutine: 'alta',
      // Treino
      workoutChecks: {},
      workoutLoads: {},
      // Histórico e Evolução
      weightLog: [],         // [{ date: 'YYYY-MM-DD', weight: 80.2 }]
      workoutSessions: [],   // [{ id, date, workoutKey, completed, total, loads }]
      dailyHistory: {}       // { 'YYYY-MM-DD': { pct, waterPct, creatine, mealsCount, workoutDone, runDone } }
    };
  }

  function sanitizeState(raw) {
    const base = createDefaultState();
    if (!raw || typeof raw !== 'object') return base;
    const merged = { ...base, ...raw };

    // Validação de enums (evita tela branca por localStorage corrompido/antigo)
    if (!D.VALID_VIEWS.includes(merged.activeView)) merged.activeView = 'dashboard';
    if (!D.SUPP_MODES[merged.suppMode]) merged.suppMode = 'lunch';
    if (!D.DIET_SCENARIOS[merged.dietScenario]) merged.dietScenario = 'c1';
    if (!D.WORKOUTS_DATA[merged.activeWorkout]) merged.activeWorkout = 'A';
    if (!['all', 'aprovado', 'condicional', 'cortado'].includes(merged.suppsListFilter)) merged.suppsListFilter = 'all';
    if (!['all', 'forte', 'moderada', 'fraca'].includes(merged.dictFilter)) merged.dictFilter = 'all';
    if (!['M', 'F'].includes(merged.bioSex)) merged.bioSex = 'M';
    if (!['bulking', 'maintenance', 'cutting'].includes(merged.bioGoal)) merged.bioGoal = 'bulking';
    if (!['comum', 'balanceada', 'alta'].includes(merged.bioRoutine)) merged.bioRoutine = 'alta';

    merged.bottleCount = Math.max(1, Math.min(20, parseInt(merged.bottleCount, 10) || 8));
    merged.bottleVol = [300, 500, 600, 750, 1000].includes(parseInt(merged.bottleVol, 10))
      ? parseInt(merged.bottleVol, 10)
      : 500;
    merged.bottlesDone = Array.isArray(merged.bottlesDone)
      ? merged.bottlesDone.filter(i => Number.isInteger(i) && i >= 0 && i < merged.bottleCount)
      : [];
    merged.mealsDone = Array.isArray(merged.mealsDone) ? merged.mealsDone.filter(x => typeof x === 'string') : [];
    const isPlainObject = (v) => v && typeof v === 'object' && !Array.isArray(v);
    merged.workoutChecks = isPlainObject(merged.workoutChecks) ? merged.workoutChecks : {};
    merged.workoutLoads = isPlainObject(merged.workoutLoads) ? merged.workoutLoads : {};
    merged.shoppingDone = isPlainObject(merged.shoppingDone) ? merged.shoppingDone : {};
    const validIsoDate = (str) => typeof str === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(str) && Number.isFinite(new Date(str + 'T12:00:00').getTime());
    merged.weightLog = Array.isArray(merged.weightLog)
      ? merged.weightLog
          .filter(e => e && validIsoDate(e.date) && Number.isFinite(Number(e.weight)) && Number(e.weight) >= 35 && Number(e.weight) <= 220)
          .map(e => ({ date: e.date, weight: Number(e.weight) }))
          .sort((a, b) => a.date.localeCompare(b.date))
          .filter((e, i, arr) => i === arr.length - 1 || arr[i + 1].date !== e.date)
      : [];
    merged.workoutSessions = Array.isArray(merged.workoutSessions)
      ? merged.workoutSessions
          .filter(s => s && typeof s === 'object' && typeof s.workoutKey === 'string' && D.WORKOUTS_DATA[s.workoutKey] && validIsoDate(s.date))
          .map(s => ({
            id: String(s.id || ''),
            date: s.date,
            workoutKey: s.workoutKey,
            completed: Math.max(0, Number(s.completed) || 0),
            total: Math.max(0, Number(s.total) || 0),
            loads: isPlainObject(s.loads) ? s.loads : {}
          }))
          .slice(0, 60)
      : [];
    merged.dailyHistory = isPlainObject(merged.dailyHistory) ? merged.dailyHistory : {};
    merged.creatineDone = Boolean(merged.creatineDone);
    merged.runDone = Boolean(merged.runDone);
    merged.wakeLockEnabled = Boolean(merged.wakeLockEnabled);
    merged.version = 3;
    return merged;
  }

  function computeDailySnapshot(st, dateObj) {
    const refDate = dateObj instanceof Date && Number.isFinite(dateObj.getTime()) ? dateObj : new Date();
    const waterPct = st.bottleCount > 0 ? Math.min(100, Math.round((st.bottlesDone.length / st.bottleCount) * 100)) : 0;
    const sc = D.DIET_SCENARIOS[st.dietScenario];
    const mealIds = sc ? sc.meals.map(m => m.id) : [];
    const mealsCount = mealIds.filter(id => st.mealsDone.includes(id)).length;
    const mealPct = mealIds.length > 0 ? mealsCount / mealIds.length : 0;

    // A aderência segue o treino programado no mapa semanal (não a aba aberta na ficha).
    const todayMeta = D.WEEKLY_MAP.find(w => w.dayIdx === refDate.getDay());
    const scheduledKey = todayMeta ? todayMeta.workoutKey : null;
    const wk = scheduledKey ? D.WORKOUTS_DATA[scheduledKey] : null;
    const wkChecks = wk ? wk.rows.filter(r => st.workoutChecks[r.id]).length : 0;
    const wkDone = wk ? (wkChecks >= wk.rows.length) : false;

    const hasRun = todayMeta ? todayMeta.runDay : false;
    const isRestDay = Boolean(todayMeta && !scheduledKey && !hasRun);
    let activityScore = 0;
    if (isRestDay) {
      activityScore = 1;
    } else {
      const parts = [];
      if (wk) parts.push(wk.rows.length ? (wkDone ? 1 : wkChecks / wk.rows.length) : 1);
      if (hasRun) parts.push(st.runDone ? 1 : 0);
      activityScore = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0;
    }

    const pct = Math.round(((waterPct / 100) * 0.25 + (st.creatineDone ? 1 : 0) * 0.25 + mealPct * 0.25 + activityScore * 0.25) * 100);
    return {
      pct,
      waterPct,
      creatine: st.creatineDone,
      mealsCount,
      mealsTotal: mealIds.length,
      workoutDone: wkDone,
      runDone: st.runDone,
      workoutKey: scheduledKey,
      restDay: isRestDay,
      activityScore
    };
  }

  function checkDailyReset(st) {
    const now = todayKey();
    if (st.lastDate && st.lastDate !== now) {
      // Arquiva resumo do dia anterior (usando o dia da semana daquela data)
      const lastDateObj = new Date(st.lastDate + 'T12:00:00');
      st.dailyHistory[st.lastDate] = computeDailySnapshot(st, lastDateObj);
      // Limita histórico a últimos 120 dias
      const keys = Object.keys(st.dailyHistory).sort();
      while (keys.length > 120) {
        delete st.dailyHistory[keys.shift()];
      }
      st.bottlesDone = [];
      st.creatineDone = false;
      st.runDone = false;
      st.mealsDone = [];
      st.workoutChecks = {};
      st.lastDate = now;
      return true;
    }
    st.lastDate = now;
    return false;
  }

  function loadState() {
    let raw = null;
    try {
      const str = localStorage.getItem(STORAGE_KEY);
      if (str) {
        raw = JSON.parse(str);
      } else {
        // Migração transparente da v2 -> v3
        for (const key of LEGACY_KEYS) {
          const legacyStr = localStorage.getItem(key);
          if (legacyStr) {
            raw = JSON.parse(legacyStr);
            break;
          }
        }
      }
    } catch (e) {
      raw = null;
    }
    const st = sanitizeState(raw);
    const didReset = checkDailyReset(st);
    if (didReset) saveState(st);
    return { state: st, didReset };
  }

  let saveWarned = false;
  function saveState(st) {
    try {
      const refKey = st.lastDate || todayKey();
      const refDate = /^\d{4}-\d{2}-\d{2}$/.test(refKey) ? new Date(refKey + 'T12:00:00') : new Date();
      st.dailyHistory[refKey] = computeDailySnapshot(st, refDate);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
      return true;
    } catch (e) {
      // quota excedida ou modo privado: avisa uma vez por sessão
      if (!saveWarned && global.PROTOCOLO_UI && typeof global.PROTOCOLO_UI.showToast === 'function') {
        saveWarned = true;
        global.PROTOCOLO_UI.showToast('Não foi possível salvar os dados locais (armazenamento cheio ou modo privado).', { type: 'error', duration: 5000 });
      }
      return false;
    }
  }

  function getStreak(st) {
    let streak = 0;
    const d = new Date();
    const todayStr = todayKey(d);
    const todaySnap = computeDailySnapshot(st);
    if (todaySnap.pct >= 75) streak++;
    for (let i = 1; i <= 120; i++) {
      const prev = new Date(d);
      prev.setDate(d.getDate() - i);
      const snap = st.dailyHistory[todayKey(prev)];
      if (snap && snap.pct >= 75) {
        streak++;
      } else {
        break;
      }
    }
    return { streak, todayPct: todaySnap.pct, todayStr };
  }

  function exportBackup(st) {
    const payload = {
      app: 'protocolos-alta-performance',
      exportedAt: new Date().toISOString(),
      state: st
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `protocolo-backup-${todayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function parseBackupFile(text) {
    const parsed = JSON.parse(text);
    const rawState = parsed && parsed.state ? parsed.state : parsed;
    if (!rawState || typeof rawState !== 'object') {
      throw new Error('Arquivo JSON inválido.');
    }
    return sanitizeState(rawState);
  }

  global.PROTOCOLO_STORAGE = {
    STORAGE_KEY,
    todayKey,
    createDefaultState,
    sanitizeState,
    loadState,
    saveState,
    computeDailySnapshot,
    checkDailyReset,
    getStreak,
    exportBackup,
    parseBackupFile
  };
})(window);
