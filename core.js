'use strict';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const uid = () => crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2);
const localISODate = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const todayISO = () => localISODate();
const sessionDate = s => localISODate(new Date(s.startedAt));
const displayWeight = kgValue => state.settings.unit === 'lb' ? Number(kgValue || 0) * 2.2046226218 : Number(kgValue || 0);
const storedWeight = shownValue => state.settings.unit === 'lb' ? Number(shownValue || 0) / 2.2046226218 : Number(shownValue || 0);
const locale = () => state?.settings?.appLanguage === 'en' ? 'en-US' : 'de-DE';
const fmtDate = (iso, opts = {
  day: '2-digit',
  month: 'short',
  year: 'numeric'
}) => new Date(iso + 'T12:00:00').toLocaleDateString(locale(), opts);
const fmtNum = n => new Intl.NumberFormat(locale(), {
  maximumFractionDigits: 1
}).format(n || 0);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[c]);
const kg = n => `${fmtNum(displayWeight(n))} ${state?.settings?.unit || 'kg'}`;
const freshState = () => ({
  schema: 3,
  exercises: catalog.map(e=>({...e,description:exerciseNameMap[e.id]?.cueDe||e.description})),
  plans: JSON.parse(JSON.stringify(seedPlans)).map((p, i) => ({
    ...p,
    active: i === 0,
    lineageId: p.id
  })),
  sessions: [],
  bodyEntries: [],
  activeWorkout: null,
  settings: {
    appLanguage: 'de',
    exerciseLanguage: 'de',
    language: 'de',
    unit: 'kg',
    defaultRest: 90,
    theme: 'light',
    calendarMode: 'month'
  },
  createdAt: new Date().toISOString()
});
let state,
  db,
  currentView = 'home',
  calDate = new Date(),
  selectedDay = todayISO(),
  progressRange = 'week',
  exerciseFilter = 'Alle',
  restRemaining = 90,
  restInterval = null,
  workoutInterval = null,
  dragId = null,
  dropTargetId = null;

function toast(msg) {
  const root = $('#toast-root');
  root.innerHTML = `<div class="toast">${esc(msg)}</div>`;
  setTimeout(() => root.innerHTML = '', 2400);
}

function exerciseById(id) {
  return state.exercises.find(e => e.id === id);
}

function exName(e) {
  const names = exerciseNameMap[e.id];
  const lang = state.settings.exerciseLanguage || 'de';
  return names?.[lang] || e[lang] || e.de || e.en || 'Übung';
}

function localTerm(value) {
  if (state.settings.appLanguage !== 'en') return value;
  const map = {
    'Brust': 'Chest',
    'Rücken': 'Back',
    'Schultern': 'Shoulders',
    'Bizeps': 'Biceps',
    'Trizeps': 'Triceps',
    'Beine': 'Legs',
    'Gesäß': 'Glutes',
    'Waden': 'Calves',
    'Bauch': 'Abs',
    'Unterarme': 'Forearms',
    'Ganzkörper': 'Full body',
    'Maschine': 'Machine',
    'Freihantel': 'Free weights',
    'Körpergewicht': 'Bodyweight',
    'Kabelzug': 'Cable',
    'Bilateral': 'Bilateral',
    'Unilateral': 'Unilateral',
    'Langhantel': 'Barbell',
    'Kurzhanteln': 'Dumbbells',
    'Kurzhantel': 'Dumbbell',
    'Klimmzugstange': 'Pull-up bar',
    'Brustpresse': 'Chest press',
    'Butterfly-Maschine': 'Pec deck',
    'Kabelzug': 'Cable machine',
    'Schulterpresse': 'Shoulder press',
    'Beinpresse': 'Leg press',
    'Beinstrecker': 'Leg extension',
    'Beinbeuger': 'Leg curl',
    'Wadenmaschine': 'Calf machine',
    'Multipresse': 'Smith machine',
    'Nicht angegeben': 'Not specified',
    'Einseitig': 'Unilateral',
    'Sonstige': 'Other'
  };
  return map[value] || value;
}

function allDays() {
  return state.plans.flatMap(p => p.days.map(d => ({
    ...d,
    planId: p.id,
    planName: p.name,
    version: p.version
  })));
}

function getPlanDay(planId, dayId) {
  const p = state.plans.find(x => x.id === planId);
  return p?.days.find(d => d.id === dayId);
}
let cloud;
