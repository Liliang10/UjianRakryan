const { pool } = require('../config/db');

/**
 * Normalisasi aksi ke ENUM database MySQL:
 * 'login' | 'booking' | 'bayar' | 'batal' | 'selesai' | 'ekspor' | 'kelola_lapangan' | 'kelola_user'
 */
const normalizeAksi = (val) => {
  const s = String(val || '').toLowerCase().trim();
  if (s.includes('login')) return 'login';
  if (s.includes('bayar')) return 'bayar';
  if (s.includes('batal')) return 'batal';
  if (s.includes('booking')) return 'booking';
  if (s.includes('ekspor') || s.includes('export')) return 'ekspor';
  if (s.includes('selesai')) return 'selesai';
  if (s.includes('lapangan') || s.includes('tarif') || s.includes('jenis')) return 'kelola_lapangan';
  if (s.includes('user')) return 'kelola_user';
  return 'booking';
};

/**
 * Mencatat aktivitas ke tabel audit_log.
 * Dapat menerima connection transaksi atau menggunakan pool default.
 *
 * @param {Object} params
 * @param {number|null} [params.user_id]
 * @param {number|null} [params.booking_id]
 * @param {'login'|'booking'|'bayar'|'batal'|'selesai'|'ekspor'|'kelola_lapangan'|'kelola_user'} params.aksi
 * @param {string} params.keterangan
 * @param {import('mysql2/promise').PoolConnection|import('mysql2/promise').Pool} [dbConn]
 */
const logAudit = async ({ user_id = null, booking_id = null, aksi, keterangan }, dbConn = pool) => {
  const safeAksi = normalizeAksi(aksi);
  const safeKeterangan = String(keterangan || '').slice(0, 255);
  const safeUserId = user_id ? Number(user_id) : null;
  const safeBookingId = booking_id ? Number(booking_id) : null;

  try {
    await dbConn.query(
      'INSERT INTO audit_log (user_id, booking_id, aksi, keterangan) VALUES (?, ?, ?, ?)',
      [safeUserId, safeBookingId, safeAksi, safeKeterangan]
    );
  } catch (error) {
    console.error(`[AuditLog Error] Gagal mencatat audit_log (${safeAksi}):`, error.message);
    if (dbConn !== pool) {
      throw error;
    }
  }
};

module.exports = {
  logAudit,
  normalizeAksi
};
