const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { errorResponse } = require('../utils/response');

/**
 * Ekstrak token Bearer dari header Authorization
 */
const extractToken = (req) => {
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.split(' ')[1];
  }
  return null;
};

/**
 * Middleware Autentikasi JWT (Wajib Login)
 */
const authenticateToken = (req, res, next) => {
  const token = extractToken(req);

  if (!token) {
    return errorResponse(res, 'Akses ditolak. Token autentikasi tidak ditemukan.', 401);
  }

  try {
    const decoded = jwt.verify(token, config.jwt.secret);
    req.user = decoded; // { id, nama, username, role }
    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return errorResponse(res, 'Sesi telah kedaluwarsa. Silakan masuk kembali.', 401);
    }
    return errorResponse(res, 'Token autentikasi tidak valid.', 403);
  }
};

/**
 * Middleware Autentikasi Opsional (Untuk endpoint publik / guest)
 * Jika token valid disertakan, req.user akan terisi; jika tidak, tetap lanjut sebagai guest.
 */
const optionalAuth = (req, res, next) => {
  const token = extractToken(req);
  if (!token) {
    req.user = null;
    return next();
  }

  try {
    req.user = jwt.verify(token, config.jwt.secret);
  } catch (error) {
    req.user = null;
  }
  return next();
};

module.exports = {
  authenticateToken,
  optionalAuth
};
