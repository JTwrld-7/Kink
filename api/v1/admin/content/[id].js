'use strict';

const dispatch = require('../../[...route].js');

module.exports = async function adminContentItem(req, res) {
  const originalUrl = req.url;
  req.url = String(originalUrl || '').replace(/\.js(?:\?.*)?$/, '');
  try { return await dispatch(req, res); }
  finally { req.url = originalUrl; }
};
