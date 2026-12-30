'use strict';

const dispatch = require('../[...route].js');

module.exports = async function adminPasskey(req, res) {
  const originalUrl = req.url;
  const parsed = new URL(originalUrl || '/', `https://${req.headers.host || 'localhost'}`);
  const action = `${String(parsed.searchParams.get('flow') || '')}/${String(parsed.searchParams.get('action') || '')}`;
  if (!['auth/options', 'auth/verify', 'register/options', 'register/verify'].includes(action)) {
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Admin passkey route not found.' }));
    return;
  }
  req.url = `/api/v1/admin/passkey/${action}`;
  try { return await dispatch(req, res); }
  finally { req.url = originalUrl; }
};
