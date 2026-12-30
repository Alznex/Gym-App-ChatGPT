'use strict';

function latestPlanVersions() {
  const byLineage = new Map();
  state.plans.forEach((p) => {
    const key = p.lineageId || p.id;
    const old = byLineage.get(key);
    if (!old || Number(p.version || 1) > Number(old.version || 1)) byLineage.set(key, p);
  });
  return [...byLineage.values()].sort(
    (a, b) => Number(!!b.active) - Number(!!a.active) || a.name.localeCompare(b.name, 'de')
  );
}

function setActivePlan(planId) {
  state.plans.forEach((p) => (p.active = !!planId && p.id === planId));
  saveState();
  renderPlans();
  if (currentView === 'home') renderHome();
}

async function deletePlanFamily(planId) {
  const plan = state.plans.find((p) => p.id === planId);
  if (!plan) return;
  const lineage = plan.lineageId || plan.id;
  const count = state.plans.filter((p) => (p.lineageId || p.id) === lineage).length;
  if (
    !confirm(
      tr(
        `„${plan.name}“ mit allen Versionen (${count}) löschen? Deine Historie bleibt erhalten.`,
        `Delete “${plan.name}” and all versions (${count})? Your history will be kept.`
      )
    )
  )
    return;
  const next = copy(state);
  for (const w of [...next.sessions, next.activeWorkout].filter(Boolean)) {
    if (next.plans.some((p) => p.id === w.planId && (p.lineageId || p.id) === lineage)) w.family = lineage;
  }
  next.plans = next.plans.filter((p) => (p.lineageId || p.id) !== lineage);
  if (!(await commitEdit(next, 'Vor Planlöschung'))) return;
  renderPlans();
  if (currentView === 'home') renderHome();
  toast('Trainingsplan gelöscht');
}

function renderPlans() {
  draftList();
  $('#plans-list').innerHTML = state.plans.length
    ? latestPlanVersions()
        .map((p) => {
          const lineage = p.lineageId || p.id,
            versions = state.plans.filter((x) => (x.lineageId || x.id) === lineage).length;
          return `<article class="list-card"><div class="plan-card"><div><strong>${esc(p.name)}</strong><small>Version ${p.version} · ${versions} gespeicherte Version${versions === 1 ? '' : 'en'} · ${p.days.length} Trainingstage · ${p.active ? 'Aktiv' : 'Nicht aktiv'}</small><div class="tag-row">${p.days.map((d) => `<span class="tag">${esc(d.name)}</span>`).join('')}</div></div><div class="plan-actions"><button class="btn btn-outline btn-small" data-edit-plan="${p.id}">Bearbeiten</button><button class="btn ${p.active ? 'btn-primary' : 'btn-outline'} btn-small" data-toggle-plan="${p.id}">${p.active ? 'Deaktivieren' : 'Aktivieren'}</button><button class="btn btn-outline btn-small" data-copy-plan="${p.id}">${tr('Duplizieren', 'Duplicate')}</button><button class="btn btn-danger-outline btn-small" data-delete-plan="${p.id}">Löschen</button></div></div></article>`;
        })
        .join('')
    : '<div class="empty-state">Noch keine Pläne vorhanden.</div>';
  $$('[data-copy-plan]').forEach(
    (b) =>
      (b.onclick = () => {
        const plan = copy(state.plans.find((p) => p.id === b.dataset.copyPlan));
        plan.id = uid();
        plan.name += tr(' Kopie', ' copy');
        delete plan.lineageId;
        renderPlanEditor(plan, null);
      })
  );
  $$('[data-edit-plan]').forEach((b) => (b.onclick = () => editPlan(b.dataset.editPlan)));
  $$('[data-toggle-plan]').forEach(
    (b) =>
      (b.onclick = () => {
        const p = state.plans.find((x) => x.id === b.dataset.togglePlan);
        if (!p) return;
        const activate = !p.active;
        setActivePlan(activate ? p.id : null);
        toast(activate ? 'Plan aktiviert' : 'Plan deaktiviert');
      })
  );
  $$('[data-delete-plan]').forEach((b) => (b.onclick = () => deletePlanFamily(b.dataset.deletePlan)));
}

function editPlan(id) {
  const original = state.plans.find((x) => x.id === id);
  if (!original) return;
  const draft = drafts()[id]?.draft || copy(original);
  if (draft.days.some((d) => d.exercises.some((x) => !exerciseById(x.exerciseId))))
    return toast(
      tr(
        'Dem Entwurf fehlt eine Übung. Bitte Entwurf prüfen oder verwerfen.',
        'Draft has a missing exercise. Review or discard it.'
      )
    );
  renderPlanEditor(draft, original);
}

async function restorePlanVersion(versionId, currentId) {
  const source = state.plans.find((p) => p.id === versionId),
    current = state.plans.find((p) => p.id === currentId);
  if (!source || !current) return;
  if (
    !confirm(
      tr(
        `Version ${source.version} als neue Version wiederherstellen? Die aktuelle Version bleibt erhalten.`,
        `Restore version ${source.version} as a new version? Your current version will be kept.`
      )
    )
  )
    return;
  const lineage = current.lineageId || current.id;
  const restored = JSON.parse(JSON.stringify(source));
  restored.id = uid();
  restored.lineageId = lineage;
  restored.version =
    Math.max(
      0,
      ...state.plans.filter((p) => (p.lineageId || p.id) === lineage).map((p) => Number(p.version) || 1)
    ) + 1;
  restored.active = !!current.active;
  restored.days.forEach((d) => {
    d.id = uid();
  });
  const next = copy(state);
  if (restored.active) next.plans.forEach((p) => (p.active = false));
  next.plans.push(restored);
  if (!(await commitEdit(next, 'Vor Planänderung'))) return;
  forgetDraft(current.id);
  closeModal();
  renderPlans();
  toast(
    tr(
      `Version ${source.version} als V${restored.version} wiederhergestellt`,
      `Restored version ${source.version} as V${restored.version}`
    )
  );
}

function renderPlanEditor(draft, original) {
  const lineage = original ? original.lineageId || original.id : null;
  const history = original
    ? state.plans
        .filter((p) => (p.lineageId || p.id) === lineage)
        .sort((a, b) => Number(b.version) - Number(a.version))
    : [];
  const restoreHtml =
    history.length > 1
      ? `<div class="plan-version-history"><h3>Frühere Versionen</h3><p>Eine alte Version wird als neue Version wiederhergestellt. Deine aktuelle Version bleibt erhalten.</p>${history
          .filter((v) => v.id !== original.id)
          .map(
            (v) =>
              `<div class="modal-exercise"><div><strong>Version ${v.version}${v.active ? ' · Aktiv' : ''}</strong><small>${v.days.length} Trainingstage · ${esc(v.name)}</small></div><button class="btn btn-outline btn-small" data-restore-version="${v.id}">Wiederherstellen</button></div>`
          )
          .join('')}</div>`
      : '';
  openModal(
    `<p class="eyebrow">2 / 4 · ${tr('TRAININGSTAGE', 'TRAINING DAYS')}</p><h2>${original ? 'Plan bearbeiten' : 'Neuen Trainingsplan erstellen'}</h2><p>${original ? 'Änderungen werden als neue Version gespeichert. Frühere Versionen kannst du unten gezielt wiederherstellen.' : 'Lege Trainingstage an und füge anschließend Übungen hinzu.'}</p><label class="field-label">Planname</label><input class="field" id="plan-version-name" value="${esc(draft.name)}"><div id="plan-day-list">${draft.days.map((d) => `<div class="modal-exercise"><div><strong>${esc(d.name)}</strong><small>${d.exercises.length} Übungen</small></div><div class="day-buttons"><button class="btn btn-outline btn-small" data-edit-day-draft="${d.id}">${tr('Übungen & Sätze', 'Exercises & sets')}</button><button class="text-btn" data-copy-day="${d.id}">${tr('Kopieren', 'Copy')}</button><button class="text-btn" data-drop-day="${d.id}" aria-label="${tr('Tag löschen', 'Remove day')}">×</button></div></div>`).join('') || '<p>Noch keine Trainingstage angelegt.</p>'}</div><label class="field-label">Trainingstag hinzufügen</label><div style="display:flex;gap:7px"><input class="field" id="new-day-name" placeholder="z. B. Push" style="margin:0"><button class="btn btn-outline" id="add-plan-day">＋</button></div>${restoreHtml}<div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">Abbrechen</button><button class="btn btn-primary" id="save-plan-version">${original ? 'Änderungen als neue Version speichern' : 'Plan speichern'}</button></div>`
  );
  cachePlan(draft, original);
  const syncName = () => {
    draft.name = $('#plan-version-name').value.trim() || draft.name;
  };
  $('#plan-version-name').oninput = () => {
    syncName();
    cachePlan(draft, original);
  };
  $('#new-day-name').value = draft.pendingName || '';
  $('#new-day-name').oninput = () => {
    draft.pendingName = $('#new-day-name').value;
    cachePlan(draft, original);
  };
  $$('[data-copy-day]').forEach(
    (b) =>
      (b.onclick = () => {
        const day = copy(draft.days.find((d) => d.id === b.dataset.copyDay));
        day.id = uid();
        day.name += tr(' Kopie', ' copy');
        draft.days.push(day);
        renderPlanEditor(draft, original);
      })
  );
  $$('[data-drop-day]').forEach(
    (b) =>
      (b.onclick = () => {
        if (!confirm(tr('Trainingstag entfernen?', 'Remove workout day?'))) return;
        draft.days = draft.days.filter((d) => d.id !== b.dataset.dropDay);
        renderPlanEditor(draft, original);
      })
  );
  $$('[data-edit-day-draft]').forEach(
    (b) =>
      (b.onclick = () => {
        syncName();
        editPlanDayDraft(draft, b.dataset.editDayDraft, () => renderPlanEditor(draft, original));
      })
  );
  $$('[data-restore-version]').forEach(
    (b) => (b.onclick = () => restorePlanVersion(b.dataset.restoreVersion, original.id))
  );
  $('#add-plan-day').onclick = () => {
    syncName();
    const name = $('#new-day-name').value.trim();
    if (!name) {
      toast('Bitte einen Namen für den Trainingstag eingeben');
      return;
    }
    delete draft.pendingName;
    draft.days.push({
      id: uid(),
      name,
      exercises: []
    });
    renderPlanEditor(draft, original);
  };
  $('#modal-cancel').textContent = tr('Später weiter', 'Save draft');
  $('#modal-cancel').onclick = () => {
    closeModal();
    renderPlans();
  };
  const review = () => {
    if ($('#new-day-name').value.trim()) $('#add-plan-day').onclick();
    if (!draft.days.length) return toast(tr('Lege einen Trainingstag an', 'Add a workout day'));
    const summary = draft.days
      .map(
        (d) =>
          `<h3>${esc(d.name)}</h3><p>${d.exercises.map((x) => esc(exName(exerciseById(x.exerciseId))) + ' · ' + x.sets + ' × ' + x.rest + 's ' + tr('Pause', 'rest')).join('<br>') || tr('Keine Übungen', 'No exercises')}</p>`
      )
      .join('');
    openModal(
      `<section data-protect data-no-translate><p class="eyebrow">4 / 4 · ${tr('PRÜFEN', 'REVIEW')}</p><h2>${esc(draft.name)}</h2>${summary}<label class="activate"><input type="checkbox" id="activate-now" ${(original ? original.active : !state.plans.some((p) => p.active)) ? 'checked' : ''}> ${tr('Als einzigen aktiven Plan verwenden', 'Make this my only active plan')}</label><div class="modal-actions"><button class="btn btn-outline" id="back-review">${tr('Zurück', 'Back')}</button><button class="btn btn-primary" id="commit-plan">${tr('Plan speichern', 'Save plan')}</button></div></section>`
    );
    $('#back-review').onclick = () => renderPlanEditor(draft, original);
    $('#commit-plan').onclick = commit;
  };
  $('#save-plan-version').textContent = tr('Zur Übersicht', 'Review');
  $('#save-plan-version').onclick = review;
  const commit = async () => {
    if (!draft.days.length) {
      toast('Lege mindestens einen Trainingstag an');
      return;
    }
    const final = JSON.parse(JSON.stringify(draft));
    final.id = uid();
    final.lineageId = original ? original.lineageId || original.id : draft.id;
    final.version = original
      ? Math.max(
          0,
          ...state.plans
            .filter((p) => (p.lineageId || p.id) === final.lineageId)
            .map((p) => Number(p.version) || 1)
        ) + 1
      : 1;
    delete final.pendingName;
    final.active = $('#activate-now').checked;
    final.days.forEach((d) => {
      d.id = uid();
    });
    const next = copy(state);
    next.plans.forEach((p) => {
      if (final.active || p.id === original?.id) p.active = false;
    });
    next.plans.push(final);
    $('#commit-plan').disabled = true;
    try {
      await replaceState(next, 'Vor Planänderung');
    } catch {
      $('#commit-plan').disabled = false;
      return toast(tr('Plan nicht gespeichert', 'Plan not saved'));
    }
    cloud?.saved();
    forgetDraft(draft.id);
    closeModal();
    renderPlans();
    toast(original ? 'Neue Planversion gespeichert' : 'Trainingsplan erstellt');
  };
}

function editPlanDayDraft(draft, dayId, returnToEditor) {
  const d = draft.days.find((x) => x.id === dayId);
  if (!d) return;
  const cache = () =>
    cachePlan(
      draft,
      state.plans.find((p) => p.id === draft.id)
    );
  const render = () => {
    cache();
    openModal(
      `<p class="eyebrow">3 / 4 · ${tr('ÜBUNGEN', 'EXERCISES')}</p><h2>${esc(d.name)} ${tr('bearbeiten', 'edit')}</h2><label class="field-label">Name des Trainingstags</label><input id="day-name" class="field" value="${esc(d.name)}"><div class="modal-list">${
        d.exercises
          .map((x, i) => {
            const e = exerciseById(x.exerciseId);
            return `<div class="modal-exercise" style="align-items:flex-start"><div style="flex:1;min-width:0"><strong>${esc(e ? exName(e) : 'Unbekannte Übung')}</strong><div style="display:grid;grid-template-columns:repeat(2,1fr);gap:5px;margin-top:7px"><label class="small">Sätze<input class="field" style="padding:7px;margin:3px 0" type="number" min="1" max="20" data-day-sets="${i}" value="${x.sets}"></label><label class="small">${tr('Pause (s)', 'Rest (s)')}<input class="field" style="padding:7px;margin:3px 0" type="number" min="0" max="900" data-day-rest="${i}" value="${x.rest ?? state.settings.defaultRest}"></label></div></div><button class="btn btn-outline btn-small" data-remove-day-ex="${i}">×</button></div>`;
          })
          .join('') || '<p>Füge Übungen zu diesem Trainingstag hinzu.</p>'
      }</div><button class="btn btn-outline btn-block" id="day-add-ex">＋ Übung hinzufügen</button><div class="modal-actions"><button class="btn btn-outline" id="day-back">Zurück</button><button class="btn btn-primary" id="save-day-draft">Speichern</button></div>`
    );
    $$('.modal input').forEach(
      (el) =>
        (el.oninput = () => {
          readInputs();
          cache();
        })
    );
    $$('[data-remove-day-ex]').forEach(
      (b) =>
        (b.onclick = () => {
          readInputs();
          if (
            !confirm(tr('Übung aus diesem Trainingstag entfernen?', 'Remove exercise from this workout day?'))
          )
            return;
          d.exercises.splice(Number(b.dataset.removeDayEx), 1);
          render();
        })
    );
    $('#day-add-ex').onclick = () => {
      readInputs();
      openExercisePicker(
        (e) => {
          d.exercises.push({
            exerciseId: e.id,
            sets: 3,
            rest: state.settings.defaultRest
          });
          render();
        },
        d.name,
        render
      );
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
    d.name = $('#day-name').value.trim() || d.name;
    $$('[data-day-sets]').forEach(
      (el) =>
        (d.exercises[Number(el.dataset.daySets)].sets = Math.max(
          1,
          Math.min(20, Math.floor(Number(el.value)) || 3)
        ))
    );
    $$('[data-day-rest]').forEach(
      (el) =>
        (d.exercises[Number(el.dataset.dayRest)].rest = Math.max(0, Math.min(900, Number(el.value) || 0)))
    );
  };
  render();
}

function addPlan() {
  openModal(
    `<p class="eyebrow">1 / 4 · SPLIT</p><h2>Neuen Trainingsplan erstellen</h2><label class="field-label">Split</label><select class="field" id="split-type"><option value="custom">${tr('Individuell', 'Custom')}</option><option value="ppl">Push / Pull / Legs</option><option value="ul">${tr('Oberkörper / Unterkörper', 'Upper / Lower')}</option><option value="full">${tr('Ganzkörper', 'Full body')}</option></select><label class="field-label">Planname</label><input id="new-plan-name" class="field" placeholder="z. B. Mein 4er Split"><div class="modal-actions"><button class="btn btn-outline" id="modal-cancel">Abbrechen</button><button class="btn btn-primary" id="create-plan">Weiter</button></div>`
  );
  $('#modal-cancel').onclick = closeModal;
  const firstKey = 'ironlog-first:' + scope;
  try {
    const first = JSON.parse(localStorage.getItem(firstKey) || '{}');
    $('#new-plan-name').value = first.name || '';
    $('#split-type').value = first.split || 'custom';
  } catch {}
  const initial = () => {
    if (scope === owner() && !stale)
      try {
        localStorage.setItem(
          firstKey,
          JSON.stringify({ name: $('#new-plan-name').value, split: $('#split-type').value })
        );
      } catch {
        toast(tr('Entwurf nicht gespeichert', 'Draft not saved'));
      }
  };
  $('#new-plan-name').oninput = initial;
  $('#split-type').onchange = initial;
  $('#modal-cancel').onclick = () => {
    localStorage.removeItem(firstKey);
    closeModal();
  };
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
      active: !state.plans.some((p) => p.active),
      days: {
        custom: [],
        ppl: ['Push', 'Pull', 'Legs'],
        ul: [tr('Oberkörper', 'Upper'), tr('Unterkörper', 'Lower')],
        full: [tr('Ganzkörper', 'Full body')]
      }[$('#split-type').value].map((name) => ({ name, id: uid(), exercises: [] }))
    };
    renderPlanEditor(draft, null);
    localStorage.removeItem(firstKey);
  };
}

function draftKey() {
  return 'ironlog-drafts:' + scope;
}
function drafts() {
  try {
    return JSON.parse(localStorage.getItem(draftKey()) || '{}');
  } catch {
    return {};
  }
}
function cachePlan(draft, original) {
  if (stale || scope !== owner()) return;
  try {
    localStorage.setItem(
      draftKey(),
      JSON.stringify({ ...drafts(), [draft.id]: { draft, from: original?.id } })
    );
  } catch {
    toast(tr('Entwurf konnte nicht gespeichert werden', 'Draft could not be saved'));
  }
}
function forgetDraft(id) {
  const all = drafts();
  delete all[id];
  localStorage.setItem(draftKey(), JSON.stringify(all));
}
function draftList() {
  const box = $('#draft-banner'),
    items = Object.values(drafts()).filter((x) => validId(x?.draft?.id));
  box.innerHTML = items
    .map(
      ({ draft: d }) =>
        `<div class="panel"><b>${tr('Lokaler Entwurf', 'Local draft')} · ${esc(d.name)}</b><div class="modal-actions"><button class="btn btn-outline" data-resume="${d.id}">${tr('Fortsetzen', 'Resume')}</button><button class="text-btn" data-forget="${d.id}">${tr('Verwerfen', 'Discard')}</button></div></div>`
    )
    .join('');
  $$('[data-resume]').forEach(
    (b) =>
      (b.onclick = () => {
        const { draft, from } = drafts()[b.dataset.resume];
        const original = latestPlanVersions().find((p) => p.id === from);
        if (from && !original) {
          draft.id = uid();
          if (!confirm(tr('Plan wurde geändert. Als Kopie öffnen?', 'Plan changed. Open as a copy?'))) return;
        }
        if (draft.days.some((d) => d.exercises.some((x) => !exerciseById(x.exerciseId))))
          return toast(tr('Übung fehlt. Bitte Sicherung prüfen.', 'Missing exercise. Check backup.'));
        renderPlanEditor(draft, original);
      })
  );
  $$('[data-forget]').forEach(
    (b) =>
      (b.onclick = () => {
        if (confirm(tr('Entwurf löschen?', 'Delete draft?'))) {
          forgetDraft(b.dataset.forget);
          draftList();
        }
      })
  );
}
