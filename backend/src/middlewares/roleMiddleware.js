const { errorResponse } = require('../utils/response');

/**
 * Middleware Otorisasi Berdasarkan Role (RBAC)
 * @param  {...string} allowedRoles - Contoh: authorizeRole('admin', 'petugas')
 */
const authorizeRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return errorResponse(res, 'Akses terlarang. Data peran pengguna tidak tersedia.', 403);
    }

    const userRole = String(req.user.role).toLowerCase();
    const hasPermission = allowedRoles.map((r) => r.toLowerCase()).includes(userRole);

    if (!hasPermission) {
      return errorResponse(
        res,
        `Akses ditolak. Peran "${req.user.role}" tidak memiliki wewenang untuk tindakan ini.`,
        403
      );
    }

    return next();
  };
};

module.exports = {
  authorizeRole
};
