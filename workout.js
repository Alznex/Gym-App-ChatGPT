'use strict';

function setupWorkoutSelect() {
  const select = $('#workout-plan-select');
  const plans = latestPlanVersions();
  select.innerHTML =
    plans
      .map(
        (p) => `<option value="${p.id}">${esc(p.name)} · V${p.version}${p.active ? ' · Aktiv' : ''}</option>`
      )
      .join('') + '<option value="">Freies Training</option>';
  const active = plans.find((p) => p.active);
  select.value = active?.id || '';
  updateWorkoutDays();
}

function updateWorkoutDays() {
  const p = latestPlanVersions().find((x) => x.id === $('#workout-plan-select').value);
  const daySelect = $('#workout-day-select');
  const previous = daySelect.value;
  daySelect.innerHTML =
    p?.days.map((d) => `<option value="${d.id}">${esc(d.name)}</option>`).join('') ||
    '<option value="">Freies Training</option>';
  if (p && p.days.some((d) => d.id === previous)) daySelect.value = previous;
  const d = p?.days.find((x) => x.id === daySelect.value);
  $('#workout-preview').innerHTML = d
    ? d.exercises
        .map((x) => {
          const e = exerciseById(x.exerciseId);
          return `<span data-no-translate>${esc(e ? exName(e) : 'Übung')}</span> · ${x.sets} Sätze · ${x.rest ?? state.settings.defaultRest}s Pause`;
        })
        .join('<br>') ||
      'Dieser Trainingstag hat noch keine Übungen. Du kannst sie während des Workouts hinzufügen.'
    : 'Freies Training – Übungen während des Workouts hinzufügen.';
}

function startWorkout() {
  const p = latestPlanVersions().find((x) => x.id === $('#workout-plan-select').value),
    d = p?.days.find((x) => x.id === $('#workout-day-select').value);
  if (state.activeWorkout) {
    showView('workout');
    return;
  }
  const lastByExercise = new Map();
  for (const session of [...state.sessions].sort(
    (a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt)
  )) {
    for (const entry of session.exercises) {
      if (lastByExercise.has(entry.exerciseId)) continue;
      const prior = entry.sets.filter(completed);
      if (prior.length) lastByExercise.set(entry.exerciseId, prior);
    }
  }
  const exercises = (d?.exercises || []).map((x) => {
    const prior = lastByExercise.get(x.exerciseId) || [];
    return {
      id: uid(),
      exerciseId: x.exerciseId,
      rest: x.rest ?? state.settings.defaultRest,
      sets: Array.from(
        {
          length: x.sets || 3
        },
        (_, i) => {
          const oldSet = prior[i] || prior.at(-1);
          return {
            weight: Number(oldSet?.weight) || 0,
            reps: Number(oldSet?.reps) || 0,
            done: false
          };
        }
      )
    };
  });
  state.activeWorkout = {
    id: uid(),
    planId: p?.id || null,
    family: p?.lineageId || p?.id || null,
    planName: p?.name || 'Freies Training',
    planVersion: p?.version || null,
    dayId: d?.id || null,
    dayName: d?.name || 'Freies Training',
    startedAt: new Date().toISOString(),
    exercises
  };
  restRemaining = Number(state.settings.defaultRest) || 90;
  saveState();
  showView('workout');
}

function renderWorkout() {
  const active = !!state.activeWorkout;
  $('#workout-setup').hidden = active;
  $('#active-workout').hidden = !active;
  if (!active) {
    setupWorkoutSelect();
    return;
  }
  $('#active-plan-label').textContent = state.activeWorkout.planVersion
    ? `${state.activeWorkout.planName} · V${state.activeWorkout.planVersion}`
    : tr('Freies Training', 'Free workout');
  $('#active-workout-title').textContent = state.activeWorkout.dayName;
  $('#active-exercises').innerHTML =
    state.activeWorkout.exercises.map((x, index) => renderActiveExercise(x, index)).join('') ||
    '<div class="empty-state">Noch keine Übungen. Füge deine erste hinzu.</div>';
  bindWorkoutControls();
  bindSetExtras();
  updateWorkoutMetrics();
  updateDuration();
  paintClock();
  if (workoutInterval) clearInterval(workoutInterval);
  workoutInterval = setInterval(updateDuration, 1000);
}

function renderActiveExercise(x, index) {
  const e = exerciseById(x.exerciseId);
  const before = previousSets(x.exerciseId),
    folded = folds.has(x.id);
  return `<article class="active-exercise" draggable="true" data-active-ex="${x.id}">
  <div class="exercise-head"><span class="drag-handle" title="Ziehen zum Sortieren">⠿</span>
  <button class="exercise-head-main fold" data-fold="${x.id}" aria-expanded="${!folded}"><strong data-no-translate>${esc(exName(e))}</strong><small>${esc(localTerm(e.muscle))} · ${x.sets.filter(completed).length}/${x.sets.length} ${folded ? '▾' : '▴'}</small></button>
  <button class="icon-btn" data-info-active="${e.id}" aria-label="Übungsinfo">ⓘ</button><button class="icon-btn" data-remove-active="${x.id}" aria-label="Übung entfernen">×</button></div>
  <div ${folded ? 'hidden' : ''}>
  <div class="exercise-tools"><button data-use-rest="${x.id}">▷ ${x.rest}s</button><button data-rest-ex="${x.id}">${tr('Pause ändern', 'Set rest')}</button><button data-move-up="${x.id}" aria-label="${tr('Nach oben', 'Move up')}">↑</button><button data-move-down="${x.id}" aria-label="${tr('Nach unten', 'Move down')}">↓</button></div>
  ${x.sets
    .map(
      (
        s,
        i
      ) => `<div class="set-block"><div class="set-meta"><b>${tr('Satz', 'Set')} ${i + 1}</b><span>${tr('Zuletzt', 'Last')} · ${before[i] ? kg(before[i].weight) + ' × ' + before[i].reps : '—'}</span><button data-del-set="${x.id}" data-index="${i}" aria-label="${tr('Satz entfernen', 'Remove set')} ${i + 1}">×</button></div>
  <div class="set-row"><div class="weight-box">${state.settings.unit}<span class="step"><button data-inc="-1" aria-label="${tr('Weniger Gewicht', 'Decrease weight')}">−</button><input class="set-input" type="number" inputmode="decimal" min="0" step="any" value="${shown(s.weight)}" data-set-weight="${x.id}" data-index="${i}" aria-label="Gewicht Satz ${i + 1}"><button data-inc="1" aria-label="${tr('Mehr Gewicht', 'Increase weight')}">+</button></span></div>
  <label>${tr('Wdh.', 'Reps')}<input class="set-input" type="number" inputmode="numeric" min="0" step="1" value="${s.reps}" data-set-reps="${x.id}" data-index="${i}" aria-label="Wiederholungen Satz ${i + 1}"></label>
  <button class="set-done ${s.done ? 'checked' : ''}" data-set-done="${x.id}" data-index="${i}" aria-pressed="${!!s.done}" aria-label="Satz ${i + 1} erledigt">✓</button></div></div>`
    )
    .join('')}
  <button class="text-btn" data-add-set="${x.id}">＋ ${tr('Satz', 'Set')}</button></div></article>`;
}
const shown = (n) => Number(displayWeight(n).toFixed(2));
const folds = new Set();
let undoStack = [];
function previousSets(id) {
  for (const w of [...state.sessions].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))) {
    const sets = w.exercises.filter((x) => x.exerciseId === id).flatMap((x) => x.sets.filter(completed));
    if (sets.length) return sets;
  }
  return [];
}
function removePart(id, index) {
  const w = state.activeWorkout,
    x = findActive(id);
  if (!x) return;
  const whole = index == null;
  if (!whole && x.sets.length === 1)
    return toast(
      tr('Für den letzten Satz die Übung entfernen.', 'Remove the exercise to delete its last set.')
    );
  if (
    (whole || x.sets[index].done) &&
    !confirm(
      whole
        ? tr('Übung samt allen Sätzen entfernen?', 'Remove exercise and all sets?')
        : tr('Erledigten Satz entfernen?', 'Remove completed set?')
    )
  )
    return;
  const arr = whole ? w.exercises : x.sets,
    i = whole ? arr.indexOf(x) : index;
  undoStack.push({ workout: w.id, parent: whole ? null : id, item: arr.splice(i, 1)[0], i });
  saveState({ backup: 'Vor Entfernen' });
  renderWorkout();
}
function bindSetExtras() {
  const w = state.activeWorkout;
  undoStack = undoStack.filter((a) => a.workout === w.id);
  const box = $('#undo-area');
  box.innerHTML = undoStack.length
    ? `<button class="btn btn-outline btn-block" id="undo-remove">↶ ${tr('Rückgängig', 'Undo')}</button><button class="icon-btn" id="dismiss-undo" aria-label="${tr('Schließen', 'Close')}">×</button>`
    : '';
  if (undoStack.length)
    $('#dismiss-undo').onclick = () => {
      undoStack = [];
      box.innerHTML = '';
    };
  if (undoStack.length)
    $('#undo-remove').onclick = () => {
      const a = undoStack.pop(),
        arr = a.parent ? findActive(a.parent).sets : w.exercises;
      arr.splice(a.i, 0, a.item);
      saveState();
      renderWorkout();
    };
  $$('[data-fold]').forEach(
    (b) =>
      (b.onclick = () => {
        const id = b.dataset.fold;
        folds.has(id) ? folds.delete(id) : folds.add(id);
        renderWorkout();
      })
  );
  $$('[data-use-rest]').forEach(
    (b) => (b.onclick = () => setClock(findActive(b.dataset.useRest).rest, true))
  );
  $$('[data-del-set]').forEach((b) => (b.onclick = () => removePart(b.dataset.delSet, +b.dataset.index)));
  $$('[data-inc]').forEach(
    (b) =>
      (b.onclick = () => {
        const field = b.parentElement.querySelector('input');
        field.value = Math.max(
          0,
          Number(
            (Number(field.value) + Number(b.dataset.inc) * (state.settings.unit === 'kg' ? 2.5 : 5)).toFixed(
              2
            )
          )
        );
        field.oninput();
      })
  );
}
function reviewFinish() {
  const a = state.activeWorkout;
  if (!a || finishing) return;
  const { completedSets, volume } = totals(a);
  if (!completedSets || a.exercises.some((e) => e.sets.some((s) => s.done && !completed(s))))
    return finishWorkout();
  const count = a.exercises.reduce((n, x) => n + x.sets.length, 0);
  openModal(
    `<section data-no-translate><h2>${tr('Training abschließen?', 'Finish workout?')}</h2><p>${esc(a.dayName)} · ${timerFormat(Math.floor((Date.now() - Date.parse(a.startedAt)) / 1000))}</p><h3>${kg(volume)} · ${completedSets} / ${count} ${tr('Sätze', 'sets')}</h3><p>${count - completedSets} ${tr('offen. Nur abgehakte Sätze zählen.', 'open. Only checked sets count.')}</p><div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">${tr('Weiter trainieren', 'Continue')}</button><button class="btn btn-primary" id="confirm-end">${tr('Training speichern', 'Save workout')}</button></div></section>`
  );
  $('#modal-cancel').onclick = closeModal;
  $('#confirm-end').onclick = () => {
    closeModal();
    finishWorkout();
  };
}

function bindWorkoutControls() {
  $$('[data-set-weight]').forEach(
    (el) =>
      (el.oninput = () => {
        const x = findActive(el.dataset.setWeight);
        if (+el.value < 0) el.value = 0;
        if (!x) return;
        x.sets[+el.dataset.index].weight = Math.max(0, storedWeight(Number(el.value) || 0));
        saveState();
        updateWorkoutMetrics();
      })
  );
  $$('[data-set-reps]').forEach(
    (el) =>
      (el.oninput = () => {
        const x = findActive(el.dataset.setReps);
        if (el.value !== '' && (+el.value < 0 || !Number.isInteger(+el.value)))
          el.value = Math.max(0, Math.floor(+el.value));
        if (!x) return;
        x.sets[+el.dataset.index].reps = Math.max(0, Math.floor(Number(el.value) || 0));
        const head = el.closest('.active-exercise').querySelector('.fold small');
        head.textContent =
          localTerm(exerciseById(x.exerciseId).muscle) +
          ' · ' +
          x.sets.filter(completed).length +
          '/' +
          x.sets.length +
          ' ▴';
        saveState();
        updateWorkoutMetrics();
      })
  );
  $$('[data-set-done]').forEach(
    (el) =>
      (el.onclick = () => {
        const x = findActive(el.dataset.setDone);
        if (!x) return;
        const s = x.sets[+el.dataset.index];
        if (!s.done && !(s.reps > 0)) return toast('Bitte zuerst Wiederholungen eintragen');
        s.done = !s.done;
        saveState();
        renderWorkout();
      })
  );
  $$('[data-add-set]').forEach(
    (el) =>
      (el.onclick = () => {
        const x = findActive(el.dataset.addSet),
          last = x.sets.at(-1) || {
            weight: 0,
            reps: 0,
            done: false
          };
        x.sets.push({
          weight: last.weight,
          reps: last.reps,
          done: false
        });
        saveState();
        renderWorkout();
      })
  );
  $$('[data-remove-active]').forEach(
    (el) =>
      (el.onclick = () => {
        removePart(el.dataset.removeActive);
      })
  );
  $$('[data-info-active]').forEach((el) => (el.onclick = () => showExerciseInfo(el.dataset.infoActive)));
  $$('[data-rest-ex]').forEach(
    (el) =>
      (el.onclick = () => {
        const x = findActive(el.dataset.restEx);
        if (!x) return;
        openModal(
          `<h2>Pausenzeit</h2><p>${esc(exName(exerciseById(x.exerciseId)))}</p><label class="field-label">Sekunden</label><input class="field" type="number" id="exercise-rest-value" min="0" max="900" value="${x.rest}"><div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">Abbrechen</button><button class="btn btn-primary" id="save-ex-rest">Übernehmen</button></div>`
        );
        $('#modal-cancel').onclick = closeModal;
        $('#save-ex-rest').onclick = () => {
          x.rest = Math.max(0, Math.min(900, Number($('#exercise-rest-value').value) || 0));
          setClock(x.rest);
          closeModal();
          renderWorkout();
        };
      })
  );
  $$('[data-move-up]').forEach((el) => (el.onclick = () => moveExercise(el.dataset.moveUp, -1)));
  $$('[data-move-down]').forEach((el) => (el.onclick = () => moveExercise(el.dataset.moveDown, 1)));
  const cards = $$('.active-exercise');
  cards.forEach((card) => {
    const handle = card.querySelector('.drag-handle');
    handle.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      e.preventDefault();
      dragId = card.dataset.activeEx;
      card.classList.add('dragging');
    });
    card.addEventListener('dragstart', () => {
      dragId = card.dataset.activeEx;
      card.classList.add('dragging');
    });
    card.addEventListener('dragend', () => {
      dragId = null;
      card.classList.remove('dragging');
    });
    card.addEventListener('dragover', (e) => e.preventDefault());
    card.addEventListener('drop', (e) => {
      e.preventDefault();
      if (!dragId || dragId === card.dataset.activeEx) return;
      const arr = state.activeWorkout.exercises,
        from = arr.findIndex((x) => x.id === dragId),
        to = arr.findIndex((x) => x.id === card.dataset.activeEx);
      const [item] = arr.splice(from, 1);
      arr.splice(to, 0, item);
      saveState();
      renderWorkout();
    });
  });
}

function findActive(id) {
  return state.activeWorkout?.exercises.find((x) => x.id === id);
}

function moveExercise(id, delta) {
  const arr = state.activeWorkout.exercises,
    i = arr.findIndex((x) => x.id === id),
    j = i + delta;
  if (j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  saveState();
  renderWorkout();
}

function updateWorkoutMetrics() {
  if (!state.activeWorkout) return;
  const { volume, completedSets: done } = totals(state.activeWorkout);
  const total = state.activeWorkout.exercises.reduce((n, x) => n + x.sets.length, 0);
  $('#live-volume').textContent = kg(volume);
  $('#live-sets').textContent = `${done} / ${total}`;
}

function updateDuration() {
  if (!state.activeWorkout) return;
  const seconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(state.activeWorkout.startedAt).getTime()) / 1000)
  );
  $('#workout-duration').textContent = timerFormat(seconds);
  if (currentView === 'home')
    $('#home-start').textContent = tr('Training fortsetzen · ', 'Resume workout · ') + timerFormat(seconds);
}

function timerFormat(seconds) {
  const m = Math.floor(seconds / 60),
    s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
async function finishWorkout() {
  const a = state.activeWorkout;
  if (!a || finishing) return;
  if (a.exercises.some((e) => e.sets.some((s) => s.done && !completed(s))))
    return toast('Erledigte Sätze brauchen Wiederholungen.');
  const { volume, completedSets } = totals(a);
  if (!completedSets) return toast('Bitte mindestens einen Satz abhaken.');
  finishing = true;
  $('#app').inert = true;
  const duration = Math.max(0, Math.floor((Date.now() - new Date(a.startedAt).getTime()) / 1000));
  const session = {
    ...JSON.parse(JSON.stringify(a)),
    endedAt: new Date().toISOString(),
    duration,
    volume,
    completedSets,
    exercises: a.exercises.map((x) => ({
      ...x,
      name: exName(exerciseById(x.exerciseId)),
      muscle: exerciseById(x.exerciseId)?.muscle || ''
    }))
  };
  delete session.timer;
  state.sessions.push(session);
  state.activeWorkout = null;
  const saved = await saveState();
  finishing = false;
  if (!stale) $('#app').inert = false;
  if (!saved) {
    state.sessions.pop();
    state.activeWorkout = a;
    if (!stale)
      openModal(
        '<h2>Training noch nicht gespeichert</h2><p>Deine Eingaben bleiben bis zum Schließen der App erhalten. Bitte Speicherplatz prüfen.</p><button class="btn btn-primary" id="retry">Erneut versuchen</button><button class="btn btn-outline" id="rescue">Entwurf exportieren</button>'
      );
    if (!stale) {
      $('#retry').onclick = () => {
        closeModal();
        finishWorkout();
      };
      $('#rescue').onclick = exportData;
    }
    return;
  }
  clearInterval(workoutInterval);
  workoutInterval = null;
  stopClock();
  showView('home');
  openModal(
    `<h2>Starkes Training! 💪</h2><p>${esc(session.dayName)} wurde gespeichert.</p><div class="stats-grid"><div class="stat-card"><strong>${kg(volume)}</strong><small>Volumen</small></div><div class="stat-card"><strong>${Math.round(duration / 60)} min</strong><small>Dauer</small></div><div class="stat-card"><strong>${completedSets}</strong><small>Erledigte Sätze</small></div></div><button class="btn btn-primary btn-block" id="modal-done">Fertig</button>`
  );
  $('#modal-done').onclick = () => {
    closeModal();
    showView('home');
  };
}

function cancelWorkout() {
  openModal(
    `<h2>Workout verlassen?</h2><p>Wenn du bestätigst, wird das laufende Workout verworfen und nicht in der Historie gespeichert. Möchtest du wirklich abbrechen?</p><div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">Weiter trainieren</button><button class="btn btn-primary" id="leave-workout">Verlassen</button></div>`
  );
  $('#modal-cancel').onclick = closeModal;
  $('#leave-workout').onclick = async () => {
    const next = copy(state);
    next.activeWorkout = null;
    if (!(await commitEdit(next, 'Vor Trainingsabbruch'))) return;
    closeModal();
    clearInterval(workoutInterval);
    stopClock();
    showView('home');
    toast('Entwurf verworfen');
  };
}
let finishing = false;
