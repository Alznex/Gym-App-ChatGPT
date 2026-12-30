'use strict';

let deadline = 0;

function remaining(now = Date.now()) {
  return deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : restRemaining;
}

function stopClock() {
  clearInterval(restInterval);
  restInterval = null;
  deadline = 0;
}

function paintClock() {
  const left = remaining();
  $('#rest-panel').classList.toggle('expired', left === 0);
  $('#rest-status').setAttribute?.('role', 'status');
  if ($('#rest-display').textContent !== timerFormat(left))
    $('#rest-display').textContent = timerFormat(left);
  const label = deadline
    ? 'Pause'
    : left > 0 && state.activeWorkout?.timer?.paused
      ? tr('Weiter', 'Resume')
      : 'Start';
  if ($('#rest-toggle').textContent !== label) $('#rest-toggle').textContent = label;
  const status = deadline
    ? tr('Pause läuft', 'Rest running')
    : left === 0
      ? tr('Pause vorbei – weiter geht’s!', 'Rest over — ready!')
      : state.activeWorkout?.timer?.paused
        ? tr('Pausiert', 'Paused')
        : tr('Bereit, wenn du es bist.', 'Ready when you are.');
  if ($('#rest-status').textContent !== status) $('#rest-status').textContent = status;
}

function setClock(seconds, running = false, paused = false, end = 0) {
  if (!state.activeWorkout) return;
  stopClock();
  restRemaining = Math.max(0, Math.min(3600, Math.round(seconds)));
  if (running && restRemaining > 0) {
    deadline = end || Date.now() + restRemaining * 1000;
    restInterval = setInterval(tickClock, 400);
  }
  state.activeWorkout.timer = {
    end: deadline,
    seconds: restRemaining,
    paused
  };
  paintClock();
  saveState();
}

function tickClock() {
  if (!deadline) return;
  if (remaining() === 0) {
    setClock(0);
    navigator.vibrate?.([180, 100, 180]);
  } else paintClock();
}

function resumeClock() {
  const t = state.activeWorkout?.timer;
  if (!t) return;
  restRemaining = t.seconds;
  deadline = t.end;
  if (deadline) {
    restInterval = setInterval(tickClock, 400);
    tickClock();
  }
  paintClock();
}

function toggleRest() {
  if (deadline) {
    setClock(remaining(), false, true);
    return;
  }
  setClock(restRemaining || state.settings.defaultRest, true);
}

function bindClock() {
  $('#rest-toggle').onclick = toggleRest;
  $('#rest-plus').onclick = () => setClock(remaining() + 10, !!deadline, !deadline);
  $('#rest-minus').onclick = () => setClock(remaining() - 10, !!deadline, !deadline);
  $('#rest-reset').onclick = () => setClock(state.settings.defaultRest);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) tickClock();
  });
}
