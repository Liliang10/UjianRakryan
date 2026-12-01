const { pool } = require('../config/db');
const { successResponse, errorResponse } = require('../utils/response');
const {
  isValidDateString,
  getTodayWIB,
  getTipeHari,
  generateDailySlots
} = require('../utils/tarifCalculator');

/**
 * GET /api/jenis-lapangan
 * Daftar seluruh jenis lapangan (publik).
 */
const getAllJenisLapangan = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, nama, deskripsi FROM jenis_lapangan ORDER BY id ASC'
    );
    return successResponse(res, 'Daftar jenis lapangan berhasil diambil.', rows);
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/lapangan
 * Daftar lapangan lengkap dengan jenis_lapangan dan 4 aturan tarif masing-masing.
 * Mendukung filter ?jenis_id=&status=
 */
const getAllLapangan = async (req, res, next) => {
  try {
    const { jenis_id, status } = req.query;
    const conditions = [];
    const params = [];

    if (jenis_id) {
      conditions.push('l.jenis_id = ?');
      params.push(jenis_id);
    }
    if (status) {
      conditions.push('l.status = ?');
      params.push(status);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [lapanganRows] = await pool.query(
      `SELECT l.*, jl.nama AS jenis_nama, jl.deskripsi AS jenis_deskripsi
       FROM lapangan l
       JOIN jenis_lapangan jl ON l.jenis_id = jl.id
       ${whereClause}
       ORDER BY l.id ASC`,
      params
    );

    if (lapanganRows.length === 0) {
      return successResponse(res, 'Daftar lapangan berhasil diambil.', []);
    }

    const lapanganIds = lapanganRows.map((l) => l.id);
    const [tarifRows] = await pool.query(
      `SELECT id, lapangan_id, tipe_hari, pakai_lampu, harga_per_jam
       FROM tarif
       WHERE lapangan_id IN (?)
       ORDER BY tipe_hari ASC, pakai_lampu ASC`,
      [lapanganIds]
    );

    const data = lapanganRows.map((lap) => ({
      ...lap,
      tarif: tarifRows
        .filter((t) => t.lapangan_id === lap.id)
        .map((t) => ({
          id: t.id,
          tipe_hari: t.tipe_hari,
          pakai_lampu: Number(t.pakai_lampu),
          harga_per_jam: Number(t.harga_per_jam)
        }))
    }));

    return successResponse(res, 'Daftar lapangan berhasil diambil.', data);
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/lapangan/:id
 * Detail satu lapangan lengkap dengan tarif.
 */
const getLapanganById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const [lapanganRows] = await pool.query(
      `SELECT l.*, jl.nama AS jenis_nama, jl.deskripsi AS jenis_deskripsi
       FROM lapangan l
       JOIN jenis_lapangan jl ON l.jenis_id = jl.id
       WHERE l.id = ? LIMIT 1`,
      [id]
    );

    if (lapanganRows.length === 0) {
      return errorResponse(res, 'Lapangan tidak ditemukan.', 404);
    }

    const [tarifRows] = await pool.query(
      `SELECT id, tipe_hari, pakai_lampu, harga_per_jam
       FROM tarif
       WHERE lapangan_id = ?
       ORDER BY tipe_hari ASC, pakai_lampu ASC`,
      [id]
    );

    return successResponse(res, 'Detail lapangan berhasil diambil.', {
      ...lapanganRows[0],
      tarif: tarifRows.map((t) => ({
        id: t.id,
        tipe_hari: t.tipe_hari,
        pakai_lampu: Number(t.pakai_lampu),
        harga_per_jam: Number(t.harga_per_jam)
      }))
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/lapangan/:id/jadwal?tanggal=YYYY-MM-DD
 * Slot ketersediaan per jam dari jam_buka sampai jam_tutup.
 */
const getJadwalHarian = async (req, res, next) => {
  try {
    const { id } = req.params;
    const tanggal = req.query.tanggal || getTodayWIB();

    if (!isValidDateString(tanggal)) {
      return errorResponse(res, 'Format tanggal tidak valid. Gunakan YYYY-MM-DD.', 400);
    }

    const [lapanganRows] = await pool.query(
      `SELECT l.*, jl.nama AS jenis_nama
       FROM lapangan l
       JOIN jenis_lapangan jl ON l.jenis_id = jl.id
       WHERE l.id = ? LIMIT 1`,
      [id]
    );

    if (lapanganRows.length === 0) {
      return errorResponse(res, 'Lapangan tidak ditemukan.', 404);
    }

    const lapangan = lapanganRows[0];
    const [tarifRows] = await pool.query('SELECT * FROM tarif WHERE lapangan_id = ?', [id]);
    const [bookingRows] = await pool.query(
      `SELECT id, jam_mulai, jam_selesai, status
       FROM booking
       WHERE lapangan_id = ?
         AND tanggal = ?
         AND status IN ('menunggu_pembayaran', 'dikonfirmasi', 'selesai')`,
      [id, tanggal]
    );

    const slots = generateDailySlots({
      lapangan,
      tanggal,
      tarifList: tarifRows,
      bookings: bookingRows
    });

    return successResponse(res, 'Jadwal harian lapangan berhasil diambil.', {
      lapangan,
      tanggal,
      tipe_hari: getTipeHari(tanggal),
      slots
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/lapangan/:id/jadwal-mingguan?start_date=YYYY-MM-DD
 * Slot ketersediaan 7 hari berturut-turut mulai dari start_date.
 */
const getJadwalMingguan = async (req, res, next) => {
  try {
    const { id } = req.params;
    const startDate = req.query.start_date || getTodayWIB();

    if (!isValidDateString(startDate)) {
      return errorResponse(res, 'Format start_date tidak valid. Gunakan YYYY-MM-DD.', 400);
    }

    const [lapanganRows] = await pool.query(
      `SELECT l.*, jl.nama AS jenis_nama
       FROM lapangan l
       JOIN jenis_lapangan jl ON l.jenis_id = jl.id
       WHERE l.id = ? LIMIT 1`,
      [id]
    );

    if (lapanganRows.length === 0) {
      return errorResponse(res, 'Lapangan tidak ditemukan.', 404);
    }

    const lapangan = lapanganRows[0];
    const [tarifRows] = await pool.query('SELECT * FROM tarif WHERE lapangan_id = ?', [id]);

    const dates = [];
    const [y, m, d] = startDate.split('-').map(Number);
    for (let i = 0; i < 7; i += 1) {
      const dt = new Date(Date.UTC(y, m - 1, d + i));
      dates.push(dt.toISOString().slice(0, 10));
    }
    const endDate = dates[6];

    const [bookingRows] = await pool.query(
      `SELECT id, tanggal, jam_mulai, jam_selesai, status
       FROM booking
       WHERE lapangan_id = ?
         AND tanggal BETWEEN ? AND ?
         AND status IN ('menunggu_pembayaran', 'dikonfirmasi', 'selesai')`,
      [id, startDate, endDate]
    );

    const jadwalMingguan = dates.map((tgl) => {
      const dailyBookings = bookingRows.filter((b) => String(b.tanggal).slice(0, 10) === tgl);
      return {
        tanggal: tgl,
        tipe_hari: getTipeHari(tgl),
        slots: generateDailySlots({
          lapangan,
          tanggal: tgl,
          tarifList: tarifRows,
          bookings: dailyBookings
        })
      };
    });

    return successResponse(res, 'Jadwal mingguan lapangan berhasil diambil.', {
      lapangan,
      start_date: startDate,
      end_date: endDate,
      jadwal_mingguan: jadwalMingguan
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getAllJenisLapangan,
  getAllLapangan,
  getLapanganById,
  getJadwalHarian,
  getJadwalMingguan
};
