'use strict';

function renderExercises() {
  const q = ($('#exercise-search').value || '').toLowerCase();
  setupFilters();
  const list = filtered(libraryFilter, q).filter(
    (e) => exerciseFilter === 'Alle' || e.type === exerciseFilter || e.side === exerciseFilter
  );
  $('#exercise-count').textContent = `${list.length} Übungen`;
  $('#exercise-list').innerHTML =
    list
      .map(
        (e) =>
          `<article class="exercise-card"><div class="exercise-cap"><div class="exercise-symbol">${e.type === 'Maschine' ? '▤' : e.type === 'Freihantel' ? '◈' : e.type === 'Kabelzug' ? '⌁' : '↗'}</div><button class="star" data-star="${e.id}" aria-pressed="${favorite(e.id)}" aria-label="${tr('Favorit', 'Favorite')}">${favorite(e.id) ? '★' : '☆'}</button></div><strong data-no-translate>${esc(exName(e))}</strong><small>${esc(localTerm(e.muscle))} · ${esc(localTerm(e.type))}${e.side === 'Unilateral' ? ' · ' + (state.settings.appLanguage === 'en' ? 'Unilateral' : 'Einseitig') : ''}</small><small>ⓘ ${esc(localTerm(e.equipment))}</small><button class="text-btn" data-ex-info="${e.id}">Details ansehen →</button></article>`
      )
      .join('') || '<div class="empty-state">Keine Übungen gefunden.</div>';
  $$('[data-star]').forEach(
    (b) =>
      (b.onclick = () => {
        const id = b.dataset.star,
          ids = new Set(state.settings.favorites || []);
        ids.has(id) ? ids.delete(id) : ids.add(id);
        state.settings.favorites = [...ids];
        saveState();
        renderExercises();
      })
  );
  $$('[data-ex-info]').forEach((b) => (b.onclick = () => showExerciseInfo(b.dataset.exInfo)));
}

function showExerciseInfo(id) {
  const e = exerciseById(id);
  if (!e) return;
  openModal(`<h2 data-no-translate>${esc(exName(e))}</h2><div class="tag-row"><span class="tag">${esc(localTerm(e.muscle))}</span><span class="tag">${esc(localTerm(e.type))}</span><span class="tag">${esc(localTerm(e.side))}</span></div>${illustration(e)}<div class="panel exercise-info"><b style="font-size:11px">Equipment</b><p>${esc(localTerm(e.equipment))}</p><b style="font-size:11px">Ausführung</b><p>${esc(exerciseNameMap[id]?.[state.settings.appLanguage === 'en' ? 'cueEn' : 'cueDe'] || e.description || '–')}</p></div>
 ${!builtins.has(id) ? `<div class="modal-actions"><button class="btn btn-outline" id="modify">Bearbeiten</button><button class="btn btn-danger-outline" id="erase">Löschen</button></div>` : ''}
 <details><summary>${tr('Alternativen', 'Alternatives')} · ${esc(localTerm(e.muscle))}</summary>${state.exercises
   .filter((x) => !x.archived && x.id !== id && x.muscle === e.muscle)
   .map(
     (x) =>
       `<button class="modal-exercise" data-alternative="${x.id}" data-no-translate>${esc(exName(x))}</button>`
   )
   .join('')}</details>
 <button class="btn btn-primary btn-block" id="modal-cancel">Schließen</button>`);
  $('#modal-cancel').onclick = closeModal;
  const picture = $('.modal figure img');
  if (picture) picture.onerror = () => (picture.closest('figure').hidden = true);
  $$('[data-alternative]').forEach((b) => (b.onclick = () => showExerciseInfo(b.dataset.alternative)));
  if (!builtins.has(id)) {
    $('#modify').onclick = () => addExercise(null, e);
    $('#erase').onclick = () => removeCustom(id);
  }
}

function addExercise(onCreated = null, existing = null) {
  openModal(
    `<h2>Eigene Übung</h2><label class="field-label">Name (Deutsch)</label><input id="custom-de" class="field" placeholder="z. B. Kabelrudern eng"><label class="field-label">Name (Englisch, optional)</label><input id="custom-en" class="field" placeholder="Close-Grip Cable Row"><label class="field-label">Muskelgruppe</label><select id="custom-muscle" class="field">${['Brust', 'Rücken', 'Schultern', 'Bizeps', 'Trizeps', 'Beine', 'Gesäß', 'Waden', 'Bauch', 'Unterarme', 'Ganzkörper'].map((x) => `<option value="${x}">${esc(localTerm(x))}</option>`).join('')}</select><label class="field-label">Equipment / Typ</label><select id="custom-type" class="field"><option value="Maschine">Maschine</option><option value="Freihantel">Freihantel</option><option value="Körpergewicht">Körpergewicht</option><option value="Kabelzug">Kabelzug</option><option value="Sonstiges">Sonstiges</option></select><label class="field-label">Equipment-Info</label><input id="custom-equipment" class="field" placeholder="z. B. Kabelzug, enger Griff"><label class="field-label">${tr('Seiten', 'Sides')}</label><select id="custom-side" class="field"><option value="Bilateral">Bilateral</option><option value="Unilateral">Unilateral</option></select><label class="field-label">Ausführung</label><textarea class="field" id="custom-description" maxlength="2000"></textarea><div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">Abbrechen</button><button class="btn btn-primary" id="save-custom-ex">Speichern</button></div>`
  );
  $('#modal-cancel').onclick = closeModal;
  if (existing)
    for (const key of ['de', 'en', 'type', 'muscle', 'equipment', 'side', 'description'])
      $('#custom-' + key).value = existing[key] || '';
  $('#save-custom-ex').onclick = async () => {
    const de = $('#custom-de').value.trim();
    if (!de) {
      toast('Bitte einen Namen eingeben');
      return;
    }
    if (
      state.exercises.some(
        (x) => !x.archived && x.id !== existing?.id && x.de.toLowerCase() === de.toLowerCase()
      )
    )
      return toast('Übung bereits vorhanden');
    const entry = {
      id: existing?.id || uid(),
      de,
      en: $('#custom-en').value.trim() || de,
      muscle: $('#custom-muscle').value,
      type: $('#custom-type').value,
      equipment: $('#custom-equipment').value.trim() || 'Nicht angegeben',
      side: $('#custom-side').value,
      weightMode: 'external',
      description: $('#custom-description').value.trim()
    };
    const next = copy(state);
    if (existing)
      Object.assign(
        next.exercises.find((x) => x.id === existing.id),
        entry
      );
    else next.exercises.push(entry);
    if (!(await commitEdit(next, 'Vor Übungsänderung'))) return;
    closeModal();
    renderExercises();
    if (onCreated) onCreated(exerciseById(entry.id));
    else toast(tr('Übung gespeichert', 'Exercise saved'));
  };
}

function splitRule(name) {
  const n = name.toLowerCase();
  if (/push|drück/.test(n)) return (e) => ['Brust', 'Trizeps', 'Schultern'].includes(e.muscle) && !rear(e);
  if (/pull|zug/.test(n)) return (e) => ['Rücken', 'Bizeps', 'Unterarme'].includes(e.muscle) || rear(e);
  if (/legs?|beine?|unterkörper|lower|^uk\b/.test(n))
    return (e) => ['Beine', 'Gesäß', 'Waden'].includes(e.muscle);
  if (/oberkörper|upper|^ok\b/.test(n))
    return (e) => ['Rücken', 'Bizeps', 'Unterarme', 'Brust', 'Trizeps', 'Schultern'].includes(e.muscle);
  return null;
}

function rear(e) {
  return /reverse (butterfly|fly|cable)|face[ -]pull|vorgebeugt/i.test(e.de);
}

function openExercisePicker(onPick, day = '', back = closeModal) {
  const rule = splitRule(day);
  const en = state.settings.appLanguage === 'en';
  openModal(`<div class="picker"><div class="section-head"><h2>Übung hinzufügen</h2><button class="modal-close" id="picker-close" aria-label="Schließen">×</button></div>
 ${rule ? `<div class="segmented" data-no-translate><button id="matches" class="selected">${en ? 'Suggested' : 'Passend'}</button><button id="all-options">${en ? 'All exercises' : 'Alle Übungen'}</button></div>` : ''}
 <div class="search-wrap"><span>⌕</span><input id="picker-search" placeholder="Übung suchen…"></div>
 <details><summary>Filter</summary><div id="pick-filters"></div></details><div class="modal-list" id="picker-list"></div>
 <button class="btn btn-outline btn-block" id="picker-custom">＋ Eigene Übung erstellen</button></div>`);
  let filter = rule;
  const opts = {};
  const render = () => {
    const q = $('#picker-search').value.toLowerCase().trim();
    const list = filtered(opts, q).filter((e) => !filter || filter(e));
    const box = $('#picker-list');
    box.scrollTop = 0;
    box.innerHTML =
      list
        .map(
          (e) =>
            `<button class="modal-exercise" data-pick="${e.id}"><span><strong data-no-translate>${esc(exName(e))}</strong><small>${esc(localTerm(e.muscle))} · ${esc(localTerm(e.type))}</small></span><b>＋</b></button>`
        )
        .join('') || '<p>Keine Treffer.</p>';
  };
  if (rule) {
    const choose = (matching) => {
      filter = matching ? rule : null;
      $('#matches').classList.toggle('selected', matching);
      $('#all-options').classList.toggle('selected', !matching);
      render();
    };
    $('#matches').onclick = () => choose(true);
    $('#all-options').onclick = () => choose(false);
  }
  $('#picker-list').onclick = (e) => {
    const b = e.target.closest('[data-pick]');
    if (!b) return;
    const item = exerciseById(b.dataset.pick);
    closeModal();
    onPick(item);
  };
  mountFilters($('#pick-filters'), opts, render);
  $('#picker-search').oninput = render;
  $('#picker-close').onclick = back;
  $('.modal-backdrop').onclick = (e) => {
    if (e.target === e.currentTarget) back();
  };
  $('#picker-custom').onclick = () => {
    addExercise(onPick);
    $('#modal-cancel').onclick = () => openExercisePicker(onPick, day, back);
  };
  render();
}

const libraryFilter = {};
const favorite = (id) => state.settings.favorites?.includes(id) || false;
function filtered(options, q) {
  const recent = new Set(
    [...state.sessions]
      .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
      .slice(0, 5)
      .flatMap((w) => w.exercises.filter((x) => x.sets.some(completed)).map((x) => x.exerciseId))
  );
  return state.exercises.filter(
    (e) =>
      !e.archived &&
      (!options.muscle || options.muscle === e.muscle) &&
      (!options.type || options.type === e.type) &&
      (!options.side || options.side === e.side) &&
      (!options.hs || /Hammer Strength/i.test(e.equipment)) &&
      (!options.group ||
        (options.group === 'fav' && favorite(e.id)) ||
        (options.group === 'recent' && recent.has(e.id)) ||
        (options.group === 'own' && !builtins.has(e.id))) &&
      [
        e.de,
        e.en,
        e.muscle,
        e.type,
        e.equipment,
        e.side,
        localTerm(e.muscle),
        localTerm(e.equipment),
        localTerm(e.type)
      ]
        .join(' ')
        .toLowerCase()
        .includes(q.trim())
  );
}
function mountFilters(box, options, render) {
  const fields = {
    group: [
      tr('Alle Übungen', 'All exercises'),
      ['fav', tr('Favoriten', 'Favorites')],
      ['recent', tr('Letzte 5 Trainings', 'Last 5 workouts')],
      ['own', tr('Eigene', 'Custom')]
    ],
    muscle: [
      tr('Muskelgruppe', 'Muscle group'),
      ...[...new Set(state.exercises.map((e) => e.muscle))].map((x) => [x, localTerm(x)])
    ],
    type: ['Equipment', ...[...new Set(state.exercises.map((e) => e.type))].map((x) => [x, localTerm(x)])],
    side: [
      tr('Ausführung', 'Sides'),
      ['Unilateral', tr('Einseitig', 'Unilateral')],
      ['Bilateral', tr('Beidseitig', 'Bilateral')]
    ]
  };
  box.innerHTML = `<div class="filter-grid" data-no-translate>${Object.entries(fields)
    .map(
      ([k, [label, ...list]]) =>
        `<select aria-label="${label}" class="field" data-option="${k}"><option value="">${label}</option>${list.map(([val, name]) => `<option value="${esc(val)}" ${options[k] === val ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select>`
    )
    .join(
      ''
    )}<label><input type="checkbox" data-option="hs" ${options.hs ? 'checked' : ''}> Hammer Strength</label><button class="text-btn" data-clear>${tr('Zurücksetzen', 'Clear')}</button></div>`;
  box.onchange = (e) => {
    const el = e.target;
    options[el.dataset.option] = el.type === 'checkbox' ? el.checked : el.value;
    render();
  };
  box.querySelector('[data-clear]').onclick = () => {
    Object.keys(options).forEach((k) => delete options[k]);
    mountFilters(box, options, render);
    render();
  };
}
function setupFilters() {
  const box = $('#library-options');
  if (box.dataset.lang !== locale()) {
    box.dataset.lang = locale();
    mountFilters(box, libraryFilter, renderExercises);
  }
}
async function removeCustom(id) {
  const inUse = (x) => x?.exercises.some((e) => e.exerciseId === id);
  if (
    inUse(state.activeWorkout) ||
    latestPlanVersions().some((p) => p.days.some(inUse)) ||
    Object.values(drafts()).some((x) => x.draft.days.some(inUse))
  )
    return toast(
      tr('Zuerst aus Training, Plan oder Entwurf entfernen.', 'Remove from workout, plan or draft first.')
    );
  if (
    !confirm(
      tr(
        'Eigene Übung löschen? Die Historie bleibt erhalten.',
        'Delete custom exercise? History will be kept.'
      )
    )
  )
    return;
  const next = copy(state);
  if (state.sessions.some(inUse) || state.plans.some((p) => p.days.some(inUse)))
    next.exercises.find((e) => e.id === id).archived = true;
  else next.exercises = next.exercises.filter((e) => e.id !== id);
  next.settings.favorites = (next.settings.favorites || []).filter((v) => v !== id);
  if (await commitEdit(next, 'Vor Übungslöschung')) {
    closeModal();
    renderExercises();
  }
}
function illustration(e) {
  if (!Object.hasOwn(photos, e.id)) return '';
  const [path, author, license, url, title] = photos[e.id];
  const [name, slug] = [
    null,
    ['CC BY-SA 3.0', 'licenses/by-sa/3.0'],
    ['CC BY-SA 4.0', 'licenses/by-sa/4.0'],
    ['CC0', 'publicdomain/zero/1.0'],
    ['CC BY 4.0', 'licenses/by/4.0']
  ][license];
  return `<figure data-no-translate><img src="./${path}" alt="${esc(exName(e))}"><figcaption><a href="${esc(url)}" target="_blank" rel="noopener">${esc(title)}</a> · ${esc(author)} / wger · <a href="https://creativecommons.org/${slug}/" target="_blank" rel="noopener">${name}</a></figcaption></figure>`;
}
