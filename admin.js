'use strict';

(() => {
  const $ = selector => document.querySelector(selector);
  const loginPanel = $('#admin-login-panel');
  const dashboard = $('#admin-dashboard');
  const loginForm = $('#admin-login-form');
  const loginStatus = $('#login-status');
  const passkeyLoginButton = $('#admin-passkey-login');
  const passkeySetupButton = $('#admin-passkey-setup');
  const editorForm = $('#content-form');
  const editorStatus = $('#editor-status');
  const listStatus = $('#list-status');
  const contentList = $('#content-list');
  const contentEmpty = $('#content-empty');
  const SECTION_LABELS = { home: 'Home', crave: 'Crave', new_photos: 'Nudes Photos', inner_circle: 'Inner Circle' };
  let records = [];
  let activeSection = 'home';
  let selectedStatus = 'published';

  async function api(path, options = {}) {
    const response = await fetch(path, {
      credentials: 'same-origin',
      ...options,
      headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) }
    });
    let payload = {};
    try { payload = await response.json(); } catch { /* Handle empty and proxy error responses below. */ }
    if (!response.ok) throw new Error(payload.error || `Request failed (${response.status}).`);
    return payload;
  }

  function status(node, message, error = false) {
    node.textContent = message;
    node.classList.toggle('error', error);
  }

  function notify(message) {
    const toast = $('#admin-toast');
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => { toast.hidden = true; }, 3200);
  }

  function showLogin(message = '') {
    loginPanel.hidden = false;
    dashboard.hidden = true;
    if (message) status(loginStatus, message, true);
  }

  function showDashboard() {
    loginPanel.hidden = true;
    dashboard.hidden = false;
  }

  function updateSection(section) {
    activeSection = section;
    $('#content-section').value = section;
    document.querySelectorAll('[data-section-tab]').forEach(button => {
      const active = button.dataset.sectionTab === section;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
    });
    const photos = section === 'new_photos';
    const inner = section === 'inner_circle';
    $('#section-kicker').textContent = `${SECTION_LABELS[section].toUpperCase()} UPLOAD`;
    $('#editor-title').textContent = photos ? 'Add photos' : 'Add a video';
    $('#media-instruction').textContent = photos
      ? 'Select one or more photos. They upload directly to KINK.'
      : 'Choose a video file. It uploads directly to KINK.';
    $('#video-fields').hidden = photos;
    $('#video-url-field').hidden = photos;
    $('#thumbnail-fields').hidden = photos;
    $('#photo-url-field').hidden = !photos;
    $('#photo-file-field').hidden = !photos;
    $('#access-field').hidden = !inner;
    // A hosted URL and a selected file are alternatives; the backend validates
    // that exactly one useful media source was provided after uploads finish.
    $('#video-url').required = false;
    $('#video-file').required = false;
    $('#photo-urls').required = false;
    $('#photo-files').required = false;
    $('#video-url').placeholder = section === 'inner_circle' ? 'Private Cloudinary URL (recommended)' : 'Cloudinary or Doodstream HTTPS link';
    if (inner) $('#access-level').value = 'monthly_subscription';
  }

  function resetEditor(section = activeSection) {
    editorForm.reset();
    $('#content-id').value = '';
    $('#content-section').value = section;
    $('#edit-state').textContent = 'New item';
    $('#cancel-edit').hidden = true;
    status(editorStatus, '');
    updateSection(section);
  }

  async function uploadToCloudinary(file, resourceType) {
    if (!file) return '';
    const maxBytes = 100 * 1024 * 1024;
    if (file.size > maxBytes) throw new Error('Keep uploads under 100 MB. For larger files, upload to Cloudinary first and paste the URL.');
    const signature = await api('/api/v1/admin/cloudinary-signature', {
      method: 'POST', body: JSON.stringify({ resourceType })
    });
    const data = new FormData();
    data.set('file', file);
    data.set('api_key', signature.apiKey);
    data.set('timestamp', String(signature.timestamp));
    data.set('folder', signature.folder);
    data.set('signature', signature.signature);
    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(signature.cloudName)}/${resourceType}/upload`;
    const response = await fetch(endpoint, { method: 'POST', body: data });
    let result = {};
    try { result = await response.json(); } catch { /* Cloudinary may return a non-JSON gateway error. */ }
    if (!response.ok || !result.secure_url) throw new Error(result.error?.message || 'Cloudinary could not upload this file. Check the Cloudinary account and upload limit.');
    return result.secure_url;
  }

  async function readForm(statusValue) {
    const section = activeSection;
    const photos = section === 'new_photos';
    const record = {
      title: $('#content-title').value.trim(),
      description: $('#content-description').value.trim(),
      category: $('#content-category').value.trim(),
      tags: $('#content-tags').value.split(',').map(tag => tag.trim()).filter(Boolean),
      section,
      status: statusValue
    };
    if (photos) {
      status(editorStatus, 'Uploading photos…');
      const photoUrls = $('#photo-urls').value.split(/\r?\n/).map(url => url.trim()).filter(Boolean);
      for (const file of $('#photo-files').files) photoUrls.push(await uploadToCloudinary(file, 'image'));
      record.photo_urls = [...new Set(photoUrls)];
      record.video_url = null;
      record.thumbnail_url = null;
    } else {
      status(editorStatus, 'Preparing upload…');
      record.video_url = await uploadToCloudinary($('#video-file').files[0], 'video') || $('#video-url').value.trim();
      record.thumbnail_url = await uploadToCloudinary($('#thumbnail-file').files[0], 'image') || $('#thumbnail-url').value.trim() || null;
      record.photo_urls = [];
      if (section === 'inner_circle') record.access_level = 'monthly_subscription';
    }
    return record;
  }

  function formatDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function safeImageUrl(value) {
    if (typeof value !== 'string') return '';
    try { const url = new URL(value); return url.protocol === 'https:' ? url.href : ''; }
    catch { return ''; }
  }

  function updateMetrics() {
    for (const section of Object.keys(SECTION_LABELS)) {
      const items = records.filter(item => item.section === section);
      const total = section === 'new_photos' ? items.reduce((sum, item) => sum + (item.photo_urls || []).length, 0) : items.length;
      $(`#count-${section}`).textContent = String(total);
    }
  }

  function updateCategoryOptions() {
    const select = $('#filter-category');
    const selected = select.value;
    const categories = [...new Set(records.map(item => item.category).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    select.replaceChildren(new Option('All categories', ''), ...categories.map(category => new Option(category, category)));
    if (categories.includes(selected)) select.value = selected;
  }

  function renderRecords() {
    const query = $('#content-search').value.trim().toLowerCase();
    const section = $('#filter-section').value;
    const category = $('#filter-category').value;
    const shown = records.filter(item => {
      const searchable = [item.title, item.description, item.category, ...(item.tags || [])].join(' ').toLowerCase();
      return (!query || searchable.includes(query)) && (!section || item.section === section) && (!category || item.category === category);
    });
    contentList.replaceChildren();
    contentEmpty.hidden = shown.length > 0;
    for (const item of shown) {
      const row = document.createElement('article');
      row.className = 'content-row';
      const photo = safeImageUrl(item.thumbnail_url) || safeImageUrl(item.photo_urls?.[0]);
      if (photo) {
        const image = document.createElement('img');
        image.className = 'content-thumb';
        image.src = photo;
        image.alt = '';
        image.loading = 'lazy';
        row.append(image);
      } else {
        const placeholder = document.createElement('div');
        placeholder.className = 'content-thumb placeholder';
        placeholder.textContent = item.section === 'new_photos' ? '▧' : '▶';
        row.append(placeholder);
      }
      const info = document.createElement('div');
      info.className = 'content-info';
      const title = document.createElement('strong');
      title.textContent = item.title;
      const detail = document.createElement('p');
      detail.textContent = `${SECTION_LABELS[item.section] || item.section} · ${item.category} · ${formatDate(item.created_at)}`;
      const tags = document.createElement('div');
      tags.className = 'row-meta';
      for (const label of [item.status, ...(item.tags || []).slice(0, 3)]) {
        const tag = document.createElement('span');
        tag.className = `tag ${label === 'published' ? 'published' : label === 'draft' ? 'draft' : ''}`;
        tag.textContent = label;
        tags.append(tag);
      }
      info.append(title, detail, tags);
      row.append(info);
      const actions = document.createElement('div');
      actions.className = 'row-actions';
      actions.append(
        actionButton('Edit', () => editRecord(item)),
        actionButton(item.status === 'published' ? 'Unpublish' : 'Publish', () => void changeStatus(item)),
        actionButton('Delete', () => void deleteRecord(item), 'delete')
      );
      row.append(actions);
      contentList.append(row);
    }
    updateMetrics();
    updateCategoryOptions();
  }

  function actionButton(label, action, extraClass = '') {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    if (extraClass) button.classList.add(extraClass);
    button.addEventListener('click', action);
    return button;
  }

  async function loadRecords() {
    status(listStatus, 'Loading content…');
    try {
      records = (await api('/api/v1/admin/content')).content || [];
      listStatus.textContent = records.length ? `${records.length} item${records.length === 1 ? '' : 's'}` : '';
      renderRecords();
    } catch (error) {
      status(listStatus, error.message, true);
      if (error.message.includes('Sign in')) showLogin(error.message);
    }
  }

  function editRecord(item) {
    updateSection(item.section);
    $('#content-id').value = item.id;
    $('#content-title').value = item.title || '';
    $('#content-description').value = item.description || '';
    $('#content-category').value = item.category || '';
    $('#content-tags').value = (item.tags || []).join(', ');
    $('#video-url').value = item.video_url || '';
    $('#thumbnail-url').value = item.thumbnail_url || '';
    $('#photo-urls').value = (item.photo_urls || []).join('\n');
    $('#edit-state').textContent = 'Editing';
    $('#cancel-edit').hidden = false;
    $('#editor-title').textContent = 'Edit content';
    $('#rights-confirmed').checked = true;
    status(editorStatus, 'Editing existing content. Choose Publish or Save draft to update its status.');
    $('#content-title').focus();
    $('.editor').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function changeStatus(item) {
    try {
      await api(`/api/v1/admin/content/${encodeURIComponent(item.id)}`, {
        method: 'PATCH', body: JSON.stringify({ ...item, status: item.status === 'published' ? 'draft' : 'published' })
      });
      await loadRecords();
      notify(item.status === 'published' ? 'Content unpublished.' : 'Content published.');
    } catch (error) { notify(error.message); }
  }

  async function deleteRecord(item) {
    if (!window.confirm(`Delete “${item.title}”? This removes its database record but leaves the hosted file in Cloudinary.`)) return;
    try {
      await api(`/api/v1/admin/content/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
      records = records.filter(record => record.id !== item.id);
      renderRecords();
      notify('Content record deleted. The Cloudinary file was not deleted.');
    } catch (error) { notify(error.message); }
  }

  async function authenticate() {
    const submit = loginForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    status(loginStatus, 'Signing in…');
    try {
      await api('/api/v1/admin/session', { method: 'POST', body: JSON.stringify({ password: $('#admin-password').value }) });
      $('#admin-password').value = '';
      showDashboard();
      await loadRecords();
    } catch (error) { status(loginStatus, error.message, true); }
    finally { submit.disabled = false; }
  }

  async function authenticateWithPasskey() {
    if (!window.SimpleWebAuthnBrowser?.startAuthentication) {
      status(loginStatus, 'Device passkey support did not load. Refresh and try again.', true);
      return;
    }
    passkeyLoginButton.disabled = true;
    status(loginStatus, 'Waiting for fingerprint / passkey…');
    try {
      const options = await api('/api/v1/admin/passkey/auth/options', { method: 'POST', body: '{}' });
      const credential = await window.SimpleWebAuthnBrowser.startAuthentication({ optionsJSON: options });
      await api('/api/v1/admin/passkey/auth/verify', { method: 'POST', body: JSON.stringify(credential) });
      showDashboard();
      await loadRecords();
    } catch (error) {
      status(loginStatus, error.message || 'Fingerprint sign-in was canceled.', true);
    } finally {
      passkeyLoginButton.disabled = false;
    }
  }

  async function registerAdminPasskey() {
    if (!window.SimpleWebAuthnBrowser?.startRegistration) {
      notify('Device passkey support did not load. Refresh and try again.');
      return;
    }
    passkeySetupButton.disabled = true;
    try {
      const options = await api('/api/v1/admin/passkey/register/options', { method: 'POST', body: '{}' });
      const credential = await window.SimpleWebAuthnBrowser.startRegistration({ optionsJSON: options });
      await api('/api/v1/admin/passkey/register/verify', { method: 'POST', body: JSON.stringify(credential) });
      notify('Fingerprint / passkey sign-in is ready on this device.');
    } catch (error) {
      notify(error.message || 'Could not set up a device passkey.');
    } finally {
      passkeySetupButton.disabled = false;
    }
  }

  loginForm.addEventListener('submit', event => { event.preventDefault(); void authenticate(); });
  passkeyLoginButton.addEventListener('click', () => void authenticateWithPasskey());
  passkeySetupButton.addEventListener('click', () => void registerAdminPasskey());
  $('#admin-logout').addEventListener('click', async () => {
    try { await api('/api/v1/admin/session', { method: 'DELETE' }); } catch { /* Clear local dashboard even if the session expired. */ }
    showLogin('You have signed out.');
    loginForm.reset();
  });
  document.querySelectorAll('[data-section-tab]').forEach(button => button.addEventListener('click', () => {
    updateSection(button.dataset.sectionTab);
    if (!$('#content-id').value) status(editorStatus, '');
  }));
  document.querySelectorAll('[data-save-status]').forEach(button => button.addEventListener('click', () => {
    selectedStatus = button.dataset.saveStatus;
    editorForm.requestSubmit();
  }));
  editorForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!$('#rights-confirmed').checked) return;
    const submitButtons = [...editorForm.querySelectorAll('button')];
    submitButtons.forEach(button => { button.disabled = true; });
    try {
      const content = await readForm(selectedStatus);
      const id = $('#content-id').value;
      status(editorStatus, selectedStatus === 'published' ? 'Publishing…' : 'Saving draft…');
      await api(id ? `/api/v1/admin/content/${encodeURIComponent(id)}` : '/api/v1/admin/content', {
        method: id ? 'PATCH' : 'POST', body: JSON.stringify(content)
      });
      resetEditor(activeSection);
      await loadRecords();
      notify(selectedStatus === 'published' ? 'Published to the selected site section.' : 'Draft saved.');
      window.dispatchEvent(new CustomEvent('kink:content-updated', { detail: { section: activeSection } }));
    } catch (error) { status(editorStatus, error.message, true); }
    finally { submitButtons.forEach(button => { button.disabled = false; }); }
  });
  $('#cancel-edit').addEventListener('click', () => resetEditor(activeSection));
  $('#new-content').addEventListener('click', () => { resetEditor(activeSection); $('.editor').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  $('#refresh-content').addEventListener('click', () => void loadRecords());
  $('#content-search').addEventListener('input', renderRecords);
  $('#filter-section').addEventListener('change', renderRecords);
  $('#filter-category').addEventListener('change', renderRecords);

  updateSection('home');
  api('/api/v1/admin/session').then(session => {
    if (!session.configured) return showLogin('Admin login is not configured. Copy .env.example to .env, set KINK_ADMIN_PASSWORD, then restart the server.');
    if (session.authenticated) { showDashboard(); void loadRecords(); }
    else showLogin();
  }).catch(error => showLogin(error.message));
})();
