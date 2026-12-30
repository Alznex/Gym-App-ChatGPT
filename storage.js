'use strict';

const authKey = 'ironlog-auth:' + window.IRONLOG_CONFIG.url.replace(/\/$/, '');

function owner() {
  const id = JSON.parse(localStorage.getItem(authKey) || 'null')?.id;
  if (id && !validId(id)) throw Error('invalid');
  return id ? 'user:' + id : 'guest';
}
let scope,
  revision = 0,
  stale = false,
  saveOK = true,
  saveQueue = Promise.resolve(),
  backups = [];
const recordKey = () => 'ironlog-v4:' + scope;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('ironlog-db', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('state');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(Error('blocked'));
  });
}
// Check and write inside the same read/write transaction, even when two tabs race.
async function atomic(fn) {
  const key = recordKey();
  if (!db) {
    const work = () => {
      const record = JSON.parse(localStorage.getItem(key) || 'null');
      const legacy = localStorage.getItem('ironlog-v4-claimed')
        ? null
        : JSON.parse(localStorage.getItem('ironlog-state') || 'null');
      const result = fn(record, legacy);
      if (result.write) localStorage.setItem(key, JSON.stringify(result.write));
      localStorage.setItem('ironlog-v4-claimed', '1');
      return result;
    };
    if (!navigator.locks) throw Error('no safe local storage');
    return navigator.locks.request('ironlog-db', work);
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction('state', 'readwrite'),
      store = tx.objectStore('state');
    let result, reason;
    const record = store.get(key),
      legacy = revision ? { result: null } : store.get('main'),
      claimed = store.get('v4-claimed');
    claimed.onsuccess = () => {
      try {
        const previous =
          claimed.result || localStorage.getItem('ironlog-v4-claimed')
            ? null
            : legacy.result || JSON.parse(localStorage.getItem('ironlog-state') || 'null');
        const existing = record.result || JSON.parse(localStorage.getItem(key) || 'null');
        result = fn(existing, previous);
        if (result.write) store.put(result.write, key);
        else if (!record.result && existing) store.put(existing, key);
        if (!claimed.result) store.put(true, 'v4-claimed');
      } catch (e) {
        reason = e;
        tx.abort();
      }
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(reason || tx.error || Error('storage'));
  });
}
async function loadState() {
  scope = owner();
  if ('indexedDB' in window) db = await openDB();
  const result = await atomic((record, legacy) => {
    if (record)
      return {
        record
      };
    const data = legacy ? normalizeState(legacy) : freshState();
    const history = legacy
      ? [
          {
            label: 'Vor 0.4.0',
            time: Date.now(),
            data: legacy
          }
        ]
      : [];
    const created = {
      revision: 1,
      data: compactState(data),
      history
    };
    return {
      record: created,
      write: created
    };
  });
  revision = result.record.revision;
  backups = result.record.history;
  if (db) {
    try {
      localStorage.setItem('ironlog-v4-claimed', '1');
      localStorage.removeItem(recordKey());
    } catch {}
  }
  return normalizeState(result.record.data);
}

function freezeTab() {
  stale = true;
  const main = $('#app');
  main.inert = true;
  closeModal();
  document.body.classList.add('outdated');
  $('#reload-required').hidden = false;
  $('#reload-now').onclick = () => location.reload();
}
// A page restored from the back-forward cache may have missed a profile switch.
window.addEventListener('pageshow', (event) => {
  if (event.persisted && scope && owner() !== scope) location.reload();
});
window.addEventListener('storage', (e) => {
  if (
    scope &&
    (e.key === null ||
      (e.key === authKey && owner() !== scope) ||
      (e.key === recordKey() + ':signal' && Number(e.newValue) > revision))
  )
    freezeTab();
});

function saveState({ backup = '', notify = true } = {}) {
  const snapshot = copy(compactState(state));
  $('#save-status').innerHTML = '<i></i> Speichert…';
  saveQueue = saveQueue
    .then(async () => {
      if (stale || owner() !== scope) throw Error('stale');
      const { write } = await atomic((record) => {
        if (!record || record.revision !== revision || owner() !== scope) throw Error('stale');
        let history = record.history;
        if (backup) {
          const original = history.filter((h) => h.label === 'Vor 0.4.0');
          history = [
            ...original,
            ...history.filter((h) => h.label !== 'Vor 0.4.0').slice(-2),
            {
              label: backup,
              time: Date.now(),
              data: record.data
            }
          ];
        }
        return {
          write: {
            revision: revision + 1,
            data: snapshot,
            history
          }
        };
      });
      revision = write.revision;
      backups = write.history;
      saveOK = true;
      try {
        localStorage.setItem(recordKey() + ':signal', String(revision));
      } catch {}
      $('#save-status').innerHTML = '<i></i> Lokal gespeichert';
      if (notify) cloud?.saved();
      return true;
    })
    .catch((e) => {
      saveOK = false;
      $('#save-status').textContent = 'Speicherfehler';
      if (e.message === 'stale') freezeTab();
      else toast('Speichern fehlgeschlagen. Bitte Speicher prüfen und Backup exportieren.');
      return false;
    });
  return saveQueue;
}

function downloadBackup(data, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json'
    })
  );
  link.download = 'ironlog-' + name + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

function renderBackups() {
  const box = $('#backup-list');
  box.replaceChildren();
  for (const b of [...backups].reverse()) {
    const button = document.createElement('button');
    button.className = 'btn btn-outline btn-block';
    button.textContent = '↓ ' + b.label + ' · ' + new Date(b.time).toLocaleString(locale());
    button.onclick = () =>
      downloadBackup(b.label === 'Vor 0.4.0' ? b.data : normalizeState(b.data), String(b.time));
    box.append(button);
  }
}
async function replaceState(data, label) {
  const next = normalizeState(data);
  const previous = state;
  state = next;
  $('#app').inert = true;
  try {
    if (
      !(await saveState({
        backup: label,
        notify: false
      }))
    ) {
      state = previous;
      throw Error('storage');
    }
  } finally {
    if (!stale) $('#app').inert = false;
  }
}
async function importData(file) {
  if (!file) return;
  try {
    const next = normalizeState(JSON.parse(await file.text()));
    if (state.activeWorkout) return toast('Erst das laufende Training beenden.');
    if (
      !confirm(
        tr(
          'Geprüftes Backup übernehmen? Der bisherige Stand wird separat gesichert. Die Cloud-Automatik pausiert.',
          'Import verified backup? We will save your current data separately and pause automatic cloud backup.'
        )
      )
    )
      return;
    cloud.pause();
    await replaceState(next, 'Vor Import');
    location.reload();
  } catch {
    alert(
      tr(
        'Import fehlgeschlagen. Backup und Speicher prüfen.',
        'Import failed. Check your backup and storage.'
      )
    );
  } finally {
    $('#import-data').value = '';
  }
}
async function resetData() {
  if (state.activeWorkout) return toast('Erst das laufende Training beenden.');
  if (
    !confirm(
      tr(
        'Daten dieses Profils lokal zurücksetzen? Der aktuelle Stand bleibt als Sicherung erhalten. Die Cloud bleibt unverändert.',
        'Reset local data for this profile? A backup will be kept. Cloud data stays unchanged.'
      )
    )
  )
    return;
  try {
    cloud.pause();
    await replaceState(freshState(), 'Vor Zurücksetzen');
    location.reload();
  } catch {
    toast('Zurücksetzen fehlgeschlagen');
  }
}

async function commitEdit(next, label) {
  try {
    await replaceState(next, label);
  } catch {
    toast(tr('Änderung nicht gespeichert', 'Change not saved'));
    return false;
  }
  cloud?.saved();
  return true;
}
