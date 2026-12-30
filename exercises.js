'use strict';


function renderExercises() {
  const q = ($('#exercise-search').value || '').toLowerCase();
  const list = state.exercises.filter(e => (exerciseFilter === 'Alle' || e.type === exerciseFilter || e.side === exerciseFilter) && [e.de, e.en, e.muscle, e.equipment, e.type].join(' ').toLowerCase().includes(q));
  $('#exercise-count').textContent = `${list.length} Übungen`;
  $('#exercise-list').innerHTML = list.map(e => `<article class="exercise-card"><div class="exercise-symbol">${e.type === 'Maschine' ? '▤' : e.type === 'Freihantel' ? '◈' : e.type === 'Kabelzug' ? '⌁' : '↗'}</div><strong data-no-translate>${esc(exName(e))}</strong><small>${esc(localTerm(e.muscle))} · ${esc(localTerm(e.type))}${e.side === 'Unilateral' ? ' · ' + (state.settings.appLanguage === 'en' ? 'Unilateral' : 'Einseitig') : ''}</small><small>ⓘ ${esc(localTerm(e.equipment))}</small><button class="text-btn" data-ex-info="${e.id}">Details ansehen →</button></article>`).join('') || '<div class="empty-state">Keine Übungen gefunden.</div>';
  $$('[data-ex-info]').forEach(b => b.onclick = () => showExerciseInfo(b.dataset.exInfo));
}

function showExerciseInfo(id) {
  const e = exerciseById(id);
  if (!e) return;
  openModal(`<h2 data-no-translate>${esc(exName(e))}</h2><div class="tag-row"><span class="tag">${esc(localTerm(e.muscle))}</span><span class="tag">${esc(localTerm(e.type))}</span><span class="tag">${esc(localTerm(e.side))}</span></div><div class="panel exercise-info"><b style="font-size:11px">Equipment</b><p>${esc(localTerm(e.equipment))}</p><b style="font-size:11px">Ausführung</b><p>${esc(exerciseNameMap[id]?.[state.settings.appLanguage === 'en' ? 'cueEn' : 'cueDe'] || e.description || '–')}</p></div><button class="btn btn-primary btn-block" id="modal-cancel">Schließen</button>`);
  $('#modal-cancel').onclick = closeModal;
}

function addExercise(onCreated = null) {
  openModal(`<h2>Eigene Übung</h2><label class="field-label">Name (Deutsch)</label><input id="custom-de" class="field" placeholder="z. B. Kabelrudern eng"><label class="field-label">Name (Englisch, optional)</label><input id="custom-en" class="field" placeholder="Close-Grip Cable Row"><label class="field-label">Muskelgruppe</label><select id="custom-muscle" class="field">${['Brust', 'Rücken', 'Schultern', 'Bizeps', 'Trizeps', 'Beine', 'Gesäß', 'Waden', 'Bauch', 'Unterarme', 'Ganzkörper'].map(x => `<option>${x}</option>`).join('')}</select><label class="field-label">Equipment / Typ</label><select id="custom-type" class="field"><option>Maschine</option><option>Freihantel</option><option>Körpergewicht</option><option>Kabelzug</option><option>Sonstiges</option></select><label class="field-label">Equipment-Info</label><input id="custom-equipment" class="field" placeholder="z. B. Kabelzug, enger Griff"><label class="field-label">Ausführung</label><select id="custom-side" class="field"><option>Bilateral</option><option>Unilateral</option></select><div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">Abbrechen</button><button class="btn btn-primary" id="save-custom-ex">Speichern</button></div>`);
  $('#modal-cancel').onclick = closeModal;
  $('#save-custom-ex').onclick = () => {
    const de = $('#custom-de').value.trim();
    if (!de) {
      toast('Bitte einen Namen eingeben');
      return;
    }
    if (state.exercises.some(x => x.de.toLowerCase() === de.toLowerCase())) return toast('Übung bereits vorhanden');
    state.exercises.push({
      id: uid(),
      de,
      en: $('#custom-en').value.trim() || de,
      muscle: $('#custom-muscle').value,
      type: $('#custom-type').value,
      equipment: $('#custom-equipment').value.trim() || 'Nicht angegeben',
      side: $('#custom-side').value,
      weightMode: 'external',
      description: 'Eigene Übung.'
    });
    saveState();
    closeModal();
    renderExercises();
    toast('Übung hinzugefügt');
    if (onCreated) onCreated(state.exercises.at(-1));
  };
}

function splitRule(name) {
  const n = name.toLowerCase();
  if (/push|drück/.test(n)) return e => ['Brust', 'Trizeps', 'Schultern'].includes(e.muscle) && !rear(e);
  if (/pull|zug/.test(n)) return e => ['Rücken', 'Bizeps', 'Unterarme'].includes(e.muscle) || rear(e);
  if (/legs?|beine?|unterkörper|lower|^uk\b/.test(n)) return e => ['Beine', 'Gesäß', 'Waden'].includes(e.muscle);
  if (/oberkörper|upper|^ok\b/.test(n)) return e => ['Rücken', 'Bizeps', 'Unterarme', 'Brust', 'Trizeps', 'Schultern'].includes(e.muscle);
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
 <div class="modal-list" id="picker-list"></div>
 <button class="btn btn-outline btn-block" id="picker-custom">＋ Eigene Übung erstellen</button></div>`);
  let filter = rule;
  const render = () => {
    const q = $('#picker-search').value.toLowerCase().trim();
    const list = state.exercises.filter(e => (!filter || filter(e)) && [e.de, e.en, e.muscle, localTerm(e.muscle), e.type, e.equipment, e.side].join(' ').toLowerCase().includes(q));
    const box = $('#picker-list');
    box.scrollTop = 0;
    box.innerHTML = list.map(e => `<button class="modal-exercise" data-pick="${e.id}"><span><strong data-no-translate>${esc(exName(e))}</strong><small>${esc(localTerm(e.muscle))} · ${esc(localTerm(e.type))}</small></span><b>＋</b></button>`).join('') || '<p>Keine Treffer.</p>';
  };
  if (rule) {
    const choose = matching => {
      filter = matching ? rule : null;
      $('#matches').classList.toggle('selected', matching);
      $('#all-options').classList.toggle('selected', !matching);
      render();
    };
    $('#matches').onclick = () => choose(true);
    $('#all-options').onclick = () => choose(false);
  }
  $('#picker-list').onclick = e => {
    const b = e.target.closest('[data-pick]');
    if (!b) return;
    const item = exerciseById(b.dataset.pick);
    closeModal();
    onPick(item);
  };
  $('#picker-search').oninput = render;
  $('#picker-close').onclick = back;
  $('.modal-backdrop').onclick = e => {
    if (e.target === e.currentTarget) back();
  };
  $('#picker-custom').onclick = () => {
    addExercise(onPick);
    $('#modal-cancel').onclick = () => openExercisePicker(onPick, day, back);
  };
  render();
}
