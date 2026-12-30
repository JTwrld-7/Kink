'use strict';

// Load account state before the legacy page script reads localStorage.
(() => {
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

  async function api(path, options = {}) {
    const response = await fetch(path, { credentials: 'same-origin', ...options });
    if (!response.ok) throw new Error(`Backend request failed (${response.status}).`);
    return response.json();
  }

  async function loadScripts() {
    for (const source of ['backend-client.js', 'nudes-story-storage.js', 'app.js', 'inner-circle.js', 'crave-search.js', 'site-content.js']) {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `./${source}`;
        script.onload = resolve;
        script.onerror = () => reject(new Error(`Could not load ${source}.`));
        document.body.append(script);
      });
    }
  }

  function localState() {
    const result = {};
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (!allowedKeys.has(key)) continue;
      try { result[key] = JSON.parse(localStorage.getItem(key)); }
      catch { /* Ignore malformed browser-local values. */ }
    }
    return result;
  }

  function storeLocalState(state) {
    for (const [key, value] of Object.entries(state)) {
      if (allowedKeys.has(key)) localStorage.setItem(key, JSON.stringify(value));
    }
  }

  async function hydrateAccountState(payload) {
    const local = localState();
    const remote = payload.state || {};
    const merged = { ...remote };
    for (const [key, value] of Object.entries(local)) {
      if (!Object.hasOwn(remote, key)) merged[key] = value;
      else if (arrayKeys.has(key) && Array.isArray(value) && Array.isArray(remote[key])) {
        merged[key] = [...new Set([...remote[key], ...value])];
      }
    }
    storeLocalState(merged);
    for (const [key, value] of Object.entries(merged)) {
      if (JSON.stringify(value) === JSON.stringify(remote[key])) continue;
      try {
        await api('/api/v1/state', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key, value })
        });
      } catch (error) { console.warn('Could not sync one account setting yet.', error); }
    }
  }

  async function start() {
    const boot = { available: false, user: null };
    try {
      const payload = await api('/api/v1/state');
      boot.available = true;
      boot.user = payload.user || null;
      if (boot.user) await hydrateAccountState(payload);
    } catch { /* File-open and offline previews continue with browser-local behavior. */ }
    window.__KINK_BACKEND_BOOT__ = boot;
    try { await loadScripts(); }
    catch (error) { console.error(error); return; }

    const tabName = sessionStorage.getItem('kink:return-tab');
    const viewName = sessionStorage.getItem('kink:return-creator-view');
    if (tabName) {
      document.querySelectorAll('.bottom-nav .nav-item').forEach(button => {
        if (button.dataset.tab === tabName) button.click();
      });
      if (tabName === 'upload' && viewName) {
        document.querySelectorAll('.studio-nav-item').forEach(button => {
          if (button.dataset.creatorView === viewName) button.click();
        });
      }
      sessionStorage.removeItem('kink:return-tab');
      sessionStorage.removeItem('kink:return-creator-view');
    }
    window.KinkBackend?.appReady?.();
    const notice = sessionStorage.getItem('kink:backend-notice');
    if (notice) {
      sessionStorage.removeItem('kink:backend-notice');
      const toast = document.getElementById('toast');
      if (toast) {
        toast.textContent = notice;
        toast.hidden = false;
        setTimeout(() => { toast.hidden = true; }, 3200);
      }
    }
  }

  start();
})();
