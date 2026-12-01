const { errorResponse } = require('../utils/response');

/**
 * Middleware untuk menangani request ke route yang tidak ditemukan (404)
 */
const notFoundHandler = (req, res, next) => {
  return errorResponse(res, `Route [${req.method}] ${req.originalUrl} tidak ditemukan`, 404);
};

/**
 * Global Error Handler Middleware
 */
const errorHandler = (err, req, res, next) => {
  console.error(`[Error] ${req.method} ${req.originalUrl}:`, err);

  const statusCode = err.statusCode || err.status || 500;
  const message = err.message || 'Terjadi kesalahan internal pada server';

  return errorResponse(
    res,
    message,
    statusCode,
    process.env.NODE_ENV === 'development' ? err.stack : null
  );
};

module.exports = {
  notFoundHandler,
  errorHandler
};
