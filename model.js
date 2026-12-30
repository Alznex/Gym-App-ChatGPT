'use strict';

// Stable ids are shared by plans, history, cloud and the translated catalog.
const canonicalId = (id) =>
  id === 'ex-extra-66' ? 'ex-extra-70' : id === 'ex-extra-120' ? 'ex-extra-16' : id;
const catalog = [...baseExercises, ...extraExercises, ...newExercises].filter(
  (e) => canonicalId(e.id) === e.id
);
const builtins = new Set(catalog.map((e) => e.id));
const copy = (x) => JSON.parse(JSON.stringify(x));
const completed = (s) => s.done !== false && s.reps > 0;
const workSets = (w) => w.exercises.flatMap((x) => x.sets.filter(completed));

function totals(w) {
  const sets = workSets(w);
  return {
    volume: sets.reduce((n, s) => n + s.weight * s.reps, 0),
    completedSets: sets.length
  };
}

function requireValid(value) {
  if (!value) throw Error('invalid');
}
const validId = (id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id);

function collection(arr) {
  requireValid(Array.isArray(arr));
  const ids = new Set();
  for (const x of arr) {
    requireValid(validId(x?.id) && !ids.has(x.id));
    ids.add(x.id);
  }
}
const numeric = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
const textValue = (v) => typeof v === 'string' && v.length <= 5000;

function normalizeState(input) {
  const x = copy(input);
  requireValid(
    [1, 2, 3].includes(x?.schema) &&
      x.settings &&
      typeof x.settings === 'object' &&
      !Array.isArray(x.settings)
  );
  const f = freshState(),
    settings = {
      ...f.settings,
      ...x.settings
    };
  requireValid(
    ['kg', 'lb'].includes(settings.unit) && numeric(settings.defaultRest) && settings.defaultRest <= 3600
  );
  for (const key of ['appLanguage', 'exerciseLanguage']) requireValid(['en', 'de'].includes(settings[key]));
  requireValid(['light', 'dark'].includes(settings.theme));
  if (settings.favorites != null)
    requireValid(Array.isArray(settings.favorites) && settings.favorites.every(validId));
  collection(x.exercises);
  collection(x.plans);
  collection(x.sessions);
  const own = x.exercises.filter((e) => !builtins.has(canonicalId(e.id)));
  for (const e of own) requireValid([e.de, e.en, e.type, e.muscle, e.equipment, e.side].every(textValue));
  const exercises = [...f.exercises, ...own],
    known = new Set(exercises.map((e) => e.id));
  const ref = (e) => {
    e.exerciseId = canonicalId(e.exerciseId);
    requireValid(known.has(e.exerciseId));
  };
  let activePlan = false;
  for (const p of x.plans) {
    requireValid(textValue(p.name) && Number.isInteger(p.version) && p.version >= 1);
    p.lineageId = p.lineageId || p.id;
    requireValid(validId(p.lineageId));
    p.active = Boolean(p.active && !activePlan);
    activePlan ||= p.active;
    collection(p.days);
    for (const d of p.days) {
      requireValid(textValue(d.name) && Array.isArray(d.exercises));
      for (const e of d.exercises) {
        ref(e);
        delete e.reps;
        e.rest ??= settings.defaultRest;
        requireValid(
          Number.isInteger(e.sets) && e.sets > 0 && e.sets <= 100 && numeric(e.rest) && e.rest <= 3600
        );
      }
    }
  }
  function workout(w, active) {
    if (w.family != null) requireValid(validId(w.family));
    requireValid(
      validId(w.id) &&
        textValue(w.dayName) &&
        textValue(w.planName) &&
        textValue(w.startedAt) &&
        Number.isFinite(Date.parse(w.startedAt)) &&
        Array.isArray(w.exercises)
    );
    requireValid(w.planVersion == null || Number.isInteger(w.planVersion));
    if (active) collection(w.exercises);
    for (const e of w.exercises) {
      ref(e);
      requireValid(Array.isArray(e.sets));
      e.rest ??= settings.defaultRest;
      requireValid(numeric(e.rest) && e.rest <= 3600);
      for (const s of e.sets) {
        requireValid(
          numeric(s.weight) &&
            numeric(s.reps) &&
            Number.isInteger(s.reps) &&
            [true, false, undefined].includes(s.done)
        );
        s.done = s.done ?? (!active && s.reps > 0);
      }
    }
    if (!active) {
      requireValid(numeric(w.duration));
      Object.assign(w, totals(w));
      requireValid(numeric(w.volume));
    } else if (w.timer)
      requireValid(numeric(w.timer.seconds) && w.timer.seconds <= 3600 && numeric(w.timer.end));
  }
  for (const w of x.sessions) workout(w, false);
  if (x.activeWorkout) {
    workout(x.activeWorkout, true);
    requireValid(!x.sessions.some((s) => s.id === x.activeWorkout.id));
  }
  const bodyEntries = x.bodyEntries ?? [];
  collection(bodyEntries);
  for (const item of bodyEntries)
    requireValid(
      textValue(item.date) &&
        /^\d{4}-\d\d-\d\d$/.test(item.date) &&
        Number.isFinite(Date.parse(item.date)) &&
        item.values &&
        typeof item.values === 'object' &&
        !Array.isArray(item.values) &&
        Object.values(item.values).every(numeric)
    );
  requireValid(textValue(x.createdAt) && Number.isFinite(Date.parse(x.createdAt)));
  return {
    schema: 3,
    exercises,
    plans: x.plans,
    sessions: x.sessions,
    bodyEntries,
    activeWorkout: x.activeWorkout ?? null,
    settings,
    createdAt: x.createdAt
  };
}
// System exercises are reconstructed from the bundled catalog on every device.

function compactState(x) {
  return {
    ...x,
    exercises: x.exercises.filter((e) => !builtins.has(e.id))
  };
}

function mergeHistory(local, other) {
  if (local.activeWorkout || other.activeWorkout || local.createdAt !== other.createdAt) return null;
  const header = (x) =>
    JSON.stringify({
      ...x,
      sessions: [],
      bodyEntries: []
    });
  if (header(local) !== header(other)) return null;
  const merged = copy(local);
  for (const key of ['sessions', 'bodyEntries']) {
    const map = new Map(local[key].map((e) => [e.id, e]));
    for (const item of other[key]) {
      if (map.has(item.id) && JSON.stringify(map.get(item.id)) !== JSON.stringify(item)) return null;
      map.set(item.id, item);
    }
    merged[key] = [...map.values()].sort(
      (a, b) => (a.startedAt || a.date).localeCompare(b.startedAt || b.date) || a.id.localeCompare(b.id)
    );
  }
  return merged;
}
