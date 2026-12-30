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
  function accountList(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(value) ? value : [];
    } catch { return []; }
  }
  function toggleAccountList(key, value) {
    const list = accountList(key);
    const index = list.indexOf(value);
    if (index < 0) list.push(value);
    else list.splice(index, 1);
    try { localStorage.setItem(key, JSON.stringify(list)); }
    catch { notify('This setting could not be saved in this browser.'); }
    return index < 0;
  }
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
    if (screen === 'watch') void loadInnerCircleComments();
  }
  const icCommentList = page.querySelector('#ic-comment-list');
  const icCommentCount = page.querySelector('#ic-comment-count');
  const icCommentStatus = page.querySelector('#ic-comment-status');
  const icCommentForm = page.querySelector('#ic-comment-form');
  const icCommentVideoId = 'ic-velvet-after-hours';
  function renderInnerCircleComments(comments) {
    icCommentList.replaceChildren();
    icCommentCount.textContent = String(comments.length);
    if (!comments.length) {
      const empty = document.createElement('li');
      empty.className = 'ic-comment-empty';
      empty.textContent = 'No comments yet. Start the conversation.';
      icCommentList.append(empty);
      return;
    }
    comments.forEach(comment => {
      const row = document.createElement('li');
      const author = document.createElement('strong');
      author.textContent = comment.displayName || 'Member';
      const body = document.createElement('span');
      body.textContent = comment.body;
      const time = document.createElement('small');
      const date = new Date(comment.createdAt);
      time.textContent = Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
      row.append(author, body, time);
      icCommentList.append(row);
    });
  }
  async function loadInnerCircleComments() {
    const backend = window.KinkBackend;
    if (!backend?.available) {
      icCommentStatus.textContent = 'Comments need the connected app server.';
      return;
    }
    try {
      const result = await backend.request(`/api/v1/videos/${icCommentVideoId}/comments`);
      renderInnerCircleComments(result.comments || []);
      icCommentStatus.textContent = '';
    } catch (error) {
      icCommentStatus.textContent = error.message || 'Comments could not be loaded.';
    }
  }
  icCommentForm?.addEventListener('submit', async event => {
    event.preventDefault();
    const backend = window.KinkBackend;
    if (!backend?.available) { icCommentStatus.textContent = 'Comments need the connected app server.'; return; }
    if (!backend.user) {
      icCommentStatus.textContent = 'Sign in to post a comment.';
      openAccountPage();
      return;
    }
    const input = icCommentForm.querySelector('input[name="body"]');
    const submit = icCommentForm.querySelector('button[type="submit"]');
    const body = input.value.trim();
    if (!body) return;
    submit.disabled = true;
    submit.textContent = 'Posting…';
    try {
      await backend.request(`/api/v1/videos/${icCommentVideoId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body })
      });
      input.value = '';
      await loadInnerCircleComments();
      icCommentStatus.textContent = 'Comment posted.';
    } catch (error) {
      icCommentStatus.textContent = error.message || 'Your comment could not be posted.';
    } finally {
      submit.disabled = false;
      submit.textContent = 'Post';
    }
  });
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
  const checkoutContinue = document.getElementById('ic-checkout-continue');
  function openCheckout(title, summary, action = null, actionLabel = 'Close') {
    document.getElementById('ic-checkout-title').textContent = title;
    document.getElementById('ic-checkout-summary').textContent = summary;
    checkoutContinue.textContent = actionLabel;
    checkoutContinue.disabled = false;
    checkoutAction = action;
    checkout.hidden = false;
    checkoutContinue.focus();
  }
  function openAccountPage() {
    document.querySelector('.bottom-nav .nav-item[data-tab="upload"]')?.click();
    document.querySelector('.studio-nav-item[data-creator-view="account"]')?.click();
  }
  async function requestCheckout(kind, product, title, description) {
    const backend = window.KinkBackend;
    if (!backend?.available) {
      openCheckout(title, 'The secure account and checkout service is unavailable. No payment was taken and this content remains locked.');
      return;
    }
    if (!backend.user) {
      openCheckout(title, 'Sign in or create a free account to continue. You can browse previews without signing in.', openAccountPage, 'Go to account');
      return;
    }

    openCheckout(title, `${description} Checking secure checkout availability…`);
    checkoutContinue.disabled = true;
    try {
      const result = await backend.request('/api/v1/inner-circle/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, product })
      });
      if (!result.checkoutUrl || !/^https:\/\//i.test(result.checkoutUrl)) {
        throw new Error('The payment service did not return a secure checkout link. Nothing was charged.');
      }
      window.location.assign(result.checkoutUrl);
    } catch (error) {
      document.getElementById('ic-checkout-summary').textContent = error.message || 'Secure checkout is unavailable. No payment was taken and the content remains locked.';
    } finally {
      checkoutContinue.disabled = false;
      checkoutContinue.textContent = 'Close';
      checkoutAction = null;
    }
  }
  const featuredReleaseId = 'ic:velvet-after-hours';
  const hotButton = page.querySelector('.ic-action-row button:nth-child(1)');
  const saveButton = page.querySelector('.ic-action-row button:nth-child(2)');
  const shareButton = page.querySelector('.ic-action-row button:nth-child(3)');
  const tipButton = page.querySelector('.ic-action-row button:nth-child(4)');
  const reportButton = page.querySelector('.ic-action-row button:nth-child(5)');
  const followButtons = [...page.querySelectorAll('.ic-channel-actions button:first-child, .ic-creator-row button')];
  function setAction(button, active, idleText, activeText) {
    if (!button) return;
    button.setAttribute('aria-pressed', String(active));
    button.textContent = active ? activeText : idleText;
  }
  const hasHot = accountList('afterdark.innerCircleLikes').includes(featuredReleaseId);
  const hasSaved = accountList('afterdark.innerCircleSaved').includes(featuredReleaseId);
  const isFollowing = accountList('afterdark.innerCircleFollowing').includes('creator-one');
  setAction(hotButton, hasHot, '🔥 Hot', '🔥 Hot · Sent');
  setAction(saveButton, hasSaved, '♡ Save', '♥ Saved');
  followButtons.forEach(button => setAction(button, isFollowing, 'Follow', 'Following'));
  hotButton?.addEventListener('click', () => {
    setAction(hotButton, toggleAccountList('afterdark.innerCircleLikes', featuredReleaseId), '🔥 Hot', '🔥 Hot · Sent');
  });
  saveButton?.addEventListener('click', () => {
    setAction(saveButton, toggleAccountList('afterdark.innerCircleSaved', featuredReleaseId), '♡ Save', '♥ Saved');
  });
  followButtons.forEach(button => button.addEventListener('click', () => {
    const following = toggleAccountList('afterdark.innerCircleFollowing', 'creator-one');
    followButtons.forEach(item => setAction(item, following, 'Follow', 'Following'));
  }));
  shareButton?.addEventListener('click', async () => {
    try {
      if (navigator.share) await navigator.share({ title: 'Velvet After Hours', url: window.location.href });
      else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(window.location.href);
        notify('Link copied.');
      } else notify('Sharing is unavailable in this browser.');
    } catch (error) {
      if (error?.name !== 'AbortError') notify('The link could not be shared.');
    }
  });
  tipButton?.addEventListener('click', () => {
    openCheckout('Tips are unavailable', 'Tip payments need a connected, supported payment provider. No charge was made.');
  });
  reportButton?.addEventListener('click', () => {
    notify('Reporting will be available when the moderation service is connected.');
  });
  page.querySelectorAll('[data-ic-buy]').forEach(button => button.addEventListener('click', () => {
    if (button.classList.contains('ic-video-art')) return;
    const price = button.dataset.icPrice ? `$${Number(button.dataset.icPrice).toFixed(2)} · ` : '';
    void requestCheckout('video', button.dataset.icBuy, 'Unlock this release', `${button.dataset.icBuy} · ${price}one-time purchase.`);
  }));
  page.querySelectorAll('.ic-video-buy button[data-ic-buy]').forEach(button => {
    button.textContent = 'Unlock';
    button.setAttribute('aria-label', `Unlock locked release ${button.dataset.icBuy}`);
  });
  page.querySelectorAll('[data-ic-subscribe]').forEach(button => button.addEventListener('click', () => {
    void requestCheckout('monthly', 'kink-monthly', 'KINK Monthly membership', 'Monthly access to the KINK members library.');
  }));
  // CMS releases are inserted after this page initializes; delegate their
  // locked previews so newly published Inner Circle cards keep working.
  page.addEventListener('click', event => {
    const button = event.target.closest('[data-cms-subscribe="true"]');
    if (!button || !page.contains(button)) return;
    void requestCheckout('monthly', 'kink-monthly', 'KINK Monthly membership', `${button.dataset.title || 'This release'} · monthly access to the members library.`);
  });
  page.querySelectorAll('[data-ic-close]').forEach(button => button.addEventListener('click', () => { checkout.hidden = true; checkoutAction = null; }));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !checkout.hidden) { checkout.hidden = true; checkoutAction = null; }
  });
  checkoutContinue.addEventListener('click', () => {
    const action = checkoutAction;
    checkoutAction = null;
    checkout.hidden = true;
    action?.();
  });
  const savedMode = readState('mode', 'video');
  setMode(savedMode === 'monthly' ? 'monthly' : 'video');
  page.removeAttribute('data-ic-member');
  // Remove access flags created by the old browser-only purchase mock.
  try {
    localStorage.removeItem(storagePrefix + 'member');
    localStorage.removeItem(storagePrefix + 'purchased');
  } catch { /* Private browsing may block storage; keep the section locked. */ }
  page.querySelectorAll('.ic-video-card').forEach(card => {
    const price = Number(card.dataset.price);
    const badge = card.querySelector('.ic-card-price');
    if (badge && Number.isFinite(price) && price > 0) badge.textContent = `$${price.toFixed(2)}`;
  });
  const featuredUnlock = page.querySelector('#ic-watch-screen .ic-unlock-wide');
  if (featuredUnlock) {
    featuredUnlock.dataset.icPrice = '4.99';
    featuredUnlock.innerHTML = '&#128274; Unlock full video &middot; $4.99';
  }
  const monthlyPrice = page.querySelector('.ic-monthly-section .ic-price strong');
  if (monthlyPrice) monthlyPrice.textContent = 'Monthly plan';
  const monthlyPriceNote = page.querySelector('.ic-monthly-section .ic-price span');
  if (monthlyPriceNote) monthlyPriceNote.textContent = 'Price confirmed before payment';
  setEntered(false);
})();
