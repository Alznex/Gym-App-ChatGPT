'use strict';

let profile = null;

function fillAvatar(el) {
  const parts = (profile?.name || profile?.email?.split('@')[0] || '').trim().split(/\s+/);
  const initials = [parts[0], parts.length > 1 ? parts.at(-1) : ''].map(s => Array.from(s)[0] || '').join('').toLocaleUpperCase(locale());
  const label = initials || 'IL',
    src = profile?.picture || '';
  if (el.dataset.picture === src && el.dataset.initials === label) return;
  el.dataset.picture = src;
  el.dataset.initials = label;
  el.textContent = label;
  if (!src) return;
  const image = new Image();
  image.alt = '';
  image.referrerPolicy = 'no-referrer';
  image.onload = () => {
    if (el.dataset.picture === src) el.replaceChildren(image);
  };
  image.onerror = () => {
    if (el.dataset.picture === src) delete el.dataset.picture;
  };
  image.src = src;
}

function updateProfile(value) {
  profile = value;
  fillAvatar($('#profile-button'));
  const card = $('#profile-card');
  if (!card) return;
  const en = state.settings.appLanguage === 'en';
  fillAvatar(card.querySelector('.avatar'));
  card.querySelector('h2').textContent = profile ? profile.name || profile.email : en ? 'Guest' : 'Gast';
  card.querySelector('p').textContent = profile ? profile.name ? profile.email : 'Google' : en ? 'Saved on this device' : 'Lokal auf diesem Gerät';
  $('#profile-cloud').textContent = profile ? en ? 'Manage cloud backup' : 'Cloud-Sicherung verwalten' : en ? 'Go to Google sign-in' : 'Zur Google-Anmeldung';
}

function openProfile() {
  const en = state.settings.appLanguage === 'en';
  const plan = state.plans.find(p => p.active);
  openModal(`<section id="profile-card" data-no-translate>
   <div class="profile-head"><strong>${en ? 'My profile' : 'Mein Profil'}</strong><button class="modal-close" aria-label="${en ? 'Close' : 'Schließen'}">×</button></div>
   <div class="avatar" aria-hidden="true"></div><h2></h2><p class="muted small"></p>
   <dl><div><dt>${en ? 'Active plan' : 'Aktiver Plan'}</dt><dd>${esc(plan?.name || (en ? 'None' : 'Keiner'))}</dd></div>
   <div><dt>${en ? 'Workouts on device' : 'Trainings auf diesem Gerät'}</dt><dd>${state.sessions.length}</dd></div></dl>
   <button id="profile-cloud" class="btn btn-primary btn-block"></button></section>`);
  updateProfile(profile);
  const close = $('#profile-card .modal-close');
  close.onclick = () => {
    closeModal();
    $('#profile-button').focus();
  };
  close.focus();
  $('#profile-card').onkeydown = e => {
    if (e.key === 'Escape') close.click();
  };
  $('#profile-cloud').onclick = () => {
    closeModal();
    showView('settings');
    $('#cloud').scrollIntoView({
      block: 'center'
    });
  };
}
