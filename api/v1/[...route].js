'use strict';

const crypto = require('node:crypto');
const {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse
} = require('@simplewebauthn/server');

const SECTIONS = new Set(['home', 'crave', 'new_photos', 'inner_circle']);
const STATUSES = new Set(['draft', 'published']);
const ADMIN_COOKIE = '__Host-kink_admin';
const ADMIN_PASSKEY_CHALLENGE_COOKIE = 'kink_admin_passkey_challenge';
const ADMIN_TTL_SECONDS = 8 * 60 * 60;
const loginAttempts = new Map();

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function send(res, status, value, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  for (const [name, headerValue] of Object.entries(headers)) res.setHeader(name, headerValue);
  res.end(JSON.stringify(value));
}

function getCookie(req, name) {
  for (const part of String(req.headers.cookie || '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return value.join('=');
  }
  return '';
}

function passwordConfigured() {
  return String(process.env.KINK_ADMIN_PASSWORD || '').length >= 16;
}

function sessionSecret() {
  return process.env.KINK_ADMIN_SESSION_SECRET || process.env.KINK_ADMIN_PASSWORD || '';
}

function sessionToken(expiry) {
  const payload = Buffer.from(String(expiry)).toString('base64url');
  const signature = crypto.createHmac('sha256', sessionSecret()).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function authenticated(req) {
  if (!passwordConfigured()) return false;
  const [payload, suppliedSignature] = getCookie(req, ADMIN_COOKIE).split('.');
  if (!payload || !suppliedSignature) return false;
  const expected = crypto.createHmac('sha256', sessionSecret()).update(payload).digest();
  let supplied;
  try { supplied = Buffer.from(suppliedSignature, 'base64url'); } catch { return false; }
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) return false;
  const expiry = Number(Buffer.from(payload, 'base64url').toString('utf8'));
  return Number.isSafeInteger(expiry) && expiry > Date.now();
}

function requireAdmin(req) {
  if (!passwordConfigured()) throw new HttpError(503, 'Admin login is not configured. Set a 16-character or longer KINK_ADMIN_PASSWORD on Vercel.');
  if (!authenticated(req)) throw new HttpError(401, 'Sign in to the admin dashboard.');
}

function setAdminCookie(res, token, clear = false) {
  const cookie = `${ADMIN_COOKIE}=${clear ? '' : token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${clear ? 0 : ADMIN_TTL_SECONDS}`;
  appendCookie(res, cookie);
}

function appendCookie(res, cookie) {
  const current = res.getHeader('Set-Cookie');
  res.setHeader('Set-Cookie', current ? [...(Array.isArray(current) ? current : [current]), cookie] : cookie);
}

function passkeyOrigin(req) {
  assertSameOrigin(req);
  const parsed = new URL(String(req.headers.origin));
  return { origin: parsed.origin, rpID: parsed.hostname };
}

function passkeyChallengeCookie(res, challenge, purpose, origin, clear = false) {
  const value = clear ? '' : Buffer.from(JSON.stringify({ challenge, purpose, expiresAt: Date.now() + 5 * 60 * 1000 })).toString('base64url');
  const signature = clear ? '' : crypto.createHmac('sha256', sessionSecret()).update(value).digest('base64url');
  const secure = origin.startsWith('https:') ? '; Secure' : '';
  appendCookie(res, `${ADMIN_PASSKEY_CHALLENGE_COOKIE}=${clear ? '' : `${value}.${signature}`}; Path=/; HttpOnly; SameSite=Strict${secure}; Max-Age=${clear ? 0 : 300}`);
}

function readPasskeyChallenge(req, expectedPurpose) {
  const [value, signature] = getCookie(req, ADMIN_PASSKEY_CHALLENGE_COOKIE).split('.');
  if (!value || !signature) throw new HttpError(400, 'Passkey request expired. Start again.');
  const expected = crypto.createHmac('sha256', sessionSecret()).update(value).digest();
  let supplied;
  try { supplied = Buffer.from(signature, 'base64url'); } catch { throw new HttpError(400, 'Passkey request is invalid.'); }
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) throw new HttpError(400, 'Passkey request is invalid.');
  let state;
  try { state = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')); } catch { throw new HttpError(400, 'Passkey request is invalid.'); }
  if (state.purpose !== expectedPurpose || !state.challenge || state.expiresAt <= Date.now()) throw new HttpError(400, 'Passkey request expired. Start again.');
  return state.challenge;
}

async function adminPasskeys() {
  try {
    return await supabaseRequest('admin_passkeys', '?select=credential_id,public_key,counter,transports&order=created_at.asc') || [];
  } catch (error) {
    if (error instanceof HttpError && /content tables are missing/i.test(error.message)) {
      throw new HttpError(503, 'Admin fingerprint storage is not set up. Run supabase/admin_passkeys.sql in the Supabase SQL Editor.');
    }
    throw error;
  }
}

function passkeyCredential(row) {
  return {
    id: row.credential_id,
    publicKey: new Uint8Array(Buffer.from(row.public_key, 'base64url')),
    counter: Number(row.counter || 0),
    transports: Array.isArray(row.transports) ? row.transports : []
  };
}

function assertSameOrigin(req) {
  const origin = String(req.headers.origin || '');
  if (!origin || origin === 'null') throw new HttpError(403, 'A same-origin request is required.');
  let parsed;
  try { parsed = new URL(origin); } catch { throw new HttpError(403, 'A same-origin request is required.'); }
  const requestHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  if (!['https:', 'http:'].includes(parsed.protocol) || parsed.host.toLowerCase() !== requestHost) {
    throw new HttpError(403, 'A same-origin request is required.');
  }
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string' && req.body) {
    try { return JSON.parse(req.body); } catch { throw new HttpError(400, 'Request body must be valid JSON.'); }
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 256 * 1024) throw new HttpError(413, 'Request body is too large.');
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); }
  catch { throw new HttpError(400, 'Request body must be valid JSON.'); }
}

function parseHttpsUrl(value, field, optional = false) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text && optional) return null;
  if (!text || text.length > 2048) throw new HttpError(400, `${field} is required and must be a valid HTTPS link.`);
  let parsed;
  try { parsed = new URL(text); } catch { throw new HttpError(400, `${field} must be a valid HTTPS link.`); }
  if (parsed.protocol !== 'https:') throw new HttpError(400, `${field} must use HTTPS.`);
  return parsed.href;
}

function normalizeContent(body) {
  const section = String(body.section || '');
  if (!SECTIONS.has(section)) throw new HttpError(400, 'Choose a valid section.');
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  if (!title || title.length > 140) throw new HttpError(400, 'Title is required and must be 140 characters or fewer.');
  if (description.length > 4000) throw new HttpError(400, 'Description must be 4,000 characters or fewer.');
  if (!category || category.length > 100) throw new HttpError(400, 'Category is required and must be 100 characters or fewer.');
  const rawTags = Array.isArray(body.tags) ? body.tags : String(body.tags || '').split(',');
  const tags = [...new Set(rawTags.map(tag => String(tag).trim()).filter(Boolean))].slice(0, 30);
  if (tags.some(tag => tag.length > 50)) throw new HttpError(400, 'Each tag must be 50 characters or fewer.');
  const status = String(body.status || 'draft');
  if (!STATUSES.has(status)) throw new HttpError(400, 'Choose Draft or Published.');

  let videoUrl = null;
  let thumbnailUrl = null;
  let photoUrls = [];
  let accessLevel = null;
  if (section === 'new_photos') {
    const rawPhotos = Array.isArray(body.photo_urls) ? body.photo_urls : [];
    photoUrls = [...new Set(rawPhotos.map(value => parseHttpsUrl(value, 'Photo URL')).filter(Boolean))];
    if (!photoUrls.length) throw new HttpError(400, 'Add at least one photo URL or upload a photo.');
    if (photoUrls.length > 30) throw new HttpError(400, 'Add no more than 30 photos to one post.');
  } else {
    videoUrl = parseHttpsUrl(body.video_url, 'Video URL');
    thumbnailUrl = parseHttpsUrl(body.thumbnail_url, 'Thumbnail URL', true);
  }
  if (section === 'inner_circle') accessLevel = 'monthly_subscription';
  return {
    title, description, video_url: videoUrl, thumbnail_url: thumbnailUrl,
    photo_urls: photoUrls, category, tags, section, access_level: accessLevel, status
  };
}

function supabaseConfig() {
  const rawUrl = String(process.env.SUPABASE_URL || '');
  const secretKey = String(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '');
  if (!rawUrl || !secretKey) throw new HttpError(503, 'Supabase is not configured. Add the project URL and Secret API key to Vercel.');
  let url;
  try { url = new URL(rawUrl); } catch { throw new HttpError(503, 'SUPABASE_URL is not a valid URL.'); }
  if (url.protocol !== 'https:') throw new HttpError(503, 'SUPABASE_URL must use HTTPS.');
  return { origin: url.origin, secretKey };
}

async function supabaseRequest(table, query = '', { method = 'GET', body, prefer } = {}) {
  const { origin, secretKey } = supabaseConfig();
  const headers = { apikey: secretKey, Accept: 'application/json' };
  if (!secretKey.startsWith('sb_secret_')) headers.Authorization = `Bearer ${secretKey}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (prefer) headers.Prefer = prefer;
  let response;
  try {
    response = await fetch(`${origin}/rest/v1/${table}${query}`, {
      method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
  } catch {
    throw new HttpError(502, 'Supabase could not be reached. Check the URL and network connection.');
  }
  const text = await response.text();
  let payload = null;
  try { payload = text ? JSON.parse(text) : null; } catch { /* A safe generic error follows. */ }
  if (!response.ok) {
    if (response.status === 401) throw new HttpError(503, 'Supabase rejected the server key. Use this project’s Secret API key.');
    if (response.status === 404) throw new HttpError(503, 'Supabase content tables are missing. Apply supabase/schema.sql to this project.');
    throw new HttpError(502, `Supabase request failed (${response.status}).`);
  }
  return payload;
}

function safePublicItem(row) {
  const locked = row.section === 'inner_circle';
  const item = {
    id: row.id, title: row.title, description: row.description,
    thumbnail_url: row.thumbnail_url, photo_urls: locked ? [] : (row.photo_urls || []),
    category: row.category, tags: row.tags || [], section: row.section,
    access_level: row.access_level, status: row.status, created_at: row.created_at,
    is_locked: locked
  };
  if (!locked) item.video_url = row.video_url;
  return item;
}

async function contentApi(req, res, url) {
  const section = url.searchParams.get('section') || '';
  if (!SECTIONS.has(section)) throw new HttpError(400, 'Choose a valid content section.');
  const query = new URLSearchParams({
    select: 'id,title,description,video_url,thumbnail_url,photo_urls,category,tags,section,access_level,status,created_at',
    section: `eq.${section}`, status: 'eq.published', order: 'created_at.desc', limit: '200'
  });
  const rows = await supabaseRequest('content', `?${query.toString()}`) || [];
  return send(res, 200, { content: rows.map(safePublicItem), isMember: false });
}

async function adminApi(req, res, pathname) {
  if (pathname === '/api/v1/admin/session' && req.method === 'GET') {
    return send(res, 200, { configured: passwordConfigured(), authenticated: authenticated(req) });
  }
  if (pathname === '/api/v1/admin/session' && req.method === 'POST') {
    assertSameOrigin(req);
    if (!passwordConfigured()) throw new HttpError(503, 'Set a 16-character or longer KINK_ADMIN_PASSWORD in Vercel.');
    const address = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
    const recent = (loginAttempts.get(address) || []).filter(time => Date.now() - time < 15 * 60 * 1000);
    if (recent.length >= 8) throw new HttpError(429, 'Too many login attempts. Wait 15 minutes and try again.');
    recent.push(Date.now());
    loginAttempts.set(address, recent);
    const body = await readJson(req);
    const supplied = Buffer.from(String(body.password || ''));
    const expected = Buffer.from(process.env.KINK_ADMIN_PASSWORD);
    if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
      throw new HttpError(401, 'The admin password is incorrect.');
    }
    loginAttempts.delete(address);
    setAdminCookie(res, sessionToken(Date.now() + ADMIN_TTL_SECONDS * 1000));
    return send(res, 200, { authenticated: true });
  }
  if (pathname === '/api/v1/admin/session' && req.method === 'DELETE') {
    assertSameOrigin(req);
    setAdminCookie(res, '', true);
    return send(res, 200, { authenticated: false });
  }

  if (pathname === '/api/v1/admin/passkey/auth/options' && req.method === 'POST') {
    const { origin, rpID } = passkeyOrigin(req);
    const rows = await adminPasskeys();
    if (!rows.length) throw new HttpError(404, 'No device passkey is registered yet. Sign in with your password and set one up first.');
    const options = await generateAuthenticationOptions({
      rpID,
      allowCredentials: rows.map(row => ({ id: row.credential_id, transports: Array.isArray(row.transports) ? row.transports : [] })),
      userVerification: 'required'
    });
    passkeyChallengeCookie(res, options.challenge, 'authentication', origin);
    return send(res, 200, options);
  }
  if (pathname === '/api/v1/admin/passkey/auth/verify' && req.method === 'POST') {
    const { origin, rpID } = passkeyOrigin(req);
    const expectedChallenge = readPasskeyChallenge(req, 'authentication');
    const body = await readJson(req);
    const rows = await adminPasskeys();
    const row = rows.find(item => item.credential_id === body.id);
    if (!row) throw new HttpError(401, 'That device passkey is not registered for KINK Admin.');
    const verification = await verifyAuthenticationResponse({
      response: body,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
      credential: passkeyCredential(row)
    });
    if (!verification.verified) throw new HttpError(401, 'Fingerprint/passkey verification failed.');
    await supabaseRequest('admin_passkeys', `?credential_id=eq.${encodeURIComponent(row.credential_id)}`, {
      method: 'PATCH', body: { counter: verification.authenticationInfo.newCounter }, prefer: 'return=minimal'
    });
    setAdminCookie(res, sessionToken(Date.now() + ADMIN_TTL_SECONDS * 1000));
    passkeyChallengeCookie(res, '', '', origin, true);
    return send(res, 200, { authenticated: true });
  }
  if (pathname === '/api/v1/admin/passkey/register/options' && req.method === 'POST') {
    requireAdmin(req);
    const { origin, rpID } = passkeyOrigin(req);
    const rows = await adminPasskeys();
    const options = await generateRegistrationOptions({
      rpName: 'KINK Admin',
      rpID,
      userName: 'KINK owner',
      userDisplayName: 'KINK Admin',
      userID: new Uint8Array(Buffer.from('kink-admin-owner')),
      attestationType: 'none',
      supportedAlgorithmIDs: [-7, -257],
      excludeCredentials: rows.map(row => ({ id: row.credential_id, transports: Array.isArray(row.transports) ? row.transports : [] })),
      authenticatorSelection: { residentKey: 'preferred', userVerification: 'required', authenticatorAttachment: 'platform' }
    });
    passkeyChallengeCookie(res, options.challenge, 'registration', origin);
    return send(res, 200, options);
  }
  if (pathname === '/api/v1/admin/passkey/register/verify' && req.method === 'POST') {
    requireAdmin(req);
    const { origin, rpID } = passkeyOrigin(req);
    const expectedChallenge = readPasskeyChallenge(req, 'registration');
    const body = await readJson(req);
    const verification = await verifyRegistrationResponse({
      response: body,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true
    });
    if (!verification.verified || !verification.registrationInfo) throw new HttpError(400, 'Device passkey could not be verified.');
    const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
    await supabaseRequest('admin_passkeys', '?on_conflict=credential_id', {
      method: 'POST',
      body: {
        credential_id: credential.id,
        public_key: Buffer.from(credential.publicKey).toString('base64url'),
        counter: credential.counter,
        transports: credential.transports || [],
        device_type: credentialDeviceType,
        backed_up: credentialBackedUp
      },
      prefer: 'resolution=merge-duplicates,return=minimal'
    });
    passkeyChallengeCookie(res, '', '', origin, true);
    return send(res, 200, { registered: true });
  }

  requireAdmin(req);
  if (pathname === '/api/v1/admin/content' && req.method === 'GET') {
    const rows = await supabaseRequest('content', '?select=*&order=created_at.desc&limit=500') || [];
    return send(res, 200, { content: rows });
  }
  if (pathname === '/api/v1/admin/content' && req.method === 'POST') {
    assertSameOrigin(req);
    const content = normalizeContent(await readJson(req));
    const rows = await supabaseRequest('content', '?select=*', { method: 'POST', body: content, prefer: 'return=representation' });
    return send(res, 201, { content: Array.isArray(rows) ? rows[0] : rows });
  }
  const match = pathname.match(/^\/api\/v1\/admin\/content\/([0-9a-f-]{36})$/i);
  if (match && req.method === 'PATCH') {
    assertSameOrigin(req);
    const content = normalizeContent(await readJson(req));
    const rows = await supabaseRequest('content', `?id=eq.${encodeURIComponent(match[1])}&select=*`, {
      method: 'PATCH', body: content, prefer: 'return=representation'
    });
    if (!Array.isArray(rows) || !rows.length) throw new HttpError(404, 'This content item no longer exists.');
    return send(res, 200, { content: rows[0] });
  }
  if (match && req.method === 'DELETE') {
    assertSameOrigin(req);
    await supabaseRequest('content', `?id=eq.${encodeURIComponent(match[1])}`, { method: 'DELETE', prefer: 'return=minimal' });
    return send(res, 200, { deleted: true });
  }
  if (pathname === '/api/v1/admin/cloudinary-signature' && req.method === 'POST') {
    assertSameOrigin(req);
    const cloudName = String(process.env.CLOUDINARY_CLOUD_NAME || '');
    const apiKey = String(process.env.CLOUDINARY_API_KEY || '');
    const apiSecret = String(process.env.CLOUDINARY_API_SECRET || '');
    if ([cloudName, apiKey, apiSecret].some(value => !value || /^(YOUR_|\.\.\.|replace.?me|example)/i.test(value))) {
      throw new HttpError(503, 'Cloudinary file uploads are not configured yet. Add its credentials to Vercel.');
    }
    const body = await readJson(req);
    const resourceType = body.resourceType === 'video' ? 'video' : body.resourceType === 'image' ? 'image' : '';
    if (!resourceType) throw new HttpError(400, 'Choose a video or image upload.');
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = 'kink/admin';
    const signature = crypto.createHash('sha1').update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`).digest('hex');
    return send(res, 200, { cloudName, apiKey, resourceType, timestamp, folder, signature });
  }
  throw new HttpError(404, 'Admin API route not found.');
}

module.exports = async function handler(req, res) {
  const pathname = new URL(req.url || '/', `https://${req.headers.host || 'localhost'}`).pathname;
  try {
    if (pathname.startsWith('/api/v1/admin/')) return await adminApi(req, res, pathname);
    if (pathname === '/api/v1/content' && req.method === 'GET') {
      return await contentApi(req, res, new URL(req.url, `https://${req.headers.host || 'localhost'}`));
    }
    if (pathname === '/api/v1/health' && req.method === 'GET') {
      return send(res, 200, { ok: true, service: 'kink-api', configured: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY) });
    }
    throw new HttpError(404, 'API route not found.');
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500;
    if (status >= 500) console.error('KINK API request failed:', error.message);
    return send(res, status, { error: status >= 500 ? error.message || 'The server could not complete the request.' : error.message });
  }
};
