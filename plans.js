'use strict';


function latestPlanVersions() {
  const byLineage = new Map();
  state.plans.forEach(p => {
    const key = p.lineageId || p.id;
    const old = byLineage.get(key);
    if (!old || Number(p.version || 1) > Number(old.version || 1)) byLineage.set(key, p);
  });
  return [...byLineage.values()].sort((a, b) => Number(!!b.active) - Number(!!a.active) || a.name.localeCompare(b.name, 'de'));
}

function setActivePlan(planId) {
  state.plans.forEach(p => p.active = !!planId && p.id === planId);
  saveState();
  renderPlans();
  if (currentView === 'home') renderHome();
}

function deletePlanFamily(planId) {
  const plan = state.plans.find(p => p.id === planId);
  if (!plan) return;
  const lineage = plan.lineageId || plan.id;
  const count = state.plans.filter(p => (p.lineageId || p.id) === lineage).length;
  if (!confirm(`„${plan.name}“ wirklich löschen? Dabei werden ${count} gespeicherte Version${count === 1 ? '' : 'en'} dieses Plans entfernt. Bereits absolvierte Workouts in der Historie bleiben erhalten.`)) return;
  state.plans = state.plans.filter(p => (p.lineageId || p.id) !== lineage);
  saveState();
  renderPlans();
  if (currentView === 'home') renderHome();
  toast('Trainingsplan gelöscht');
}

function renderPlans() {
  $('#plans-list').innerHTML = state.plans.length ? latestPlanVersions().map(p => {
    const lineage = p.lineageId || p.id,
      versions = state.plans.filter(x => (x.lineageId || x.id) === lineage).length;
    return `<article class="list-card"><div class="plan-card"><div><strong>${esc(p.name)}</strong><small>Version ${p.version} · ${versions} gespeicherte Version${versions === 1 ? '' : 'en'} · ${p.days.length} Trainingstage · ${p.active ? 'Aktiv' : 'Nicht aktiv'}</small><div class="tag-row">${p.days.map(d => `<span class="tag">${esc(d.name)}</span>`).join('')}</div></div><div class="plan-actions"><button class="btn btn-outline btn-small" data-edit-plan="${p.id}">Bearbeiten</button><button class="btn ${p.active ? 'btn-primary' : 'btn-outline'} btn-small" data-toggle-plan="${p.id}">${p.active ? 'Deaktivieren' : 'Aktivieren'}</button><button class="btn btn-danger-outline btn-small" data-delete-plan="${p.id}">Löschen</button></div></div></article>`;
  }).join('') : '<div class="empty-state">Noch keine Pläne vorhanden.</div>';
  $$('[data-edit-plan]').forEach(b => b.onclick = () => editPlan(b.dataset.editPlan));
  $$('[data-toggle-plan]').forEach(b => b.onclick = () => {
    const p = state.plans.find(x => x.id === b.dataset.togglePlan);
    if (!p) return;
    const activate = !p.active;
    setActivePlan(activate ? p.id : null);
    toast(activate ? 'Plan aktiviert' : 'Plan deaktiviert');
  });
  $$('[data-delete-plan]').forEach(b => b.onclick = () => deletePlanFamily(b.dataset.deletePlan));
}

function editPlan(id) {
  const original = state.plans.find(x => x.id === id);
  if (!original) return;
  const draft = JSON.parse(JSON.stringify(original));
  renderPlanEditor(draft, original);
}

function restorePlanVersion(versionId, currentId) {
  const source = state.plans.find(p => p.id === versionId),
    current = state.plans.find(p => p.id === currentId);
  if (!source || !current) return;
  if (!confirm(`Version ${source.version} als neue Version wiederherstellen? Die aktuelle Version bleibt erhalten.`)) return;
  const lineage = current.lineageId || current.id;
  const restored = JSON.parse(JSON.stringify(source));
  restored.id = uid();
  restored.lineageId = lineage;
  restored.version = Math.max(0, ...state.plans.filter(p => (p.lineageId || p.id) === lineage).map(p => Number(p.version) || 1)) + 1;
  restored.active = !!current.active;
  restored.days.forEach(d => {
    d.id = uid();
  });
  if (restored.active) state.plans.forEach(p => p.active = false);
  state.plans.push(restored);
  saveState();
  closeModal();
  renderPlans();
  toast(`Version ${source.version} als V${restored.version} wiederhergestellt`);
}

function renderPlanEditor(draft, original) {
  const lineage = original ? original.lineageId || original.id : null;
  const history = original ? state.plans.filter(p => (p.lineageId || p.id) === lineage).sort((a, b) => Number(b.version) - Number(a.version)) : [];
  const restoreHtml = history.length > 1 ? `<div class="plan-version-history"><h3>Frühere Versionen</h3><p>Eine alte Version wird als neue Version wiederhergestellt. Deine aktuelle Version bleibt erhalten.</p>${history.filter(v => v.id !== original.id).map(v => `<div class="modal-exercise"><div><strong>Version ${v.version}${v.active ? ' · Aktiv' : ''}</strong><small>${v.days.length} Trainingstage · ${esc(v.name)}</small></div><button class="btn btn-outline btn-small" data-restore-version="${v.id}">Wiederherstellen</button></div>`).join('')}</div>` : '';
  openModal(`<h2>${original ? 'Plan bearbeiten' : 'Neuen Trainingsplan erstellen'}</h2><p>${original ? 'Änderungen werden als neue Version gespeichert. Frühere Versionen kannst du unten gezielt wiederherstellen.' : 'Lege Trainingstage an und füge anschließend Übungen hinzu.'}</p><label class="field-label">Planname</label><input class="field" id="plan-version-name" value="${esc(draft.name)}"><div class="modal-list" id="plan-day-list">${draft.days.map(d => `<div class="modal-exercise"><div><strong>${esc(d.name)}</strong><small>${d.exercises.length} Übungen</small></div><button class="btn btn-outline btn-small" data-edit-day-draft="${d.id}">Bearbeiten</button></div>`).join('') || '<p>Noch keine Trainingstage angelegt.</p>'}</div><label class="field-label">Trainingstag hinzufügen</label><div style="display:flex;gap:7px"><input class="field" id="new-day-name" placeholder="z. B. Push" style="margin:0"><button class="btn btn-outline" id="add-plan-day">＋</button></div>${restoreHtml}<div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">Abbrechen</button><button class="btn btn-primary" id="save-plan-version">${original ? 'Änderungen als neue Version speichern' : 'Plan speichern'}</button></div>`);
  const syncName = () => {
    draft.name = $('#plan-version-name').value.trim() || draft.name;
  };
  $$('[data-edit-day-draft]').forEach(b => b.onclick = () => {
    syncName();
    editPlanDayDraft(draft, b.dataset.editDayDraft, () => renderPlanEditor(draft, original));
  });
  $$('[data-restore-version]').forEach(b => b.onclick = () => restorePlanVersion(b.dataset.restoreVersion, original.id));
  $('#add-plan-day').onclick = () => {
    syncName();
    const name = $('#new-day-name').value.trim();
    if (!name) {
      toast('Bitte einen Namen für den Trainingstag eingeben');
      return;
    }
    draft.days.push({
      id: uid(),
      name,
      exercises: []
    });
    renderPlanEditor(draft, original);
  };
  $('#modal-cancel').onclick = closeModal;
  $('#save-plan-version').onclick = () => {
    syncName();
    if (!draft.days.length) {
      toast('Lege mindestens einen Trainingstag an');
      return;
    }
    const final = JSON.parse(JSON.stringify(draft));
    final.id = uid();
    final.lineageId = original ? original.lineageId || original.id : draft.id;
    final.version = original ? Math.max(0, ...state.plans.filter(p => (p.lineageId || p.id) === final.lineageId).map(p => Number(p.version) || 1)) + 1 : 1;
    final.active = original ? !!original.active : !state.plans.some(p => p.active);
    final.days.forEach(d => {
      d.id = uid();
    });
    if (final.active) state.plans.forEach(p => p.active = false);
    state.plans.push(final);
    saveState();
    closeModal();
    renderPlans();
    toast(original ? 'Neue Planversion gespeichert' : 'Trainingsplan erstellt');
  };
}

function editPlanDayDraft(draft, dayId, returnToEditor) {
  const d = draft.days.find(x => x.id === dayId);
  if (!d) return;
  const render = () => {
    openModal(`<h2>${esc(d.name)} bearbeiten</h2><label class="field-label">Name des Trainingstags</label><input id="day-name" class="field" value="${esc(d.name)}"><div class="modal-list">${d.exercises.map((x, i) => {
      const e = exerciseById(x.exerciseId);
      return `<div class="modal-exercise" style="align-items:flex-start"><div style="flex:1;min-width:0"><strong>${esc(e ? exName(e) : 'Unbekannte Übung')}</strong><div style="display:grid;grid-template-columns:repeat(2,1fr);gap:5px;margin-top:7px"><label class="small">Sätze<input class="field" style="padding:7px;margin:3px 0" type="number" min="1" max="20" data-day-sets="${i}" value="${x.sets}"></label><label class="small">Pause s<input class="field" style="padding:7px;margin:3px 0" type="number" min="0" max="900" data-day-rest="${i}" value="${x.rest ?? state.settings.defaultRest}"></label></div></div><button class="btn btn-outline btn-small" data-remove-day-ex="${i}">×</button></div>`;
    }).join('') || '<p>Füge Übungen zu diesem Trainingstag hinzu.</p>'}</div><button class="btn btn-outline btn-block" id="day-add-ex">＋ Übung hinzufügen</button><div class="modal-actions"><button class="btn btn-outline" id="day-back">Zurück</button><button class="btn btn-primary" id="save-day-draft">Speichern</button></div>`);
    $$('[data-remove-day-ex]').forEach(b => b.onclick = () => {
      readInputs();
      d.exercises.splice(Number(b.dataset.removeDayEx), 1);
      render();
    });
    $('#day-add-ex').onclick = () => {
      readInputs();
      openExercisePicker(e => {
        d.exercises.push({
          exerciseId: e.id,
          sets: 3,
          rest: state.settings.defaultRest
        });
        render();
      }, d.name, render);
    };
    $('#day-back').onclick = () => {
      readInputs();
      d.name = $('#day-name').value.trim() || d.name;
      returnToEditor();
    };
    $('#save-day-draft').onclick = () => {
      readInputs();
      d.name = $('#day-name').value.trim() || d.name;
      returnToEditor();
    };
  };
  const readInputs = () => {
    d.name = $("#day-name").value.trim() || d.name;
    $$('[data-day-sets]').forEach(el => d.exercises[Number(el.dataset.daySets)].sets = Math.max(1, Math.min(20, Math.floor(Number(el.value)) || 3)));
    $$('[data-day-rest]').forEach(el => d.exercises[Number(el.dataset.dayRest)].rest = Math.max(0, Math.min(900, Number(el.value) || 0)));
  };
  render();
}

function addPlan() {
  openModal(`<h2>Neuen Trainingsplan erstellen</h2><p>Gib deinem Split einen Namen.</p><label class="field-label">Planname</label><input id="new-plan-name" class="field" placeholder="z. B. Mein 4er Split"><div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">Abbrechen</button><button class="btn btn-primary" id="create-plan">Weiter</button></div>`);
  $('#modal-cancel').onclick = closeModal;
  $('#create-plan').onclick = () => {
    const name = $('#new-plan-name').value.trim();
    if (!name) {
      toast('Bitte einen Namen eingeben');
      return;
    }
    const draft = {
      id: uid(),
      name,
      version: 1,
      active: !state.plans.some(p => p.active),
      days: []
    };
    renderPlanEditor(draft, null);
  };
}
