'use strict';

function renderCalendar() {
  const mode = state.settings.calendarMode || 'month';
  const y = calDate.getFullYear(),
    m = calDate.getMonth();
  const week = isoWeek(selectedDay);
  $('#calendar-title').textContent =
    mode === 'week'
      ? `${tr('KW', 'Week')} ${week.number} · ${week.year}`
      : calDate.toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
  for (const [id, txt] of [
    [
      'prev',
      mode === 'week' ? tr('Vorherige Woche', 'Previous week') : tr('Vorheriger Monat', 'Previous month')
    ],
    ['next', mode === 'week' ? tr('Nächste Woche', 'Next week') : tr('Nächster Monat', 'Next month')]
  ]) {
    const button = $('#cal-' + id);
    button.setAttribute?.('aria-label', txt);
    button.setAttribute?.('data-original-aria-label', txt);
  }
  const first = new Date(y, m, 1),
    offset = (first.getDay() + 6) % 7,
    days = new Date(y, m + 1, 0).getDate(),
    prevDays = new Date(y, m, 0).getDate();
  const workoutDates = new Set(state.sessions.map((s) => sessionDate(s)));
  let html = '';
  const weekStart = new Date(selectedDay + 'T12:00:00');
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const cellCount = mode === 'week' ? 7 : 42;
  for (let i = 0; i < cellCount; i++) {
    let day,
      month = m,
      year = y,
      muted = false;
    if (mode === 'week') {
      const date = new Date(weekStart);
      date.setDate(weekStart.getDate() + i);
      day = date.getDate();
      month = date.getMonth();
      year = date.getFullYear();
      muted = date.getMonth() !== m;
    } else if (i < offset) {
      day = prevDays - offset + i + 1;
      month = m - 1;
      muted = true;
    } else if (i >= offset + days) {
      day = i - offset - days + 1;
      month = m + 1;
      muted = true;
    } else day = i - offset + 1;
    const date = new Date(year, month, day),
      iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    html += `<button class="day-cell ${muted ? 'muted-day' : ''} ${iso === todayISO() ? 'today' : ''} ${iso === selectedDay ? 'selected' : ''} ${workoutDates.has(iso) ? 'has-workout' : ''}" data-date="${iso}">${day}</button>`;
  }
  $('#calendar-days').innerHTML = html;
  $$('[data-date]').forEach(
    (b) =>
      (b.onclick = () => {
        selectedDay = b.dataset.date;
        calDate = new Date(selectedDay.slice(0, 7) + '-01T12:00:00');
        renderCalendar();
      })
  );
  $('#selected-date-title').textContent = fmtDate(selectedDay, {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });
  const sessions = state.sessions.filter((s) => sessionDate(s) === selectedDay);
  if (mode === 'week') {
    const start = new Date(weekStart),
      items = Array.from(
        {
          length: 7
        },
        (_, i) => {
          const d = new Date(start);
          d.setDate(start.getDate() + i);
          const iso = localISODate(d),
            rows = state.sessions.filter((s) => sessionDate(s) === iso);
          return `<div class="list-card"><strong>${fmtDate(iso, {
            weekday: 'long',
            day: '2-digit',
            month: 'short'
          })}</strong>${rows.length ? rows.map((x) => `<small>${esc(x.dayName || x.planName)} · ${Math.round(x.duration / 60)} min</small>`).join('') : '<small>Kein Training</small>'}</div>`;
        }
      ).join('');
    $('#calendar-day-detail').innerHTML = items;
  } else
    $('#calendar-day-detail').innerHTML = sessions.length
      ? sessions.map(sessionCard).join('')
      : '<div class="empty-state">An diesem Tag ist kein Training gespeichert.</div>';
}

function shiftMonth(date, delta) {
  return new Date(date.getFullYear(), date.getMonth() + delta, 1);
}
