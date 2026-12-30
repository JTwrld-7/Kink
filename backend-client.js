'use strict';

(() => {
  const boot = window.__KINK_BACKEND_BOOT__ || { available: false, user: null };
  const allowedKeys = new Set([
    'afterdark.saved', 'afterdark.likes', 'afterdark.followedChannels',
    'afterdark.followedLiveRooms', 'afterdark.creatorStudio',
    'afterdark.nudesFollowing', 'afterdark.nudesSavedPins', 'afterdark.nudesHiddenCreators',
    'afterdark.nudesStoryAudience', 'afterdark.previewQuality', 'afterdark.previewSpeed',
    'afterdark.innerCircleSaved', 'afterdark.innerCircleLikes', 'afterdark.innerCircleFollowing'
  ]);
  const arrayKeys = new Set([
    'afterdark.saved', 'afterdark.likes', 'afterdark.followedChannels',
    'afterdark.followedLiveRooms', 'afterdark.nudesFollowing',
    'afterdark.nudesSavedPins', 'afterdark.nudesHiddenCreators',
    'afterdark.innerCircleSaved', 'afterdark.innerCircleLikes', 'afterdark.innerCircleFollowing'
  ]);
  let available = Boolean(boot.available);
  let user = boot.user || null;
  let persistingSuspended = false;
  const pendingWrites = new Map();
  const nativeSetItem = Storage.prototype.setItem;
  const nativeRemoveItem = Storage.prototype.removeItem;

  async function request(path, options = {}) {
    const response = await fetch(path, { credentials: 'same-origin', ...options });
    let result = {};
    try { result = await response.json(); } catch { /* The error below remains useful without a JSON body. */ }
    if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
    return result;
  }

  function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => { toast.hidden = true; }, 3000);
  }

  function setFormMessage(form, message, isError = false) {
    let status = form.querySelector('.backend-form-status');
    if (!status) {
      status = document.createElement('p');
      status.className = 'backend-form-status';
      status.setAttribute('role', 'status');
      status.setAttribute('aria-live', 'polite');
      form.append(status);
    }
    status.textContent = message;
    status.dataset.state = isError ? 'error' : 'success';
  }

  function listLocalState() {
    const result = {};
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (!allowedKeys.has(key)) continue;
      try { result[key] = JSON.parse(localStorage.getItem(key)); }
      catch { /* Ignore malformed browser-local values. */ }
    }
    return result;
  }

  function writeLocalState(state) {
    persistingSuspended = true;
    try {
      for (const [key, value] of Object.entries(state)) {
        if (allowedKeys.has(key)) nativeSetItem.call(localStorage, key, JSON.stringify(value));
      }
    } finally { persistingSuspended = false; }
  }

  async function syncSignedInState() {
    const payload = await request('/api/v1/state');
    const local = listLocalState();
    const remote = payload.state || {};
    const merged = { ...remote };
    for (const [key, value] of Object.entries(local)) {
      if (!Object.hasOwn(remote, key)) merged[key] = value;
      else if (arrayKeys.has(key) && Array.isArray(value) && Array.isArray(remote[key])) {
        merged[key] = [...new Set([...remote[key], ...value])];
      }
    }
    writeLocalState(merged);
    for (const [key, value] of Object.entries(merged)) {
      if (JSON.stringify(value) === JSON.stringify(remote[key])) continue;
      await request('/api/v1/state', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value })
      });
    }
  }

  async function persistState(key, value) {
    if (!available || !user || !allowedKeys.has(key) || persistingSuspended) return;
    clearTimeout(pendingWrites.get(key));
    const timer = setTimeout(() => {
      request('/api/v1/state', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value })
      }).catch(error => {
        console.warn('Account sync is temporarily unavailable.', error);
        const status = document.querySelector('.backend-account-status');
        if (status) status.dataset.sync = 'error';
      });
    }, 180);
    pendingWrites.set(key, timer);
  }

  Storage.prototype.setItem = function (key, value) {
    const result = nativeSetItem.call(this, key, value);
    if (this === localStorage && user && !persistingSuspended && allowedKeys.has(String(key))) {
      try { void persistState(String(key), JSON.parse(String(value))); }
      catch { /* Keep browser-local behavior for values that are not valid JSON. */ }
    }
    return result;
  };

  Storage.prototype.removeItem = function (key) {
    const result = nativeRemoveItem.call(this, key);
    if (this === localStorage && user && !persistingSuspended && allowedKeys.has(String(key))) {
      request(`/api/v1/state/${encodeURIComponent(String(key))}`, { method: 'DELETE' }).catch(error => console.warn('Could not remove the saved account setting.', error));
    }
    return result;
  };

  function restoreLocation() {
    const activeTab = document.querySelector('.bottom-nav .nav-item.active')?.dataset.tab || 'home';
    const activeView = document.querySelector('.studio-nav-item.active')?.dataset.creatorView || 'account';
    sessionStorage.setItem('kink:return-tab', activeTab);
    if (activeTab === 'upload') sessionStorage.setItem('kink:return-creator-view', activeView);
  }

  async function authenticate(form) {
    const submit = form.querySelector('button[type="submit"]');
    const isSignup = form.dataset.profileForm === 'signup';
    const data = new FormData(form);
    submit.disabled = true;
    setFormMessage(form, isSignup ? 'Creating your account…' : 'Signing in…');
    try {
      const result = await request(`/api/v1/auth/${isSignup ? 'signup' : 'login'}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: data.get('email'),
          password: data.get('password'),
          adultConfirmed: isSignup ? Boolean(form.querySelector('input[type="checkbox"]')?.checked) : undefined
        })
      });
      user = result.user;
      await syncSignedInState();
      restoreLocation();
      sessionStorage.setItem('kink:backend-notice', 'Account connected. Likes, saved items, and settings sync to this account.');
      window.location.reload();
    } catch (error) {
      setFormMessage(form, error.message || 'Could not connect to the account service.', true);
      submit.disabled = false;
    }
  }

  async function signOut(button) {
    button.disabled = true;
    try {
      await request('/api/v1/auth/logout', { method: 'POST' });
      restoreLocation();
      sessionStorage.setItem('kink:backend-notice', 'You are signed out.');
      user = null;
      persistingSuspended = true;
      for (let index = localStorage.length - 1; index >= 0; index -= 1) {
        const key = localStorage.key(index);
        if (key?.startsWith('afterdark.')) nativeRemoveItem.call(localStorage, key);
      }
      persistingSuspended = false;
      window.location.reload();
    } catch (error) {
      button.disabled = false;
      showToast(error.message || 'Could not sign out. Try again.');
    }
  }

  function updateAccountStatus() {
    const panel = document.querySelector('[data-creator-panel="account"]');
    const anchor = panel?.querySelector('.profile-auth-grid');
    if (!panel || !anchor) return;
    let status = panel.querySelector('.backend-account-status');
    if (!user) {
      status?.remove();
      return;
    }
    if (!status) {
      status = document.createElement('div');
      status.className = 'backend-account-status';
      status.setAttribute('role', 'status');
      anchor.before(status);
    }
    status.dataset.sync = 'ready';
    const label = document.createElement('span');
    label.textContent = `Signed in as ${user.displayName}`;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'profile-secondary backend-signout';
    button.textContent = 'Sign out';
    status.replaceChildren(label, button);
  }

  function guardCreatorViews(event) {
    if (!available || user) return;
    const button = event.target.closest('.studio-nav-item[data-creator-view], [data-creator-go]');
    if (!button) return;
    const view = button.dataset.creatorView || button.dataset.creatorGo;
    if (['account', 'onboarding'].includes(view)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    showToast('Sign in before using creator tools. Browse previews freely, then create an account to publish or earn.');
    document.querySelector('.studio-nav-item[data-creator-view="account"]')?.click();
  }

  function formatCount(value) {
    if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
    return String(value);
  }

  function renderComments(button, comments) {
    const item = button.closest('.feed-item');
    const list = item?.querySelector('.comments-panel .comment-list');
    if (!list) return;
    list.replaceChildren();
    if (!comments.length) {
      const empty = document.createElement('li');
      empty.className = 'empty-comment';
      empty.textContent = 'No shared comments yet. Start a respectful conversation.';
      list.append(empty);
    } else {
      comments.forEach(entry => {
        const row = document.createElement('li');
        const name = document.createElement('strong');
        name.textContent = entry.displayName || 'Member';
        row.append(name, document.createTextNode(` ${entry.body}`));
        list.append(row);
      });
    }
    const count = button.querySelector('.action-count');
    if (count) count.textContent = formatCount(Number(button.dataset.baseCount || 0) + comments.length);
    button.dataset.serverCommentCount = String(comments.length);
  }

  async function loadComments(button) {
    const item = button.closest('.feed-item');
    const videoId = item?.dataset.videoId || item?.id;
    if (!videoId) return;
    try {
      const result = await request(`/api/v1/videos/${encodeURIComponent(videoId)}/comments`);
      renderComments(button, result.comments || []);
    } catch (error) { console.warn('Could not load shared comments.', error); }
  }

  async function postComment(form) {
    if (!user) {
      showToast('Sign in to post a comment that everyone can see.');
      return;
    }
    const item = form.closest('.feed-item');
    const button = item?.querySelector('.feed-action.open-comments');
    const input = form.querySelector('input');
    const submit = form.querySelector('button[type="submit"]');
    const videoId = item?.dataset.videoId || item?.id;
    const body = input?.value.trim();
    if (!videoId || !body) return;
    submit.disabled = true;
    try {
      await request(`/api/v1/videos/${encodeURIComponent(videoId)}/comments`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body })
      });
      input.value = '';
      if (button) await loadComments(button);
      showToast('Comment posted.');
    } catch (error) { showToast(error.message || 'Could not post that comment.'); }
    finally { submit.disabled = false; }
  }

  document.addEventListener('submit', event => {
    const form = event.target;
    if (!available) return;
    if (form.matches('form[data-profile-form="signin"], form[data-profile-form="signup"]')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      void authenticate(form);
      return;
    }
    if (form.matches('.comment-form')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      void postComment(form);
    }
  }, true);

  document.addEventListener('click', event => {
    guardCreatorViews(event);
    const signOutButton = event.target.closest('.backend-signout');
    if (signOutButton) {
      event.preventDefault();
      void signOut(signOutButton);
      return;
    }
    const commentsButton = event.target.closest('.feed-action.open-comments');
    if (available && commentsButton) void loadComments(commentsButton);
  }, true);

  window.KinkBackend = {
    get available() { return available; },
    get user() { return user; },
    request,
    persist: persistState,
    appReady() { updateAccountStatus(); }
  };
})();
