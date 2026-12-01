const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const config = require('../config/env');
const { successResponse, errorResponse } = require('../utils/response');
const { logAudit } = require('../utils/auditHelper');

/**
 * POST /api/auth/register
 * Mendaftarkan akun penyewa baru.
 */
const register = async (req, res, next) => {
  try {
    const { nama, username, email, password, no_hp } = req.body;

    if (!nama || !username || !password || !no_hp) {
      return errorResponse(res, 'Field nama, username, password, dan no_hp wajib diisi.', 400);
    }

    const cleanUsername = String(username).trim();
    const cleanEmail = email ? String(email).trim() : null;

    const [existing] = await pool.query(
      'SELECT id, username, email FROM users WHERE username = ? OR (? IS NOT NULL AND email = ?)',
      [cleanUsername, cleanEmail, cleanEmail]
    );

    if (existing.length > 0) {
      const dupField = existing[0].username === cleanUsername ? 'Username' : 'Email';
      return errorResponse(res, `${dupField} sudah terdaftar. Gunakan yang lain.`, 409);
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);

    const [result] = await pool.query(
      `INSERT INTO users (nama, username, email, password, role, no_hp, status_aktif)
       VALUES (?, ?, ?, ?, 'penyewa', ?, 1)`,
      [String(nama).trim(), cleanUsername, cleanEmail, hashedPassword, String(no_hp).trim()]
    );

    const user = {
      id: result.insertId,
      nama: String(nama).trim(),
      username: cleanUsername,
      email: cleanEmail,
      role: 'penyewa',
      no_hp: String(no_hp).trim(),
      status_aktif: 1
    };
    const token = jwt.sign(
      { id: user.id, nama: user.nama, username: user.username, role: user.role },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    return successResponse(
      res,
      'Registrasi akun penyewa berhasil.',
      { token, user },
      201
    );
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/auth/login
 * Login menggunakan username (atau email) dan password.
 */
const login = async (req, res, next) => {
  try {
    const { username, email, password } = req.body;
    const identifier = (username || email || '').trim();

    if (!identifier || !password) {
      return errorResponse(res, 'Username/email dan password wajib diisi.', 400);
    }

    const [rows] = await pool.query(
      'SELECT * FROM users WHERE username = ? OR email = ? LIMIT 1',
      [identifier, identifier]
    );

    if (rows.length === 0) {
      return errorResponse(res, 'Username/email atau password salah.', 401);
    }

    const user = rows[0];
    const isPasswordValid = await bcrypt.compare(String(password), user.password);
    if (!isPasswordValid) {
      return errorResponse(res, 'Username/email atau password salah.', 401);
    }

    if (Number(user.status_aktif) !== 1) {
      return errorResponse(res, 'Akun Anda sedang dinonaktifkan. Hubungi administrator.', 403);
    }

    const payload = {
      id: user.id,
      nama: user.nama,
      username: user.username,
      role: user.role
    };

    const token = jwt.sign(payload, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn
    });

    await logAudit({
      user_id: user.id,
      aksi: 'login',
      keterangan: `Login berhasil oleh ${user.username} (${user.role})`
    });

    return successResponse(res, 'Login berhasil.', {
      token,
      user: {
        id: user.id,
        nama: user.nama,
        username: user.username,
        email: user.email,
        role: user.role,
        no_hp: user.no_hp,
        status_aktif: user.status_aktif
      }
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/auth/me
 * Mengembalikan profil user yang sedang login berdasarkan JWT.
 */
const me = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, nama, username, email, role, no_hp, status_aktif, created_at FROM users WHERE id = ? LIMIT 1',
      [req.user.id]
    );

    if (rows.length === 0) {
      return errorResponse(res, 'Pengguna tidak ditemukan.', 404);
    }

    return successResponse(res, 'Profil pengguna berhasil diambil.', rows[0]);
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  register,
  login,
  me
};
