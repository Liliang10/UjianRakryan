const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { successResponse, errorResponse } = require('../utils/response');
const { logAudit } = require('../utils/auditHelper');
const { createBookingTransaction } = require('../utils/tarifCalculator');

/**
 * GET /api/petugas/booking
 * Daftar semua booking dengan server-side pagination, search, filter, dan sorting.
 */
const getAllBookings = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;

    const { search, status, tanggal, sort_by, sort_order } = req.query;

    const conditions = [];
    const params = [];

    if (status) {
      conditions.push('b.status = ?');
      params.push(status);
    }

    if (tanggal) {
      conditions.push('b.tanggal = ?');
      params.push(tanggal);
    }

    if (search) {
      const keyword = `%${String(search).trim()}%`;
      conditions.push('(b.kode_booking LIKE ? OR u.nama LIKE ? OR l.nama LIKE ?)');
      params.push(keyword, keyword, keyword);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const sortColumns = {
      created_at: 'b.created_at',
      tanggal: 'b.tanggal',
      total_biaya: 'b.total_biaya',
      status: 'b.status',
      kode_booking: 'b.kode_booking'
    };
    const orderByCol = sortColumns[sort_by] || 'b.created_at';
    const orderDir = String(sort_order).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM booking b
       JOIN users u ON b.user_id = u.id
       JOIN lapangan l ON b.lapangan_id = l.id
       ${whereClause}`,
      params
    );

    const totalData = Number(countRows[0].total);
    const totalPages = Math.max(1, Math.ceil(totalData / limit));

    const [rows] = await pool.query(
      `SELECT b.*,
              u.nama AS penyewa_nama,
              u.username AS penyewa_username,
              u.no_hp AS penyewa_no_hp,
              l.nama AS lapangan_nama,
              jl.nama AS jenis_lapangan_nama,
              p.nama AS dibuat_oleh_nama
       FROM booking b
       JOIN users u ON b.user_id = u.id
       JOIN lapangan l ON b.lapangan_id = l.id
       JOIN jenis_lapangan jl ON l.jenis_id = jl.id
       LEFT JOIN users p ON b.dibuat_oleh_user_id = p.id
       ${whereClause}
       ORDER BY ${orderByCol} ${orderDir}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return successResponse(res, 'Daftar booking berhasil diambil.', {
      bookings: rows,
      total_data: totalData,
      total_pages: totalPages,
      pagination: {
        page,
        limit,
        total_data: totalData,
        total_pages: totalPages
      }
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/petugas/booking
 * Membuat booking walk-in atas nama penyewa (user_id atau nama_tamu + no_hp).
 */
const createWalkinBooking = async (req, res, next) => {
  try {
    const { user_id, nama_tamu, no_hp, lapangan_id, tanggal, jam_mulai, jam_selesai } = req.body;

    if (!lapangan_id || !tanggal || !jam_mulai || !jam_selesai) {
      return errorResponse(res, 'lapangan_id, tanggal, jam_mulai, dan jam_selesai wajib diisi.', 400);
    }

    let targetUserId = user_id ? parseInt(user_id, 10) : null;

    if (targetUserId) {
      const [userRows] = await pool.query('SELECT id FROM users WHERE id = ? LIMIT 1', [targetUserId]);
      if (userRows.length === 0) {
        return errorResponse(res, 'User penyewa yang dipilih tidak ditemukan.', 404);
      }
    } else {
      if (!nama_tamu || !no_hp) {
        return errorResponse(
          res,
          'Pilih user_id penyewa atau isi nama_tamu dan no_hp untuk tamu walk-in.',
          400
        );
      }

      const cleanPhone = String(no_hp).trim();
      const [existingByPhone] = await pool.query(
        'SELECT id FROM users WHERE no_hp = ? LIMIT 1',
        [cleanPhone]
      );

      if (existingByPhone.length > 0) {
        targetUserId = existingByPhone[0].id;
      } else {
        const guestUsername = `tamu_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const randomPassword = await bcrypt.hash(`guest_${Date.now()}`, 10);
        const [newGuest] = await pool.query(
          `INSERT INTO users (nama, username, email, password, role, no_hp, status_aktif)
           VALUES (?, ?, NULL, ?, 'penyewa', ?, 1)`,
          [String(nama_tamu).trim(), guestUsername, randomPassword, cleanPhone]
        );
        targetUserId = newGuest.insertId;
      }
    }

    const result = await createBookingTransaction({
      pool,
      actorUserId: req.user.id,
      targetUserId,
      dibuatOlehUserId: req.user.id,
      lapanganId: lapangan_id,
      tanggal,
      jamMulai: jam_mulai,
      jamSelesai: jam_selesai,
      auditKeteranganPrefix: 'Petugas membuat booking walk-in'
    });

    return successResponse(res, 'Booking walk-in berhasil dibuat.', result, 201);
  } catch (error) {
    return next(error);
  }
};

/**
 * PATCH /api/petugas/booking/:id/konfirmasi-bayar
 * Mengubah status booking dari 'menunggu_pembayaran' menjadi 'dikonfirmasi'.
 */
const konfirmasiBayar = async (req, res, next) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const { id } = req.params;
    const { metode_bayar } = req.body;
    const allowedMethods = ['tunai', 'qris', 'transfer'];

    if (!metode_bayar || !allowedMethods.includes(metode_bayar)) {
      return errorResponse(
        res,
        'metode_bayar wajib diisi dengan nilai: tunai, qris, atau transfer.',
        400
      );
    }

    await connection.beginTransaction();

    const [rows] = await connection.query('SELECT * FROM booking WHERE id = ? FOR UPDATE', [id]);
    if (rows.length === 0) {
      await connection.rollback();
      return errorResponse(res, 'Booking tidak ditemukan.', 404);
    }

    const booking = rows[0];
    if (booking.status !== 'menunggu_pembayaran') {
      await connection.rollback();
      return errorResponse(
        res,
        `Pembayaran hanya dapat dikonfirmasi untuk booking berstatus "menunggu_pembayaran" (saat ini: "${booking.status}").`,
        400
      );
    }

    await connection.query(
      "UPDATE booking SET status = 'dikonfirmasi', metode_bayar = ?, dibayar_pada = NOW() WHERE id = ?",
      [metode_bayar, id]
    );

    await logAudit(
      {
        user_id: req.user.id,
        booking_id: booking.id,
        aksi: 'bayar',
        keterangan: `Konfirmasi pembayaran ${booking.kode_booking} via ${metode_bayar}`
      },
      connection
    );

    await connection.commit();

    return successResponse(res, 'Pembayaran berhasil dikonfirmasi.', {
      id: booking.id,
      kode_booking: booking.kode_booking,
      status: 'dikonfirmasi',
      metode_bayar
    });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('[Transaction Error] Gagal rollback konfirmasi pembayaran:', rollbackError);
      }
    }
    return next(error);
  } finally {
    if (connection) connection.release();
  }
};

/**
 * PATCH /api/petugas/booking/:id/batal
 * Petugas membatalkan booking.
 */
const batalBooking = async (req, res, next) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const { id } = req.params;
    await connection.beginTransaction();

    const [rows] = await connection.query('SELECT * FROM booking WHERE id = ? FOR UPDATE', [id]);
    if (rows.length === 0) {
      await connection.rollback();
      return errorResponse(res, 'Booking tidak ditemukan.', 404);
    }

    const booking = rows[0];
    if (booking.status === 'dibatalkan' || booking.status === 'selesai') {
      await connection.rollback();
      return errorResponse(
        res,
        `Booking dengan status "${booking.status}" tidak dapat dibatalkan.`,
        400
      );
    }

    await connection.query("UPDATE booking SET status = 'dibatalkan' WHERE id = ?", [id]);

    await logAudit(
      {
        user_id: req.user.id,
        booking_id: booking.id,
        aksi: 'batal',
        keterangan: `Petugas membatalkan booking ${booking.kode_booking}`
      },
      connection
    );

    await connection.commit();

    return successResponse(res, 'Booking berhasil dibatalkan oleh petugas.', {
      id: booking.id,
      kode_booking: booking.kode_booking,
      status: 'dibatalkan'
    });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('[Transaction Error] Gagal rollback pembatalan booking petugas:', rollbackError);
      }
    }
    return next(error);
  } finally {
    if (connection) connection.release();
  }
};

/**
 * PATCH /api/petugas/booking/:id/selesai
 * Menandai booking yang sudah 'dikonfirmasi' menjadi 'selesai'.
 */
const selesaiBooking = async (req, res, next) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const { id } = req.params;
    await connection.beginTransaction();

    const [rows] = await connection.query('SELECT * FROM booking WHERE id = ? FOR UPDATE', [id]);
    if (rows.length === 0) {
      await connection.rollback();
      return errorResponse(res, 'Booking tidak ditemukan.', 404);
    }

    const booking = rows[0];
    if (booking.status !== 'dikonfirmasi') {
      await connection.rollback();
      return errorResponse(
        res,
        `Hanya booking berstatus "dikonfirmasi" yang dapat diselesaikan (saat ini: "${booking.status}").`,
        400
      );
    }

    await connection.query("UPDATE booking SET status = 'selesai' WHERE id = ?", [id]);

    await logAudit(
      {
        user_id: req.user.id,
        booking_id: booking.id,
        aksi: 'selesai',
        keterangan: `Petugas menandai booking ${booking.kode_booking} selesai`
      },
      connection
    );

    await connection.commit();

    return successResponse(res, 'Booking berhasil ditandai selesai.', {
      id: booking.id,
      kode_booking: booking.kode_booking,
      status: 'selesai'
    });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('[Transaction Error] Gagal rollback penyelesaian booking:', rollbackError);
      }
    }
    return next(error);
  } finally {
    if (connection) connection.release();
  }
};

module.exports = {
  getAllBookings,
  createWalkinBooking,
  konfirmasiBayar,
  batalBooking,
  selesaiBooking
};
