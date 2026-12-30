'use strict';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const uid = () =>
  crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2);
const localISODate = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const todayISO = () => localISODate();
const sessionDate = (s) => localISODate(new Date(s.startedAt));
const displayWeight = (kgValue) =>
  state.settings.unit === 'lb' ? Number(kgValue || 0) * 2.2046226218 : Number(kgValue || 0);
const storedWeight = (shownValue) =>
  state.settings.unit === 'lb' ? Number(shownValue || 0) / 2.2046226218 : Number(shownValue || 0);
const locale = () => (state?.settings?.appLanguage === 'en' ? 'en-US' : 'de-DE');
const fmtDate = (
  iso,
  opts = {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }
) => new Date(iso + 'T12:00:00').toLocaleDateString(locale(), opts);
const fmtNum = (n) =>
  new Intl.NumberFormat(locale(), {
    maximumFractionDigits: 1
  }).format(n || 0);
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      })[c]
  );
const kg = (n) => `${fmtNum(displayWeight(n))} ${state?.settings?.unit || 'kg'}`;
const freshState = () => ({
  schema: 3,
  exercises: catalog.map((e) => ({ ...e, description: exerciseNameMap[e.id]?.cueDe || e.description })),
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
  setTimeout(() => (root.innerHTML = ''), 2400);
}

function exerciseById(id) {
  return state.exercises.find((e) => e.id === id);
}

function exName(e) {
  const names = exerciseNameMap[e.id];
  const lang = state.settings.exerciseLanguage || 'de';
  return names?.[lang] || e[lang] || e.de || e.en || 'Übung';
}

function localTerm(value) {
  if (state.settings.appLanguage !== 'en') return value;
  const map = {
    Brust: 'Chest',
    Rücken: 'Back',
    Schultern: 'Shoulders',
    Bizeps: 'Biceps',
    Trizeps: 'Triceps',
    Beine: 'Legs',
    Gesäß: 'Glutes',
    Waden: 'Calves',
    Bauch: 'Abs',
    Unterarme: 'Forearms',
    Ganzkörper: 'Full body',
    Sonstiges: 'Other',
    Maschine: 'Machine',
    Freihantel: 'Free weights',
    Körpergewicht: 'Bodyweight',
    Band: 'Band',
    Abduktorenmaschine: 'Hip abduction machine',
    Adduktorenmaschine: 'Hip adduction machine',
    Bank: 'Bench',
    'Belt-Squat-Maschine': 'Belt squat machine',
    'Breiter Griff am Kabelzug': 'Wide cable attachment',
    'Butterfly reverse': 'Reverse pec deck',
    'Dip-Barren': 'Dip bars',
    Doppelseilzug: 'Dual pulley',
    'Einarmige Brustpresse': 'Single-arm chest press',
    'Einarmiger Kabelzug': 'Single cable',
    'Einarmiger Latzug': 'Single-arm lat pulldown',
    'GHD-Bank': 'GHD bench',
    Gewichtsscheibe: 'Weight plate',
    Gewichtsschlitten: 'Weighted sled',
    'Hackenschmidt-Maschine': 'Hack squat machine',
    'Kabelzug hinter dem Körper': 'Cable behind the body',
    'Kabelzug hoch': 'High pulley',
    'Kabelzug tief': 'Low pulley',
    'Kickback-Maschine': 'Kickback machine',
    Klimmzugmaschine: 'Assisted pull-up machine',
    'Konvergierende Brustpresse': 'Converging chest press',
    'Landmine / Langhantel': 'Landmine / barbell',
    'Langhantel / Erhöhung': 'Barbell / platform',
    'Langhantel / TRX': 'Barbell / TRX',
    Latzug: 'Lat pulldown',
    'Latzug mit Parallelgriff': 'Neutral grip lat pulldown',
    'Latzug mit Untergriff': 'Underhand lat pulldown',
    'Nordic-Hamstring-Halter': 'Nordic curl anchor',
    Parallelgriffe: 'Parallel grips',
    'Pendulum-Squat-Maschine': 'Pendulum squat machine',
    'Plate-Loaded Schulterpresse': 'Plate-loaded shoulder press',
    'Pullover-Maschine': 'Pullover machine',
    'Reverse-Fly-Maschine': 'Reverse fly machine',
    'Reverse-Hyper-Maschine': 'Reverse hyper machine',
    Rudergerät: 'Row machine',
    'Rudergerät mit breitem Griff': 'Wide-grip row machine',
    'Rudergerät mit engem Griff': 'Narrow-grip row machine',
    Rückenstreckerbank: 'Back extension bench',
    'SZ-Griff am Kabelzug': 'Cable EZ bar',
    'SZ-Stange': 'EZ bar',
    'Schrägbank-Brustpresse': 'Incline chest press',
    Scottbank: 'Preacher bench',
    'Seil am Kabelzug': 'Cable rope',
    'Sissy-Squat-Maschine': 'Sissy squat machine',
    'Sitzende Wadenmaschine': 'Seated calf raise machine',
    'T-Bar-Rudergerät': 'T-bar row machine',
    'Tiefer Kabelzug': 'Low pulley',
    'V-Griff am Kabelzug': 'V-bar cable attachment',
    'Zwei tiefe Kabelzüge': 'Two low pulleys',
    Bilateral: 'Bilateral',
    Unilateral: 'Unilateral',
    Langhantel: 'Barbell',
    Kurzhanteln: 'Dumbbells',
    Kurzhantel: 'Dumbbell',
    Klimmzugstange: 'Pull-up bar',
    Brustpresse: 'Chest press',
    'Butterfly-Maschine': 'Pec deck',
    Kabelzug: 'Cable machine',
    Schulterpresse: 'Shoulder press',
    Beinpresse: 'Leg press',
    Beinstrecker: 'Leg extension',
    Beinbeuger: 'Leg curl',
    Wadenmaschine: 'Calf machine',
    Multipresse: 'Smith machine',
    'Nicht angegeben': 'Not specified',
    Einseitig: 'Unilateral',
    Sonstige: 'Other'
  };
  return Object.hasOwn(map, value) ? map[value] : value;
}

function allDays() {
  return state.plans.flatMap((p) =>
    p.days.map((d) => ({
      ...d,
      planId: p.id,
      planName: p.name,
      version: p.version
    }))
  );
}

function getPlanDay(planId, dayId) {
  const p = state.plans.find((x) => x.id === planId);
  return p?.days.find((d) => d.id === dayId);
}
let cloud;
