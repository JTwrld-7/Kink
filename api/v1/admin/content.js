'use strict';

const dispatch = require('../[...route].js');

module.exports = async function adminContent(req, res) {
  const originalUrl = req.url;
  const parsed = new URL(originalUrl || '/', `https://${req.headers.host || 'localhost'}`);
  const itemId = parsed.searchParams.get('itemId');
  req.url = itemId ? `/api/v1/admin/content/${encodeURIComponent(itemId)}` : '/api/v1/admin/content';
  try { return await dispatch(req, res); }
  finally { req.url = originalUrl; }
};
