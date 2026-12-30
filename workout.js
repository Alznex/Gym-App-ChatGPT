'use strict';


function setupWorkoutSelect() {
  const select = $('#workout-plan-select');
  const plans = latestPlanVersions();
  select.innerHTML = plans.map(p => `<option value="${p.id}">${esc(p.name)} · V${p.version}${p.active ? ' · Aktiv' : ''}</option>`).join('') + '<option value="">Freies Training</option>';
  const active = plans.find(p => p.active);
  select.value = active?.id || plans[0]?.id || '';
  updateWorkoutDays();
}

function updateWorkoutDays() {
  const p = latestPlanVersions().find(x => x.id === $('#workout-plan-select').value);
  const daySelect = $('#workout-day-select');
  const previous = daySelect.value;
  daySelect.innerHTML = p?.days.map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join('') || '<option value="">Freies Training</option>';
  if (p && p.days.some(d => d.id === previous)) daySelect.value = previous;
  const d = p?.days.find(x => x.id === daySelect.value);
  $('#workout-preview').innerHTML = d ? d.exercises.map(x => {
    const e = exerciseById(x.exerciseId);
    return `<span data-no-translate>${esc(e ? exName(e) : 'Übung')}</span> · ${x.sets} Sätze · ${x.rest ?? state.settings.defaultRest}s Pause`;
  }).join('<br>') || 'Dieser Trainingstag hat noch keine Übungen. Du kannst sie während des Workouts hinzufügen.' : 'Freies Training – Übungen während des Workouts hinzufügen.';
}

function startWorkout() {
  const p = latestPlanVersions().find(x => x.id === $('#workout-plan-select').value),
    d = p?.days.find(x => x.id === $('#workout-day-select').value);
  if (state.activeWorkout) {
    showView('workout');
    return;
  }
  const lastByExercise = new Map();
  for (const session of [...state.sessions].sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))) {
    for (const entry of session.exercises) {
      if (lastByExercise.has(entry.exerciseId)) continue;
      const prior = entry.sets.filter(completed);
      if (prior.length) lastByExercise.set(entry.exerciseId, prior);
    }
  }
  const exercises = (d?.exercises || []).map(x => {
    const prior = lastByExercise.get(x.exerciseId) || [];
    return {
      id: uid(),
      exerciseId: x.exerciseId,
      rest: x.rest ?? state.settings.defaultRest,
      sets: Array.from({
        length: x.sets || 3
      }, (_, i) => {
        const oldSet = prior[i] || prior.at(-1);
        return {
          weight: Number(oldSet?.weight) || 0,
          reps: Number(oldSet?.reps) || 0,
          done: false
        };
      })
    };
  });
  state.activeWorkout = {
    id: uid(),
    planId: p?.id || null,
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
  $('#active-plan-label').textContent = `${state.activeWorkout.planName} · ${state.activeWorkout.planVersion ? 'V' + state.activeWorkout.planVersion : ''}`;
  $('#active-workout-title').textContent = state.activeWorkout.dayName;
  $('#active-exercises').innerHTML = state.activeWorkout.exercises.map((x, index) => renderActiveExercise(x, index)).join('') || '<div class="empty-state">Noch keine Übungen. Füge deine erste hinzu.</div>';
  bindWorkoutControls();
  updateWorkoutMetrics();
  updateDuration();
  paintClock();
  if (workoutInterval) clearInterval(workoutInterval);
  workoutInterval = setInterval(updateDuration, 1000);
}

function renderActiveExercise(x, index) {
  const e = exerciseById(x.exerciseId);
  return `<article class="active-exercise" draggable="true" data-active-ex="${x.id}"><div class="exercise-head"><span class="drag-handle" title="Ziehen zum Sortieren">⠿</span><div class="exercise-head-main"><strong data-no-translate>${esc(e ? exName(e) : 'Unbekannte Übung')}</strong><small>${esc(localTerm(e?.muscle || ''))} · ${esc(localTerm(e?.equipment || ''))}</small></div><button class="icon-btn" data-info-active="${e?.id || ''}" aria-label="Übungsinfo">ⓘ</button><button class="icon-btn" data-remove-active="${x.id}" aria-label="Übung entfernen">×</button></div><div class="exercise-tools"><button data-rest-ex="${x.id}">Pause: ${x.rest}s</button><button data-add-set="${x.id}">＋ Satz</button><button data-move-up="${x.id}">↑</button><button data-move-down="${x.id}">↓</button></div><div class="sets-head"><span>SATZ</span><span>GEWICHT (${state.settings.unit})</span><span>WIEDERHOLUNGEN</span><span>✓</span></div>${x.sets.map((s, i) => `<div class="set-row"><span class="set-number">${i + 1}</span><input class="set-input" type="number" inputmode="decimal" min="0" step="0.5" value="${displayWeight(s.weight)}" data-set-weight="${x.id}" data-index="${i}" aria-label="Gewicht Satz ${i + 1}"><input class="set-input" type="number" inputmode="numeric" min="0" step="1" value="${s.reps}" data-set-reps="${x.id}" data-index="${i}" aria-label="Wiederholungen Satz ${i + 1}"><button class="set-done ${s.done ? 'checked' : ''}" data-set-done="${x.id}" data-index="${i}" aria-label="Satz ${i + 1} erledigt">✓</button></div>`).join('')}</article>`;
}

function bindWorkoutControls() {
  $$('[data-set-weight]').forEach(el => el.oninput = () => {
    const x = findActive(el.dataset.setWeight);
    if (!x) return;
    x.sets[+el.dataset.index].weight = Math.max(0, storedWeight(Number(el.value) || 0));
    saveState();
    updateWorkoutMetrics();
  });
  $$('[data-set-reps]').forEach(el => el.oninput = () => {
    const x = findActive(el.dataset.setReps);
    if (!x) return;
    x.sets[+el.dataset.index].reps = Math.max(0, Math.floor(Number(el.value) || 0));
    saveState();
    updateWorkoutMetrics();
  });
  $$('[data-set-done]').forEach(el => el.onclick = () => {
    const x = findActive(el.dataset.setDone);
    if (!x) return;
    const s = x.sets[+el.dataset.index];
    if (!s.done && !(s.reps > 0)) return toast('Bitte zuerst Wiederholungen eintragen');
    s.done = !s.done;
    saveState();
    renderWorkout();
  });
  $$('[data-add-set]').forEach(el => el.onclick = () => {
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
  });
  $$('[data-remove-active]').forEach(el => el.onclick = () => {
    state.activeWorkout.exercises = state.activeWorkout.exercises.filter(x => x.id !== el.dataset.removeActive);
    saveState();
    renderWorkout();
  });
  $$('[data-info-active]').forEach(el => el.onclick = () => showExerciseInfo(el.dataset.infoActive));
  $$('[data-rest-ex]').forEach(el => el.onclick = () => {
    const x = findActive(el.dataset.restEx);
    if (!x) return;
    openModal(`<h2>Pausenzeit</h2><p>${esc(exName(exerciseById(x.exerciseId)))}</p><label class="field-label">Sekunden</label><input class="field" type="number" id="exercise-rest-value" min="0" max="900" value="${x.rest}"><div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">Abbrechen</button><button class="btn btn-primary" id="save-ex-rest">Übernehmen</button></div>`);
    $('#modal-cancel').onclick = closeModal;
    $('#save-ex-rest').onclick = () => {
      x.rest = Math.max(0, Math.min(900, Number($('#exercise-rest-value').value) || 0));
      setClock(x.rest);
      closeModal();
      renderWorkout();
    };
  });
  $$('[data-move-up]').forEach(el => el.onclick = () => moveExercise(el.dataset.moveUp, -1));
  $$('[data-move-down]').forEach(el => el.onclick = () => moveExercise(el.dataset.moveDown, 1));
  const cards = $$('.active-exercise');
  cards.forEach(card => {
    const handle = card.querySelector('.drag-handle');
    handle.addEventListener('pointerdown', e => {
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
    card.addEventListener('dragover', e => e.preventDefault());
    card.addEventListener('drop', e => {
      e.preventDefault();
      if (!dragId || dragId === card.dataset.activeEx) return;
      const arr = state.activeWorkout.exercises,
        from = arr.findIndex(x => x.id === dragId),
        to = arr.findIndex(x => x.id === card.dataset.activeEx);
      const [item] = arr.splice(from, 1);
      arr.splice(to, 0, item);
      saveState();
      renderWorkout();
    });
  });
}

function findActive(id) {
  return state.activeWorkout?.exercises.find(x => x.id === id);
}

function moveExercise(id, delta) {
  const arr = state.activeWorkout.exercises,
    i = arr.findIndex(x => x.id === id),
    j = i + delta;
  if (j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  saveState();
  renderWorkout();
}

function updateWorkoutMetrics() {
  if (!state.activeWorkout) return;
  const {
    volume,
    completedSets: done
  } = totals(state.activeWorkout);
  const total = state.activeWorkout.exercises.reduce((n, x) => n + x.sets.length, 0);
  $('#live-volume').textContent = kg(volume);
  $('#live-sets').textContent = `${done} / ${total}`;
}

function updateDuration() {
  if (!state.activeWorkout) return;
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(state.activeWorkout.startedAt).getTime()) / 1000));
  $('#workout-duration').textContent = timerFormat(seconds);
}

function timerFormat(seconds) {
  const m = Math.floor(seconds / 60),
    s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
async function finishWorkout() {
  const a = state.activeWorkout;
  if (!a || finishing) return;
  if (a.exercises.some(e => e.sets.some(s => s.done && !completed(s)))) return toast('Erledigte Sätze brauchen Wiederholungen.');
  const {
    volume,
    completedSets
  } = totals(a);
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
    exercises: a.exercises.map(x => ({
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
    if (!stale) openModal('<h2>Training noch nicht gespeichert</h2><p>Deine Eingaben bleiben bis zum Schließen der App erhalten. Bitte Speicherplatz prüfen.</p><button class="btn btn-primary" id="retry">Erneut versuchen</button><button class="btn btn-outline" id="rescue">Entwurf exportieren</button>');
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
  openModal(`<h2>Starkes Training! 💪</h2><p>${esc(session.dayName)} wurde gespeichert.</p><div class="stats-grid"><div class="stat-card"><strong>${kg(volume)}</strong><small>Volumen</small></div><div class="stat-card"><strong>${Math.round(duration / 60)} min</strong><small>Dauer</small></div><div class="stat-card"><strong>${completedSets}</strong><small>Erledigte Sätze</small></div></div><button class="btn btn-primary btn-block" id="modal-done">Fertig</button>`);
  $('#modal-done').onclick = () => {
    closeModal();
    showView('home');
  };
}

function cancelWorkout() {
  openModal(`<h2>Workout verlassen?</h2><p>Wenn du bestätigst, wird das laufende Workout verworfen und nicht in der Historie gespeichert. Möchtest du wirklich abbrechen?</p><div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">Weiter trainieren</button><button class="btn btn-primary" id="leave-workout">Verlassen</button></div>`);
  $('#modal-cancel').onclick = closeModal;
  $('#leave-workout').onclick = () => {
    closeModal();
    state.activeWorkout = null;
    clearInterval(workoutInterval);
    stopClock();
    saveState();
    showView('home');
    toast('Entwurf verworfen');
  };
}
let finishing = false;
