'use strict';

function showView(view) {
  if (state.activeWorkout && view !== 'workout')
    toast('Dein Workout läuft weiter – du kannst jederzeit zurückwechseln.');
  currentView = view;
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + view));
  $$('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.nav === view));
  if (view === 'home') renderHome();
  if (view === 'plans') renderPlans();
  if (view === 'exercises') renderExercises();
  if (view === 'calendar') renderCalendar();
  if (view === 'progress') renderProgress();
  if (view === 'history') renderHistory();
  if (view === 'workout') renderWorkout();
  if (view === 'settings') initSettings();
  window.IronLogI18n?.translatePage();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function navSetup() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-nav]');
    if (b) {
      e.preventDefault();
      showView(b.dataset.nav);
    }
  });
  const settingsButton = $('#quick-settings');
  if (settingsButton) settingsButton.addEventListener('click', () => showView('settings'));
}

function renderHome() {
  homeExtras();
  const now = new Date();
  $('#today-label').textContent = now
    .toLocaleDateString(locale(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    })
    .toUpperCase();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const sessions = state.sessions.filter(
    (s) => new Date(s.startedAt) >= start && Date.parse(s.startedAt) <= Date.now()
  );
  $('#week-workouts').textContent = sessions.length;
  $('#week-volume').textContent = kg(sessions.reduce((a, s) => a + s.volume, 0));
  $('#week-time').textContent = fmtNum(sessions.reduce((a, s) => a + s.duration, 0) / 60) + ' min';
  const recent = [...state.sessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 3);
  $('#recent-workouts').innerHTML = recent.length
    ? recent
        .map((s) =>
          sessionCard(s).replace(
            '</article>',
            `<button class="text-btn" data-open-session="${s.id}">Details ansehen →</button></article>`
          )
        )
        .join('')
    : 'Noch keine Workouts. Dein erstes Training wartet. 💪';
  $('#home-plans').innerHTML =
    state.plans
      .filter((p) => p.active)
      .slice(0, 4)
      .map(
        (p) =>
          `<div class="mini-plan"><strong>${esc(p.name)}</strong><small>${p.days.length} Trainingstage · Version ${p.version}</small></div>`
      )
      .join('') || '<div class="empty-state">Noch keine aktiven Pläne.</div>';
}

function sessionCard(s) {
  return `<article class="list-card"><div class="plan-card"><div><strong>${esc(s.dayName || s.name)}</strong><small>${esc(s.planName || 'Freies Training')} · ${fmtDate(sessionDate(s))}</small></div><strong>${kg(s.volume)}</strong></div><div class="history-meta"><span>◷ ${Math.round(s.duration / 60)} min</span><span>▤ ${s.exercises.length} Übungen</span><span>✓ ${s.completedSets} Sätze</span></div></article>`;
}

function openModal(html) {
  document.body.classList.add('dialog-open');
  $('#modal-root').innerHTML =
    `<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`;
  $('#modal-root')
    .querySelector('.modal-backdrop')
    .addEventListener('click', (e) => {
      if (
        e.target.classList.contains('modal-backdrop') &&
        !$('.modal input, .modal select, .modal .picker, .modal [data-protect]')
      )
        closeModal();
    });
}

function closeModal() {
  $('#modal-root').innerHTML = '';
  document.body.classList.remove('dialog-open');
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json'
    }),
    url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = `ironlog-backup-${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  toast('Backup exportiert');
}

function refreshLocalizedView() {
  document.documentElement.lang = state.settings.appLanguage === 'en' ? 'en' : 'de';
  if (currentView === 'home') renderHome();
  if (currentView === 'plans') renderPlans();
  if (currentView === 'exercises') renderExercises();
  if (currentView === 'calendar') renderCalendar();
  if (currentView === 'progress') renderProgress();
  if (currentView === 'history') renderHistory();
  if (currentView === 'workout') renderWorkout();
  if (currentView === 'settings') initSettings();
  window.IronLogI18n?.translatePage();
}

function bindStatic() {
  $('#profile-button').onclick = openProfile;
  $('#home-start').onclick = () => showView('workout');
  $('#add-plan').onclick = addPlan;
  $('#add-exercise').onclick = () => addExercise();
  $('#exercise-search').oninput = renderExercises;
  $('#workout-plan-select').onchange = updateWorkoutDays;
  $('#workout-day-select').onchange = updateWorkoutDays;
  $('#begin-workout').onclick = startWorkout;
  $('#workout-add-exercise').onclick = () =>
    openExercisePicker((e) => {
      const prior = previousSets(e.id);
      state.activeWorkout.exercises.push({
        id: uid(),
        exerciseId: e.id,
        rest: Number(state.settings.defaultRest),
        sets: Array.from({ length: 3 }, (_, i) => ({
          weight: prior[i]?.weight || 0,
          reps: prior[i]?.reps || 0,
          done: false
        }))
      });
      saveState();
      renderWorkout();
    }, state.activeWorkout.dayName);
  $('#finish-workout').onclick = reviewFinish;
  $('#cancel-workout').onclick = cancelWorkout;
  bindClock();
  $('#calendar-mode').onchange = (e) => {
    state.settings.calendarMode = e.target.value;
    saveState();
    renderCalendar();
  };
  $('#cal-prev').onclick = () => {
    if ((state.settings.calendarMode || 'month') === 'week') {
      const d = new Date(selectedDay + 'T12:00:00');
      d.setDate(d.getDate() - 7);
      selectedDay = localISODate(d);
      calDate = new Date(d.getFullYear(), d.getMonth(), 1);
    } else calDate = shiftMonth(calDate, -1);
    if (state.settings.calendarMode !== 'week') selectedDay = localISODate(calDate);
    renderCalendar();
  };
  $('#cal-next').onclick = () => {
    if ((state.settings.calendarMode || 'month') === 'week') {
      const d = new Date(selectedDay + 'T12:00:00');
      d.setDate(d.getDate() + 7);
      selectedDay = localISODate(d);
      calDate = new Date(d.getFullYear(), d.getMonth(), 1);
    } else calDate = shiftMonth(calDate, 1);
    if (state.settings.calendarMode !== 'week') selectedDay = localISODate(calDate);
    renderCalendar();
  };
  $('#progress-range').onclick = (e) => {
    const b = e.target.closest('[data-range]');
    if (!b) return;
    progressRange = b.dataset.range;
    $$('#progress-range button').forEach((x) => x.classList.toggle('selected', x === b));
    renderProgress();
  };
  $('#exercise-stat-select').onchange = (e) => drawStrengthChart(e.target.value);
  $('#add-body-entry').onclick = addBodyEntry;
  $('#export-data').onclick = exportData;
  $('#import-data').onchange = (e) => importData(e.target.files[0]);
  $('#reset-data').onclick = resetData;
  const themeSelect = $('#theme-select');
  if (themeSelect)
    themeSelect.onchange = (e) => {
      state.settings.theme = e.target.value;
      applyTheme(e.target.value);
      saveState();
    };
  $('#language-select').onchange = (e) => {
    state.settings.appLanguage = e.target.value;
    saveState();
    refreshLocalizedView();
  };
  $('#exercise-language-select').onchange = (e) => {
    state.settings.exerciseLanguage = e.target.value;
    saveState();
    refreshLocalizedView();
  };
  $('#unit-select').onchange = (e) => {
    state.settings.unit = e.target.value;
    saveState();
    refreshLocalizedView();
  };
  $('#default-rest').onchange = (e) => {
    state.settings.defaultRest = Number(e.target.value);
    saveState();
  };
}

function applyTheme(theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root)
    .getPropertyValue('--chrome')
    .trim();
}

function initSettings() {
  renderBackups();
  cloud?.render();
  const theme = state.settings.theme || 'light';
  document.documentElement.lang = state.settings.appLanguage === 'en' ? 'en' : 'de';
  const description = document.querySelector('meta[name="description"]');
  if (description)
    description.content =
      state.settings.appLanguage === 'en'
        ? 'Your personal workout tracker. Offline, fast and clear.'
        : 'Dein persönlicher Workout-Tracker. Offline, schnell und übersichtlich.';
  applyTheme(theme);
  if ($('#theme-select')) $('#theme-select').value = theme;
  if ($('#calendar-mode')) $('#calendar-mode').value = state.settings.calendarMode || 'month';
  if ($('#language-select')) $('#language-select').value = state.settings.appLanguage || 'de';
  if ($('#exercise-language-select'))
    $('#exercise-language-select').value = state.settings.exerciseLanguage || state.settings.language || 'de';
  if ($('#unit-select')) $('#unit-select').value = state.settings.unit;
  if ($('#default-rest')) $('#default-rest').value = String(state.settings.defaultRest);
}

function setupTouchReorder() {
  document.addEventListener('pointermove', (e) => {
    if (!dragId || e.pointerType !== 'touch') return;
    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('.active-exercise');
    $$('.active-exercise').forEach((c) => c.classList.remove('drop-target'));
    dropTargetId = target?.dataset.activeEx || null;
    if (target && dropTargetId !== dragId) target.classList.add('drop-target');
  });
  document.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch' || !dragId) return;
    const from = dragId,
      to = dropTargetId;
    dragId = null;
    dropTargetId = null;
    $$('.active-exercise').forEach((c) => c.classList.remove('dragging', 'drop-target'));
    if (from && to && from !== to) {
      const arr = state.activeWorkout?.exercises;
      if (!arr) return;
      const a = arr.findIndex((x) => x.id === from),
        b = arr.findIndex((x) => x.id === to);
      if (a >= 0 && b >= 0) {
        const [item] = arr.splice(a, 1);
        arr.splice(b, 0, item);
        saveState();
        renderWorkout();
      }
    }
  });
}
async function init() {
  if ('history' in window && 'scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
  await loadExerciseNames();
  state = await loadState();
  if (owner() !== scope) {
    freezeTab();
    return;
  }
  cloud = window.createIronCloud?.({
    onProfile: updateProfile,
    onStatus: (message, warning) => {
      const line = $('#cloud-line');
      line.textContent = message + ' →';
      line.classList.toggle('warn', warning);
    },
    switchUser: () => {
      $('#app').inert = true;
      sessionStorage.setItem('ironlog-open-settings', '1');
      location.reload();
    },
    read: () => JSON.stringify(compactState(state)),
    ready: async () => {
      let observed;
      do {
        observed = saveQueue;
        await observed;
      } while (observed !== saveQueue);
      return saveOK && !stale && !finishing && owner() === scope;
    },
    english: () => state.settings.appLanguage === 'en',
    decode: (text) => compactState(normalizeState(JSON.parse(text))),
    merge: mergeHistory,
    applyMerge: async (data) => {
      await replaceState(data, 'Vor Zusammenführung');
      renderBackups();
      if (['home', 'progress', 'history', 'calendar'].includes(currentView)) refreshLocalizedView();
    },
    restore: async (data) => {
      await replaceState(data, 'Vor Wiederherstellung');
      location.reload();
    }
  });
  setupExtras();
  bindStatic();
  navSetup();
  initSettings();
  setupTouchReorder();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    if (navigator.serviceWorker.controller)
      navigator.serviceWorker.addEventListener('controllerchange', () =>
        toast(
          tr('Update bereit. App nach dem Training neu öffnen.', 'Update ready. Reopen after your workout.')
        )
      );
    navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('SW registration', e));
  }
  if (state.activeWorkout) resumeClock();
  if (cloud?.callback || sessionStorage.getItem('ironlog-open-settings')) {
    sessionStorage.removeItem('ironlog-open-settings');
    showView('settings');
  } else if (state.activeWorkout) {
    if (!state.activeWorkout.timer) restRemaining = Number(state.settings.defaultRest) || 90;
    showView('workout');
  } else showView('home');
  const translationObserver = new MutationObserver((records) => {
    if (records?.every((r) => ['workout-duration', 'rest-display', 'home-start'].includes(r.target.id)))
      return;
    if (document.documentElement.lang === 'en') window.IronLogI18n?.translatePage();
  });
  translationObserver.observe(document.body, {
    childList: true,
    subtree: true
  });
  window.addEventListener('resize', () => {
    if (currentView === 'progress' && !$('.modal')) {
      const open = $$('#overview details').map((d) => d.open),
        compare = $('#compare-ex')?.value,
        muscle = $('#muscle-choice')?.value;
      renderProgress();
      $$('#overview details').forEach((d, i) => (d.open = !!open[i]));
      for (const [id, value] of [
        ['#compare-ex', compare],
        ['#muscle-choice', muscle]
      ])
        if (value && $(id)) {
          $(id).value = value;
          $(id).onchange();
        }
    }
  });
}
init().catch((err) => {
  console.error(err);
  document.querySelector('#app').inert = true;
  document.querySelector('#reload-required').hidden = false;
  document.querySelector('#failure-message').textContent =
    'Speicher nicht verfügbar oder Daten unvollständig. Bitte keine Website-Daten löschen.';
  document.querySelector('#reload-now').onclick = () => location.reload();
});
