'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const { DatabaseSync } = require('node:sqlite');

const scrypt = promisify(crypto.scrypt);
const ROOT = __dirname;
const configuredDb = process.env.KINK_DB_PATH || path.join(ROOT, 'data', 'kink.sqlite');
const DB_PATH = path.resolve(configuredDb);
const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 4173);
const COOKIE_SECURE = process.env.KINK_COOKIE_SECURE === '1';
const COOKIE_NAME = COOKIE_SECURE ? '__Host-kink_session' : 'kink_session';
const SESSION_SECONDS = 60 * 60 * 24 * 7;
const MAX_BODY_BYTES = 64 * 1024;
const SCRYPT_OPTIONS = { N: 1 << 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
const DUMMY_SALT = '7a2b9d41fd387ab6d6031f8899a42d74';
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
  'afterdark.nudesStoryAudience', 'afterdark.previewQuality', 'afterdark.previewSpeed'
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

function apiPath(req) {
  try { return new URL(req.url, `http://${req.headers.host || 'localhost'}`).pathname; }
  catch { throw new HttpError(400, 'Invalid request path.'); }
}
async function handleApi(req, res) {
  const pathname = apiPath(req);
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
