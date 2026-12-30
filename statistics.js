'use strict';


function renderHistory() {
  const filter = $('#history-plan-filter')?.value || 'all';
  const select = $('#history-plan-filter');
  if (select) {
    const old = filter;
    select.innerHTML = '<option value="all">Alle Profile</option>' + [...new Set(state.sessions.map(s => s.planName || 'Freies Training'))].map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
    select.value = [...select.options].some(o => o.value === old) ? old : 'all';
    select.onchange = renderHistory;
  }
  const arr = [...state.sessions].filter(s => filter === 'all' || (s.planName || 'Freies Training') === filter).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  $('#history-list').innerHTML = arr.length ? arr.map(s => `<article class="list-card"><div class="plan-card"><div><strong>${esc(s.dayName)}</strong><small>${esc(s.planName)} · ${fmtDate(sessionDate(s))}</small></div><strong>${kg(s.volume)}</strong></div><div class="history-meta"><span>◷ ${Math.round(s.duration / 60)} min</span><span>${s.exercises.length} Übungen</span><span>${s.completedSets} erledigte Sätze</span></div><button class="text-btn" data-session-detail="${s.id}">Details ansehen →</button></article>`).join('') : '<div class="empty-state">Noch keine abgeschlossenen Workouts.</div>';
  $$('[data-session-detail]').forEach(b => b.onclick = () => showSession(b.dataset.sessionDetail));
}

function showSession(id) {
  const s = state.sessions.find(x => x.id === id);
  if (!s) return;
  openModal(`<h2>${esc(s.dayName)}</h2><p>${fmtDate(sessionDate(s))} · ${esc(s.planName)}</p><div class="stats-grid"><div class="stat-card"><strong>${kg(s.volume)}</strong><small>Volumen</small></div><div class="stat-card"><strong>${Math.round(s.duration / 60)} min</strong><small>Dauer</small></div><div class="stat-card"><strong>${s.completedSets}</strong><small>Erledigte Sätze</small></div></div><div class="modal-list">${s.exercises.map(x => `<div class="modal-exercise"><span><strong data-no-translate>${esc(x.name || exName(exerciseById(x.exerciseId)) || 'Übung')}</strong><small>${x.sets.map((set, i) => `${completed(set) ? "✓" : "–"} S${i + 1}: ${fmtNum(displayWeight(set.weight))} ${state.settings.unit} × ${set.reps}`).join(' · ')}</small></span></div>`).join('')}</div><button class="btn btn-primary btn-block" id="modal-cancel">Schließen</button>`);
  $('#modal-cancel').onclick = closeModal;
}

function rangeStart(range) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (range === 'week') {
    d.setDate(d.getDate() - (d.getDay() + 6) % 7);
    return d;
  }
  if (range === 'month') {
    d.setDate(1);
    return d;
  }
  if (range === 'year') {
    d.setMonth(0, 1);
    return d;
  }
  return new Date(0);
}

function renderProgress() {
  const start = rangeStart(progressRange),
    sessions = periodSessions(),
    volume = sessions.reduce((a, s) => a + s.volume, 0),
    duration = sessions.reduce((a, s) => a + s.duration, 0);
  $('#stat-workouts').textContent = sessions.length;
  $('#stat-volume').textContent = kg(volume);
  $('#stat-duration').textContent = fmtNum(duration / 3600) + ' h';
  $('#stat-records').textContent = countRecords(start);
  drawVolumeChart(sessions);
  renderStrengthSelect();
  renderMuscles(sessions);
  renderBodyStats();
}

function drawCanvasChart(canvas, labels, values, unit) {
  const ctx = canvas.getContext('2d'),
    w = canvas.clientWidth || 320,
    h = 190,
    dpr = window.devicePixelRatio || 1;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);
  const pad = {
      l: 36,
      r: 8,
      t: 12,
      b: 28
    },
    cw = w - pad.l - pad.r,
    ch = h - pad.t - pad.b,
    max = Math.max(1, ...values) * 1.15;
  ctx.strokeStyle = state.settings.theme==='dark'?'#42394e':'#eee9f3';
  ctx.lineWidth = 1;
  ctx.fillStyle = state.settings.theme==='dark'?'#d3c8e3':'#685f75';
  ctx.font = '9px DM Sans';
  ctx.textAlign = 'right';
  for (let i = 0; i < 4; i++) {
    const y = pad.t + ch * i / 3;
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(w - pad.r, y);
    ctx.stroke();
    ctx.fillText(fmtNum(max * (1 - i / 3)), pad.l - 7, y + 3);
  }
  if (!values.length) {
    ctx.textAlign = 'center';
    ctx.fillText(state.settings.appLanguage==='en'?'No data yet':'Noch keine Daten vorhanden', w / 2, h / 2);
    return;
  }
  const pts = values.map((v, i) => ({
    x: pad.l + (values.length === 1 ? cw / 2 : cw * i / (values.length - 1)),
    y: pad.t + ch - v / max * ch
  }));
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.strokeStyle = '#8054d8';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  pts.forEach(p => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#8054d8';
    ctx.fill();
  });
  ctx.fillStyle = state.settings.theme==='dark'?'#d3c8e3':'#685f75';
  ctx.textAlign = 'center';
  labels.forEach((l, i) => {
    if (labels.length <= 7 || i === 0 || i === labels.length - 1 || i % Math.ceil(labels.length / 5) === 0) ctx.fillText(l, pts[i].x, h - 7);
  });
}

function drawVolumeChart(sessions) {
  const grouped = {};
  sessions.forEach(s => {
    const d = sessionDate(s);
    grouped[d] = (grouped[d] || 0) + s.volume;
  });
  const entries = Object.entries(grouped).sort((a, b) => a[0].localeCompare(b[0]));
  drawCanvasChart($('#volume-chart'), entries.map(x => x[0].slice(5)), entries.map(x => displayWeight(x[1])), state.settings.unit);
}

function renderStrengthSelect() {
  const ids = [...new Set(periodSessions().flatMap(s => s.exercises.filter(x => x.sets.some(completed)).map(e => e.exerciseId)))];
  const select = $('#exercise-stat-select');
  const old = select.value;
  select.innerHTML = ids.map(id => {
    const e = exerciseById(id);
    return `<option data-no-translate value="${id}">${esc(e ? exName(e) : id)}</option>`;
  }).join('') || '<option value="">Noch keine Daten</option>';
  if (ids.includes(old)) select.value = old;
  drawStrengthChart(select.value);
}

function drawStrengthChart(id) {
  const rows = strengthRows(periodSessions(), id);
  drawCanvasChart($('#strength-chart'), rows.map(x => x.date.slice(5)), rows.map(x => displayWeight(x.weight)), state.settings.unit);
  drawCanvasChart($('#reps-chart'), rows.map(x => x.date.slice(5)), rows.map(x => x.reps), 'Wdh.');
}

function renderMuscles(sessions) {
  const counts = Object.create(null);
  sessions.forEach(s => s.exercises.forEach(e => {
    if (!e.sets.some(completed)) return;
    const muscle = e.muscle || exerciseById(e.exerciseId)?.muscle || 'Sonstige';
    counts[muscle] = (counts[muscle] || 0) + e.sets.filter(completed).length;
  }));
  const max = Math.max(1, ...Object.values(counts));
  $('#muscle-stats').innerHTML = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([name, n]) => `<div class="muscle-row"><span>${esc(name)}</span><div class="bar-track"><div class="bar-fill" style="width:${n / max * 100}%"></div></div><b>${n} Sätze</b></div>`).join('') || '<div class="no-data">Noch keine Trainingsdaten.</div>';
}

function countRecords(start) {
  // Older workouts establish the baseline. Only records in the selected range count.
  const best = new Map();
  let records = 0;
  const now = Date.now();
  for (const session of [...state.sessions].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))) {
    const time = Date.parse(session.startedAt);
    if (!Number.isFinite(time) || time > now) continue;
    for (const exercise of session.exercises) {
      const id = exercise.exerciseId;
      for (const set of exercise.sets) {
        const weight = Number(set.weight);
        if (!completed(set) || !Number.isFinite(weight) || weight <= (best.get(id) || 0)) continue;
        best.set(id, weight);
        if (time >= start) records++;
      }
    }
  }
  return records;
}

function renderBodyStats() {
  const latest = state.bodyEntries.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
  $('#body-stats').innerHTML = latest ? Object.entries(latest.values).map(([k, v]) => `<div class="body-chip">${esc(k)}<strong>${esc(k === 'Körpergewicht' ? fmtNum(displayWeight(v)) : fmtNum(v))} ${k === 'Körpergewicht' ? state.settings.unit : 'cm'}</strong></div>`).join('') : `<div class="no-data">Noch keine Körperdaten eingetragen.</div>`;
}

function addBodyEntry() {
  const names = ['Körpergewicht', 'Brust', 'Taille', 'Hüfte', 'Oberarm', 'Unterarm', 'Oberschenkel', 'Wade', 'Nacken'];
  openModal(`<h2>Körperdaten eintragen</h2><p>Alle Felder sind optional. Du kannst eigene Messwerte ergänzen.</p><label class="field-label">Datum</label><input type="date" id="body-date" class="field" value="${todayISO()}"><div id="body-inputs">${names.map(n => `<label class="field-label">${n} (${n === 'Körpergewicht' ? state.settings.unit : 'cm'})</label><input class="field" type="number" step="0.1" min="0" data-body-name="${n}" placeholder="Optional">`).join('')}</div><label class="field-label">Eigener Messwert (optional)</label><input id="body-custom-name" class="field" placeholder="z. B. Schulter"><input id="body-custom-value" class="field" type="number" step="0.1" placeholder="Wert"><div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">Abbrechen</button><button class="btn btn-primary" id="save-body">Speichern</button></div>`);
  $('#modal-cancel').onclick = closeModal;
  $('#save-body').onclick = () => {
    const values = {};
    $$('[data-body-name]').forEach(el => {
      if (el.value !== '') values[el.dataset.bodyName] = el.dataset.bodyName === 'Körpergewicht' ? storedWeight(Number(el.value)) : Number(el.value);
    });
    const cn = $('#body-custom-name').value.trim(),
      cv = $('#body-custom-value').value;
    if (cn && cv) values[cn] = Number(cv);
    if (!Object.values(values).every(numeric) || !Number.isFinite(Date.parse($('#body-date').value || todayISO()))) return toast('Bitte gültige Messwerte und Datum eintragen');
    if (!Object.keys(values).length) {
      toast('Bitte mindestens einen Wert eintragen');
      return;
    }
    state.bodyEntries.push({
      id: uid(),
      date: $('#body-date').value || todayISO(),
      values
    });
    saveState();
    closeModal();
    renderBodyStats();
    toast('Körperdaten gespeichert');
  };
}

function periodSessions() {
  const start = rangeStart(progressRange),
    end = Date.now();
  return state.sessions.filter(s => Date.parse(s.startedAt) >= start && Date.parse(s.startedAt) <= end);
}

function strengthRows(sessions, id) {
  const rows = [];
  for (const w of [...sessions].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))) {
    const sets = w.exercises.filter(e => e.exerciseId === id).flatMap(e => e.sets.filter(completed));
    sets.sort((a, b) => b.weight - a.weight || b.reps - a.reps);
    if (sets.length) rows.push({
      date: sessionDate(w),
      weight: sets[0].weight,
      reps: sets[0].reps
    });
  }
  return rows;
}
