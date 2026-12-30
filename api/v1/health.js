'use strict';

const dispatch = require('./[...route].js');

module.exports = async function health(req, res) {
  const originalUrl = req.url;
  req.url = '/api/v1/health';
  try { return await dispatch(req, res); }
  finally { req.url = originalUrl; }
};
