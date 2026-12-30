'use strict';

window.createIronCloud = function ({
  read,
  ready,
  english,
  restore,
  onProfile,
  onStatus,
  decode,
  merge,
  applyMerge,
  switchUser
}) {
  const root = document.querySelector('#cloud');
  const { url = '', key = '' } = window.IRONLOG_CONFIG || {};
  const base = url.trim().replace(/\/$/, '');
  const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base) && /^sb_publishable_[\w-]+$/.test(key);
  const slot = 'ironlog-auth:' + base;
  const redirect = 'https://alznex.github.io/Gym-App-ChatGPT/';
  const verifierSlot = slot + ':pkce';
  const current = new URL(location.href);
  const callback = current.searchParams.has('code') || current.searchParams.has('error');
  if (callback) history.replaceState(null, '', current.pathname);
  let paused = false;
  const t = (de, en) => (english() ? en : de);
  const escape = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  let account = null,
    busy = false,
    timer,
    pending = false,
    status = '',
    error = false,
    remote,
    controller;
  try {
    if (configured) account = JSON.parse(localStorage.getItem(slot));
  } catch {}
  const date = (value) => new Date(value).toLocaleString(english() ? 'en-GB' : 'de-DE');
  const button = (id, label, style = 'outline') =>
    '<button type="button" class="btn btn-block btn-' +
    style +
    '" data-action="' +
    id +
    '" ' +
    (busy ? 'disabled' : '') +
    '>' +
    label +
    '</button>';
  function profileFrom(user) {
    const meta = user.user_metadata || {};
    const google = user.identities?.find((i) => i.provider === 'google')?.identity_data || {};
    const values = [meta.full_name, meta.name, google.full_name, google.name];
    const name = values.find((v) => typeof v === 'string' && v.trim())?.trim() || '';
    const picture =
      [meta.avatar_url, meta.picture, google.avatar_url, google.picture].find(
        (v) => typeof v === 'string' && /^https:\/\/lh[0-9]+\.googleusercontent\.com\//i.test(v)
      ) || '';
    return {
      name,
      picture
    };
  }
  function render() {
    const last = account?.last || account?.lastSuccess;
    onStatus?.(
      account
        ? (busy
            ? t('Cloud wird geprüft …', 'Checking cloud …')
            : status || t('Abgleich ausstehend', 'Sync pending')) +
            (last ? ' · ' + t('Zuletzt ', 'Last ') + date(last) : '')
        : t('Gast · Lokal auf diesem Gerät', 'Guest · On this device'),
      error
    );

    onProfile?.(
      account
        ? {
            email: account.email,
            name: account.profile?.name,
            picture: account.profile?.picture
          }
        : null
    );
    let html = '<h2>' + t('Cloud-Sicherung', 'Cloud backup') + '</h2>';
    if (!configured) {
      html +=
        '<p class="cloud-note">' +
        t(
          'Nur lokal · Für die Cloud zuerst Supabase gemäß CLOUD.md einrichten und cloud-config.js ausfüllen.',
          'Local only · Follow CLOUD.md to set up Supabase and fill in cloud-config.js.'
        ) +
        '</p>';
    } else if (!account) {
      html +=
        '<p class="small muted">' +
        t(
          'Melde dich für die Cloud-Sicherung an. Trainings, Körperdaten, Pläne und Einstellungen werden erst nach deiner Bestätigung hochgeladen.',
          'Sign in for cloud backup. Workouts, body data, plans and settings are uploaded only after confirmation.'
        ) +
        '</p>';
      html +=
        '<p class="small muted">' +
        t(
          'Gastdaten bleiben getrennt. Zur Übernahme zuerst als Backup exportieren und nach dem Anmelden importieren.',
          'Guest data stays separate. Export a backup before signing in and import it afterwards to transfer it.'
        ) +
        '</p>';
      html += button('google', t('Mit Google anmelden', 'Sign in with Google'), 'outline');
    } else {
      html +=
        '<p class="small">' +
        escape(account.email) +
        '</p><p class="small muted">' +
        (account.last
          ? t('Zuletzt abgeglichen · ', 'Last synced · ') + date(account.last)
          : t('Automatische Sicherung pausiert', 'Automatic backup paused')) +
        '</p>';
    }
    html +=
      '<div role="status" class="cloud-note ' +
      (error ? 'cloud-error' : '') +
      '">' +
      escape(
        busy ? t('Bitte warten …', 'Please wait …') : status || t('Lokal gespeichert', 'Saved locally')
      ) +
      '</div>';
    if (account) {
      html += button('sync', t('Jetzt abgleichen', 'Sync now'), 'primary');
      if (remote !== undefined) {
        if (error && remote)
          html +=
            '<p class="small">' +
            t(
              'Prüfe Anzahl und Datum. Cloud → Gerät ersetzt die lokalen Daten. Gerät → Cloud ersetzt das Online-Backup. Exportiere bei Unsicherheit zuerst deine lokalen Daten.',
              'Check count and date. Cloud → device replaces local data. Device → cloud replaces your online backup. Export local data first if unsure.'
            ) +
            '</p>';
        html +=
          '<p class="small">' +
          t('Trainings auf diesem Gerät · ', 'Workouts on device · ') +
          JSON.parse(read()).sessions.length +
          '<br>' +
          (remote
            ? t('Cloud · ', 'Cloud · ') + remote.count + ' · ' + date(remote.updated_at)
            : t('Cloud ist leer', 'Cloud is empty')) +
          '</p>';
        if (!remote) html += button('push', t('Erste Sicherung erstellen', 'Create first backup'));
        else {
          html +=
            '<details ' +
            (error ? 'open' : '') +
            '><summary>' +
            t('Wiederherstellung & Konflikte', 'Recovery & conflicts') +
            '</summary><p class="small muted">' +
            t(
              'Ersetzt den gesamten Zielstand. Keine Zusammenführung.',
              'Replaces all data at the destination. No merge.'
            ) +
            '</p>' +
            button('pull', t('Cloud → Gerät wiederherstellen', 'Restore cloud to device'), 'danger-outline') +
            button(
              'push',
              t('Gerät → Cloud überschreiben', 'Overwrite cloud from device'),
              'danger-outline'
            ) +
            '</details>';
        }
      }
      if (remote?.revision)
        html += button('previous', t('Vorherigen Cloud-Stand exportieren', 'Export previous cloud copy'));
      html +=
        '<p class="small muted">' +
        t(
          'Beim Abmelden wechselst du ins Gastprofil. Deine Trainings bleiben lokal im bisherigen Profil. Beim nächsten Login kannst du ein anderes Google-Konto wählen.',
          'Signing out opens the guest profile. Your workouts stay on this device in your current profile. You can choose a different Google account at the next sign-in.'
        ) +
        '</p>';
      html += button('logout', t('Abmelden', 'Sign out'));
    }
    root.innerHTML = html;
    root.setAttribute?.('aria-busy', String(busy));
  }
  function disconnect() {
    clearTimeout(timer);
    controller?.abort();
    account = null;
    remote = undefined;
    pending = false;
    status = t('Abgemeldet · Gastprofil', 'Signed out · Guest profile');
    error = false;
    localStorage.removeItem(slot);
    render();
    switchUser?.();
  }
  function persist(a) {
    localStorage.setItem(slot, JSON.stringify(a));
    account = a;
  }
  async function request(path, method = 'GET', body, token) {
    const headers = {
      apikey: key,
      'Content-Type': 'application/json'
    };
    if (token) headers.Authorization = 'Bearer ' + token;
    if (path.startsWith('/rest/') && method !== 'GET') headers.Prefer = 'return=representation';
    controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const r = await fetch(base + path, {
        method,
        headers,
        body: JSON.stringify(body),
        cache: 'no-store',
        signal: controller.signal,
        keepalive: path.includes('/logout'),
        redirect: 'error'
      });
      if (!r.ok) throw Error(String(r.status));
      const text = await r.text();
      return text ? JSON.parse(text) : null;
    } finally {
      clearTimeout(timeout);
    }
  }
  function session(s, old = {}) {
    if (!s?.user?.id || !s.access_token || !s.refresh_token || (old.id && old.id !== s.user.id))
      throw Error('401');
    persist({
      ...old,
      profile: profileFrom(s.user),
      id: s.user.id,
      email: s.user.email,
      access: s.access_token,
      refresh: s.refresh_token,
      expires: Date.now() + 1000 * s.expires_in
    });
  }
  async function digest(text) {
    return encode(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  }
  async function synced(revision, snapshot) {
    const a = account;
    const fingerprint = await digest(snapshot);
    if (a !== account || paused) return;
    persist({
      ...a,
      revision,
      count: JSON.parse(snapshot).sessions.length,
      origin: JSON.parse(snapshot).createdAt,
      last: Date.now(),
      lastSuccess: Date.now(),
      fingerprint
    });
    if (read() !== snapshot) {
      pending = true;
      status = t('Abgleich ausstehend', 'Sync pending');
    } else status = t('Gesichert · Automatik aktiv', 'Backed up · Automatic backup on');
  }
  function pause() {
    if (busy) throw Error('busy');
    paused = true;
    clearTimeout(timer);
    if (account)
      persist({
        ...account,
        revision: null,
        last: null,
        fingerprint: null
      });
  }
  const table = '/rest/v1/ironlog_backups';
  async function sync(action) {
    if (!account || !(await ready())) throw Error('storage');
    if (account.expires < Date.now() + 60000) {
      const old = account;
      const s = await request('/auth/v1/token?grant_type=refresh_token', 'POST', {
        refresh_token: old.refresh
      });
      if (account !== old) return;
      session(s, old);
    }
    // Upgrade sessions from 0.3.2 without requiring another sign-in.
    if (!account.profile) {
      const old = account;
      try {
        const user = await request('/auth/v1/user', 'GET', undefined, old.access);
        if (account === old && user.id === old.id)
          persist({
            ...old,
            profile: profileFrom(user)
          });
      } catch {
        /* Profile retrieval must not block backup. */
      }
      if (!account || account.id !== old.id) return;
    }
    const a = account;
    const filter = 'user_id=eq.' + encodeURIComponent(a.id);
    const manual = action === 'pull' || action === 'push';
    if (action === 'previous') {
      const [item] = await request(table + '?select=previous_payload&' + filter, 'GET', undefined, a.access);
      if (a !== account) return;
      if (!item?.previous_payload) {
        status = t('Noch kein vorheriger Stand.', 'No earlier copy yet.');
        return;
      }
      downloadBackup(normalizeState(JSON.parse(item.previous_payload)), 'cloud-previous');
      status = t('Sicherung exportiert', 'Backup exported');
      return;
    }
    const seen = remote;
    let row;
    // For known revisions download only metadata. Conditional PATCH protects against races.
    if (!manual && a.revision && a.fingerprint) {
      [row] = await request(table + '?select=revision,updated_at&' + filter, 'GET', undefined, a.access);
    }
    if (!row || row.revision !== a.revision || manual) {
      [row] = await request(
        table + '?select=revision,updated_at,payload&' + filter,
        'GET',
        undefined,
        a.access
      );
    }
    if (a !== account || paused) return;
    const data = row?.payload ? decode(row.payload) : null;
    if (!(await ready())) throw Error('storage');
    if (a !== account || paused) return;
    let snapshot = read(),
      local = decode(snapshot);
    remote = row
      ? {
          revision: row.revision,
          updated_at: row.updated_at,
          count: data?.sessions.length ?? a.count ?? local.sessions.length
        }
      : null;
    if (manual && (seen === undefined || seen?.revision !== row?.revision)) throw Error('409');
    if (row && (data ? JSON.stringify(data) === snapshot : a.fingerprint === (await digest(snapshot)))) {
      if (a !== account) return;
      await synced(row.revision, snapshot);
      return;
    }
    if (
      !manual &&
      (!row || row.revision !== a.revision || !local.createdAt || a.origin !== local.createdAt)
    ) {
      const combined = data && a.revision && a.origin === local.createdAt && merge?.(local, data);
      if (combined) {
        if (read() !== snapshot || account !== a) return;
        const next = JSON.stringify(combined);
        if (next !== snapshot) await applyMerge(combined);
        if (account !== a || read() !== next) return;
        snapshot = next;
        local = combined;
        if (JSON.stringify(data) === snapshot) {
          await synced(row.revision, snapshot);
          return;
        }
      } else {
        if (a.last)
          persist({
            ...a,
            last: null
          });
        error = true;
        status = !row
          ? t('Erste Sicherung bitte bestätigen.', 'Confirm the first backup.')
          : t(
              'Unterschiedliche Stände. Automatik pausiert. Bitte beide Stände prüfen und eine Richtung wählen.',
              'Different copies. Automatic backup paused. Review both and choose a direction.'
            );
        return;
      }
    }
    if (!(await ready()) || a !== account || paused || read() !== snapshot) return;
    const info =
      '\n' +
      t('Gerät', 'Device') +
      ': ' +
      local.sessions.length +
      ' · Cloud: ' +
      (data?.sessions.length || 0) +
      ' ' +
      t('Trainings', 'workouts');
    if (action === 'pull') {
      if (!row || local.activeWorkout) throw Error('active');
      if (
        !confirm(
          t(
            'Gerät vollständig durch Cloud ersetzen? Der bisherige lokale Stand wird separat gesichert.',
            'Replace device data with cloud? The current local copy will be backed up separately.'
          ) + info
        )
      )
        return;
      persist({
        ...a,
        revision: null,
        last: null
      });
      await restore(data);
      return;
    }
    if (
      manual &&
      !confirm(
        (row
          ? t(
              'Cloud vollständig durch diesen Gerätestand ersetzen?',
              'Replace all cloud data with this device copy?'
            )
          : t(
              'Daten in Supabase sichern und automatische Sicherung aktivieren?',
              'Back up to Supabase and enable automatic backup?'
            )) + info
      )
    )
      return;
    const path =
      table +
      '?select=revision,updated_at' +
      (row ? '&' + filter + '&revision=eq.' + encodeURIComponent(row.revision) : '');
    const [saved] = await request(
      path,
      row ? 'PATCH' : 'POST',
      {
        payload: snapshot
      },
      a.access
    );
    if (account !== a) return;
    if (!saved) throw Error('409');
    remote = {
      ...saved,
      count: local.sessions.length
    };
    await synced(saved.revision, snapshot);
  }
  function schedule(delay = 2400) {
    if (!account || paused) return;
    clearTimeout(timer);
    timer = setTimeout(() => run('sync'), delay);
  }
  // Supabase OAuth with PKCE. The verifier stays on the initiating device.
  function encode(bytes) {
    return btoa(String.fromCharCode(...new Uint8Array(bytes)))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '');
  }
  async function startGoogle() {
    if (new URL('./', location.href).href !== redirect) throw Error('site');
    const settings = await request('/auth/v1/settings');
    if (!settings.external?.google) throw Error('provider');
    const verifier = encode(crypto.getRandomValues(new Uint8Array(48)));
    const challenge = encode(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    const dest = new URL(base + '/auth/v1/authorize');
    dest.searchParams.set('provider', 'google');
    dest.searchParams.set('prompt', 'select_account');
    dest.searchParams.set('redirect_to', redirect);
    dest.searchParams.set('code_challenge', challenge);
    dest.searchParams.set('code_challenge_method', 's256');
    sessionStorage.setItem(
      verifierSlot,
      JSON.stringify({
        verifier,
        started: Date.now()
      })
    );
    location.assign(dest.href);
  }
  async function finishGoogle() {
    const saved = JSON.parse(sessionStorage.getItem(verifierSlot) || 'null');
    sessionStorage.removeItem(verifierSlot);
    if (current.searchParams.has('error')) throw Error('cancel');
    const code = current.searchParams.get('code');
    if (
      !saved?.verifier ||
      Date.now() - saved.started > 900000 ||
      !code ||
      account ||
      new URL('./', location.href).href !== redirect
    )
      throw Error('flow');
    const result = await request('/auth/v1/token?grant_type=pkce', 'POST', {
      auth_code: code,
      code_verifier: saved.verifier
    });
    if (!account && !localStorage.getItem(slot)) {
      session(result);
      if (switchUser) {
        paused = true;
        switchUser();
      }
    }
  }
  async function run(action) {
    if (busy) {
      if (action === 'sync') pending = true;
      return;
    }
    busy = true;
    error = false;
    render();
    try {
      if (action === 'logout') {
        if (!(await ready())) throw Error('storage');
        const snapshot = read();
        const matches =
          account.fingerprint && account.last && (await digest(snapshot)) === account.fingerprint;
        if (
          !matches &&
          !confirm(
            t(
              'Es gibt noch keinen bestätigten Cloud-Abgleich für diesen Stand. Deine Daten bleiben auf diesem Gerät. Trotzdem abmelden?',
              'This version has no confirmed cloud backup. Your data stays on this device. Sign out anyway?'
            )
          )
        )
          return;
        if (!account || !(await ready()) || snapshot !== read()) throw Error('storage');
        const access = account.access;
        disconnect();
        if (navigator.onLine)
          try {
            await request('/auth/v1/logout?scope=local', 'POST', undefined, access);
          } catch {}
        return;
      }
      if (!navigator.onLine) throw Error('offline');
      if (action === 'google') {
        if (!(await ready())) throw Error('storage');
        await startGoogle();
        return;
      }
      if (action === 'callback') await finishGoogle();
      if (account && !paused) await sync(action);
    } catch (e) {
      error = true;
      if (e.message === 'provider')
        status = t(
          'Google muss im Supabase-Projekt noch aktiviert werden. Deine Daten bleiben lokal.',
          'Enable Google in Supabase first. Your data stays local.'
        );
      else if (e.message === 'site')
        status = t(
          'Bitte die veröffentlichte IronLog-App auf GitHub Pages öffnen.',
          'Open the published IronLog app on GitHub Pages.'
        );
      else if (e.message === 'cancel')
        status = t('Google-Anmeldung abgebrochen oder abgelehnt.', 'Google sign-in cancelled or denied.');
      else if (e.message === 'flow')
        status = t(
          'Bitte erneut im selben Browserfenster anmelden. Deine Daten bleiben auf dem ursprünglichen Gerät.',
          'Sign in again in the same browser window. Your data stays on the original device.'
        );
      else if (e.message === '401' || (e.message === '400' && account)) {
        disconnect();
        error = true;
        status = t('Bitte neu anmelden.', 'Please sign in again.');
      } else if (e.message === '409')
        status = t('Cloud wurde geändert. Erneut abgleichen.', 'Cloud changed. Sync again.');
      else if (e.message === 'active')
        status = t('Erst das laufende Training beenden.', 'Finish your workout first.');
      else if (e.message === 'invalid' || e instanceof SyntaxError)
        status = t('Datenformat unbekannt. Abgleich gestoppt.', 'Unknown format. Sync stopped.');
      else if (e.message === 'storage' || e.name === 'QuotaExceededError')
        status = t('Lokalen Speicher prüfen. Abgleich gestoppt.', 'Check local storage. Sync stopped.');
      else if (e.message === '429')
        status = t('Zu viele Anfragen. Später erneut versuchen.', 'Too many requests. Try later.');
      else if (!navigator.onLine || e.name === 'AbortError' || e.name === 'TypeError') {
        status = t('Verbindung fehlt. Später erneut versuchen.', 'Connection unavailable. Retrying later.');
        schedule(60000);
      } else
        status = account
          ? t('Cloud-Fehler. SQL und Projekt prüfen.', 'Cloud error. Check SQL and project.')
          : t(
              'Google-Anmeldung fehlgeschlagen. Bitte erneut versuchen.',
              'Google sign-in failed. Please try again.'
            );
    } finally {
      busy = false;
      render();
      if (pending) {
        pending = false;
        schedule();
      }
    }
  }
  root.onclick = (e) => {
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action) return run(action);
  };
  window.addEventListener('online', () => schedule(200));
  window.addEventListener('offline', () => {
    if (account) {
      status = t('Offline · Abgleich bei Verbindung', 'Offline · Sync on reconnect');
      render();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) schedule(400);
  });
  window.addEventListener('storage', (e) => {
    if (e.key === slot || e.key === null) {
      controller?.abort();
      account = null;
      clearTimeout(timer);
      status = t('Anderer Tab aktiv. Bitte neu laden.', 'Another tab is active. Reload.');
      error = true;
      render();
    }
  });
  render();
  const signedIn = callback && configured && !account ? run('callback') : null;
  if (!signedIn) schedule(500);
  return {
    render,
    pause,
    disconnect,
    callback,
    signedIn,
    saved() {
      if (account) {
        if (busy) pending = true;
        schedule();
        if (!busy) {
          status = t('Lokal gespeichert · Abgleich ausstehend', 'Saved locally · Sync pending');
          render();
        }
      }
    }
  };
};
