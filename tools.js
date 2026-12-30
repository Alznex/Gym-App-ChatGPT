'use strict';
const tr = (de, en) => (state.settings.appLanguage === 'en' ? en : de);
function isoWeek(day) {
  const d = new Date(day + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7));
  const year = d.getUTCFullYear();
  return { year, number: Math.ceil(((d - Date.UTC(year, 0, 1)) / 86400000 + 1) / 7) };
}
function homeExtras() {
  const active = state.activeWorkout,
    plan = state.plans.find((p) => p.active);
  $('.hero-copy h2').textContent = active?.dayName || plan?.name || tr('Freies Training', 'Free workout');
  $('.hero-copy .pill').textContent = active
    ? tr('TRAINING LÄUFT', 'IN PROGRESS')
    : plan
      ? tr('AKTIVER PLAN', 'ACTIVE PLAN')
      : tr('BEREIT?', 'READY?');
  $('.hero-copy p').textContent = active
    ? active.planName
    : plan
      ? plan.days.map((d) => d.name).join(' · ')
      : tr('Wähle deine Übungen beim Training.', 'Pick exercises as you go.');
  $('#home-start').textContent = active
    ? tr('Training fortsetzen', 'Resume workout')
    : tr('Training starten →', 'Start workout →');
  if (active) updateDuration();
  const intro = $('#intro');
  intro.innerHTML = '';
  if (!active && !state.sessions.length && !localStorage.getItem('welcome:' + scope)) {
    intro.innerHTML = `<div class="panel welcome" data-no-translate><b>${tr('Dein erster Satz', 'Your first set')}</b><p>${tr('Wähle einen Plan oder starte frei. Trag Gewicht und Wiederholungen ein und hake jeden Satz ab. Nur abgehakte Sätze zählen. Die Pause startest du selbst.', 'Choose a plan or start a free workout. Enter weight and reps, then check each set. Only checked sets count. Start the rest timer manually.')}</p><button class="text-btn" data-nav="plans">${tr('Pläne öffnen', 'View plans')}</button> <button class="text-btn" id="skip-intro">${tr('Überspringen', 'Skip')}</button></div>`;
    $('#skip-intro').onclick = () => {
      localStorage.setItem('welcome:' + scope, '1');
      intro.innerHTML = '';
    };
  }
}
function setupExtras() {
  // A tap after a touch drag can arrive without a compatibility click.
  let tappedField;
  document.addEventListener(
    'touchstart',
    (e) => {
      tappedField = e.touches.length === 1 && e.target.matches('input[type=number]') ? e.target : null;
    },
    { passive: true }
  );
  for (const name of ['touchmove', 'touchcancel'])
    document.addEventListener(
      name,
      () => {
        tappedField = null;
      },
      { passive: true }
    );
  document.addEventListener(
    'touchend',
    (e) => {
      if (tappedField === e.target && tappedField !== document.activeElement) {
        tappedField.focus();
        tappedField.select();
      }
      tappedField = null;
    },
    { passive: true }
  );
  document.addEventListener('pointercancel', () => {
    dragId = null;
    dropTargetId = null;
    $$('.active-exercise').forEach((el) => el.classList.remove('dragging', 'drop-target'));
  });
  $('#cloud-line').onclick = () => {
    showView('settings');
    $('#cloud').scrollIntoView({ block: 'center' });
  };
  $('#recent-workouts').onclick = (e) => {
    const b = e.target.closest('[data-open-session]');
    if (b) showSession(b.dataset.openSession);
  };
  const selectNumber = (e) => {
    if (e.target.matches('input[type=number]')) e.target.select();
  };
  document.addEventListener('focusin', selectNumber);
  document.addEventListener('click', selectNumber);
  document.addEventListener('mouseup', (e) => {
    if (e.target.matches('input[type=number]')) e.preventDefault();
  });
}
