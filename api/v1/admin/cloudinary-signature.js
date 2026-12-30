'use strict';

const dispatch = require('../[...route].js');

module.exports = async function cloudinarySignature(req, res) {
  const originalUrl = req.url;
  req.url = '/api/v1/admin/cloudinary-signature';
  try { return await dispatch(req, res); }
  finally { req.url = originalUrl; }
};
