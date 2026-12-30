'use strict';

function renderHistory() {
  const filter = $('#history-plan-filter')?.value || 'all';
  const select = $('#history-plan-filter');
  if (select) {
    const old = filter;
    select.innerHTML =
      `<option value="all">${tr('Alle Trainingspläne', 'All plans')}</option>` +
      planGroups(state.sessions)
        .map((g) => `<option data-no-translate value="${esc(g.key)}">${esc(g.name)}</option>`)
        .join('');
    select.value = [...select.options].some((o) => o.value === old) ? old : 'all';
    select.onchange = renderHistory;
  }
  const arr = [...state.sessions]
    .filter((s) => select.value === 'all' || planKey(s) === select.value)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  $('#history-list').innerHTML = arr.length
    ? arr
        .map(
          (s) =>
            `<article class="list-card"><div class="plan-card"><div><strong>${esc(s.dayName)}</strong><small>${esc(s.planName)} · ${fmtDate(sessionDate(s))}</small></div><strong>${kg(s.volume)}</strong></div><div class="history-meta"><span>◷ ${Math.round(s.duration / 60)} min</span><span>${s.exercises.length} Übungen</span><span>${s.completedSets} erledigte Sätze</span></div><button class="text-btn" data-session-detail="${s.id}">Details ansehen →</button></article>`
        )
        .join('')
    : '<div class="empty-state">Noch keine abgeschlossenen Workouts.</div>';
  $$('[data-session-detail]').forEach((b) => (b.onclick = () => showSession(b.dataset.sessionDetail)));
}

function showSession(id) {
  const s = state.sessions.find((x) => x.id === id);
  if (!s) return;
  openModal(
    `<h2>${esc(s.dayName)}</h2><p>${fmtDate(sessionDate(s))} · ${esc(s.planName)}</p><div class="stats-grid"><div class="stat-card"><strong>${kg(s.volume)}</strong><small>Volumen</small></div><div class="stat-card"><strong>${Math.round(s.duration / 60)} min</strong><small>Dauer</small></div><div class="stat-card"><strong>${s.completedSets}</strong><small>Erledigte Sätze</small></div></div><div class="modal-list">${s.exercises.map((x) => `<div class="modal-exercise"><span><strong data-no-translate>${esc(x.name || exName(exerciseById(x.exerciseId)) || 'Übung')}</strong><small>${x.sets.map((set, i) => `${completed(set) ? '✓' : '–'} S${i + 1}: ${fmtNum(displayWeight(set.weight))} ${state.settings.unit} × ${set.reps}`).join(' · ')}</small></span></div>`).join('')}</div><button class="btn btn-outline btn-block" id="edit-log">${tr('Sätze korrigieren', 'Correct sets')}</button><button class="btn btn-primary btn-block" id="modal-cancel">Schließen</button>`
  );
  $('#edit-log').onclick = () => editLog(s);
  $('#modal-cancel').onclick = closeModal;
}

function rangeStart(range) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (range === 'week') {
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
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
  insights(sessions);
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
      l: 50,
      r: 20,
      t: 12,
      b: 28
    },
    cw = w - pad.l - pad.r,
    ch = h - pad.t - pad.b,
    max = Math.max(1, ...values) * 1.15;
  ctx.strokeStyle = state.settings.theme === 'dark' ? '#42394e' : '#eee9f3';
  ctx.lineWidth = 1;
  ctx.fillStyle = state.settings.theme === 'dark' ? '#d3c8e3' : '#685f75';
  ctx.font = '11px system-ui';
  ctx.textAlign = 'right';
  for (let i = 0; i < 4; i++) {
    const y = pad.t + (ch * i) / 3;
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(w - pad.r, y);
    ctx.stroke();
    ctx.fillText(fmtNum(max * (1 - i / 3)), pad.l - 7, y + 3);
  }
  if (!values.length) {
    ctx.textAlign = 'center';
    ctx.fillText(
      state.settings.appLanguage === 'en' ? 'No data yet' : 'Noch keine Daten vorhanden',
      w / 2,
      h / 2
    );
    return;
  }
  const pts = values.map((v, i) => ({
    x: pad.l + (values.length === 1 ? cw / 2 : (cw * i) / (values.length - 1)),
    y: pad.t + ch - (v / max) * ch
  }));
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.strokeStyle = '#8054d8';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  pts.forEach((p) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#8054d8';
    ctx.fill();
  });
  ctx.fillStyle = state.settings.theme === 'dark' ? '#d3c8e3' : '#685f75';
  ctx.textAlign = 'center';
  labels.forEach((l, i) => {
    if (labels.length <= 7 || i === 0 || i === labels.length - 1 || i % Math.ceil(labels.length / 5) === 0)
      ctx.fillText(l, pts[i].x, h - 7);
  });
}

function drawVolumeChart(sessions) {
  const grouped = {};
  sessions.forEach((s) => {
    const d = sessionDate(s);
    grouped[d] = (grouped[d] || 0) + s.volume;
  });
  const entries = Object.entries(grouped).sort((a, b) => a[0].localeCompare(b[0]));
  drawCanvasChart(
    $('#volume-chart'),
    entries.map((x) => x[0].slice(5)),
    entries.map((x) => displayWeight(x[1])),
    state.settings.unit
  );
}

function renderStrengthSelect() {
  const ids = [
    ...new Set(
      periodSessions().flatMap((s) =>
        s.exercises.filter((x) => x.sets.some(completed)).map((e) => e.exerciseId)
      )
    )
  ];
  const select = $('#exercise-stat-select');
  const old = select.value;
  select.innerHTML =
    ids
      .map((id) => {
        const e = exerciseById(id);
        return `<option data-no-translate value="${id}">${esc(e ? exName(e) : id)}</option>`;
      })
      .join('') || '<option value="">Noch keine Daten</option>';
  if (ids.includes(old)) select.value = old;
  drawStrengthChart(select.value);
}

function drawStrengthChart(id) {
  const rows = strengthRows(periodSessions(), id);
  const max = estimate(periodSessions(), id);
  $('#max-estimate').textContent =
    tr('Geschätztes 1RM', 'Estimated 1RM') +
    ' · ' +
    (max ? kg(max) : '—') +
    ' · ' +
    tr('Epley, 1–10 Wdh.', 'Epley, 1–10 reps');
  drawCanvasChart(
    $('#strength-chart'),
    rows.map((x) => x.date.slice(5)),
    rows.map((x) => displayWeight(x.weight)),
    state.settings.unit
  );
  drawCanvasChart(
    $('#reps-chart'),
    rows.map((x) => x.date.slice(5)),
    rows.map((x) => x.reps),
    'Wdh.'
  );
}

function renderMuscles(sessions) {
  const counts = Object.create(null);
  sessions.forEach((s) =>
    s.exercises.forEach((e) => {
      if (!e.sets.some(completed)) return;
      const muscle = e.muscle || exerciseById(e.exerciseId)?.muscle || 'Sonstige';
      counts[muscle] = (counts[muscle] || 0) + e.sets.filter(completed).length;
    })
  );
  const max = Math.max(1, ...Object.values(counts));
  $('#muscle-stats').innerHTML =
    Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(
        ([name, n]) =>
          `<div class="muscle-row"><span>${esc(localTerm(name))}</span><div class="bar-track"><div class="bar-fill" style="width:${(n / max) * 100}%"></div></div><b>${n} Sätze</b></div>`
      )
      .join('') || '<div class="no-data">Noch keine Trainingsdaten.</div>';
}

function countRecords(start) {
  return recordsSince(start).length;
}
function recordsSince(start) {
  // Older workouts establish the baseline. Only records in the selected range count.
  const best = new Map();
  const records = [];
  const now = Date.now();
  for (const session of [...state.sessions].sort(
    (a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt)
  )) {
    const time = Date.parse(session.startedAt);
    if (!Number.isFinite(time) || time > now) continue;
    for (const exercise of session.exercises) {
      const id = exercise.exerciseId;
      for (const set of exercise.sets) {
        const weight = Number(set.weight);
        if (!completed(set) || !Number.isFinite(weight) || weight <= (best.get(id) || 0)) continue;
        best.set(id, weight);
        if (time >= start) records.push({ id, date: sessionDate(session), weight });
      }
    }
  }
  return records;
}

function renderBodyStats() {
  const latest = state.bodyEntries.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
  $('#body-stats').innerHTML = latest
    ? Object.entries(latest.values)
        .map(
          ([k, v]) =>
            `<div class="body-chip">${esc(k)}<strong>${esc(k === 'Körpergewicht' ? fmtNum(displayWeight(v)) : fmtNum(v))} ${k === 'Körpergewicht' ? state.settings.unit : 'cm'}</strong></div>`
        )
        .join('')
    : `<div class="no-data">Noch keine Körperdaten eingetragen.</div>`;
}

function addBodyEntry() {
  const names = [
    'Körpergewicht',
    'Brust',
    'Taille',
    'Hüfte',
    'Oberarm',
    'Unterarm',
    'Oberschenkel',
    'Wade',
    'Nacken'
  ];
  openModal(
    `<h2>Körperdaten eintragen</h2><p>Alle Felder sind optional. Du kannst eigene Messwerte ergänzen.</p><label class="field-label">Datum</label><input type="date" id="body-date" class="field" value="${todayISO()}"><div id="body-inputs">${names.map((n) => `<label class="field-label">${n} (${n === 'Körpergewicht' ? state.settings.unit : 'cm'})</label><input class="field" type="number" step="0.1" min="0" data-body-name="${n}" placeholder="Optional">`).join('')}</div><label class="field-label">Eigener Messwert (optional)</label><input id="body-custom-name" class="field" placeholder="z. B. Schulter"><input id="body-custom-value" class="field" type="number" step="0.1" placeholder="Wert"><div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">Abbrechen</button><button class="btn btn-primary" id="save-body">Speichern</button></div>`
  );
  $('#modal-cancel').onclick = closeModal;
  $('#save-body').onclick = () => {
    const values = {};
    $$('[data-body-name]').forEach((el) => {
      if (el.value !== '')
        values[el.dataset.bodyName] =
          el.dataset.bodyName === 'Körpergewicht' ? storedWeight(Number(el.value)) : Number(el.value);
    });
    const cn = $('#body-custom-name').value.trim(),
      cv = $('#body-custom-value').value;
    if (cn && cv) values[cn] = Number(cv);
    if (
      !Object.values(values).every(numeric) ||
      !Number.isFinite(Date.parse($('#body-date').value || todayISO()))
    )
      return toast('Bitte gültige Messwerte und Datum eintragen');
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
  return state.sessions.filter((s) => Date.parse(s.startedAt) >= start && Date.parse(s.startedAt) <= end);
}

function strengthRows(sessions, id) {
  const rows = [];
  for (const w of [...sessions].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))) {
    const sets = w.exercises.filter((e) => e.exerciseId === id).flatMap((e) => e.sets.filter(completed));
    sets.sort((a, b) => b.weight - a.weight || b.reps - a.reps);
    if (sets.length)
      rows.push({
        date: sessionDate(w),
        weight: sets[0].weight,
        reps: sets[0].reps
      });
  }
  return rows;
}

function planKey(s) {
  const plan = state.plans.find((p) => p.id === s.planId);
  return s.family || plan?.lineageId || s.planId
    ? 'id:' + (s.family || plan?.lineageId || s.planId)
    : 'legacy:' + s.planName;
}
function planGroups(list) {
  const map = new Map();
  for (const s of [...list].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))) {
    const key = planKey(s);
    if (!map.has(key)) map.set(key, { key, rows: [] });
    const group = map.get(key);
    group.name = s.planName;
    group.rows.push(s);
  }
  const groups = [...map.values()],
    used = new Map();
  for (const g of groups) {
    const name = g.name;
    const i = (used.get(name) || 0) + 1;
    used.set(name, i);
    if (groups.filter((x) => x.rows.at(-1).planName === name).length > 1)
      g.name += ' · ' + i + ' (' + fmtDate(sessionDate(g.rows[0])) + ')';
  }
  return groups;
}
const sumVolume = (list) => list.reduce((v, s) => v + s.volume, 0);
function estimate(list, id) {
  let best = 0;
  for (const w of list)
    for (const e of w.exercises)
      if (e.exerciseId === id)
        for (const s of e.sets)
          if (completed(s) && s.reps <= 10)
            best = Math.max(best, s.weight * (s.reps === 1 ? 1 : 1 + s.reps / 30));
  return best;
}
function delta(now, old) {
  if (!old) return '—';
  return (now > old ? '+' : '') + fmtNum(((now - old) * 100) / old) + ' %';
}
function insights(sessions) {
  const weeks = rangeStart('week'),
    prior = new Date(weeks);
  prior.setDate(prior.getDate() - 7);
  const last = sumVolume(
      state.sessions.filter((s) => Date.parse(s.startedAt) >= prior && Date.parse(s.startedAt) < weeks)
    ),
    now = sumVolume(
      state.sessions.filter((s) => Date.parse(s.startedAt) >= weeks && Date.parse(s.startedAt) <= Date.now())
    );
  const days = new Set(sessions.map(sessionDate)).size;
  const avg = sessions.length
    ? fmtNum(sessions.reduce((a, s) => a + s.duration, 0) / 60 / sessions.length) + ' min'
    : '—';
  const groups = planGroups(sessions);
  const records = recordsSince(rangeStart(progressRange)).reverse();
  const row = (name, value) => `<div class="info-row"><span>${esc(name)}</span><b>${esc(value)}</b></div>`;
  const start =
    progressRange === 'all' ? sessions.map(sessionDate).sort()[0] : localISODate(rangeStart(progressRange));
  const frequency = start
    ? fmtNum(
        sessions.length / Math.max(1, (Date.parse(todayISO()) - Date.parse(start) + 86400000) / 604800000)
      )
    : 0;
  $('#overview').innerHTML = `<div class="panel" data-no-translate>
 ${row(tr('Trainingstage', 'Days trained'), days)}${row(tr('Trainings pro Woche', 'Workouts per week'), frequency)}${row(tr('Ø Trainingsdauer', 'Avg. duration'), avg)}
 <details ${progressRange === 'week' ? 'open' : ''}><summary>${tr('Diese Woche vs. Vorwoche', 'This week vs. last week')}</summary>${row(tr('Bisher', 'So far'), kg(now))}${row(tr('Vorwoche gesamt', 'Full previous week'), kg(last))}${row(tr('Volumenänderung', 'Volume change'), delta(now, last))}</details>
 <details><summary>${tr('Gewichtsrekorde', 'Weight records')} · ${records.length}</summary>${records.map((r) => row(exName(exerciseById(r.id)) + ' · ' + fmtDate(r.date), kg(r.weight))).join('') || '—'}</details>
 <details><summary>${tr('Pläne vergleichen', 'Compare plans')}</summary>
 ${groups.map((g) => `<h3>${esc(g.name)}</h3>${row(tr('Trainings', 'Workouts'), g.rows.length)}${row(tr('Ø Volumen', 'Avg. volume'), kg(sumVolume(g.rows) / g.rows.length))}`).join('') || '—'}
 <p>${tr('Vergleiche das höchste Gewicht der ersten und letzten Einheit mit dieser Übung.', 'Compare top weight in the first and last workouts containing this exercise.')}</p>
 <select class="field" id="compare-ex" aria-label="${tr('Übung vergleichen', 'Compare exercise')}">${$('#exercise-stat-select').innerHTML}</select><div id="comparisons"></div></details></div>`;
  const select = $('#compare-ex');
  select.onchange = () => {
    $('#comparisons').innerHTML = groups
      .map((g) => {
        const a = strengthRows(g.rows, select.value);
        return row(
          g.name,
          a.length < 2
            ? tr('Zu wenig Daten', 'Not enough data')
            : kg(a[0].weight) + ' → ' + kg(a.at(-1).weight) + ' · ' + delta(a.at(-1).weight, a[0].weight)
        );
      })
      .join('');
  };
  select.onchange();
  const muscle = (x) => x.muscle || exerciseById(x.exerciseId).muscle;
  const names = [
    ...new Set(sessions.flatMap((w) => w.exercises.filter((x) => x.sets.some(completed)).map(muscle)))
  ];
  $('#muscle-trend').innerHTML = names.length
    ? `<h3>${tr('Volumen im Verlauf', 'Volume over time')} · ${state.settings.unit}</h3><select class="field" id="muscle-choice" aria-label="${tr('Muskelgruppe', 'Muscle group')}">${names.map((n) => `<option value="${esc(n)}">${esc(localTerm(n))}</option>`).join('')}</select><canvas id="trend-chart" style="width:100%;height:190px"></canvas>`
    : '';
  if (names.length) {
    const sel = $('#muscle-choice');
    sel.onchange = () => {
      const points = new Map();
      for (const w of sessions) {
        const key = sessionDate(w),
          v = totals({ exercises: w.exercises.filter((e) => muscle(e) === sel.value) }).volume;
        points.set(key, (points.get(key) || 0) + v);
      }
      const keys = [...points.keys()].sort();
      drawCanvasChart(
        $('#trend-chart'),
        keys.map((x) => x.slice(5)),
        keys.map((x) => displayWeight(points.get(x))),
        state.settings.unit
      );
    };
    sel.onchange();
  }
}
function editLog(session) {
  const edit = copy(session);
  openModal(`<section data-protect data-no-translate><h2>${tr('Sätze korrigieren', 'Correct sets')}</h2><p>${fmtDate(sessionDate(edit))} · ${esc(edit.dayName)}</p>
 ${edit.exercises.map((x, i) => `<h3>${esc(x.name || exName(exerciseById(x.exerciseId)))}</h3>${x.sets.map((s, j) => `<div class="edit-set" data-log="${i},${j}"><b>${j + 1}</b><label>${state.settings.unit}<input class="field" type="number" step="any" min="0" inputmode="decimal" value="${shown(s.weight)}"></label><label>${tr('Wdh.', 'Reps')}<input class="field" type="number" min="0" inputmode="numeric" value="${s.reps}"></label><label>✓<input type="checkbox" ${s.done ? 'checked' : ''}></label></div>`).join('')}`).join('')}
 <div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">${tr('Abbrechen', 'Cancel')}</button><button id="save-log" class="btn btn-primary">${tr('Speichern', 'Save')}</button></div></section>`);
  $('#modal-cancel').onclick = () => showSession(session.id);
  $('#save-log').onclick = async () => {
    for (const r of $$('[data-log]')) {
      const [i, j] = r.dataset.log.split(','),
        s = edit.exercises[i].sets[j],
        [w, n, c] = r.querySelectorAll('input');
      if (!w.value || !n.value || !w.validity.valid || !n.validity.valid || (c.checked && +n.value < 1))
        return toast(tr('Eingaben prüfen', 'Check values'));
      if (+w.value !== shown(session.exercises[i].sets[j].weight)) s.weight = storedWeight(+w.value);
      else s.weight = session.exercises[i].sets[j].weight;
      s.reps = +n.value;
      s.done = c.checked;
    }
    if (!workSets(edit).length) return toast(tr('Mindestens einen Satz abhaken', 'Check at least one set'));
    const next = copy(state),
      idx = next.sessions.findIndex((x) => x.id === edit.id);
    if (idx < 0) return;
    next.sessions[idx] = edit;
    if (await commitEdit(next, 'Vor Korrektur')) {
      refreshLocalizedView();
      showSession(edit.id);
    }
  };
}
