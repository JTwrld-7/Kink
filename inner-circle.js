(() => {
  const page = document.querySelector('.inner-circle-main-page');
  if (!page) return;
  const welcomePage = document.querySelector('[data-page="onlyfans"]');

  const videoSection = document.getElementById('ic-video-section');
  const monthlySection = document.getElementById('ic-monthly-section');
  const tabs = [...page.querySelectorAll('.ic-mode-switch [role="tab"]')];
  const mainToolbar = document.getElementById('ic-main-toolbar');
  const filterChips = page.querySelector('.ic-filter-chips');
  const mainContent = document.getElementById('ic-content');
  const extraScreens = [...page.querySelectorAll('.ic-screen')];
  const innerNav = page.querySelector('.ic-bottom-nav');
  const globalNav = document.querySelector('.bottom-nav');
  const toast = document.getElementById('toast');
  const storagePrefix = 'kink.innerCircle.';
  const readState = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(storagePrefix + key)) ?? fallback; }
    catch { return fallback; }
  };
  const writeState = (key, value) => {
    try { localStorage.setItem(storagePrefix + key, JSON.stringify(value)); }
    catch { /* Continue as an in-memory prototype when storage is unavailable. */ }
  };
  const purchased = new Set(readState('purchased', []));
  let checkoutAction = null;
  let toastTimer;

  function notify(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 2600);
  }

  function setMode(mode) {
    const monthly = mode === 'monthly';
    page.dataset.icMode = mode;
    writeState('mode', mode);
    videoSection.hidden = monthly;
    monthlySection.hidden = !monthly;
    tabs.forEach(tab => {
      const active = tab.dataset.icMode === mode;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });

  }

  function setEntered(entered) {
    page.hidden = !entered;
    if (entered) {
      page.dataset.icVisited = 'true';
      if (welcomePage) welcomePage.hidden = true;
    } else if (page.dataset.icVisited === 'true' && welcomePage) {
      welcomePage.hidden = false;
    }
    mainToolbar.hidden = !entered;
    page.querySelector('.ic-mode-switch').hidden = !entered;
    filterChips.hidden = !entered;
    mainContent.hidden = !entered;
    extraScreens.forEach(screen => { screen.hidden = true; });
    // Keep the app's real bottom navigation visible so its section icons retain
    // their normal states; the inner-page duplicate is intentionally unused.
    if (innerNav) innerNav.hidden = true;
    if (globalNav) globalNav.hidden = false;
    if (entered) page.querySelector('.ic-mode-switch [role="tab"]')?.focus();
  }

  document.getElementById('ic-enter-main').addEventListener('click', () => setEntered(true));
  document.getElementById('ic-back-home').addEventListener('click', () => setEntered(false));
  document.querySelector('.bottom-nav .nav-item[data-tab="onlyfans"]')?.addEventListener('click', () => setEntered(false));

  function showScreen(screen) {
    const feed = screen === 'feed';
    mainContent.hidden = !feed;
    filterChips.hidden = !feed;
    page.querySelector('.ic-mode-switch').hidden = !feed;
    extraScreens.forEach(panel => { panel.hidden = panel.id !== 'ic-' + screen + '-screen'; });
    innerNav?.querySelectorAll('[data-ic-screen]').forEach(button => button.classList.toggle('active', button.dataset.icScreen === screen));
  }
  page.querySelectorAll('[data-ic-screen]').forEach(button => button.addEventListener('click', () => showScreen(button.dataset.icScreen)));
  page.querySelectorAll('[data-ic-exit-tab]').forEach(button => button.addEventListener('click', () => {
    setEntered(false);
    document.querySelector(`.bottom-nav .nav-item[data-tab="${button.dataset.icExitTab}"]`)?.click();
  }));
  document.getElementById('ic-search-open').addEventListener('click', () => showScreen('search'));
  page.querySelector('.ic-search-field input')?.addEventListener('input', event => {
    const query = event.currentTarget.value.trim().toLowerCase();
    page.querySelectorAll('.ic-search-tags button, .ic-category-grid button').forEach(item => {
      item.hidden = Boolean(query) && !item.textContent.toLowerCase().includes(query);
    });
  });
  document.querySelectorAll('.ic-video-art').forEach(button => button.addEventListener('click', () => showScreen('watch')));
  document.querySelectorAll('.ic-video-meta').forEach(button => button.addEventListener('click', () => showScreen('channel')));
  page.querySelectorAll('.ic-filter-chips button').forEach(button => button.addEventListener('click', () => {
    page.querySelectorAll('.ic-filter-chips button').forEach(item => item.classList.toggle('active', item === button));
    const filter = button.textContent.trim().toLowerCase();
    page.querySelectorAll('.ic-video-card').forEach(card => {
      const visible = filter === 'for you' || filter === 'verified' || filter === 'hot now' || filter === 'top rated' || filter === 'most unlocked' || (filter === 'new' && Number(card.dataset.order) >= 2);
      card.hidden = !visible;
    });
  }));

  page.querySelectorAll('.ic-channel-tabs button').forEach(button => button.addEventListener('click', () => {
    page.querySelectorAll('.ic-channel-tabs button').forEach(item => item.classList.toggle('active', item === button));
  }));
  page.querySelectorAll('.ic-mood-dial button').forEach(button => button.addEventListener('click', () => {
    page.querySelectorAll('.ic-mood-dial button').forEach(item => item.classList.toggle('active', item === button));
    const mood = button.textContent.trim();
    const name = page.querySelector('.ic-mood-name');
    const primary = page.querySelector('.ic-mood-primary');
    if (name) name.textContent = mood;
    if (primary) primary.textContent = `Show me ${mood} videos`;
  }));
  page.querySelectorAll('.ic-action-row button, .ic-channel-actions button:first-child, .ic-creator-row button').forEach(button => button.addEventListener('click', () => {
    if (/follow/i.test(button.textContent)) {
      const following = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(following));
      button.textContent = following ? 'Following' : 'Follow';
    }
    notify(`${button.textContent.trim()} is ready for account integration.`);
  }));

  page.querySelectorAll('[data-ic-mode]').forEach(button => {
    button.addEventListener('click', () => setMode(button.dataset.icMode));
  });

  page.querySelector('.ic-mode-switch').addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const current = Math.max(0, tabs.indexOf(document.activeElement));
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (current + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
    tabs[next].focus();
    setMode(tabs[next].dataset.icMode);
  });

  document.getElementById('ic-sort').addEventListener('change', event => {
    const cards = [...page.querySelectorAll('.ic-video-card')];
    const order = event.currentTarget.value;
    cards.sort((a, b) => order === 'price-low' ? Number(a.dataset.price) - Number(b.dataset.price) : order === 'price-high' ? Number(b.dataset.price) - Number(a.dataset.price) : Number(b.dataset.order) - Number(a.dataset.order));
    document.getElementById('ic-video-grid').replaceChildren(...cards);
  });

  const checkout = document.getElementById('ic-checkout-modal');
  function openCheckout(title, summary, action = null) {
    document.getElementById('ic-checkout-title').textContent = title;
    document.getElementById('ic-checkout-summary').textContent = summary;
    checkoutAction = action;
    checkout.hidden = false;
    document.getElementById('ic-checkout-continue').focus();
  }
  function markPurchased(title) {
    purchased.add(title);
    writeState('purchased', [...purchased]);
    page.querySelectorAll('.ic-video-card').forEach(card => {
      if (card.dataset.title !== title) return;
      card.classList.add('is-unlocked');
      card.querySelector('.ic-lock')?.setAttribute('hidden', '');
      const button = card.querySelector('.ic-video-buy button');
      if (button) { button.textContent = 'Unlocked'; button.disabled = true; }
    });
    const watchButton = page.querySelector('#ic-watch-screen .ic-unlock-wide');
    if (watchButton && title === 'Velvet After Hours') { watchButton.textContent = 'Unlocked'; watchButton.disabled = true; }
  }
  function restorePurchases() { purchased.forEach(markPurchased); }
  page.querySelectorAll('[data-ic-buy]').forEach(button => button.addEventListener('click', () => {
    if (button.classList.contains('ic-video-art')) return;
    if (purchased.has(button.dataset.icBuy)) { notify('This release is already unlocked on this device.'); return; }
    const price = Number(button.dataset.icPrice || 0).toFixed(2);
    openCheckout('Unlock this release', `${button.dataset.icBuy} · $${price} one-time purchase. Secure checkout is not connected.`, () => markPurchased(button.dataset.icBuy));
  }));
  page.querySelectorAll('.ic-video-buy button[data-ic-buy]').forEach(button => {
    button.textContent = 'Locked';
    button.setAttribute('aria-label', `Unlock locked release ${button.dataset.icBuy}`);
    button.addEventListener('click', () => {
      document.getElementById('ic-checkout-summary').textContent = `${button.dataset.icBuy} is locked for pay-per-video access. Secure checkout will show purchase details before payment.`;
    });
  });
  page.querySelectorAll('[data-ic-subscribe]').forEach(button => button.addEventListener('click', () => {
    if (readState('member', false)) { notify('KINK Monthly is already active on this device.'); return; }
    openCheckout('KINK monthly membership', 'Monthly access to the KINK members library. The plan price will be shown before checkout is connected.', () => {
      writeState('member', true);
      page.dataset.icMember = 'true';
      page.querySelectorAll('[data-ic-subscribe]').forEach(item => { item.textContent = 'Membership active'; item.disabled = true; });
    });
  }));
  page.querySelectorAll('[data-ic-close]').forEach(button => button.addEventListener('click', () => { checkout.hidden = true; }));
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !checkout.hidden) checkout.hidden = true; });
  document.getElementById('ic-checkout-continue').addEventListener('click', () => {
    const action = checkoutAction;
    checkoutAction = null;
    checkout.hidden = true;
    action?.();
    notify('Prototype access updated on this device. Secure payment is not connected.');
  });

  const savedMode = readState('mode', 'video');
  setMode(savedMode === 'monthly' ? 'monthly' : 'video');
  if (readState('member', false)) {
    page.dataset.icMember = 'true';
    page.querySelectorAll('[data-ic-subscribe]').forEach(item => { item.textContent = 'Membership active'; item.disabled = true; });
  }
  restorePurchases();
  setEntered(false);
})();
