    // Age gate and browser-storage helpers
    const gate = document.getElementById('age-gate');
    const toast = document.getElementById('toast');
    let toastTimer;
    function showToast(message) {
      toast.textContent = message;
      toast.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { toast.hidden = true; }, 2400);
    }
    function readStore(key, fallback) {
      try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
      catch { return fallback; }
    }
    function writeStore(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); return true; }
      catch { showToast('Browser storage is blocked; changes may not persist.'); return false; }
    }
    try { if (sessionStorage.getItem('adult-confirmed') === 'yes') gate.hidden = true; } catch { /* Keep the age prompt visible when storage is unavailable. */ }
    document.getElementById('enter').addEventListener('click', () => {
      try { sessionStorage.setItem('adult-confirmed', 'yes'); } catch { /* The prompt still closes for this page view. */ }
      gate.hidden = true;
      document.querySelector('.feed').focus();
    });
    document.getElementById('exit').addEventListener('click', () => {
      window.location.replace('https://www.google.com/');
    });
    document.querySelectorAll('.gate-links a').forEach(link => {
      link.addEventListener('click', () => {
        const policy = document.querySelector(link.getAttribute('href'));
        if (policy) policy.open = true;
      });
    });
    // Feed actions: comments, likes, and the saved-video shortcut
    const savedVideos = new Set(readStore('afterdark.saved', []));
    const feedCategories = ['Adult videos','Couples','Behind the scenes','Amateur','Curated scenes','Solo','Adult videos','New releases','LGBTQ+','Couples'];
    const sampleVideoStats = [
      { views:1840000, minutes:18 }, { views:962000, minutes:24 }, { views:731000, minutes:16 },
      { views:648000, minutes:21 }, { views:512000, minutes:14 }, { views:438000, minutes:19 },
      { views:327000, minutes:12 }, { views:281000, minutes:26 }, { views:194000, minutes:17 },
      { views:126000, minutes:22 },
    ];
    const sampleEngagement = [
      { likes:12800, comments:642, saves:2400 }, { likes:9200, comments:418, saves:1700 },
      { likes:7800, comments:356, saves:1300 }, { likes:6900, comments:301, saves:1100 },
      { likes:5400, comments:248, saves:890 }, { likes:4700, comments:212, saves:760 },
      { likes:3500, comments:166, saves:590 }, { likes:2900, comments:139, saves:480 },
      { likes:2100, comments:104, saves:360 }, { likes:1400, comments:72, saves:240 },
    ];
    function formatActionCount(count) {
      if (count >= 1000000) return (count / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
      if (count >= 1000) return (count / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
      return String(count);
    }
    function formatViewCount(count) {
      if (count >= 1000000) return (count / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
      if (count >= 1000) return Math.round(count / 1000) + 'K';
      return String(count);
    }
    document.querySelectorAll('.feed-scene').forEach(scene => {
      const illustration = document.createElement('span');
      illustration.className = 'feed-illustration';
      illustration.setAttribute('aria-hidden', 'true');
      illustration.innerHTML = '<span class="feed-figure"></span><span class="feed-figure"></span>';
      scene.append(illustration);
    });
    const followedChannels = new Set(readStore('afterdark.followedChannels', []));
    const followChannelButton = document.getElementById('follow-channel');
    const demoChannelId = 'afterdark-studio';
    function updateFollowChannelButton() {
      const following = followedChannels.has(demoChannelId);
      followChannelButton.textContent = following ? 'Following' : '+ Follow';
      followChannelButton.setAttribute('aria-pressed', String(following));
    }
    document.getElementById('channel-preview-count').textContent = document.querySelectorAll('.feed-item').length;
    updateFollowChannelButton();
    followChannelButton.addEventListener('click', () => {
      if (followedChannels.has(demoChannelId)) followedChannels.delete(demoChannelId);
      else followedChannels.add(demoChannelId);
      writeStore('afterdark.followedChannels', Array.from(followedChannels));
      updateFollowChannelButton();
      showToast(followedChannels.has(demoChannelId) ? 'Following KINK Studio' : 'Unfollowed KINK Studio');
    });
    const topDownloads = document.getElementById('top-downloads');
    topDownloads.classList.remove('top-downloads');
    topDownloads.classList.add('downloads-library-shortcut');
    document.querySelector('.profile-section-heading').append(topDownloads);
    const homeSearchButton = document.getElementById('home-search-button');
    const homeSearchInput = document.getElementById('home-search-input');
    homeSearchButton.addEventListener('click', () => {
      const opening = homeSearchInput.hidden;
      homeSearchInput.hidden = !opening;
      homeSearchButton.setAttribute('aria-expanded', String(opening));
      if (opening) homeSearchInput.focus();
      else { homeSearchInput.value = ''; filterHomeFeed(''); }
    });
    function filterHomeFeed(query) {
      const term = query.trim().toLocaleLowerCase();
      document.querySelectorAll('.feed-item').forEach(item => {
        item.hidden = Boolean(term) && !item.querySelector('.feed-copy').textContent.toLocaleLowerCase().includes(term);
      });
    }
    homeSearchInput.addEventListener('input', () => filterHomeFeed(homeSearchInput.value));
    homeSearchInput.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      homeSearchInput.value = '';
      filterHomeFeed('');
      homeSearchInput.hidden = true;
      homeSearchButton.setAttribute('aria-expanded', 'false');
      homeSearchButton.focus();
    });
    function updateDownloadsShortcut() {
      document.getElementById('download-count').textContent = savedVideos.size;
      topDownloads.setAttribute('aria-label', 'Open Downloads, ' + savedVideos.size + ' downloaded videos');
    }
    updateDownloadsShortcut();
    topDownloads.addEventListener('click', () => {
      document.querySelector('.nav-item[data-tab="upload"]').click();
      setCreatorView('account');
      renderSavedVideos();
    });
    const likedVideos = new Set(readStore('afterdark.likes', []));
    function initializeFeedItem(item, index) {
      if (item.dataset.kinkEnhanced === 'true') return;
      const likeButton = item.querySelector('.feed-action.like');
      const actions = item.querySelector('.feed-actions');
      if (!likeButton || !actions) return;
      item.dataset.kinkEnhanced = 'true';
      item.dataset.feedIndex = String(index);
      const existingId = item.dataset.videoId || item.id;
      const duplicateId = existingId && document.getElementById(existingId) && document.getElementById(existingId) !== item;
      item.id = existingId && !duplicateId ? existingId : 'video-' + (index + 1);
      item.dataset.videoId = item.id;
      item.dataset.category = item.dataset.category || feedCategories[index] || 'Creator stories';
      item.dataset.views = item.dataset.views || sampleVideoStats[index]?.views || 0;
      item.dataset.durationMinutes = item.dataset.durationMinutes || sampleVideoStats[index]?.minutes || 0;
      const engagement = sampleEngagement[index] || { likes:0, comments:0, saves:0 };
      likeButton.dataset.baseCount = engagement.likes;
      const likeCount = document.createElement('span');
      likeCount.className = 'action-count';
      likeCount.textContent = formatActionCount(engagement.likes);
      likeButton.insertBefore(likeCount, likeButton.querySelector('small'));
      const openButton = document.createElement('button');
      openButton.className = 'feed-action open-comments';
      openButton.type = 'button';
      openButton.setAttribute('aria-label', 'Open comments for video ' + (index + 1));
      openButton.innerHTML = `<svg class="comment-icon" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="comment-ring-red-${index}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9ba4"></stop><stop offset=".3" stop-color="#ff263c"></stop><stop offset=".72" stop-color="#ed1028"></stop><stop offset="1" stop-color="#9f0719"></stop></linearGradient><linearGradient id="comment-dot-red-${index}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb1b7"></stop><stop offset=".4" stop-color="#ff263c"></stop><stop offset="1" stop-color="#c4001d"></stop></linearGradient></defs><path d="M12 2.3c-5.5 0-9.6 3.7-9.6 8.5 0 3.5 2 6.3 5.3 7.7l-1 3 4.8-2c5.3.2 9.9-3.4 9.9-8.6 0-4.9-4-8.6-9.4-8.6Z" fill="#100c10" stroke="url(#comment-ring-red-${index})" stroke-width="1.7" stroke-linejoin="round"></path><path d="M6 5.4c2.6-2 6.1-2.5 9-1.2" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width=".65" stroke-linecap="round"></path><circle cx="7.8" cy="11" r="1.25" fill="url(#comment-dot-red-${index})" stroke="#900817" stroke-width=".3"></circle><circle cx="12" cy="11" r="1.25" fill="url(#comment-dot-red-${index})" stroke="#900817" stroke-width=".3"></circle><circle cx="16.2" cy="11" r="1.25" fill="url(#comment-dot-red-${index})" stroke="#900817" stroke-width=".3"></circle></svg><small>Comments</small>`;
      openButton.dataset.baseCount = engagement.comments;
      const commentCount = document.createElement('span');
      commentCount.className = 'action-count';
      commentCount.textContent = formatActionCount(engagement.comments);
      openButton.insertBefore(commentCount, openButton.querySelector('small'));
      actions.append(openButton);
      const saveButton = document.createElement('button');
      saveButton.className = 'feed-action save-video download-video';
      saveButton.type = 'button';
      saveButton.setAttribute('aria-label', 'Download video ' + (index + 1));
      saveButton.innerHTML = '<img class="save-icon download-action-icon" src="./download icon.jpeg" alt="" aria-hidden="true"><small>Download</small>';
      saveButton.dataset.baseCount = engagement.saves;
      const saveCount = document.createElement('span');
      saveCount.className = 'action-count';
      saveCount.textContent = formatActionCount(engagement.saves);
      saveButton.insertBefore(saveCount, saveButton.querySelector('small'));
      actions.append(saveButton);
      const videoId = item.id;
      const initiallyLiked = likedVideos.has(videoId);
      likeButton.dataset.videoId = videoId;
      likeButton.dataset.liked = String(initiallyLiked);
      likeButton.classList.toggle('is-liked', initiallyLiked);
      likeButton.classList.toggle('is-kissed', initiallyLiked);
      likeButton.querySelector('img').src = './logo-icon-complete.png';
      likeCount.textContent = formatActionCount(engagement.likes + (initiallyLiked ? 1 : 0));
      likeButton.querySelector('small').textContent = initiallyLiked ? 'Liked' : 'Like';
      const soundButton = document.createElement('button');
      soundButton.className = 'feed-sound-toggle';
      soundButton.type = 'button';
      soundButton.setAttribute('aria-label', 'Turn video sound on');
      soundButton.setAttribute('aria-pressed', 'false');
      soundButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"></path><path d="M16 9a5 5 0 0 1 0 6"></path><path d="M19 6a9 9 0 0 1 0 12"></path></svg>';
      item.append(soundButton);
      let observedAudioVideo = null;
      const syncSoundButton = video => {
        const soundOn = Boolean(video && !video.muted && video.volume > 0);
        soundButton.setAttribute('aria-pressed', String(soundOn));
        soundButton.setAttribute('aria-label', soundOn ? 'Mute video' : 'Turn video sound on');
        soundButton.classList.toggle('is-sound-on', soundOn);
        soundButton.innerHTML = soundOn
          ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"></path><path d="M16 9a5 5 0 0 1 0 6"></path><path d="M19 6a9 9 0 0 1 0 12"></path></svg>'
          : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"></path><path d="m16 9 5 6m0-6-5 6"></path></svg>';
      };
      const observeAudioVideo = () => {
        const video = item.querySelector('video');
        if (!video || observedAudioVideo === video) return video;
        observedAudioVideo = video;
        video.addEventListener('volumechange', () => syncSoundButton(video));
        syncSoundButton(video);
        return video;
      };
      const soundObserver = new MutationObserver(observeAudioVideo);
      soundObserver.observe(item, { childList: true, subtree: true });
      observeAudioVideo();
      soundButton.addEventListener('click', async event => {
        event.stopPropagation();
        let video = observeAudioVideo();
        if (!video) {
          item.querySelector('.cms-feed-play')?.click();
          video = observeAudioVideo();
        }
        if (!video) { showToast('Sound controls are available when this video starts playing.'); return; }
        if (video.muted || video.volume === 0) {
          video.muted = false;
          video.volume = 1;
          try {
            await video.play();
            syncSoundButton(video);
          } catch {
            video.muted = true;
            syncSoundButton(video);
            showToast('Tap the video player’s sound control to enable audio.');
          }
        } else {
          video.muted = true;
          syncSoundButton(video);
        }
      });
      likeButton.addEventListener('click', () => {
        const liked = likeButton.dataset.liked === 'true';
        likeButton.dataset.liked = String(!liked);
        likeCount.textContent = formatActionCount(engagement.likes + (liked ? 0 : 1));
        if (liked) likedVideos.delete(videoId); else likedVideos.add(videoId);
        writeStore('afterdark.likes', Array.from(likedVideos));
        likeButton.classList.toggle('is-liked', !liked);
        likeButton.classList.toggle('is-kissed', !liked);
        likeButton.querySelector('img').src = './logo-icon-complete.png';
        likeButton.querySelector('small').textContent = liked ? 'Like' : 'Liked';
        likeButton.setAttribute('aria-label', liked ? 'Like this preview' : 'Unlike this preview');
      });
      const initiallyDownloaded = savedVideos.has(videoId);
      saveButton.dataset.saved = String(initiallyDownloaded);
      saveCount.textContent = formatActionCount(engagement.saves + (initiallyDownloaded ? 1 : 0));
      saveButton.classList.toggle('is-saved', initiallyDownloaded);
      saveButton.querySelector('small').textContent = initiallyDownloaded ? 'Downloaded' : 'Download';
      saveButton.addEventListener('click', () => {
        const video = item.querySelector('video');
        const source = item.dataset.downloadUrl || video?.currentSrc || video?.src || video?.querySelector('source[src]')?.src;
        if (!source) { showToast('This preview has no video file to download yet.'); return; }
        let parsedSource;
        try { parsedSource = new URL(source, location.href); }
        catch { showToast('This video has an invalid download source.'); return; }
        if (!['http:', 'https:', 'blob:'].includes(parsedSource.protocol)) { showToast('This video source cannot be downloaded.'); return; }
        const safeTitle = (item.querySelector('.feed-copy h3')?.textContent || videoId).trim().replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-').slice(0, 80);
        const sourceName = parsedSource.pathname.split('/').pop() || '';
        const anchor = document.createElement('a');
        anchor.href = parsedSource.href;
        anchor.download = /\.[a-z0-9]{2,5}$/i.test(sourceName) ? sourceName : safeTitle + '.mp4';
        anchor.hidden = true;
        document.body.append(anchor);
        anchor.click();
        anchor.remove();
        if (!savedVideos.has(videoId)) {
          savedVideos.add(videoId);
          saveButton.dataset.saved = 'true';
          saveCount.textContent = formatActionCount(engagement.saves + 1);
          saveButton.classList.add('is-saved');
          saveButton.querySelector('small').textContent = 'Downloaded';
          saveButton.setAttribute('aria-label', 'Download video again');
          writeStore('afterdark.saved', Array.from(savedVideos));
          updateDownloadsShortcut();
        }
        showToast('Download started.');
        renderSavedVideos();
      });

      const panel = document.createElement('section');
      panel.className = 'comments-panel';
      panel.hidden = true;
      panel.setAttribute('aria-label', 'Comments for video ' + (index + 1));
      panel.innerHTML = '<div class="comments-head"><h4>Comments</h4><button class="comments-close" type="button" aria-label="Close comments">×</button></div><ul class="comment-list"><li class="empty-comment">No comments yet. Start a respectful conversation.</li></ul><form class="comment-form"><input type="text" maxlength="300" placeholder="Add a comment…" aria-label="Add a comment" required><button type="submit">Post</button></form>';
      item.append(panel);
      const savedComments = readStore('afterdark.comments.' + videoId, readStore('afterdark.comments.' + index, []));
      const commentList = panel.querySelector('.comment-list');
      if (savedComments.length) {
        commentList.replaceChildren();
        savedComments.forEach(saved => {
          const comment = document.createElement('li');
          const name = document.createElement('strong');
          name.textContent = 'You';
          comment.append(name, document.createTextNode(saved));
          commentList.append(comment);
        });
      }
      commentCount.textContent = formatActionCount(engagement.comments + savedComments.length);
      openButton.addEventListener('click', () => { panel.hidden = false; panel.querySelector('input').focus(); });
      panel.querySelector('.comments-close').addEventListener('click', () => { panel.hidden = true; openButton.focus(); });
      panel.querySelector('form').addEventListener('submit', event => {
        event.preventDefault();
        const input = panel.querySelector('input');
        const message = input.value.trim();
        if (!message) return;
        panel.querySelector('.empty-comment')?.remove();
        const comment = document.createElement('li');
        const name = document.createElement('strong');
        name.textContent = 'You';
        comment.append(name, document.createTextNode(message));
        panel.querySelector('.comment-list').append(comment);
        commentCount.textContent = formatActionCount(engagement.comments + panel.querySelectorAll('.comment-list li:not(.empty-comment)').length);
        const saved = Array.from(panel.querySelectorAll('.comment-list li')).map(row => row.lastChild.textContent).filter(Boolean);
        writeStore('afterdark.comments.' + videoId, saved);
        input.value = '';
      });
      const kissFeedback = document.createElement('div');
      kissFeedback.className = 'kiss-feedback';
      kissFeedback.setAttribute('aria-hidden', 'true');
      kissFeedback.innerHTML = '<img class="kiss-one" src="./logo-icon-complete.png" alt=""><img class="kiss-two" src="./logo-icon-complete.png" alt="">';
      item.append(kissFeedback);
      let previousTap = null;
      let singleTapTimer;
      let kissHideTimer;
      const playbackFeedback = document.createElement('div');
      playbackFeedback.className = 'feed-playback-feedback';
      playbackFeedback.setAttribute('aria-hidden', 'true');
      item.append(playbackFeedback);
      let playbackFeedbackTimer;
      const showKissFeedback = () => {
        clearTimeout(kissHideTimer);
        kissFeedback.classList.remove('is-kissing');
        kissFeedback.style.visibility = 'visible';
        kissFeedback.style.opacity = '1';
        void kissFeedback.offsetWidth;
        kissFeedback.classList.add('is-kissing');
        kissHideTimer = setTimeout(() => {
          kissFeedback.classList.remove('is-kissing');
          kissFeedback.style.opacity = '0';
          kissFeedback.style.visibility = 'hidden';
        }, 2200);
      };
      const registerKiss = () => {
        if (likeButton.dataset.liked !== 'true') likeButton.click();
        likeButton.classList.add('is-kissed');
        showKissFeedback();
      };
      const toggleFeedPlayback = () => {
        const video = item.querySelector('video');
        if (!video) return;
        if (video.paused || video.ended) {
          video.play().then(() => {
            playbackFeedback.textContent = '▶';
            item.classList.remove('is-paused');
            item.dataset.kinkUserPaused = 'false';
          }).catch(() => {
            playbackFeedback.textContent = '▶';
            item.classList.add('is-paused');
            item.dataset.kinkUserPaused = 'true';
          });
        } else {
          video.pause();
          playbackFeedback.textContent = 'Ⅱ';
          item.classList.add('is-paused');
          item.dataset.kinkUserPaused = 'true';
        }
        playbackFeedback.classList.remove('is-visible');
        void playbackFeedback.offsetWidth;
        playbackFeedback.classList.add('is-visible');
        clearTimeout(playbackFeedbackTimer);
        playbackFeedbackTimer = setTimeout(() => playbackFeedback.classList.remove('is-visible'), 650);
      };
      item.addEventListener('click', event => {
        if (event.target.closest('button, a, input, textarea, .comments-panel')) { previousTap = null; return; }
        const now = performance.now();
        const isDoubleTap = previousTap && now - previousTap.time <= 300 && Math.hypot(event.clientX - previousTap.x, event.clientY - previousTap.y) <= 110;
        if (isDoubleTap) {
          clearTimeout(singleTapTimer);
          previousTap = null;
          event.preventDefault();
          registerKiss();
          return;
        }
        if (previousTap) {
          clearTimeout(singleTapTimer);
          toggleFeedPlayback();
        }
        previousTap = { time:now, x:event.clientX, y:event.clientY };
        clearTimeout(singleTapTimer);
        singleTapTimer = setTimeout(() => {
          previousTap = null;
          toggleFeedPlayback();
        }, 320);
      });
    }
    let nextFeedIndex = document.querySelectorAll('.feed-item').length;
    const feedVisibility = new Map();
    const feedMediaObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
      entries.forEach(entry => feedVisibility.set(entry.target, entry.isIntersecting ? entry.intersectionRatio : 0));
      const activeItem = Array.from(feedVisibility.entries())
        .filter(([item, ratio]) => item.isConnected && ratio >= 0.55)
        .sort((a, b) => b[1] - a[1])[0]?.[0] || null;
      document.querySelectorAll('.feed-item video').forEach(video => {
        const owner = video.closest('.feed-item');
        if (owner !== activeItem) {
          video.pause();
        } else if (owner.dataset.kinkUserPaused !== 'true' && video.paused) {
          video.play().then(() => owner.classList.remove('is-paused')).catch(() => {
            video.muted = true;
            video.play().then(() => owner.classList.remove('is-paused')).catch(() => {});
          });
        }
      });
      const activeFeedPlay = activeItem?.querySelector('.cms-feed-play');
      if (activeFeedPlay) activeFeedPlay.click();
      document.querySelectorAll('.feed-item iframe').forEach(frame => {
        const owner = frame.closest('.feed-item');
        if (owner !== activeItem && frame.src && frame.src !== 'about:blank') {
          frame.dataset.kinkOffscreenSrc = frame.src;
          frame.src = 'about:blank';
        } else if (owner === activeItem && frame.dataset.kinkOffscreenSrc) {
          frame.src = frame.dataset.kinkOffscreenSrc;
          delete frame.dataset.kinkOffscreenSrc;
        }
      });
    }, { root:document.querySelector('.feed'), threshold:[0, .55, .8] }) : null;
    document.querySelectorAll('.feed-item').forEach((item, index) => initializeFeedItem(item, index));
    document.querySelectorAll('.feed-item').forEach(item => feedMediaObserver?.observe(item));
    const feedContainer = document.querySelector('.feed');
    const feedItemsObserver = new MutationObserver(records => {
      const additions = new Set();
      records.forEach(record => record.addedNodes.forEach(node => {
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        if (node.matches('.feed-item')) additions.add(node);
        node.querySelectorAll('.feed-item').forEach(item => additions.add(item));
        node.closest('.feed-item') && additions.add(node.closest('.feed-item'));
      }));
      additions.forEach(item => {
        if (item.dataset.kinkEnhanced === 'true') return;
        const index = Number.isInteger(Number(item.dataset.feedIndex)) ? Number(item.dataset.feedIndex) : nextFeedIndex++;
        initializeFeedItem(item, index);
        feedMediaObserver?.observe(item);
      });
    });
    feedItemsObserver.observe(feedContainer, { childList:true, subtree:true });
    // Profile's saved-video list
    function renderSavedVideos() {
      const container = document.getElementById('saved-list');
      if (!container) return;
      container.replaceChildren();
      const items = Array.from(savedVideos).map(id => document.getElementById(id)).filter(Boolean);
      if (!items.length) {
        const empty = document.createElement('p');
        empty.textContent = 'No downloads yet. Use Download on a video when its media file is available.';
        container.append(empty);
        return;
      }
      items.forEach(item => {
        const card = document.createElement('article');
        card.className = 'saved-card';
        const info = document.createElement('div');
        const title = document.createElement('strong');
        title.textContent = item.querySelector('.feed-copy h3').textContent;
        const creator = document.createElement('p');
        creator.textContent = item.querySelector('.feed-copy .eyebrow').textContent;
        info.append(title, creator);
        const actions = document.createElement('div');
        actions.className = 'saved-actions';
        const open = document.createElement('button');
        open.type = 'button';
        open.textContent = 'Open';
        open.addEventListener('click', () => {
          document.querySelector('.nav-item[data-tab="home"]').click();
          item.scrollIntoView({ behavior:'smooth', block:'start' });
        });
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'remove-saved';
        remove.textContent = 'Remove from list';
        remove.setAttribute('aria-label', 'Remove downloaded video from the app list');
        remove.addEventListener('click', () => {
          savedVideos.delete(item.id);
          writeStore('afterdark.saved', Array.from(savedVideos));
          updateDownloadsShortcut();
          const sourceButton = item.querySelector('.save-video');
          sourceButton.dataset.saved = 'false';
          sourceButton.classList.remove('is-saved');
          sourceButton.querySelector('small').textContent = 'Download';
          sourceButton.setAttribute('aria-label', 'Download video');
          renderSavedVideos();
        });
        actions.append(open, remove);
        card.append(info, actions);
        container.append(card);
      });
    }
    // Bottom-menu navigation
    const setSectionMediaState = tab => {
      const isHome = tab === 'home';
      document.querySelectorAll('video').forEach(video => {
        if (!isHome) {
          if (video.dataset.kinkHomeMuted === undefined) video.dataset.kinkHomeMuted = String(video.muted);
          video.pause();
          video.muted = true;
          video.closest('.feed-item')?.classList.remove('is-paused');
        } else if (video.closest('.feed')) {
          video.muted = video.dataset.kinkHomeMuted === 'true';
        } else {
          video.pause();
          video.muted = true;
        }
      });
      document.querySelectorAll('iframe').forEach(frame => {
        const frameSection = frame.closest('.tab-page')?.dataset.page || (frame.closest('.feed') ? 'home' : null);
        if (!frameSection) return;
        if (frameSection !== tab && frame.src && frame.src !== 'about:blank') {
          frame.dataset.kinkParkedSrc = frame.src;
          frame.src = 'about:blank';
        } else if (frameSection === tab && frame.dataset.kinkParkedSrc) {
          frame.src = frame.dataset.kinkParkedSrc;
          delete frame.dataset.kinkParkedSrc;
        }
      });
    };
    document.querySelectorAll('.nav-item').forEach(button => {
      button.addEventListener('click', () => {
        const tab = button.dataset.tab;
        setSectionMediaState(tab);
        document.body.classList.toggle('creator-studio-active', tab === 'upload');
        document.querySelector('.wrap').hidden = tab !== 'home';
        homeSearchButton.hidden = tab !== 'home';
        if (tab !== 'home') {
          homeSearchInput.hidden = true;
          homeSearchInput.value = '';
          filterHomeFeed('');
          homeSearchButton.setAttribute('aria-expanded', 'false');
        }
        document.querySelector('.home-brand-logo').style.display = tab === 'home' ? '' : 'none';
        document.querySelectorAll('.tab-page').forEach(page => { page.hidden = page.dataset.page !== tab; });
        setGenrePageActive(tab === 'search');
        document.querySelectorAll('.nav-item').forEach(item => {
          item.classList.toggle('active', item === button);
          if (item === button) item.setAttribute('aria-current', 'page');
          else item.removeAttribute('aria-current');
        });
      });
    });
    // Creator studio: browser-local profile, content metadata, and revenue estimates.
    const creatorStoreKey = 'afterdark.creatorStudio';
    const defaultCreatorData = { profile:{ name:'', handle:'', bio:'', price:20, teaser:'', publicPreview:true }, content:[], benefits:'', updateDraft:'', agreementAccepted:false, releaseOptions:{ tags:'', access:'free', performers:'', schedule:'' }, settings:{ reminders:false, privateMode:true } };
    let creatorData = readStore(creatorStoreKey, defaultCreatorData);
    if (!creatorData || typeof creatorData !== 'object') creatorData = structuredClone(defaultCreatorData);
    creatorData.profile = { ...defaultCreatorData.profile, ...(creatorData.profile || {}) };
    creatorData.content = Array.isArray(creatorData.content) ? creatorData.content : [];
    creatorData.releaseOptions = { ...defaultCreatorData.releaseOptions, ...(creatorData.releaseOptions || {}) };
    creatorData.settings = { ...defaultCreatorData.settings, ...(creatorData.settings || {}) };
    const creatorPanels = document.querySelectorAll('[data-creator-panel]');
    const creatorMenu = document.getElementById('studio-nav');
    const creatorMenuToggle = document.getElementById('studio-menu-toggle');
    const studioIconPaths = {
      onboarding:'M12 3 4.5 6v5.5c0 4.8 3.1 8 7.5 9.5 4.4-1.5 7.5-4.7 7.5-9.5V6L12 3Z M9 12l2 2 4-4',
      home:'M3 10.5 12 3l9 7.5V21h-6v-5h-6v5H3v-10.5Z',
      profile:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c.6-4 3.3-6 8-6s7.4 2 8 6',
      content:'M4 5h16v14H4z M8 9h8M8 13h5',
      earnings:'M4 19V9M10 19V5M16 19v-8M22 19H2',
      payouts:'M12 3v18M7 7h7a3 3 0 1 1 0 6H9a3 3 0 1 0 0 6h7',
      audience:'M4 19c0-3 2.7-5 6-5s6 2 6 5M10 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM17 11a2.5 2.5 0 1 0 0-5',
      analytics:'M4 19V5M4 19h16M8 15l3-4 3 2 4-6',
      safety:'M12 3 4 6v5c0 4.7 3.4 8.2 8 10 4.6-1.8 8-5.3 8-10V6l-8-3ZM9 12l2 2 4-4',
      support:'M4 13a8 8 0 0 1 16 0v4M4 13v4h3v-4H4ZM20 13v4h-3v-4h3ZM12 21h3',
      settings:'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'
    };
    document.querySelectorAll('.studio-nav-item[data-creator-view]').forEach(button => {
      const target = button.querySelector('span');
      const key = button.dataset.creatorView;
      if (!target || !studioIconPaths[key] || target.querySelector('.studio-nav-glyph')) return;
      const glyph = document.createElement('span');
      glyph.className = 'studio-nav-glyph';
      glyph.setAttribute('aria-hidden', 'true');
      glyph.innerHTML = `<svg viewBox="0 0 24 24" focusable="false"><path d="${studioIconPaths[key]}"></path></svg>`;
      target.prepend(glyph);
    });
    function setCreatorMenuOpen(open) {
      creatorMenu.hidden = !open;
      creatorMenuToggle.setAttribute('aria-expanded', String(open));
    }
    creatorMenuToggle.addEventListener('click', () => setCreatorMenuOpen(creatorMenu.hidden));
    document.addEventListener('click', event => {
      if (!creatorMenu.hidden && !creatorMenu.contains(event.target) && !creatorMenuToggle.contains(event.target)) setCreatorMenuOpen(false);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') setCreatorMenuOpen(false);
    });
    function saveCreatorData(message) {
      writeStore(creatorStoreKey, creatorData);
      renderCreatorStudio();
      if (message) showToast(message);
    }
    function setCreatorView(view) {
      creatorPanels.forEach(panel => { panel.hidden = panel.dataset.creatorPanel !== view; });
      document.querySelectorAll('.studio-nav-item').forEach(button => button.classList.toggle('active', button.dataset.creatorView === view));
      setCreatorMenuOpen(false);
      document.querySelector('.creator-studio').scrollTop = 0;
      if (view === 'account') renderSavedVideos();
    }
    document.querySelectorAll('[data-creator-view]').forEach(button => button.addEventListener('click', () => setCreatorView(button.dataset.creatorView)));
    document.querySelectorAll('[data-creator-go]').forEach(button => button.addEventListener('click', () => setCreatorView(button.dataset.creatorGo)));
    document.querySelector('[data-creator-message]')?.addEventListener('click', () => document.querySelector('.nav-item[data-tab="inbox"]').click());
    function renderCreatorContent() {
      const list = document.getElementById('creator-content-list');
      list.replaceChildren();
      if (!creatorData.content.length) {
        list.className = 'studio-empty';
        list.textContent = 'No drafts yet. Your saved demo drafts will appear here.';
        return;
      }
      list.className = 'studio-content-items';
      creatorData.content.forEach(item => {
        const row = document.createElement('article');
        row.className = 'studio-content-item';
        const detail = document.createElement('div');
        const title = document.createElement('strong');
        title.textContent = item.title;
        const meta = document.createElement('p');
        meta.textContent = [item.category || 'Uncategorized', item.fileName ? 'File selected: ' + item.fileName : 'No file selected', 'Private draft · review required'].join(' · ');
        detail.append(title, meta);
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'profile-secondary';
        remove.textContent = 'Delete draft';
        remove.addEventListener('click', () => {
          creatorData.content = creatorData.content.filter(entry => entry.id !== item.id);
          saveCreatorData('Draft deleted from this browser.');
        });
        row.append(detail, remove);
        list.append(row);
      });
    }
    function renderCreatorStudio() {
      const p = creatorData.profile;
      document.getElementById('creator-name').value = p.name;
      document.getElementById('creator-handle').value = p.handle;
      document.getElementById('creator-bio').value = p.bio;
      document.getElementById('creator-price').value = p.price;
      document.getElementById('creator-teaser').value = p.teaser;
      document.getElementById('creator-public-preview').checked = Boolean(p.publicPreview);
      document.getElementById('creator-agreement-check').checked = Boolean(creatorData.agreementAccepted);
      document.getElementById('profile-tier-price').textContent = '$' + Number(p.price || 20).toFixed(0) + '/mo';
      document.getElementById('earnings-price').value = p.price;
      const releaseForm = document.getElementById('creator-release-options');
      Object.entries(creatorData.releaseOptions).forEach(([key, value]) => { if (releaseForm.elements.namedItem(key)) releaseForm.elements.namedItem(key).value = value; });
      document.getElementById('creator-benefits').value = creatorData.benefits || '';
      document.getElementById('creator-update-status').textContent = creatorData.updateDraft ? 'Update draft saved in this browser.' : '';
      document.getElementById('creator-notifications').checked = creatorData.settings.reminders;
      document.getElementById('creator-private-mode').checked = creatorData.settings.privateMode;
      document.getElementById('studio-home-content').textContent = creatorData.content.length;
      renderCreatorContent();
      updateCreatorEarnings();
    }
    function updateCreatorEarnings() {
      const price = Math.max(0, Number(document.getElementById('earnings-price').value) || 0);
      const subscribers = Math.max(0, Number(document.getElementById('earnings-subscribers').value) || 0);
      const gross = price * subscribers;
      const money = amount => new Intl.NumberFormat('en-US', { style:'currency', currency:'USD' }).format(amount);
      document.getElementById('earnings-gross').textContent = money(gross);
      document.getElementById('earnings-creator').textContent = money(gross * .8);
      document.getElementById('earnings-platform').textContent = money(gross * .2);
      document.getElementById('studio-home-fans').textContent = subscribers.toLocaleString();
      document.getElementById('studio-home-gross').textContent = money(gross);
      document.getElementById('studio-home-net').textContent = money(gross * .8);
    }
    document.getElementById('creator-profile-form').addEventListener('submit', event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const oldProfile = creatorData.profile;
      creatorData.profile = { name:String(form.get('name')).trim(), handle:String(form.get('handle')).trim().replace(/^@?/, '@'), bio:String(form.get('bio')).trim(), price:Math.max(1, Number(form.get('price')) || 20), teaser:String(form.get('teaser')).trim(), publicPreview:document.getElementById('creator-public-preview').checked, photoName:form.get('photo')?.name || oldProfile.photoName || '', bannerName:form.get('banner')?.name || oldProfile.bannerName || '' };
      saveCreatorData('Creator profile saved in this browser.');
    });
    document.getElementById('creator-agreement-check').addEventListener('change', event => {
      creatorData.agreementAccepted = event.currentTarget.checked;
      saveCreatorData(event.currentTarget.checked ? 'Creator agreement recorded for this account.' : 'Creator agreement unchecked. Publishing remains locked.');
    });
    document.getElementById('creator-content-form').addEventListener('submit', event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const file = form.get('file');
      creatorData.content.unshift({ id:Date.now() + Math.random().toString(16).slice(2), title:String(form.get('title')).trim(), description:String(form.get('description')).trim(), category:String(form.get('category')).trim(), fileName:file && file.name ? file.name : '', access:creatorData.releaseOptions.access, tags:creatorData.releaseOptions.tags, schedule:creatorData.releaseOptions.schedule, performers:creatorData.releaseOptions.performers, status:'private-draft', createdAt:new Date().toISOString() });
      event.currentTarget.reset();
      saveCreatorData('Private draft saved locally. No video file was uploaded.');
    });
    document.getElementById('creator-release-options').addEventListener('submit', event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      creatorData.releaseOptions = { tags:String(form.get('tags')).trim(), access:String(form.get('access')), performers:String(form.get('performers')).trim(), schedule:String(form.get('schedule')) };
      saveCreatorData('Release settings saved locally. Verification is still required.');
    });
    document.getElementById('earnings-price').addEventListener('input', updateCreatorEarnings);
    document.getElementById('earnings-subscribers').addEventListener('input', updateCreatorEarnings);
    document.getElementById('creator-benefits-form').addEventListener('submit', event => {
      event.preventDefault();
      creatorData.benefits = document.getElementById('creator-benefits').value.trim();
      saveCreatorData('Subscriber benefits saved in this browser.');
    });
    document.getElementById('creator-update-form').addEventListener('submit', event => {
      event.preventDefault();
      creatorData.updateDraft = new FormData(event.currentTarget).get('update').toString().trim();
      saveCreatorData('Community update saved as a local draft.');
    });
    document.getElementById('creator-settings-form').addEventListener('submit', event => {
      event.preventDefault();
      creatorData.settings = { reminders:document.getElementById('creator-notifications').checked, privateMode:document.getElementById('creator-private-mode').checked };
      saveCreatorData('Creator settings saved in this browser.');
    });
    document.querySelectorAll('[data-provider-action]').forEach(button => button.addEventListener('click', () => {
      const action = button.dataset.providerAction;
      const labels = { identity:'Secure ID and live selfie verification is not connected.', agreement:'Creator agreement will be available before onboarding opens.', performers:'Secure performer verification and consent records are not connected.', continue:'Complete provider verification and staff review before proceeding.', audience:'Messaging and fan safety controls require the creator backend.', safety:'Safety policy and moderation center are not connected.', report:'A monitored safety and takedown queue must be connected first.', appeal:'Appeals require a staff review system and are not sent from this demo.', notifications:'Notification settings are saved in the creator settings section.', 'delete-account':'Account deletion requests require the connected account service.', pricing:'Subscription tiers and promo codes require billing services.', tips:'Tips and paid messages require an approved payment provider.', ppv:'Pay-per-view offerings require billing and content entitlement services.', referrals:'Referral tools require attribution and fraud controls.' };
      showToast(labels[action] || 'This tool will be available when creator services are connected.');
    }));
    document.getElementById('creator-support-form').addEventListener('submit', event => {
      event.preventDefault();
      const requests = readStore('afterdark.creatorSupportRequests', []);
      const form = new FormData(event.currentTarget);
      requests.push({ topic:String(form.get('topic')), message:String(form.get('message')).trim(), createdAt:new Date().toISOString() });
      writeStore('afterdark.creatorSupportRequests', requests);
      event.currentTarget.reset();
      showToast('Support request saved in this browser only.');
    });
    document.getElementById('creator-clear-data').addEventListener('click', () => {
      creatorData = structuredClone(defaultCreatorData);
      try { localStorage.removeItem(creatorStoreKey); } catch { /* Keep reset usable when browser storage is blocked. */ }
      renderCreatorStudio();
      setCreatorView('home');
      showToast('Creator workspace data cleared.');
    });
    renderCreatorStudio();
    document.querySelectorAll('[data-profile-form]').forEach(form => {
      form.addEventListener('submit', event => {
        event.preventDefault();
        const state = form.dataset.profileForm;
        if (state === 'signin') showToast('Sign-in will work when account services are connected.');
        else if (state === 'signup') showToast('Account creation will be available when registration is connected.');
        else showToast('Support messaging will be available when the support inbox is connected.');
      });
    });
    document.querySelectorAll('[data-profile-action="subscription"]').forEach(button => {
      button.addEventListener('click', () => showToast('Subscription plans will appear when billing is connected.'));
    });
    document.querySelectorAll('[data-profile-action="upload"]').forEach(button => {
      button.addEventListener('click', () => document.querySelector('.nav-item[data-tab="upload"]').click());
    });
    const creatorApplyToggle = document.getElementById('creator-apply-toggle');
    const creatorApplication = document.getElementById('creator-application');
    creatorApplyToggle.addEventListener('click', () => {
      const expanded = creatorApplyToggle.getAttribute('aria-expanded') === 'true';
      creatorApplyToggle.setAttribute('aria-expanded', String(!expanded));
      creatorApplication.hidden = expanded;
      creatorApplyToggle.textContent = expanded ? 'Explore creator program' : 'Close creator program details';
      if (!expanded) creatorApplication.scrollIntoView({ behavior:'smooth', block:'nearest' });
    });
    // The Home feed actions are initialized per card so appended videos share the same behavior.
    const searchInput = document.getElementById('feed-search');
    const searchResults = document.getElementById('search-results');
    const resultsCount = document.getElementById('results-count');
    const previewModal = document.getElementById('preview-modal');
    const previewArt = document.getElementById('preview-art');
    const sortResults = document.getElementById('sort-results');
    const liveModal = document.getElementById('live-modal');
    liveModal.querySelector('.live-back span').textContent = String.fromCharCode(8592);
    const liveGrid = liveModal.querySelector('.live-experience-grid');
    liveGrid.innerHTML = `<div class="live-stage-column"><div class="live-room-art" id="live-room-art"><video class="live-local-video" id="live-local-video" autoplay playsinline muted hidden></video><span class="live-room-tag"><i></i> LIVE</span><span class="live-stage-viewers" id="live-stage-viewers">◉ 12.4K watching</span><span class="live-room-monogram" id="live-room-monogram">MS</span><div class="live-stage-creator"><span class="live-stage-avatar" id="live-stage-avatar">MS</span><span><strong id="live-stage-name">Mira Sol</strong><small id="live-stage-description">Good vibes only · Creator room</small></span><button class="follow-channel" id="follow-live" type="button" aria-pressed="false">Follow</button></div><div class="live-reaction-layer" id="live-reaction-layer" aria-hidden="true"></div><div class="live-room-tools"><button type="button" id="live-send-heart" aria-label="Send a heart">♥</button><button type="button" id="live-camera-toggle" aria-label="Start local camera preview">◉</button><button type="button" id="live-mic-toggle" aria-label="Toggle microphone" aria-pressed="false">♫</button></div><span class="live-stage-demo" id="live-stage-demo">Creator stream preview</span></div></div><aside class="live-chat-panel" id="live-chat-panel" aria-label="Live room chat and gifts"><header><div class="live-chat-title"><span class="live-stage-avatar" id="live-chat-avatar">MS</span><div><h2 id="live-modal-title">Mira Sol</h2><p><span id="live-chat-viewers">12.4K viewers</span> · Live chat</p></div></div><button class="live-room-menu" id="live-room-menu" type="button" aria-label="Room options">•••</button></header><div class="live-room-highlights"><span>💎 Top room</span><span>⭐ Popular</span><span>🔥 <b id="live-room-heat">12.5K</b></span></div><div class="live-chat-messages" id="live-chat-messages" aria-live="polite"><p><strong>Jules:</strong> Love this vibe ✨</p><p><strong>noor_k:</strong> Hey everyone ❤️</p><p><strong>mira_fan:</strong> The lighting is gorgeous</p></div><form class="live-chat-form" id="live-chat-form"><input id="live-chat-input" maxlength="160" autocomplete="off" placeholder="Say something…" aria-label="Write a chat message"><button type="submit" aria-label="Send message"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 16-8-5 16-3-6-8-2Z"></path><path d="m12 14 8-10"></path></svg></button></form><div class="live-gifts" aria-label="Choose a room gift"><button type="button" data-live-gift="Rose" data-gift-cost="1"><span>🌹</span><b>Rose</b><small>1 coin</small></button><button type="button" data-live-gift="Kiss" data-gift-cost="10"><span>💋</span><b>Kiss</b><small>10 coins</small></button><button type="button" data-live-gift="Crown" data-gift-cost="50"><span>👑</span><b>Crown</b><small>50 coins</small></button><button type="button" data-live-gift="Diamond" data-gift-cost="100"><span>💎</span><b>Diamond</b><small>100 coins</small></button><button type="button" data-live-gift="Gift box" data-gift-cost="200"><span>🎁</span><b>Gift</b><small>200 coins</small></button></div><button type="button" class="live-send-gift" id="live-send-gift">🎁 <span>Send a gift</span><small><span id="live-coin-count">500</span> coins</small></button><p class="live-chat-note">Room interactions are saved on this device · demo coins have no cash value</p></aside>`;
    liveGrid.querySelector('.live-room-highlights')?.remove();
    liveGrid.querySelector('.live-stage-viewers')?.remove();
    liveGrid.querySelector('.live-room-monogram')?.remove();
    liveGrid.querySelector('.live-room-tag').innerHTML = '<i></i> ROOM PREVIEW';
    document.getElementById('live-chat-messages').innerHTML = '<p class="room-welcome-message">Welcome in. Keep the conversation respectful.</p>';
    const liveStageDemo = document.getElementById('live-stage-demo');
    liveStageDemo.innerHTML = '<span class="live-preview-camera-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="13" height="12" rx="3"></rect><path d="m16 10 5-3v10l-5-3"></path></svg></span><span class="live-preview-copy"><strong>Start a private camera preview</strong><small>Only visible on this device. Public streaming is not connected.</small></span>';
    const liveCameraButton = document.getElementById('live-camera-toggle');
    liveCameraButton.textContent = 'Preview camera';
    liveCameraButton.setAttribute('aria-label', 'Start a private camera preview');
    liveStageDemo.append(document.createTextNode(' '), liveCameraButton);
    const liveRoomArt = document.getElementById('live-room-art');
    const liveRoomTools = liveGrid.querySelector('.live-room-tools');
    const liveFullscreenButton = document.createElement('button');
    liveFullscreenButton.id = 'live-fullscreen';
    liveFullscreenButton.type = 'button';
    liveFullscreenButton.textContent = '⛶';
    liveFullscreenButton.setAttribute('aria-label', 'Toggle full screen');
    liveRoomTools.append(liveFullscreenButton);
    const liveSwitchCameraButton = document.createElement('button');
    liveSwitchCameraButton.id = 'live-switch-camera';
    liveSwitchCameraButton.type = 'button';
    liveSwitchCameraButton.textContent = '?';
    liveSwitchCameraButton.setAttribute('aria-label', 'Switch camera');
    liveSwitchCameraButton.title = 'Switch camera';
    liveSwitchCameraButton.hidden = true;
    liveRoomTools.append(liveSwitchCameraButton);
    const liveRoomMenu = document.getElementById('live-room-menu');
    const liveRoomOptions = document.createElement('div');
    liveRoomOptions.className = 'live-room-options';
    liveRoomOptions.id = 'live-room-options';
    liveRoomOptions.hidden = true;
    liveRoomOptions.innerHTML = '<button type="button" data-room-option="mute">Mute chat</button><button type="button" data-room-option="copy">Copy room link</button><button type="button" data-room-option="report">Report room</button><form class="live-report-form" hidden><label for="live-report-reason">Why are you reporting this room?</label><select id="live-report-reason" required><option value="">Choose a reason</option><option>Non-consensual content</option><option>Underage concern</option><option>Harassment or threats</option><option>Other safety concern</option></select><button type="submit">Save report</button></form>';
    liveGrid.querySelector('.live-chat-panel > header').append(liveRoomOptions);
    liveRoomMenu.setAttribute('aria-expanded', 'false');
    liveRoomMenu.setAttribute('aria-controls', liveRoomOptions.id);
    const followLiveButton = document.getElementById('follow-live');
    const followedLiveRooms = new Set(readStore('afterdark.followedLiveRooms', []));
    let activePreviewItem = null;
    let previewTrigger = null;
    let activeLiveCard = null;
    let liveChatMuted = false;
    function updateLiveFollowButton() {
      const following = activeLiveCard && followedLiveRooms.has(activeLiveCard.dataset.liveId);
      followLiveButton.textContent = following ? 'Following' : 'Follow';
      followLiveButton.setAttribute('aria-pressed', String(Boolean(following)));
    }
    function openLivePreview(card) {
      if (activeLiveCard && activeLiveCard !== card) stopLocalLivePreview();
      activeLiveCard = card;
      document.body.classList.add('live-room-open');
      const roomStatus = liveModal.querySelector('.live-topbar-status');
      roomStatus.lastChild.textContent = ' ROOM PREVIEW';
      roomStatus.classList.add('is-active');
      document.getElementById('live-modal-title').textContent = card.dataset.liveName;
      liveRoomArt.dataset.style = card.dataset.liveStyle;
      document.getElementById('live-stage-name').textContent = card.dataset.liveName;
      document.getElementById('live-stage-avatar').textContent = card.dataset.liveInitials;
      document.getElementById('live-chat-avatar').textContent = card.dataset.liveInitials;
      document.getElementById('live-stage-description').textContent = (card.querySelector('.live-card-kind')?.textContent || 'Creator room') + ' · Creator room';
      document.getElementById('live-chat-viewers').textContent = 'Local room';
      const roomTaglines = { 'mira-sol':'Good vibes only', 'jules-lane':"Let’s chill", 'studio-opal':'Dance with me', 'noor-k':'Talk time' };
      document.getElementById('live-stage-description').textContent = roomTaglines[card.dataset.liveId] || 'Join the conversation';
      const chatMessages = document.getElementById('live-chat-messages');
      chatMessages.replaceChildren();
      const welcome = document.createElement('p');
      welcome.className = 'room-welcome-message';
      welcome.textContent = 'Welcome in. Keep the conversation respectful.';
      chatMessages.append(welcome);
      const savedChat = readStore('afterdark.liveChat.' + card.dataset.liveId, []);
      savedChat.forEach(text => {
        const message = document.createElement('p');
        message.className = 'live-own-message';
        const sender = document.createElement('strong');
        sender.textContent = 'You: ';
        message.append(sender, document.createTextNode(text));
        chatMessages.append(message);
      });
      liveModal.hidden = false;
      liveRoomOptions.hidden = true;
      liveChatMuted = false;
      document.getElementById('live-chat-input').disabled = false;
      document.querySelector('#live-chat-form button').disabled = false;
      liveGrid.querySelector('[data-room-option="mute"]').textContent = 'Mute chat';
      selectedLiveGift = null;
      document.querySelectorAll('[data-live-gift]').forEach(gift => gift.classList.remove('selected'));
      document.getElementById('live-send-gift').querySelector('span').textContent = 'Send a gift';
      document.getElementById('live-room-menu').setAttribute('aria-expanded', 'false');
      document.getElementById('live-close').focus();
      updateLiveFollowButton();
    }
    function closeLivePreview() {
      stopLocalLivePreview();
      liveModal.hidden = true;
      document.body.classList.remove('live-room-open');
      const roomStatus = liveModal.querySelector('.live-topbar-status');
      roomStatus.lastChild.textContent = ' ROOM PREVIEW';
      roomStatus.classList.remove('is-active');
      if (activeLiveCard) activeLiveCard.focus();
      activeLiveCard = null;
      if (location.hash.startsWith('#live=')) history.replaceState(null, '', location.pathname + location.search);
    }
    document.querySelectorAll('.live-card').forEach(card => card.addEventListener('click', () => openLivePreview(card)));
    document.getElementById('join-live').addEventListener('click', () => {
      const firstLiveCard = document.querySelector('.live-card');
      if (firstLiveCard) openLivePreview(firstLiveCard);
    });
    document.querySelectorAll('[data-close-live]').forEach(button => button.addEventListener('click', closeLivePreview));
    function openLiveFromHash() {
      if (!location.hash.startsWith('#live=')) return false;
      let id = '';
      try { id = decodeURIComponent(location.hash.slice(6)); } catch { return false; }
      const card = Array.from(document.querySelectorAll('.live-card')).find(item => item.dataset.liveId === id);
      if (!card) return false;
      document.querySelector('.nav-item[data-tab="search"]').click();
      openLivePreview(card);
      return true;
    }
    if (location.hash.startsWith('#live=')) {
      if (gate.hidden) setTimeout(openLiveFromHash, 0);
      else document.getElementById('enter').addEventListener('click', openLiveFromHash, { once:true });
    }
    window.addEventListener('hashchange', () => {
      if (location.hash.startsWith('#live=')) openLiveFromHash();
      else if (!liveModal.hidden) closeLivePreview();
    });
    followLiveButton.addEventListener('click', () => {
      if (!activeLiveCard) return;
      const id = activeLiveCard.dataset.liveId;
      if (followedLiveRooms.has(id)) followedLiveRooms.delete(id);
      else followedLiveRooms.add(id);
      writeStore('afterdark.followedLiveRooms', Array.from(followedLiveRooms));
      updateLiveFollowButton();
      showToast(followedLiveRooms.has(id) ? 'You’re following ' + activeLiveCard.dataset.liveName : 'Unfollowed creator');
    });
    let selectedLiveGift = null;
    let liveCoins = Number(readStore('afterdark.liveCoins', 500)) || 0;
    let localLiveStream = null;
    let livePreviewRequest = 0;
    const liveCoinCount = document.getElementById('live-coin-count');
    liveCoinCount.textContent = String(liveCoins);
    document.querySelectorAll('[data-live-gift]').forEach(gift => gift.addEventListener('click', () => {
      document.querySelectorAll('[data-live-gift]').forEach(item => item.classList.remove('selected'));
      gift.classList.add('selected');
      selectedLiveGift = gift;
      document.getElementById('live-send-gift').querySelector('span').textContent = 'Send ' + gift.dataset.liveGift;
    }));
    document.getElementById('live-send-gift').addEventListener('click', () => {
      if (!selectedLiveGift) { showToast('Choose a gift first.'); return; }
      const cost = Number(selectedLiveGift.dataset.giftCost);
      if (liveCoins < cost) { showToast('You need more demo coins for that gift.'); return; }
      liveCoins -= cost;
      writeStore('afterdark.liveCoins', liveCoins);
      liveCoinCount.textContent = String(liveCoins);
      const giftName = selectedLiveGift.dataset.liveGift;
      const row = document.createElement('p');
      row.className = 'live-gift-message';
      row.textContent = 'You sent ' + giftName + ' to ' + (activeLiveCard?.dataset.liveName || 'the creator') + '!';
      document.getElementById('live-chat-messages').append(row);
      document.getElementById('live-chat-messages').scrollTop = Number.MAX_SAFE_INTEGER;
      const burst = document.createElement('span');
      burst.className = 'live-gift-burst';
      burst.textContent = selectedLiveGift.querySelector('span').textContent;
      document.getElementById('live-reaction-layer').append(burst);
      setTimeout(() => burst.remove(), 1800);
      showToast(giftName + ' sent');
    });
    function sendLiveHeart() {
      const layer = document.getElementById('live-reaction-layer');
      const heart = document.createElement('span');
      heart.className = 'live-reaction-heart';
      heart.textContent = Math.random() > .5 ? '♥' : '💋';
      heart.style.left = (18 + Math.random() * 64) + '%';
      layer.append(heart);
      setTimeout(() => heart.remove(), 1500);
    }
    document.getElementById('live-send-heart').addEventListener('click', sendLiveHeart);
    document.getElementById('live-room-art').addEventListener('dblclick', sendLiveHeart);
    let lastLiveTap = 0;
    liveRoomArt.addEventListener('pointerup', event => {
      if (event.pointerType !== 'touch' || event.target.closest('button')) return;
      const now = performance.now();
      if (now - lastLiveTap < 420) { sendLiveHeart(); lastLiveTap = 0; }
      else lastLiveTap = now;
    });
    liveFullscreenButton.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await liveRoomArt.requestFullscreen();
      } catch { showToast('Full screen is unavailable in this browser.'); }
    });
    liveRoomMenu.addEventListener('click', () => {
      liveRoomOptions.hidden = !liveRoomOptions.hidden;
      liveRoomMenu.setAttribute('aria-expanded', String(!liveRoomOptions.hidden));
    });
    liveRoomOptions.addEventListener('click', async event => {
      const button = event.target.closest('[data-room-option]');
      if (!button) return;
      if (button.dataset.roomOption === 'mute') {
        liveChatMuted = !liveChatMuted;
        document.getElementById('live-chat-input').disabled = liveChatMuted;
        document.querySelector('#live-chat-form button').disabled = liveChatMuted;
        button.textContent = liveChatMuted ? 'Unmute chat' : 'Mute chat';
        showToast(liveChatMuted ? 'Chat muted on this device' : 'Chat unmuted');
      } else if (button.dataset.roomOption === 'copy') {
        try {
          await navigator.clipboard.writeText(location.href.split('#')[0] + '#live=' + encodeURIComponent(activeLiveCard?.dataset.liveId || ''));
          showToast('Room link copied');
        } catch { showToast('Clipboard access is unavailable in this browser.'); }
      } else if (button.dataset.roomOption === 'report') {
        liveRoomOptions.querySelector('.live-report-form').hidden = false;
      }
    });
    liveRoomOptions.querySelector('.live-report-form').addEventListener('submit', event => {
      event.preventDefault();
      const reason = liveRoomOptions.querySelector('#live-report-reason').value;
      if (!reason || !activeLiveCard) return;
      const reports = readStore('afterdark.liveRoomReports', []);
      reports.push({ room:activeLiveCard.dataset.liveId, reason, createdAt:new Date().toISOString() });
      const reportStored = writeStore('afterdark.liveRoomReports', reports.slice(-50));
      event.currentTarget.reset();
      event.currentTarget.hidden = true;
      liveRoomOptions.hidden = true;
      showToast(reportStored ? 'Report saved on this device; it has not been sent to a review team.' : 'This browser could not save the report.');
    });
    async function stopLocalLivePreview() {
      livePreviewRequest += 1;
      if (localLiveStream) localLiveStream.getTracks().forEach(track => track.stop());
      localLiveStream = null;
      const video = document.getElementById('live-local-video');
      video.srcObject = null;
      video.hidden = true;
      document.getElementById('live-stage-demo').hidden = false;
      const cameraButton = document.getElementById('live-camera-toggle');
      if (cameraButton) { cameraButton.disabled = false; cameraButton.classList.remove('active'); cameraButton.textContent = 'Preview camera'; cameraButton.setAttribute('aria-label', 'Start local camera preview'); }
      const micButton = document.getElementById('live-mic-toggle');
      if (micButton) { micButton.classList.remove('active'); micButton.setAttribute('aria-pressed', 'false'); }
      const switchCameraButton = document.getElementById('live-switch-camera');
      if (switchCameraButton) { switchCameraButton.hidden = true; switchCameraButton.disabled = false; }
      if (cameraButton) {
        cameraButton.textContent = 'Preview camera';
        cameraButton.setAttribute('aria-label', 'Start a private camera preview');
        document.getElementById('live-stage-demo').append(document.createTextNode(' '), cameraButton);
      }
      liveRoomArt.classList.remove('local-preview');
      const roomStatus = liveModal.querySelector('.live-topbar-status');
      roomStatus.lastChild.textContent = ' ROOM PREVIEW';
    }
    document.getElementById('live-camera-toggle').addEventListener('click', async () => {
      if (localLiveStream) { stopLocalLivePreview(); showToast('Local camera preview stopped.'); return; }
      if (!navigator.mediaDevices?.getUserMedia) { showToast('Camera preview needs HTTPS or localhost and browser permission.'); return; }
      const requestId = ++livePreviewRequest;
      const button = document.getElementById('live-camera-toggle');
      button.disabled = true;
      button.textContent = 'Requesting camera…';
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video:true, audio:false });
        if (requestId !== livePreviewRequest || liveModal.hidden) { stream.getTracks().forEach(track => track.stop()); return; }
        localLiveStream = stream;
        const ownedStream = localLiveStream;
        ownedStream.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
          if (localLiveStream !== ownedStream) return;
          stopLocalLivePreview();
          showToast('Camera disconnected; private preview stopped.');
        }, { once:true }));
        const video = document.getElementById('live-local-video');
        video.srcObject = localLiveStream;
        video.hidden = false;
        document.getElementById('live-stage-demo').hidden = true;
        button.disabled = false; button.classList.add('active'); button.textContent = 'Stop preview'; button.setAttribute('aria-label', 'Stop local camera preview');
        document.querySelector('.live-room-tools').append(button);
        liveRoomArt.classList.add('local-preview');
        document.getElementById('live-switch-camera').hidden = false;
        const roomStatus = liveModal.querySelector('.live-topbar-status');
        roomStatus.lastChild.textContent = ' PRIVATE PREVIEW';
        showToast('Private camera preview started. It is visible only on this device.');
      } catch {
        if (requestId === livePreviewRequest) {
          button.disabled = false;
          button.textContent = 'Preview camera';
          button.setAttribute('aria-label', 'Start a private camera preview');
          showToast('Camera access was not granted. Check browser permissions.');
        }
      }
    });
    document.getElementById('live-switch-camera').addEventListener('click', async event => {
      const button = event.currentTarget;
      const previousStream = localLiveStream;
      if (!previousStream) { showToast('Start your private camera preview first.'); return; }
      button.disabled = true;
      try {
        const cameras = (await navigator.mediaDevices.enumerateDevices()).filter(device => device.kind === 'videoinput');
        const activeDeviceId = previousStream.getVideoTracks()[0]?.getSettings?.().deviceId;
        const activeIndex = cameras.findIndex(device => device.deviceId === activeDeviceId);
        if (cameras.length < 2) { showToast('Only one camera is available on this device.'); return; }
        const nextCamera = cameras[(activeIndex + 1 + cameras.length) % cameras.length];
        const nextStream = await navigator.mediaDevices.getUserMedia({ video:{ deviceId:{ exact:nextCamera.deviceId } }, audio:false });
        if (localLiveStream !== previousStream || liveModal.hidden) { nextStream.getTracks().forEach(track => track.stop()); return; }
        previousStream.getAudioTracks().forEach(track => nextStream.addTrack(track));
        const oldVideoTracks = previousStream.getVideoTracks();
        localLiveStream = nextStream;
        document.getElementById('live-local-video').srcObject = nextStream;
        nextStream.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
          if (localLiveStream !== nextStream) return;
          stopLocalLivePreview();
          showToast('Camera disconnected; private preview stopped.');
        }, { once:true }));
        oldVideoTracks.forEach(track => track.stop());
        showToast('Camera switched. Your preview is still private to this device.');
      } catch {
        if (localLiveStream === previousStream && !liveModal.hidden) showToast('Could not switch cameras. Check camera permissions.');
      } finally { button.disabled = false; }
    });
    document.getElementById('live-mic-toggle').addEventListener('click', async event => {
      const button = event.currentTarget;
      const on = button.getAttribute('aria-pressed') !== 'true';
      if (!localLiveStream) { showToast('Start your local camera preview before enabling the mic.'); return; }
      const ownedStream = localLiveStream;
      let audioTracks = localLiveStream.getAudioTracks();
      if (on && audioTracks.length === 0) {
        button.disabled = true;
        try {
          const audioStream = await navigator.mediaDevices.getUserMedia({ audio:true });
          if (localLiveStream !== ownedStream || liveModal.hidden) { audioStream.getTracks().forEach(track => track.stop()); return; }
          audioTracks = audioStream.getAudioTracks();
          audioTracks.forEach(track => {
            localLiveStream.addTrack(track);
            track.addEventListener('ended', () => {
              button.setAttribute('aria-pressed', 'false');
              button.classList.remove('active');
              showToast('Microphone disconnected.');
            }, { once:true });
          });
        } catch {
          if (localLiveStream === ownedStream && !liveModal.hidden) showToast('Microphone access was not granted. Check browser permissions.');
          return;
        }
        finally { button.disabled = false; }
      }
      button.setAttribute('aria-pressed', String(on));
      button.classList.toggle('active', on);
      audioTracks.forEach(track => { track.enabled = on; });
      showToast(on ? 'Microphone enabled for your private preview only.' : 'Microphone muted');
    });
    document.getElementById('live-chat-form').addEventListener('submit', event => {
      event.preventDefault();
      const input = document.getElementById('live-chat-input');
      const message = input.value.trim();
      if (!message) return;
      if (liveChatMuted) { showToast('Unmute chat before sending a message.'); return; }
      const row = document.createElement('p');
      row.className = 'live-own-message';
      const name = document.createElement('strong');
      name.textContent = 'You: ';
      row.append(name, document.createTextNode(message));
      const messages = document.getElementById('live-chat-messages');
      messages.append(row);
      messages.scrollTop = messages.scrollHeight;
      const roomKey = 'afterdark.liveChat.' + (activeLiveCard?.dataset.liveId || 'sample-room');
      const savedChat = readStore(roomKey, []);
      savedChat.push(message);
      writeStore(roomKey, savedChat.slice(-100));
      input.value = '';
      input.focus();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Tab' && !liveModal.hidden) {
        const focusable = Array.from(liveModal.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')).filter(el => !el.closest('[hidden]') && el.getClientRects().length);
        if (focusable.length) { const first=focusable[0], last=focusable[focusable.length-1]; if (event.shiftKey && (document.activeElement===first || !liveModal.contains(document.activeElement))) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && document.activeElement===last) { event.preventDefault(); first.focus(); } }
      }
      if (event.key === 'Escape' && !liveModal.hidden) {
        if (!liveRoomOptions.hidden) { liveRoomOptions.hidden = true; liveRoomMenu.setAttribute('aria-expanded', 'false'); }
        else closeLivePreview();
      }
    });
    function updatePreviewControls() {
      if (!activePreviewItem) return;
      const videoId = activePreviewItem.id;
      document.getElementById('preview-like').textContent = likedVideos.has(videoId) ? 'Liked' : 'Like';
      document.getElementById('preview-save').textContent = savedVideos.has(videoId) ? 'Download again' : 'Download';
    }
    function renderSimilarPreviews(currentItem) {
      const list = document.getElementById('preview-related-list');
      const items = Array.from(document.querySelectorAll('.feed-item')).filter(item => item !== currentItem);
      items.sort((a, b) => Number(b.dataset.category === currentItem.dataset.category) - Number(a.dataset.category === currentItem.dataset.category));
      list.replaceChildren();
      items.slice(0, 8).forEach(item => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'preview-related-card';
        button.setAttribute('aria-label', 'Play next: ' + item.querySelector('.feed-copy h3').textContent);
        const art = document.createElement('span');
        art.className = 'preview-related-art';
        art.dataset.category = item.dataset.category;
        const copy = document.createElement('span');
        copy.className = 'preview-related-copy';
        const title = document.createElement('strong');
        title.textContent = item.querySelector('.feed-copy h3').textContent;
        const meta = document.createElement('small');
        meta.textContent = item.dataset.category + ' · ' + formatViewCount(Number(item.dataset.views)) + ' views';
        copy.append(title, meta);
        button.append(art, copy);
        button.addEventListener('click', () => openPreview(item, previewTrigger));
        list.append(button);
      });
    }
    const previewQuality = document.getElementById('preview-quality');
    const previewSpeed = document.getElementById('preview-speed');
    previewQuality.value = readStore('afterdark.previewQuality', 'auto');
    previewSpeed.value = readStore('afterdark.previewSpeed', '1');
    previewQuality.addEventListener('change', () => writeStore('afterdark.previewQuality', previewQuality.value));
    previewSpeed.addEventListener('change', () => writeStore('afterdark.previewSpeed', previewSpeed.value));
    function openPreview(item, trigger) {
      activePreviewItem = item;
      previewTrigger = trigger;
      document.getElementById('preview-category').textContent = item.dataset.category;
      document.getElementById('preview-title').textContent = item.querySelector('.feed-copy h3').textContent;
      document.getElementById('preview-description').textContent = item.querySelector('.feed-copy p').textContent;
      document.getElementById('preview-metrics').textContent = formatViewCount(Number(item.dataset.views)) + ' views · ' + item.dataset.durationMinutes + ' min';
      previewArt.dataset.category = item.dataset.category;
      renderSimilarPreviews(item);
      previewModal.hidden = false;
      document.getElementById('preview-close').focus();
      updatePreviewControls();
    }
    function closePreview() {
      previewModal.hidden = true;
      activePreviewItem = null;
      if (previewTrigger) previewTrigger.focus();
    }
    document.querySelectorAll('[data-close-preview]').forEach(button => button.addEventListener('click', closePreview));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !liveModal.hidden) closeLivePreview();
      if (event.key === 'Escape' && !previewModal.hidden) closePreview();
    });
    document.getElementById('preview-like').addEventListener('click', () => {
      activePreviewItem?.querySelector('.feed-action.like')?.click();
      updatePreviewControls();
    });
    document.getElementById('preview-save').addEventListener('click', () => {
      activePreviewItem?.querySelector('.save-video')?.click();
      updatePreviewControls();
    });
    document.getElementById('preview-open-feed').addEventListener('click', () => {
      const item = activePreviewItem;
      if (!item) return;
      closePreview();
      document.querySelector('.nav-item[data-tab="home"]').click();
      item.scrollIntoView({ behavior:'smooth', block:'start' });
    });
    document.getElementById('preview-comments').addEventListener('click', () => {
      const item = activePreviewItem;
      if (!item) return;
      closePreview();
      document.querySelector('.nav-item[data-tab="home"]').click();
      item.scrollIntoView({ behavior:'smooth', block:'start' });
      item.querySelector('.open-comments')?.click();
    });
    let selectedFilter = 'all';
    let selectedSort = 'recommended';
    let activeGenre = '';
    const videoCarousel = document.getElementById('video-carousel');
    const videoCarouselEmpty = document.getElementById('video-carousel-empty');
    function renderFeaturedCarousel(items) {
      videoCarousel.replaceChildren();
      videoCarouselEmpty.hidden = items.length > 0;
      if (!items.length) {
        videoCarouselEmpty.textContent = activeGenre
          ? `No approved preview cards are connected for ${activeGenre} yet.`
          : 'No matching video previews found.';
        return;
      }
      items.forEach(item => {
        const card = document.createElement('button');
        card.className = 'video-preview-card';
        card.type = 'button';
        card.setAttribute('aria-label', 'Open preview: ' + item.querySelector('.feed-copy h3').textContent);
        const art = document.createElement('span');
        art.className = 'video-preview-art';
        art.dataset.category = item.dataset.category;
        const category = document.createElement('span');
        category.className = 'video-preview-category';
        category.textContent = item.dataset.category;
        const play = document.createElement('span');
        play.className = 'video-preview-play';
        play.setAttribute('aria-hidden', 'true');
        play.innerHTML = '<svg viewBox="0 0 24 24"><path d="m9 6 10 6-10 6z"></path></svg>';
        art.append(category, play);
        const copy = document.createElement('span');
        copy.className = 'video-preview-copy';
        const title = document.createElement('strong');
        title.textContent = item.querySelector('.feed-copy h3').textContent;
        const metrics = document.createElement('span');
        metrics.className = 'video-preview-metrics';
        const views = document.createElement('span');
        views.textContent = formatViewCount(Number(item.dataset.views)) + ' views';
        const duration = document.createElement('span');
        duration.textContent = item.dataset.durationMinutes + ' min';
        metrics.append(views, duration);
        copy.append(title, metrics);
        card.append(art, copy);
        card.addEventListener('click', () => openPreview(item, card));
        videoCarousel.append(card);
      });
    }
    function renderSearchResults() {
      const query = searchInput.value.trim().toLowerCase();
      const matches = Array.from(document.querySelectorAll('.feed-item')).filter(item => {
        const searchable = (item.querySelector('.feed-copy').textContent + ' ' + item.dataset.category).toLowerCase();
        const categoryMatch = selectedFilter === 'all' || (selectedFilter === 'saved' ? savedVideos.has(item.id) : item.dataset.category === selectedFilter);
        return (!query || searchable.includes(query)) && categoryMatch;
      });
      if (selectedSort === 'az') matches.sort((a, b) => a.querySelector('.feed-copy h3').textContent.localeCompare(b.querySelector('.feed-copy h3').textContent));
      if (selectedSort === 'za') matches.sort((a, b) => b.querySelector('.feed-copy h3').textContent.localeCompare(a.querySelector('.feed-copy h3').textContent));
      renderFeaturedCarousel(matches);
      resultsCount.textContent = matches.length + ' preview result' + (matches.length === 1 ? '' : 's');
      searchResults.replaceChildren();
      if (!matches.length) {
        const empty = document.createElement('p');
        empty.className = 'search-empty';
        empty.textContent = activeGenre
          ? `No approved preview listings are connected for ${activeGenre} yet.`
          : 'No matching previews found.';
        searchResults.append(empty);
        return;
      }
      matches.forEach(item => {
        const result = document.createElement('article');
        result.className = 'search-result';
        const openButton = document.createElement('button');
        openButton.className = 'search-open';
        openButton.type = 'button';
        openButton.setAttribute('aria-label', 'Quick preview: ' + item.querySelector('.feed-copy h3').textContent);
        const art = document.createElement('span');
        art.className = 'search-art';
        art.dataset.category = item.dataset.category;
        const badge = document.createElement('span');
        badge.textContent = 'QUICK PREVIEW';
        art.append(badge);
        const copy = document.createElement('span');
        copy.className = 'search-card-copy';
        const title = document.createElement('strong');
        title.textContent = item.querySelector('.feed-copy h3').textContent;
        const details = document.createElement('small');
        details.textContent = item.dataset.category + ' ? ' + item.querySelector('.feed-copy p').textContent;
        const metrics = document.createElement('span');
        metrics.className = 'search-card-metrics';
        const views = document.createElement('span');
        views.textContent = formatViewCount(Number(item.dataset.views)) + ' views';
        const duration = document.createElement('span');
        duration.textContent = item.dataset.durationMinutes + ' min';
        metrics.append(views, duration);
        copy.append(title, details, metrics);
        openButton.append(art, copy);
        openButton.addEventListener('click', () => openPreview(item, openButton));

        const actions = document.createElement('div');
        actions.className = 'search-card-actions';
        const likeButton = document.createElement('button');
        likeButton.className = 'search-card-action';
        likeButton.type = 'button';
        likeButton.innerHTML = '<span class="card-action-icon" aria-hidden="true">&#8962;</span><span>Like</span>';
        const saveButton = document.createElement('button');
        saveButton.className = 'search-card-action';
        saveButton.type = 'button';
        saveButton.innerHTML = '<img class="download-action-icon" src="./download icon.jpeg" alt="" aria-hidden="true"><span>Download</span>';
        const syncActions = () => {
          const liked = item.querySelector('.feed-action.like').dataset.liked === 'true';
          const saved = item.querySelector('.save-video').dataset.saved === 'true';
          likeButton.classList.toggle('active', liked);
          saveButton.classList.toggle('active', saved);
          likeButton.lastElementChild.textContent = liked ? 'Liked' : 'Like';
          saveButton.lastElementChild.textContent = saved ? 'Downloaded' : 'Download';
          likeButton.setAttribute('aria-pressed', String(liked));
          saveButton.setAttribute('aria-pressed', String(saved));
        };
        likeButton.addEventListener('click', () => {
          item.querySelector('.feed-action.like').click();
          syncActions();
        });
        saveButton.addEventListener('click', () => {
          item.querySelector('.save-video').click();
          syncActions();
          if (selectedFilter === 'saved' && !savedVideos.has(item.id)) renderSearchResults();
        });
        syncActions();
        actions.append(likeButton, saveButton);
        result.append(openButton, actions);
        searchResults.append(result);
      });
    }
    sortResults.addEventListener('change', () => {
      selectedSort = sortResults.value;
      renderSearchResults();
    });
    document.querySelectorAll('.view-button').forEach(button => {
      button.addEventListener('click', () => {
        const compact = button.dataset.view === 'compact';
        searchResults.classList.toggle('compact-view', compact);
        document.querySelectorAll('.view-button').forEach(view => {
          const active = view === button;
          view.classList.toggle('active', active);
          view.setAttribute('aria-pressed', String(active));
        });
      });
    });
    const channelAbout = document.getElementById('channel-about');
    document.querySelectorAll('.channel-tab').forEach(button => {
      button.addEventListener('click', () => {
        const tab = button.dataset.channelTab;
        document.querySelectorAll('.channel-tab').forEach(item => {
          const active = item === button;
          item.classList.toggle('active', active);
          item.setAttribute('aria-pressed', String(active));
        });
        channelAbout.hidden = tab !== 'about';
        if (tab === 'about') return;
        selectedFilter = tab === 'collections' ? 'Curated scenes' : 'all';
        searchInput.value = '';
        document.querySelectorAll('.topic-chip').forEach(chip => chip.classList.toggle('active', chip.dataset.filter === selectedFilter));
        renderSearchResults();
        document.querySelector('.nav-item[data-tab="search"]').click();
      });
    });
    searchInput.addEventListener('input', () => {
      activeGenre = '';
      document.querySelectorAll('.genre-card').forEach(card => card.setAttribute('aria-pressed', 'false'));
      renderSearchResults();
    });
    const featuredVideosPanel = document.querySelector('.featured-videos-panel');
    const previewAutoplayButton = document.getElementById('preview-autoplay');
    let genrePageActive = false;
    let previewCarouselInView = false;
    let previewHovering = false;
    let previewFocusWithin = false;
    let previewAutoplayEnabled = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let previewAutoplayTimer;
    function updatePreviewCarouselAutoplay() {
      clearInterval(previewAutoplayTimer);
      previewAutoplayButton.textContent = previewAutoplayEnabled ? 'Pause' : 'Play';
      previewAutoplayButton.setAttribute('aria-label', previewAutoplayEnabled ? 'Pause automatic video sliding' : 'Start automatic video sliding');
      previewAutoplayButton.setAttribute('aria-pressed', String(previewAutoplayEnabled));
      if (!previewAutoplayEnabled || !genrePageActive || !previewCarouselInView || document.hidden || !previewModal.hidden || previewHovering || previewFocusWithin) return;
      previewAutoplayTimer = setInterval(() => {
        const firstCard = videoCarousel.querySelector('.video-preview-card');
        if (!firstCard) return;
        const maxScroll = videoCarousel.scrollWidth - videoCarousel.clientWidth;
        if (maxScroll <= 2) return;
        if (videoCarousel.scrollLeft >= maxScroll - 4) videoCarousel.scrollTo({ left:0, behavior:'smooth' });
        else {
          const gap = parseFloat(getComputedStyle(videoCarousel).columnGap) || 0;
          videoCarousel.scrollBy({ left:firstCard.getBoundingClientRect().width + gap, behavior:'smooth' });
        }
      }, 3600);
    }
    function setGenrePageActive(active) {
      genrePageActive = active;
      requestAnimationFrame(() => {
        updatePreviewCarouselAutoplay();
      });
    }
    previewAutoplayButton.addEventListener('click', () => {
      previewAutoplayEnabled = !previewAutoplayEnabled;
      updatePreviewCarouselAutoplay();
    });
    featuredVideosPanel.addEventListener('pointerenter', () => { previewHovering = true; updatePreviewCarouselAutoplay(); });
    featuredVideosPanel.addEventListener('pointerleave', () => { previewHovering = false; updatePreviewCarouselAutoplay(); });
    featuredVideosPanel.addEventListener('focusin', () => { previewFocusWithin = true; updatePreviewCarouselAutoplay(); });
    featuredVideosPanel.addEventListener('focusout', () => {
      setTimeout(() => {
        previewFocusWithin = featuredVideosPanel.contains(document.activeElement);
        updatePreviewCarouselAutoplay();
      }, 0);
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        previewCarouselInView = entries[0].isIntersecting;
        updatePreviewCarouselAutoplay();
      }, { threshold:.15 }).observe(featuredVideosPanel);
    }
    document.addEventListener('visibilitychange', updatePreviewCarouselAutoplay);
    updatePreviewCarouselAutoplay();
    document.querySelectorAll('.genre-card').forEach(button => {
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => {
        activeGenre = button.querySelector('.genre-name').textContent;
        searchInput.value = button.dataset.searchTerm;
        selectedFilter = 'all';
        document.querySelectorAll('.topic-chip').forEach(chip => chip.classList.toggle('active', chip.dataset.filter === 'all'));
        document.querySelectorAll('.genre-card').forEach(card => card.setAttribute('aria-pressed', String(card === button)));
        renderSearchResults();
        document.getElementById('featured-preview-heading').scrollIntoView({ behavior:'smooth', block:'start' });
      });
    });
    document.querySelectorAll('.topic-chip').forEach(button => {
      button.addEventListener('click', () => {
        activeGenre = '';
        document.querySelectorAll('.genre-card').forEach(card => card.setAttribute('aria-pressed', 'false'));
        selectedFilter = button.dataset.filter;
        document.querySelectorAll('.topic-chip').forEach(chip => chip.classList.toggle('active', chip === button));
        renderSearchResults();
      });
    });
    renderSearchResults();
    document.getElementById('crave-surprise').addEventListener('click', () => {
      const options = searchResults.querySelectorAll('.search-open');
      if (!options.length) {
        document.querySelector('.results-heading').scrollIntoView({ behavior:'smooth', block:'start' });
        return;
      }
      const choice = options[Math.floor(Math.random() * options.length)];
      choice.scrollIntoView({ behavior:'smooth', block:'center' });
      choice.click();
    });

    // Nudes stories are private to this browser and expire after 24 hours.
    const nudesCameraModal = document.getElementById('nudes-camera-modal');
    const nudesCameraVideo = document.getElementById('nudes-camera-video');
    const nudesCameraCapture = document.getElementById('nudes-camera-capture');
    const nudesCameraStatus = document.getElementById('nudes-camera-status');
    const nudesCameraControls = document.getElementById('nudes-camera-controls');
    const nudesCameraReview = document.getElementById('nudes-camera-review');
    const nudesStoryViewer = document.getElementById('nudes-story-viewer');
    const nudesViewerContent = document.getElementById('nudes-viewer-content');
    const nudesViewerCopy = document.getElementById('nudes-viewer-copy');
    const nudesViewerProgress = document.querySelector('.nudes-viewer-progress i');
    let nudesCameraStream = null;
    let nudesCameraRequest = 0;
    let nudesFacingMode = 'user';
    let capturedSnap = '';
    let ownStorySnaps = [];
    let ownStoriesReady = Promise.resolve([]);
    let activeStorySnaps = [];
    let activeStoryIndex = 0;
    let storyTimer;
    let storyExpiryTimer;
    const followedStoryHandles = new Set(readStore('afterdark.nudesFollowing', []));
    const sampleStories = {
      mira: { name:'Mira Sol', handle:'@mira.sol', copy:'A little glimpse into a slower evening.', background:'radial-gradient(ellipse at 55% 35%,#a76578,#432638 61%,#17151b)' },
      jules: { name:'Jules & Lane', handle:'@jules.lane', copy:'Behind the scenes, in soft light.', background:'radial-gradient(ellipse at 68% 28%,#8a66b1,#392854 58%,#17151b)' },
      opal: { name:'Opal', handle:'@opal.afterhours', copy:'A quiet Sunday, just for you.', background:'radial-gradient(ellipse at 40% 32%,#c28261,#533431 57%,#17151b)' },
      noor: { name:'Noor K.', handle:'@noor.k', copy:'Checking out, taking my time.', background:'radial-gradient(ellipse at 62% 30%,#6673ae,#302c56 58%,#17151b)' },
      mila: { name:'Mila Rose', handle:'@mila.rose', copy:'A note from a soft kind of day.', background:'radial-gradient(ellipse at 40% 30%,#a2788e,#443149 58%,#17151b)' },
    };
    function stopNudesCamera() {
      nudesCameraRequest++;
      if (nudesCameraStream) nudesCameraStream.getTracks().forEach(track => track.stop());
      nudesCameraStream = null;
      nudesCameraVideo.srcObject = null;
    }
    async function startNudesCamera() {
      stopNudesCamera();
      const requestId = ++nudesCameraRequest;
      nudesCameraStatus.textContent = 'Requesting camera access…';
      if (!navigator.mediaDevices?.getUserMedia) {
        nudesCameraStatus.textContent = 'Camera needs localhost or HTTPS. Choose a photo from Gallery instead.';
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:{ ideal:nudesFacingMode }, width:{ ideal:1080 }, height:{ ideal:1920 } }, audio:false });
        if (requestId !== nudesCameraRequest || nudesCameraModal.hidden) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        nudesCameraStream = stream;
        nudesCameraVideo.srcObject = nudesCameraStream;
        nudesCameraVideo.hidden = false;
        nudesCameraCapture.hidden = true;
        nudesCameraStatus.textContent = 'Camera preview stays on this device.';
      } catch (error) {
        nudesCameraStatus.textContent = error?.name === 'NotAllowedError'
          ? 'Camera access was blocked. Allow it in your browser or choose a photo from Gallery.'
          : 'Camera unavailable on this device. You can still choose a photo from Gallery.';
      }
    }
    function openNudesCamera() {
      capturedSnap = '';
      nudesCameraModal.hidden = false;
      nudesCameraReview.hidden = true;
      nudesCameraControls.hidden = false;
      document.getElementById('nudes-snap-caption').value = '';
      startNudesCamera();
    }
    function closeNudesCamera() {
      stopNudesCamera();
      nudesCameraModal.hidden = true;
      capturedSnap = '';
      document.getElementById('nudes-gallery-input').value = '';
    }
    function showSnapReview(dataUrl) {
      if (!dataUrl) return;
      capturedSnap = dataUrl;
      nudesCameraCapture.src = dataUrl;
      nudesCameraCapture.hidden = false;
      nudesCameraVideo.hidden = true;
      nudesCameraControls.hidden = true;
      nudesCameraReview.hidden = false;
      stopNudesCamera();
      nudesCameraStatus.textContent = 'Preview your snap before adding it to your story.';
    }
    document.getElementById('nudes-own-story').addEventListener('click', async () => {
      await ownStoriesReady;
      if (ownStorySnaps.length) openNudesStory(ownStorySnaps, 0);
      else openNudesCamera();
    });
    document.querySelectorAll('[data-camera-close]').forEach(button => button.addEventListener('click', closeNudesCamera));
    document.getElementById('nudes-shutter').addEventListener('click', () => {
      if (!nudesCameraStream || nudesCameraVideo.readyState < 2) {
        showToast('Allow camera access or choose a photo from Gallery.');
        return;
      }
      const canvas = document.createElement('canvas');
      const width = nudesCameraVideo.videoWidth || 720;
      const height = nudesCameraVideo.videoHeight || 1280;
      const scale = Math.min(1, 1440 / Math.max(width, height));
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      canvas.getContext('2d').drawImage(nudesCameraVideo, 0, 0, canvas.width, canvas.height);
      showSnapReview(canvas.toDataURL('image/jpeg', .88));
    });
    document.getElementById('nudes-gallery-input').addEventListener('change', event => {
      const file = event.target.files?.[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) { showToast('Choose an image for your story.'); return; }
      if (file.size > 12 * 1024 * 1024) { showToast('Choose an image under 12 MB.'); return; }
      const reader = new FileReader();
      reader.onload = () => showSnapReview(String(reader.result || ''));
      reader.onerror = () => showToast('That image could not be opened. Try another one.');
      reader.readAsDataURL(file);
    });
    async function switchNudesCamera() {
      nudesFacingMode = nudesFacingMode === 'user' ? 'environment' : 'user';
      await startNudesCamera();
    }
    document.getElementById('nudes-camera-flip').addEventListener('click', switchNudesCamera);
    document.getElementById('nudes-camera-switch').addEventListener('click', switchNudesCamera);
    document.getElementById('nudes-review-retake').addEventListener('click', () => {
      nudesCameraReview.hidden = true;
      nudesCameraControls.hidden = false;
      nudesCameraCapture.hidden = true;
      startNudesCamera();
    });
    document.getElementById('nudes-review-post').addEventListener('click', async event => {
      const button = event.currentTarget;
      if (!capturedSnap || button.dataset.storyPosting === 'true') return;
      button.dataset.storyPosting = 'true';
      button.disabled = true;
      try {
        const createdAt = Date.now();
        const id = button.dataset.storyPostId || (crypto.randomUUID ? crypto.randomUUID() : `story-${createdAt}-${Math.random().toString(36).slice(2)}`);
        button.dataset.storyPostId = id;
        await window.NudesStoryStorage.save({
          id,
          image: capturedSnap,
          copy: document.getElementById('nudes-snap-caption').value.trim(),
          createdAt
        });
        ownStorySnaps = await window.NudesStoryStorage.list();
        updateOwnStoryCard();
        closeNudesCamera();
        showToast('Added to My Story. It expires automatically after 24 hours.');
      } catch (error) {
        showToast(error.message || 'This story could not be saved. Try again.');
      } finally {
        delete button.dataset.storyPosting;
        delete button.dataset.storyPostId;
        button.disabled = false;
      }
    });
    function updateOwnStoryCard() {
      const art = document.querySelector('#nudes-own-story .nudes-story-art');
      if (!ownStorySnaps.length) {
        art.style.backgroundImage = '';
        art.classList.remove('has-own-snap');
        document.querySelector('#nudes-own-story .nudes-story-handle').textContent = 'Add a nude';
        document.getElementById('nudes-own-story').setAttribute('aria-label', 'Add to your story');
        return;
      }
      const latestStory = ownStorySnaps[ownStorySnaps.length - 1];
      art.style.backgroundImage = `url("${latestStory.image}")`;
      art.classList.add('has-own-snap');
      const firstExpiry = Math.min(...ownStorySnaps.map(story => Number(story.expiresAt)));
      const hoursLeft = Math.max(1, Math.ceil((firstExpiry - Date.now()) / 3600000));
      document.querySelector('#nudes-own-story .nudes-story-handle').textContent = `${ownStorySnaps.length} ${ownStorySnaps.length === 1 ? 'snap' : 'snaps'} · expires in ${hoursLeft}h`;
      document.getElementById('nudes-own-story').setAttribute('aria-label', 'View your ' + ownStorySnaps.length + ' story snaps');
      scheduleOwnStoryExpiry();
    }
    function scheduleOwnStoryExpiry() {
      clearTimeout(storyExpiryTimer);
      if (!ownStorySnaps.length) return;
      const nextExpiry = Math.min(...ownStorySnaps.map(story => Number(story.expiresAt)));
      storyExpiryTimer = setTimeout(async () => {
        try { ownStorySnaps = await window.NudesStoryStorage.list(); }
        catch (error) { console.warn('Expired stories could not be refreshed.', error); }
        updateOwnStoryCard();
      }, Math.max(0, nextExpiry - Date.now()) + 20);
    }
    ownStoriesReady = window.NudesStoryStorage.list().then(stories => {
      ownStorySnaps = stories;
      updateOwnStoryCard();
      return stories;
    }).catch(error => {
      console.warn('Private stories could not be loaded.', error);
      return [];
    });
    function openNudesStory(snaps, index = 0) {
      activeStorySnaps = snaps;
      activeStoryIndex = Math.max(0, Math.min(index, snaps.length - 1));
      nudesStoryViewer.hidden = false;
      renderNudesStory();
    }
    function renderNudesStory() {
      clearTimeout(storyTimer);
      const snap = activeStorySnaps[activeStoryIndex];
      if (!snap) { nudesStoryViewer.hidden = true; return; }
      document.getElementById('nudes-viewer-name').textContent = snap.name || 'My Story';
      if (snap.own && Number(snap.expiresAt) <= Date.now()) {
        void window.NudesStoryStorage.remove(snap.id);
        ownStorySnaps = ownStorySnaps.filter(story => story.id !== snap.id);
        updateOwnStoryCard();
        moveNudesStory(1);
        return;
      }
      if (snap.own && snap.createdAt) {
        const hours = Math.max(0, Math.floor((Date.now() - Number(snap.createdAt)) / 3600000));
        document.getElementById('nudes-viewer-time').textContent = hours < 1 ? 'Just now · expires in 24h' : `${hours}h ago · expires in ${Math.max(1, 24 - hours)}h`;
      } else {
        document.getElementById('nudes-viewer-time').textContent = snap.time || 'Today';
      }
      const followButton = document.getElementById('nudes-viewer-follow');
      followButton.hidden = !snap.handle;
      followButton.textContent = followedStoryHandles.has(snap.handle) ? 'Following' : 'Follow';
      followButton.setAttribute('aria-pressed', String(followedStoryHandles.has(snap.handle)));
      nudesViewerCopy.textContent = snap.copy || '';
      nudesViewerContent.classList.toggle('has-snap', Boolean(snap.image));
      nudesViewerContent.style.backgroundImage = snap.image ? `url("${snap.image}")` : (snap.background || '');
      nudesViewerProgress.classList.remove('playing');
      void nudesViewerProgress.offsetWidth;
      nudesViewerProgress.classList.add('playing');
      storyTimer = setTimeout(() => moveNudesStory(1), 8000);
    }
    function moveNudesStory(direction) {
      const next = activeStoryIndex + direction;
      if (next < 0) { nudesStoryViewer.hidden = true; clearTimeout(storyTimer); return; }
      if (next >= activeStorySnaps.length) { nudesStoryViewer.hidden = true; clearTimeout(storyTimer); return; }
      activeStoryIndex = next;
      renderNudesStory();
    }
    document.querySelectorAll('[data-story-close]').forEach(button => button.addEventListener('click', () => { nudesStoryViewer.hidden = true; clearTimeout(storyTimer); }));
    document.getElementById('nudes-viewer-prev').addEventListener('click', () => moveNudesStory(-1));
    document.getElementById('nudes-viewer-next').addEventListener('click', () => moveNudesStory(1));
    document.getElementById('nudes-viewer-react').addEventListener('click', event => {
      const button = event.currentTarget;
      const reacted = button.dataset.reacted === 'true';
      button.dataset.reacted = String(!reacted);
      button.textContent = reacted ? '♡' : '♥';
      button.style.color = reacted ? '' : '#ff5268';
    });
    document.getElementById('nudes-viewer-send').addEventListener('click', () => {
      const reply = document.getElementById('nudes-viewer-reply');
      if (!reply.value.trim()) return;
      reply.value = '';
      showToast('Story replies need a connected account.');
    });
    document.getElementById('nudes-viewer-more').addEventListener('click', () => showToast('Story reporting and creator controls need the connected safety service.'));
    document.getElementById('nudes-viewer-follow').addEventListener('click', event => {
      const handle = activeStorySnaps[activeStoryIndex]?.handle;
      if (!handle) return;
      if (followedStoryHandles.has(handle)) followedStoryHandles.delete(handle);
      else followedStoryHandles.add(handle);
      writeStore('afterdark.nudesFollowing', Array.from(followedStoryHandles));
      event.currentTarget.textContent = followedStoryHandles.has(handle) ? 'Following' : 'Follow';
      event.currentTarget.setAttribute('aria-pressed', String(followedStoryHandles.has(handle)));
      filterNudesDiscovery(nudesSearchInput.value);
    });
    document.querySelectorAll('[data-story-id]').forEach(button => button.addEventListener('click', () => {
      const storyList = Object.values(sampleStories).map(story => ({ ...story, time:'Today' }));
      const storyIndex = Object.keys(sampleStories).indexOf(button.dataset.storyId);
      if (storyIndex < 0) return;
      button.querySelector('.nudes-story-ring')?.classList.remove('nudes-unseen');
      openNudesStory(storyList, storyIndex);
    }));
    const nudesSearch = document.getElementById('nudes-search');
    const nudesSearchInput = document.getElementById('nudes-search-input');
    document.getElementById('nudes-search-toggle').addEventListener('click', () => { nudesSearch.hidden = false; nudesSearchInput.focus(); });
    document.getElementById('nudes-search-close').addEventListener('click', () => { nudesSearch.hidden = true; nudesSearchInput.value = ''; filterNudesDiscovery(''); });
    const nudesHandlesByName = { 'Mira Sol':'@mira.sol', 'Jules & Lane':'@jules.lane', 'Opal':'@opal.afterhours', 'Noor K.':'@noor.k', 'Mila Rose':'@mila.rose' };
    document.getElementById('nudes-empty-search').textContent = 'No Nudes posts match these filters yet.';
    let activeNudesTopic = 'all';
    function filterNudesDiscovery(query) {
      const normalized = query.trim().toLowerCase();
      let visible = 0;
      const followingOnly = discoveryModes[discoveryModeIndex] === 'Following';
      document.querySelectorAll('.nudes-discover-card').forEach(card => {
        const creatorHandle = nudesHandlesByName[card.dataset.discoverCreator];
        const matchesQuery = !normalized || (card.textContent + ' ' + card.dataset.discoverCreator + ' ' + (creatorHandle || '')).toLowerCase().includes(normalized);
        const tags = (card.dataset.nudesTags || 'portraits').split(',');
        const hasSaved = typeof getCreatorPhotos === 'function' && getCreatorPhotos(card.dataset.discoverCreator).some(photo => savedNudesPins.has(photo.id));
        const matchesTopic = activeNudesTopic === 'all' || (activeNudesTopic === 'saved' ? hasSaved : tags.includes(activeNudesTopic));
        const matches = matchesQuery && matchesTopic && !blockedNudesCreators.has(creatorHandle) && (!followingOnly || followedStoryHandles.has(creatorHandle));
        card.hidden = !matches;
        if (matches) visible++;
      });
      document.querySelectorAll('[data-story-id]').forEach(card => {
        const matchesQuery = !normalized || (card.textContent + ' ' + card.dataset.storyHandle).toLowerCase().includes(normalized);
        const matchesTopic = activeNudesTopic === 'all' || activeNudesTopic === 'new' || activeNudesTopic === 'popular' || activeNudesTopic === 'portraits' || activeNudesTopic === 'saved' || activeNudesTopic === 'lingerie' || activeNudesTopic === 'behind the scenes';
        const matches = matchesQuery && matchesTopic && !blockedNudesCreators.has(card.dataset.storyHandle) && (!followingOnly || followedStoryHandles.has(card.dataset.storyHandle));
        card.hidden = !matches;
        if (matches) visible++;
      });
      document.getElementById('nudes-empty-search').hidden = visible > 0;
    }
    nudesSearchInput.addEventListener('input', () => filterNudesDiscovery(nudesSearchInput.value));
    let nudesStoryAudience = readStore('afterdark.nudesStoryAudience','Friends');
    document.getElementById('nudes-story-privacy').textContent = nudesStoryAudience;
    document.getElementById('nudes-story-privacy').addEventListener('click', event => {
      const button = event.currentTarget;
      nudesStoryAudience = nudesStoryAudience === 'Friends' ? 'Only me' : 'Friends';
      button.textContent = nudesStoryAudience;
      writeStore('afterdark.nudesStoryAudience', nudesStoryAudience);
      showToast(button.textContent === 'Only me' ? 'Story audience set to Only me for this demo.' : 'Story audience set to Friends for this demo.');
    });
    const discoveryModes = ['For you','Following','Recent'];
    let discoveryModeIndex = 0;
    document.getElementById('nudes-discover-filter').addEventListener('click', event => {
      discoveryModeIndex = (discoveryModeIndex + 1) % discoveryModes.length;
      event.currentTarget.innerHTML = `${discoveryModes[discoveryModeIndex]} <span aria-hidden="true">⌄</span>`;
      filterNudesDiscovery(nudesSearchInput.value);
      showToast(discoveryModes[discoveryModeIndex] + ' stories selected.');
    });
    document.getElementById('nudes-profile').addEventListener('click', () => {
      document.querySelector('.nav-item[data-tab="upload"]').click();
      setCreatorView('profile');
    });
    document.getElementById('nudes-notifications').addEventListener('click', () => showToast('You’re all caught up.'));
    document.getElementById('nudes-add-friends').addEventListener('click', () => { nudesSearch.hidden = false; nudesSearchInput.focus(); showToast('Search for creators to find people to follow.'); });
    const nudesUserControls = document.createElement('div');
    nudesUserControls.className = 'nudes-user-controls';
    nudesUserControls.hidden = true;
    nudesUserControls.innerHTML = '<strong>Hidden creators</strong><p class="nudes-hidden-empty">Creators you hide will be removed from your stories and discovery on this device.</p><div class="nudes-hidden-creators"></div>';
    document.querySelector('.nudes-header').after(nudesUserControls);
    function renderHiddenNudesCreators() {
      const container = nudesUserControls.querySelector('.nudes-hidden-creators');
      container.replaceChildren();
      nudesUserControls.querySelector('.nudes-hidden-empty').hidden = blockedNudesCreators.size > 0;
      blockedNudesCreators.forEach(handle => {
        const creatorName = Object.keys(nudesHandlesByName).find(name => nudesHandlesByName[name] === handle) || handle;
        const row = document.createElement('div');
        row.className = 'nudes-hidden-row';
        const name = document.createElement('span');
        name.textContent = creatorName;
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Show again';
        button.addEventListener('click', () => {
          blockedNudesCreators.delete(handle);
          writeStore('afterdark.nudesHiddenCreators', Array.from(blockedNudesCreators));
          renderHiddenNudesCreators();
          filterNudesDiscovery(nudesSearchInput.value);
          showToast(creatorName + ' is back in Nudes.');
        });
        row.append(name,button);
        container.append(row);
      });
    }
    document.getElementById('nudes-more').addEventListener('click', () => {
      nudesUserControls.hidden = !nudesUserControls.hidden;
      renderHiddenNudesCreators();
    });
    const nudesSafetyMenu = document.createElement('div');
    nudesSafetyMenu.className = 'nudes-safety-menu';
    nudesSafetyMenu.hidden = true;
    nudesSafetyMenu.innerHTML = '<button type="button" id="nudes-hide-creator">Hide creator from this device</button><button type="button" id="nudes-report-creator">Report content</button>';
    document.querySelector('.nudes-gallery-dialog').append(nudesSafetyMenu);
    const nudesReportModal = document.createElement('div');
    nudesReportModal.className = 'nudes-report-modal';
    nudesReportModal.hidden = true;
    nudesReportModal.innerHTML = '<section role="dialog" aria-modal="true" aria-labelledby="nudes-report-title"><button type="button" class="nudes-report-close" aria-label="Close report">×</button><p class="nudes-kicker">NUDES · SAFETY</p><h2 id="nudes-report-title">Report a concern</h2><p>Reports are saved only in this browser demo and are not sent to a review team.</p><form id="nudes-report-form"><label>What is the concern?<select required name="reason"><option value="">Choose a reason</option><option>Consent or rights concern</option><option>Possible underage content</option><option>Impersonation</option><option>Harassment or unsafe behavior</option><option>Other</option></select></label><label>Details (optional)<textarea name="details" rows="3" maxlength="500" placeholder="Add details for your report draft"></textarea></label><button type="submit">Save report draft</button></form></section>';
    document.body.append(nudesReportModal);
    nudesReportModal.querySelector('.nudes-report-close').addEventListener('click', () => { nudesReportModal.hidden = true; });
    nudesReportModal.addEventListener('click', event => { if (event.target === nudesReportModal) nudesReportModal.hidden = true; });
    nudesReportModal.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      if (!activeBoardCreator) return;
      const form = new FormData(event.currentTarget);
      const reports = readStore('afterdark.nudesReportDrafts', []);
      reports.push({ creator:activeBoardCreator, reason:form.get('reason'), details:form.get('details'), createdAt:new Date().toISOString() });
      writeStore('afterdark.nudesReportDrafts', reports);
      event.currentTarget.reset();
      nudesReportModal.hidden = true;
      showToast('Report draft saved on this device; it was not sent.');
    });
    document.getElementById('nudes-hide-creator').addEventListener('click', () => {
      const handle = boardCreatorInfo[activeBoardCreator]?.handle;
      if (!handle) return;
      blockedNudesCreators.add(handle);
      writeStore('afterdark.nudesHiddenCreators', Array.from(blockedNudesCreators));
      nudesSafetyMenu.hidden = true;
      nudesGalleryModal.hidden = true;
      if (!nudesPinModal.hidden) nudesPinModal.hidden = true;
      filterNudesDiscovery(nudesSearchInput.value);
      showToast(activeBoardCreator + ' is hidden on this device.');
    });
    document.getElementById('nudes-report-creator').addEventListener('click', () => {
      nudesSafetyMenu.hidden = true;
      nudesReportModal.hidden = false;
      nudesReportModal.querySelector('select').focus();
    });
    const nudesGalleryModal = document.getElementById('nudes-gallery-modal');
    const nudesPinModal = document.getElementById('nudes-pin-modal');
    const followedPins = followedStoryHandles;
    const blockedNudesCreators = new Set(readStore('afterdark.nudesHiddenCreators', []));
    const savedNudesPins = new Set(readStore('afterdark.nudesSavedPins', []));
    const boardCreatorInfo = {
      'Mira Sol': { handle:'@mira.sol', initials:'MS', bio:'Soft light, confident looks, and little moments from behind the scenes.' },
      'Jules & Lane': { handle:'@jules.lane', initials:'JL', bio:'Two creators sharing their favorite looks, sets, and studio moments.' },
      'Opal': { handle:'@opal.afterhours', initials:'O', bio:'After-hours style, playful portraits, and everyday confidence.' },
      'Noor K.': { handle:'@noor.k', initials:'NK', bio:'A personal collection of polished portraits and getting-ready moments.' },
      'Mila Rose': { handle:'@mila.rose', initials:'MR', bio:'Lingerie looks, warm portraits, and playful details from the studio.' },
      'Rae Vale': { handle:'@rae.vale', initials:'RV', bio:'A personal edit of intimate portraits and after-hours style.' },
      'Kira Moon': { handle:'@kira.moon', initials:'KM', bio:'Soft-focus looks, set details, and confident creator moments.' },
      'Talia Blue': { handle:'@talia.blue', initials:'TB', bio:'A mix of beauty, fashion, and adults-only creator stories.' },
    };
    const boardPhotoIdeas = [
      { title:'Soft morning light', category:'Photos', caption:'A quiet portrait before the day begins.' },
      { title:'The red set', category:'Style', caption:'A favorite look from the wardrobe rack.' },
      { title:'Getting ready', category:'Photos', caption:'Behind the scenes before the camera rolls.' },
      { title:'After-hours mood', category:'Style', caption:'Warm light and a little confidence.' },
      { title:'Studio notes', category:'Photos', caption:'A glimpse of the creative process.' },
      { title:'Silk and shadows', category:'Style', caption:'A soft-focus look from the latest shoot.' },
      { title:'Between takes', category:'Photos', caption:'An unhurried moment from set.' },
      { title:'Golden hour edit', category:'Style', caption:'Saved from a late afternoon shoot.' },
      { title:'The black lace edit', category:'Lingerie', caption:'A tasteful styling idea from the creator wardrobe.' },
      { title:'Robe reveal', category:'Behind the scenes', caption:'A little look at the set before filming.' },
      { title:'Mirror-light portrait', category:'Photos', caption:'A warm, candid portrait in soft light.' },
      { title:'Red room moodboard', category:'Style', caption:'Color, lighting, and set inspiration.' },
      { title:'Sunday softness', category:'Lingerie', caption:'Relaxed styling for a slow Sunday.' },
      { title:'Set details', category:'Behind the scenes', caption:'Small details from a creator shoot.' },
      { title:'Confidence, close-up', category:'Photos', caption:'An intimate portrait with a confident feel.' },
      { title:'After dark palette', category:'Style', caption:'A creator-picked palette for evening content.' },
      { title:'Silk robe styling', category:'Lingerie', caption:'A polished look with a soft finish.' },
      { title:'Lights before action', category:'Behind the scenes', caption:'The studio just before the first take.' },
      { title:'Soft-focus set', category:'Photos', caption:'A dreamy portrait from the creator collection.' },
      { title:'The dressing room', category:'Behind the scenes', caption:'A private peek at getting ready for a shoot.' },
    ];
    let activeBoardCreator = '';
    let activeBoardFilter = 'all';
    let activeBoardCollection = 'all';
    let activeNudesPin = null;
    let activeNudesPinPhotos = [];
    let activeNudesPinIndex = 0;
    const creatorNames = Object.keys(boardCreatorInfo);
    creatorNames.forEach((creator, index) => {
      const info = boardCreatorInfo[creator];
      nudesHandlesByName[creator] = info.handle;
      if (index < 4 || document.querySelector(`[data-story-handle="${info.handle}"]`)) return;
      const storyId = info.handle.replace(/[^a-z0-9]/gi, '');
      const story = { name:creator, handle:info.handle, copy:'A fresh adults-only creator edit.', background:`radial-gradient(ellipse at ${35 + index * 6}% 30%,#bd6571,#4c2633 57%,#18151a)` };
      sampleStories[storyId] = story;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'nudes-story-card';
      card.dataset.storyId = storyId;
      card.dataset.storyName = creator;
      card.dataset.storyHandle = info.handle;
      card.innerHTML = `<span class="nudes-story-ring nudes-unseen"><span class="nudes-story-art story-art-five"><span>${info.initials}</span></span></span><span class="nudes-story-name"></span><span class="nudes-story-handle"></span>`;
      card.querySelector('.nudes-story-name').textContent = creator;
      card.querySelector('.nudes-story-handle').textContent = info.handle;
      card.addEventListener('click', () => {
        const storyList = Object.values(sampleStories).map(item => ({ ...item, time:'Today' }));
        const storyIndex = Object.keys(sampleStories).indexOf(storyId);
        card.querySelector('.nudes-story-ring')?.classList.remove('nudes-unseen');
        openNudesStory(storyList, storyIndex);
      });
      document.getElementById('nudes-story-rail').append(card);
    });
    const nudesDiscoveryGrid = document.getElementById('nudes-discover-grid');
    creatorNames.slice(4).forEach((creator, index) => {
      const info = boardCreatorInfo[creator];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `nudes-discover-card discover-extra discover-extra-${index + 1}`;
      card.dataset.discoverTitle = creator + '’s Nudes Edit';
      card.dataset.discoverCreator = creator;
      card.dataset.discoverCopy = info.bio;
      const art = document.createElement('span');
      art.className = 'discover-art';
      const portrait = document.createElement('span');
      portrait.className = `discover-portrait portrait-extra-${index + 1}`;
      const tag = document.createElement('span');
      tag.className = 'discover-tag';
      tag.textContent = index === 0 ? 'LINGERIE LOOKS' : index === 1 ? 'NUDE PORTRAITS' : index === 2 ? 'AFTER HOURS' : 'CREATOR EDIT';
      art.append(portrait, tag);
      const meta = document.createElement('span');
      meta.className = 'discover-meta';
      const avatar = document.createElement('span');
      avatar.className = 'discover-avatar';
      avatar.textContent = info.initials;
      const byline = document.createElement('span');
      byline.className = 'discover-byline';
      const title = document.createElement('strong');
      title.textContent = creator + '’s Edit';
      const subline = document.createElement('small');
      subline.textContent = info.handle + ' · Adult creator';
      byline.append(title, subline);
      const more = document.createElement('span');
      more.className = 'discover-menu';
      more.textContent = '•••';
      meta.append(avatar, byline, more);
      card.append(art, meta);
      nudesDiscoveryGrid.append(card);
    });
    const nudesTopicTags = {
      'Mira Sol':['new','popular','portraits','behind the scenes'],
      'Jules & Lane':['popular','portraits','behind the scenes'],
      'Opal':['popular','portraits','style'],
      'Noor K.':['new','lingerie','behind the scenes'],
      'Mila Rose':['new','lingerie','portraits'],
      'Rae Vale':['popular','lingerie','portraits'],
      'Kira Moon':['new','behind the scenes','portraits'],
      'Talia Blue':['lingerie','style','popular'],
    };
    document.querySelectorAll('.nudes-discover-card').forEach(card => {
      card.dataset.nudesTags = (nudesTopicTags[card.dataset.discoverCreator] || ['portraits']).join(',');
    });
    const nudesTopicRail = document.createElement('div');
    nudesTopicRail.className = 'nudes-topic-rail';
    nudesTopicRail.setAttribute('role','group');
    nudesTopicRail.setAttribute('aria-label','Browse Nudes categories');
    [['all','For you'],['new','New'],['popular','Popular'],['lingerie','Lingerie'],['portraits','Portraits'],['behind the scenes','Behind the scenes'],['saved','Saved']].forEach(([topic,label], index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.nudesTopic = topic;
      button.textContent = label;
      button.classList.toggle('active', index === 0);
      button.setAttribute('aria-pressed', String(index === 0));
      button.addEventListener('click', () => {
        activeNudesTopic = topic;
        nudesTopicRail.querySelectorAll('button').forEach(item => {
          const active = item === button;
          item.classList.toggle('active', active);
          item.setAttribute('aria-pressed', String(active));
        });
        filterNudesDiscovery(nudesSearchInput.value);
      });
      nudesTopicRail.append(button);
    });
    document.querySelectorAll('.nudes-topic-rail').forEach(existingRail => existingRail.remove());
    document.querySelector('.nudes-friends').after(nudesTopicRail);
    function getCreatorPhotos(creator) {
      const info = boardCreatorInfo[creator] || boardCreatorInfo['Mira Sol'];
      const creatorOffset = Math.max(0, creatorNames.indexOf(creator));
      return boardPhotoIdeas.map((idea, index) => ({
        ...idea,
        creator,
        handle:info.handle,
        id:info.handle + '-' + (index + 1),
        theme:((index + creatorOffset) % 8) + 1,
        initials:info.initials,
        collection:idea.category === 'Lingerie' ? 'lingerie-edit' : idea.category === 'Behind the scenes' ? 'studio-stories' : idea.category === 'Style' ? 'after-dark' : 'portrait-edit',
        popularity:8 - ((index * 3 + creatorOffset) % 8),
      }));
    }
    document.querySelectorAll('.nudes-collections').forEach(existingRail => existingRail.remove());
    const nudesCollectionRail = document.createElement('section');
    nudesCollectionRail.className = 'nudes-collections';
    nudesCollectionRail.setAttribute('aria-label','Nudes creator collections');
    nudesCollectionRail.innerHTML = '<p>COLLECTIONS</p><div class="nudes-collection-list"></div>';
    const nudesCollectionList = nudesCollectionRail.querySelector('.nudes-collection-list');
    const nudesCollections = [['all','All pics'],['portrait-edit','Portrait edit'],['lingerie-edit','Lingerie edit'],['studio-stories','Behind the scenes'],['after-dark','After dark']];
    nudesCollections.forEach(([collection,label], index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.boardCollection = collection;
      button.innerHTML = `<strong>${label}</strong><small>${collection === 'all' ? 'Full creator board' : 'Curated set'}</small>`;
      button.classList.toggle('active', index === 0);
      button.addEventListener('click', () => {
        activeBoardCollection = collection;
        activeBoardFilter = 'all';
        renderNudesGallery();
      });
      nudesCollectionList.append(button);
    });
    document.querySelector('.nudes-creator-identity').after(nudesCollectionRail);
    function createNudesPinCard(photo, compact = false) {
      const card = document.createElement('article');
      card.className = 'nudes-pin-card';
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'nudes-pin-open';
      open.setAttribute('aria-label', 'Open ' + photo.title + ' by ' + photo.creator);
      const art = document.createElement('span');
      art.className = 'nudes-pin-art pin-art-' + photo.theme;
      const watermark = document.createElement('span');
      watermark.className = 'nudes-pin-watermark';
      watermark.textContent = 'NUDES';
      art.append(watermark);
      open.append(art);
      open.addEventListener('click', () => openNudesPin(photo));
      const save = document.createElement('button');
      save.type = 'button';
      save.className = 'nudes-pin-heart' + (savedNudesPins.has(photo.id) ? ' saved' : '');
      save.textContent = savedNudesPins.has(photo.id) ? '♥' : '♡';
      save.setAttribute('aria-label', (savedNudesPins.has(photo.id) ? 'Remove saved picture ' : 'Save picture ') + photo.title);
      save.setAttribute('aria-pressed', String(savedNudesPins.has(photo.id)));
      save.addEventListener('click', () => toggleNudesPinSave(photo));
      const caption = document.createElement('span');
      caption.className = 'nudes-pin-caption';
      const title = document.createElement('strong');
      title.textContent = photo.title;
      const details = document.createElement('small');
      details.textContent = compact ? photo.creator : photo.category + ' · ' + photo.creator;
      caption.append(title, details);
      card.append(open, save, caption);
      return card;
    }
    function renderNudesGallery() {
      const creator = activeBoardCreator;
      const info = boardCreatorInfo[creator];
      if (!info) return;
      document.getElementById('nudes-gallery-title').textContent = creator + ' · Nudes';
      document.getElementById('nudes-gallery-name').textContent = creator;
      document.getElementById('nudes-gallery-handle').textContent = info.handle + ' · Adult creator';
      document.getElementById('nudes-gallery-bio').textContent = info.bio;
      document.getElementById('nudes-gallery-avatar').textContent = info.initials;
      const followButton = document.getElementById('nudes-gallery-follow');
      followButton.textContent = followedPins.has(info.handle) ? 'Following' : 'Follow';
      followButton.setAttribute('aria-pressed', String(followedPins.has(info.handle)));
      const grid = document.getElementById('nudes-gallery-grid');
      grid.replaceChildren();
      let photos = activeBoardFilter === 'saved'
        ? creatorNames.flatMap(getCreatorPhotos)
        : getCreatorPhotos(creator);
      if (activeBoardCollection !== 'all') photos = photos.filter(photo => photo.collection === activeBoardCollection);
      if (['photos','style','lingerie','behind the scenes'].includes(activeBoardFilter)) photos = photos.filter(photo => photo.category.toLowerCase() === activeBoardFilter);
      if (activeBoardFilter === 'portraits') photos = photos.filter(photo => photo.category === 'Photos');
      if (activeBoardFilter === 'new') photos = photos.slice().sort((a,b) => Number(b.id.split('-').pop()) - Number(a.id.split('-').pop()));
      if (activeBoardFilter === 'popular') photos = photos.slice().sort((a,b) => b.popularity - a.popularity);
      if (activeBoardFilter === 'saved') photos = photos.filter(photo => savedNudesPins.has(photo.id));
      photos.forEach(photo => grid.append(createNudesPinCard(photo)));
      document.getElementById('nudes-gallery-empty').hidden = photos.length > 0;
      document.querySelectorAll('[data-gallery-filter]').forEach(button => {
        const active = button.dataset.galleryFilter === activeBoardFilter;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      nudesCollectionRail.querySelectorAll('[data-board-collection]').forEach(button => {
        button.classList.toggle('active', button.dataset.boardCollection === activeBoardCollection);
      });
    }
    function openNudesGallery(creator) {
      activeBoardCreator = boardCreatorInfo[creator] ? creator : 'Mira Sol';
      activeBoardFilter = 'all';
      activeBoardCollection = 'all';
      renderNudesGallery();
      nudesGalleryModal.hidden = false;
    }
    function toggleNudesPinSave(photo) {
      if (savedNudesPins.has(photo.id)) savedNudesPins.delete(photo.id);
      else savedNudesPins.add(photo.id);
      writeStore('afterdark.nudesSavedPins', Array.from(savedNudesPins));
      renderNudesGallery();
      if (activeNudesPin?.id === photo.id) updateNudesPinSaveButton();
      if (!nudesPinModal.hidden) renderNudesRelated();
      showToast(savedNudesPins.has(photo.id) ? 'Saved to My board.' : 'Removed from My board.');
    }
    function updateNudesPinSaveButton() {
      const saved = activeNudesPin && savedNudesPins.has(activeNudesPin.id);
      const button = document.getElementById('nudes-pin-save');
      button.textContent = saved ? '♥ Saved to board' : '♡ Save to board';
      button.setAttribute('aria-pressed', String(Boolean(saved)));
    }
    function renderNudesRelated() {
      const container = document.getElementById('nudes-related-grid');
      container.replaceChildren();
      if (!activeNudesPin) return;
      getCreatorPhotos(activeNudesPin.creator).filter(photo => photo.id !== activeNudesPin.id).slice(0, 4).forEach(photo => container.append(createNudesPinCard(photo, true)));
    }
    function openNudesPin(photo) {
      activeNudesPin = photo;
      activeNudesPinPhotos = getCreatorPhotos(photo.creator);
      activeNudesPinIndex = Math.max(0, activeNudesPinPhotos.findIndex(item => item.id === photo.id));
      document.getElementById('nudes-pin-title').textContent = photo.title;
      document.getElementById('nudes-pin-description').textContent = photo.caption + '  ·  ' + photo.creator;
      const feature = document.getElementById('nudes-pin-feature');
      feature.replaceChildren();
      const art = document.createElement('div');
      art.className = 'nudes-pin-art pin-art-' + photo.theme;
      const watermark = document.createElement('span');
      watermark.className = 'nudes-pin-watermark';
      watermark.textContent = 'NUDES';
      art.append(watermark);
      const previous = document.createElement('button');
      previous.type = 'button';
      previous.className = 'nudes-pin-nav nudes-pin-prev';
      previous.setAttribute('aria-label','Previous picture');
      previous.textContent = '‹';
      previous.addEventListener('click', () => moveNudesPin(-1));
      const next = document.createElement('button');
      next.type = 'button';
      next.className = 'nudes-pin-nav nudes-pin-next';
      next.setAttribute('aria-label','Next picture');
      next.textContent = '›';
      next.addEventListener('click', () => moveNudesPin(1));
      feature.append(art,previous,next);
      updateNudesPinSaveButton();
      renderNudesRelated();
      nudesPinModal.hidden = false;
    }
    function moveNudesPin(direction) {
      if (!activeNudesPinPhotos.length) return;
      activeNudesPinIndex = (activeNudesPinIndex + direction + activeNudesPinPhotos.length) % activeNudesPinPhotos.length;
      openNudesPin(activeNudesPinPhotos[activeNudesPinIndex]);
    }
    const nudesPinFeature = document.getElementById('nudes-pin-feature');
    let pinSwipeStart = null;
    nudesPinFeature.addEventListener('pointerdown', event => {
      pinSwipeStart = event.target.closest('button') ? null : event.clientX;
    });
    nudesPinFeature.addEventListener('pointerup', event => {
      if (pinSwipeStart === null) return;
      const distance = event.clientX - pinSwipeStart;
      pinSwipeStart = null;
      if (Math.abs(distance) > 55) moveNudesPin(distance < 0 ? 1 : -1);
    });
    nudesPinFeature.addEventListener('pointercancel', () => { pinSwipeStart = null; });
    document.querySelectorAll('[data-gallery-close]').forEach(button => button.addEventListener('click', () => { nudesGalleryModal.hidden = true; }));
    document.querySelectorAll('[data-pin-close]').forEach(button => button.addEventListener('click', () => { nudesPinModal.hidden = true; }));
    document.querySelectorAll('.nudes-discover-card').forEach(card => card.addEventListener('click', () => openNudesGallery(card.dataset.discoverCreator)));
    document.querySelectorAll('[data-gallery-filter]').forEach(button => button.addEventListener('click', () => {
      activeBoardFilter = button.dataset.galleryFilter;
      activeBoardCollection = 'all';
      renderNudesGallery();
    }));
    const galleryFilterRow = document.querySelector('.nudes-gallery-tabs');
    ['New','Popular','Portraits','Lingerie','Behind the scenes'].forEach(label => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.galleryFilter = label.toLowerCase();
      button.textContent = label;
      button.addEventListener('click', () => {
        activeBoardFilter = button.dataset.galleryFilter;
        activeBoardCollection = 'all';
        renderNudesGallery();
      });
      galleryFilterRow.append(button);
    });
    document.getElementById('nudes-gallery-follow').addEventListener('click', () => {
      const handle = boardCreatorInfo[activeBoardCreator].handle;
      if (followedPins.has(handle)) followedPins.delete(handle);
      else followedPins.add(handle);
      writeStore('afterdark.nudesFollowing', Array.from(followedPins));
      renderNudesGallery();
    });
    document.getElementById('nudes-board-button').addEventListener('click', () => {
      activeBoardFilter = activeBoardFilter === 'saved' ? 'all' : 'saved';
      activeBoardCollection = 'all';
      renderNudesGallery();
      showToast(activeBoardFilter === 'saved' ? 'Showing pictures saved to My board.' : 'Showing all creator pictures.');
    });
    document.getElementById('nudes-gallery-more').addEventListener('click', () => { nudesSafetyMenu.hidden = !nudesSafetyMenu.hidden; });
    document.getElementById('nudes-pin-save').addEventListener('click', () => { if (activeNudesPin) toggleNudesPinSave(activeNudesPin); });
    document.getElementById('nudes-pin-creator').addEventListener('click', () => {
      if (!activeNudesPin) return;
      nudesPinModal.hidden = true;
      openNudesGallery(activeNudesPin.creator);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        nudesPinModal.hidden = true;
        nudesGalleryModal.hidden = true;
        nudesSafetyMenu.hidden = true;
        nudesReportModal.hidden = true;
        nudesUserControls.hidden = true;
      } else if (!nudesPinModal.hidden && event.key === 'ArrowLeft') moveNudesPin(-1);
      else if (!nudesPinModal.hidden && event.key === 'ArrowRight') moveNudesPin(1);
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if (!nudesCameraModal.hidden) closeNudesCamera();
      if (!nudesStoryViewer.hidden) { nudesStoryViewer.hidden = true; clearTimeout(storyTimer); }
    });
    { // Isolate duplicate legacy initialization to keep the primary app bindings valid.
    function setCreatorView(view) {
      creatorPanels.forEach(panel => { panel.hidden = panel.dataset.creatorPanel !== view; });
      document.querySelectorAll('.studio-nav-item').forEach(button => button.classList.toggle('active', button.dataset.creatorView === view));
      setCreatorMenuOpen(false);
      document.querySelector('.creator-studio').scrollTop = 0;
      if (view === 'account') renderSavedVideos();
    }
    document.querySelectorAll('[data-creator-view]').forEach(button => button.addEventListener('click', () => setCreatorView(button.dataset.creatorView)));
    document.querySelectorAll('[data-creator-go]').forEach(button => button.addEventListener('click', () => setCreatorView(button.dataset.creatorGo)));
    document.querySelector('[data-creator-message]')?.addEventListener('click', () => document.querySelector('.nav-item[data-tab="inbox"]').click());
    function renderCreatorContent() {
      const list = document.getElementById('creator-content-list');
      list.replaceChildren();
      if (!creatorData.content.length) {
        list.className = 'studio-empty';
        list.textContent = 'No drafts yet. Your saved demo drafts will appear here.';
        return;
      }
      list.className = 'studio-content-items';
      creatorData.content.forEach(item => {
        const row = document.createElement('article');
        row.className = 'studio-content-item';
        const detail = document.createElement('div');
        const title = document.createElement('strong');
        title.textContent = item.title;
        const meta = document.createElement('p');
        meta.textContent = [item.category || 'Uncategorized', item.fileName ? 'File selected: ' + item.fileName : 'No file selected', 'Private draft · review required'].join(' · ');
        detail.append(title, meta);
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'profile-secondary';
        remove.textContent = 'Delete draft';
        remove.addEventListener('click', () => {
          creatorData.content = creatorData.content.filter(entry => entry.id !== item.id);
          saveCreatorData('Draft deleted from this browser.');
        });
        row.append(detail, remove);
        list.append(row);
      });
    }
    function renderCreatorStudio() {
      const p = creatorData.profile;
      document.getElementById('creator-name').value = p.name;
      document.getElementById('creator-handle').value = p.handle;
      document.getElementById('creator-bio').value = p.bio;
      document.getElementById('creator-price').value = p.price;
      document.getElementById('creator-teaser').value = p.teaser;
      document.getElementById('creator-public-preview').checked = Boolean(p.publicPreview);
      document.getElementById('profile-tier-price').textContent = '$' + Number(p.price || 20).toFixed(0) + '/mo';
      document.getElementById('earnings-price').value = p.price;
      const releaseForm = document.getElementById('creator-release-options');
      Object.entries(creatorData.releaseOptions).forEach(([key, value]) => { if (releaseForm.elements.namedItem(key)) releaseForm.elements.namedItem(key).value = value; });
      document.getElementById('creator-benefits').value = creatorData.benefits || '';
      document.getElementById('creator-update-status').textContent = creatorData.updateDraft ? 'Update draft saved in this browser.' : '';
      document.getElementById('creator-notifications').checked = creatorData.settings.reminders;
      document.getElementById('creator-private-mode').checked = creatorData.settings.privateMode;
      document.getElementById('studio-home-content').textContent = creatorData.content.length;
      renderCreatorContent();
      updateCreatorEarnings();
    }
    function updateCreatorEarnings() {
      const price = Math.max(0, Number(document.getElementById('earnings-price').value) || 0);
      const subscribers = Math.max(0, Number(document.getElementById('earnings-subscribers').value) || 0);
      const gross = price * subscribers;
      const money = amount => new Intl.NumberFormat('en-US', { style:'currency', currency:'USD' }).format(amount);
      document.getElementById('earnings-gross').textContent = money(gross);
      document.getElementById('earnings-creator').textContent = money(gross * .8);
      document.getElementById('earnings-platform').textContent = money(gross * .2);
      document.getElementById('studio-home-fans').textContent = subscribers.toLocaleString();
      document.getElementById('studio-home-gross').textContent = money(gross);
      document.getElementById('studio-home-net').textContent = money(gross * .8);
    }
    document.getElementById('creator-profile-form').addEventListener('submit', event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const oldProfile = creatorData.profile;
      creatorData.profile = { name:String(form.get('name')).trim(), handle:String(form.get('handle')).trim().replace(/^@?/, '@'), bio:String(form.get('bio')).trim(), price:Math.max(1, Number(form.get('price')) || 20), teaser:String(form.get('teaser')).trim(), publicPreview:document.getElementById('creator-public-preview').checked, photoName:form.get('photo')?.name || oldProfile.photoName || '', bannerName:form.get('banner')?.name || oldProfile.bannerName || '' };
      saveCreatorData('Creator profile saved in this browser.');
    });
    document.getElementById('creator-content-form').addEventListener('submit', event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const file = form.get('file');
      creatorData.content.unshift({ id:Date.now() + Math.random().toString(16).slice(2), title:String(form.get('title')).trim(), description:String(form.get('description')).trim(), category:String(form.get('category')).trim(), fileName:file && file.name ? file.name : '', access:creatorData.releaseOptions.access, tags:creatorData.releaseOptions.tags, schedule:creatorData.releaseOptions.schedule, performers:creatorData.releaseOptions.performers, status:'private-draft', createdAt:new Date().toISOString() });
      event.currentTarget.reset();
      saveCreatorData('Private draft saved locally. No video file was uploaded.');
    });
    document.getElementById('creator-release-options').addEventListener('submit', event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      creatorData.releaseOptions = { tags:String(form.get('tags')).trim(), access:String(form.get('access')), performers:String(form.get('performers')).trim(), schedule:String(form.get('schedule')) };
      saveCreatorData('Release settings saved locally. Verification is still required.');
    });
    document.getElementById('earnings-price').addEventListener('input', updateCreatorEarnings);
    document.getElementById('earnings-subscribers').addEventListener('input', updateCreatorEarnings);
    document.getElementById('creator-benefits-form').addEventListener('submit', event => {
      event.preventDefault();
      creatorData.benefits = document.getElementById('creator-benefits').value.trim();
      saveCreatorData('Subscriber benefits saved in this browser.');
    });
    document.getElementById('creator-update-form').addEventListener('submit', event => {
      event.preventDefault();
      creatorData.updateDraft = new FormData(event.currentTarget).get('update').toString().trim();
      saveCreatorData('Community update saved as a local draft.');
    });
    document.getElementById('creator-settings-form').addEventListener('submit', event => {
      event.preventDefault();
      creatorData.settings = { reminders:document.getElementById('creator-notifications').checked, privateMode:document.getElementById('creator-private-mode').checked };
      saveCreatorData('Creator settings saved in this browser.');
    });
    document.querySelectorAll('[data-provider-action]').forEach(button => button.addEventListener('click', () => {
      const action = button.dataset.providerAction;
      const labels = { identity:'Secure ID and live selfie verification is not connected.', agreement:'Creator agreement will be available before onboarding opens.', performers:'Secure performer verification and consent records are not connected.', continue:'Complete provider verification and staff review before proceeding.', audience:'Messaging and fan safety controls require the creator backend.', safety:'Safety policy and moderation center are not connected.', report:'A monitored safety and takedown queue must be connected first.', appeal:'Appeals require a staff review system and are not sent from this demo.', notifications:'Notification settings are saved in the creator settings section.', 'delete-account':'Account deletion requests require the connected account service.', pricing:'Subscription tiers and promo codes require billing services.', tips:'Tips and paid messages require an approved payment provider.', ppv:'Pay-per-view offerings require billing and content entitlement services.', referrals:'Referral tools require attribution and fraud controls.' };
      showToast(labels[action] || 'This tool will be available when creator services are connected.');
    }));
    document.getElementById('creator-support-form').addEventListener('submit', event => {
      event.preventDefault();
      const requests = readStore('afterdark.creatorSupportRequests', []);
      const form = new FormData(event.currentTarget);
      requests.push({ topic:String(form.get('topic')), message:String(form.get('message')).trim(), createdAt:new Date().toISOString() });
      writeStore('afterdark.creatorSupportRequests', requests);
      event.currentTarget.reset();
      showToast('Support request saved in this browser only.');
    });
    document.getElementById('creator-clear-data').addEventListener('click', () => {
      creatorData = structuredClone(defaultCreatorData);
      try { localStorage.removeItem(creatorStoreKey); } catch { /* Keep reset usable when browser storage is blocked. */ }
      renderCreatorStudio();
      setCreatorView('home');
      showToast('Creator workspace data cleared.');
    });
    renderCreatorStudio();
    document.querySelectorAll('[data-profile-form]').forEach(form => {
      form.addEventListener('submit', event => {
        event.preventDefault();
        const state = form.dataset.profileForm;
        if (state === 'signin') showToast('Sign-in will work when account services are connected.');
        else if (state === 'signup') showToast('Account creation will be available when registration is connected.');
        else showToast('Support messaging will be available when the support inbox is connected.');
      });
    });
    document.querySelectorAll('[data-profile-action="subscription"]').forEach(button => {
      button.addEventListener('click', () => showToast('Subscription plans will appear when billing is connected.'));
    });
    document.querySelectorAll('[data-profile-action="upload"]').forEach(button => {
      button.addEventListener('click', () => document.querySelector('.nav-item[data-tab="upload"]').click());
    });
    const creatorApplyToggle = document.getElementById('creator-apply-toggle');
    const creatorApplication = document.getElementById('creator-application');
    creatorApplyToggle.addEventListener('click', () => {
      const expanded = creatorApplyToggle.getAttribute('aria-expanded') === 'true';
      creatorApplyToggle.setAttribute('aria-expanded', String(!expanded));
      creatorApplication.hidden = expanded;
      creatorApplyToggle.textContent = expanded ? 'Explore creator program' : 'Close creator program details';
      if (!expanded) creatorApplication.scrollIntoView({ behavior:'smooth', block:'nearest' });
    });
    // The Home feed actions are initialized per card so appended videos share the same behavior.
    const searchInput = document.getElementById('feed-search');
    const searchResults = document.getElementById('search-results');
    const resultsCount = document.getElementById('results-count');
    const previewModal = document.getElementById('preview-modal');
    const previewArt = document.getElementById('preview-art');
    const sortResults = document.getElementById('sort-results');
    const liveModal = document.getElementById('live-modal');
    liveModal.querySelector('.live-back span').textContent = String.fromCharCode(8592);
    const liveGrid = liveModal.querySelector('.live-experience-grid');
    liveGrid.innerHTML = `<div class="live-stage-column"><div class="live-room-art" id="live-room-art"><video class="live-local-video" id="live-local-video" autoplay playsinline muted hidden></video><span class="live-room-tag"><i></i> LIVE</span><span class="live-stage-viewers" id="live-stage-viewers">◉ 12.4K watching</span><span class="live-room-monogram" id="live-room-monogram">MS</span><div class="live-stage-creator"><span class="live-stage-avatar" id="live-stage-avatar">MS</span><span><strong id="live-stage-name">Mira Sol</strong><small id="live-stage-description">Good vibes only · Creator room</small></span><button class="follow-channel" id="follow-live" type="button" aria-pressed="false">Follow</button></div><div class="live-reaction-layer" id="live-reaction-layer" aria-hidden="true"></div><div class="live-room-tools"><button type="button" id="live-send-heart" aria-label="Send a heart">♥</button><button type="button" id="live-camera-toggle" aria-label="Start local camera preview">◉</button><button type="button" id="live-mic-toggle" aria-label="Toggle microphone" aria-pressed="false">♫</button></div><span class="live-stage-demo" id="live-stage-demo">Creator stream preview</span></div></div><aside class="live-chat-panel" id="live-chat-panel" aria-label="Live room chat and gifts"><header><div class="live-chat-title"><span class="live-stage-avatar" id="live-chat-avatar">MS</span><div><h2 id="live-modal-title">Mira Sol</h2><p><span id="live-chat-viewers">12.4K viewers</span> · Live chat</p></div></div><button class="live-room-menu" id="live-room-menu" type="button" aria-label="Room options">•••</button></header><div class="live-room-highlights"><span>💎 Top room</span><span>⭐ Popular</span><span>🔥 <b id="live-room-heat">12.5K</b></span></div><div class="live-chat-messages" id="live-chat-messages" aria-live="polite"><p><strong>Jules:</strong> Love this vibe ✨</p><p><strong>noor_k:</strong> Hey everyone ❤️</p><p><strong>mira_fan:</strong> The lighting is gorgeous</p></div><form class="live-chat-form" id="live-chat-form"><input id="live-chat-input" maxlength="160" autocomplete="off" placeholder="Say something…" aria-label="Write a chat message"><button type="submit" aria-label="Send message"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 16-8-5 16-3-6-8-2Z"></path><path d="m12 14 8-10"></path></svg></button></form><div class="live-gifts" aria-label="Choose a room gift"><button type="button" data-live-gift="Rose" data-gift-cost="1"><span>🌹</span><b>Rose</b><small>1 coin</small></button><button type="button" data-live-gift="Kiss" data-gift-cost="10"><span>💋</span><b>Kiss</b><small>10 coins</small></button><button type="button" data-live-gift="Crown" data-gift-cost="50"><span>👑</span><b>Crown</b><small>50 coins</small></button><button type="button" data-live-gift="Diamond" data-gift-cost="100"><span>💎</span><b>Diamond</b><small>100 coins</small></button><button type="button" data-live-gift="Gift box" data-gift-cost="200"><span>🎁</span><b>Gift</b><small>200 coins</small></button></div><button type="button" class="live-send-gift" id="live-send-gift">🎁 <span>Send a gift</span><small><span id="live-coin-count">500</span> coins</small></button><p class="live-chat-note">Room interactions are saved on this device · demo coins have no cash value</p></aside>`;
    liveGrid.querySelector('.live-room-highlights')?.remove();
    liveGrid.querySelector('.live-stage-viewers')?.remove();
    liveGrid.querySelector('.live-room-monogram')?.remove();
    liveGrid.querySelector('.live-room-tag').innerHTML = '<i></i> ROOM PREVIEW';
    document.getElementById('live-chat-messages').innerHTML = '<p class="room-welcome-message">Welcome in. Keep the conversation respectful.</p>';
    const liveStageDemo = document.getElementById('live-stage-demo');
    liveStageDemo.innerHTML = '<span class="live-preview-camera-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="13" height="12" rx="3"></rect><path d="m16 10 5-3v10l-5-3"></path></svg></span><span class="live-preview-copy"><strong>Start a private camera preview</strong><small>Only visible on this device. Public streaming is not connected.</small></span>';
    const liveCameraButton = document.getElementById('live-camera-toggle');
    liveCameraButton.textContent = 'Preview camera';
    liveCameraButton.setAttribute('aria-label', 'Start a private camera preview');
    liveStageDemo.append(document.createTextNode(' '), liveCameraButton);
    const liveRoomArt = document.getElementById('live-room-art');
    const liveRoomTools = liveGrid.querySelector('.live-room-tools');
    const liveFullscreenButton = document.createElement('button');
    liveFullscreenButton.id = 'live-fullscreen';
    liveFullscreenButton.type = 'button';
    liveFullscreenButton.textContent = '⛶';
    liveFullscreenButton.setAttribute('aria-label', 'Toggle full screen');
    liveRoomTools.append(liveFullscreenButton);
    const liveSwitchCameraButton = document.createElement('button');
    liveSwitchCameraButton.id = 'live-switch-camera';
    liveSwitchCameraButton.type = 'button';
    liveSwitchCameraButton.textContent = '?';
    liveSwitchCameraButton.setAttribute('aria-label', 'Switch camera');
    liveSwitchCameraButton.title = 'Switch camera';
    liveSwitchCameraButton.hidden = true;
    liveRoomTools.append(liveSwitchCameraButton);
    const liveRoomMenu = document.getElementById('live-room-menu');
    const liveRoomOptions = document.createElement('div');
    liveRoomOptions.className = 'live-room-options';
    liveRoomOptions.id = 'live-room-options';
    liveRoomOptions.hidden = true;
    liveRoomOptions.innerHTML = '<button type="button" data-room-option="mute">Mute chat</button><button type="button" data-room-option="copy">Copy room link</button><button type="button" data-room-option="report">Report room</button><form class="live-report-form" hidden><label for="live-report-reason">Why are you reporting this room?</label><select id="live-report-reason" required><option value="">Choose a reason</option><option>Non-consensual content</option><option>Underage concern</option><option>Harassment or threats</option><option>Other safety concern</option></select><button type="submit">Save report</button></form>';
    liveGrid.querySelector('.live-chat-panel > header').append(liveRoomOptions);
    liveRoomMenu.setAttribute('aria-expanded', 'false');
    liveRoomMenu.setAttribute('aria-controls', liveRoomOptions.id);
    const followLiveButton = document.getElementById('follow-live');
    const followedLiveRooms = new Set(readStore('afterdark.followedLiveRooms', []));
    let activePreviewItem = null;
    let previewTrigger = null;
    let activeLiveCard = null;
    let liveChatMuted = false;
    function updateLiveFollowButton() {
      const following = activeLiveCard && followedLiveRooms.has(activeLiveCard.dataset.liveId);
      followLiveButton.textContent = following ? 'Following' : 'Follow';
      followLiveButton.setAttribute('aria-pressed', String(Boolean(following)));
    }
    function openLivePreview(card) {
      if (activeLiveCard && activeLiveCard !== card) stopLocalLivePreview();
      activeLiveCard = card;
      document.body.classList.add('live-room-open');
      const roomStatus = liveModal.querySelector('.live-topbar-status');
      roomStatus.lastChild.textContent = ' ROOM PREVIEW';
      roomStatus.classList.add('is-active');
      document.getElementById('live-modal-title').textContent = card.dataset.liveName;
      liveRoomArt.dataset.style = card.dataset.liveStyle;
      document.getElementById('live-stage-name').textContent = card.dataset.liveName;
      document.getElementById('live-stage-avatar').textContent = card.dataset.liveInitials;
      document.getElementById('live-chat-avatar').textContent = card.dataset.liveInitials;
      document.getElementById('live-stage-description').textContent = (card.querySelector('.live-card-kind')?.textContent || 'Creator room') + ' · Creator room';
      document.getElementById('live-chat-viewers').textContent = 'Local room';
      const roomTaglines = { 'mira-sol':'Good vibes only', 'jules-lane':"Let’s chill", 'studio-opal':'Dance with me', 'noor-k':'Talk time' };
      document.getElementById('live-stage-description').textContent = roomTaglines[card.dataset.liveId] || 'Join the conversation';
      const chatMessages = document.getElementById('live-chat-messages');
      chatMessages.replaceChildren();
      const welcome = document.createElement('p');
      welcome.className = 'room-welcome-message';
      welcome.textContent = 'Welcome in. Keep the conversation respectful.';
      chatMessages.append(welcome);
      const savedChat = readStore('afterdark.liveChat.' + card.dataset.liveId, []);
      savedChat.forEach(text => {
        const message = document.createElement('p');
        message.className = 'live-own-message';
        const sender = document.createElement('strong');
        sender.textContent = 'You: ';
        message.append(sender, document.createTextNode(text));
        chatMessages.append(message);
      });
      liveModal.hidden = false;
      liveRoomOptions.hidden = true;
      liveChatMuted = false;
      document.getElementById('live-chat-input').disabled = false;
      document.querySelector('#live-chat-form button').disabled = false;
      liveGrid.querySelector('[data-room-option="mute"]').textContent = 'Mute chat';
      selectedLiveGift = null;
      document.querySelectorAll('[data-live-gift]').forEach(gift => gift.classList.remove('selected'));
      document.getElementById('live-send-gift').querySelector('span').textContent = 'Send a gift';
      document.getElementById('live-room-menu').setAttribute('aria-expanded', 'false');
      document.getElementById('live-close').focus();
      updateLiveFollowButton();
    }
    function closeLivePreview() {
      stopLocalLivePreview();
      liveModal.hidden = true;
      document.body.classList.remove('live-room-open');
      const roomStatus = liveModal.querySelector('.live-topbar-status');
      roomStatus.lastChild.textContent = ' ROOM PREVIEW';
      roomStatus.classList.remove('is-active');
      if (activeLiveCard) activeLiveCard.focus();
      activeLiveCard = null;
      if (location.hash.startsWith('#live=')) history.replaceState(null, '', location.pathname + location.search);
    }
    document.querySelectorAll('.live-card').forEach(card => card.addEventListener('click', () => openLivePreview(card)));
    document.getElementById('join-live').addEventListener('click', () => {
      const firstLiveCard = document.querySelector('.live-card');
      if (firstLiveCard) openLivePreview(firstLiveCard);
    });
    document.querySelectorAll('[data-close-live]').forEach(button => button.addEventListener('click', closeLivePreview));
    function openLiveFromHash() {
      if (!location.hash.startsWith('#live=')) return false;
      let id = '';
      try { id = decodeURIComponent(location.hash.slice(6)); } catch { return false; }
      const card = Array.from(document.querySelectorAll('.live-card')).find(item => item.dataset.liveId === id);
      if (!card) return false;
      document.querySelector('.nav-item[data-tab="search"]').click();
      openLivePreview(card);
      return true;
    }
    if (location.hash.startsWith('#live=')) {
      if (gate.hidden) setTimeout(openLiveFromHash, 0);
      else document.getElementById('enter').addEventListener('click', openLiveFromHash, { once:true });
    }
    window.addEventListener('hashchange', () => {
      if (location.hash.startsWith('#live=')) openLiveFromHash();
      else if (!liveModal.hidden) closeLivePreview();
    });
    followLiveButton.addEventListener('click', () => {
      if (!activeLiveCard) return;
      const id = activeLiveCard.dataset.liveId;
      if (followedLiveRooms.has(id)) followedLiveRooms.delete(id);
      else followedLiveRooms.add(id);
      writeStore('afterdark.followedLiveRooms', Array.from(followedLiveRooms));
      updateLiveFollowButton();
      showToast(followedLiveRooms.has(id) ? 'You’re following ' + activeLiveCard.dataset.liveName : 'Unfollowed creator');
    });
    let selectedLiveGift = null;
    let liveCoins = Number(readStore('afterdark.liveCoins', 500)) || 0;
    let localLiveStream = null;
    let livePreviewRequest = 0;
    const liveCoinCount = document.getElementById('live-coin-count');
    liveCoinCount.textContent = String(liveCoins);
    document.querySelectorAll('[data-live-gift]').forEach(gift => gift.addEventListener('click', () => {
      document.querySelectorAll('[data-live-gift]').forEach(item => item.classList.remove('selected'));
      gift.classList.add('selected');
      selectedLiveGift = gift;
      document.getElementById('live-send-gift').querySelector('span').textContent = 'Send ' + gift.dataset.liveGift;
    }));
    document.getElementById('live-send-gift').addEventListener('click', () => {
      if (!selectedLiveGift) { showToast('Choose a gift first.'); return; }
      const cost = Number(selectedLiveGift.dataset.giftCost);
      if (liveCoins < cost) { showToast('You need more demo coins for that gift.'); return; }
      liveCoins -= cost;
      writeStore('afterdark.liveCoins', liveCoins);
      liveCoinCount.textContent = String(liveCoins);
      const giftName = selectedLiveGift.dataset.liveGift;
      const row = document.createElement('p');
      row.className = 'live-gift-message';
      row.textContent = 'You sent ' + giftName + ' to ' + (activeLiveCard?.dataset.liveName || 'the creator') + '!';
      document.getElementById('live-chat-messages').append(row);
      document.getElementById('live-chat-messages').scrollTop = Number.MAX_SAFE_INTEGER;
      const burst = document.createElement('span');
      burst.className = 'live-gift-burst';
      burst.textContent = selectedLiveGift.querySelector('span').textContent;
      document.getElementById('live-reaction-layer').append(burst);
      setTimeout(() => burst.remove(), 1800);
      showToast(giftName + ' sent');
    });
    function sendLiveHeart() {
      const layer = document.getElementById('live-reaction-layer');
      const heart = document.createElement('span');
      heart.className = 'live-reaction-heart';
      heart.textContent = Math.random() > .5 ? '♥' : '💋';
      heart.style.left = (18 + Math.random() * 64) + '%';
      layer.append(heart);
      setTimeout(() => heart.remove(), 1500);
    }
    document.getElementById('live-send-heart').addEventListener('click', sendLiveHeart);
    document.getElementById('live-room-art').addEventListener('dblclick', sendLiveHeart);
    let lastLiveTap = 0;
    liveRoomArt.addEventListener('pointerup', event => {
      if (event.pointerType !== 'touch' || event.target.closest('button')) return;
      const now = performance.now();
      if (now - lastLiveTap < 420) { sendLiveHeart(); lastLiveTap = 0; }
      else lastLiveTap = now;
    });
    liveFullscreenButton.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await liveRoomArt.requestFullscreen();
      } catch { showToast('Full screen is unavailable in this browser.'); }
    });
    liveRoomMenu.addEventListener('click', () => {
      liveRoomOptions.hidden = !liveRoomOptions.hidden;
      liveRoomMenu.setAttribute('aria-expanded', String(!liveRoomOptions.hidden));
    });
    liveRoomOptions.addEventListener('click', async event => {
      const button = event.target.closest('[data-room-option]');
      if (!button) return;
      if (button.dataset.roomOption === 'mute') {
        liveChatMuted = !liveChatMuted;
        document.getElementById('live-chat-input').disabled = liveChatMuted;
        document.querySelector('#live-chat-form button').disabled = liveChatMuted;
        button.textContent = liveChatMuted ? 'Unmute chat' : 'Mute chat';
        showToast(liveChatMuted ? 'Chat muted on this device' : 'Chat unmuted');
      } else if (button.dataset.roomOption === 'copy') {
        try {
          await navigator.clipboard.writeText(location.href.split('#')[0] + '#live=' + encodeURIComponent(activeLiveCard?.dataset.liveId || ''));
          showToast('Room link copied');
        } catch { showToast('Clipboard access is unavailable in this browser.'); }
      } else if (button.dataset.roomOption === 'report') {
        liveRoomOptions.querySelector('.live-report-form').hidden = false;
      }
    });
    liveRoomOptions.querySelector('.live-report-form').addEventListener('submit', event => {
      event.preventDefault();
      const reason = liveRoomOptions.querySelector('#live-report-reason').value;
      if (!reason || !activeLiveCard) return;
      const reports = readStore('afterdark.liveRoomReports', []);
      reports.push({ room:activeLiveCard.dataset.liveId, reason, createdAt:new Date().toISOString() });
      const reportStored = writeStore('afterdark.liveRoomReports', reports.slice(-50));
      event.currentTarget.reset();
      event.currentTarget.hidden = true;
      liveRoomOptions.hidden = true;
      showToast(reportStored ? 'Report saved on this device; it has not been sent to a review team.' : 'This browser could not save the report.');
    });
    async function stopLocalLivePreview() {
      livePreviewRequest += 1;
      if (localLiveStream) localLiveStream.getTracks().forEach(track => track.stop());
      localLiveStream = null;
      const video = document.getElementById('live-local-video');
      video.srcObject = null;
      video.hidden = true;
      document.getElementById('live-stage-demo').hidden = false;
      const cameraButton = document.getElementById('live-camera-toggle');
      if (cameraButton) { cameraButton.disabled = false; cameraButton.classList.remove('active'); cameraButton.textContent = 'Preview camera'; cameraButton.setAttribute('aria-label', 'Start local camera preview'); }
      const micButton = document.getElementById('live-mic-toggle');
      if (micButton) { micButton.classList.remove('active'); micButton.setAttribute('aria-pressed', 'false'); }
      const switchCameraButton = document.getElementById('live-switch-camera');
      if (switchCameraButton) { switchCameraButton.hidden = true; switchCameraButton.disabled = false; }
      if (cameraButton) {
        cameraButton.textContent = 'Preview camera';
        cameraButton.setAttribute('aria-label', 'Start a private camera preview');
        document.getElementById('live-stage-demo').append(document.createTextNode(' '), cameraButton);
      }
      liveRoomArt.classList.remove('local-preview');
      const roomStatus = liveModal.querySelector('.live-topbar-status');
      roomStatus.lastChild.textContent = ' ROOM PREVIEW';
    }
    document.getElementById('live-camera-toggle').addEventListener('click', async () => {
      if (localLiveStream) { stopLocalLivePreview(); showToast('Local camera preview stopped.'); return; }
      if (!navigator.mediaDevices?.getUserMedia) { showToast('Camera preview needs HTTPS or localhost and browser permission.'); return; }
      const requestId = ++livePreviewRequest;
      const button = document.getElementById('live-camera-toggle');
      button.disabled = true;
      button.textContent = 'Requesting camera…';
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video:true, audio:false });
        if (requestId !== livePreviewRequest || liveModal.hidden) { stream.getTracks().forEach(track => track.stop()); return; }
        localLiveStream = stream;
        const ownedStream = localLiveStream;
        ownedStream.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
          if (localLiveStream !== ownedStream) return;
          stopLocalLivePreview();
          showToast('Camera disconnected; private preview stopped.');
        }, { once:true }));
        const video = document.getElementById('live-local-video');
        video.srcObject = localLiveStream;
        video.hidden = false;
        document.getElementById('live-stage-demo').hidden = true;
        button.disabled = false; button.classList.add('active'); button.textContent = 'Stop preview'; button.setAttribute('aria-label', 'Stop local camera preview');
        document.querySelector('.live-room-tools').append(button);
        liveRoomArt.classList.add('local-preview');
        document.getElementById('live-switch-camera').hidden = false;
        const roomStatus = liveModal.querySelector('.live-topbar-status');
        roomStatus.lastChild.textContent = ' PRIVATE PREVIEW';
        showToast('Private camera preview started. It is visible only on this device.');
      } catch {
        if (requestId === livePreviewRequest) {
          button.disabled = false;
          button.textContent = 'Preview camera';
          button.setAttribute('aria-label', 'Start a private camera preview');
          showToast('Camera access was not granted. Check browser permissions.');
        }
      }
    });
    document.getElementById('live-switch-camera').addEventListener('click', async event => {
      const button = event.currentTarget;
      const previousStream = localLiveStream;
      if (!previousStream) { showToast('Start your private camera preview first.'); return; }
      button.disabled = true;
      try {
        const cameras = (await navigator.mediaDevices.enumerateDevices()).filter(device => device.kind === 'videoinput');
        const activeDeviceId = previousStream.getVideoTracks()[0]?.getSettings?.().deviceId;
        const activeIndex = cameras.findIndex(device => device.deviceId === activeDeviceId);
        if (cameras.length < 2) { showToast('Only one camera is available on this device.'); return; }
        const nextCamera = cameras[(activeIndex + 1 + cameras.length) % cameras.length];
        const nextStream = await navigator.mediaDevices.getUserMedia({ video:{ deviceId:{ exact:nextCamera.deviceId } }, audio:false });
        if (localLiveStream !== previousStream || liveModal.hidden) { nextStream.getTracks().forEach(track => track.stop()); return; }
        previousStream.getAudioTracks().forEach(track => nextStream.addTrack(track));
        const oldVideoTracks = previousStream.getVideoTracks();
        localLiveStream = nextStream;
        document.getElementById('live-local-video').srcObject = nextStream;
        nextStream.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
          if (localLiveStream !== nextStream) return;
          stopLocalLivePreview();
          showToast('Camera disconnected; private preview stopped.');
        }, { once:true }));
        oldVideoTracks.forEach(track => track.stop());
        showToast('Camera switched. Your preview is still private to this device.');
      } catch {
        if (localLiveStream === previousStream && !liveModal.hidden) showToast('Could not switch cameras. Check camera permissions.');
      } finally { button.disabled = false; }
    });
    document.getElementById('live-mic-toggle').addEventListener('click', async event => {
      const button = event.currentTarget;
      const on = button.getAttribute('aria-pressed') !== 'true';
      if (!localLiveStream) { showToast('Start your local camera preview before enabling the mic.'); return; }
      const ownedStream = localLiveStream;
      let audioTracks = localLiveStream.getAudioTracks();
      if (on && audioTracks.length === 0) {
        button.disabled = true;
        try {
          const audioStream = await navigator.mediaDevices.getUserMedia({ audio:true });
          if (localLiveStream !== ownedStream || liveModal.hidden) { audioStream.getTracks().forEach(track => track.stop()); return; }
          audioTracks = audioStream.getAudioTracks();
          audioTracks.forEach(track => {
            localLiveStream.addTrack(track);
            track.addEventListener('ended', () => {
              button.setAttribute('aria-pressed', 'false');
              button.classList.remove('active');
              showToast('Microphone disconnected.');
            }, { once:true });
          });
        } catch {
          if (localLiveStream === ownedStream && !liveModal.hidden) showToast('Microphone access was not granted. Check browser permissions.');
          return;
        }
        finally { button.disabled = false; }
      }
      button.setAttribute('aria-pressed', String(on));
      button.classList.toggle('active', on);
      audioTracks.forEach(track => { track.enabled = on; });
      showToast(on ? 'Microphone enabled for your private preview only.' : 'Microphone muted');
    });
    document.getElementById('live-chat-form').addEventListener('submit', event => {
      event.preventDefault();
      const input = document.getElementById('live-chat-input');
      const message = input.value.trim();
      if (!message) return;
      if (liveChatMuted) { showToast('Unmute chat before sending a message.'); return; }
      const row = document.createElement('p');
      row.className = 'live-own-message';
      const name = document.createElement('strong');
      name.textContent = 'You: ';
      row.append(name, document.createTextNode(message));
      const messages = document.getElementById('live-chat-messages');
      messages.append(row);
      messages.scrollTop = messages.scrollHeight;
      const roomKey = 'afterdark.liveChat.' + (activeLiveCard?.dataset.liveId || 'sample-room');
      const savedChat = readStore(roomKey, []);
      savedChat.push(message);
      writeStore(roomKey, savedChat.slice(-100));
      input.value = '';
      input.focus();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Tab' && !liveModal.hidden) {
        const focusable = Array.from(liveModal.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')).filter(el => !el.closest('[hidden]') && el.getClientRects().length);
        if (focusable.length) { const first=focusable[0], last=focusable[focusable.length-1]; if (event.shiftKey && (document.activeElement===first || !liveModal.contains(document.activeElement))) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && document.activeElement===last) { event.preventDefault(); first.focus(); } }
      }
      if (event.key === 'Escape' && !liveModal.hidden) {
        if (!liveRoomOptions.hidden) { liveRoomOptions.hidden = true; liveRoomMenu.setAttribute('aria-expanded', 'false'); }
        else closeLivePreview();
      }
    });
    function updatePreviewControls() {
      if (!activePreviewItem) return;
      const videoId = activePreviewItem.id;
      document.getElementById('preview-like').textContent = likedVideos.has(videoId) ? 'Liked' : 'Like';
      document.getElementById('preview-save').textContent = savedVideos.has(videoId) ? 'Download again' : 'Download';
    }
    function renderSimilarPreviews(currentItem) {
      const list = document.getElementById('preview-related-list');
      const items = Array.from(document.querySelectorAll('.feed-item')).filter(item => item !== currentItem);
      items.sort((a, b) => Number(b.dataset.category === currentItem.dataset.category) - Number(a.dataset.category === currentItem.dataset.category));
      list.replaceChildren();
      items.slice(0, 8).forEach(item => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'preview-related-card';
        button.setAttribute('aria-label', 'Play next: ' + item.querySelector('.feed-copy h3').textContent);
        const art = document.createElement('span');
        art.className = 'preview-related-art';
        art.dataset.category = item.dataset.category;
        const copy = document.createElement('span');
        copy.className = 'preview-related-copy';
        const title = document.createElement('strong');
        title.textContent = item.querySelector('.feed-copy h3').textContent;
        const meta = document.createElement('small');
        meta.textContent = item.dataset.category + ' · ' + formatViewCount(Number(item.dataset.views)) + ' views';
        copy.append(title, meta);
        button.append(art, copy);
        button.addEventListener('click', () => openPreview(item, previewTrigger));
        list.append(button);
      });
    }
    const previewQuality = document.getElementById('preview-quality');
    const previewSpeed = document.getElementById('preview-speed');
    previewQuality.value = readStore('afterdark.previewQuality', 'auto');
    previewSpeed.value = readStore('afterdark.previewSpeed', '1');
    previewQuality.addEventListener('change', () => writeStore('afterdark.previewQuality', previewQuality.value));
    previewSpeed.addEventListener('change', () => writeStore('afterdark.previewSpeed', previewSpeed.value));
    function openPreview(item, trigger) {
      activePreviewItem = item;
      previewTrigger = trigger;
      document.getElementById('preview-category').textContent = item.dataset.category;
      document.getElementById('preview-title').textContent = item.querySelector('.feed-copy h3').textContent;
      document.getElementById('preview-description').textContent = item.querySelector('.feed-copy p').textContent;
      document.getElementById('preview-metrics').textContent = formatViewCount(Number(item.dataset.views)) + ' views · ' + item.dataset.durationMinutes + ' min';
      previewArt.dataset.category = item.dataset.category;
      renderSimilarPreviews(item);
      previewModal.hidden = false;
      document.getElementById('preview-close').focus();
      updatePreviewControls();
    }
    function closePreview() {
      previewModal.hidden = true;
      activePreviewItem = null;
      if (previewTrigger) previewTrigger.focus();
    }
    document.querySelectorAll('[data-close-preview]').forEach(button => button.addEventListener('click', closePreview));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !liveModal.hidden) closeLivePreview();
      if (event.key === 'Escape' && !previewModal.hidden) closePreview();
    });
    document.getElementById('preview-like').addEventListener('click', () => {
      activePreviewItem?.querySelector('.feed-action.like')?.click();
      updatePreviewControls();
    });
    document.getElementById('preview-save').addEventListener('click', () => {
      activePreviewItem?.querySelector('.save-video')?.click();
      updatePreviewControls();
    });
    document.getElementById('preview-open-feed').addEventListener('click', () => {
      const item = activePreviewItem;
      if (!item) return;
      closePreview();
      document.querySelector('.nav-item[data-tab="home"]').click();
      item.scrollIntoView({ behavior:'smooth', block:'start' });
    });
    document.getElementById('preview-comments').addEventListener('click', () => {
      const item = activePreviewItem;
      if (!item) return;
      closePreview();
      document.querySelector('.nav-item[data-tab="home"]').click();
      item.scrollIntoView({ behavior:'smooth', block:'start' });
      item.querySelector('.open-comments')?.click();
    });
    let selectedFilter = 'all';
    let selectedSort = 'recommended';
    let activeGenre = '';
    const videoCarousel = document.getElementById('video-carousel');
    const videoCarouselEmpty = document.getElementById('video-carousel-empty');
    function renderFeaturedCarousel(items) {
      videoCarousel.replaceChildren();
      videoCarouselEmpty.hidden = items.length > 0;
      if (!items.length) {
        videoCarouselEmpty.textContent = activeGenre
          ? `No approved preview cards are connected for ${activeGenre} yet.`
          : 'No matching video previews found.';
        return;
      }
      items.forEach(item => {
        const card = document.createElement('button');
        card.className = 'video-preview-card';
        card.type = 'button';
        card.setAttribute('aria-label', 'Open preview: ' + item.querySelector('.feed-copy h3').textContent);
        const art = document.createElement('span');
        art.className = 'video-preview-art';
        art.dataset.category = item.dataset.category;
        const category = document.createElement('span');
        category.className = 'video-preview-category';
        category.textContent = item.dataset.category;
        const play = document.createElement('span');
        play.className = 'video-preview-play';
        play.setAttribute('aria-hidden', 'true');
        play.innerHTML = '<svg viewBox="0 0 24 24"><path d="m9 6 10 6-10 6z"></path></svg>';
        art.append(category, play);
        const copy = document.createElement('span');
        copy.className = 'video-preview-copy';
        const title = document.createElement('strong');
        title.textContent = item.querySelector('.feed-copy h3').textContent;
        const metrics = document.createElement('span');
        metrics.className = 'video-preview-metrics';
        const views = document.createElement('span');
        views.textContent = formatViewCount(Number(item.dataset.views)) + ' views';
        const duration = document.createElement('span');
        duration.textContent = item.dataset.durationMinutes + ' min';
        metrics.append(views, duration);
        copy.append(title, metrics);
        card.append(art, copy);
        card.addEventListener('click', () => openPreview(item, card));
        videoCarousel.append(card);
      });
    }
    function renderSearchResults() {
      const query = searchInput.value.trim().toLowerCase();
      const matches = Array.from(document.querySelectorAll('.feed-item')).filter(item => {
        const searchable = (item.querySelector('.feed-copy').textContent + ' ' + item.dataset.category).toLowerCase();
        const categoryMatch = selectedFilter === 'all' || (selectedFilter === 'saved' ? savedVideos.has(item.id) : item.dataset.category === selectedFilter);
        return (!query || searchable.includes(query)) && categoryMatch;
      });
      if (selectedSort === 'az') matches.sort((a, b) => a.querySelector('.feed-copy h3').textContent.localeCompare(b.querySelector('.feed-copy h3').textContent));
      if (selectedSort === 'za') matches.sort((a, b) => b.querySelector('.feed-copy h3').textContent.localeCompare(a.querySelector('.feed-copy h3').textContent));
      renderFeaturedCarousel(matches);
      resultsCount.textContent = matches.length + ' preview result' + (matches.length === 1 ? '' : 's');
      searchResults.replaceChildren();
      if (!matches.length) {
        const empty = document.createElement('p');
        empty.className = 'search-empty';
        empty.textContent = activeGenre
          ? `No approved preview listings are connected for ${activeGenre} yet.`
          : 'No matching previews found.';
        searchResults.append(empty);
        return;
      }
      matches.forEach(item => {
        const result = document.createElement('article');
        result.className = 'search-result';
        const openButton = document.createElement('button');
        openButton.className = 'search-open';
        openButton.type = 'button';
        openButton.setAttribute('aria-label', 'Quick preview: ' + item.querySelector('.feed-copy h3').textContent);
        const art = document.createElement('span');
        art.className = 'search-art';
        art.dataset.category = item.dataset.category;
        const badge = document.createElement('span');
        badge.textContent = 'QUICK PREVIEW';
        art.append(badge);
        const copy = document.createElement('span');
        copy.className = 'search-card-copy';
        const title = document.createElement('strong');
        title.textContent = item.querySelector('.feed-copy h3').textContent;
        const details = document.createElement('small');
        details.textContent = item.dataset.category + ' ? ' + item.querySelector('.feed-copy p').textContent;
        const metrics = document.createElement('span');
        metrics.className = 'search-card-metrics';
        const views = document.createElement('span');
        views.textContent = formatViewCount(Number(item.dataset.views)) + ' views';
        const duration = document.createElement('span');
        duration.textContent = item.dataset.durationMinutes + ' min';
        metrics.append(views, duration);
        copy.append(title, details, metrics);
        openButton.append(art, copy);
        openButton.addEventListener('click', () => openPreview(item, openButton));

        const actions = document.createElement('div');
        actions.className = 'search-card-actions';
        const likeButton = document.createElement('button');
        likeButton.className = 'search-card-action';
        likeButton.type = 'button';
        likeButton.innerHTML = '<span class="card-action-icon" aria-hidden="true">&#8962;</span><span>Like</span>';
        const saveButton = document.createElement('button');
        saveButton.className = 'search-card-action';
        saveButton.type = 'button';
        saveButton.innerHTML = '<img class="download-action-icon" src="./download icon.jpeg" alt="" aria-hidden="true"><span>Download</span>';
        const syncActions = () => {
          const liked = item.querySelector('.feed-action.like').dataset.liked === 'true';
          const saved = item.querySelector('.save-video').dataset.saved === 'true';
          likeButton.classList.toggle('active', liked);
          saveButton.classList.toggle('active', saved);
          likeButton.lastElementChild.textContent = liked ? 'Liked' : 'Like';
          saveButton.lastElementChild.textContent = saved ? 'Downloaded' : 'Download';
          likeButton.setAttribute('aria-pressed', String(liked));
          saveButton.setAttribute('aria-pressed', String(saved));
        };
        likeButton.addEventListener('click', () => {
          item.querySelector('.feed-action.like').click();
          syncActions();
        });
        saveButton.addEventListener('click', () => {
          item.querySelector('.save-video').click();
          syncActions();
          if (selectedFilter === 'saved' && !savedVideos.has(item.id)) renderSearchResults();
        });
        syncActions();
        actions.append(likeButton, saveButton);
        result.append(openButton, actions);
        searchResults.append(result);
      });
    }
    sortResults.addEventListener('change', () => {
      selectedSort = sortResults.value;
      renderSearchResults();
    });
    document.querySelectorAll('.view-button').forEach(button => {
      button.addEventListener('click', () => {
        const compact = button.dataset.view === 'compact';
        searchResults.classList.toggle('compact-view', compact);
        document.querySelectorAll('.view-button').forEach(view => {
          const active = view === button;
          view.classList.toggle('active', active);
          view.setAttribute('aria-pressed', String(active));
        });
      });
    });
    const channelAbout = document.getElementById('channel-about');
    document.querySelectorAll('.channel-tab').forEach(button => {
      button.addEventListener('click', () => {
        const tab = button.dataset.channelTab;
        document.querySelectorAll('.channel-tab').forEach(item => {
          const active = item === button;
          item.classList.toggle('active', active);
          item.setAttribute('aria-pressed', String(active));
        });
        channelAbout.hidden = tab !== 'about';
        if (tab === 'about') return;
        selectedFilter = tab === 'collections' ? 'Curated scenes' : 'all';
        searchInput.value = '';
        document.querySelectorAll('.topic-chip').forEach(chip => chip.classList.toggle('active', chip.dataset.filter === selectedFilter));
        renderSearchResults();
        document.querySelector('.nav-item[data-tab="search"]').click();
      });
    });
    searchInput.addEventListener('input', () => {
      activeGenre = '';
      document.querySelectorAll('.genre-card').forEach(card => card.setAttribute('aria-pressed', 'false'));
      renderSearchResults();
    });
    const featuredVideosPanel = document.querySelector('.featured-videos-panel');
    const previewAutoplayButton = document.getElementById('preview-autoplay');
    let genrePageActive = false;
    let previewCarouselInView = false;
    let previewHovering = false;
    let previewFocusWithin = false;
    let previewAutoplayEnabled = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let previewAutoplayTimer;
    function updatePreviewCarouselAutoplay() {
      clearInterval(previewAutoplayTimer);
      previewAutoplayButton.textContent = previewAutoplayEnabled ? 'Pause' : 'Play';
      previewAutoplayButton.setAttribute('aria-label', previewAutoplayEnabled ? 'Pause automatic video sliding' : 'Start automatic video sliding');
      previewAutoplayButton.setAttribute('aria-pressed', String(previewAutoplayEnabled));
      if (!previewAutoplayEnabled || !genrePageActive || !previewCarouselInView || document.hidden || !previewModal.hidden || previewHovering || previewFocusWithin) return;
      previewAutoplayTimer = setInterval(() => {
        const firstCard = videoCarousel.querySelector('.video-preview-card');
        if (!firstCard) return;
        const maxScroll = videoCarousel.scrollWidth - videoCarousel.clientWidth;
        if (maxScroll <= 2) return;
        if (videoCarousel.scrollLeft >= maxScroll - 4) videoCarousel.scrollTo({ left:0, behavior:'smooth' });
        else {
          const gap = parseFloat(getComputedStyle(videoCarousel).columnGap) || 0;
          videoCarousel.scrollBy({ left:firstCard.getBoundingClientRect().width + gap, behavior:'smooth' });
        }
      }, 3600);
    }
    function setGenrePageActive(active) {
      genrePageActive = active;
      requestAnimationFrame(() => {
        updatePreviewCarouselAutoplay();
      });
    }
    previewAutoplayButton.addEventListener('click', () => {
      previewAutoplayEnabled = !previewAutoplayEnabled;
      updatePreviewCarouselAutoplay();
    });
    featuredVideosPanel.addEventListener('pointerenter', () => { previewHovering = true; updatePreviewCarouselAutoplay(); });
    featuredVideosPanel.addEventListener('pointerleave', () => { previewHovering = false; updatePreviewCarouselAutoplay(); });
    featuredVideosPanel.addEventListener('focusin', () => { previewFocusWithin = true; updatePreviewCarouselAutoplay(); });
    featuredVideosPanel.addEventListener('focusout', () => {
      setTimeout(() => {
        previewFocusWithin = featuredVideosPanel.contains(document.activeElement);
        updatePreviewCarouselAutoplay();
      }, 0);
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        previewCarouselInView = entries[0].isIntersecting;
        updatePreviewCarouselAutoplay();
      }, { threshold:.15 }).observe(featuredVideosPanel);
    }
    document.addEventListener('visibilitychange', updatePreviewCarouselAutoplay);
    updatePreviewCarouselAutoplay();
    document.querySelectorAll('.genre-card').forEach(button => {
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => {
        activeGenre = button.querySelector('.genre-name').textContent;
        searchInput.value = button.dataset.searchTerm;
        selectedFilter = 'all';
        document.querySelectorAll('.topic-chip').forEach(chip => chip.classList.toggle('active', chip.dataset.filter === 'all'));
        document.querySelectorAll('.genre-card').forEach(card => card.setAttribute('aria-pressed', String(card === button)));
        renderSearchResults();
        document.getElementById('featured-preview-heading').scrollIntoView({ behavior:'smooth', block:'start' });
      });
    });
    document.querySelectorAll('.topic-chip').forEach(button => {
      button.addEventListener('click', () => {
        activeGenre = '';
        document.querySelectorAll('.genre-card').forEach(card => card.setAttribute('aria-pressed', 'false'));
        selectedFilter = button.dataset.filter;
        document.querySelectorAll('.topic-chip').forEach(chip => chip.classList.toggle('active', chip === button));
        renderSearchResults();
      });
    });
    renderSearchResults();
    document.getElementById('crave-surprise').addEventListener('click', () => {
      const options = searchResults.querySelectorAll('.search-open');
      if (!options.length) {
        document.querySelector('.results-heading').scrollIntoView({ behavior:'smooth', block:'start' });
        return;
      }
      const choice = options[Math.floor(Math.random() * options.length)];
      choice.scrollIntoView({ behavior:'smooth', block:'center' });
      choice.click();
    });

    // Nudes stories are private to this browser and expire after 24 hours.
    const nudesCameraModal = document.getElementById('nudes-camera-modal');
    const nudesCameraVideo = document.getElementById('nudes-camera-video');
    const nudesCameraCapture = document.getElementById('nudes-camera-capture');
    const nudesCameraStatus = document.getElementById('nudes-camera-status');
    const nudesCameraControls = document.getElementById('nudes-camera-controls');
    const nudesCameraReview = document.getElementById('nudes-camera-review');
    const nudesStoryViewer = document.getElementById('nudes-story-viewer');
    const nudesViewerContent = document.getElementById('nudes-viewer-content');
    const nudesViewerCopy = document.getElementById('nudes-viewer-copy');
    const nudesViewerProgress = document.querySelector('.nudes-viewer-progress i');
    let nudesCameraStream = null;
    let nudesCameraRequest = 0;
    let nudesFacingMode = 'user';
    let capturedSnap = '';
    let ownStorySnaps = [];
    let ownStoriesReady = Promise.resolve([]);
    let activeStorySnaps = [];
    let activeStoryIndex = 0;
    let storyTimer;
    let storyExpiryTimer;
    const followedStoryHandles = new Set(readStore('afterdark.nudesFollowing', []));
    const sampleStories = {
      mira: { name:'Mira Sol', handle:'@mira.sol', copy:'A little glimpse into a slower evening.', background:'radial-gradient(ellipse at 55% 35%,#a76578,#432638 61%,#17151b)' },
      jules: { name:'Jules & Lane', handle:'@jules.lane', copy:'Behind the scenes, in soft light.', background:'radial-gradient(ellipse at 68% 28%,#8a66b1,#392854 58%,#17151b)' },
      opal: { name:'Opal', handle:'@opal.afterhours', copy:'A quiet Sunday, just for you.', background:'radial-gradient(ellipse at 40% 32%,#c28261,#533431 57%,#17151b)' },
      noor: { name:'Noor K.', handle:'@noor.k', copy:'Checking out, taking my time.', background:'radial-gradient(ellipse at 62% 30%,#6673ae,#302c56 58%,#17151b)' },
      mila: { name:'Mila Rose', handle:'@mila.rose', copy:'A note from a soft kind of day.', background:'radial-gradient(ellipse at 40% 30%,#a2788e,#443149 58%,#17151b)' },
    };
    function stopNudesCamera() {
      nudesCameraRequest++;
      if (nudesCameraStream) nudesCameraStream.getTracks().forEach(track => track.stop());
      nudesCameraStream = null;
      nudesCameraVideo.srcObject = null;
    }
    async function startNudesCamera() {
      stopNudesCamera();
      const requestId = ++nudesCameraRequest;
      nudesCameraStatus.textContent = 'Requesting camera access…';
      if (!navigator.mediaDevices?.getUserMedia) {
        nudesCameraStatus.textContent = 'Camera needs localhost or HTTPS. Choose a photo from Gallery instead.';
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:{ ideal:nudesFacingMode }, width:{ ideal:1080 }, height:{ ideal:1920 } }, audio:false });
        if (requestId !== nudesCameraRequest || nudesCameraModal.hidden) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        nudesCameraStream = stream;
        nudesCameraVideo.srcObject = nudesCameraStream;
        nudesCameraVideo.hidden = false;
        nudesCameraCapture.hidden = true;
        nudesCameraStatus.textContent = 'Camera preview stays on this device.';
      } catch (error) {
        nudesCameraStatus.textContent = error?.name === 'NotAllowedError'
          ? 'Camera access was blocked. Allow it in your browser or choose a photo from Gallery.'
          : 'Camera unavailable on this device. You can still choose a photo from Gallery.';
      }
    }
    function openNudesCamera() {
      capturedSnap = '';
      nudesCameraModal.hidden = false;
      nudesCameraReview.hidden = true;
      nudesCameraControls.hidden = false;
      document.getElementById('nudes-snap-caption').value = '';
      startNudesCamera();
    }
    function closeNudesCamera() {
      stopNudesCamera();
      nudesCameraModal.hidden = true;
      capturedSnap = '';
      document.getElementById('nudes-gallery-input').value = '';
    }
    function showSnapReview(dataUrl) {
      if (!dataUrl) return;
      capturedSnap = dataUrl;
      nudesCameraCapture.src = dataUrl;
      nudesCameraCapture.hidden = false;
      nudesCameraVideo.hidden = true;
      nudesCameraControls.hidden = true;
      nudesCameraReview.hidden = false;
      stopNudesCamera();
      nudesCameraStatus.textContent = 'Preview your snap before adding it to your story.';
    }
    document.getElementById('nudes-own-story').addEventListener('click', async () => {
      await ownStoriesReady;
      if (ownStorySnaps.length) openNudesStory(ownStorySnaps, 0);
      else openNudesCamera();
    });
    document.querySelectorAll('[data-camera-close]').forEach(button => button.addEventListener('click', closeNudesCamera));
    document.getElementById('nudes-shutter').addEventListener('click', () => {
      if (!nudesCameraStream || nudesCameraVideo.readyState < 2) {
        showToast('Allow camera access or choose a photo from Gallery.');
        return;
      }
      const canvas = document.createElement('canvas');
      const width = nudesCameraVideo.videoWidth || 720;
      const height = nudesCameraVideo.videoHeight || 1280;
      const scale = Math.min(1, 1440 / Math.max(width, height));
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      canvas.getContext('2d').drawImage(nudesCameraVideo, 0, 0, canvas.width, canvas.height);
      showSnapReview(canvas.toDataURL('image/jpeg', .88));
    });
    document.getElementById('nudes-gallery-input').addEventListener('change', event => {
      const file = event.target.files?.[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) { showToast('Choose an image for your story.'); return; }
      if (file.size > 12 * 1024 * 1024) { showToast('Choose an image under 12 MB.'); return; }
      const reader = new FileReader();
      reader.onload = () => showSnapReview(String(reader.result || ''));
      reader.onerror = () => showToast('That image could not be opened. Try another one.');
      reader.readAsDataURL(file);
    });
    async function switchNudesCamera() {
      nudesFacingMode = nudesFacingMode === 'user' ? 'environment' : 'user';
      await startNudesCamera();
    }
    document.getElementById('nudes-camera-flip').addEventListener('click', switchNudesCamera);
    document.getElementById('nudes-camera-switch').addEventListener('click', switchNudesCamera);
    document.getElementById('nudes-review-retake').addEventListener('click', () => {
      nudesCameraReview.hidden = true;
      nudesCameraControls.hidden = false;
      nudesCameraCapture.hidden = true;
      startNudesCamera();
    });
    document.getElementById('nudes-review-post').addEventListener('click', async event => {
      const button = event.currentTarget;
      if (!capturedSnap || button.dataset.storyPosting === 'true') return;
      button.dataset.storyPosting = 'true';
      button.disabled = true;
      try {
        const createdAt = Date.now();
        const id = button.dataset.storyPostId || (crypto.randomUUID ? crypto.randomUUID() : `story-${createdAt}-${Math.random().toString(36).slice(2)}`);
        button.dataset.storyPostId = id;
        await window.NudesStoryStorage.save({
          id,
          image: capturedSnap,
          copy: document.getElementById('nudes-snap-caption').value.trim(),
          createdAt
        });
        ownStorySnaps = await window.NudesStoryStorage.list();
        updateOwnStoryCard();
        closeNudesCamera();
        showToast('Added to My Story. It expires automatically after 24 hours.');
      } catch (error) {
        showToast(error.message || 'This story could not be saved. Try again.');
      } finally {
        delete button.dataset.storyPosting;
        delete button.dataset.storyPostId;
        button.disabled = false;
      }
    });
    function updateOwnStoryCard() {
      const art = document.querySelector('#nudes-own-story .nudes-story-art');
      if (!ownStorySnaps.length) {
        art.style.backgroundImage = '';
        art.classList.remove('has-own-snap');
        document.querySelector('#nudes-own-story .nudes-story-handle').textContent = 'Add a nude';
        document.getElementById('nudes-own-story').setAttribute('aria-label', 'Add to your story');
        return;
      }
      const latestStory = ownStorySnaps[ownStorySnaps.length - 1];
      art.style.backgroundImage = `url("${latestStory.image}")`;
      art.classList.add('has-own-snap');
      const firstExpiry = Math.min(...ownStorySnaps.map(story => Number(story.expiresAt)));
      const hoursLeft = Math.max(1, Math.ceil((firstExpiry - Date.now()) / 3600000));
      document.querySelector('#nudes-own-story .nudes-story-handle').textContent = `${ownStorySnaps.length} ${ownStorySnaps.length === 1 ? 'snap' : 'snaps'} · expires in ${hoursLeft}h`;
      document.getElementById('nudes-own-story').setAttribute('aria-label', 'View your ' + ownStorySnaps.length + ' story snaps');
      scheduleOwnStoryExpiry();
    }
    function scheduleOwnStoryExpiry() {
      clearTimeout(storyExpiryTimer);
      if (!ownStorySnaps.length) return;
      const nextExpiry = Math.min(...ownStorySnaps.map(story => Number(story.expiresAt)));
      storyExpiryTimer = setTimeout(async () => {
        try { ownStorySnaps = await window.NudesStoryStorage.list(); }
        catch (error) { console.warn('Expired stories could not be refreshed.', error); }
        updateOwnStoryCard();
      }, Math.max(0, nextExpiry - Date.now()) + 20);
    }
    ownStoriesReady = window.NudesStoryStorage.list().then(stories => {
      ownStorySnaps = stories;
      updateOwnStoryCard();
      return stories;
    }).catch(error => {
      console.warn('Private stories could not be loaded.', error);
      return [];
    });
    function openNudesStory(snaps, index = 0) {
      activeStorySnaps = snaps;
      activeStoryIndex = Math.max(0, Math.min(index, snaps.length - 1));
      nudesStoryViewer.hidden = false;
      renderNudesStory();
    }
    function renderNudesStory() {
      clearTimeout(storyTimer);
      const snap = activeStorySnaps[activeStoryIndex];
      if (!snap) { nudesStoryViewer.hidden = true; return; }
      document.getElementById('nudes-viewer-name').textContent = snap.name || 'My Story';
      if (snap.own && Number(snap.expiresAt) <= Date.now()) {
        void window.NudesStoryStorage.remove(snap.id);
        ownStorySnaps = ownStorySnaps.filter(story => story.id !== snap.id);
        updateOwnStoryCard();
        moveNudesStory(1);
        return;
      }
      if (snap.own && snap.createdAt) {
        const hours = Math.max(0, Math.floor((Date.now() - Number(snap.createdAt)) / 3600000));
        document.getElementById('nudes-viewer-time').textContent = hours < 1 ? 'Just now · expires in 24h' : `${hours}h ago · expires in ${Math.max(1, 24 - hours)}h`;
      } else {
        document.getElementById('nudes-viewer-time').textContent = snap.time || 'Today';
      }
      const followButton = document.getElementById('nudes-viewer-follow');
      followButton.hidden = !snap.handle;
      followButton.textContent = followedStoryHandles.has(snap.handle) ? 'Following' : 'Follow';
      followButton.setAttribute('aria-pressed', String(followedStoryHandles.has(snap.handle)));
      nudesViewerCopy.textContent = snap.copy || '';
      nudesViewerContent.classList.toggle('has-snap', Boolean(snap.image));
      nudesViewerContent.style.backgroundImage = snap.image ? `url("${snap.image}")` : (snap.background || '');
      nudesViewerProgress.classList.remove('playing');
      void nudesViewerProgress.offsetWidth;
      nudesViewerProgress.classList.add('playing');
      storyTimer = setTimeout(() => moveNudesStory(1), 8000);
    }
    function moveNudesStory(direction) {
      const next = activeStoryIndex + direction;
      if (next < 0) { nudesStoryViewer.hidden = true; clearTimeout(storyTimer); return; }
      if (next >= activeStorySnaps.length) { nudesStoryViewer.hidden = true; clearTimeout(storyTimer); return; }
      activeStoryIndex = next;
      renderNudesStory();
    }
    document.querySelectorAll('[data-story-close]').forEach(button => button.addEventListener('click', () => { nudesStoryViewer.hidden = true; clearTimeout(storyTimer); }));
    document.getElementById('nudes-viewer-prev').addEventListener('click', () => moveNudesStory(-1));
    document.getElementById('nudes-viewer-next').addEventListener('click', () => moveNudesStory(1));
    document.getElementById('nudes-viewer-react').addEventListener('click', event => {
      const button = event.currentTarget;
      const reacted = button.dataset.reacted === 'true';
      button.dataset.reacted = String(!reacted);
      button.textContent = reacted ? '♡' : '♥';
      button.style.color = reacted ? '' : '#ff5268';
    });
    document.getElementById('nudes-viewer-send').addEventListener('click', () => {
      const reply = document.getElementById('nudes-viewer-reply');
      if (!reply.value.trim()) return;
      reply.value = '';
      showToast('Story replies need a connected account.');
    });
    document.getElementById('nudes-viewer-more').addEventListener('click', () => showToast('Story reporting and creator controls need the connected safety service.'));
    document.getElementById('nudes-viewer-follow').addEventListener('click', event => {
      const handle = activeStorySnaps[activeStoryIndex]?.handle;
      if (!handle) return;
      if (followedStoryHandles.has(handle)) followedStoryHandles.delete(handle);
      else followedStoryHandles.add(handle);
      writeStore('afterdark.nudesFollowing', Array.from(followedStoryHandles));
      event.currentTarget.textContent = followedStoryHandles.has(handle) ? 'Following' : 'Follow';
      event.currentTarget.setAttribute('aria-pressed', String(followedStoryHandles.has(handle)));
      filterNudesDiscovery(nudesSearchInput.value);
    });
    document.querySelectorAll('[data-story-id]').forEach(button => button.addEventListener('click', () => {
      const storyList = Object.values(sampleStories).map(story => ({ ...story, time:'Today' }));
      const storyIndex = Object.keys(sampleStories).indexOf(button.dataset.storyId);
      if (storyIndex < 0) return;
      button.querySelector('.nudes-story-ring')?.classList.remove('nudes-unseen');
      openNudesStory(storyList, storyIndex);
    }));
    const nudesSearch = document.getElementById('nudes-search');
    const nudesSearchInput = document.getElementById('nudes-search-input');
    document.getElementById('nudes-search-toggle').addEventListener('click', () => { nudesSearch.hidden = false; nudesSearchInput.focus(); });
    document.getElementById('nudes-search-close').addEventListener('click', () => { nudesSearch.hidden = true; nudesSearchInput.value = ''; filterNudesDiscovery(''); });
    const nudesHandlesByName = { 'Mira Sol':'@mira.sol', 'Jules & Lane':'@jules.lane', 'Opal':'@opal.afterhours', 'Noor K.':'@noor.k', 'Mila Rose':'@mila.rose' };
    document.getElementById('nudes-empty-search').textContent = 'No Nudes posts match these filters yet.';
    let activeNudesTopic = 'all';
    function filterNudesDiscovery(query) {
      const normalized = query.trim().toLowerCase();
      let visible = 0;
      const followingOnly = discoveryModes[discoveryModeIndex] === 'Following';
      document.querySelectorAll('.nudes-discover-card').forEach(card => {
        const creatorHandle = nudesHandlesByName[card.dataset.discoverCreator];
        const matchesQuery = !normalized || (card.textContent + ' ' + card.dataset.discoverCreator + ' ' + (creatorHandle || '')).toLowerCase().includes(normalized);
        const tags = (card.dataset.nudesTags || 'portraits').split(',');
        const hasSaved = typeof getCreatorPhotos === 'function' && getCreatorPhotos(card.dataset.discoverCreator).some(photo => savedNudesPins.has(photo.id));
        const matchesTopic = activeNudesTopic === 'all' || (activeNudesTopic === 'saved' ? hasSaved : tags.includes(activeNudesTopic));
        const matches = matchesQuery && matchesTopic && !blockedNudesCreators.has(creatorHandle) && (!followingOnly || followedStoryHandles.has(creatorHandle));
        card.hidden = !matches;
        if (matches) visible++;
      });
      document.querySelectorAll('[data-story-id]').forEach(card => {
        const matchesQuery = !normalized || (card.textContent + ' ' + card.dataset.storyHandle).toLowerCase().includes(normalized);
        const matchesTopic = activeNudesTopic === 'all' || activeNudesTopic === 'new' || activeNudesTopic === 'popular' || activeNudesTopic === 'portraits' || activeNudesTopic === 'saved' || activeNudesTopic === 'lingerie' || activeNudesTopic === 'behind the scenes';
        const matches = matchesQuery && matchesTopic && !blockedNudesCreators.has(card.dataset.storyHandle) && (!followingOnly || followedStoryHandles.has(card.dataset.storyHandle));
        card.hidden = !matches;
        if (matches) visible++;
      });
      document.getElementById('nudes-empty-search').hidden = visible > 0;
    }
    nudesSearchInput.addEventListener('input', () => filterNudesDiscovery(nudesSearchInput.value));
    let nudesStoryAudience = readStore('afterdark.nudesStoryAudience','Friends');
    document.getElementById('nudes-story-privacy').textContent = nudesStoryAudience;
    document.getElementById('nudes-story-privacy').addEventListener('click', event => {
      const button = event.currentTarget;
      nudesStoryAudience = nudesStoryAudience === 'Friends' ? 'Only me' : 'Friends';
      button.textContent = nudesStoryAudience;
      writeStore('afterdark.nudesStoryAudience', nudesStoryAudience);
      showToast(button.textContent === 'Only me' ? 'Story audience set to Only me for this demo.' : 'Story audience set to Friends for this demo.');
    });
    const discoveryModes = ['For you','Following','Recent'];
    let discoveryModeIndex = 0;
    document.getElementById('nudes-discover-filter').addEventListener('click', event => {
      discoveryModeIndex = (discoveryModeIndex + 1) % discoveryModes.length;
      event.currentTarget.innerHTML = `${discoveryModes[discoveryModeIndex]} <span aria-hidden="true">⌄</span>`;
      filterNudesDiscovery(nudesSearchInput.value);
      showToast(discoveryModes[discoveryModeIndex] + ' stories selected.');
    });
    document.getElementById('nudes-profile').addEventListener('click', () => {
      document.querySelector('.nav-item[data-tab="upload"]').click();
      setCreatorView('profile');
    });
    document.getElementById('nudes-notifications').addEventListener('click', () => showToast('You’re all caught up.'));
    document.getElementById('nudes-add-friends').addEventListener('click', () => { nudesSearch.hidden = false; nudesSearchInput.focus(); showToast('Search for creators to find people to follow.'); });
    const nudesUserControls = document.createElement('div');
    nudesUserControls.className = 'nudes-user-controls';
    nudesUserControls.hidden = true;
    nudesUserControls.innerHTML = '<strong>Hidden creators</strong><p class="nudes-hidden-empty">Creators you hide will be removed from your stories and discovery on this device.</p><div class="nudes-hidden-creators"></div>';
    document.querySelector('.nudes-header').after(nudesUserControls);
    function renderHiddenNudesCreators() {
      const container = nudesUserControls.querySelector('.nudes-hidden-creators');
      container.replaceChildren();
      nudesUserControls.querySelector('.nudes-hidden-empty').hidden = blockedNudesCreators.size > 0;
      blockedNudesCreators.forEach(handle => {
        const creatorName = Object.keys(nudesHandlesByName).find(name => nudesHandlesByName[name] === handle) || handle;
        const row = document.createElement('div');
        row.className = 'nudes-hidden-row';
        const name = document.createElement('span');
        name.textContent = creatorName;
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Show again';
        button.addEventListener('click', () => {
          blockedNudesCreators.delete(handle);
          writeStore('afterdark.nudesHiddenCreators', Array.from(blockedNudesCreators));
          renderHiddenNudesCreators();
          filterNudesDiscovery(nudesSearchInput.value);
          showToast(creatorName + ' is back in Nudes.');
        });
        row.append(name,button);
        container.append(row);
      });
    }
    document.getElementById('nudes-more').addEventListener('click', () => {
      nudesUserControls.hidden = !nudesUserControls.hidden;
      renderHiddenNudesCreators();
    });
    const nudesSafetyMenu = document.createElement('div');
    nudesSafetyMenu.className = 'nudes-safety-menu';
    nudesSafetyMenu.hidden = true;
    nudesSafetyMenu.innerHTML = '<button type="button" id="nudes-hide-creator">Hide creator from this device</button><button type="button" id="nudes-report-creator">Report content</button>';
    document.querySelector('.nudes-gallery-dialog').append(nudesSafetyMenu);
    const nudesReportModal = document.createElement('div');
    nudesReportModal.className = 'nudes-report-modal';
    nudesReportModal.hidden = true;
    nudesReportModal.innerHTML = '<section role="dialog" aria-modal="true" aria-labelledby="nudes-report-title"><button type="button" class="nudes-report-close" aria-label="Close report">×</button><p class="nudes-kicker">NUDES · SAFETY</p><h2 id="nudes-report-title">Report a concern</h2><p>Reports are saved only in this browser demo and are not sent to a review team.</p><form id="nudes-report-form"><label>What is the concern?<select required name="reason"><option value="">Choose a reason</option><option>Consent or rights concern</option><option>Possible underage content</option><option>Impersonation</option><option>Harassment or unsafe behavior</option><option>Other</option></select></label><label>Details (optional)<textarea name="details" rows="3" maxlength="500" placeholder="Add details for your report draft"></textarea></label><button type="submit">Save report draft</button></form></section>';
    document.body.append(nudesReportModal);
    nudesReportModal.querySelector('.nudes-report-close').addEventListener('click', () => { nudesReportModal.hidden = true; });
    nudesReportModal.addEventListener('click', event => { if (event.target === nudesReportModal) nudesReportModal.hidden = true; });
    nudesReportModal.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      if (!activeBoardCreator) return;
      const form = new FormData(event.currentTarget);
      const reports = readStore('afterdark.nudesReportDrafts', []);
      reports.push({ creator:activeBoardCreator, reason:form.get('reason'), details:form.get('details'), createdAt:new Date().toISOString() });
      writeStore('afterdark.nudesReportDrafts', reports);
      event.currentTarget.reset();
      nudesReportModal.hidden = true;
      showToast('Report draft saved on this device; it was not sent.');
    });
    document.getElementById('nudes-hide-creator').addEventListener('click', () => {
      const handle = boardCreatorInfo[activeBoardCreator]?.handle;
      if (!handle) return;
      blockedNudesCreators.add(handle);
      writeStore('afterdark.nudesHiddenCreators', Array.from(blockedNudesCreators));
      nudesSafetyMenu.hidden = true;
      nudesGalleryModal.hidden = true;
      if (!nudesPinModal.hidden) nudesPinModal.hidden = true;
      filterNudesDiscovery(nudesSearchInput.value);
      showToast(activeBoardCreator + ' is hidden on this device.');
    });
    document.getElementById('nudes-report-creator').addEventListener('click', () => {
      nudesSafetyMenu.hidden = true;
      nudesReportModal.hidden = false;
      nudesReportModal.querySelector('select').focus();
    });
    const nudesGalleryModal = document.getElementById('nudes-gallery-modal');
    const nudesPinModal = document.getElementById('nudes-pin-modal');
    const followedPins = followedStoryHandles;
    const blockedNudesCreators = new Set(readStore('afterdark.nudesHiddenCreators', []));
    const savedNudesPins = new Set(readStore('afterdark.nudesSavedPins', []));
    const boardCreatorInfo = {
      'Mira Sol': { handle:'@mira.sol', initials:'MS', bio:'Soft light, confident looks, and little moments from behind the scenes.' },
      'Jules & Lane': { handle:'@jules.lane', initials:'JL', bio:'Two creators sharing their favorite looks, sets, and studio moments.' },
      'Opal': { handle:'@opal.afterhours', initials:'O', bio:'After-hours style, playful portraits, and everyday confidence.' },
      'Noor K.': { handle:'@noor.k', initials:'NK', bio:'A personal collection of polished portraits and getting-ready moments.' },
      'Mila Rose': { handle:'@mila.rose', initials:'MR', bio:'Lingerie looks, warm portraits, and playful details from the studio.' },
      'Rae Vale': { handle:'@rae.vale', initials:'RV', bio:'A personal edit of intimate portraits and after-hours style.' },
      'Kira Moon': { handle:'@kira.moon', initials:'KM', bio:'Soft-focus looks, set details, and confident creator moments.' },
      'Talia Blue': { handle:'@talia.blue', initials:'TB', bio:'A mix of beauty, fashion, and adults-only creator stories.' },
    };
    const boardPhotoIdeas = [
      { title:'Soft morning light', category:'Photos', caption:'A quiet portrait before the day begins.' },
      { title:'The red set', category:'Style', caption:'A favorite look from the wardrobe rack.' },
      { title:'Getting ready', category:'Photos', caption:'Behind the scenes before the camera rolls.' },
      { title:'After-hours mood', category:'Style', caption:'Warm light and a little confidence.' },
      { title:'Studio notes', category:'Photos', caption:'A glimpse of the creative process.' },
      { title:'Silk and shadows', category:'Style', caption:'A soft-focus look from the latest shoot.' },
      { title:'Between takes', category:'Photos', caption:'An unhurried moment from set.' },
      { title:'Golden hour edit', category:'Style', caption:'Saved from a late afternoon shoot.' },
      { title:'The black lace edit', category:'Lingerie', caption:'A tasteful styling idea from the creator wardrobe.' },
      { title:'Robe reveal', category:'Behind the scenes', caption:'A little look at the set before filming.' },
      { title:'Mirror-light portrait', category:'Photos', caption:'A warm, candid portrait in soft light.' },
      { title:'Red room moodboard', category:'Style', caption:'Color, lighting, and set inspiration.' },
      { title:'Sunday softness', category:'Lingerie', caption:'Relaxed styling for a slow Sunday.' },
      { title:'Set details', category:'Behind the scenes', caption:'Small details from a creator shoot.' },
      { title:'Confidence, close-up', category:'Photos', caption:'An intimate portrait with a confident feel.' },
      { title:'After dark palette', category:'Style', caption:'A creator-picked palette for evening content.' },
      { title:'Silk robe styling', category:'Lingerie', caption:'A polished look with a soft finish.' },
      { title:'Lights before action', category:'Behind the scenes', caption:'The studio just before the first take.' },
      { title:'Soft-focus set', category:'Photos', caption:'A dreamy portrait from the creator collection.' },
      { title:'The dressing room', category:'Behind the scenes', caption:'A private peek at getting ready for a shoot.' },
    ];
    let activeBoardCreator = '';
    let activeBoardFilter = 'all';
    let activeBoardCollection = 'all';
    let activeNudesPin = null;
    let activeNudesPinPhotos = [];
    let activeNudesPinIndex = 0;
    const creatorNames = Object.keys(boardCreatorInfo);
    creatorNames.forEach((creator, index) => {
      const info = boardCreatorInfo[creator];
      nudesHandlesByName[creator] = info.handle;
      if (index < 4 || document.querySelector(`[data-story-handle="${info.handle}"]`)) return;
      const storyId = info.handle.replace(/[^a-z0-9]/gi, '');
      const story = { name:creator, handle:info.handle, copy:'A fresh adults-only creator edit.', background:`radial-gradient(ellipse at ${35 + index * 6}% 30%,#bd6571,#4c2633 57%,#18151a)` };
      sampleStories[storyId] = story;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'nudes-story-card';
      card.dataset.storyId = storyId;
      card.dataset.storyName = creator;
      card.dataset.storyHandle = info.handle;
      card.innerHTML = `<span class="nudes-story-ring nudes-unseen"><span class="nudes-story-art story-art-five"><span>${info.initials}</span></span></span><span class="nudes-story-name"></span><span class="nudes-story-handle"></span>`;
      card.querySelector('.nudes-story-name').textContent = creator;
      card.querySelector('.nudes-story-handle').textContent = info.handle;
      card.addEventListener('click', () => {
        const storyList = Object.values(sampleStories).map(item => ({ ...item, time:'Today' }));
        const storyIndex = Object.keys(sampleStories).indexOf(storyId);
        card.querySelector('.nudes-story-ring')?.classList.remove('nudes-unseen');
        openNudesStory(storyList, storyIndex);
      });
      document.getElementById('nudes-story-rail').append(card);
    });
    const nudesDiscoveryGrid = document.getElementById('nudes-discover-grid');
    creatorNames.slice(4).forEach((creator, index) => {
      const info = boardCreatorInfo[creator];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `nudes-discover-card discover-extra discover-extra-${index + 1}`;
      card.dataset.discoverTitle = creator + '’s Nudes Edit';
      card.dataset.discoverCreator = creator;
      card.dataset.discoverCopy = info.bio;
      const art = document.createElement('span');
      art.className = 'discover-art';
      const portrait = document.createElement('span');
      portrait.className = `discover-portrait portrait-extra-${index + 1}`;
      const tag = document.createElement('span');
      tag.className = 'discover-tag';
      tag.textContent = index === 0 ? 'LINGERIE LOOKS' : index === 1 ? 'NUDE PORTRAITS' : index === 2 ? 'AFTER HOURS' : 'CREATOR EDIT';
      art.append(portrait, tag);
      const meta = document.createElement('span');
      meta.className = 'discover-meta';
      const avatar = document.createElement('span');
      avatar.className = 'discover-avatar';
      avatar.textContent = info.initials;
      const byline = document.createElement('span');
      byline.className = 'discover-byline';
      const title = document.createElement('strong');
      title.textContent = creator + '’s Edit';
      const subline = document.createElement('small');
      subline.textContent = info.handle + ' · Adult creator';
      byline.append(title, subline);
      const more = document.createElement('span');
      more.className = 'discover-menu';
      more.textContent = '•••';
      meta.append(avatar, byline, more);
      card.append(art, meta);
      nudesDiscoveryGrid.append(card);
    });
    const nudesTopicTags = {
      'Mira Sol':['new','popular','portraits','behind the scenes'],
      'Jules & Lane':['popular','portraits','behind the scenes'],
      'Opal':['popular','portraits','style'],
      'Noor K.':['new','lingerie','behind the scenes'],
      'Mila Rose':['new','lingerie','portraits'],
      'Rae Vale':['popular','lingerie','portraits'],
      'Kira Moon':['new','behind the scenes','portraits'],
      'Talia Blue':['lingerie','style','popular'],
    };
    document.querySelectorAll('.nudes-discover-card').forEach(card => {
      card.dataset.nudesTags = (nudesTopicTags[card.dataset.discoverCreator] || ['portraits']).join(',');
    });
    const nudesTopicRail = document.createElement('div');
    nudesTopicRail.className = 'nudes-topic-rail';
    nudesTopicRail.setAttribute('role','group');
    nudesTopicRail.setAttribute('aria-label','Browse Nudes categories');
    [['all','For you'],['new','New'],['popular','Popular'],['lingerie','Lingerie'],['portraits','Portraits'],['behind the scenes','Behind the scenes'],['saved','Saved']].forEach(([topic,label], index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.nudesTopic = topic;
      button.textContent = label;
      button.classList.toggle('active', index === 0);
      button.setAttribute('aria-pressed', String(index === 0));
      button.addEventListener('click', () => {
        activeNudesTopic = topic;
        nudesTopicRail.querySelectorAll('button').forEach(item => {
          const active = item === button;
          item.classList.toggle('active', active);
          item.setAttribute('aria-pressed', String(active));
        });
        filterNudesDiscovery(nudesSearchInput.value);
      });
      nudesTopicRail.append(button);
    });
    document.querySelectorAll('.nudes-topic-rail').forEach(existingRail => existingRail.remove());
    document.querySelector('.nudes-friends').after(nudesTopicRail);
    function getCreatorPhotos(creator) {
      const info = boardCreatorInfo[creator] || boardCreatorInfo['Mira Sol'];
      const creatorOffset = Math.max(0, creatorNames.indexOf(creator));
      return boardPhotoIdeas.map((idea, index) => ({
        ...idea,
        creator,
        handle:info.handle,
        id:info.handle + '-' + (index + 1),
        theme:((index + creatorOffset) % 8) + 1,
        initials:info.initials,
        collection:idea.category === 'Lingerie' ? 'lingerie-edit' : idea.category === 'Behind the scenes' ? 'studio-stories' : idea.category === 'Style' ? 'after-dark' : 'portrait-edit',
        popularity:8 - ((index * 3 + creatorOffset) % 8),
      }));
    }
    const nudesCollectionRail = document.createElement('section');
    nudesCollectionRail.className = 'nudes-collections';
    nudesCollectionRail.setAttribute('aria-label','Nudes creator collections');
    nudesCollectionRail.innerHTML = '<p>COLLECTIONS</p><div class="nudes-collection-list"></div>';
    const nudesCollectionList = nudesCollectionRail.querySelector('.nudes-collection-list');
    const nudesCollections = [['all','All pics'],['portrait-edit','Portrait edit'],['lingerie-edit','Lingerie edit'],['studio-stories','Behind the scenes'],['after-dark','After dark']];
    nudesCollections.forEach(([collection,label], index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.boardCollection = collection;
      button.innerHTML = `<strong>${label}</strong><small>${collection === 'all' ? 'Full creator board' : 'Curated set'}</small>`;
      button.classList.toggle('active', index === 0);
      button.addEventListener('click', () => {
        activeBoardCollection = collection;
        activeBoardFilter = 'all';
        renderNudesGallery();
      });
      nudesCollectionList.append(button);
    });
    document.querySelector('.nudes-creator-identity').after(nudesCollectionRail);
    function createNudesPinCard(photo, compact = false) {
      const card = document.createElement('article');
      card.className = 'nudes-pin-card';
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'nudes-pin-open';
      open.setAttribute('aria-label', 'Open ' + photo.title + ' by ' + photo.creator);
      const art = document.createElement('span');
      art.className = 'nudes-pin-art pin-art-' + photo.theme;
      const watermark = document.createElement('span');
      watermark.className = 'nudes-pin-watermark';
      watermark.textContent = 'NUDES';
      art.append(watermark);
      open.append(art);
      open.addEventListener('click', () => openNudesPin(photo));
      const save = document.createElement('button');
      save.type = 'button';
      save.className = 'nudes-pin-heart' + (savedNudesPins.has(photo.id) ? ' saved' : '');
      save.textContent = savedNudesPins.has(photo.id) ? '♥' : '♡';
      save.setAttribute('aria-label', (savedNudesPins.has(photo.id) ? 'Remove saved picture ' : 'Save picture ') + photo.title);
      save.setAttribute('aria-pressed', String(savedNudesPins.has(photo.id)));
      save.addEventListener('click', () => toggleNudesPinSave(photo));
      const caption = document.createElement('span');
      caption.className = 'nudes-pin-caption';
      const title = document.createElement('strong');
      title.textContent = photo.title;
      const details = document.createElement('small');
      details.textContent = compact ? photo.creator : photo.category + ' · ' + photo.creator;
      caption.append(title, details);
      card.append(open, save, caption);
      return card;
    }
    function renderNudesGallery() {
      const creator = activeBoardCreator;
      const info = boardCreatorInfo[creator];
      if (!info) return;
      document.getElementById('nudes-gallery-title').textContent = creator + ' · Nudes';
      document.getElementById('nudes-gallery-name').textContent = creator;
      document.getElementById('nudes-gallery-handle').textContent = info.handle + ' · Adult creator';
      document.getElementById('nudes-gallery-bio').textContent = info.bio;
      document.getElementById('nudes-gallery-avatar').textContent = info.initials;
      const followButton = document.getElementById('nudes-gallery-follow');
      followButton.textContent = followedPins.has(info.handle) ? 'Following' : 'Follow';
      followButton.setAttribute('aria-pressed', String(followedPins.has(info.handle)));
      const grid = document.getElementById('nudes-gallery-grid');
      grid.replaceChildren();
      let photos = activeBoardFilter === 'saved'
        ? creatorNames.flatMap(getCreatorPhotos)
        : getCreatorPhotos(creator);
      if (activeBoardCollection !== 'all') photos = photos.filter(photo => photo.collection === activeBoardCollection);
      if (['photos','style','lingerie','behind the scenes'].includes(activeBoardFilter)) photos = photos.filter(photo => photo.category.toLowerCase() === activeBoardFilter);
      if (activeBoardFilter === 'portraits') photos = photos.filter(photo => photo.category === 'Photos');
      if (activeBoardFilter === 'new') photos = photos.slice().sort((a,b) => Number(b.id.split('-').pop()) - Number(a.id.split('-').pop()));
      if (activeBoardFilter === 'popular') photos = photos.slice().sort((a,b) => b.popularity - a.popularity);
      if (activeBoardFilter === 'saved') photos = photos.filter(photo => savedNudesPins.has(photo.id));
      photos.forEach(photo => grid.append(createNudesPinCard(photo)));
      document.getElementById('nudes-gallery-empty').hidden = photos.length > 0;
      document.querySelectorAll('[data-gallery-filter]').forEach(button => {
        const active = button.dataset.galleryFilter === activeBoardFilter;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      nudesCollectionRail.querySelectorAll('[data-board-collection]').forEach(button => {
        button.classList.toggle('active', button.dataset.boardCollection === activeBoardCollection);
      });
    }
    function openNudesGallery(creator) {
      activeBoardCreator = boardCreatorInfo[creator] ? creator : 'Mira Sol';
      activeBoardFilter = 'all';
      activeBoardCollection = 'all';
      renderNudesGallery();
      nudesGalleryModal.hidden = false;
    }
    function toggleNudesPinSave(photo) {
      if (savedNudesPins.has(photo.id)) savedNudesPins.delete(photo.id);
      else savedNudesPins.add(photo.id);
      writeStore('afterdark.nudesSavedPins', Array.from(savedNudesPins));
      renderNudesGallery();
      if (activeNudesPin?.id === photo.id) updateNudesPinSaveButton();
      if (!nudesPinModal.hidden) renderNudesRelated();
      showToast(savedNudesPins.has(photo.id) ? 'Saved to My board.' : 'Removed from My board.');
    }
    function updateNudesPinSaveButton() {
      const saved = activeNudesPin && savedNudesPins.has(activeNudesPin.id);
      const button = document.getElementById('nudes-pin-save');
      button.textContent = saved ? '♥ Saved to board' : '♡ Save to board';
      button.setAttribute('aria-pressed', String(Boolean(saved)));
    }
    function renderNudesRelated() {
      const container = document.getElementById('nudes-related-grid');
      container.replaceChildren();
      if (!activeNudesPin) return;
      getCreatorPhotos(activeNudesPin.creator).filter(photo => photo.id !== activeNudesPin.id).slice(0, 4).forEach(photo => container.append(createNudesPinCard(photo, true)));
    }
    function openNudesPin(photo) {
      activeNudesPin = photo;
      activeNudesPinPhotos = getCreatorPhotos(photo.creator);
      activeNudesPinIndex = Math.max(0, activeNudesPinPhotos.findIndex(item => item.id === photo.id));
      document.getElementById('nudes-pin-title').textContent = photo.title;
      document.getElementById('nudes-pin-description').textContent = photo.caption + '  ·  ' + photo.creator;
      const feature = document.getElementById('nudes-pin-feature');
      feature.replaceChildren();
      const art = document.createElement('div');
      art.className = 'nudes-pin-art pin-art-' + photo.theme;
      const watermark = document.createElement('span');
      watermark.className = 'nudes-pin-watermark';
      watermark.textContent = 'NUDES';
      art.append(watermark);
      const previous = document.createElement('button');
      previous.type = 'button';
      previous.className = 'nudes-pin-nav nudes-pin-prev';
      previous.setAttribute('aria-label','Previous picture');
      previous.textContent = '‹';
      previous.addEventListener('click', () => moveNudesPin(-1));
      const next = document.createElement('button');
      next.type = 'button';
      next.className = 'nudes-pin-nav nudes-pin-next';
      next.setAttribute('aria-label','Next picture');
      next.textContent = '›';
      next.addEventListener('click', () => moveNudesPin(1));
      feature.append(art,previous,next);
      updateNudesPinSaveButton();
      renderNudesRelated();
      nudesPinModal.hidden = false;
    }
    function moveNudesPin(direction) {
      if (!activeNudesPinPhotos.length) return;
      activeNudesPinIndex = (activeNudesPinIndex + direction + activeNudesPinPhotos.length) % activeNudesPinPhotos.length;
      openNudesPin(activeNudesPinPhotos[activeNudesPinIndex]);
    }
    const nudesPinFeature = document.getElementById('nudes-pin-feature');
    let pinSwipeStart = null;
    nudesPinFeature.addEventListener('pointerdown', event => {
      pinSwipeStart = event.target.closest('button') ? null : event.clientX;
    });
    nudesPinFeature.addEventListener('pointerup', event => {
      if (pinSwipeStart === null) return;
      const distance = event.clientX - pinSwipeStart;
      pinSwipeStart = null;
      if (Math.abs(distance) > 55) moveNudesPin(distance < 0 ? 1 : -1);
    });
    nudesPinFeature.addEventListener('pointercancel', () => { pinSwipeStart = null; });
    document.querySelectorAll('[data-gallery-close]').forEach(button => button.addEventListener('click', () => { nudesGalleryModal.hidden = true; }));
    document.querySelectorAll('[data-pin-close]').forEach(button => button.addEventListener('click', () => { nudesPinModal.hidden = true; }));
    document.querySelectorAll('.nudes-discover-card').forEach(card => card.addEventListener('click', () => openNudesGallery(card.dataset.discoverCreator)));
    document.querySelectorAll('[data-gallery-filter]').forEach(button => button.addEventListener('click', () => {
      activeBoardFilter = button.dataset.galleryFilter;
      activeBoardCollection = 'all';
      renderNudesGallery();
    }));
    const galleryFilterRow = document.querySelector('.nudes-gallery-tabs');
    ['New','Popular','Portraits','Lingerie','Behind the scenes'].forEach(label => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.galleryFilter = label.toLowerCase();
      button.textContent = label;
      button.addEventListener('click', () => {
        activeBoardFilter = button.dataset.galleryFilter;
        activeBoardCollection = 'all';
        renderNudesGallery();
      });
      galleryFilterRow.append(button);
    });
    document.getElementById('nudes-gallery-follow').addEventListener('click', () => {
      const handle = boardCreatorInfo[activeBoardCreator].handle;
      if (followedPins.has(handle)) followedPins.delete(handle);
      else followedPins.add(handle);
      writeStore('afterdark.nudesFollowing', Array.from(followedPins));
      renderNudesGallery();
    });
    document.getElementById('nudes-board-button').addEventListener('click', () => {
      activeBoardFilter = activeBoardFilter === 'saved' ? 'all' : 'saved';
      activeBoardCollection = 'all';
      renderNudesGallery();
      showToast(activeBoardFilter === 'saved' ? 'Showing pictures saved to My board.' : 'Showing all creator pictures.');
    });
    document.getElementById('nudes-gallery-more').addEventListener('click', () => { nudesSafetyMenu.hidden = !nudesSafetyMenu.hidden; });
    document.getElementById('nudes-pin-save').addEventListener('click', () => { if (activeNudesPin) toggleNudesPinSave(activeNudesPin); });
    document.getElementById('nudes-pin-creator').addEventListener('click', () => {
      if (!activeNudesPin) return;
      nudesPinModal.hidden = true;
      openNudesGallery(activeNudesPin.creator);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        nudesPinModal.hidden = true;
        nudesGalleryModal.hidden = true;
        nudesSafetyMenu.hidden = true;
        nudesReportModal.hidden = true;
        nudesUserControls.hidden = true;
      } else if (!nudesPinModal.hidden && event.key === 'ArrowLeft') moveNudesPin(-1);
      else if (!nudesPinModal.hidden && event.key === 'ArrowRight') moveNudesPin(1);
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if (!nudesCameraModal.hidden) closeNudesCamera();
      if (!nudesStoryViewer.hidden) { nudesStoryViewer.hidden = true; clearTimeout(storyTimer); }
    });

    // Keep one collections rail even when legacy guarded initializers run more than once.
    document.querySelectorAll('.nudes-collections').forEach((rail, index) => { if (index > 0) rail.remove(); });
    }
        { // Isolate repeated legacy app segment.
    document.querySelectorAll('[data-profile-form]').forEach(form => {
      form.addEventListener('submit', event => {
        event.preventDefault();
        const state = form.dataset.profileForm;
        if (state === 'signin') showToast('Sign-in will work when account services are connected.');
        else if (state === 'signup') showToast('Account creation will be available when registration is connected.');
        else showToast('Support messaging will be available when the support inbox is connected.');
      });
    });
    document.querySelectorAll('[data-profile-action="subscription"]').forEach(button => {
      button.addEventListener('click', () => showToast('Subscription plans will appear when billing is connected.'));
    });
    document.querySelectorAll('[data-profile-action="upload"]').forEach(button => {
      button.addEventListener('click', () => document.querySelector('.nav-item[data-tab="upload"]').click());
    });
    const creatorApplyToggle = document.getElementById('creator-apply-toggle');
    const creatorApplication = document.getElementById('creator-application');
    creatorApplyToggle.addEventListener('click', () => {
      const expanded = creatorApplyToggle.getAttribute('aria-expanded') === 'true';
      creatorApplyToggle.setAttribute('aria-expanded', String(!expanded));
      creatorApplication.hidden = expanded;
      creatorApplyToggle.textContent = expanded ? 'Explore creator program' : 'Close creator program details';
      if (!expanded) creatorApplication.scrollIntoView({ behavior:'smooth', block:'nearest' });
    });
    // The Home feed actions are initialized per card so appended videos share the same behavior.
    const searchInput = document.getElementById('feed-search');
    const searchResults = document.getElementById('search-results');
    const resultsCount = document.getElementById('results-count');
    const previewModal = document.getElementById('preview-modal');
    const previewArt = document.getElementById('preview-art');
    const sortResults = document.getElementById('sort-results');
    const liveModal = document.getElementById('live-modal');
    liveModal.querySelector('.live-back span').textContent = String.fromCharCode(8592);
    const liveGrid = liveModal.querySelector('.live-experience-grid');
    liveGrid.innerHTML = `<div class="live-stage-column"><div class="live-room-art" id="live-room-art"><video class="live-local-video" id="live-local-video" autoplay playsinline muted hidden></video><span class="live-room-tag"><i></i> LIVE</span><span class="live-stage-viewers" id="live-stage-viewers">◉ 12.4K watching</span><span class="live-room-monogram" id="live-room-monogram">MS</span><div class="live-stage-creator"><span class="live-stage-avatar" id="live-stage-avatar">MS</span><span><strong id="live-stage-name">Mira Sol</strong><small id="live-stage-description">Good vibes only · Creator room</small></span><button class="follow-channel" id="follow-live" type="button" aria-pressed="false">Follow</button></div><div class="live-reaction-layer" id="live-reaction-layer" aria-hidden="true"></div><div class="live-room-tools"><button type="button" id="live-send-heart" aria-label="Send a heart">♥</button><button type="button" id="live-camera-toggle" aria-label="Start local camera preview">◉</button><button type="button" id="live-mic-toggle" aria-label="Toggle microphone" aria-pressed="false">♫</button></div><span class="live-stage-demo" id="live-stage-demo">Creator stream preview</span></div></div><aside class="live-chat-panel" id="live-chat-panel" aria-label="Live room chat and gifts"><header><div class="live-chat-title"><span class="live-stage-avatar" id="live-chat-avatar">MS</span><div><h2 id="live-modal-title">Mira Sol</h2><p><span id="live-chat-viewers">12.4K viewers</span> · Live chat</p></div></div><button class="live-room-menu" id="live-room-menu" type="button" aria-label="Room options">•••</button></header><div class="live-room-highlights"><span>💎 Top room</span><span>⭐ Popular</span><span>🔥 <b id="live-room-heat">12.5K</b></span></div><div class="live-chat-messages" id="live-chat-messages" aria-live="polite"><p><strong>Jules:</strong> Love this vibe ✨</p><p><strong>noor_k:</strong> Hey everyone ❤️</p><p><strong>mira_fan:</strong> The lighting is gorgeous</p></div><form class="live-chat-form" id="live-chat-form"><input id="live-chat-input" maxlength="160" autocomplete="off" placeholder="Say something…" aria-label="Write a chat message"><button type="submit" aria-label="Send message"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 16-8-5 16-3-6-8-2Z"></path><path d="m12 14 8-10"></path></svg></button></form><div class="live-gifts" aria-label="Choose a room gift"><button type="button" data-live-gift="Rose" data-gift-cost="1"><span>🌹</span><b>Rose</b><small>1 coin</small></button><button type="button" data-live-gift="Kiss" data-gift-cost="10"><span>💋</span><b>Kiss</b><small>10 coins</small></button><button type="button" data-live-gift="Crown" data-gift-cost="50"><span>👑</span><b>Crown</b><small>50 coins</small></button><button type="button" data-live-gift="Diamond" data-gift-cost="100"><span>💎</span><b>Diamond</b><small>100 coins</small></button><button type="button" data-live-gift="Gift box" data-gift-cost="200"><span>🎁</span><b>Gift</b><small>200 coins</small></button></div><button type="button" class="live-send-gift" id="live-send-gift">🎁 <span>Send a gift</span><small><span id="live-coin-count">500</span> coins</small></button><p class="live-chat-note">Room interactions are saved on this device · demo coins have no cash value</p></aside>`;
    liveGrid.querySelector('.live-room-highlights')?.remove();
    liveGrid.querySelector('.live-stage-viewers')?.remove();
    liveGrid.querySelector('.live-room-monogram')?.remove();
    liveGrid.querySelector('.live-room-tag').innerHTML = '<i></i> ROOM PREVIEW';
    document.getElementById('live-chat-messages').innerHTML = '<p class="room-welcome-message">Welcome in. Keep the conversation respectful.</p>';
    const liveStageDemo = document.getElementById('live-stage-demo');
    liveStageDemo.innerHTML = '<span class="live-preview-camera-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="13" height="12" rx="3"></rect><path d="m16 10 5-3v10l-5-3"></path></svg></span><span class="live-preview-copy"><strong>Start a private camera preview</strong><small>Only visible on this device. Public streaming is not connected.</small></span>';
    const liveCameraButton = document.getElementById('live-camera-toggle');
    liveCameraButton.textContent = 'Preview camera';
    liveCameraButton.setAttribute('aria-label', 'Start a private camera preview');
    liveStageDemo.append(document.createTextNode(' '), liveCameraButton);
    const liveRoomArt = document.getElementById('live-room-art');
    const liveRoomTools = liveGrid.querySelector('.live-room-tools');
    const liveFullscreenButton = document.createElement('button');
    liveFullscreenButton.id = 'live-fullscreen';
    liveFullscreenButton.type = 'button';
    liveFullscreenButton.textContent = '⛶';
    liveFullscreenButton.setAttribute('aria-label', 'Toggle full screen');
    liveRoomTools.append(liveFullscreenButton);
    const liveSwitchCameraButton = document.createElement('button');
    liveSwitchCameraButton.id = 'live-switch-camera';
    liveSwitchCameraButton.type = 'button';
    liveSwitchCameraButton.textContent = '?';
    liveSwitchCameraButton.setAttribute('aria-label', 'Switch camera');
    liveSwitchCameraButton.title = 'Switch camera';
    liveSwitchCameraButton.hidden = true;
    liveRoomTools.append(liveSwitchCameraButton);
    const liveRoomMenu = document.getElementById('live-room-menu');
    const liveRoomOptions = document.createElement('div');
    liveRoomOptions.className = 'live-room-options';
    liveRoomOptions.id = 'live-room-options';
    liveRoomOptions.hidden = true;
    liveRoomOptions.innerHTML = '<button type="button" data-room-option="mute">Mute chat</button><button type="button" data-room-option="copy">Copy room link</button><button type="button" data-room-option="report">Report room</button><form class="live-report-form" hidden><label for="live-report-reason">Why are you reporting this room?</label><select id="live-report-reason" required><option value="">Choose a reason</option><option>Non-consensual content</option><option>Underage concern</option><option>Harassment or threats</option><option>Other safety concern</option></select><button type="submit">Save report</button></form>';
    liveGrid.querySelector('.live-chat-panel > header').append(liveRoomOptions);
    liveRoomMenu.setAttribute('aria-expanded', 'false');
    liveRoomMenu.setAttribute('aria-controls', liveRoomOptions.id);
    const followLiveButton = document.getElementById('follow-live');
    const followedLiveRooms = new Set(readStore('afterdark.followedLiveRooms', []));
    let activePreviewItem = null;
    let previewTrigger = null;
    let activeLiveCard = null;
    let liveChatMuted = false;
    function updateLiveFollowButton() {
      const following = activeLiveCard && followedLiveRooms.has(activeLiveCard.dataset.liveId);
      followLiveButton.textContent = following ? 'Following' : 'Follow';
      followLiveButton.setAttribute('aria-pressed', String(Boolean(following)));
    }
    function openLivePreview(card) {
      if (activeLiveCard && activeLiveCard !== card) stopLocalLivePreview();
      activeLiveCard = card;
      document.body.classList.add('live-room-open');
      const roomStatus = liveModal.querySelector('.live-topbar-status');
      roomStatus.lastChild.textContent = ' ROOM PREVIEW';
      roomStatus.classList.add('is-active');
      document.getElementById('live-modal-title').textContent = card.dataset.liveName;
      liveRoomArt.dataset.style = card.dataset.liveStyle;
      document.getElementById('live-stage-name').textContent = card.dataset.liveName;
      document.getElementById('live-stage-avatar').textContent = card.dataset.liveInitials;
      document.getElementById('live-chat-avatar').textContent = card.dataset.liveInitials;
      document.getElementById('live-stage-description').textContent = (card.querySelector('.live-card-kind')?.textContent || 'Creator room') + ' · Creator room';
      document.getElementById('live-chat-viewers').textContent = 'Local room';
      const roomTaglines = { 'mira-sol':'Good vibes only', 'jules-lane':"Let’s chill", 'studio-opal':'Dance with me', 'noor-k':'Talk time' };
      document.getElementById('live-stage-description').textContent = roomTaglines[card.dataset.liveId] || 'Join the conversation';
      const chatMessages = document.getElementById('live-chat-messages');
      chatMessages.replaceChildren();
      const welcome = document.createElement('p');
      welcome.className = 'room-welcome-message';
      welcome.textContent = 'Welcome in. Keep the conversation respectful.';
      chatMessages.append(welcome);
      const savedChat = readStore('afterdark.liveChat.' + card.dataset.liveId, []);
      savedChat.forEach(text => {
        const message = document.createElement('p');
        message.className = 'live-own-message';
        const sender = document.createElement('strong');
        sender.textContent = 'You: ';
        message.append(sender, document.createTextNode(text));
        chatMessages.append(message);
      });
      liveModal.hidden = false;
      liveRoomOptions.hidden = true;
      liveChatMuted = false;
      document.getElementById('live-chat-input').disabled = false;
      document.querySelector('#live-chat-form button').disabled = false;
      liveGrid.querySelector('[data-room-option="mute"]').textContent = 'Mute chat';
      selectedLiveGift = null;
      document.querySelectorAll('[data-live-gift]').forEach(gift => gift.classList.remove('selected'));
      document.getElementById('live-send-gift').querySelector('span').textContent = 'Send a gift';
      document.getElementById('live-room-menu').setAttribute('aria-expanded', 'false');
      document.getElementById('live-close').focus();
      updateLiveFollowButton();
    }
    function closeLivePreview() {
      stopLocalLivePreview();
      liveModal.hidden = true;
      document.body.classList.remove('live-room-open');
      const roomStatus = liveModal.querySelector('.live-topbar-status');
      roomStatus.lastChild.textContent = ' ROOM PREVIEW';
      roomStatus.classList.remove('is-active');
      if (activeLiveCard) activeLiveCard.focus();
      activeLiveCard = null;
      if (location.hash.startsWith('#live=')) history.replaceState(null, '', location.pathname + location.search);
    }
    document.querySelectorAll('.live-card').forEach(card => card.addEventListener('click', () => openLivePreview(card)));
    document.getElementById('join-live').addEventListener('click', () => {
      const firstLiveCard = document.querySelector('.live-card');
      if (firstLiveCard) openLivePreview(firstLiveCard);
    });
    document.querySelectorAll('[data-close-live]').forEach(button => button.addEventListener('click', closeLivePreview));
    function openLiveFromHash() {
      if (!location.hash.startsWith('#live=')) return false;
      let id = '';
      try { id = decodeURIComponent(location.hash.slice(6)); } catch { return false; }
      const card = Array.from(document.querySelectorAll('.live-card')).find(item => item.dataset.liveId === id);
      if (!card) return false;
      document.querySelector('.nav-item[data-tab="search"]').click();
      openLivePreview(card);
      return true;
    }
    if (location.hash.startsWith('#live=')) {
      if (gate.hidden) setTimeout(openLiveFromHash, 0);
      else document.getElementById('enter').addEventListener('click', openLiveFromHash, { once:true });
    }
    window.addEventListener('hashchange', () => {
      if (location.hash.startsWith('#live=')) openLiveFromHash();
      else if (!liveModal.hidden) closeLivePreview();
    });
    followLiveButton.addEventListener('click', () => {
      if (!activeLiveCard) return;
      const id = activeLiveCard.dataset.liveId;
      if (followedLiveRooms.has(id)) followedLiveRooms.delete(id);
      else followedLiveRooms.add(id);
      writeStore('afterdark.followedLiveRooms', Array.from(followedLiveRooms));
      updateLiveFollowButton();
      showToast(followedLiveRooms.has(id) ? 'You’re following ' + activeLiveCard.dataset.liveName : 'Unfollowed creator');
    });
    let selectedLiveGift = null;
    let liveCoins = Number(readStore('afterdark.liveCoins', 500)) || 0;
    let localLiveStream = null;
    let livePreviewRequest = 0;
    const liveCoinCount = document.getElementById('live-coin-count');
    liveCoinCount.textContent = String(liveCoins);
    document.querySelectorAll('[data-live-gift]').forEach(gift => gift.addEventListener('click', () => {
      document.querySelectorAll('[data-live-gift]').forEach(item => item.classList.remove('selected'));
      gift.classList.add('selected');
      selectedLiveGift = gift;
      document.getElementById('live-send-gift').querySelector('span').textContent = 'Send ' + gift.dataset.liveGift;
    }));
    document.getElementById('live-send-gift').addEventListener('click', () => {
      if (!selectedLiveGift) { showToast('Choose a gift first.'); return; }
      const cost = Number(selectedLiveGift.dataset.giftCost);
      if (liveCoins < cost) { showToast('You need more demo coins for that gift.'); return; }
      liveCoins -= cost;
      writeStore('afterdark.liveCoins', liveCoins);
      liveCoinCount.textContent = String(liveCoins);
      const giftName = selectedLiveGift.dataset.liveGift;
      const row = document.createElement('p');
      row.className = 'live-gift-message';
      row.textContent = 'You sent ' + giftName + ' to ' + (activeLiveCard?.dataset.liveName || 'the creator') + '!';
      document.getElementById('live-chat-messages').append(row);
      document.getElementById('live-chat-messages').scrollTop = Number.MAX_SAFE_INTEGER;
      const burst = document.createElement('span');
      burst.className = 'live-gift-burst';
      burst.textContent = selectedLiveGift.querySelector('span').textContent;
      document.getElementById('live-reaction-layer').append(burst);
      setTimeout(() => burst.remove(), 1800);
      showToast(giftName + ' sent');
    });
    function sendLiveHeart() {
      const layer = document.getElementById('live-reaction-layer');
      const heart = document.createElement('span');
      heart.className = 'live-reaction-heart';
      heart.textContent = Math.random() > .5 ? '♥' : '💋';
      heart.style.left = (18 + Math.random() * 64) + '%';
      layer.append(heart);
      setTimeout(() => heart.remove(), 1500);
    }
    document.getElementById('live-send-heart').addEventListener('click', sendLiveHeart);
    document.getElementById('live-room-art').addEventListener('dblclick', sendLiveHeart);
    let lastLiveTap = 0;
    liveRoomArt.addEventListener('pointerup', event => {
      if (event.pointerType !== 'touch' || event.target.closest('button')) return;
      const now = performance.now();
      if (now - lastLiveTap < 420) { sendLiveHeart(); lastLiveTap = 0; }
      else lastLiveTap = now;
    });
    liveFullscreenButton.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await liveRoomArt.requestFullscreen();
      } catch { showToast('Full screen is unavailable in this browser.'); }
    });
    liveRoomMenu.addEventListener('click', () => {
      liveRoomOptions.hidden = !liveRoomOptions.hidden;
      liveRoomMenu.setAttribute('aria-expanded', String(!liveRoomOptions.hidden));
    });
    liveRoomOptions.addEventListener('click', async event => {
      const button = event.target.closest('[data-room-option]');
      if (!button) return;
      if (button.dataset.roomOption === 'mute') {
        liveChatMuted = !liveChatMuted;
        document.getElementById('live-chat-input').disabled = liveChatMuted;
        document.querySelector('#live-chat-form button').disabled = liveChatMuted;
        button.textContent = liveChatMuted ? 'Unmute chat' : 'Mute chat';
        showToast(liveChatMuted ? 'Chat muted on this device' : 'Chat unmuted');
      } else if (button.dataset.roomOption === 'copy') {
        try {
          await navigator.clipboard.writeText(location.href.split('#')[0] + '#live=' + encodeURIComponent(activeLiveCard?.dataset.liveId || ''));
          showToast('Room link copied');
        } catch { showToast('Clipboard access is unavailable in this browser.'); }
      } else if (button.dataset.roomOption === 'report') {
        liveRoomOptions.querySelector('.live-report-form').hidden = false;
      }
    });
    liveRoomOptions.querySelector('.live-report-form').addEventListener('submit', event => {
      event.preventDefault();
      const reason = liveRoomOptions.querySelector('#live-report-reason').value;
      if (!reason || !activeLiveCard) return;
      const reports = readStore('afterdark.liveRoomReports', []);
      reports.push({ room:activeLiveCard.dataset.liveId, reason, createdAt:new Date().toISOString() });
      const reportStored = writeStore('afterdark.liveRoomReports', reports.slice(-50));
      event.currentTarget.reset();
      event.currentTarget.hidden = true;
      liveRoomOptions.hidden = true;
      showToast(reportStored ? 'Report saved on this device; it has not been sent to a review team.' : 'This browser could not save the report.');
    });
    async function stopLocalLivePreview() {
      livePreviewRequest += 1;
      if (localLiveStream) localLiveStream.getTracks().forEach(track => track.stop());
      localLiveStream = null;
      const video = document.getElementById('live-local-video');
      video.srcObject = null;
      video.hidden = true;
      document.getElementById('live-stage-demo').hidden = false;
      const cameraButton = document.getElementById('live-camera-toggle');
      if (cameraButton) { cameraButton.disabled = false; cameraButton.classList.remove('active'); cameraButton.textContent = 'Preview camera'; cameraButton.setAttribute('aria-label', 'Start local camera preview'); }
      const micButton = document.getElementById('live-mic-toggle');
      if (micButton) { micButton.classList.remove('active'); micButton.setAttribute('aria-pressed', 'false'); }
      const switchCameraButton = document.getElementById('live-switch-camera');
      if (switchCameraButton) { switchCameraButton.hidden = true; switchCameraButton.disabled = false; }
      if (cameraButton) {
        cameraButton.textContent = 'Preview camera';
        cameraButton.setAttribute('aria-label', 'Start a private camera preview');
        document.getElementById('live-stage-demo').append(document.createTextNode(' '), cameraButton);
      }
      liveRoomArt.classList.remove('local-preview');
      const roomStatus = liveModal.querySelector('.live-topbar-status');
      roomStatus.lastChild.textContent = ' ROOM PREVIEW';
    }
    document.getElementById('live-camera-toggle').addEventListener('click', async () => {
      if (localLiveStream) { stopLocalLivePreview(); showToast('Local camera preview stopped.'); return; }
      if (!navigator.mediaDevices?.getUserMedia) { showToast('Camera preview needs HTTPS or localhost and browser permission.'); return; }
      const requestId = ++livePreviewRequest;
      const button = document.getElementById('live-camera-toggle');
      button.disabled = true;
      button.textContent = 'Requesting camera…';
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video:true, audio:false });
        if (requestId !== livePreviewRequest || liveModal.hidden) { stream.getTracks().forEach(track => track.stop()); return; }
        localLiveStream = stream;
        const ownedStream = localLiveStream;
        ownedStream.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
          if (localLiveStream !== ownedStream) return;
          stopLocalLivePreview();
          showToast('Camera disconnected; private preview stopped.');
        }, { once:true }));
        const video = document.getElementById('live-local-video');
        video.srcObject = localLiveStream;
        video.hidden = false;
        document.getElementById('live-stage-demo').hidden = true;
        button.disabled = false; button.classList.add('active'); button.textContent = 'Stop preview'; button.setAttribute('aria-label', 'Stop local camera preview');
        document.querySelector('.live-room-tools').append(button);
        liveRoomArt.classList.add('local-preview');
        document.getElementById('live-switch-camera').hidden = false;
        const roomStatus = liveModal.querySelector('.live-topbar-status');
        roomStatus.lastChild.textContent = ' PRIVATE PREVIEW';
        showToast('Private camera preview started. It is visible only on this device.');
      } catch {
        if (requestId === livePreviewRequest) {
          button.disabled = false;
          button.textContent = 'Preview camera';
          button.setAttribute('aria-label', 'Start a private camera preview');
          showToast('Camera access was not granted. Check browser permissions.');
        }
      }
    });
    document.getElementById('live-switch-camera').addEventListener('click', async event => {
      const button = event.currentTarget;
      const previousStream = localLiveStream;
      if (!previousStream) { showToast('Start your private camera preview first.'); return; }
      button.disabled = true;
      try {
        const cameras = (await navigator.mediaDevices.enumerateDevices()).filter(device => device.kind === 'videoinput');
        const activeDeviceId = previousStream.getVideoTracks()[0]?.getSettings?.().deviceId;
        const activeIndex = cameras.findIndex(device => device.deviceId === activeDeviceId);
        if (cameras.length < 2) { showToast('Only one camera is available on this device.'); return; }
        const nextCamera = cameras[(activeIndex + 1 + cameras.length) % cameras.length];
        const nextStream = await navigator.mediaDevices.getUserMedia({ video:{ deviceId:{ exact:nextCamera.deviceId } }, audio:false });
        if (localLiveStream !== previousStream || liveModal.hidden) { nextStream.getTracks().forEach(track => track.stop()); return; }
        previousStream.getAudioTracks().forEach(track => nextStream.addTrack(track));
        const oldVideoTracks = previousStream.getVideoTracks();
        localLiveStream = nextStream;
        document.getElementById('live-local-video').srcObject = nextStream;
        nextStream.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
          if (localLiveStream !== nextStream) return;
          stopLocalLivePreview();
          showToast('Camera disconnected; private preview stopped.');
        }, { once:true }));
        oldVideoTracks.forEach(track => track.stop());
        showToast('Camera switched. Your preview is still private to this device.');
      } catch {
        if (localLiveStream === previousStream && !liveModal.hidden) showToast('Could not switch cameras. Check camera permissions.');
      } finally { button.disabled = false; }
    });
    document.getElementById('live-mic-toggle').addEventListener('click', async event => {
      const button = event.currentTarget;
      const on = button.getAttribute('aria-pressed') !== 'true';
      if (!localLiveStream) { showToast('Start your local camera preview before enabling the mic.'); return; }
      const ownedStream = localLiveStream;
      let audioTracks = localLiveStream.getAudioTracks();
      if (on && audioTracks.length === 0) {
        button.disabled = true;
        try {
          const audioStream = await navigator.mediaDevices.getUserMedia({ audio:true });
          if (localLiveStream !== ownedStream || liveModal.hidden) { audioStream.getTracks().forEach(track => track.stop()); return; }
          audioTracks = audioStream.getAudioTracks();
          audioTracks.forEach(track => {
            localLiveStream.addTrack(track);
            track.addEventListener('ended', () => {
              button.setAttribute('aria-pressed', 'false');
              button.classList.remove('active');
              showToast('Microphone disconnected.');
            }, { once:true });
          });
        } catch {
          if (localLiveStream === ownedStream && !liveModal.hidden) showToast('Microphone access was not granted. Check browser permissions.');
          return;
        }
        finally { button.disabled = false; }
      }
      button.setAttribute('aria-pressed', String(on));
      button.classList.toggle('active', on);
      audioTracks.forEach(track => { track.enabled = on; });
      showToast(on ? 'Microphone enabled for your private preview only.' : 'Microphone muted');
    });
    document.getElementById('live-chat-form').addEventListener('submit', event => {
      event.preventDefault();
      const input = document.getElementById('live-chat-input');
      const message = input.value.trim();
      if (!message) return;
      if (liveChatMuted) { showToast('Unmute chat before sending a message.'); return; }
      const row = document.createElement('p');
      row.className = 'live-own-message';
      const name = document.createElement('strong');
      name.textContent = 'You: ';
      row.append(name, document.createTextNode(message));
      const messages = document.getElementById('live-chat-messages');
      messages.append(row);
      messages.scrollTop = messages.scrollHeight;
      const roomKey = 'afterdark.liveChat.' + (activeLiveCard?.dataset.liveId || 'sample-room');
      const savedChat = readStore(roomKey, []);
      savedChat.push(message);
      writeStore(roomKey, savedChat.slice(-100));
      input.value = '';
      input.focus();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Tab' && !liveModal.hidden) {
        const focusable = Array.from(liveModal.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')).filter(el => !el.closest('[hidden]') && el.getClientRects().length);
        if (focusable.length) { const first=focusable[0], last=focusable[focusable.length-1]; if (event.shiftKey && (document.activeElement===first || !liveModal.contains(document.activeElement))) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && document.activeElement===last) { event.preventDefault(); first.focus(); } }
      }
      if (event.key === 'Escape' && !liveModal.hidden) {
        if (!liveRoomOptions.hidden) { liveRoomOptions.hidden = true; liveRoomMenu.setAttribute('aria-expanded', 'false'); }
        else closeLivePreview();
      }
    });
    function updatePreviewControls() {
      if (!activePreviewItem) return;
      const videoId = activePreviewItem.id;
      document.getElementById('preview-like').textContent = likedVideos.has(videoId) ? 'Liked' : 'Like';
      document.getElementById('preview-save').textContent = savedVideos.has(videoId) ? 'Download again' : 'Download';
    }
    function renderSimilarPreviews(currentItem) {
      const list = document.getElementById('preview-related-list');
      const items = Array.from(document.querySelectorAll('.feed-item')).filter(item => item !== currentItem);
      items.sort((a, b) => Number(b.dataset.category === currentItem.dataset.category) - Number(a.dataset.category === currentItem.dataset.category));
      list.replaceChildren();
      items.slice(0, 8).forEach(item => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'preview-related-card';
        button.setAttribute('aria-label', 'Play next: ' + item.querySelector('.feed-copy h3').textContent);
        const art = document.createElement('span');
        art.className = 'preview-related-art';
        art.dataset.category = item.dataset.category;
        const copy = document.createElement('span');
        copy.className = 'preview-related-copy';
        const title = document.createElement('strong');
        title.textContent = item.querySelector('.feed-copy h3').textContent;
        const meta = document.createElement('small');
        meta.textContent = item.dataset.category + ' · ' + formatViewCount(Number(item.dataset.views)) + ' views';
        copy.append(title, meta);
        button.append(art, copy);
        button.addEventListener('click', () => openPreview(item, previewTrigger));
        list.append(button);
      });
    }
    const previewQuality = document.getElementById('preview-quality');
    const previewSpeed = document.getElementById('preview-speed');
    previewQuality.value = readStore('afterdark.previewQuality', 'auto');
    previewSpeed.value = readStore('afterdark.previewSpeed', '1');
    previewQuality.addEventListener('change', () => writeStore('afterdark.previewQuality', previewQuality.value));
    previewSpeed.addEventListener('change', () => writeStore('afterdark.previewSpeed', previewSpeed.value));
    function openPreview(item, trigger) {
      activePreviewItem = item;
      previewTrigger = trigger;
      document.getElementById('preview-category').textContent = item.dataset.category;
      document.getElementById('preview-title').textContent = item.querySelector('.feed-copy h3').textContent;
      document.getElementById('preview-description').textContent = item.querySelector('.feed-copy p').textContent;
      document.getElementById('preview-metrics').textContent = formatViewCount(Number(item.dataset.views)) + ' views · ' + item.dataset.durationMinutes + ' min';
      previewArt.dataset.category = item.dataset.category;
      renderSimilarPreviews(item);
      previewModal.hidden = false;
      document.getElementById('preview-close').focus();
      updatePreviewControls();
    }
    function closePreview() {
      previewModal.hidden = true;
      activePreviewItem = null;
      if (previewTrigger) previewTrigger.focus();
    }
    document.querySelectorAll('[data-close-preview]').forEach(button => button.addEventListener('click', closePreview));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !liveModal.hidden) closeLivePreview();
      if (event.key === 'Escape' && !previewModal.hidden) closePreview();
    });
    document.getElementById('preview-like').addEventListener('click', () => {
      activePreviewItem?.querySelector('.feed-action.like')?.click();
      updatePreviewControls();
    });
    document.getElementById('preview-save').addEventListener('click', () => {
      activePreviewItem?.querySelector('.save-video')?.click();
      updatePreviewControls();
    });
    document.getElementById('preview-open-feed').addEventListener('click', () => {
      const item = activePreviewItem;
      if (!item) return;
      closePreview();
      document.querySelector('.nav-item[data-tab="home"]').click();
      item.scrollIntoView({ behavior:'smooth', block:'start' });
    });
    document.getElementById('preview-comments').addEventListener('click', () => {
      const item = activePreviewItem;
      if (!item) return;
      closePreview();
      document.querySelector('.nav-item[data-tab="home"]').click();
      item.scrollIntoView({ behavior:'smooth', block:'start' });
      item.querySelector('.open-comments')?.click();
    });
    let selectedFilter = 'all';
    let selectedSort = 'recommended';
    let activeGenre = '';
    const videoCarousel = document.getElementById('video-carousel');
    const videoCarouselEmpty = document.getElementById('video-carousel-empty');
    function renderFeaturedCarousel(items) {
      videoCarousel.replaceChildren();
      videoCarouselEmpty.hidden = items.length > 0;
      if (!items.length) {
        videoCarouselEmpty.textContent = activeGenre
          ? `No approved preview cards are connected for ${activeGenre} yet.`
          : 'No matching video previews found.';
        return;
      }
      items.forEach(item => {
        const card = document.createElement('button');
        card.className = 'video-preview-card';
        card.type = 'button';
        card.setAttribute('aria-label', 'Open preview: ' + item.querySelector('.feed-copy h3').textContent);
        const art = document.createElement('span');
        art.className = 'video-preview-art';
        art.dataset.category = item.dataset.category;
        const category = document.createElement('span');
        category.className = 'video-preview-category';
        category.textContent = item.dataset.category;
        const play = document.createElement('span');
        play.className = 'video-preview-play';
        play.setAttribute('aria-hidden', 'true');
        play.innerHTML = '<svg viewBox="0 0 24 24"><path d="m9 6 10 6-10 6z"></path></svg>';
        art.append(category, play);
        const copy = document.createElement('span');
        copy.className = 'video-preview-copy';
        const title = document.createElement('strong');
        title.textContent = item.querySelector('.feed-copy h3').textContent;
        const metrics = document.createElement('span');
        metrics.className = 'video-preview-metrics';
        const views = document.createElement('span');
        views.textContent = formatViewCount(Number(item.dataset.views)) + ' views';
        const duration = document.createElement('span');
        duration.textContent = item.dataset.durationMinutes + ' min';
        metrics.append(views, duration);
        copy.append(title, metrics);
        card.append(art, copy);
        card.addEventListener('click', () => openPreview(item, card));
        videoCarousel.append(card);
      });
    }
    function renderSearchResults() {
      const query = searchInput.value.trim().toLowerCase();
      const matches = Array.from(document.querySelectorAll('.feed-item')).filter(item => {
        const searchable = (item.querySelector('.feed-copy').textContent + ' ' + item.dataset.category).toLowerCase();
        const categoryMatch = selectedFilter === 'all' || (selectedFilter === 'saved' ? savedVideos.has(item.id) : item.dataset.category === selectedFilter);
        return (!query || searchable.includes(query)) && categoryMatch;
      });
      if (selectedSort === 'az') matches.sort((a, b) => a.querySelector('.feed-copy h3').textContent.localeCompare(b.querySelector('.feed-copy h3').textContent));
      if (selectedSort === 'za') matches.sort((a, b) => b.querySelector('.feed-copy h3').textContent.localeCompare(a.querySelector('.feed-copy h3').textContent));
      renderFeaturedCarousel(matches);
      resultsCount.textContent = matches.length + ' preview result' + (matches.length === 1 ? '' : 's');
      searchResults.replaceChildren();
      if (!matches.length) {
        const empty = document.createElement('p');
        empty.className = 'search-empty';
        empty.textContent = activeGenre
          ? `No approved preview listings are connected for ${activeGenre} yet.`
          : 'No matching previews found.';
        searchResults.append(empty);
        return;
      }
      matches.forEach(item => {
        const result = document.createElement('article');
        result.className = 'search-result';
        const openButton = document.createElement('button');
        openButton.className = 'search-open';
        openButton.type = 'button';
        openButton.setAttribute('aria-label', 'Quick preview: ' + item.querySelector('.feed-copy h3').textContent);
        const art = document.createElement('span');
        art.className = 'search-art';
        art.dataset.category = item.dataset.category;
        const badge = document.createElement('span');
        badge.textContent = 'QUICK PREVIEW';
        art.append(badge);
        const copy = document.createElement('span');
        copy.className = 'search-card-copy';
        const title = document.createElement('strong');
        title.textContent = item.querySelector('.feed-copy h3').textContent;
        const details = document.createElement('small');
        details.textContent = item.dataset.category + ' ? ' + item.querySelector('.feed-copy p').textContent;
        const metrics = document.createElement('span');
        metrics.className = 'search-card-metrics';
        const views = document.createElement('span');
        views.textContent = formatViewCount(Number(item.dataset.views)) + ' views';
        const duration = document.createElement('span');
        duration.textContent = item.dataset.durationMinutes + ' min';
        metrics.append(views, duration);
        copy.append(title, details, metrics);
        openButton.append(art, copy);
        openButton.addEventListener('click', () => openPreview(item, openButton));

        const actions = document.createElement('div');
        actions.className = 'search-card-actions';
        const likeButton = document.createElement('button');
        likeButton.className = 'search-card-action';
        likeButton.type = 'button';
        likeButton.innerHTML = '<span class="card-action-icon" aria-hidden="true">&#8962;</span><span>Like</span>';
        const saveButton = document.createElement('button');
        saveButton.className = 'search-card-action';
        saveButton.type = 'button';
        saveButton.innerHTML = '<img class="download-action-icon" src="./download icon.jpeg" alt="" aria-hidden="true"><span>Download</span>';
        const syncActions = () => {
          const liked = item.querySelector('.feed-action.like').dataset.liked === 'true';
          const saved = item.querySelector('.save-video').dataset.saved === 'true';
          likeButton.classList.toggle('active', liked);
          saveButton.classList.toggle('active', saved);
          likeButton.lastElementChild.textContent = liked ? 'Liked' : 'Like';
          saveButton.lastElementChild.textContent = saved ? 'Downloaded' : 'Download';
          likeButton.setAttribute('aria-pressed', String(liked));
          saveButton.setAttribute('aria-pressed', String(saved));
        };
        likeButton.addEventListener('click', () => {
          item.querySelector('.feed-action.like').click();
          syncActions();
        });
        saveButton.addEventListener('click', () => {
          item.querySelector('.save-video').click();
          syncActions();
          if (selectedFilter === 'saved' && !savedVideos.has(item.id)) renderSearchResults();
        });
        syncActions();
        actions.append(likeButton, saveButton);
        result.append(openButton, actions);
        searchResults.append(result);
      });
    }
    sortResults.addEventListener('change', () => {
      selectedSort = sortResults.value;
      renderSearchResults();
    });
    document.querySelectorAll('.view-button').forEach(button => {
      button.addEventListener('click', () => {
        const compact = button.dataset.view === 'compact';
        searchResults.classList.toggle('compact-view', compact);
        document.querySelectorAll('.view-button').forEach(view => {
          const active = view === button;
          view.classList.toggle('active', active);
          view.setAttribute('aria-pressed', String(active));
        });
      });
    });
    const channelAbout = document.getElementById('channel-about');
    document.querySelectorAll('.channel-tab').forEach(button => {
      button.addEventListener('click', () => {
        const tab = button.dataset.channelTab;
        document.querySelectorAll('.channel-tab').forEach(item => {
          const active = item === button;
          item.classList.toggle('active', active);
          item.setAttribute('aria-pressed', String(active));
        });
        channelAbout.hidden = tab !== 'about';
        if (tab === 'about') return;
        selectedFilter = tab === 'collections' ? 'Curated scenes' : 'all';
        searchInput.value = '';
        document.querySelectorAll('.topic-chip').forEach(chip => chip.classList.toggle('active', chip.dataset.filter === selectedFilter));
        renderSearchResults();
        document.querySelector('.nav-item[data-tab="search"]').click();
      });
    });
    searchInput.addEventListener('input', () => {
      activeGenre = '';
      document.querySelectorAll('.genre-card').forEach(card => card.setAttribute('aria-pressed', 'false'));
      renderSearchResults();
    });
    const featuredVideosPanel = document.querySelector('.featured-videos-panel');
    const previewAutoplayButton = document.getElementById('preview-autoplay');
    let genrePageActive = false;
    let previewCarouselInView = false;
    let previewHovering = false;
    let previewFocusWithin = false;
    let previewAutoplayEnabled = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let previewAutoplayTimer;
    function updatePreviewCarouselAutoplay() {
      clearInterval(previewAutoplayTimer);
      previewAutoplayButton.textContent = previewAutoplayEnabled ? 'Pause' : 'Play';
      previewAutoplayButton.setAttribute('aria-label', previewAutoplayEnabled ? 'Pause automatic video sliding' : 'Start automatic video sliding');
      previewAutoplayButton.setAttribute('aria-pressed', String(previewAutoplayEnabled));
      if (!previewAutoplayEnabled || !genrePageActive || !previewCarouselInView || document.hidden || !previewModal.hidden || previewHovering || previewFocusWithin) return;
      previewAutoplayTimer = setInterval(() => {
        const firstCard = videoCarousel.querySelector('.video-preview-card');
        if (!firstCard) return;
        const maxScroll = videoCarousel.scrollWidth - videoCarousel.clientWidth;
        if (maxScroll <= 2) return;
        if (videoCarousel.scrollLeft >= maxScroll - 4) videoCarousel.scrollTo({ left:0, behavior:'smooth' });
        else {
          const gap = parseFloat(getComputedStyle(videoCarousel).columnGap) || 0;
          videoCarousel.scrollBy({ left:firstCard.getBoundingClientRect().width + gap, behavior:'smooth' });
        }
      }, 3600);
    }
    function setGenrePageActive(active) {
      genrePageActive = active;
      requestAnimationFrame(() => {
        updatePreviewCarouselAutoplay();
      });
    }
    previewAutoplayButton.addEventListener('click', () => {
      previewAutoplayEnabled = !previewAutoplayEnabled;
      updatePreviewCarouselAutoplay();
    });
    featuredVideosPanel.addEventListener('pointerenter', () => { previewHovering = true; updatePreviewCarouselAutoplay(); });
    featuredVideosPanel.addEventListener('pointerleave', () => { previewHovering = false; updatePreviewCarouselAutoplay(); });
    featuredVideosPanel.addEventListener('focusin', () => { previewFocusWithin = true; updatePreviewCarouselAutoplay(); });
    featuredVideosPanel.addEventListener('focusout', () => {
      setTimeout(() => {
        previewFocusWithin = featuredVideosPanel.contains(document.activeElement);
        updatePreviewCarouselAutoplay();
      }, 0);
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        previewCarouselInView = entries[0].isIntersecting;
        updatePreviewCarouselAutoplay();
      }, { threshold:.15 }).observe(featuredVideosPanel);
    }
    document.addEventListener('visibilitychange', updatePreviewCarouselAutoplay);
    updatePreviewCarouselAutoplay();
    document.querySelectorAll('.genre-card').forEach(button => {
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => {
        activeGenre = button.querySelector('.genre-name').textContent;
        searchInput.value = button.dataset.searchTerm;
        selectedFilter = 'all';
        document.querySelectorAll('.topic-chip').forEach(chip => chip.classList.toggle('active', chip.dataset.filter === 'all'));
        document.querySelectorAll('.genre-card').forEach(card => card.setAttribute('aria-pressed', String(card === button)));
        renderSearchResults();
        document.getElementById('featured-preview-heading').scrollIntoView({ behavior:'smooth', block:'start' });
      });
    });
    document.querySelectorAll('.topic-chip').forEach(button => {
      button.addEventListener('click', () => {
        activeGenre = '';
        document.querySelectorAll('.genre-card').forEach(card => card.setAttribute('aria-pressed', 'false'));
        selectedFilter = button.dataset.filter;
        document.querySelectorAll('.topic-chip').forEach(chip => chip.classList.toggle('active', chip === button));
        renderSearchResults();
      });
    });
    renderSearchResults();
    document.getElementById('crave-surprise').addEventListener('click', () => {
      const options = searchResults.querySelectorAll('.search-open');
      if (!options.length) {
        document.querySelector('.results-heading').scrollIntoView({ behavior:'smooth', block:'start' });
        return;
      }
      const choice = options[Math.floor(Math.random() * options.length)];
      choice.scrollIntoView({ behavior:'smooth', block:'center' });
      choice.click();
    });

    // Nudes stories are private to this browser and expire after 24 hours.
    const nudesCameraModal = document.getElementById('nudes-camera-modal');
    const nudesCameraVideo = document.getElementById('nudes-camera-video');
    const nudesCameraCapture = document.getElementById('nudes-camera-capture');
    const nudesCameraStatus = document.getElementById('nudes-camera-status');
    const nudesCameraControls = document.getElementById('nudes-camera-controls');
    const nudesCameraReview = document.getElementById('nudes-camera-review');
    const nudesStoryViewer = document.getElementById('nudes-story-viewer');
    const nudesViewerContent = document.getElementById('nudes-viewer-content');
    const nudesViewerCopy = document.getElementById('nudes-viewer-copy');
    const nudesViewerProgress = document.querySelector('.nudes-viewer-progress i');
    let nudesCameraStream = null;
    let nudesCameraRequest = 0;
    let nudesFacingMode = 'user';
    let capturedSnap = '';
    let ownStorySnaps = [];
    let ownStoriesReady = Promise.resolve([]);
    let activeStorySnaps = [];
    let activeStoryIndex = 0;
    let storyTimer;
    let storyExpiryTimer;
    const followedStoryHandles = new Set(readStore('afterdark.nudesFollowing', []));
    const sampleStories = {
      mira: { name:'Mira Sol', handle:'@mira.sol', copy:'A little glimpse into a slower evening.', background:'radial-gradient(ellipse at 55% 35%,#a76578,#432638 61%,#17151b)' },
      jules: { name:'Jules & Lane', handle:'@jules.lane', copy:'Behind the scenes, in soft light.', background:'radial-gradient(ellipse at 68% 28%,#8a66b1,#392854 58%,#17151b)' },
      opal: { name:'Opal', handle:'@opal.afterhours', copy:'A quiet Sunday, just for you.', background:'radial-gradient(ellipse at 40% 32%,#c28261,#533431 57%,#17151b)' },
      noor: { name:'Noor K.', handle:'@noor.k', copy:'Checking out, taking my time.', background:'radial-gradient(ellipse at 62% 30%,#6673ae,#302c56 58%,#17151b)' },
      mila: { name:'Mila Rose', handle:'@mila.rose', copy:'A note from a soft kind of day.', background:'radial-gradient(ellipse at 40% 30%,#a2788e,#443149 58%,#17151b)' },
    };
    function stopNudesCamera() {
      nudesCameraRequest++;
      if (nudesCameraStream) nudesCameraStream.getTracks().forEach(track => track.stop());
      nudesCameraStream = null;
      nudesCameraVideo.srcObject = null;
    }
    async function startNudesCamera() {
      stopNudesCamera();
      const requestId = ++nudesCameraRequest;
      nudesCameraStatus.textContent = 'Requesting camera access…';
      if (!navigator.mediaDevices?.getUserMedia) {
        nudesCameraStatus.textContent = 'Camera needs localhost or HTTPS. Choose a photo from Gallery instead.';
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:{ ideal:nudesFacingMode }, width:{ ideal:1080 }, height:{ ideal:1920 } }, audio:false });
        if (requestId !== nudesCameraRequest || nudesCameraModal.hidden) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        nudesCameraStream = stream;
        nudesCameraVideo.srcObject = nudesCameraStream;
        nudesCameraVideo.hidden = false;
        nudesCameraCapture.hidden = true;
        nudesCameraStatus.textContent = 'Camera preview stays on this device.';
      } catch (error) {
        nudesCameraStatus.textContent = error?.name === 'NotAllowedError'
          ? 'Camera access was blocked. Allow it in your browser or choose a photo from Gallery.'
          : 'Camera unavailable on this device. You can still choose a photo from Gallery.';
      }
    }
    function openNudesCamera() {
      capturedSnap = '';
      nudesCameraModal.hidden = false;
      nudesCameraReview.hidden = true;
      nudesCameraControls.hidden = false;
      document.getElementById('nudes-snap-caption').value = '';
      startNudesCamera();
    }
    function closeNudesCamera() {
      stopNudesCamera();
      nudesCameraModal.hidden = true;
      capturedSnap = '';
      document.getElementById('nudes-gallery-input').value = '';
    }
    function showSnapReview(dataUrl) {
      if (!dataUrl) return;
      capturedSnap = dataUrl;
      nudesCameraCapture.src = dataUrl;
      nudesCameraCapture.hidden = false;
      nudesCameraVideo.hidden = true;
      nudesCameraControls.hidden = true;
      nudesCameraReview.hidden = false;
      stopNudesCamera();
      nudesCameraStatus.textContent = 'Preview your snap before adding it to your story.';
    }
    document.getElementById('nudes-own-story').addEventListener('click', async () => {
      await ownStoriesReady;
      if (ownStorySnaps.length) openNudesStory(ownStorySnaps, 0);
      else openNudesCamera();
    });
    document.querySelectorAll('[data-camera-close]').forEach(button => button.addEventListener('click', closeNudesCamera));
    document.getElementById('nudes-shutter').addEventListener('click', () => {
      if (!nudesCameraStream || nudesCameraVideo.readyState < 2) {
        showToast('Allow camera access or choose a photo from Gallery.');
        return;
      }
      const canvas = document.createElement('canvas');
      const width = nudesCameraVideo.videoWidth || 720;
      const height = nudesCameraVideo.videoHeight || 1280;
      const scale = Math.min(1, 1440 / Math.max(width, height));
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      canvas.getContext('2d').drawImage(nudesCameraVideo, 0, 0, canvas.width, canvas.height);
      showSnapReview(canvas.toDataURL('image/jpeg', .88));
    });
    document.getElementById('nudes-gallery-input').addEventListener('change', event => {
      const file = event.target.files?.[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) { showToast('Choose an image for your story.'); return; }
      if (file.size > 12 * 1024 * 1024) { showToast('Choose an image under 12 MB.'); return; }
      const reader = new FileReader();
      reader.onload = () => showSnapReview(String(reader.result || ''));
      reader.onerror = () => showToast('That image could not be opened. Try another one.');
      reader.readAsDataURL(file);
    });
    async function switchNudesCamera() {
      nudesFacingMode = nudesFacingMode === 'user' ? 'environment' : 'user';
      await startNudesCamera();
    }
    document.getElementById('nudes-camera-flip').addEventListener('click', switchNudesCamera);
    document.getElementById('nudes-camera-switch').addEventListener('click', switchNudesCamera);
    document.getElementById('nudes-review-retake').addEventListener('click', () => {
      nudesCameraReview.hidden = true;
      nudesCameraControls.hidden = false;
      nudesCameraCapture.hidden = true;
      startNudesCamera();
    });
    document.getElementById('nudes-review-post').addEventListener('click', async event => {
      const button = event.currentTarget;
      if (!capturedSnap || button.dataset.storyPosting === 'true') return;
      button.dataset.storyPosting = 'true';
      button.disabled = true;
      try {
        const createdAt = Date.now();
        const id = button.dataset.storyPostId || (crypto.randomUUID ? crypto.randomUUID() : `story-${createdAt}-${Math.random().toString(36).slice(2)}`);
        button.dataset.storyPostId = id;
        await window.NudesStoryStorage.save({
          id,
          image: capturedSnap,
          copy: document.getElementById('nudes-snap-caption').value.trim(),
          createdAt
        });
        ownStorySnaps = await window.NudesStoryStorage.list();
        updateOwnStoryCard();
        closeNudesCamera();
        showToast('Added to My Story. It expires automatically after 24 hours.');
      } catch (error) {
        showToast(error.message || 'This story could not be saved. Try again.');
      } finally {
        delete button.dataset.storyPosting;
        delete button.dataset.storyPostId;
        button.disabled = false;
      }
    });
    function updateOwnStoryCard() {
      const art = document.querySelector('#nudes-own-story .nudes-story-art');
      if (!ownStorySnaps.length) {
        art.style.backgroundImage = '';
        art.classList.remove('has-own-snap');
        document.querySelector('#nudes-own-story .nudes-story-handle').textContent = 'Add a nude';
        document.getElementById('nudes-own-story').setAttribute('aria-label', 'Add to your story');
        return;
      }
      const latestStory = ownStorySnaps[ownStorySnaps.length - 1];
      art.style.backgroundImage = `url("${latestStory.image}")`;
      art.classList.add('has-own-snap');
      const firstExpiry = Math.min(...ownStorySnaps.map(story => Number(story.expiresAt)));
      const hoursLeft = Math.max(1, Math.ceil((firstExpiry - Date.now()) / 3600000));
      document.querySelector('#nudes-own-story .nudes-story-handle').textContent = `${ownStorySnaps.length} ${ownStorySnaps.length === 1 ? 'snap' : 'snaps'} · expires in ${hoursLeft}h`;
      document.getElementById('nudes-own-story').setAttribute('aria-label', 'View your ' + ownStorySnaps.length + ' story snaps');
      scheduleOwnStoryExpiry();
    }
    function scheduleOwnStoryExpiry() {
      clearTimeout(storyExpiryTimer);
      if (!ownStorySnaps.length) return;
      const nextExpiry = Math.min(...ownStorySnaps.map(story => Number(story.expiresAt)));
      storyExpiryTimer = setTimeout(async () => {
        try { ownStorySnaps = await window.NudesStoryStorage.list(); }
        catch (error) { console.warn('Expired stories could not be refreshed.', error); }
        updateOwnStoryCard();
      }, Math.max(0, nextExpiry - Date.now()) + 20);
    }
    ownStoriesReady = window.NudesStoryStorage.list().then(stories => {
      ownStorySnaps = stories;
      updateOwnStoryCard();
      return stories;
    }).catch(error => {
      console.warn('Private stories could not be loaded.', error);
      return [];
    });
    function openNudesStory(snaps, index = 0) {
      activeStorySnaps = snaps;
      activeStoryIndex = Math.max(0, Math.min(index, snaps.length - 1));
      nudesStoryViewer.hidden = false;
      renderNudesStory();
    }
    function renderNudesStory() {
      clearTimeout(storyTimer);
      const snap = activeStorySnaps[activeStoryIndex];
      if (!snap) { nudesStoryViewer.hidden = true; return; }
      document.getElementById('nudes-viewer-name').textContent = snap.name || 'My Story';
      if (snap.own && Number(snap.expiresAt) <= Date.now()) {
        void window.NudesStoryStorage.remove(snap.id);
        ownStorySnaps = ownStorySnaps.filter(story => story.id !== snap.id);
        updateOwnStoryCard();
        moveNudesStory(1);
        return;
      }
      if (snap.own && snap.createdAt) {
        const hours = Math.max(0, Math.floor((Date.now() - Number(snap.createdAt)) / 3600000));
        document.getElementById('nudes-viewer-time').textContent = hours < 1 ? 'Just now · expires in 24h' : `${hours}h ago · expires in ${Math.max(1, 24 - hours)}h`;
      } else {
        document.getElementById('nudes-viewer-time').textContent = snap.time || 'Today';
      }
      const followButton = document.getElementById('nudes-viewer-follow');
      followButton.hidden = !snap.handle;
      followButton.textContent = followedStoryHandles.has(snap.handle) ? 'Following' : 'Follow';
      followButton.setAttribute('aria-pressed', String(followedStoryHandles.has(snap.handle)));
      nudesViewerCopy.textContent = snap.copy || '';
      nudesViewerContent.classList.toggle('has-snap', Boolean(snap.image));
      nudesViewerContent.style.backgroundImage = snap.image ? `url("${snap.image}")` : (snap.background || '');
      nudesViewerProgress.classList.remove('playing');
      void nudesViewerProgress.offsetWidth;
      nudesViewerProgress.classList.add('playing');
      storyTimer = setTimeout(() => moveNudesStory(1), 8000);
    }
    function moveNudesStory(direction) {
      const next = activeStoryIndex + direction;
      if (next < 0) { nudesStoryViewer.hidden = true; clearTimeout(storyTimer); return; }
      if (next >= activeStorySnaps.length) { nudesStoryViewer.hidden = true; clearTimeout(storyTimer); return; }
      activeStoryIndex = next;
      renderNudesStory();
    }
    document.querySelectorAll('[data-story-close]').forEach(button => button.addEventListener('click', () => { nudesStoryViewer.hidden = true; clearTimeout(storyTimer); }));
    document.getElementById('nudes-viewer-prev').addEventListener('click', () => moveNudesStory(-1));
    document.getElementById('nudes-viewer-next').addEventListener('click', () => moveNudesStory(1));
    document.getElementById('nudes-viewer-react').addEventListener('click', event => {
      const button = event.currentTarget;
      const reacted = button.dataset.reacted === 'true';
      button.dataset.reacted = String(!reacted);
      button.textContent = reacted ? '♡' : '♥';
      button.style.color = reacted ? '' : '#ff5268';
    });
    document.getElementById('nudes-viewer-send').addEventListener('click', () => {
      const reply = document.getElementById('nudes-viewer-reply');
      if (!reply.value.trim()) return;
      reply.value = '';
      showToast('Story replies need a connected account.');
    });
    document.getElementById('nudes-viewer-more').addEventListener('click', () => showToast('Story reporting and creator controls need the connected safety service.'));
    document.getElementById('nudes-viewer-follow').addEventListener('click', event => {
      const handle = activeStorySnaps[activeStoryIndex]?.handle;
      if (!handle) return;
      if (followedStoryHandles.has(handle)) followedStoryHandles.delete(handle);
      else followedStoryHandles.add(handle);
      writeStore('afterdark.nudesFollowing', Array.from(followedStoryHandles));
      event.currentTarget.textContent = followedStoryHandles.has(handle) ? 'Following' : 'Follow';
      event.currentTarget.setAttribute('aria-pressed', String(followedStoryHandles.has(handle)));
      filterNudesDiscovery(nudesSearchInput.value);
    });
    document.querySelectorAll('[data-story-id]').forEach(button => button.addEventListener('click', () => {
      const storyList = Object.values(sampleStories).map(story => ({ ...story, time:'Today' }));
      const storyIndex = Object.keys(sampleStories).indexOf(button.dataset.storyId);
      if (storyIndex < 0) return;
      button.querySelector('.nudes-story-ring')?.classList.remove('nudes-unseen');
      openNudesStory(storyList, storyIndex);
    }));
    const nudesSearch = document.getElementById('nudes-search');
    const nudesSearchInput = document.getElementById('nudes-search-input');
    document.getElementById('nudes-search-toggle').addEventListener('click', () => { nudesSearch.hidden = false; nudesSearchInput.focus(); });
    document.getElementById('nudes-search-close').addEventListener('click', () => { nudesSearch.hidden = true; nudesSearchInput.value = ''; filterNudesDiscovery(''); });
    const nudesHandlesByName = { 'Mira Sol':'@mira.sol', 'Jules & Lane':'@jules.lane', 'Opal':'@opal.afterhours', 'Noor K.':'@noor.k', 'Mila Rose':'@mila.rose' };
    document.getElementById('nudes-empty-search').textContent = 'No Nudes posts match these filters yet.';
    let activeNudesTopic = 'all';
    function filterNudesDiscovery(query) {
      const normalized = query.trim().toLowerCase();
      let visible = 0;
      const followingOnly = discoveryModes[discoveryModeIndex] === 'Following';
      document.querySelectorAll('.nudes-discover-card').forEach(card => {
        const creatorHandle = nudesHandlesByName[card.dataset.discoverCreator];
        const matchesQuery = !normalized || (card.textContent + ' ' + card.dataset.discoverCreator + ' ' + (creatorHandle || '')).toLowerCase().includes(normalized);
        const tags = (card.dataset.nudesTags || 'portraits').split(',');
        const hasSaved = typeof getCreatorPhotos === 'function' && getCreatorPhotos(card.dataset.discoverCreator).some(photo => savedNudesPins.has(photo.id));
        const matchesTopic = activeNudesTopic === 'all' || (activeNudesTopic === 'saved' ? hasSaved : tags.includes(activeNudesTopic));
        const matches = matchesQuery && matchesTopic && !blockedNudesCreators.has(creatorHandle) && (!followingOnly || followedStoryHandles.has(creatorHandle));
        card.hidden = !matches;
        if (matches) visible++;
      });
      document.querySelectorAll('[data-story-id]').forEach(card => {
        const matchesQuery = !normalized || (card.textContent + ' ' + card.dataset.storyHandle).toLowerCase().includes(normalized);
        const matchesTopic = activeNudesTopic === 'all' || activeNudesTopic === 'new' || activeNudesTopic === 'popular' || activeNudesTopic === 'portraits' || activeNudesTopic === 'saved' || activeNudesTopic === 'lingerie' || activeNudesTopic === 'behind the scenes';
        const matches = matchesQuery && matchesTopic && !blockedNudesCreators.has(card.dataset.storyHandle) && (!followingOnly || followedStoryHandles.has(card.dataset.storyHandle));
        card.hidden = !matches;
        if (matches) visible++;
      });
      document.getElementById('nudes-empty-search').hidden = visible > 0;
    }
    nudesSearchInput.addEventListener('input', () => filterNudesDiscovery(nudesSearchInput.value));
    let nudesStoryAudience = readStore('afterdark.nudesStoryAudience','Friends');
    document.getElementById('nudes-story-privacy').textContent = nudesStoryAudience;
    document.getElementById('nudes-story-privacy').addEventListener('click', event => {
      const button = event.currentTarget;
      nudesStoryAudience = nudesStoryAudience === 'Friends' ? 'Only me' : 'Friends';
      button.textContent = nudesStoryAudience;
      writeStore('afterdark.nudesStoryAudience', nudesStoryAudience);
      showToast(button.textContent === 'Only me' ? 'Story audience set to Only me for this demo.' : 'Story audience set to Friends for this demo.');
    });
    const discoveryModes = ['For you','Following','Recent'];
    let discoveryModeIndex = 0;
    document.getElementById('nudes-discover-filter').addEventListener('click', event => {
      discoveryModeIndex = (discoveryModeIndex + 1) % discoveryModes.length;
      event.currentTarget.innerHTML = `${discoveryModes[discoveryModeIndex]} <span aria-hidden="true">⌄</span>`;
      filterNudesDiscovery(nudesSearchInput.value);
      showToast(discoveryModes[discoveryModeIndex] + ' stories selected.');
    });
    document.getElementById('nudes-profile').addEventListener('click', () => {
      document.querySelector('.nav-item[data-tab="upload"]').click();
      setCreatorView('profile');
    });
    document.getElementById('nudes-notifications').addEventListener('click', () => showToast('You’re all caught up.'));
    document.getElementById('nudes-add-friends').addEventListener('click', () => { nudesSearch.hidden = false; nudesSearchInput.focus(); showToast('Search for creators to find people to follow.'); });
    const nudesUserControls = document.createElement('div');
    nudesUserControls.className = 'nudes-user-controls';
    nudesUserControls.hidden = true;
    nudesUserControls.innerHTML = '<strong>Hidden creators</strong><p class="nudes-hidden-empty">Creators you hide will be removed from your stories and discovery on this device.</p><div class="nudes-hidden-creators"></div>';
    document.querySelector('.nudes-header').after(nudesUserControls);
    function renderHiddenNudesCreators() {
      const container = nudesUserControls.querySelector('.nudes-hidden-creators');
      container.replaceChildren();
      nudesUserControls.querySelector('.nudes-hidden-empty').hidden = blockedNudesCreators.size > 0;
      blockedNudesCreators.forEach(handle => {
        const creatorName = Object.keys(nudesHandlesByName).find(name => nudesHandlesByName[name] === handle) || handle;
        const row = document.createElement('div');
        row.className = 'nudes-hidden-row';
        const name = document.createElement('span');
        name.textContent = creatorName;
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Show again';
        button.addEventListener('click', () => {
          blockedNudesCreators.delete(handle);
          writeStore('afterdark.nudesHiddenCreators', Array.from(blockedNudesCreators));
          renderHiddenNudesCreators();
          filterNudesDiscovery(nudesSearchInput.value);
          showToast(creatorName + ' is back in Nudes.');
        });
        row.append(name,button);
        container.append(row);
      });
    }
    document.getElementById('nudes-more').addEventListener('click', () => {
      nudesUserControls.hidden = !nudesUserControls.hidden;
      renderHiddenNudesCreators();
    });
    const nudesSafetyMenu = document.createElement('div');
    nudesSafetyMenu.className = 'nudes-safety-menu';
    nudesSafetyMenu.hidden = true;
    nudesSafetyMenu.innerHTML = '<button type="button" id="nudes-hide-creator">Hide creator from this device</button><button type="button" id="nudes-report-creator">Report content</button>';
    document.querySelector('.nudes-gallery-dialog').append(nudesSafetyMenu);
    const nudesReportModal = document.createElement('div');
    nudesReportModal.className = 'nudes-report-modal';
    nudesReportModal.hidden = true;
    nudesReportModal.innerHTML = '<section role="dialog" aria-modal="true" aria-labelledby="nudes-report-title"><button type="button" class="nudes-report-close" aria-label="Close report">×</button><p class="nudes-kicker">NUDES · SAFETY</p><h2 id="nudes-report-title">Report a concern</h2><p>Reports are saved only in this browser demo and are not sent to a review team.</p><form id="nudes-report-form"><label>What is the concern?<select required name="reason"><option value="">Choose a reason</option><option>Consent or rights concern</option><option>Possible underage content</option><option>Impersonation</option><option>Harassment or unsafe behavior</option><option>Other</option></select></label><label>Details (optional)<textarea name="details" rows="3" maxlength="500" placeholder="Add details for your report draft"></textarea></label><button type="submit">Save report draft</button></form></section>';
    document.body.append(nudesReportModal);
    nudesReportModal.querySelector('.nudes-report-close').addEventListener('click', () => { nudesReportModal.hidden = true; });
    nudesReportModal.addEventListener('click', event => { if (event.target === nudesReportModal) nudesReportModal.hidden = true; });
    nudesReportModal.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      if (!activeBoardCreator) return;
      const form = new FormData(event.currentTarget);
      const reports = readStore('afterdark.nudesReportDrafts', []);
      reports.push({ creator:activeBoardCreator, reason:form.get('reason'), details:form.get('details'), createdAt:new Date().toISOString() });
      writeStore('afterdark.nudesReportDrafts', reports);
      event.currentTarget.reset();
      nudesReportModal.hidden = true;
      showToast('Report draft saved on this device; it was not sent.');
    });
    document.getElementById('nudes-hide-creator').addEventListener('click', () => {
      const handle = boardCreatorInfo[activeBoardCreator]?.handle;
      if (!handle) return;
      blockedNudesCreators.add(handle);
      writeStore('afterdark.nudesHiddenCreators', Array.from(blockedNudesCreators));
      nudesSafetyMenu.hidden = true;
      nudesGalleryModal.hidden = true;
      if (!nudesPinModal.hidden) nudesPinModal.hidden = true;
      filterNudesDiscovery(nudesSearchInput.value);
      showToast(activeBoardCreator + ' is hidden on this device.');
    });
    document.getElementById('nudes-report-creator').addEventListener('click', () => {
      nudesSafetyMenu.hidden = true;
      nudesReportModal.hidden = false;
      nudesReportModal.querySelector('select').focus();
    });
    const nudesGalleryModal = document.getElementById('nudes-gallery-modal');
    const nudesPinModal = document.getElementById('nudes-pin-modal');
    const followedPins = followedStoryHandles;
    const blockedNudesCreators = new Set(readStore('afterdark.nudesHiddenCreators', []));
    const savedNudesPins = new Set(readStore('afterdark.nudesSavedPins', []));
    const boardCreatorInfo = {
      'Mira Sol': { handle:'@mira.sol', initials:'MS', bio:'Soft light, confident looks, and little moments from behind the scenes.' },
      'Jules & Lane': { handle:'@jules.lane', initials:'JL', bio:'Two creators sharing their favorite looks, sets, and studio moments.' },
      'Opal': { handle:'@opal.afterhours', initials:'O', bio:'After-hours style, playful portraits, and everyday confidence.' },
      'Noor K.': { handle:'@noor.k', initials:'NK', bio:'A personal collection of polished portraits and getting-ready moments.' },
      'Mila Rose': { handle:'@mila.rose', initials:'MR', bio:'Lingerie looks, warm portraits, and playful details from the studio.' },
      'Rae Vale': { handle:'@rae.vale', initials:'RV', bio:'A personal edit of intimate portraits and after-hours style.' },
      'Kira Moon': { handle:'@kira.moon', initials:'KM', bio:'Soft-focus looks, set details, and confident creator moments.' },
      'Talia Blue': { handle:'@talia.blue', initials:'TB', bio:'A mix of beauty, fashion, and adults-only creator stories.' },
    };
    const boardPhotoIdeas = [
      { title:'Soft morning light', category:'Photos', caption:'A quiet portrait before the day begins.' },
      { title:'The red set', category:'Style', caption:'A favorite look from the wardrobe rack.' },
      { title:'Getting ready', category:'Photos', caption:'Behind the scenes before the camera rolls.' },
      { title:'After-hours mood', category:'Style', caption:'Warm light and a little confidence.' },
      { title:'Studio notes', category:'Photos', caption:'A glimpse of the creative process.' },
      { title:'Silk and shadows', category:'Style', caption:'A soft-focus look from the latest shoot.' },
      { title:'Between takes', category:'Photos', caption:'An unhurried moment from set.' },
      { title:'Golden hour edit', category:'Style', caption:'Saved from a late afternoon shoot.' },
      { title:'The black lace edit', category:'Lingerie', caption:'A tasteful styling idea from the creator wardrobe.' },
      { title:'Robe reveal', category:'Behind the scenes', caption:'A little look at the set before filming.' },
      { title:'Mirror-light portrait', category:'Photos', caption:'A warm, candid portrait in soft light.' },
      { title:'Red room moodboard', category:'Style', caption:'Color, lighting, and set inspiration.' },
      { title:'Sunday softness', category:'Lingerie', caption:'Relaxed styling for a slow Sunday.' },
      { title:'Set details', category:'Behind the scenes', caption:'Small details from a creator shoot.' },
      { title:'Confidence, close-up', category:'Photos', caption:'An intimate portrait with a confident feel.' },
      { title:'After dark palette', category:'Style', caption:'A creator-picked palette for evening content.' },
      { title:'Silk robe styling', category:'Lingerie', caption:'A polished look with a soft finish.' },
      { title:'Lights before action', category:'Behind the scenes', caption:'The studio just before the first take.' },
      { title:'Soft-focus set', category:'Photos', caption:'A dreamy portrait from the creator collection.' },
      { title:'The dressing room', category:'Behind the scenes', caption:'A private peek at getting ready for a shoot.' },
    ];
    let activeBoardCreator = '';
    let activeBoardFilter = 'all';
    let activeBoardCollection = 'all';
    let activeNudesPin = null;
    let activeNudesPinPhotos = [];
    let activeNudesPinIndex = 0;
    const creatorNames = Object.keys(boardCreatorInfo);
    creatorNames.forEach((creator, index) => {
      const info = boardCreatorInfo[creator];
      nudesHandlesByName[creator] = info.handle;
      if (index < 4 || document.querySelector(`[data-story-handle="${info.handle}"]`)) return;
      const storyId = info.handle.replace(/[^a-z0-9]/gi, '');
      const story = { name:creator, handle:info.handle, copy:'A fresh adults-only creator edit.', background:`radial-gradient(ellipse at ${35 + index * 6}% 30%,#bd6571,#4c2633 57%,#18151a)` };
      sampleStories[storyId] = story;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'nudes-story-card';
      card.dataset.storyId = storyId;
      card.dataset.storyName = creator;
      card.dataset.storyHandle = info.handle;
      card.innerHTML = `<span class="nudes-story-ring nudes-unseen"><span class="nudes-story-art story-art-five"><span>${info.initials}</span></span></span><span class="nudes-story-name"></span><span class="nudes-story-handle"></span>`;
      card.querySelector('.nudes-story-name').textContent = creator;
      card.querySelector('.nudes-story-handle').textContent = info.handle;
      card.addEventListener('click', () => {
        const storyList = Object.values(sampleStories).map(item => ({ ...item, time:'Today' }));
        const storyIndex = Object.keys(sampleStories).indexOf(storyId);
        card.querySelector('.nudes-story-ring')?.classList.remove('nudes-unseen');
        openNudesStory(storyList, storyIndex);
      });
      document.getElementById('nudes-story-rail').append(card);
    });
    const nudesDiscoveryGrid = document.getElementById('nudes-discover-grid');
    creatorNames.slice(4).forEach((creator, index) => {
      const info = boardCreatorInfo[creator];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `nudes-discover-card discover-extra discover-extra-${index + 1}`;
      card.dataset.discoverTitle = creator + '’s Nudes Edit';
      card.dataset.discoverCreator = creator;
      card.dataset.discoverCopy = info.bio;
      const art = document.createElement('span');
      art.className = 'discover-art';
      const portrait = document.createElement('span');
      portrait.className = `discover-portrait portrait-extra-${index + 1}`;
      const tag = document.createElement('span');
      tag.className = 'discover-tag';
      tag.textContent = index === 0 ? 'LINGERIE LOOKS' : index === 1 ? 'NUDE PORTRAITS' : index === 2 ? 'AFTER HOURS' : 'CREATOR EDIT';
      art.append(portrait, tag);
      const meta = document.createElement('span');
      meta.className = 'discover-meta';
      const avatar = document.createElement('span');
      avatar.className = 'discover-avatar';
      avatar.textContent = info.initials;
      const byline = document.createElement('span');
      byline.className = 'discover-byline';
      const title = document.createElement('strong');
      title.textContent = creator + '’s Edit';
      const subline = document.createElement('small');
      subline.textContent = info.handle + ' · Adult creator';
      byline.append(title, subline);
      const more = document.createElement('span');
      more.className = 'discover-menu';
      more.textContent = '•••';
      meta.append(avatar, byline, more);
      card.append(art, meta);
      nudesDiscoveryGrid.append(card);
    });
    const nudesTopicTags = {
      'Mira Sol':['new','popular','portraits','behind the scenes'],
      'Jules & Lane':['popular','portraits','behind the scenes'],
      'Opal':['popular','portraits','style'],
      'Noor K.':['new','lingerie','behind the scenes'],
      'Mila Rose':['new','lingerie','portraits'],
      'Rae Vale':['popular','lingerie','portraits'],
      'Kira Moon':['new','behind the scenes','portraits'],
      'Talia Blue':['lingerie','style','popular'],
    };
    document.querySelectorAll('.nudes-discover-card').forEach(card => {
      card.dataset.nudesTags = (nudesTopicTags[card.dataset.discoverCreator] || ['portraits']).join(',');
    });
    const nudesTopicRail = document.createElement('div');
    nudesTopicRail.className = 'nudes-topic-rail';
    nudesTopicRail.setAttribute('role','group');
    nudesTopicRail.setAttribute('aria-label','Browse Nudes categories');
    [['all','For you'],['new','New'],['popular','Popular'],['lingerie','Lingerie'],['portraits','Portraits'],['behind the scenes','Behind the scenes'],['saved','Saved']].forEach(([topic,label], index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.nudesTopic = topic;
      button.textContent = label;
      button.classList.toggle('active', index === 0);
      button.setAttribute('aria-pressed', String(index === 0));
      button.addEventListener('click', () => {
        activeNudesTopic = topic;
        nudesTopicRail.querySelectorAll('button').forEach(item => {
          const active = item === button;
          item.classList.toggle('active', active);
          item.setAttribute('aria-pressed', String(active));
        });
        filterNudesDiscovery(nudesSearchInput.value);
      });
      nudesTopicRail.append(button);
    });
    document.querySelectorAll('.nudes-topic-rail').forEach(existingRail => existingRail.remove());
    document.querySelector('.nudes-friends').after(nudesTopicRail);
    function getCreatorPhotos(creator) {
      const info = boardCreatorInfo[creator] || boardCreatorInfo['Mira Sol'];
      const creatorOffset = Math.max(0, creatorNames.indexOf(creator));
      return boardPhotoIdeas.map((idea, index) => ({
        ...idea,
        creator,
        handle:info.handle,
        id:info.handle + '-' + (index + 1),
        theme:((index + creatorOffset) % 8) + 1,
        initials:info.initials,
        collection:idea.category === 'Lingerie' ? 'lingerie-edit' : idea.category === 'Behind the scenes' ? 'studio-stories' : idea.category === 'Style' ? 'after-dark' : 'portrait-edit',
        popularity:8 - ((index * 3 + creatorOffset) % 8),
      }));
    }
    const nudesCollectionRail = document.createElement('section');
    nudesCollectionRail.className = 'nudes-collections';
    nudesCollectionRail.setAttribute('aria-label','Nudes creator collections');
    nudesCollectionRail.innerHTML = '<p>COLLECTIONS</p><div class="nudes-collection-list"></div>';
    const nudesCollectionList = nudesCollectionRail.querySelector('.nudes-collection-list');
    const nudesCollections = [['all','All pics'],['portrait-edit','Portrait edit'],['lingerie-edit','Lingerie edit'],['studio-stories','Behind the scenes'],['after-dark','After dark']];
    nudesCollections.forEach(([collection,label], index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.boardCollection = collection;
      button.innerHTML = `<strong>${label}</strong><small>${collection === 'all' ? 'Full creator board' : 'Curated set'}</small>`;
      button.classList.toggle('active', index === 0);
      button.addEventListener('click', () => {
        activeBoardCollection = collection;
        activeBoardFilter = 'all';
        renderNudesGallery();
      });
      nudesCollectionList.append(button);
    });
    document.querySelector('.nudes-creator-identity').after(nudesCollectionRail);
    function createNudesPinCard(photo, compact = false) {
      const card = document.createElement('article');
      card.className = 'nudes-pin-card';
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'nudes-pin-open';
      open.setAttribute('aria-label', 'Open ' + photo.title + ' by ' + photo.creator);
      const art = document.createElement('span');
      art.className = 'nudes-pin-art pin-art-' + photo.theme;
      const watermark = document.createElement('span');
      watermark.className = 'nudes-pin-watermark';
      watermark.textContent = 'NUDES';
      art.append(watermark);
      open.append(art);
      open.addEventListener('click', () => openNudesPin(photo));
      const save = document.createElement('button');
      save.type = 'button';
      save.className = 'nudes-pin-heart' + (savedNudesPins.has(photo.id) ? ' saved' : '');
      save.textContent = savedNudesPins.has(photo.id) ? '♥' : '♡';
      save.setAttribute('aria-label', (savedNudesPins.has(photo.id) ? 'Remove saved picture ' : 'Save picture ') + photo.title);
      save.setAttribute('aria-pressed', String(savedNudesPins.has(photo.id)));
      save.addEventListener('click', () => toggleNudesPinSave(photo));
      const caption = document.createElement('span');
      caption.className = 'nudes-pin-caption';
      const title = document.createElement('strong');
      title.textContent = photo.title;
      const details = document.createElement('small');
      details.textContent = compact ? photo.creator : photo.category + ' · ' + photo.creator;
      caption.append(title, details);
      card.append(open, save, caption);
      return card;
    }
    function renderNudesGallery() {
      const creator = activeBoardCreator;
      const info = boardCreatorInfo[creator];
      if (!info) return;
      document.getElementById('nudes-gallery-title').textContent = creator + ' · Nudes';
      document.getElementById('nudes-gallery-name').textContent = creator;
      document.getElementById('nudes-gallery-handle').textContent = info.handle + ' · Adult creator';
      document.getElementById('nudes-gallery-bio').textContent = info.bio;
      document.getElementById('nudes-gallery-avatar').textContent = info.initials;
      const followButton = document.getElementById('nudes-gallery-follow');
      followButton.textContent = followedPins.has(info.handle) ? 'Following' : 'Follow';
      followButton.setAttribute('aria-pressed', String(followedPins.has(info.handle)));
      const grid = document.getElementById('nudes-gallery-grid');
      grid.replaceChildren();
      let photos = activeBoardFilter === 'saved'
        ? creatorNames.flatMap(getCreatorPhotos)
        : getCreatorPhotos(creator);
      if (activeBoardCollection !== 'all') photos = photos.filter(photo => photo.collection === activeBoardCollection);
      if (['photos','style','lingerie','behind the scenes'].includes(activeBoardFilter)) photos = photos.filter(photo => photo.category.toLowerCase() === activeBoardFilter);
      if (activeBoardFilter === 'portraits') photos = photos.filter(photo => photo.category === 'Photos');
      if (activeBoardFilter === 'new') photos = photos.slice().sort((a,b) => Number(b.id.split('-').pop()) - Number(a.id.split('-').pop()));
      if (activeBoardFilter === 'popular') photos = photos.slice().sort((a,b) => b.popularity - a.popularity);
      if (activeBoardFilter === 'saved') photos = photos.filter(photo => savedNudesPins.has(photo.id));
      photos.forEach(photo => grid.append(createNudesPinCard(photo)));
      document.getElementById('nudes-gallery-empty').hidden = photos.length > 0;
      document.querySelectorAll('[data-gallery-filter]').forEach(button => {
        const active = button.dataset.galleryFilter === activeBoardFilter;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      nudesCollectionRail.querySelectorAll('[data-board-collection]').forEach(button => {
        button.classList.toggle('active', button.dataset.boardCollection === activeBoardCollection);
      });
    }
    function openNudesGallery(creator) {
      activeBoardCreator = boardCreatorInfo[creator] ? creator : 'Mira Sol';
      activeBoardFilter = 'all';
      activeBoardCollection = 'all';
      renderNudesGallery();
      nudesGalleryModal.hidden = false;
    }
    function toggleNudesPinSave(photo) {
      if (savedNudesPins.has(photo.id)) savedNudesPins.delete(photo.id);
      else savedNudesPins.add(photo.id);
      writeStore('afterdark.nudesSavedPins', Array.from(savedNudesPins));
      renderNudesGallery();
      if (activeNudesPin?.id === photo.id) updateNudesPinSaveButton();
      if (!nudesPinModal.hidden) renderNudesRelated();
      showToast(savedNudesPins.has(photo.id) ? 'Saved to My board.' : 'Removed from My board.');
    }
    function updateNudesPinSaveButton() {
      const saved = activeNudesPin && savedNudesPins.has(activeNudesPin.id);
      const button = document.getElementById('nudes-pin-save');
      button.textContent = saved ? '♥ Saved to board' : '♡ Save to board';
      button.setAttribute('aria-pressed', String(Boolean(saved)));
    }
    function renderNudesRelated() {
      const container = document.getElementById('nudes-related-grid');
      container.replaceChildren();
      if (!activeNudesPin) return;
      getCreatorPhotos(activeNudesPin.creator).filter(photo => photo.id !== activeNudesPin.id).slice(0, 4).forEach(photo => container.append(createNudesPinCard(photo, true)));
    }
    function openNudesPin(photo) {
      activeNudesPin = photo;
      activeNudesPinPhotos = getCreatorPhotos(photo.creator);
      activeNudesPinIndex = Math.max(0, activeNudesPinPhotos.findIndex(item => item.id === photo.id));
      document.getElementById('nudes-pin-title').textContent = photo.title;
      document.getElementById('nudes-pin-description').textContent = photo.caption + '  ·  ' + photo.creator;
      const feature = document.getElementById('nudes-pin-feature');
      feature.replaceChildren();
      const art = document.createElement('div');
      art.className = 'nudes-pin-art pin-art-' + photo.theme;
      const watermark = document.createElement('span');
      watermark.className = 'nudes-pin-watermark';
      watermark.textContent = 'NUDES';
      art.append(watermark);
      const previous = document.createElement('button');
      previous.type = 'button';
      previous.className = 'nudes-pin-nav nudes-pin-prev';
      previous.setAttribute('aria-label','Previous picture');
      previous.textContent = '‹';
      previous.addEventListener('click', () => moveNudesPin(-1));
      const next = document.createElement('button');
      next.type = 'button';
      next.className = 'nudes-pin-nav nudes-pin-next';
      next.setAttribute('aria-label','Next picture');
      next.textContent = '›';
      next.addEventListener('click', () => moveNudesPin(1));
      feature.append(art,previous,next);
      updateNudesPinSaveButton();
      renderNudesRelated();
      nudesPinModal.hidden = false;
    }
    function moveNudesPin(direction) {
      if (!activeNudesPinPhotos.length) return;
      activeNudesPinIndex = (activeNudesPinIndex + direction + activeNudesPinPhotos.length) % activeNudesPinPhotos.length;
      openNudesPin(activeNudesPinPhotos[activeNudesPinIndex]);
    }
    const nudesPinFeature = document.getElementById('nudes-pin-feature');
    let pinSwipeStart = null;
    nudesPinFeature.addEventListener('pointerdown', event => {
      pinSwipeStart = event.target.closest('button') ? null : event.clientX;
    });
    nudesPinFeature.addEventListener('pointerup', event => {
      if (pinSwipeStart === null) return;
      const distance = event.clientX - pinSwipeStart;
      pinSwipeStart = null;
      if (Math.abs(distance) > 55) moveNudesPin(distance < 0 ? 1 : -1);
    });
    nudesPinFeature.addEventListener('pointercancel', () => { pinSwipeStart = null; });
    document.querySelectorAll('[data-gallery-close]').forEach(button => button.addEventListener('click', () => { nudesGalleryModal.hidden = true; }));
    document.querySelectorAll('[data-pin-close]').forEach(button => button.addEventListener('click', () => { nudesPinModal.hidden = true; }));
    document.querySelectorAll('.nudes-discover-card').forEach(card => card.addEventListener('click', () => openNudesGallery(card.dataset.discoverCreator)));
    document.querySelectorAll('[data-gallery-filter]').forEach(button => button.addEventListener('click', () => {
      activeBoardFilter = button.dataset.galleryFilter;
      activeBoardCollection = 'all';
      renderNudesGallery();
    }));
    const galleryFilterRow = document.querySelector('.nudes-gallery-tabs');
    ['New','Popular','Portraits','Lingerie','Behind the scenes'].forEach(label => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.galleryFilter = label.toLowerCase();
      button.textContent = label;
      button.addEventListener('click', () => {
        activeBoardFilter = button.dataset.galleryFilter;
        activeBoardCollection = 'all';
        renderNudesGallery();
      });
      galleryFilterRow.append(button);
    });
    document.getElementById('nudes-gallery-follow').addEventListener('click', () => {
      const handle = boardCreatorInfo[activeBoardCreator].handle;
      if (followedPins.has(handle)) followedPins.delete(handle);
      else followedPins.add(handle);
      writeStore('afterdark.nudesFollowing', Array.from(followedPins));
      renderNudesGallery();
    });
    document.getElementById('nudes-board-button').addEventListener('click', () => {
      activeBoardFilter = activeBoardFilter === 'saved' ? 'all' : 'saved';
      activeBoardCollection = 'all';
      renderNudesGallery();
      showToast(activeBoardFilter === 'saved' ? 'Showing pictures saved to My board.' : 'Showing all creator pictures.');
    });
    document.getElementById('nudes-gallery-more').addEventListener('click', () => { nudesSafetyMenu.hidden = !nudesSafetyMenu.hidden; });
    document.getElementById('nudes-pin-save').addEventListener('click', () => { if (activeNudesPin) toggleNudesPinSave(activeNudesPin); });
    document.getElementById('nudes-pin-creator').addEventListener('click', () => {
      if (!activeNudesPin) return;
      nudesPinModal.hidden = true;
      openNudesGallery(activeNudesPin.creator);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        nudesPinModal.hidden = true;
        nudesGalleryModal.hidden = true;
        nudesSafetyMenu.hidden = true;
        nudesReportModal.hidden = true;
        nudesUserControls.hidden = true;
      } else if (!nudesPinModal.hidden && event.key === 'ArrowLeft') moveNudesPin(-1);
      else if (!nudesPinModal.hidden && event.key === 'ArrowRight') moveNudesPin(1);
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if (!nudesCameraModal.hidden) closeNudesCamera();
      if (!nudesStoryViewer.hidden) { nudesStoryViewer.hidden = true; clearTimeout(storyTimer); }
    });
    }
    { // Isolate duplicate legacy initialization to keep the primary app bindings valid.
    function setCreatorView(view) {
      creatorPanels.forEach(panel => { panel.hidden = panel.dataset.creatorPanel !== view; });
      document.querySelectorAll('.studio-nav-item').forEach(button => button.classList.toggle('active', button.dataset.creatorView === view));
      setCreatorMenuOpen(false);
      document.querySelector('.creator-studio').scrollTop = 0;
      if (view === 'account') renderSavedVideos();
    }
    document.querySelectorAll('[data-creator-view]').forEach(button => button.addEventListener('click', () => setCreatorView(button.dataset.creatorView)));
    document.querySelectorAll('[data-creator-go]').forEach(button => button.addEventListener('click', () => setCreatorView(button.dataset.creatorGo)));
    document.querySelector('[data-creator-message]')?.addEventListener('click', () => document.querySelector('.nav-item[data-tab="inbox"]').click());
    function renderCreatorContent() {
      const list = document.getElementById('creator-content-list');
      list.replaceChildren();
      if (!creatorData.content.length) {
        list.className = 'studio-empty';
        list.textContent = 'No drafts yet. Your saved demo drafts will appear here.';
        return;
      }
      list.className = 'studio-content-items';
      creatorData.content.forEach(item => {
        const row = document.createElement('article');
        row.className = 'studio-content-item';
        const detail = document.createElement('div');
        const title = document.createElement('strong');
        title.textContent = item.title;
        const meta = document.createElement('p');
        meta.textContent = [item.category || 'Uncategorized', item.fileName ? 'File selected: ' + item.fileName : 'No file selected', 'Private draft · review required'].join(' · ');
        detail.append(title, meta);
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'profile-secondary';
        remove.textContent = 'Delete draft';
        remove.addEventListener('click', () => {
          creatorData.content = creatorData.content.filter(entry => entry.id !== item.id);
          saveCreatorData('Draft deleted from this browser.');
        });
        row.append(detail, remove);
        list.append(row);
      });
    }
    function renderCreatorStudio() {
      const p = creatorData.profile;
      document.getElementById('creator-name').value = p.name;
      document.getElementById('creator-handle').value = p.handle;
      document.getElementById('creator-bio').value = p.bio;
      document.getElementById('creator-price').value = p.price;
      document.getElementById('creator-teaser').value = p.teaser;
      document.getElementById('creator-public-preview').checked = Boolean(p.publicPreview);
      document.getElementById('profile-tier-price').textContent = '$' + Number(p.price || 20).toFixed(0) + '/mo';
      document.getElementById('earnings-price').value = p.price;
      const releaseForm = document.getElementById('creator-release-options');
      Object.entries(creatorData.releaseOptions).forEach(([key, value]) => { if (releaseForm.elements.namedItem(key)) releaseForm.elements.namedItem(key).value = value; });
      document.getElementById('creator-benefits').value = creatorData.benefits || '';
      document.getElementById('creator-update-status').textContent = creatorData.updateDraft ? 'Update draft saved in this browser.' : '';
      document.getElementById('creator-notifications').checked = creatorData.settings.reminders;
      document.getElementById('creator-private-mode').checked = creatorData.settings.privateMode;
      document.getElementById('studio-home-content').textContent = creatorData.content.length;
      renderCreatorContent();
      updateCreatorEarnings();
    }
    function updateCreatorEarnings() {
      const price = Math.max(0, Number(document.getElementById('earnings-price').value) || 0);
      const subscribers = Math.max(0, Number(document.getElementById('earnings-subscribers').value) || 0);
      const gross = price * subscribers;
      const money = amount => new Intl.NumberFormat('en-US', { style:'currency', currency:'USD' }).format(amount);
      document.getElementById('earnings-gross').textContent = money(gross);
      document.getElementById('earnings-creator').textContent = money(gross * .8);
      document.getElementById('earnings-platform').textContent = money(gross * .2);
      document.getElementById('studio-home-fans').textContent = subscribers.toLocaleString();
      document.getElementById('studio-home-gross').textContent = money(gross);
      document.getElementById('studio-home-net').textContent = money(gross * .8);
    }
    document.getElementById('creator-profile-form').addEventListener('submit', event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const oldProfile = creatorData.profile;
      creatorData.profile = { name:String(form.get('name')).trim(), handle:String(form.get('handle')).trim().replace(/^@?/, '@'), bio:String(form.get('bio')).trim(), price:Math.max(1, Number(form.get('price')) || 20), teaser:String(form.get('teaser')).trim(), publicPreview:document.getElementById('creator-public-preview').checked, photoName:form.get('photo')?.name || oldProfile.photoName || '', bannerName:form.get('banner')?.name || oldProfile.bannerName || '' };
      saveCreatorData('Creator profile saved in this browser.');
    });
    document.getElementById('creator-content-form').addEventListener('submit', event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const file = form.get('file');
      creatorData.content.unshift({ id:Date.now() + Math.random().toString(16).slice(2), title:String(form.get('title')).trim(), description:String(form.get('description')).trim(), category:String(form.get('category')).trim(), fileName:file && file.name ? file.name : '', access:creatorData.releaseOptions.access, tags:creatorData.releaseOptions.tags, schedule:creatorData.releaseOptions.schedule, performers:creatorData.releaseOptions.performers, status:'private-draft', createdAt:new Date().toISOString() });
      event.currentTarget.reset();
      saveCreatorData('Private draft saved locally. No video file was uploaded.');
    });
    document.getElementById('creator-release-options').addEventListener('submit', event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      creatorData.releaseOptions = { tags:String(form.get('tags')).trim(), access:String(form.get('access')), performers:String(form.get('performers')).trim(), schedule:String(form.get('schedule')) };
      saveCreatorData('Release settings saved locally. Verification is still required.');
    });
    document.getElementById('earnings-price').addEventListener('input', updateCreatorEarnings);
    document.getElementById('earnings-subscribers').addEventListener('input', updateCreatorEarnings);
    document.getElementById('creator-benefits-form').addEventListener('submit', event => {
      event.preventDefault();
      creatorData.benefits = document.getElementById('creator-benefits').value.trim();
      saveCreatorData('Subscriber benefits saved in this browser.');
    });
    document.getElementById('creator-update-form').addEventListener('submit', event => {
      event.preventDefault();
      creatorData.updateDraft = new FormData(event.currentTarget).get('update').toString().trim();
      saveCreatorData('Community update saved as a local draft.');
    });
    document.getElementById('creator-settings-form').addEventListener('submit', event => {
      event.preventDefault();
      creatorData.settings = { reminders:document.getElementById('creator-notifications').checked, privateMode:document.getElementById('creator-private-mode').checked };
      saveCreatorData('Creator settings saved in this browser.');
    });
    document.querySelectorAll('[data-provider-action]').forEach(button => button.addEventListener('click', () => {
      const action = button.dataset.providerAction;
      const labels = { identity:'Secure ID and live selfie verification is not connected.', agreement:'Creator agreement will be available before onboarding opens.', performers:'Secure performer verification and consent records are not connected.', continue:'Complete provider verification and staff review before proceeding.', audience:'Messaging and fan safety controls require the creator backend.', safety:'Safety policy and moderation center are not connected.', report:'A monitored safety and takedown queue must be connected first.', appeal:'Appeals require a staff review system and are not sent from this demo.', notifications:'Notification settings are saved in the creator settings section.', 'delete-account':'Account deletion requests require the connected account service.', pricing:'Subscription tiers and promo codes require billing services.', tips:'Tips and paid messages require an approved payment provider.', ppv:'Pay-per-view offerings require billing and content entitlement services.', referrals:'Referral tools require attribution and fraud controls.' };
      showToast(labels[action] || 'This tool will be available when creator services are connected.');
    }));
    document.getElementById('creator-support-form').addEventListener('submit', event => {
      event.preventDefault();
      const requests = readStore('afterdark.creatorSupportRequests', []);
      const form = new FormData(event.currentTarget);
      requests.push({ topic:String(form.get('topic')), message:String(form.get('message')).trim(), createdAt:new Date().toISOString() });
      writeStore('afterdark.creatorSupportRequests', requests);
      event.currentTarget.reset();
      showToast('Support request saved in this browser only.');
    });
    document.getElementById('creator-clear-data').addEventListener('click', () => {
      creatorData = structuredClone(defaultCreatorData);
      try { localStorage.removeItem(creatorStoreKey); } catch { /* Keep reset usable when browser storage is blocked. */ }
      renderCreatorStudio();
      setCreatorView('home');
      showToast('Creator workspace data cleared.');
    });
    renderCreatorStudio();
    document.querySelectorAll('[data-profile-form]').forEach(form => {
      form.addEventListener('submit', event => {
        event.preventDefault();
        const state = form.dataset.profileForm;
        if (state === 'signin') showToast('Sign-in will work when account services are connected.');
        else if (state === 'signup') showToast('Account creation will be available when registration is connected.');
        else showToast('Support messaging will be available when the support inbox is connected.');
      });
    });
    document.querySelectorAll('[data-profile-action="subscription"]').forEach(button => {
      button.addEventListener('click', () => showToast('Subscription plans will appear when billing is connected.'));
    });
    document.querySelectorAll('[data-profile-action="upload"]').forEach(button => {
      button.addEventListener('click', () => document.querySelector('.nav-item[data-tab="upload"]').click());
    });
    const creatorApplyToggle = document.getElementById('creator-apply-toggle');
    const creatorApplication = document.getElementById('creator-application');
    creatorApplyToggle.addEventListener('click', () => {
      const expanded = creatorApplyToggle.getAttribute('aria-expanded') === 'true';
      creatorApplyToggle.setAttribute('aria-expanded', String(!expanded));
      creatorApplication.hidden = expanded;
      creatorApplyToggle.textContent = expanded ? 'Explore creator program' : 'Close creator program details';
      if (!expanded) creatorApplication.scrollIntoView({ behavior:'smooth', block:'nearest' });
    });
    // The Home feed actions are initialized per card so appended videos share the same behavior.
    const searchInput = document.getElementById('feed-search');
    const searchResults = document.getElementById('search-results');
    const resultsCount = document.getElementById('results-count');
    const previewModal = document.getElementById('preview-modal');
    const previewArt = document.getElementById('preview-art');
    const sortResults = document.getElementById('sort-results');
    const liveModal = document.getElementById('live-modal');
    liveModal.querySelector('.live-back span').textContent = String.fromCharCode(8592);
    const liveGrid = liveModal.querySelector('.live-experience-grid');
    liveGrid.innerHTML = `<div class="live-stage-column"><div class="live-room-art" id="live-room-art"><video class="live-local-video" id="live-local-video" autoplay playsinline muted hidden></video><span class="live-room-tag"><i></i> LIVE</span><span class="live-stage-viewers" id="live-stage-viewers">◉ 12.4K watching</span><span class="live-room-monogram" id="live-room-monogram">MS</span><div class="live-stage-creator"><span class="live-stage-avatar" id="live-stage-avatar">MS</span><span><strong id="live-stage-name">Mira Sol</strong><small id="live-stage-description">Good vibes only · Creator room</small></span><button class="follow-channel" id="follow-live" type="button" aria-pressed="false">Follow</button></div><div class="live-reaction-layer" id="live-reaction-layer" aria-hidden="true"></div><div class="live-room-tools"><button type="button" id="live-send-heart" aria-label="Send a heart">♥</button><button type="button" id="live-camera-toggle" aria-label="Start local camera preview">◉</button><button type="button" id="live-mic-toggle" aria-label="Toggle microphone" aria-pressed="false">♫</button></div><span class="live-stage-demo" id="live-stage-demo">Creator stream preview</span></div></div><aside class="live-chat-panel" id="live-chat-panel" aria-label="Live room chat and gifts"><header><div class="live-chat-title"><span class="live-stage-avatar" id="live-chat-avatar">MS</span><div><h2 id="live-modal-title">Mira Sol</h2><p><span id="live-chat-viewers">12.4K viewers</span> · Live chat</p></div></div><button class="live-room-menu" id="live-room-menu" type="button" aria-label="Room options">•••</button></header><div class="live-room-highlights"><span>💎 Top room</span><span>⭐ Popular</span><span>🔥 <b id="live-room-heat">12.5K</b></span></div><div class="live-chat-messages" id="live-chat-messages" aria-live="polite"><p><strong>Jules:</strong> Love this vibe ✨</p><p><strong>noor_k:</strong> Hey everyone ❤️</p><p><strong>mira_fan:</strong> The lighting is gorgeous</p></div><form class="live-chat-form" id="live-chat-form"><input id="live-chat-input" maxlength="160" autocomplete="off" placeholder="Say something…" aria-label="Write a chat message"><button type="submit" aria-label="Send message"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 16-8-5 16-3-6-8-2Z"></path><path d="m12 14 8-10"></path></svg></button></form><div class="live-gifts" aria-label="Choose a room gift"><button type="button" data-live-gift="Rose" data-gift-cost="1"><span>🌹</span><b>Rose</b><small>1 coin</small></button><button type="button" data-live-gift="Kiss" data-gift-cost="10"><span>💋</span><b>Kiss</b><small>10 coins</small></button><button type="button" data-live-gift="Crown" data-gift-cost="50"><span>👑</span><b>Crown</b><small>50 coins</small></button><button type="button" data-live-gift="Diamond" data-gift-cost="100"><span>💎</span><b>Diamond</b><small>100 coins</small></button><button type="button" data-live-gift="Gift box" data-gift-cost="200"><span>🎁</span><b>Gift</b><small>200 coins</small></button></div><button type="button" class="live-send-gift" id="live-send-gift">🎁 <span>Send a gift</span><small><span id="live-coin-count">500</span> coins</small></button><p class="live-chat-note">Room interactions are saved on this device · demo coins have no cash value</p></aside>`;
    liveGrid.querySelector('.live-room-highlights')?.remove();
    liveGrid.querySelector('.live-stage-viewers')?.remove();
    liveGrid.querySelector('.live-room-monogram')?.remove();
    liveGrid.querySelector('.live-room-tag').innerHTML = '<i></i> ROOM PREVIEW';
    document.getElementById('live-chat-messages').innerHTML = '<p class="room-welcome-message">Welcome in. Keep the conversation respectful.</p>';
    const liveStageDemo = document.getElementById('live-stage-demo');
    liveStageDemo.innerHTML = '<span class="live-preview-camera-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="13" height="12" rx="3"></rect><path d="m16 10 5-3v10l-5-3"></path></svg></span><span class="live-preview-copy"><strong>Start a private camera preview</strong><small>Only visible on this device. Public streaming is not connected.</small></span>';
    const liveCameraButton = document.getElementById('live-camera-toggle');
    liveCameraButton.textContent = 'Preview camera';
    liveCameraButton.setAttribute('aria-label', 'Start a private camera preview');
    liveStageDemo.append(document.createTextNode(' '), liveCameraButton);
    const liveRoomArt = document.getElementById('live-room-art');
    const liveRoomTools = liveGrid.querySelector('.live-room-tools');
    const liveFullscreenButton = document.createElement('button');
    liveFullscreenButton.id = 'live-fullscreen';
    liveFullscreenButton.type = 'button';
    liveFullscreenButton.textContent = '⛶';
    liveFullscreenButton.setAttribute('aria-label', 'Toggle full screen');
    liveRoomTools.append(liveFullscreenButton);
    const liveSwitchCameraButton = document.createElement('button');
    liveSwitchCameraButton.id = 'live-switch-camera';
    liveSwitchCameraButton.type = 'button';
    liveSwitchCameraButton.textContent = '?';
    liveSwitchCameraButton.setAttribute('aria-label', 'Switch camera');
    liveSwitchCameraButton.title = 'Switch camera';
    liveSwitchCameraButton.hidden = true;
    liveRoomTools.append(liveSwitchCameraButton);
    const liveRoomMenu = document.getElementById('live-room-menu');
    const liveRoomOptions = document.createElement('div');
    liveRoomOptions.className = 'live-room-options';
    liveRoomOptions.id = 'live-room-options';
    liveRoomOptions.hidden = true;
    liveRoomOptions.innerHTML = '<button type="button" data-room-option="mute">Mute chat</button><button type="button" data-room-option="copy">Copy room link</button><button type="button" data-room-option="report">Report room</button><form class="live-report-form" hidden><label for="live-report-reason">Why are you reporting this room?</label><select id="live-report-reason" required><option value="">Choose a reason</option><option>Non-consensual content</option><option>Underage concern</option><option>Harassment or threats</option><option>Other safety concern</option></select><button type="submit">Save report</button></form>';
    liveGrid.querySelector('.live-chat-panel > header').append(liveRoomOptions);
    liveRoomMenu.setAttribute('aria-expanded', 'false');
    liveRoomMenu.setAttribute('aria-controls', liveRoomOptions.id);
    const followLiveButton = document.getElementById('follow-live');
    const followedLiveRooms = new Set(readStore('afterdark.followedLiveRooms', []));
    let activePreviewItem = null;
    let previewTrigger = null;
    let activeLiveCard = null;
    let liveChatMuted = false;
    function updateLiveFollowButton() {
      const following = activeLiveCard && followedLiveRooms.has(activeLiveCard.dataset.liveId);
      followLiveButton.textContent = following ? 'Following' : 'Follow';
      followLiveButton.setAttribute('aria-pressed', String(Boolean(following)));
    }
    function openLivePreview(card) {
      if (activeLiveCard && activeLiveCard !== card) stopLocalLivePreview();
      activeLiveCard = card;
      document.body.classList.add('live-room-open');
      const roomStatus = liveModal.querySelector('.live-topbar-status');
      roomStatus.lastChild.textContent = ' ROOM PREVIEW';
      roomStatus.classList.add('is-active');
      document.getElementById('live-modal-title').textContent = card.dataset.liveName;
      liveRoomArt.dataset.style = card.dataset.liveStyle;
      document.getElementById('live-stage-name').textContent = card.dataset.liveName;
      document.getElementById('live-stage-avatar').textContent = card.dataset.liveInitials;
      document.getElementById('live-chat-avatar').textContent = card.dataset.liveInitials;
      document.getElementById('live-stage-description').textContent = (card.querySelector('.live-card-kind')?.textContent || 'Creator room') + ' · Creator room';
      document.getElementById('live-chat-viewers').textContent = 'Local room';
      const roomTaglines = { 'mira-sol':'Good vibes only', 'jules-lane':"Let’s chill", 'studio-opal':'Dance with me', 'noor-k':'Talk time' };
      document.getElementById('live-stage-description').textContent = roomTaglines[card.dataset.liveId] || 'Join the conversation';
      const chatMessages = document.getElementById('live-chat-messages');
      chatMessages.replaceChildren();
      const welcome = document.createElement('p');
      welcome.className = 'room-welcome-message';
      welcome.textContent = 'Welcome in. Keep the conversation respectful.';
      chatMessages.append(welcome);
      const savedChat = readStore('afterdark.liveChat.' + card.dataset.liveId, []);
      savedChat.forEach(text => {
        const message = document.createElement('p');
        message.className = 'live-own-message';
        const sender = document.createElement('strong');
        sender.textContent = 'You: ';
        message.append(sender, document.createTextNode(text));
        chatMessages.append(message);
      });
      liveModal.hidden = false;
      liveRoomOptions.hidden = true;
      liveChatMuted = false;
      document.getElementById('live-chat-input').disabled = false;
      document.querySelector('#live-chat-form button').disabled = false;
      liveGrid.querySelector('[data-room-option="mute"]').textContent = 'Mute chat';
      selectedLiveGift = null;
      document.querySelectorAll('[data-live-gift]').forEach(gift => gift.classList.remove('selected'));
      document.getElementById('live-send-gift').querySelector('span').textContent = 'Send a gift';
      document.getElementById('live-room-menu').setAttribute('aria-expanded', 'false');
      document.getElementById('live-close').focus();
      updateLiveFollowButton();
    }
    function closeLivePreview() {
      stopLocalLivePreview();
      liveModal.hidden = true;
      document.body.classList.remove('live-room-open');
      const roomStatus = liveModal.querySelector('.live-topbar-status');
      roomStatus.lastChild.textContent = ' ROOM PREVIEW';
      roomStatus.classList.remove('is-active');
      if (activeLiveCard) activeLiveCard.focus();
      activeLiveCard = null;
      if (location.hash.startsWith('#live=')) history.replaceState(null, '', location.pathname + location.search);
    }
    document.querySelectorAll('.live-card').forEach(card => card.addEventListener('click', () => openLivePreview(card)));
    document.getElementById('join-live').addEventListener('click', () => {
      const firstLiveCard = document.querySelector('.live-card');
      if (firstLiveCard) openLivePreview(firstLiveCard);
    });
    document.querySelectorAll('[data-close-live]').forEach(button => button.addEventListener('click', closeLivePreview));
    function openLiveFromHash() {
      if (!location.hash.startsWith('#live=')) return false;
      let id = '';
      try { id = decodeURIComponent(location.hash.slice(6)); } catch { return false; }
      const card = Array.from(document.querySelectorAll('.live-card')).find(item => item.dataset.liveId === id);
      if (!card) return false;
      document.querySelector('.nav-item[data-tab="search"]').click();
      openLivePreview(card);
      return true;
    }
    if (location.hash.startsWith('#live=')) {
      if (gate.hidden) setTimeout(openLiveFromHash, 0);
      else document.getElementById('enter').addEventListener('click', openLiveFromHash, { once:true });
    }
    window.addEventListener('hashchange', () => {
      if (location.hash.startsWith('#live=')) openLiveFromHash();
      else if (!liveModal.hidden) closeLivePreview();
    });
    followLiveButton.addEventListener('click', () => {
      if (!activeLiveCard) return;
      const id = activeLiveCard.dataset.liveId;
      if (followedLiveRooms.has(id)) followedLiveRooms.delete(id);
      else followedLiveRooms.add(id);
      writeStore('afterdark.followedLiveRooms', Array.from(followedLiveRooms));
      updateLiveFollowButton();
      showToast(followedLiveRooms.has(id) ? 'You’re following ' + activeLiveCard.dataset.liveName : 'Unfollowed creator');
    });
    let selectedLiveGift = null;
    let liveCoins = Number(readStore('afterdark.liveCoins', 500)) || 0;
    let localLiveStream = null;
    let livePreviewRequest = 0;
    const liveCoinCount = document.getElementById('live-coin-count');
    liveCoinCount.textContent = String(liveCoins);
    document.querySelectorAll('[data-live-gift]').forEach(gift => gift.addEventListener('click', () => {
      document.querySelectorAll('[data-live-gift]').forEach(item => item.classList.remove('selected'));
      gift.classList.add('selected');
      selectedLiveGift = gift;
      document.getElementById('live-send-gift').querySelector('span').textContent = 'Send ' + gift.dataset.liveGift;
    }));
    document.getElementById('live-send-gift').addEventListener('click', () => {
      if (!selectedLiveGift) { showToast('Choose a gift first.'); return; }
      const cost = Number(selectedLiveGift.dataset.giftCost);
      if (liveCoins < cost) { showToast('You need more demo coins for that gift.'); return; }
      liveCoins -= cost;
      writeStore('afterdark.liveCoins', liveCoins);
      liveCoinCount.textContent = String(liveCoins);
      const giftName = selectedLiveGift.dataset.liveGift;
      const row = document.createElement('p');
      row.className = 'live-gift-message';
      row.textContent = 'You sent ' + giftName + ' to ' + (activeLiveCard?.dataset.liveName || 'the creator') + '!';
      document.getElementById('live-chat-messages').append(row);
      document.getElementById('live-chat-messages').scrollTop = Number.MAX_SAFE_INTEGER;
      const burst = document.createElement('span');
      burst.className = 'live-gift-burst';
      burst.textContent = selectedLiveGift.querySelector('span').textContent;
      document.getElementById('live-reaction-layer').append(burst);
      setTimeout(() => burst.remove(), 1800);
      showToast(giftName + ' sent');
    });
    function sendLiveHeart() {
      const layer = document.getElementById('live-reaction-layer');
      const heart = document.createElement('span');
      heart.className = 'live-reaction-heart';
      heart.textContent = Math.random() > .5 ? '♥' : '💋';
      heart.style.left = (18 + Math.random() * 64) + '%';
      layer.append(heart);
      setTimeout(() => heart.remove(), 1500);
    }
    document.getElementById('live-send-heart').addEventListener('click', sendLiveHeart);
    document.getElementById('live-room-art').addEventListener('dblclick', sendLiveHeart);
    let lastLiveTap = 0;
    liveRoomArt.addEventListener('pointerup', event => {
      if (event.pointerType !== 'touch' || event.target.closest('button')) return;
      const now = performance.now();
      if (now - lastLiveTap < 420) { sendLiveHeart(); lastLiveTap = 0; }
      else lastLiveTap = now;
    });
    liveFullscreenButton.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await liveRoomArt.requestFullscreen();
      } catch { showToast('Full screen is unavailable in this browser.'); }
    });
    liveRoomMenu.addEventListener('click', () => {
      liveRoomOptions.hidden = !liveRoomOptions.hidden;
      liveRoomMenu.setAttribute('aria-expanded', String(!liveRoomOptions.hidden));
    });
    liveRoomOptions.addEventListener('click', async event => {
      const button = event.target.closest('[data-room-option]');
      if (!button) return;
      if (button.dataset.roomOption === 'mute') {
        liveChatMuted = !liveChatMuted;
        document.getElementById('live-chat-input').disabled = liveChatMuted;
        document.querySelector('#live-chat-form button').disabled = liveChatMuted;
        button.textContent = liveChatMuted ? 'Unmute chat' : 'Mute chat';
        showToast(liveChatMuted ? 'Chat muted on this device' : 'Chat unmuted');
      } else if (button.dataset.roomOption === 'copy') {
        try {
          await navigator.clipboard.writeText(location.href.split('#')[0] + '#live=' + encodeURIComponent(activeLiveCard?.dataset.liveId || ''));
          showToast('Room link copied');
        } catch { showToast('Clipboard access is unavailable in this browser.'); }
      } else if (button.dataset.roomOption === 'report') {
        liveRoomOptions.querySelector('.live-report-form').hidden = false;
      }
    });
    liveRoomOptions.querySelector('.live-report-form').addEventListener('submit', event => {
      event.preventDefault();
      const reason = liveRoomOptions.querySelector('#live-report-reason').value;
      if (!reason || !activeLiveCard) return;
      const reports = readStore('afterdark.liveRoomReports', []);
      reports.push({ room:activeLiveCard.dataset.liveId, reason, createdAt:new Date().toISOString() });
      const reportStored = writeStore('afterdark.liveRoomReports', reports.slice(-50));
      event.currentTarget.reset();
      event.currentTarget.hidden = true;
      liveRoomOptions.hidden = true;
      showToast(reportStored ? 'Report saved on this device; it has not been sent to a review team.' : 'This browser could not save the report.');
    });
    async function stopLocalLivePreview() {
      livePreviewRequest += 1;
      if (localLiveStream) localLiveStream.getTracks().forEach(track => track.stop());
      localLiveStream = null;
      const video = document.getElementById('live-local-video');
      video.srcObject = null;
      video.hidden = true;
      document.getElementById('live-stage-demo').hidden = false;
      const cameraButton = document.getElementById('live-camera-toggle');
      if (cameraButton) { cameraButton.disabled = false; cameraButton.classList.remove('active'); cameraButton.textContent = 'Preview camera'; cameraButton.setAttribute('aria-label', 'Start local camera preview'); }
      const micButton = document.getElementById('live-mic-toggle');
      if (micButton) { micButton.classList.remove('active'); micButton.setAttribute('aria-pressed', 'false'); }
      const switchCameraButton = document.getElementById('live-switch-camera');
      if (switchCameraButton) { switchCameraButton.hidden = true; switchCameraButton.disabled = false; }
      if (cameraButton) {
        cameraButton.textContent = 'Preview camera';
        cameraButton.setAttribute('aria-label', 'Start a private camera preview');
        document.getElementById('live-stage-demo').append(document.createTextNode(' '), cameraButton);
      }
      liveRoomArt.classList.remove('local-preview');
      const roomStatus = liveModal.querySelector('.live-topbar-status');
      roomStatus.lastChild.textContent = ' ROOM PREVIEW';
    }
    document.getElementById('live-camera-toggle').addEventListener('click', async () => {
      if (localLiveStream) { stopLocalLivePreview(); showToast('Local camera preview stopped.'); return; }
      if (!navigator.mediaDevices?.getUserMedia) { showToast('Camera preview needs HTTPS or localhost and browser permission.'); return; }
      const requestId = ++livePreviewRequest;
      const button = document.getElementById('live-camera-toggle');
      button.disabled = true;
      button.textContent = 'Requesting camera…';
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video:true, audio:false });
        if (requestId !== livePreviewRequest || liveModal.hidden) { stream.getTracks().forEach(track => track.stop()); return; }
        localLiveStream = stream;
        const ownedStream = localLiveStream;
        ownedStream.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
          if (localLiveStream !== ownedStream) return;
          stopLocalLivePreview();
          showToast('Camera disconnected; private preview stopped.');
        }, { once:true }));
        const video = document.getElementById('live-local-video');
        video.srcObject = localLiveStream;
        video.hidden = false;
        document.getElementById('live-stage-demo').hidden = true;
        button.disabled = false; button.classList.add('active'); button.textContent = 'Stop preview'; button.setAttribute('aria-label', 'Stop local camera preview');
        document.querySelector('.live-room-tools').append(button);
        liveRoomArt.classList.add('local-preview');
        document.getElementById('live-switch-camera').hidden = false;
        const roomStatus = liveModal.querySelector('.live-topbar-status');
        roomStatus.lastChild.textContent = ' PRIVATE PREVIEW';
        showToast('Private camera preview started. It is visible only on this device.');
      } catch {
        if (requestId === livePreviewRequest) {
          button.disabled = false;
          button.textContent = 'Preview camera';
          button.setAttribute('aria-label', 'Start a private camera preview');
          showToast('Camera access was not granted. Check browser permissions.');
        }
      }
    });
    document.getElementById('live-switch-camera').addEventListener('click', async event => {
      const button = event.currentTarget;
      const previousStream = localLiveStream;
      if (!previousStream) { showToast('Start your private camera preview first.'); return; }
      button.disabled = true;
      try {
        const cameras = (await navigator.mediaDevices.enumerateDevices()).filter(device => device.kind === 'videoinput');
        const activeDeviceId = previousStream.getVideoTracks()[0]?.getSettings?.().deviceId;
        const activeIndex = cameras.findIndex(device => device.deviceId === activeDeviceId);
        if (cameras.length < 2) { showToast('Only one camera is available on this device.'); return; }
        const nextCamera = cameras[(activeIndex + 1 + cameras.length) % cameras.length];
        const nextStream = await navigator.mediaDevices.getUserMedia({ video:{ deviceId:{ exact:nextCamera.deviceId } }, audio:false });
        if (localLiveStream !== previousStream || liveModal.hidden) { nextStream.getTracks().forEach(track => track.stop()); return; }
        previousStream.getAudioTracks().forEach(track => nextStream.addTrack(track));
        const oldVideoTracks = previousStream.getVideoTracks();
        localLiveStream = nextStream;
        document.getElementById('live-local-video').srcObject = nextStream;
        nextStream.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
          if (localLiveStream !== nextStream) return;
          stopLocalLivePreview();
          showToast('Camera disconnected; private preview stopped.');
        }, { once:true }));
        oldVideoTracks.forEach(track => track.stop());
        showToast('Camera switched. Your preview is still private to this device.');
      } catch {
        if (localLiveStream === previousStream && !liveModal.hidden) showToast('Could not switch cameras. Check camera permissions.');
      } finally { button.disabled = false; }
    });
    document.getElementById('live-mic-toggle').addEventListener('click', async event => {
      const button = event.currentTarget;
      const on = button.getAttribute('aria-pressed') !== 'true';
      if (!localLiveStream) { showToast('Start your local camera preview before enabling the mic.'); return; }
      const ownedStream = localLiveStream;
      let audioTracks = localLiveStream.getAudioTracks();
      if (on && audioTracks.length === 0) {
        button.disabled = true;
        try {
          const audioStream = await navigator.mediaDevices.getUserMedia({ audio:true });
          if (localLiveStream !== ownedStream || liveModal.hidden) { audioStream.getTracks().forEach(track => track.stop()); return; }
          audioTracks = audioStream.getAudioTracks();
          audioTracks.forEach(track => {
            localLiveStream.addTrack(track);
            track.addEventListener('ended', () => {
              button.setAttribute('aria-pressed', 'false');
              button.classList.remove('active');
              showToast('Microphone disconnected.');
            }, { once:true });
          });
        } catch {
          if (localLiveStream === ownedStream && !liveModal.hidden) showToast('Microphone access was not granted. Check browser permissions.');
          return;
        }
        finally { button.disabled = false; }
      }
      button.setAttribute('aria-pressed', String(on));
      button.classList.toggle('active', on);
      audioTracks.forEach(track => { track.enabled = on; });
      showToast(on ? 'Microphone enabled for your private preview only.' : 'Microphone muted');
    });
    document.getElementById('live-chat-form').addEventListener('submit', event => {
      event.preventDefault();
      const input = document.getElementById('live-chat-input');
      const message = input.value.trim();
      if (!message) return;
      if (liveChatMuted) { showToast('Unmute chat before sending a message.'); return; }
      const row = document.createElement('p');
      row.className = 'live-own-message';
      const name = document.createElement('strong');
      name.textContent = 'You: ';
      row.append(name, document.createTextNode(message));
      const messages = document.getElementById('live-chat-messages');
      messages.append(row);
      messages.scrollTop = messages.scrollHeight;
      const roomKey = 'afterdark.liveChat.' + (activeLiveCard?.dataset.liveId || 'sample-room');
      const savedChat = readStore(roomKey, []);
      savedChat.push(message);
      writeStore(roomKey, savedChat.slice(-100));
      input.value = '';
      input.focus();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Tab' && !liveModal.hidden) {
        const focusable = Array.from(liveModal.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')).filter(el => !el.closest('[hidden]') && el.getClientRects().length);
        if (focusable.length) { const first=focusable[0], last=focusable[focusable.length-1]; if (event.shiftKey && (document.activeElement===first || !liveModal.contains(document.activeElement))) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && document.activeElement===last) { event.preventDefault(); first.focus(); } }
      }
      if (event.key === 'Escape' && !liveModal.hidden) {
        if (!liveRoomOptions.hidden) { liveRoomOptions.hidden = true; liveRoomMenu.setAttribute('aria-expanded', 'false'); }
        else closeLivePreview();
      }
    });
    function updatePreviewControls() {
      if (!activePreviewItem) return;
      const videoId = activePreviewItem.id;
      document.getElementById('preview-like').textContent = likedVideos.has(videoId) ? 'Liked' : 'Like';
      document.getElementById('preview-save').textContent = savedVideos.has(videoId) ? 'Download again' : 'Download';
    }
    function renderSimilarPreviews(currentItem) {
      const list = document.getElementById('preview-related-list');
      const items = Array.from(document.querySelectorAll('.feed-item')).filter(item => item !== currentItem);
      items.sort((a, b) => Number(b.dataset.category === currentItem.dataset.category) - Number(a.dataset.category === currentItem.dataset.category));
      list.replaceChildren();
      items.slice(0, 8).forEach(item => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'preview-related-card';
        button.setAttribute('aria-label', 'Play next: ' + item.querySelector('.feed-copy h3').textContent);
        const art = document.createElement('span');
        art.className = 'preview-related-art';
        art.dataset.category = item.dataset.category;
        const copy = document.createElement('span');
        copy.className = 'preview-related-copy';
        const title = document.createElement('strong');
        title.textContent = item.querySelector('.feed-copy h3').textContent;
        const meta = document.createElement('small');
        meta.textContent = item.dataset.category + ' · ' + formatViewCount(Number(item.dataset.views)) + ' views';
        copy.append(title, meta);
        button.append(art, copy);
        button.addEventListener('click', () => openPreview(item, previewTrigger));
        list.append(button);
      });
    }
    const previewQuality = document.getElementById('preview-quality');
    const previewSpeed = document.getElementById('preview-speed');
    previewQuality.value = readStore('afterdark.previewQuality', 'auto');
    previewSpeed.value = readStore('afterdark.previewSpeed', '1');
    previewQuality.addEventListener('change', () => writeStore('afterdark.previewQuality', previewQuality.value));
    previewSpeed.addEventListener('change', () => writeStore('afterdark.previewSpeed', previewSpeed.value));
    function openPreview(item, trigger) {
      activePreviewItem = item;
      previewTrigger = trigger;
      document.getElementById('preview-category').textContent = item.dataset.category;
      document.getElementById('preview-title').textContent = item.querySelector('.feed-copy h3').textContent;
      document.getElementById('preview-description').textContent = item.querySelector('.feed-copy p').textContent;
      document.getElementById('preview-metrics').textContent = formatViewCount(Number(item.dataset.views)) + ' views · ' + item.dataset.durationMinutes + ' min';
      previewArt.dataset.category = item.dataset.category;
      renderSimilarPreviews(item);
      previewModal.hidden = false;
      document.getElementById('preview-close').focus();
      updatePreviewControls();
    }
    function closePreview() {
      previewModal.hidden = true;
      activePreviewItem = null;
      if (previewTrigger) previewTrigger.focus();
    }
    document.querySelectorAll('[data-close-preview]').forEach(button => button.addEventListener('click', closePreview));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !liveModal.hidden) closeLivePreview();
      if (event.key === 'Escape' && !previewModal.hidden) closePreview();
    });
    document.getElementById('preview-like').addEventListener('click', () => {
      activePreviewItem?.querySelector('.feed-action.like')?.click();
      updatePreviewControls();
    });
    document.getElementById('preview-save').addEventListener('click', () => {
      activePreviewItem?.querySelector('.save-video')?.click();
      updatePreviewControls();
    });
    document.getElementById('preview-open-feed').addEventListener('click', () => {
      const item = activePreviewItem;
      if (!item) return;
      closePreview();
      document.querySelector('.nav-item[data-tab="home"]').click();
      item.scrollIntoView({ behavior:'smooth', block:'start' });
    });
    document.getElementById('preview-comments').addEventListener('click', () => {
      const item = activePreviewItem;
      if (!item) return;
      closePreview();
      document.querySelector('.nav-item[data-tab="home"]').click();
      item.scrollIntoView({ behavior:'smooth', block:'start' });
      item.querySelector('.open-comments')?.click();
    });
    let selectedFilter = 'all';
    let selectedSort = 'recommended';
    let activeGenre = '';
    const videoCarousel = document.getElementById('video-carousel');
    const videoCarouselEmpty = document.getElementById('video-carousel-empty');
    function renderFeaturedCarousel(items) {
      videoCarousel.replaceChildren();
      videoCarouselEmpty.hidden = items.length > 0;
      if (!items.length) {
        videoCarouselEmpty.textContent = activeGenre
          ? `No approved preview cards are connected for ${activeGenre} yet.`
          : 'No matching video previews found.';
        return;
      }
      items.forEach(item => {
        const card = document.createElement('button');
        card.className = 'video-preview-card';
        card.type = 'button';
        card.setAttribute('aria-label', 'Open preview: ' + item.querySelector('.feed-copy h3').textContent);
        const art = document.createElement('span');
        art.className = 'video-preview-art';
        art.dataset.category = item.dataset.category;
        const category = document.createElement('span');
        category.className = 'video-preview-category';
        category.textContent = item.dataset.category;
        const play = document.createElement('span');
        play.className = 'video-preview-play';
        play.setAttribute('aria-hidden', 'true');
        play.innerHTML = '<svg viewBox="0 0 24 24"><path d="m9 6 10 6-10 6z"></path></svg>';
        art.append(category, play);
        const copy = document.createElement('span');
        copy.className = 'video-preview-copy';
        const title = document.createElement('strong');
        title.textContent = item.querySelector('.feed-copy h3').textContent;
        const metrics = document.createElement('span');
        metrics.className = 'video-preview-metrics';
        const views = document.createElement('span');
        views.textContent = formatViewCount(Number(item.dataset.views)) + ' views';
        const duration = document.createElement('span');
        duration.textContent = item.dataset.durationMinutes + ' min';
        metrics.append(views, duration);
        copy.append(title, metrics);
        card.append(art, copy);
        card.addEventListener('click', () => openPreview(item, card));
        videoCarousel.append(card);
      });
    }
    function renderSearchResults() {
      const query = searchInput.value.trim().toLowerCase();
      const matches = Array.from(document.querySelectorAll('.feed-item')).filter(item => {
        const searchable = (item.querySelector('.feed-copy').textContent + ' ' + item.dataset.category).toLowerCase();
        const categoryMatch = selectedFilter === 'all' || (selectedFilter === 'saved' ? savedVideos.has(item.id) : item.dataset.category === selectedFilter);
        return (!query || searchable.includes(query)) && categoryMatch;
      });
      if (selectedSort === 'az') matches.sort((a, b) => a.querySelector('.feed-copy h3').textContent.localeCompare(b.querySelector('.feed-copy h3').textContent));
      if (selectedSort === 'za') matches.sort((a, b) => b.querySelector('.feed-copy h3').textContent.localeCompare(a.querySelector('.feed-copy h3').textContent));
      renderFeaturedCarousel(matches);
      resultsCount.textContent = matches.length + ' preview result' + (matches.length === 1 ? '' : 's');
      searchResults.replaceChildren();
      if (!matches.length) {
        const empty = document.createElement('p');
        empty.className = 'search-empty';
        empty.textContent = activeGenre
          ? `No approved preview listings are connected for ${activeGenre} yet.`
          : 'No matching previews found.';
        searchResults.append(empty);
        return;
      }
      matches.forEach(item => {
        const result = document.createElement('article');
        result.className = 'search-result';
        const openButton = document.createElement('button');
        openButton.className = 'search-open';
        openButton.type = 'button';
        openButton.setAttribute('aria-label', 'Quick preview: ' + item.querySelector('.feed-copy h3').textContent);
        const art = document.createElement('span');
        art.className = 'search-art';
        art.dataset.category = item.dataset.category;
        const badge = document.createElement('span');
        badge.textContent = 'QUICK PREVIEW';
        art.append(badge);
        const copy = document.createElement('span');
        copy.className = 'search-card-copy';
        const title = document.createElement('strong');
        title.textContent = item.querySelector('.feed-copy h3').textContent;
        const details = document.createElement('small');
        details.textContent = item.dataset.category + ' ? ' + item.querySelector('.feed-copy p').textContent;
        const metrics = document.createElement('span');
        metrics.className = 'search-card-metrics';
        const views = document.createElement('span');
        views.textContent = formatViewCount(Number(item.dataset.views)) + ' views';
        const duration = document.createElement('span');
        duration.textContent = item.dataset.durationMinutes + ' min';
        metrics.append(views, duration);
        copy.append(title, details, metrics);
        openButton.append(art, copy);
        openButton.addEventListener('click', () => openPreview(item, openButton));

        const actions = document.createElement('div');
        actions.className = 'search-card-actions';
        const likeButton = document.createElement('button');
        likeButton.className = 'search-card-action';
        likeButton.type = 'button';
        likeButton.innerHTML = '<span class="card-action-icon" aria-hidden="true">&#8962;</span><span>Like</span>';
        const saveButton = document.createElement('button');
        saveButton.className = 'search-card-action';
        saveButton.type = 'button';
        saveButton.innerHTML = '<img class="download-action-icon" src="./download icon.jpeg" alt="" aria-hidden="true"><span>Download</span>';
        const syncActions = () => {
          const liked = item.querySelector('.feed-action.like').dataset.liked === 'true';
          const saved = item.querySelector('.save-video').dataset.saved === 'true';
          likeButton.classList.toggle('active', liked);
          saveButton.classList.toggle('active', saved);
          likeButton.lastElementChild.textContent = liked ? 'Liked' : 'Like';
          saveButton.lastElementChild.textContent = saved ? 'Downloaded' : 'Download';
          likeButton.setAttribute('aria-pressed', String(liked));
          saveButton.setAttribute('aria-pressed', String(saved));
        };
        likeButton.addEventListener('click', () => {
          item.querySelector('.feed-action.like').click();
          syncActions();
        });
        saveButton.addEventListener('click', () => {
          item.querySelector('.save-video').click();
          syncActions();
          if (selectedFilter === 'saved' && !savedVideos.has(item.id)) renderSearchResults();
        });
        syncActions();
        actions.append(likeButton, saveButton);
        result.append(openButton, actions);
        searchResults.append(result);
      });
    }
    sortResults.addEventListener('change', () => {
      selectedSort = sortResults.value;
      renderSearchResults();
    });
    document.querySelectorAll('.view-button').forEach(button => {
      button.addEventListener('click', () => {
        const compact = button.dataset.view === 'compact';
        searchResults.classList.toggle('compact-view', compact);
        document.querySelectorAll('.view-button').forEach(view => {
          const active = view === button;
          view.classList.toggle('active', active);
          view.setAttribute('aria-pressed', String(active));
        });
      });
    });
    const channelAbout = document.getElementById('channel-about');
    document.querySelectorAll('.channel-tab').forEach(button => {
      button.addEventListener('click', () => {
        const tab = button.dataset.channelTab;
        document.querySelectorAll('.channel-tab').forEach(item => {
          const active = item === button;
          item.classList.toggle('active', active);
          item.setAttribute('aria-pressed', String(active));
        });
        channelAbout.hidden = tab !== 'about';
        if (tab === 'about') return;
        selectedFilter = tab === 'collections' ? 'Curated scenes' : 'all';
        searchInput.value = '';
        document.querySelectorAll('.topic-chip').forEach(chip => chip.classList.toggle('active', chip.dataset.filter === selectedFilter));
        renderSearchResults();
        document.querySelector('.nav-item[data-tab="search"]').click();
      });
    });
    searchInput.addEventListener('input', () => {
      activeGenre = '';
      document.querySelectorAll('.genre-card').forEach(card => card.setAttribute('aria-pressed', 'false'));
      renderSearchResults();
    });
    const featuredVideosPanel = document.querySelector('.featured-videos-panel');
    const previewAutoplayButton = document.getElementById('preview-autoplay');
    let genrePageActive = false;
    let previewCarouselInView = false;
    let previewHovering = false;
    let previewFocusWithin = false;
    let previewAutoplayEnabled = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let previewAutoplayTimer;
    function updatePreviewCarouselAutoplay() {
      clearInterval(previewAutoplayTimer);
      previewAutoplayButton.textContent = previewAutoplayEnabled ? 'Pause' : 'Play';
      previewAutoplayButton.setAttribute('aria-label', previewAutoplayEnabled ? 'Pause automatic video sliding' : 'Start automatic video sliding');
      previewAutoplayButton.setAttribute('aria-pressed', String(previewAutoplayEnabled));
      if (!previewAutoplayEnabled || !genrePageActive || !previewCarouselInView || document.hidden || !previewModal.hidden || previewHovering || previewFocusWithin) return;
      previewAutoplayTimer = setInterval(() => {
        const firstCard = videoCarousel.querySelector('.video-preview-card');
        if (!firstCard) return;
        const maxScroll = videoCarousel.scrollWidth - videoCarousel.clientWidth;
        if (maxScroll <= 2) return;
        if (videoCarousel.scrollLeft >= maxScroll - 4) videoCarousel.scrollTo({ left:0, behavior:'smooth' });
        else {
          const gap = parseFloat(getComputedStyle(videoCarousel).columnGap) || 0;
          videoCarousel.scrollBy({ left:firstCard.getBoundingClientRect().width + gap, behavior:'smooth' });
        }
      }, 3600);
    }
    function setGenrePageActive(active) {
      genrePageActive = active;
      requestAnimationFrame(() => {
        updatePreviewCarouselAutoplay();
      });
    }
    previewAutoplayButton.addEventListener('click', () => {
      previewAutoplayEnabled = !previewAutoplayEnabled;
      updatePreviewCarouselAutoplay();
    });
    featuredVideosPanel.addEventListener('pointerenter', () => { previewHovering = true; updatePreviewCarouselAutoplay(); });
    featuredVideosPanel.addEventListener('pointerleave', () => { previewHovering = false; updatePreviewCarouselAutoplay(); });
    featuredVideosPanel.addEventListener('focusin', () => { previewFocusWithin = true; updatePreviewCarouselAutoplay(); });
    featuredVideosPanel.addEventListener('focusout', () => {
      setTimeout(() => {
        previewFocusWithin = featuredVideosPanel.contains(document.activeElement);
        updatePreviewCarouselAutoplay();
      }, 0);
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        previewCarouselInView = entries[0].isIntersecting;
        updatePreviewCarouselAutoplay();
      }, { threshold:.15 }).observe(featuredVideosPanel);
    }
    document.addEventListener('visibilitychange', updatePreviewCarouselAutoplay);
    updatePreviewCarouselAutoplay();
    document.querySelectorAll('.genre-card').forEach(button => {
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => {
        activeGenre = button.querySelector('.genre-name').textContent;
        searchInput.value = button.dataset.searchTerm;
        selectedFilter = 'all';
        document.querySelectorAll('.topic-chip').forEach(chip => chip.classList.toggle('active', chip.dataset.filter === 'all'));
        document.querySelectorAll('.genre-card').forEach(card => card.setAttribute('aria-pressed', String(card === button)));
        renderSearchResults();
        document.getElementById('featured-preview-heading').scrollIntoView({ behavior:'smooth', block:'start' });
      });
    });
    document.querySelectorAll('.topic-chip').forEach(button => {
      button.addEventListener('click', () => {
        activeGenre = '';
        document.querySelectorAll('.genre-card').forEach(card => card.setAttribute('aria-pressed', 'false'));
        selectedFilter = button.dataset.filter;
        document.querySelectorAll('.topic-chip').forEach(chip => chip.classList.toggle('active', chip === button));
        renderSearchResults();
      });
    });
    renderSearchResults();
    document.getElementById('crave-surprise').addEventListener('click', () => {
      const options = searchResults.querySelectorAll('.search-open');
      if (!options.length) {
        document.querySelector('.results-heading').scrollIntoView({ behavior:'smooth', block:'start' });
        return;
      }
      const choice = options[Math.floor(Math.random() * options.length)];
      choice.scrollIntoView({ behavior:'smooth', block:'center' });
      choice.click();
    });

    // Nudes stories are private to this browser and expire after 24 hours.
    const nudesCameraModal = document.getElementById('nudes-camera-modal');
    const nudesCameraVideo = document.getElementById('nudes-camera-video');
    const nudesCameraCapture = document.getElementById('nudes-camera-capture');
    const nudesCameraStatus = document.getElementById('nudes-camera-status');
    const nudesCameraControls = document.getElementById('nudes-camera-controls');
    const nudesCameraReview = document.getElementById('nudes-camera-review');
    const nudesStoryViewer = document.getElementById('nudes-story-viewer');
    const nudesViewerContent = document.getElementById('nudes-viewer-content');
    const nudesViewerCopy = document.getElementById('nudes-viewer-copy');
    const nudesViewerProgress = document.querySelector('.nudes-viewer-progress i');
    let nudesCameraStream = null;
    let nudesCameraRequest = 0;
    let nudesFacingMode = 'user';
    let capturedSnap = '';
    let ownStorySnaps = [];
    let ownStoriesReady = Promise.resolve([]);
    let activeStorySnaps = [];
    let activeStoryIndex = 0;
    let storyTimer;
    let storyExpiryTimer;
    const followedStoryHandles = new Set(readStore('afterdark.nudesFollowing', []));
    const sampleStories = {
      mira: { name:'Mira Sol', handle:'@mira.sol', copy:'A little glimpse into a slower evening.', background:'radial-gradient(ellipse at 55% 35%,#a76578,#432638 61%,#17151b)' },
      jules: { name:'Jules & Lane', handle:'@jules.lane', copy:'Behind the scenes, in soft light.', background:'radial-gradient(ellipse at 68% 28%,#8a66b1,#392854 58%,#17151b)' },
      opal: { name:'Opal', handle:'@opal.afterhours', copy:'A quiet Sunday, just for you.', background:'radial-gradient(ellipse at 40% 32%,#c28261,#533431 57%,#17151b)' },
      noor: { name:'Noor K.', handle:'@noor.k', copy:'Checking out, taking my time.', background:'radial-gradient(ellipse at 62% 30%,#6673ae,#302c56 58%,#17151b)' },
      mila: { name:'Mila Rose', handle:'@mila.rose', copy:'A note from a soft kind of day.', background:'radial-gradient(ellipse at 40% 30%,#a2788e,#443149 58%,#17151b)' },
    };
    function stopNudesCamera() {
      nudesCameraRequest++;
      if (nudesCameraStream) nudesCameraStream.getTracks().forEach(track => track.stop());
      nudesCameraStream = null;
      nudesCameraVideo.srcObject = null;
    }
    async function startNudesCamera() {
      stopNudesCamera();
      const requestId = ++nudesCameraRequest;
      nudesCameraStatus.textContent = 'Requesting camera access…';
      if (!navigator.mediaDevices?.getUserMedia) {
        nudesCameraStatus.textContent = 'Camera needs localhost or HTTPS. Choose a photo from Gallery instead.';
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:{ ideal:nudesFacingMode }, width:{ ideal:1080 }, height:{ ideal:1920 } }, audio:false });
        if (requestId !== nudesCameraRequest || nudesCameraModal.hidden) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        nudesCameraStream = stream;
        nudesCameraVideo.srcObject = nudesCameraStream;
        nudesCameraVideo.hidden = false;
        nudesCameraCapture.hidden = true;
        nudesCameraStatus.textContent = 'Camera preview stays on this device.';
      } catch (error) {
        nudesCameraStatus.textContent = error?.name === 'NotAllowedError'
          ? 'Camera access was blocked. Allow it in your browser or choose a photo from Gallery.'
          : 'Camera unavailable on this device. You can still choose a photo from Gallery.';
      }
    }
    function openNudesCamera() {
      capturedSnap = '';
      nudesCameraModal.hidden = false;
      nudesCameraReview.hidden = true;
      nudesCameraControls.hidden = false;
      document.getElementById('nudes-snap-caption').value = '';
      startNudesCamera();
    }
    function closeNudesCamera() {
      stopNudesCamera();
      nudesCameraModal.hidden = true;
      capturedSnap = '';
      document.getElementById('nudes-gallery-input').value = '';
    }
    function showSnapReview(dataUrl) {
      if (!dataUrl) return;
      capturedSnap = dataUrl;
      nudesCameraCapture.src = dataUrl;
      nudesCameraCapture.hidden = false;
      nudesCameraVideo.hidden = true;
      nudesCameraControls.hidden = true;
      nudesCameraReview.hidden = false;
      stopNudesCamera();
      nudesCameraStatus.textContent = 'Preview your snap before adding it to your story.';
    }
    document.getElementById('nudes-own-story').addEventListener('click', async () => {
      await ownStoriesReady;
      if (ownStorySnaps.length) openNudesStory(ownStorySnaps, 0);
      else openNudesCamera();
    });
    document.querySelectorAll('[data-camera-close]').forEach(button => button.addEventListener('click', closeNudesCamera));
    document.getElementById('nudes-shutter').addEventListener('click', () => {
      if (!nudesCameraStream || nudesCameraVideo.readyState < 2) {
        showToast('Allow camera access or choose a photo from Gallery.');
        return;
      }
      const canvas = document.createElement('canvas');
      const width = nudesCameraVideo.videoWidth || 720;
      const height = nudesCameraVideo.videoHeight || 1280;
      const scale = Math.min(1, 1440 / Math.max(width, height));
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      canvas.getContext('2d').drawImage(nudesCameraVideo, 0, 0, canvas.width, canvas.height);
      showSnapReview(canvas.toDataURL('image/jpeg', .88));
    });
    document.getElementById('nudes-gallery-input').addEventListener('change', event => {
      const file = event.target.files?.[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) { showToast('Choose an image for your story.'); return; }
      if (file.size > 12 * 1024 * 1024) { showToast('Choose an image under 12 MB.'); return; }
      const reader = new FileReader();
      reader.onload = () => showSnapReview(String(reader.result || ''));
      reader.onerror = () => showToast('That image could not be opened. Try another one.');
      reader.readAsDataURL(file);
    });
    async function switchNudesCamera() {
      nudesFacingMode = nudesFacingMode === 'user' ? 'environment' : 'user';
      await startNudesCamera();
    }
    document.getElementById('nudes-camera-flip').addEventListener('click', switchNudesCamera);
    document.getElementById('nudes-camera-switch').addEventListener('click', switchNudesCamera);
    document.getElementById('nudes-review-retake').addEventListener('click', () => {
      nudesCameraReview.hidden = true;
      nudesCameraControls.hidden = false;
      nudesCameraCapture.hidden = true;
      startNudesCamera();
    });
    document.getElementById('nudes-review-post').addEventListener('click', async event => {
      const button = event.currentTarget;
      if (!capturedSnap || button.dataset.storyPosting === 'true') return;
      button.dataset.storyPosting = 'true';
      button.disabled = true;
      try {
        const createdAt = Date.now();
        const id = button.dataset.storyPostId || (crypto.randomUUID ? crypto.randomUUID() : `story-${createdAt}-${Math.random().toString(36).slice(2)}`);
        button.dataset.storyPostId = id;
        await window.NudesStoryStorage.save({
          id,
          image: capturedSnap,
          copy: document.getElementById('nudes-snap-caption').value.trim(),
          createdAt
        });
        ownStorySnaps = await window.NudesStoryStorage.list();
        updateOwnStoryCard();
        closeNudesCamera();
        showToast('Added to My Story. It expires automatically after 24 hours.');
      } catch (error) {
        showToast(error.message || 'This story could not be saved. Try again.');
      } finally {
        delete button.dataset.storyPosting;
        delete button.dataset.storyPostId;
        button.disabled = false;
      }
    });
    function updateOwnStoryCard() {
      const art = document.querySelector('#nudes-own-story .nudes-story-art');
      if (!ownStorySnaps.length) {
        art.style.backgroundImage = '';
        art.classList.remove('has-own-snap');
        document.querySelector('#nudes-own-story .nudes-story-handle').textContent = 'Add a nude';
        document.getElementById('nudes-own-story').setAttribute('aria-label', 'Add to your story');
        return;
      }
      const latestStory = ownStorySnaps[ownStorySnaps.length - 1];
      art.style.backgroundImage = `url("${latestStory.image}")`;
      art.classList.add('has-own-snap');
      const firstExpiry = Math.min(...ownStorySnaps.map(story => Number(story.expiresAt)));
      const hoursLeft = Math.max(1, Math.ceil((firstExpiry - Date.now()) / 3600000));
      document.querySelector('#nudes-own-story .nudes-story-handle').textContent = `${ownStorySnaps.length} ${ownStorySnaps.length === 1 ? 'snap' : 'snaps'} · expires in ${hoursLeft}h`;
      document.getElementById('nudes-own-story').setAttribute('aria-label', 'View your ' + ownStorySnaps.length + ' story snaps');
      scheduleOwnStoryExpiry();
    }
    function scheduleOwnStoryExpiry() {
      clearTimeout(storyExpiryTimer);
      if (!ownStorySnaps.length) return;
      const nextExpiry = Math.min(...ownStorySnaps.map(story => Number(story.expiresAt)));
      storyExpiryTimer = setTimeout(async () => {
        try { ownStorySnaps = await window.NudesStoryStorage.list(); }
        catch (error) { console.warn('Expired stories could not be refreshed.', error); }
        updateOwnStoryCard();
      }, Math.max(0, nextExpiry - Date.now()) + 20);
    }
    ownStoriesReady = window.NudesStoryStorage.list().then(stories => {
      ownStorySnaps = stories;
      updateOwnStoryCard();
      return stories;
    }).catch(error => {
      console.warn('Private stories could not be loaded.', error);
      return [];
    });
    function openNudesStory(snaps, index = 0) {
      activeStorySnaps = snaps;
      activeStoryIndex = Math.max(0, Math.min(index, snaps.length - 1));
      nudesStoryViewer.hidden = false;
      renderNudesStory();
    }
    function renderNudesStory() {
      clearTimeout(storyTimer);
      const snap = activeStorySnaps[activeStoryIndex];
      if (!snap) { nudesStoryViewer.hidden = true; return; }
      document.getElementById('nudes-viewer-name').textContent = snap.name || 'My Story';
      if (snap.own && Number(snap.expiresAt) <= Date.now()) {
        void window.NudesStoryStorage.remove(snap.id);
        ownStorySnaps = ownStorySnaps.filter(story => story.id !== snap.id);
        updateOwnStoryCard();
        moveNudesStory(1);
        return;
      }
      if (snap.own && snap.createdAt) {
        const hours = Math.max(0, Math.floor((Date.now() - Number(snap.createdAt)) / 3600000));
        document.getElementById('nudes-viewer-time').textContent = hours < 1 ? 'Just now · expires in 24h' : `${hours}h ago · expires in ${Math.max(1, 24 - hours)}h`;
      } else {
        document.getElementById('nudes-viewer-time').textContent = snap.time || 'Today';
      }
      const followButton = document.getElementById('nudes-viewer-follow');
      followButton.hidden = !snap.handle;
      followButton.textContent = followedStoryHandles.has(snap.handle) ? 'Following' : 'Follow';
      followButton.setAttribute('aria-pressed', String(followedStoryHandles.has(snap.handle)));
      nudesViewerCopy.textContent = snap.copy || '';
      nudesViewerContent.classList.toggle('has-snap', Boolean(snap.image));
      nudesViewerContent.style.backgroundImage = snap.image ? `url("${snap.image}")` : (snap.background || '');
      nudesViewerProgress.classList.remove('playing');
      void nudesViewerProgress.offsetWidth;
      nudesViewerProgress.classList.add('playing');
      storyTimer = setTimeout(() => moveNudesStory(1), 8000);
    }
    function moveNudesStory(direction) {
      const next = activeStoryIndex + direction;
      if (next < 0) { nudesStoryViewer.hidden = true; clearTimeout(storyTimer); return; }
      if (next >= activeStorySnaps.length) { nudesStoryViewer.hidden = true; clearTimeout(storyTimer); return; }
      activeStoryIndex = next;
      renderNudesStory();
    }
    document.querySelectorAll('[data-story-close]').forEach(button => button.addEventListener('click', () => { nudesStoryViewer.hidden = true; clearTimeout(storyTimer); }));
    document.getElementById('nudes-viewer-prev').addEventListener('click', () => moveNudesStory(-1));
    document.getElementById('nudes-viewer-next').addEventListener('click', () => moveNudesStory(1));
    document.getElementById('nudes-viewer-react').addEventListener('click', event => {
      const button = event.currentTarget;
      const reacted = button.dataset.reacted === 'true';
      button.dataset.reacted = String(!reacted);
      button.textContent = reacted ? '♡' : '♥';
      button.style.color = reacted ? '' : '#ff5268';
    });
    document.getElementById('nudes-viewer-send').addEventListener('click', () => {
      const reply = document.getElementById('nudes-viewer-reply');
      if (!reply.value.trim()) return;
      reply.value = '';
      showToast('Story replies need a connected account.');
    });
    document.getElementById('nudes-viewer-more').addEventListener('click', () => showToast('Story reporting and creator controls need the connected safety service.'));
    document.getElementById('nudes-viewer-follow').addEventListener('click', event => {
      const handle = activeStorySnaps[activeStoryIndex]?.handle;
      if (!handle) return;
      if (followedStoryHandles.has(handle)) followedStoryHandles.delete(handle);
      else followedStoryHandles.add(handle);
      writeStore('afterdark.nudesFollowing', Array.from(followedStoryHandles));
      event.currentTarget.textContent = followedStoryHandles.has(handle) ? 'Following' : 'Follow';
      event.currentTarget.setAttribute('aria-pressed', String(followedStoryHandles.has(handle)));
      filterNudesDiscovery(nudesSearchInput.value);
    });
    document.querySelectorAll('[data-story-id]').forEach(button => button.addEventListener('click', () => {
      const storyList = Object.values(sampleStories).map(story => ({ ...story, time:'Today' }));
      const storyIndex = Object.keys(sampleStories).indexOf(button.dataset.storyId);
      if (storyIndex < 0) return;
      button.querySelector('.nudes-story-ring')?.classList.remove('nudes-unseen');
      openNudesStory(storyList, storyIndex);
    }));
    const nudesSearch = document.getElementById('nudes-search');
    const nudesSearchInput = document.getElementById('nudes-search-input');
    document.getElementById('nudes-search-toggle').addEventListener('click', () => { nudesSearch.hidden = false; nudesSearchInput.focus(); });
    document.getElementById('nudes-search-close').addEventListener('click', () => { nudesSearch.hidden = true; nudesSearchInput.value = ''; filterNudesDiscovery(''); });
    const nudesHandlesByName = { 'Mira Sol':'@mira.sol', 'Jules & Lane':'@jules.lane', 'Opal':'@opal.afterhours', 'Noor K.':'@noor.k', 'Mila Rose':'@mila.rose' };
    document.getElementById('nudes-empty-search').textContent = 'No Nudes posts match these filters yet.';
    let activeNudesTopic = 'all';
    function filterNudesDiscovery(query) {
      const normalized = query.trim().toLowerCase();
      let visible = 0;
      const followingOnly = discoveryModes[discoveryModeIndex] === 'Following';
      document.querySelectorAll('.nudes-discover-card').forEach(card => {
        const creatorHandle = nudesHandlesByName[card.dataset.discoverCreator];
        const matchesQuery = !normalized || (card.textContent + ' ' + card.dataset.discoverCreator + ' ' + (creatorHandle || '')).toLowerCase().includes(normalized);
        const tags = (card.dataset.nudesTags || 'portraits').split(',');
        const hasSaved = typeof getCreatorPhotos === 'function' && getCreatorPhotos(card.dataset.discoverCreator).some(photo => savedNudesPins.has(photo.id));
        const matchesTopic = activeNudesTopic === 'all' || (activeNudesTopic === 'saved' ? hasSaved : tags.includes(activeNudesTopic));
        const matches = matchesQuery && matchesTopic && !blockedNudesCreators.has(creatorHandle) && (!followingOnly || followedStoryHandles.has(creatorHandle));
        card.hidden = !matches;
        if (matches) visible++;
      });
      document.querySelectorAll('[data-story-id]').forEach(card => {
        const matchesQuery = !normalized || (card.textContent + ' ' + card.dataset.storyHandle).toLowerCase().includes(normalized);
        const matchesTopic = activeNudesTopic === 'all' || activeNudesTopic === 'new' || activeNudesTopic === 'popular' || activeNudesTopic === 'portraits' || activeNudesTopic === 'saved' || activeNudesTopic === 'lingerie' || activeNudesTopic === 'behind the scenes';
        const matches = matchesQuery && matchesTopic && !blockedNudesCreators.has(card.dataset.storyHandle) && (!followingOnly || followedStoryHandles.has(card.dataset.storyHandle));
        card.hidden = !matches;
        if (matches) visible++;
      });
      document.getElementById('nudes-empty-search').hidden = visible > 0;
    }
    nudesSearchInput.addEventListener('input', () => filterNudesDiscovery(nudesSearchInput.value));
    let nudesStoryAudience = readStore('afterdark.nudesStoryAudience','Friends');
    document.getElementById('nudes-story-privacy').textContent = nudesStoryAudience;
    document.getElementById('nudes-story-privacy').addEventListener('click', event => {
      const button = event.currentTarget;
      nudesStoryAudience = nudesStoryAudience === 'Friends' ? 'Only me' : 'Friends';
      button.textContent = nudesStoryAudience;
      writeStore('afterdark.nudesStoryAudience', nudesStoryAudience);
      showToast(button.textContent === 'Only me' ? 'Story audience set to Only me for this demo.' : 'Story audience set to Friends for this demo.');
    });
    const discoveryModes = ['For you','Following','Recent'];
    let discoveryModeIndex = 0;
    document.getElementById('nudes-discover-filter').addEventListener('click', event => {
      discoveryModeIndex = (discoveryModeIndex + 1) % discoveryModes.length;
      event.currentTarget.innerHTML = `${discoveryModes[discoveryModeIndex]} <span aria-hidden="true">⌄</span>`;
      filterNudesDiscovery(nudesSearchInput.value);
      showToast(discoveryModes[discoveryModeIndex] + ' stories selected.');
    });
    document.getElementById('nudes-profile').addEventListener('click', () => {
      document.querySelector('.nav-item[data-tab="upload"]').click();
      setCreatorView('profile');
    });
    document.getElementById('nudes-notifications').addEventListener('click', () => showToast('You’re all caught up.'));
    document.getElementById('nudes-add-friends').addEventListener('click', () => { nudesSearch.hidden = false; nudesSearchInput.focus(); showToast('Search for creators to find people to follow.'); });
    const nudesUserControls = document.createElement('div');
    nudesUserControls.className = 'nudes-user-controls';
    nudesUserControls.hidden = true;
    nudesUserControls.innerHTML = '<strong>Hidden creators</strong><p class="nudes-hidden-empty">Creators you hide will be removed from your stories and discovery on this device.</p><div class="nudes-hidden-creators"></div>';
    document.querySelector('.nudes-header').after(nudesUserControls);
    function renderHiddenNudesCreators() {
      const container = nudesUserControls.querySelector('.nudes-hidden-creators');
      container.replaceChildren();
      nudesUserControls.querySelector('.nudes-hidden-empty').hidden = blockedNudesCreators.size > 0;
      blockedNudesCreators.forEach(handle => {
        const creatorName = Object.keys(nudesHandlesByName).find(name => nudesHandlesByName[name] === handle) || handle;
        const row = document.createElement('div');
        row.className = 'nudes-hidden-row';
        const name = document.createElement('span');
        name.textContent = creatorName;
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Show again';
        button.addEventListener('click', () => {
          blockedNudesCreators.delete(handle);
          writeStore('afterdark.nudesHiddenCreators', Array.from(blockedNudesCreators));
          renderHiddenNudesCreators();
          filterNudesDiscovery(nudesSearchInput.value);
          showToast(creatorName + ' is back in Nudes.');
        });
        row.append(name,button);
        container.append(row);
      });
    }
    document.getElementById('nudes-more').addEventListener('click', () => {
      nudesUserControls.hidden = !nudesUserControls.hidden;
      renderHiddenNudesCreators();
    });
    const nudesSafetyMenu = document.createElement('div');
    nudesSafetyMenu.className = 'nudes-safety-menu';
    nudesSafetyMenu.hidden = true;
    nudesSafetyMenu.innerHTML = '<button type="button" id="nudes-hide-creator">Hide creator from this device</button><button type="button" id="nudes-report-creator">Report content</button>';
    document.querySelector('.nudes-gallery-dialog').append(nudesSafetyMenu);
    const nudesReportModal = document.createElement('div');
    nudesReportModal.className = 'nudes-report-modal';
    nudesReportModal.hidden = true;
    nudesReportModal.innerHTML = '<section role="dialog" aria-modal="true" aria-labelledby="nudes-report-title"><button type="button" class="nudes-report-close" aria-label="Close report">×</button><p class="nudes-kicker">NUDES · SAFETY</p><h2 id="nudes-report-title">Report a concern</h2><p>Reports are saved only in this browser demo and are not sent to a review team.</p><form id="nudes-report-form"><label>What is the concern?<select required name="reason"><option value="">Choose a reason</option><option>Consent or rights concern</option><option>Possible underage content</option><option>Impersonation</option><option>Harassment or unsafe behavior</option><option>Other</option></select></label><label>Details (optional)<textarea name="details" rows="3" maxlength="500" placeholder="Add details for your report draft"></textarea></label><button type="submit">Save report draft</button></form></section>';
    document.body.append(nudesReportModal);
    nudesReportModal.querySelector('.nudes-report-close').addEventListener('click', () => { nudesReportModal.hidden = true; });
    nudesReportModal.addEventListener('click', event => { if (event.target === nudesReportModal) nudesReportModal.hidden = true; });
    nudesReportModal.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();
      if (!activeBoardCreator) return;
      const form = new FormData(event.currentTarget);
      const reports = readStore('afterdark.nudesReportDrafts', []);
      reports.push({ creator:activeBoardCreator, reason:form.get('reason'), details:form.get('details'), createdAt:new Date().toISOString() });
      writeStore('afterdark.nudesReportDrafts', reports);
      event.currentTarget.reset();
      nudesReportModal.hidden = true;
      showToast('Report draft saved on this device; it was not sent.');
    });
    document.getElementById('nudes-hide-creator').addEventListener('click', () => {
      const handle = boardCreatorInfo[activeBoardCreator]?.handle;
      if (!handle) return;
      blockedNudesCreators.add(handle);
      writeStore('afterdark.nudesHiddenCreators', Array.from(blockedNudesCreators));
      nudesSafetyMenu.hidden = true;
      nudesGalleryModal.hidden = true;
      if (!nudesPinModal.hidden) nudesPinModal.hidden = true;
      filterNudesDiscovery(nudesSearchInput.value);
      showToast(activeBoardCreator + ' is hidden on this device.');
    });
    document.getElementById('nudes-report-creator').addEventListener('click', () => {
      nudesSafetyMenu.hidden = true;
      nudesReportModal.hidden = false;
      nudesReportModal.querySelector('select').focus();
    });
    const nudesGalleryModal = document.getElementById('nudes-gallery-modal');
    const nudesPinModal = document.getElementById('nudes-pin-modal');
    const followedPins = followedStoryHandles;
    const blockedNudesCreators = new Set(readStore('afterdark.nudesHiddenCreators', []));
    const savedNudesPins = new Set(readStore('afterdark.nudesSavedPins', []));
    const boardCreatorInfo = {
      'Mira Sol': { handle:'@mira.sol', initials:'MS', bio:'Soft light, confident looks, and little moments from behind the scenes.' },
      'Jules & Lane': { handle:'@jules.lane', initials:'JL', bio:'Two creators sharing their favorite looks, sets, and studio moments.' },
      'Opal': { handle:'@opal.afterhours', initials:'O', bio:'After-hours style, playful portraits, and everyday confidence.' },
      'Noor K.': { handle:'@noor.k', initials:'NK', bio:'A personal collection of polished portraits and getting-ready moments.' },
      'Mila Rose': { handle:'@mila.rose', initials:'MR', bio:'Lingerie looks, warm portraits, and playful details from the studio.' },
      'Rae Vale': { handle:'@rae.vale', initials:'RV', bio:'A personal edit of intimate portraits and after-hours style.' },
      'Kira Moon': { handle:'@kira.moon', initials:'KM', bio:'Soft-focus looks, set details, and confident creator moments.' },
      'Talia Blue': { handle:'@talia.blue', initials:'TB', bio:'A mix of beauty, fashion, and adults-only creator stories.' },
    };
    const boardPhotoIdeas = [
      { title:'Soft morning light', category:'Photos', caption:'A quiet portrait before the day begins.' },
      { title:'The red set', category:'Style', caption:'A favorite look from the wardrobe rack.' },
      { title:'Getting ready', category:'Photos', caption:'Behind the scenes before the camera rolls.' },
      { title:'After-hours mood', category:'Style', caption:'Warm light and a little confidence.' },
      { title:'Studio notes', category:'Photos', caption:'A glimpse of the creative process.' },
      { title:'Silk and shadows', category:'Style', caption:'A soft-focus look from the latest shoot.' },
      { title:'Between takes', category:'Photos', caption:'An unhurried moment from set.' },
      { title:'Golden hour edit', category:'Style', caption:'Saved from a late afternoon shoot.' },
      { title:'The black lace edit', category:'Lingerie', caption:'A tasteful styling idea from the creator wardrobe.' },
      { title:'Robe reveal', category:'Behind the scenes', caption:'A little look at the set before filming.' },
      { title:'Mirror-light portrait', category:'Photos', caption:'A warm, candid portrait in soft light.' },
      { title:'Red room moodboard', category:'Style', caption:'Color, lighting, and set inspiration.' },
      { title:'Sunday softness', category:'Lingerie', caption:'Relaxed styling for a slow Sunday.' },
      { title:'Set details', category:'Behind the scenes', caption:'Small details from a creator shoot.' },
      { title:'Confidence, close-up', category:'Photos', caption:'An intimate portrait with a confident feel.' },
      { title:'After dark palette', category:'Style', caption:'A creator-picked palette for evening content.' },
      { title:'Silk robe styling', category:'Lingerie', caption:'A polished look with a soft finish.' },
      { title:'Lights before action', category:'Behind the scenes', caption:'The studio just before the first take.' },
      { title:'Soft-focus set', category:'Photos', caption:'A dreamy portrait from the creator collection.' },
      { title:'The dressing room', category:'Behind the scenes', caption:'A private peek at getting ready for a shoot.' },
    ];
    let activeBoardCreator = '';
    let activeBoardFilter = 'all';
    let activeBoardCollection = 'all';
    let activeNudesPin = null;
    let activeNudesPinPhotos = [];
    let activeNudesPinIndex = 0;
    const creatorNames = Object.keys(boardCreatorInfo);
    creatorNames.forEach((creator, index) => {
      const info = boardCreatorInfo[creator];
      nudesHandlesByName[creator] = info.handle;
      if (index < 4 || document.querySelector(`[data-story-handle="${info.handle}"]`)) return;
      const storyId = info.handle.replace(/[^a-z0-9]/gi, '');
      const story = { name:creator, handle:info.handle, copy:'A fresh adults-only creator edit.', background:`radial-gradient(ellipse at ${35 + index * 6}% 30%,#bd6571,#4c2633 57%,#18151a)` };
      sampleStories[storyId] = story;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'nudes-story-card';
      card.dataset.storyId = storyId;
      card.dataset.storyName = creator;
      card.dataset.storyHandle = info.handle;
      card.innerHTML = `<span class="nudes-story-ring nudes-unseen"><span class="nudes-story-art story-art-five"><span>${info.initials}</span></span></span><span class="nudes-story-name"></span><span class="nudes-story-handle"></span>`;
      card.querySelector('.nudes-story-name').textContent = creator;
      card.querySelector('.nudes-story-handle').textContent = info.handle;
      card.addEventListener('click', () => {
        const storyList = Object.values(sampleStories).map(item => ({ ...item, time:'Today' }));
        const storyIndex = Object.keys(sampleStories).indexOf(storyId);
        card.querySelector('.nudes-story-ring')?.classList.remove('nudes-unseen');
        openNudesStory(storyList, storyIndex);
      });
      document.getElementById('nudes-story-rail').append(card);
    });
    const nudesDiscoveryGrid = document.getElementById('nudes-discover-grid');
    creatorNames.slice(4).forEach((creator, index) => {
      const info = boardCreatorInfo[creator];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `nudes-discover-card discover-extra discover-extra-${index + 1}`;
      card.dataset.discoverTitle = creator + '’s Nudes Edit';
      card.dataset.discoverCreator = creator;
      card.dataset.discoverCopy = info.bio;
      const art = document.createElement('span');
      art.className = 'discover-art';
      const portrait = document.createElement('span');
      portrait.className = `discover-portrait portrait-extra-${index + 1}`;
      const tag = document.createElement('span');
      tag.className = 'discover-tag';
      tag.textContent = index === 0 ? 'LINGERIE LOOKS' : index === 1 ? 'NUDE PORTRAITS' : index === 2 ? 'AFTER HOURS' : 'CREATOR EDIT';
      art.append(portrait, tag);
      const meta = document.createElement('span');
      meta.className = 'discover-meta';
      const avatar = document.createElement('span');
      avatar.className = 'discover-avatar';
      avatar.textContent = info.initials;
      const byline = document.createElement('span');
      byline.className = 'discover-byline';
      const title = document.createElement('strong');
      title.textContent = creator + '’s Edit';
      const subline = document.createElement('small');
      subline.textContent = info.handle + ' · Adult creator';
      byline.append(title, subline);
      const more = document.createElement('span');
      more.className = 'discover-menu';
      more.textContent = '•••';
      meta.append(avatar, byline, more);
      card.append(art, meta);
      nudesDiscoveryGrid.append(card);
    });
    const nudesTopicTags = {
      'Mira Sol':['new','popular','portraits','behind the scenes'],
      'Jules & Lane':['popular','portraits','behind the scenes'],
      'Opal':['popular','portraits','style'],
      'Noor K.':['new','lingerie','behind the scenes'],
      'Mila Rose':['new','lingerie','portraits'],
      'Rae Vale':['popular','lingerie','portraits'],
      'Kira Moon':['new','behind the scenes','portraits'],
      'Talia Blue':['lingerie','style','popular'],
    };
    document.querySelectorAll('.nudes-discover-card').forEach(card => {
      card.dataset.nudesTags = (nudesTopicTags[card.dataset.discoverCreator] || ['portraits']).join(',');
    });
    const nudesTopicRail = document.createElement('div');
    nudesTopicRail.className = 'nudes-topic-rail';
    nudesTopicRail.setAttribute('role','group');
    nudesTopicRail.setAttribute('aria-label','Browse Nudes categories');
    [['all','For you'],['new','New'],['popular','Popular'],['lingerie','Lingerie'],['portraits','Portraits'],['behind the scenes','Behind the scenes'],['saved','Saved']].forEach(([topic,label], index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.nudesTopic = topic;
      button.textContent = label;
      button.classList.toggle('active', index === 0);
      button.setAttribute('aria-pressed', String(index === 0));
      button.addEventListener('click', () => {
        activeNudesTopic = topic;
        nudesTopicRail.querySelectorAll('button').forEach(item => {
          const active = item === button;
          item.classList.toggle('active', active);
          item.setAttribute('aria-pressed', String(active));
        });
        filterNudesDiscovery(nudesSearchInput.value);
      });
      nudesTopicRail.append(button);
    });
    document.querySelectorAll('.nudes-topic-rail').forEach(existingRail => existingRail.remove());
    document.querySelector('.nudes-friends').after(nudesTopicRail);
    function getCreatorPhotos(creator) {
      const info = boardCreatorInfo[creator] || boardCreatorInfo['Mira Sol'];
      const creatorOffset = Math.max(0, creatorNames.indexOf(creator));
      return boardPhotoIdeas.map((idea, index) => ({
        ...idea,
        creator,
        handle:info.handle,
        id:info.handle + '-' + (index + 1),
        theme:((index + creatorOffset) % 8) + 1,
        initials:info.initials,
        collection:idea.category === 'Lingerie' ? 'lingerie-edit' : idea.category === 'Behind the scenes' ? 'studio-stories' : idea.category === 'Style' ? 'after-dark' : 'portrait-edit',
        popularity:8 - ((index * 3 + creatorOffset) % 8),
      }));
    }
    const nudesCollectionRail = document.createElement('section');
    nudesCollectionRail.className = 'nudes-collections';
    nudesCollectionRail.setAttribute('aria-label','Nudes creator collections');
    nudesCollectionRail.innerHTML = '<p>COLLECTIONS</p><div class="nudes-collection-list"></div>';
    const nudesCollectionList = nudesCollectionRail.querySelector('.nudes-collection-list');
    const nudesCollections = [['all','All pics'],['portrait-edit','Portrait edit'],['lingerie-edit','Lingerie edit'],['studio-stories','Behind the scenes'],['after-dark','After dark']];
    nudesCollections.forEach(([collection,label], index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.boardCollection = collection;
      button.innerHTML = `<strong>${label}</strong><small>${collection === 'all' ? 'Full creator board' : 'Curated set'}</small>`;
      button.classList.toggle('active', index === 0);
      button.addEventListener('click', () => {
        activeBoardCollection = collection;
        activeBoardFilter = 'all';
        renderNudesGallery();
      });
      nudesCollectionList.append(button);
    });
    document.querySelector('.nudes-creator-identity').after(nudesCollectionRail);
    function createNudesPinCard(photo, compact = false) {
      const card = document.createElement('article');
      card.className = 'nudes-pin-card';
      const open = document.createElement('button');
      open.type = 'button';
      open.className = 'nudes-pin-open';
      open.setAttribute('aria-label', 'Open ' + photo.title + ' by ' + photo.creator);
      const art = document.createElement('span');
      art.className = 'nudes-pin-art pin-art-' + photo.theme;
      const watermark = document.createElement('span');
      watermark.className = 'nudes-pin-watermark';
      watermark.textContent = 'NUDES';
      art.append(watermark);
      open.append(art);
      open.addEventListener('click', () => openNudesPin(photo));
      const save = document.createElement('button');
      save.type = 'button';
      save.className = 'nudes-pin-heart' + (savedNudesPins.has(photo.id) ? ' saved' : '');
      save.textContent = savedNudesPins.has(photo.id) ? '♥' : '♡';
      save.setAttribute('aria-label', (savedNudesPins.has(photo.id) ? 'Remove saved picture ' : 'Save picture ') + photo.title);
      save.setAttribute('aria-pressed', String(savedNudesPins.has(photo.id)));
      save.addEventListener('click', () => toggleNudesPinSave(photo));
      const caption = document.createElement('span');
      caption.className = 'nudes-pin-caption';
      const title = document.createElement('strong');
      title.textContent = photo.title;
      const details = document.createElement('small');
      details.textContent = compact ? photo.creator : photo.category + ' · ' + photo.creator;
      caption.append(title, details);
      card.append(open, save, caption);
      return card;
    }
    function renderNudesGallery() {
      const creator = activeBoardCreator;
      const info = boardCreatorInfo[creator];
      if (!info) return;
      document.getElementById('nudes-gallery-title').textContent = creator + ' · Nudes';
      document.getElementById('nudes-gallery-name').textContent = creator;
      document.getElementById('nudes-gallery-handle').textContent = info.handle + ' · Adult creator';
      document.getElementById('nudes-gallery-bio').textContent = info.bio;
      document.getElementById('nudes-gallery-avatar').textContent = info.initials;
      const followButton = document.getElementById('nudes-gallery-follow');
      followButton.textContent = followedPins.has(info.handle) ? 'Following' : 'Follow';
      followButton.setAttribute('aria-pressed', String(followedPins.has(info.handle)));
      const grid = document.getElementById('nudes-gallery-grid');
      grid.replaceChildren();
      let photos = activeBoardFilter === 'saved'
        ? creatorNames.flatMap(getCreatorPhotos)
        : getCreatorPhotos(creator);
      if (activeBoardCollection !== 'all') photos = photos.filter(photo => photo.collection === activeBoardCollection);
      if (['photos','style','lingerie','behind the scenes'].includes(activeBoardFilter)) photos = photos.filter(photo => photo.category.toLowerCase() === activeBoardFilter);
      if (activeBoardFilter === 'portraits') photos = photos.filter(photo => photo.category === 'Photos');
      if (activeBoardFilter === 'new') photos = photos.slice().sort((a,b) => Number(b.id.split('-').pop()) - Number(a.id.split('-').pop()));
      if (activeBoardFilter === 'popular') photos = photos.slice().sort((a,b) => b.popularity - a.popularity);
      if (activeBoardFilter === 'saved') photos = photos.filter(photo => savedNudesPins.has(photo.id));
      photos.forEach(photo => grid.append(createNudesPinCard(photo)));
      document.getElementById('nudes-gallery-empty').hidden = photos.length > 0;
      document.querySelectorAll('[data-gallery-filter]').forEach(button => {
        const active = button.dataset.galleryFilter === activeBoardFilter;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      nudesCollectionRail.querySelectorAll('[data-board-collection]').forEach(button => {
        button.classList.toggle('active', button.dataset.boardCollection === activeBoardCollection);
      });
    }
    function openNudesGallery(creator) {
      activeBoardCreator = boardCreatorInfo[creator] ? creator : 'Mira Sol';
      activeBoardFilter = 'all';
      activeBoardCollection = 'all';
      renderNudesGallery();
      nudesGalleryModal.hidden = false;
    }
    function toggleNudesPinSave(photo) {
      if (savedNudesPins.has(photo.id)) savedNudesPins.delete(photo.id);
      else savedNudesPins.add(photo.id);
      writeStore('afterdark.nudesSavedPins', Array.from(savedNudesPins));
      renderNudesGallery();
      if (activeNudesPin?.id === photo.id) updateNudesPinSaveButton();
      if (!nudesPinModal.hidden) renderNudesRelated();
      showToast(savedNudesPins.has(photo.id) ? 'Saved to My board.' : 'Removed from My board.');
    }
    function updateNudesPinSaveButton() {
      const saved = activeNudesPin && savedNudesPins.has(activeNudesPin.id);
      const button = document.getElementById('nudes-pin-save');
      button.textContent = saved ? '♥ Saved to board' : '♡ Save to board';
      button.setAttribute('aria-pressed', String(Boolean(saved)));
    }
    function renderNudesRelated() {
      const container = document.getElementById('nudes-related-grid');
      container.replaceChildren();
      if (!activeNudesPin) return;
      getCreatorPhotos(activeNudesPin.creator).filter(photo => photo.id !== activeNudesPin.id).slice(0, 4).forEach(photo => container.append(createNudesPinCard(photo, true)));
    }
    function openNudesPin(photo) {
      activeNudesPin = photo;
      activeNudesPinPhotos = getCreatorPhotos(photo.creator);
      activeNudesPinIndex = Math.max(0, activeNudesPinPhotos.findIndex(item => item.id === photo.id));
      document.getElementById('nudes-pin-title').textContent = photo.title;
      document.getElementById('nudes-pin-description').textContent = photo.caption + '  ·  ' + photo.creator;
      const feature = document.getElementById('nudes-pin-feature');
      feature.replaceChildren();
      const art = document.createElement('div');
      art.className = 'nudes-pin-art pin-art-' + photo.theme;
      const watermark = document.createElement('span');
      watermark.className = 'nudes-pin-watermark';
      watermark.textContent = 'NUDES';
      art.append(watermark);
      const previous = document.createElement('button');
      previous.type = 'button';
      previous.className = 'nudes-pin-nav nudes-pin-prev';
      previous.setAttribute('aria-label','Previous picture');
      previous.textContent = '‹';
      previous.addEventListener('click', () => moveNudesPin(-1));
      const next = document.createElement('button');
      next.type = 'button';
      next.className = 'nudes-pin-nav nudes-pin-next';
      next.setAttribute('aria-label','Next picture');
      next.textContent = '›';
      next.addEventListener('click', () => moveNudesPin(1));
      feature.append(art,previous,next);
      updateNudesPinSaveButton();
      renderNudesRelated();
      nudesPinModal.hidden = false;
    }
    function moveNudesPin(direction) {
      if (!activeNudesPinPhotos.length) return;
      activeNudesPinIndex = (activeNudesPinIndex + direction + activeNudesPinPhotos.length) % activeNudesPinPhotos.length;
      openNudesPin(activeNudesPinPhotos[activeNudesPinIndex]);
    }
    const nudesPinFeature = document.getElementById('nudes-pin-feature');
    let pinSwipeStart = null;
    nudesPinFeature.addEventListener('pointerdown', event => {
      pinSwipeStart = event.target.closest('button') ? null : event.clientX;
    });
    nudesPinFeature.addEventListener('pointerup', event => {
      if (pinSwipeStart === null) return;
      const distance = event.clientX - pinSwipeStart;
      pinSwipeStart = null;
      if (Math.abs(distance) > 55) moveNudesPin(distance < 0 ? 1 : -1);
    });
    nudesPinFeature.addEventListener('pointercancel', () => { pinSwipeStart = null; });
    document.querySelectorAll('[data-gallery-close]').forEach(button => button.addEventListener('click', () => { nudesGalleryModal.hidden = true; }));
    document.querySelectorAll('[data-pin-close]').forEach(button => button.addEventListener('click', () => { nudesPinModal.hidden = true; }));
    document.querySelectorAll('.nudes-discover-card').forEach(card => card.addEventListener('click', () => openNudesGallery(card.dataset.discoverCreator)));
    document.querySelectorAll('[data-gallery-filter]').forEach(button => button.addEventListener('click', () => {
      activeBoardFilter = button.dataset.galleryFilter;
      activeBoardCollection = 'all';
      renderNudesGallery();
    }));
    const galleryFilterRow = document.querySelector('.nudes-gallery-tabs');
    ['New','Popular','Portraits','Lingerie','Behind the scenes'].forEach(label => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.galleryFilter = label.toLowerCase();
      button.textContent = label;
      button.addEventListener('click', () => {
        activeBoardFilter = button.dataset.galleryFilter;
        activeBoardCollection = 'all';
        renderNudesGallery();
      });
      galleryFilterRow.append(button);
    });
    document.getElementById('nudes-gallery-follow').addEventListener('click', () => {
      const handle = boardCreatorInfo[activeBoardCreator].handle;
      if (followedPins.has(handle)) followedPins.delete(handle);
      else followedPins.add(handle);
      writeStore('afterdark.nudesFollowing', Array.from(followedPins));
      renderNudesGallery();
    });
    document.getElementById('nudes-board-button').addEventListener('click', () => {
      activeBoardFilter = activeBoardFilter === 'saved' ? 'all' : 'saved';
      activeBoardCollection = 'all';
      renderNudesGallery();
      showToast(activeBoardFilter === 'saved' ? 'Showing pictures saved to My board.' : 'Showing all creator pictures.');
    });
    document.getElementById('nudes-gallery-more').addEventListener('click', () => { nudesSafetyMenu.hidden = !nudesSafetyMenu.hidden; });
    document.getElementById('nudes-pin-save').addEventListener('click', () => { if (activeNudesPin) toggleNudesPinSave(activeNudesPin); });
    document.getElementById('nudes-pin-creator').addEventListener('click', () => {
      if (!activeNudesPin) return;
      nudesPinModal.hidden = true;
      openNudesGallery(activeNudesPin.creator);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        nudesPinModal.hidden = true;
        nudesGalleryModal.hidden = true;
        nudesSafetyMenu.hidden = true;
        nudesReportModal.hidden = true;
        nudesUserControls.hidden = true;
      } else if (!nudesPinModal.hidden && event.key === 'ArrowLeft') moveNudesPin(-1);
      else if (!nudesPinModal.hidden && event.key === 'ArrowRight') moveNudesPin(1);
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      if (!nudesCameraModal.hidden) closeNudesCamera();
      if (!nudesStoryViewer.hidden) { nudesStoryViewer.hidden = true; clearTimeout(storyTimer); }
    });

    // Keep one collections rail even when legacy guarded initializers run more than once.
    document.querySelectorAll('.nudes-collections').forEach((rail, index) => { if (index > 0) rail.remove(); });
    }
