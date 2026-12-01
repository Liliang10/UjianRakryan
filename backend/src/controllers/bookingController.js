const { pool } = require('../config/db');
const { successResponse, errorResponse } = require('../utils/response');
const { logAudit } = require('../utils/auditHelper');
const { createBookingTransaction } = require('../utils/tarifCalculator');

/**
 * POST /api/booking
 * Membuat booking baru oleh penyewa yang sedang login.
 */
const createBooking = async (req, res, next) => {
  try {
    const { lapangan_id, tanggal, jam_mulai, jam_selesai } = req.body;

    if (!lapangan_id || !tanggal || !jam_mulai || !jam_selesai) {
      return errorResponse(res, 'lapangan_id, tanggal, jam_mulai, dan jam_selesai wajib diisi.', 400);
    }

    const result = await createBookingTransaction({
      pool,
      actorUserId: req.user.id,
      targetUserId: req.user.id,
      dibuatOlehUserId: null,
      lapanganId: lapangan_id,
      tanggal,
      jamMulai: jam_mulai,
      jamSelesai: jam_selesai,
      auditKeteranganPrefix: 'Penyewa membuat booking'
    });

    return successResponse(res, 'Booking berhasil dibuat. Silakan selesaikan pembayaran.', result, 201);
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/booking/saya
 * Riwayat booking milik user yang sedang login.
 * Mendukung filter ?status=&search=
 */
const getMyBookings = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
    const offset = (page - 1) * limit;

    const { status, search } = req.query;
    const conditions = ['b.user_id = ?'];
    const params = [req.user.id];

    if (status) {
      conditions.push('b.status = ?');
      params.push(status);
    }

    if (search) {
      const keyword = `%${String(search).trim()}%`;
      conditions.push('(b.kode_booking LIKE ? OR l.nama LIKE ?)');
      params.push(keyword, keyword);
    }

    const [rows] = await pool.query(
      `SELECT b.*,
              l.nama AS lapangan_nama,
              l.gambar AS lapangan_gambar,
              jl.nama AS jenis_lapangan_nama
       FROM booking b
       JOIN lapangan l ON b.lapangan_id = l.id
       JOIN jenis_lapangan jl ON l.jenis_id = jl.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY b.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return successResponse(res, 'Riwayat booking Anda berhasil diambil.', rows);
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/booking/:kode_booking
 * Detail bukti booking lengkap untuk halaman cetak struk.
 * Dapat diakses oleh pemilik booking maupun petugas/admin.
 */
const getBookingByKode = async (req, res, next) => {
  try {
    const { kode_booking } = req.params;

    const [rows] = await pool.query(
      `SELECT b.*,
              l.nama AS lapangan_nama,
              l.gambar AS lapangan_gambar,
              l.fasilitas AS lapangan_fasilitas,
              jl.nama AS jenis_lapangan_nama,
              u.nama AS penyewa_nama,
              u.username AS penyewa_username,
              u.no_hp AS penyewa_no_hp,
              u.email AS penyewa_email,
              p.nama AS dibuat_oleh_nama
       FROM booking b
       JOIN lapangan l ON b.lapangan_id = l.id
       JOIN jenis_lapangan jl ON l.jenis_id = jl.id
       JOIN users u ON b.user_id = u.id
       LEFT JOIN users p ON b.dibuat_oleh_user_id = p.id
       WHERE b.kode_booking = ?
       LIMIT 1`,
      [kode_booking]
    );

    if (rows.length === 0) {
      return errorResponse(res, 'Data booking tidak ditemukan.', 404);
    }

    const booking = rows[0];
    const isOwner = Number(booking.user_id) === Number(req.user.id);
    const isStaff = req.user.role === 'petugas' || req.user.role === 'admin';

    if (!isOwner && !isStaff) {
      return errorResponse(res, 'Anda tidak memiliki akses untuk melihat detail booking ini.', 403);
    }

    return successResponse(res, 'Detail bukti booking berhasil diambil.', booking);
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/booking/:id/batal
 * Penyewa membatalkan booking miliknya sendiri HANYA JIKA status === 'menunggu_pembayaran'.
 */
const cancelMyBooking = async (req, res, next) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const { id } = req.params;
    await connection.beginTransaction();

    const [rows] = await connection.query(
      'SELECT * FROM booking WHERE id = ? FOR UPDATE',
      [id]
    );

    if (rows.length === 0) {
      await connection.rollback();
      return errorResponse(res, 'Booking tidak ditemukan.', 404);
    }

    const booking = rows[0];

    if (Number(booking.user_id) !== Number(req.user.id)) {
      await connection.rollback();
      return errorResponse(res, 'Anda tidak berhak membatalkan booking milik orang lain.', 403);
    }

    if (booking.status !== 'menunggu_pembayaran') {
      await connection.rollback();
      return errorResponse(
        res,
        `Booking dengan status "${booking.status}" tidak dapat dibatalkan oleh penyewa.`,
        400
      );
    }

    await connection.query(
      "UPDATE booking SET status = 'dibatalkan' WHERE id = ?",
      [id]
    );

    await logAudit(
      {
        user_id: req.user.id,
        booking_id: booking.id,
        aksi: 'batal',
        keterangan: `Penyewa membatalkan booking ${booking.kode_booking}`
      },
      connection
    );

    await connection.commit();

    return successResponse(res, 'Booking berhasil dibatalkan.', {
      id: booking.id,
      kode_booking: booking.kode_booking,
      status: 'dibatalkan'
    });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('[Transaction Error] Gagal membatalkan transaksi booking:', rollbackError);
      }
    }
    return next(error);
  } finally {
    if (connection) connection.release();
  }
};

module.exports = {
  createBooking,
  getMyBookings,
  getBookingByKode,
  cancelMyBooking
};
