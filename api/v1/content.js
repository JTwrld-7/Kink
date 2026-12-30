'use strict';

const dispatch = require('./[...route].js');

module.exports = async function publicContent(req, res) {
  const originalUrl = req.url;
  const query = originalUrl.includes('?') ? originalUrl.slice(originalUrl.indexOf('?')) : '';
  req.url = `/api/v1/content${query}`;
  try { return await dispatch(req, res); }
  finally { req.url = originalUrl; }
};
