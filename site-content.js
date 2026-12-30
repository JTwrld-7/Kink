'use strict';

// Published catalog records load from Supabase through the KINK server. The
// browser never receives the Supabase service-role key.
(() => {
  const $ = selector => document.querySelector(selector);
  const feed = $('[data-content-feed="home"]');
  const craveGrid = $('#crave-content-grid');
  const photoGrid = $('[data-content-feed="new_photos"]');
  const innerVideoGrid = $('#ic-video-grid');
  const innerVault = $('#ic-vault-grid');
  const sectionStatus = section => document.querySelector(`[data-content-state="${section}"]`);
  const contentSections = new Set(['home', 'crave', 'new_photos', 'inner_circle']);
  const activeLoads = new Map();
  const lastPayloads = new Map();

  function setStatus(section, message, error = false) {
    const node = sectionStatus(section);
    if (!node) return;
    node.textContent = message;
    node.hidden = !message;
    node.classList.toggle('is-error', error);
  }

  async function getPublished(section) {
    const response = await fetch(`/api/v1/content?section=${encodeURIComponent(section)}`, { credentials: 'same-origin', cache: 'no-store' });
    let payload = {};
    try { payload = await response.json(); } catch { /* Present the API error below. */ }
    if (!response.ok) throw new Error('Catalog request failed.');
    return payload;
  }

  function safeHttps(value) {
    try { const url = new URL(value); return url.protocol === 'https:' ? url.href : ''; }
    catch { return ''; }
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function emptyPanel(section, title, copy, actionLabel = '') {
    const panel = element('div', `cms-empty-state cms-empty-${section}`);
    panel.setAttribute('role', 'status');
    const mark = element('span', 'cms-empty-mark', 'K');
    mark.setAttribute('aria-hidden', 'true');
    const eyebrow = { home: 'KINK · PRIVATE BY NATURE', crave: 'CRAVE', photos: 'NUDES', inner: 'INNER CIRCLE' }[section] || 'KINK';
    panel.append(mark, element('p', 'cms-empty-eyebrow', eyebrow));
    panel.append(element('h2', '', title), element('p', 'cms-empty-copy', copy));
    if (actionLabel) {
      const action = element('button', 'cms-empty-action', actionLabel);
      action.type = 'button';
      action.addEventListener('click', () => document.querySelector('.bottom-nav .nav-item[data-tab="search"]')?.click());
      panel.append(action);
    }
    return panel;
  }

  function showUnavailable(section) {
    // Keep the public experience composed when the catalog is empty or its
    // backend is not configured; infrastructure details belong in the admin.
    if (section === 'home' && feed) {
      feed.querySelectorAll('.cms-feed-item, .cms-empty-state').forEach(item => item.remove());
      feed.append(emptyPanel('home', 'Fresh releases are on their way', 'New creator videos will appear here as they are published.', 'Explore Crave'));
      setStatus('home', '');
    } else if (section === 'crave' && craveGrid) {
      craveGrid.replaceChildren(emptyPanel('crave', 'Crave is getting ready', 'New videos and creator releases will appear here.'));
      setStatus('crave', '');
    } else if (section === 'new_photos' && photoGrid) {
      photoGrid.replaceChildren(emptyPanel('photos', 'New photos are on their way', 'Creator photo collections will appear here.'));
      setStatus('new_photos', '');
    } else if (section === 'inner_circle') {
      renderInnerCircle({ content: [], isMember: false });
    }
  }

  function playerFor(url, poster, title, className = 'cms-video-player', autoplay = false) {
    const safeUrl = safeHttps(url);
    if (!safeUrl) return null;
    let hostname = '';
    try { hostname = new URL(safeUrl).hostname.toLowerCase(); } catch { return null; }
    if (hostname.includes('dood')) {
      const frame = element('iframe', className);
      const frameUrl = new URL(safeUrl);
      if (autoplay) frameUrl.searchParams.set('autoplay', '1');
      frame.src = frameUrl.href;
      frame.title = title;
      frame.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'no-referrer';
      return frame;
    }
    const video = element('video', className);
    video.src = safeUrl;
    video.controls = true;
    video.playsInline = true;
    video.autoplay = autoplay;
    video.muted = false;
    video.preload = 'metadata';
    video.setAttribute('aria-label', title);
    const safePoster = safeHttps(poster);
    if (safePoster) video.poster = safePoster;
    return video;
  }

  function fitVideoToFrame(video) {
    const frame = video.parentElement;
    if (!(frame instanceof HTMLElement)) return;
    const fit = () => {
      const sourceWidth = video.videoWidth;
      const sourceHeight = video.videoHeight;
      const frameRect = frame.getBoundingClientRect();
      if (!sourceWidth || !sourceHeight || !frameRect.width || !frameRect.height) return;
      const scale = Math.min(frameRect.width / sourceWidth, frameRect.height / sourceHeight);
      video.style.width = `${Math.round(sourceWidth * scale)}px`;
      video.style.height = `${Math.round(sourceHeight * scale)}px`;
      video.style.aspectRatio = `${sourceWidth} / ${sourceHeight}`;
    };
    video.addEventListener('loadedmetadata', fit);
    if (video.readyState >= HTMLMediaElement.HAVE_METADATA) fit();
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(fit);
      observer.observe(frame);
      video.addEventListener('emptied', () => observer.disconnect(), { once: true });
    }
  }

  function attachSeekLine(video) {
    if (!(video instanceof HTMLVideoElement) || video.dataset.kinkSeekReady === 'true') return;
    const host = video.closest('.feed-item, .cms-content-art, .ic-vault-thumb');
    if (!host) return;
    video.dataset.kinkSeekReady = 'true';
    const line = element('div', 'kink-seekline');
    const slider = element('input', 'kink-seekline-slider');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '1000';
    slider.step = '1';
    slider.value = '0';
    slider.disabled = true;
    slider.setAttribute('aria-label', `Seek ${video.getAttribute('aria-label') || 'video'}`);
    line.append(slider);
    host.append(line);
    let dragging = false;

    const formatTime = seconds => {
      const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
      return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
    };
    const paint = ratio => {
      const amount = Math.max(0, Math.min(1, ratio));
      slider.style.setProperty('--seek-progress', `${amount * 100}%`);
    };
    const sync = () => {
      const duration = video.duration;
      const ready = Number.isFinite(duration) && duration > 0;
      slider.disabled = !ready;
      if (!ready) { paint(0); return; }
      const ratio = dragging ? Number(slider.value) / 1000 : video.currentTime / duration;
      if (!dragging) slider.value = String(Math.round(ratio * 1000));
      paint(ratio);
      slider.setAttribute('aria-valuetext', `${formatTime(ratio * duration)} of ${formatTime(duration)}`);
    };
    const stopFeedGesture = event => event.stopPropagation();
    ['pointerdown', 'pointerup', 'click', 'touchstart', 'touchend', 'keydown'].forEach(type => slider.addEventListener(type, stopFeedGesture));
    slider.addEventListener('pointerdown', () => { dragging = true; });
    slider.addEventListener('input', () => {
      const duration = video.duration;
      if (!Number.isFinite(duration) || duration <= 0) return;
      const ratio = Number(slider.value) / 1000;
      video.currentTime = ratio * duration;
      paint(ratio);
      slider.setAttribute('aria-valuetext', `${formatTime(ratio * duration)} of ${formatTime(duration)}`);
    });
    const finishScrub = () => { dragging = false; sync(); };
    slider.addEventListener('change', finishScrub);
    slider.addEventListener('pointerup', finishScrub);
    slider.addEventListener('pointercancel', finishScrub);
    ['loadedmetadata', 'durationchange', 'timeupdate', 'seeked', 'ended'].forEach(type => video.addEventListener(type, sync));
    sync();
  }

  const seekObserver = new MutationObserver(records => {
    records.forEach(record => record.addedNodes.forEach(node => {
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      if (node.matches('video')) attachSeekLine(node);
      node.querySelectorAll?.('video').forEach(attachSeekLine);
    }));
  });
  seekObserver.observe(document.body, { childList: true, subtree: true });
  document.querySelectorAll('video').forEach(attachSeekLine);

  function feedCard(item) {
    const article = element('article', 'feed-item cms-feed-item');
    article.id = `cms-home-${item.id}`;
    article.dataset.title = item.title;
    article.dataset.creator = 'KINK creator';
    article.dataset.category = item.category;
    article.dataset.tags = (item.tags || []).join(' ');
    article.dataset.downloadUrl = item.video_url || '';
    article.dataset.durationMinutes = '';
    article.dataset.views = '0';
    const scene = element('div', 'feed-scene');
    scene.setAttribute('aria-hidden', 'true');
    const poster = safeHttps(item.thumbnail_url);
    if (poster) scene.style.backgroundImage = `linear-gradient(180deg,#09070a30,#09070a65),url("${poster}")`;
    article.append(scene, element('div', 'feed-shade'));
    const copy = element('div', 'feed-copy');
    copy.append(element('div', 'eyebrow', 'Published creator video'));
    copy.append(element('h3', '', item.title));
    copy.append(element('p', 'feed-username', item.category));
    copy.append(element('p', 'feed-caption', item.description || (item.tags || []).join(' · ')));
    article.append(copy);
    const actions = element('div', 'feed-actions');
    const like = element('button', 'feed-action like');
    like.type = 'button';
    like.setAttribute('aria-label', 'Like this video');
    const logo = element('img');
    logo.src = './logo-icon-complete.png';
    logo.alt = '';
    logo.setAttribute('aria-hidden', 'true');
    like.append(logo, element('small', '', 'Like'));
    actions.append(like);
    article.append(actions);
    const play = element('button', 'cms-feed-play', '▶ Play video');
    play.type = 'button';
    play.addEventListener('click', () => {
      const player = playerFor(item.video_url, item.thumbnail_url, item.title, 'cms-feed-player', true);
      if (!player) { play.textContent = 'Video link unavailable'; return; }
      scene.removeAttribute('aria-hidden');
      scene.replaceChildren(player);
      play.remove();
      if (player.tagName === 'VIDEO') {
        fitVideoToFrame(player);
        player.play().catch(() => {
          player.muted = true;
          player.play().catch(() => {});
        });
      }
    }, { once: true });
    article.append(play);
    return article;
  }

  function cmsVideoCard(item, section) {
    const card = element('article', 'cms-content-card');
    card.dataset.cmsSearchable = 'true';
    card.dataset.title = item.title;
    card.dataset.creator = 'KINK creator';
    card.dataset.category = item.category;
    card.dataset.tags = (item.tags || []).join(' ');
    const artwork = element('div', 'cms-content-art');
    const poster = safeHttps(item.thumbnail_url);
    if (poster) artwork.style.backgroundImage = `linear-gradient(180deg,#05040712,#05040790),url("${poster}")`;
    const playButton = element('button', 'cms-content-play', '▶');
    playButton.type = 'button';
    playButton.setAttribute('aria-label', `Play ${item.title}`);
    playButton.addEventListener('click', () => {
      const player = playerFor(item.video_url, item.thumbnail_url, item.title, 'cms-content-player');
      if (!player) { playButton.textContent = 'Unavailable'; return; }
      artwork.replaceChildren(player);
      if (player.tagName === 'VIDEO') { fitVideoToFrame(player); player.play().catch(() => {}); }
    });
    artwork.append(playButton);
    const details = element('div', 'cms-content-details');
    details.append(element('strong', '', item.title));
    details.append(element('small', '', `${item.category}${item.tags?.length ? ' · ' + item.tags.join(', ') : ''}`));
    if (item.description) details.append(element('p', '', item.description));
    card.append(artwork, details);
    card.dataset.section = section;
    return card;
  }

  function renderPhotos(records) {
    if (!photoGrid) return;
    photoGrid.replaceChildren();
    let count = 0;
    for (const item of records) {
      for (const [index, photoValue] of (item.photo_urls || []).entries()) {
        const photoUrl = safeHttps(photoValue);
        if (!photoUrl) continue;
        count += 1;
        const card = element('button', `nudes-discover-card cms-photo-card discover-${['one','two','three','four'][index % 4]}`);
        card.type = 'button';
        card.dataset.title = item.title;
        card.dataset.discoverTitle = item.title;
        card.dataset.discoverCreator = item.category;
        card.dataset.discoverCopy = item.description || '';
        card.dataset.category = item.category;
        card.dataset.tags = (item.tags || []).join(' ');
        card.dataset.nudesTags = [...new Set([item.category, ...(item.tags || [])].map(tag => String(tag).trim().toLowerCase()).filter(Boolean))].join(',');
        const art = element('span', 'discover-art');
        const image = element('img', 'cms-photo-image');
        image.src = photoUrl;
        image.alt = `${item.title}, photo ${index + 1}`;
        image.loading = 'lazy';
        art.append(image, element('span', 'discover-tag', item.category));
        const meta = element('span', 'discover-meta');
        const avatar = element('span', 'discover-avatar', 'K');
        const byline = element('span', 'discover-byline');
        byline.append(element('strong', '', item.title), element('small', '', item.tags?.join(' · ') || 'New photo'));
        meta.append(avatar, byline);
        card.append(art, meta);
        card.addEventListener('click', () => window.open(photoUrl, '_blank', 'noopener,noreferrer'));
        photoGrid.append(card);
      }
    }
    if (!count) photoGrid.append(emptyPanel('photos', 'New photos are on their way', 'Creator photo collections will appear here.'));
    document.getElementById('nudes-search-input')?.dispatchEvent(new Event('input', { bubbles: true }));
    setStatus('new_photos', '');
  }

  function renderInnerCircle(payload) {
    const records = payload.content || [];
    if (innerVideoGrid) innerVideoGrid.replaceChildren(element('p', 'site-content-state', 'No pay-per-video releases yet.'));
    if (!innerVault) return;
    innerVault.replaceChildren();
    if (!records.length) {
      innerVault.append(emptyPanel('inner', 'Member releases are being prepared', 'New Inner Circle videos will appear here.'));
      setStatus('inner_circle', '');
      return;
    }
    setStatus('inner_circle', '');
    const note = element('p', 'site-content-note', payload.isMember ? 'Your membership is active.' : 'Members-only videos · subscribe to unlock full playback.');
    innerVault.append(note);
    for (const item of records) {
      const card = element('article', 'ic-vault-card cms-inner-card');
      const locked = item.is_locked || !item.video_url;
      const media = element(locked ? 'button' : 'div', `ic-vault-thumb ${locked ? '' : 'is-open'}`.trim());
      if (locked) {
        media.type = 'button';
        media.dataset.icSubscribe = '';
        media.dataset.cmsSubscribe = 'true';
        media.dataset.title = item.title;
        media.setAttribute('aria-label', `Subscribe to unlock ${item.title}`);
      } else {
        const player = playerFor(item.video_url, item.thumbnail_url, item.title, 'ic-member-player');
        if (player) {
          media.append(player);
          if (player.tagName === 'VIDEO') fitVideoToFrame(player);
        }
      }
      const poster = safeHttps(item.thumbnail_url);
      if (poster) media.style.backgroundImage = `linear-gradient(180deg,#07050836,#070508b0),url("${poster}")`;
      media.append(element('span', 'ic-vault-members-tag', 'KINK MONTHLY'));
      if (locked) {
        media.append(element('span', 'ic-vault-play', '🔒'));
        media.append(element('span', 'ic-vault-locked-label', 'Locked preview · Join monthly'));
      }
      const meta = element('div', 'ic-vault-meta');
      meta.append(element('span', 'ic-vault-avatar', 'K'));
      const copy = element('span', 'ic-vault-meta-copy');
      copy.append(element('strong', '', item.title), element('small', '', `${item.category} · Members only`));
      meta.append(copy);
      card.append(media, meta);
      innerVault.append(card);
    }
  }

  async function loadSection(section) {
    if (activeLoads.has(section)) return activeLoads.get(section);
    const task = (async () => {
      if (!lastPayloads.has(section)) setStatus(section, 'Loading…');
      try {
        const payload = await getPublished(section);
        const records = payload.content || [];
        const signature = JSON.stringify(payload);
        if (signature === lastPayloads.get(section)) {
          if (section === 'home' && !records.length) showUnavailable('home');
          if (section === 'crave' && !records.length) showUnavailable('crave');
          if (section === 'new_photos' && !records.some(item => item.photo_urls?.length)) renderPhotos([]);
          if (section === 'inner_circle' && !records.length) renderInnerCircle(payload);
          return;
        }
        lastPayloads.set(section, signature);
        if (section === 'home' && feed) {
          feed.querySelectorAll('.cms-feed-item').forEach(item => item.remove());
          feed.querySelectorAll('.cms-empty-state').forEach(item => item.remove());
          if (records.length) records.forEach(item => feed.append(feedCard(item)));
          else showUnavailable('home');
          setStatus('home', '');
          $('#feed-search')?.dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (section === 'crave' && craveGrid) {
          if (records.length) craveGrid.replaceChildren(...records.map(item => cmsVideoCard(item, section)));
          else showUnavailable('crave');
          setStatus('crave', '');
          document.getElementById('feed-search')?.dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (section === 'new_photos') renderPhotos(records);
        if (section === 'inner_circle') renderInnerCircle(payload);
      } catch {
        if (!lastPayloads.has(section)) showUnavailable(section);
      }
    })().finally(() => activeLoads.delete(section));
    activeLoads.set(section, task);
    return task;
  }

  async function loadAll() {
    await Promise.all(['home', 'crave', 'new_photos', 'inner_circle'].map(loadSection));
  }
  async function refreshChangedSection(detail) {
    const section = detail?.section;
    if (!contentSections.has(section)) return;
    const activeLoad = activeLoads.get(section);
    if (activeLoad) await activeLoad;
    void loadSection(section);
  }
  document.addEventListener('kink:content-updated', event => refreshChangedSection(event.detail));
  if ('BroadcastChannel' in window) {
    const contentChannel = new BroadcastChannel('kink-content-updated');
    contentChannel.addEventListener('message', event => refreshChangedSection(event.data));
  }
  window.addEventListener('storage', event => {
    if (event.key !== 'kink:content-updated' || !event.newValue) return;
    try { refreshChangedSection(JSON.parse(event.newValue)); } catch { /* Ignore malformed storage events. */ }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void loadAll();
  });
  window.setInterval(() => { if (!document.hidden) void loadAll(); }, 60000);
  void loadAll();
})();
