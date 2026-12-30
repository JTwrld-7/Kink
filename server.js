'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const { DatabaseSync } = require('node:sqlite');

// Load local-only configuration without adding a runtime dependency. Production
// deployments should set these values in the hosting provider's secret store.
function loadLocalEnv() {
  const filename = path.join(__dirname, '.env');
  if (!fs.existsSync(filename)) return;
  for (const line of fs.readFileSync(filename, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || Object.hasOwn(process.env, match[1])) continue;
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    process.env[match[1]] = value.replace(/\\n/g, '\n');
  }
}
loadLocalEnv();

const scrypt = promisify(crypto.scrypt);
const ROOT = __dirname;
const configuredDb = process.env.KINK_DB_PATH || path.join(ROOT, 'data', 'kink.sqlite');
const DB_PATH = path.resolve(configuredDb);
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 4173);
const COOKIE_SECURE = process.env.KINK_COOKIE_SECURE === '1';
const COOKIE_NAME = COOKIE_SECURE ? '__Host-kink_session' : 'kink_session';
const SESSION_SECONDS = 60 * 60 * 24 * 7;
const MAX_BODY_BYTES = 256 * 1024;
const SCRYPT_OPTIONS = { N: 1 << 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
const DUMMY_SALT = '7a2b9d41fd387ab6d6031f8899a42d74';
const ADMIN_COOKIE_NAME = COOKIE_SECURE ? '__Host-kink_admin' : 'kink_admin';
const ADMIN_SESSION_SECONDS = 60 * 60 * 8;
const CONTENT_SECTIONS = new Set(['home', 'crave', 'new_photos', 'inner_circle']);
const CONTENT_STATUSES = new Set(['draft', 'published']);
const CONTENT_URL_FIELDS = new Set(['video_url', 'thumbnail_url']);
const adminSessions = new Map();
const CONTENT_TYPES = {
  '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon', '.jpeg': 'image/jpeg', '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp'
};
const ALLOWED_STATE_KEYS = new Set([
  'afterdark.saved', 'afterdark.likes', 'afterdark.followedChannels',
  'afterdark.followedLiveRooms', 'afterdark.creatorStudio',
  'afterdark.nudesFollowing', 'afterdark.nudesSavedPins', 'afterdark.nudesHiddenCreators',
  'afterdark.nudesStoryAudience', 'afterdark.previewQuality', 'afterdark.previewSpeed',
  'afterdark.innerCircleSaved', 'afterdark.innerCircleLikes', 'afterdark.innerCircleFollowing'
]);

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) throw new Error('PORT must be between 1 and 65535.');
if (!['127.0.0.1', 'localhost', '::1'].includes(HOST) && !COOKIE_SECURE) {
  throw new Error('Remote binding requires KINK_COOKIE_SECURE=1 behind an HTTPS reverse proxy.');
}
if (DB_PATH !== ':memory:') fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new DatabaseSync(DB_PATH, { timeout: 5000 });
db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    age_attested_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
  CREATE TABLE IF NOT EXISTS user_state (
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    state_key TEXT NOT NULL,
    value_json TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (account_id, state_key)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY,
    video_id TEXT NOT NULL,
    account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 300),
    created_at TEXT NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS comments_video_created_idx ON comments(video_id, created_at);
`);

const statements = {
  accountByEmail: db.prepare('SELECT * FROM accounts WHERE email = ?'),
  accountById: db.prepare('SELECT id, email, display_name, age_attested_at, created_at FROM accounts WHERE id = ?'),
  createAccount: db.prepare('INSERT INTO accounts (id, email, display_name, password_salt, password_hash, age_attested_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'),
  createSession: db.prepare('INSERT INTO sessions (token_hash, account_id, created_at, expires_at) VALUES (?, ?, ?, ?)'),
  sessionAccount: db.prepare('SELECT a.id, a.email, a.display_name, a.age_attested_at, a.created_at FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = ? AND s.expires_at > ?'),
  deleteSession: db.prepare('DELETE FROM sessions WHERE token_hash = ?'),
  getState: db.prepare('SELECT state_key, value_json FROM user_state WHERE account_id = ?'),
  setState: db.prepare('INSERT INTO user_state (account_id, state_key, value_json, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(account_id, state_key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at'),
  deleteState: db.prepare('DELETE FROM user_state WHERE account_id = ? AND state_key = ?'),
  addComment: db.prepare('INSERT INTO comments (id, video_id, account_id, body, created_at) VALUES (?, ?, ?, ?, ?)'),
  listComments: db.prepare('SELECT c.id, c.video_id, c.body, c.created_at, a.display_name FROM comments c JOIN accounts a ON a.id = c.account_id WHERE c.video_id = ? ORDER BY c.created_at DESC LIMIT ?')
};

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const rateBuckets = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  let bucket = rateBuckets.get(key);
  if (!bucket || bucket.startedAt + windowMs <= now) bucket = { startedAt: now, count: 0 };
  bucket.count += 1;
  rateBuckets.set(key, bucket);
  if (rateBuckets.size > 5000) {
    for (const [bucketKey, value] of rateBuckets) if (value.startedAt + windowMs <= now) rateBuckets.delete(bucketKey);
  }
  return bucket.count <= max;
}

function json(res, status, value, headers = {}) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    ...headers
  });
  res.end(body);
}

async function readJson(req) {
  const contentType = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/json') throw new HttpError(415, 'Send JSON for this request.');
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new HttpError(413, 'Request is too large.');
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); }
  catch { throw new HttpError(400, 'Request body must be valid JSON.'); }
}

function supabaseConfig() {
  const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const secretKey = String(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '');
  if (!base || !secretKey) throw new HttpError(503, 'Supabase is not configured. Add the server-side keys and restart the app.');
  let parsed;
  try { parsed = new URL(base); } catch { throw new HttpError(503, 'SUPABASE_URL is not a valid URL.'); }
  if (!['https:', 'http:'].includes(parsed.protocol) || (parsed.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(parsed.hostname))) {
    throw new HttpError(503, 'SUPABASE_URL must use HTTPS.');
  }
  return { base, secretKey };
}

async function supabaseRequest(table, query = '', { method = 'GET', body, prefer = '' } = {}) {
  const { base, secretKey } = supabaseConfig();
  let response;
  try {
    response = await fetch(`${base}/rest/v1/${table}${query}`, {
      method,
      headers: {
        apikey: secretKey,
        // New Supabase secret keys are opaque API keys, not JWTs. Older
        // service_role keys remain supported and still require Bearer auth.
        ...(!secretKey.startsWith('sb_secret_') ? { Authorization: `Bearer ${secretKey}` } : {}),
        'Content-Type': 'application/json',
        ...(prefer ? { Prefer: prefer } : {})
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
  } catch {
    throw new HttpError(502, 'Supabase could not be reached. Check the project URL and network connection.');
  }
  const text = await response.text();
  let result = null;
  try { result = text ? JSON.parse(text) : null; } catch { /* Supabase may return an empty body. */ }
  if (!response.ok) {
    console.error(`Supabase ${method} ${table} failed (${response.status}):`, result?.message || text.slice(0, 300));
    throw new HttpError(502, 'Supabase rejected the request. Check that the SQL schema has been applied.');
  }
  return result;
}

async function supabaseList(table, params, maxRows = 10000) {
  const pageSize = 500;
  const rows = [];
  for (let offset = 0; offset < maxRows; offset += pageSize) {
    const page = new URLSearchParams(params);
    const limit = Math.min(pageSize, maxRows - offset);
    page.set('limit', String(limit));
    page.set('offset', String(offset));
    const batch = await supabaseRequest(table, `?${page}`) || [];
    rows.push(...batch);
    if (batch.length < limit) break;
  }
  return rows;
}

function parseContentUrl(value, field, optional = false) {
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
  if (!CONTENT_SECTIONS.has(section)) throw new HttpError(400, 'Choose a valid section.');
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
  if (!CONTENT_STATUSES.has(status)) throw new HttpError(400, 'Choose Draft or Published.');

  let videoUrl = null;
  let thumbnailUrl = null;
  let photoUrls = [];
  let accessLevel = null;
  if (section === 'new_photos') {
    const rawPhotos = Array.isArray(body.photo_urls) ? body.photo_urls : [];
    photoUrls = [...new Set(rawPhotos.map(value => parseContentUrl(value, 'Photo URL')).filter(Boolean))];
    if (!photoUrls.length) throw new HttpError(400, 'Add at least one photo URL or upload a photo.');
    if (photoUrls.length > 30) throw new HttpError(400, 'Add no more than 30 photos to one post.');
  } else {
    videoUrl = parseContentUrl(body.video_url, 'Video URL');
    thumbnailUrl = parseContentUrl(body.thumbnail_url, 'Thumbnail URL', true);
  }
  if (section === 'inner_circle') accessLevel = 'monthly_subscription';
  return {
    title, description, video_url: videoUrl, thumbnail_url: thumbnailUrl,
    photo_urls: photoUrls, category, tags, section, access_level: accessLevel, status
  };
}

function cookieValue(req, name) {
  for (const part of String(req.headers.cookie || '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return value.join('=');
  }
  return '';
}

function adminPasswordConfigured() { return String(process.env.KINK_ADMIN_PASSWORD || '').length >= 16; }
function requireAdmin(req) {
  if (!adminPasswordConfigured()) throw new HttpError(503, 'Admin login is not configured. Set KINK_ADMIN_PASSWORD on the server.');
  const token = cookieValue(req, ADMIN_COOKIE_NAME);
  const key = token && crypto.createHash('sha256').update(token).digest('hex');
  const expiresAt = key && adminSessions.get(key);
  if (!expiresAt || expiresAt <= Date.now()) {
    if (key) adminSessions.delete(key);
    throw new HttpError(401, 'Sign in to the admin dashboard.');
  }
  return true;
}

function setAdminCookie(res, token, clear = false) {
  const values = [`${ADMIN_COOKIE_NAME}=${clear ? '' : token}`, 'Path=/', 'HttpOnly', 'SameSite=Strict', `Max-Age=${clear ? 0 : ADMIN_SESSION_SECONDS}`];
  if (COOKIE_SECURE) values.push('Secure');
  res.setHeader('Set-Cookie', values.join('; '));
}

function safePublicItem(row, isMember) {
  const item = {
    id: row.id, title: row.title, description: row.description,
    thumbnail_url: row.thumbnail_url, photo_urls: row.photo_urls || [],
    category: row.category, tags: row.tags || [], section: row.section,
    access_level: row.access_level, status: row.status, created_at: row.created_at,
    is_locked: row.section === 'inner_circle' && !isMember
  };
  if (row.section !== 'inner_circle' || isMember) item.video_url = row.video_url;
  if (row.section === 'inner_circle' && !isMember) item.photo_urls = [];
  return item;
}

async function servePublicContent(req, res, requestUrl) {
  const section = requestUrl.searchParams.get('section') || '';
  if (!CONTENT_SECTIONS.has(section)) throw new HttpError(400, 'Choose a valid content section.');
  const params = new URLSearchParams({
    select: 'id,title,description,video_url,thumbnail_url,photo_urls,category,tags,section,access_level,status,created_at',
    section: `eq.${section}`,
    status: 'eq.published',
    order: 'created_at.desc',
    limit: '200'
  });
  const rows = await supabaseList('content', params, 10000);
  let isMember = false;
  if (section === 'inner_circle') {
    const account = currentUser(req);
    if (account) {
      const subscriptions = await supabaseRequest('inner_circle_subscriptions', `?account_id=eq.${encodeURIComponent(account.id)}&status=eq.active&select=current_period_end&limit=1`) || [];
      isMember = subscriptions.some(item => item.current_period_end && Date.parse(item.current_period_end) > Date.now());
    }
  }
  json(res, 200, { content: rows.map(row => safePublicItem(row, isMember)), isMember });
}

async function handleAdminApi(req, res, pathname) {
  if (pathname === '/api/v1/admin/session' && req.method === 'GET') {
    let authenticated = false;
    try { requireAdmin(req); authenticated = true; } catch (error) { if (error.status !== 401 && error.status !== 503) throw error; }
    return json(res, 200, { configured: adminPasswordConfigured(), authenticated });
  }
  if (pathname === '/api/v1/admin/session' && req.method === 'POST') {
    assertSameOrigin(req);
    if (!adminPasswordConfigured()) throw new HttpError(503, 'Set KINK_ADMIN_PASSWORD in the server environment before signing in.');
    if (!rateLimit(`admin-login:${remoteAddress(req)}`, 8, 15 * 60 * 1000)) throw new HttpError(429, 'Too many login attempts. Wait 15 minutes and try again.');
    const body = await readJson(req);
    const provided = Buffer.from(String(body.password || ''));
    const expected = Buffer.from(process.env.KINK_ADMIN_PASSWORD);
    if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) throw new HttpError(401, 'The admin password is incorrect.');
    const token = crypto.randomBytes(32).toString('base64url');
    adminSessions.set(crypto.createHash('sha256').update(token).digest('hex'), Date.now() + ADMIN_SESSION_SECONDS * 1000);
    rateBuckets.delete(`admin-login:${remoteAddress(req)}`);
    setAdminCookie(res, token);
    return json(res, 200, { authenticated: true });
  }
  if (pathname === '/api/v1/admin/session' && req.method === 'DELETE') {
    assertSameOrigin(req);
    const token = cookieValue(req, ADMIN_COOKIE_NAME);
    if (token) adminSessions.delete(crypto.createHash('sha256').update(token).digest('hex'));
    setAdminCookie(res, '', true);
    return json(res, 200, { authenticated: false });
  }

  requireAdmin(req);
  if (pathname === '/api/v1/admin/content' && req.method === 'GET') {
    const params = new URLSearchParams({ select: '*', order: 'created_at.desc', limit: '500' });
    const rows = await supabaseList('content', params, 10000);
    return json(res, 200, { content: rows });
  }
  if (pathname === '/api/v1/admin/content' && req.method === 'POST') {
    assertSameOrigin(req);
    const row = normalizeContent(await readJson(req));
    const created = await supabaseRequest('content', '?select=*', { method: 'POST', body: row, prefer: 'return=representation' });
    return json(res, 201, { content: Array.isArray(created) ? created[0] : created });
  }
  const contentMatch = pathname.match(/^\/api\/v1\/admin\/content\/([0-9a-f-]{36})$/i);
  if (contentMatch && req.method === 'PATCH') {
    assertSameOrigin(req);
    const row = normalizeContent(await readJson(req));
    const updated = await supabaseRequest('content', `?id=eq.${encodeURIComponent(contentMatch[1])}&select=*`, { method: 'PATCH', body: row, prefer: 'return=representation' });
    if (!Array.isArray(updated) || !updated.length) throw new HttpError(404, 'This content item no longer exists.');
    return json(res, 200, { content: updated[0] });
  }
  if (contentMatch && req.method === 'DELETE') {
    assertSameOrigin(req);
    await supabaseRequest('content', `?id=eq.${encodeURIComponent(contentMatch[1])}`, { method: 'DELETE', prefer: 'return=minimal' });
    return json(res, 200, { deleted: true });
  }
  if (pathname === '/api/v1/admin/cloudinary-signature' && req.method === 'POST') {
    assertSameOrigin(req);
    const cloudName = String(process.env.CLOUDINARY_CLOUD_NAME || '');
    const apiKey = String(process.env.CLOUDINARY_API_KEY || '');
    const apiSecret = String(process.env.CLOUDINARY_API_SECRET || '');
    if (!cloudName || !apiKey || !apiSecret) throw new HttpError(503, 'Cloudinary upload is not configured on the server.');
    const body = await readJson(req);
    const resourceType = body.resourceType === 'video' ? 'video' : body.resourceType === 'image' ? 'image' : '';
    if (!resourceType) throw new HttpError(400, 'Choose a video or image upload.');
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = 'kink/admin';
    const signature = crypto.createHash('sha1').update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`).digest('hex');
    return json(res, 200, { cloudName, apiKey, resourceType, timestamp, folder, signature });
  }
  throw new HttpError(404, 'Admin API route not found.');
}

function assertSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin || origin === 'null') throw new HttpError(403, 'A same-origin request is required.');
  let parsed;
  try { parsed = new URL(origin); }
  catch { throw new HttpError(403, 'A same-origin request is required.'); }
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.host.toLowerCase() !== String(req.headers.host || '').toLowerCase()) {
    throw new HttpError(403, 'A same-origin request is required.');
  }
}

function tokenHash(token) { return crypto.createHash('sha256').update(token).digest('hex'); }
function requestToken(req) {
  const cookies = String(req.headers.cookie || '').split(';');
  for (const part of cookies) {
    const [name, ...rest] = part.trim().split('=');
    if (name === COOKIE_NAME) return rest.join('=');
  }
  return '';
}
function safeUser(account) {
  if (!account) return null;
  return { id: account.id, email: account.email, displayName: account.display_name, ageAttestedAt: account.age_attested_at, createdAt: account.created_at };
}
function currentUser(req) {
  const token = requestToken(req);
  return token ? statements.sessionAccount.get(tokenHash(token), Date.now()) || null : null;
}
function requireUser(req) {
  const account = currentUser(req);
  if (!account) throw new HttpError(401, 'Sign in to use this feature.');
  return account;
}
function setCookie(res, token) {
  const attributes = [`${COOKIE_NAME}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${SESSION_SECONDS}`];
  if (COOKIE_SECURE) attributes.push('Secure');
  res.setHeader('Set-Cookie', attributes.join('; '));
}
function clearCookie(res) {
  const attributes = [`${COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (COOKIE_SECURE) attributes.push('Secure');
  res.setHeader('Set-Cookie', attributes.join('; '));
}
function createSession(res, accountId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = Date.now();
  statements.createSession.run(tokenHash(token), accountId, new Date(now).toISOString(), now + SESSION_SECONDS * 1000);
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
  setCookie(res, token);
}
function remoteAddress(req) { return String(req.socket.remoteAddress || 'unknown').replace(/^::ffff:/, ''); }
function normalizeEmail(value) {
  if (typeof value !== 'string') throw new HttpError(400, 'Enter a valid email address.');
  const email = value.trim().toLowerCase();
  const at = email.indexOf('@');
  const domain = email.slice(at + 1);
  const invalidWhitespace = Array.from(email).some(character => character.trim() === '');
  if (email.length > 254 || at < 1 || at !== email.lastIndexOf('@') || invalidWhitespace || !domain.includes('.') || domain.startsWith('.') || domain.endsWith('.')) {
    throw new HttpError(400, 'Enter a valid email address.');
  }
  return email;
}
function validatePassword(value) {
  if (typeof value !== 'string') throw new HttpError(400, 'Enter a password.');
  const length = Array.from(value).length;
  if (length < 12) throw new HttpError(400, 'Use a password with at least 12 characters.');
  if (length > 256 || Buffer.byteLength(value, 'utf8') > 1024) throw new HttpError(400, 'Password is too long.');
  return value;
}
async function passwordHash(password, saltHex) {
  return scrypt(password, Buffer.from(saltHex, 'hex'), 64, SCRYPT_OPTIONS);
}
async function signup(req, res) {
  assertSameOrigin(req);
  const ip = remoteAddress(req);
  if (!rateLimit(`auth:${ip}`, 10, 15 * 60 * 1000)) throw new HttpError(429, 'Too many account attempts. Try again later.');
  const body = await readJson(req);
  const email = normalizeEmail(body.email);
  const password = validatePassword(body.password);
  if (body.adultConfirmed !== true) throw new HttpError(400, 'Confirm you are 18 or older to create an account.');
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = await passwordHash(password, salt);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const displayName = `Member ${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  try { statements.createAccount.run(id, email, displayName, salt, hash.toString('hex'), now, now); }
  catch (error) {
    if (String(error.message).includes('UNIQUE')) throw new HttpError(409, 'An account already uses that email.');
    throw error;
  }
  createSession(res, id);
  rateBuckets.delete(`auth:${ip}`);
  json(res, 201, { user: safeUser(statements.accountById.get(id)) });
}
async function login(req, res) {
  assertSameOrigin(req);
  const ip = remoteAddress(req);
  if (!rateLimit(`auth:${ip}`, 10, 15 * 60 * 1000)) throw new HttpError(429, 'Too many account attempts. Try again later.');
  const body = await readJson(req);
  const email = normalizeEmail(body.email);
  const password = validatePassword(body.password);
  const account = statements.accountByEmail.get(email);
  const candidate = await passwordHash(password, account?.password_salt || DUMMY_SALT);
  const expected = account ? Buffer.from(account.password_hash, 'hex') : Buffer.alloc(64);
  const valid = candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
  if (!account || !valid) throw new HttpError(401, 'Email or password is incorrect.');
  createSession(res, account.id);
  rateBuckets.delete(`auth:${ip}`);
  json(res, 200, { user: safeUser(account) });
}

function stateKeyAllowed(key) { return typeof key === 'string' && ALLOWED_STATE_KEYS.has(key); }
function readState(accountId) {
  const result = {};
  for (const row of statements.getState.all(accountId)) {
    try { result[row.state_key] = JSON.parse(row.value_json); }
    catch { /* Ignore a damaged stored value and let the next write repair it. */ }
  }
  return result;
}
async function writeState(req, res) {
  assertSameOrigin(req);
  const account = requireUser(req);
  if (!rateLimit(`state:${account.id}`, 180, 60 * 1000)) throw new HttpError(429, 'Please slow down and try again.');
  const body = await readJson(req);
  if (!stateKeyAllowed(body.key)) throw new HttpError(400, 'This setting cannot be synchronized.');
  let valueJson;
  try { valueJson = JSON.stringify(body.value); }
  catch { throw new HttpError(400, 'This setting is not valid JSON.'); }
  if (typeof valueJson !== 'string' || Buffer.byteLength(valueJson, 'utf8') > MAX_BODY_BYTES - 256) throw new HttpError(413, 'This setting is too large to save.');
  statements.setState.run(account.id, body.key, valueJson, new Date().toISOString());
  json(res, 200, { saved: true });
}
function removeState(req, res, key) {
  assertSameOrigin(req);
  const account = requireUser(req);
  if (!stateKeyAllowed(key)) throw new HttpError(400, 'This setting cannot be synchronized.');
  statements.deleteState.run(account.id, key);
  json(res, 200, { removed: true });
}
function commentsForVideo(videoId) {
  const rows = statements.listComments.all(videoId, 100).reverse();
  return rows.map(row => ({ id: row.id, videoId: row.video_id, body: row.body, displayName: row.display_name, createdAt: row.created_at }));
}
async function addComment(req, res, videoId) {
  assertSameOrigin(req);
  const account = requireUser(req);
  if (!rateLimit(`comments:${account.id}`, 20, 60 * 1000)) throw new HttpError(429, 'You are commenting too quickly. Try again in a minute.');
  const body = await readJson(req);
  if (typeof body.body !== 'string') throw new HttpError(400, 'Write a comment first.');
  const commentBody = body.body.normalize('NFC').trim();
  const length = Array.from(commentBody).length;
  if (!length) throw new HttpError(400, 'Write a comment first.');
  if (length > 300) throw new HttpError(400, 'Comments can be up to 300 characters.');
  if (!account.age_attested_at) throw new HttpError(403, 'Confirm your adult account status first.');
  const comment = { id: crypto.randomUUID(), videoId, body: commentBody, displayName: account.display_name, createdAt: new Date().toISOString() };
  statements.addComment.run(comment.id, videoId, account.id, commentBody, comment.createdAt);
  json(res, 201, { comment });
}

async function beginInnerCircleCheckout(req, res) {
  assertSameOrigin(req);
  const account = requireUser(req);
  if (!rateLimit(`inner-circle-checkout:${account.id}`, 20, 60 * 1000)) {
    throw new HttpError(429, 'Please wait before trying checkout again.');
  }
  const body = await readJson(req);
  const kind = body.kind;
  const product = body.product;
  const knownReleases = new Set([
    'Velvet After Hours', 'The Private Edit', 'Studio Opal: Uncut',
    'Red Room Confessions', 'Late Night Cut', 'After Dark: Uncut'
  ]);
  if (kind === 'video' && (typeof product !== 'string' || !knownReleases.has(product))) {
    throw new HttpError(400, 'Choose a valid Inner Circle release.');
  }
  if (kind === 'monthly' && product !== 'kink-monthly') {
    throw new HttpError(400, 'Choose a valid KINK Monthly plan.');
  }
  if (!['video', 'monthly'].includes(kind)) throw new HttpError(400, 'Choose a valid checkout type.');

  // A browser click must never grant an entitlement. Enable billing only after
  // an adult-content-supported processor and signed webhook flow are connected.
  throw new HttpError(424, 'Secure payments are not connected yet. No payment was taken and the content remains locked.');
}

function apiPath(req) {
  try { return new URL(req.url, `http://${req.headers.host || 'localhost'}`).pathname; }
  catch { throw new HttpError(400, 'Invalid request path.'); }
}
async function handleApi(req, res) {
  const pathname = apiPath(req);
  if (pathname.startsWith('/api/v1/admin/')) return handleAdminApi(req, res, pathname);
  if (pathname === '/api/v1/content' && req.method === 'GET') {
    return servePublicContent(req, res, new URL(req.url, `http://${req.headers.host || 'localhost'}`));
  }
  if (pathname === '/api/v1/health' && req.method === 'GET') return json(res, 200, { ok: true, service: 'kink-api' });
  if (pathname === '/api/v1/auth/signup' && req.method === 'POST') return signup(req, res);
  if (pathname === '/api/v1/auth/login' && req.method === 'POST') return login(req, res);
  if (pathname === '/api/v1/auth/logout' && req.method === 'POST') {
    assertSameOrigin(req);
    const token = requestToken(req);
    if (token) statements.deleteSession.run(tokenHash(token));
    clearCookie(res);
    return json(res, 200, { signedOut: true });
  }
  if (pathname === '/api/v1/state' && req.method === 'GET') {
    const user = currentUser(req);
    return json(res, 200, { user: safeUser(user), state: user ? readState(user.id) : {} });
  }
  if (pathname === '/api/v1/state' && req.method === 'PUT') return writeState(req, res);
  const statePath = pathname.match(/^\/api\/v1\/state\/(afterdark\.[A-Za-z0-9.]+)$/);
  if (statePath && req.method === 'DELETE') return removeState(req, res, statePath[1]);
  const commentPath = pathname.match(/^\/api\/v1\/videos\/([A-Za-z0-9_-]{1,80})\/comments$/);
  if (commentPath && req.method === 'GET') return json(res, 200, { comments: commentsForVideo(commentPath[1]) });
  if (commentPath && req.method === 'POST') return addComment(req, res, commentPath[1]);
  if (pathname === '/api/v1/inner-circle/checkout' && req.method === 'POST') return beginInnerCircleCheckout(req, res);
  throw new HttpError(404, 'API route not found.');
}

function safeStaticPath(urlPath) {
  let decoded;
  try { decoded = decodeURIComponent(urlPath); }
  catch { throw new HttpError(400, 'Invalid path.'); }
  if (decoded.includes('\0')) throw new HttpError(400, 'Invalid path.');
  const requested = decoded === '/' ? '/index.html' : decoded;
  const fullPath = path.resolve(ROOT, `.${requested}`);
  const relative = path.relative(ROOT, fullPath);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) throw new HttpError(404, 'Not found.');
  const firstPart = relative.split(path.sep)[0];
  if (firstPart.startsWith('.') || firstPart.toLowerCase() === 'data' || ['server.js', 'package.json', 'README.md', 'ARCHITECTURE.md', 'IMPLEMENTATION_STATUS.md'].includes(relative)) {
    throw new HttpError(404, 'Not found.');
  }
  return fullPath;
}
function serveStatic(req, res) {
  if (!['GET', 'HEAD'].includes(req.method)) throw new HttpError(405, 'Method not allowed.');
  const fullPath = safeStaticPath(apiPath(req));
  let stat;
  try { stat = fs.statSync(fullPath); }
  catch { throw new HttpError(404, 'Not found.'); }
  if (!stat.isFile()) throw new HttpError(404, 'Not found.');
  const contentType = CONTENT_TYPES[path.extname(fullPath).toLowerCase()];
  if (!contentType) throw new HttpError(415, 'File type is not served.');
  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': stat.size,
    'Cache-Control': path.extname(fullPath).toLowerCase() === '.html' ? 'no-cache' : 'public, max-age=300',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'SAMEORIGIN'
  });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(fullPath).on('error', () => { if (!res.headersSent) res.writeHead(500); res.end(); }).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    if (String(req.url || '').startsWith('/api/')) await handleApi(req, res);
    else serveStatic(req, res);
  } catch (error) {
    if (res.headersSent) { res.destroy(); return; }
    const status = error instanceof HttpError ? error.status : 500;
    if (status >= 500) console.error(error);
    json(res, status, { error: status >= 500 ? 'The server could not complete that request.' : error.message });
  }
});

server.listen(PORT, HOST, () => console.log(`KINK local backend listening at http://${HOST}:${PORT}`));
function close() {
  server.close(() => { db.close(); process.exit(0); });
  setTimeout(() => process.exit(1), 3000).unref();
}
process.on('SIGINT', close);
process.on('SIGTERM', close);
