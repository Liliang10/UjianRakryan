const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { successResponse, errorResponse } = require('../utils/response');
const { logAudit, normalizeAksi } = require('../utils/auditHelper');
const { isValidDateString, normalizeTime } = require('../utils/tarifCalculator');

/**
 * Helper internal untuk mem-parsing 4 aturan tarif dari req.body
 * Mendukung format JSON array `tarif` maupun field datar `tarif_weekday_siang`, dll.
 */
const parseTarifEntries = (body) => {
  if (body.tarif) {
    const parsed = typeof body.tarif === 'string' ? JSON.parse(body.tarif) : body.tarif;
    if (Array.isArray(parsed) && parsed.length === 4) {
      return parsed.map((t) => ({
        tipe_hari: t.tipe_hari,
        pakai_lampu: Number(t.pakai_lampu) ? 1 : 0,
        harga_per_jam: Number(t.harga_per_jam)
      }));
    }
  }

  const weekdaySiang = body.tarif_weekday_siang;
  const weekdayMalam = body.tarif_weekday_malam;
  const weekendSiang = body.tarif_weekend_siang;
  const weekendMalam = body.tarif_weekend_malam;

  if (
    weekdaySiang === undefined ||
    weekdayMalam === undefined ||
    weekendSiang === undefined ||
    weekendMalam === undefined
  ) {
    return null;
  }

  return [
    { tipe_hari: 'weekday', pakai_lampu: 0, harga_per_jam: Number(weekdaySiang) },
    { tipe_hari: 'weekday', pakai_lampu: 1, harga_per_jam: Number(weekdayMalam) },
    { tipe_hari: 'weekend', pakai_lampu: 0, harga_per_jam: Number(weekendSiang) },
    { tipe_hari: 'weekend', pakai_lampu: 1, harga_per_jam: Number(weekendMalam) }
  ];
};

/**
 * Helper internal untuk mengambil data rekap pendapatan (dipakai bersama oleh endpoint JSON & CSV).
 */
const fetchRekapData = async ({ start_date, end_date, lapangan_id }) => {
  const conditions = ["b.status IN ('dikonfirmasi', 'selesai')"];
  const params = [];

  if (start_date) {
    if (!isValidDateString(start_date)) {
      const err = new Error('Format start_date tidak valid. Gunakan YYYY-MM-DD.');
      err.statusCode = 400;
      throw err;
    }
    conditions.push('b.tanggal >= ?');
    params.push(start_date);
  }

  if (end_date) {
    if (!isValidDateString(end_date)) {
      const err = new Error('Format end_date tidak valid. Gunakan YYYY-MM-DD.');
      err.statusCode = 400;
      throw err;
    }
    conditions.push('b.tanggal <= ?');
    params.push(end_date);
  }

  if (lapangan_id) {
    conditions.push('b.lapangan_id = ?');
    params.push(lapangan_id);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const [perLapangan] = await pool.query(
    `SELECT l.id AS lapangan_id,
            l.nama AS lapangan_nama,
            jl.nama AS jenis_lapangan_nama,
            COUNT(b.id) AS jumlah_transaksi,
            COALESCE(SUM(b.durasi_jam), 0) AS total_jam,
            COALESCE(SUM(b.total_biaya), 0) AS total_pendapatan
     FROM booking b
     JOIN lapangan l ON b.lapangan_id = l.id
     JOIN jenis_lapangan jl ON l.jenis_id = jl.id
     ${whereClause}
     GROUP BY l.id, l.nama, jl.nama
     ORDER BY total_pendapatan DESC`,
    params
  );

  const ringkasan = perLapangan.reduce(
    (acc, row) => ({
      total_transaksi: acc.total_transaksi + Number(row.jumlah_transaksi),
      total_jam: acc.total_jam + Number(row.total_jam),
      total_pendapatan: acc.total_pendapatan + Number(row.total_pendapatan)
    }),
    { total_transaksi: 0, total_jam: 0, total_pendapatan: 0 }
  );

  return { per_lapangan: perLapangan, ringkasan };
};

// ==============================================================================
// 1. KELOLA JENIS LAPANGAN
// ==============================================================================
const getJenisLapangan = async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM jenis_lapangan ORDER BY id ASC');
    return successResponse(res, 'Daftar jenis lapangan berhasil diambil.', rows);
  } catch (error) {
    return next(error);
  }
};

const createJenisLapangan = async (req, res, next) => {
  try {
    const { nama, deskripsi } = req.body;
    if (!nama) {
      return errorResponse(res, 'Nama jenis lapangan wajib diisi.', 400);
    }

    const [dup] = await pool.query('SELECT id FROM jenis_lapangan WHERE nama = ?', [nama.trim()]);
    if (dup.length > 0) {
      return errorResponse(res, 'Nama jenis lapangan sudah ada.', 409);
    }

    const [result] = await pool.query(
      'INSERT INTO jenis_lapangan (nama, deskripsi) VALUES (?, ?)',
      [nama.trim(), deskripsi ? deskripsi.trim() : null]
    );

    await logAudit({
      user_id: req.user.id,
      aksi: 'kelola_lapangan',
      keterangan: `Menambah jenis lapangan: ${nama.trim()}`
    });

    return successResponse(
      res,
      'Jenis lapangan berhasil ditambahkan.',
      { id: result.insertId, nama: nama.trim(), deskripsi: deskripsi || null },
      201
    );
  } catch (error) {
    return next(error);
  }
};

const updateJenisLapangan = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { nama, deskripsi } = req.body;

    const [existing] = await pool.query('SELECT * FROM jenis_lapangan WHERE id = ?', [id]);
    if (existing.length === 0) {
      return errorResponse(res, 'Jenis lapangan tidak ditemukan.', 404);
    }

    const updatedNama = nama ? nama.trim() : existing[0].nama;
    const updatedDesc = deskripsi !== undefined ? deskripsi : existing[0].deskripsi;

    await pool.query('UPDATE jenis_lapangan SET nama = ?, deskripsi = ? WHERE id = ?', [
      updatedNama,
      updatedDesc,
      id
    ]);

    await logAudit({
      user_id: req.user.id,
      aksi: 'kelola_lapangan',
      keterangan: `Memperbarui jenis lapangan ID ${id}: ${updatedNama}`
    });

    return successResponse(res, 'Jenis lapangan berhasil diperbarui.', {
      id: Number(id),
      nama: updatedNama,
      deskripsi: updatedDesc
    });
  } catch (error) {
    return next(error);
  }
};

const deleteJenisLapangan = async (req, res, next) => {
  try {
    const { id } = req.params;
    const [existing] = await pool.query('SELECT * FROM jenis_lapangan WHERE id = ?', [id]);
    if (existing.length === 0) {
      return errorResponse(res, 'Jenis lapangan tidak ditemukan.', 404);
    }

    const [used] = await pool.query('SELECT id FROM lapangan WHERE jenis_id = ? LIMIT 1', [id]);
    if (used.length > 0) {
      return errorResponse(
        res,
        'Jenis lapangan tidak dapat dihapus karena masih digunakan oleh data lapangan.',
        400
      );
    }

    await pool.query('DELETE FROM jenis_lapangan WHERE id = ?', [id]);

    await logAudit({
      user_id: req.user.id,
      aksi: 'kelola_lapangan',
      keterangan: `Menghapus jenis lapangan: ${existing[0].nama}`
    });

    return successResponse(res, 'Jenis lapangan berhasil dihapus.');
  } catch (error) {
    return next(error);
  }
};

// ==============================================================================
// 2. KELOLA LAPANGAN + UPLOAD GAMBAR + 4 TARIF
// ==============================================================================
const getAdminLapangan = async (req, res, next) => {
  try {
    const [lapanganRows] = await pool.query(
      `SELECT l.*, jl.nama AS jenis_nama
       FROM lapangan l
       JOIN jenis_lapangan jl ON l.jenis_id = jl.id
       ORDER BY l.id ASC`
    );

    if (lapanganRows.length === 0) {
      return successResponse(res, 'Daftar lapangan berhasil diambil.', []);
    }

    const ids = lapanganRows.map((l) => l.id);
    const [tarifRows] = await pool.query(
      'SELECT * FROM tarif WHERE lapangan_id IN (?) ORDER BY tipe_hari ASC, pakai_lampu ASC',
      [ids]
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

const createAdminLapangan = async (req, res, next) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const {
      nama,
      jenis_id,
      fasilitas,
      jam_buka = '07:00:00',
      jam_tutup = '23:00:00',
      jam_mulai_lampu = '17:00:00',
      status = 'aktif'
    } = req.body;

    if (!nama || !jenis_id) {
      return errorResponse(res, 'Field nama dan jenis_id wajib diisi.', 400);
    }

    const tarifEntries = parseTarifEntries(req.body);
    if (!tarifEntries || tarifEntries.some((t) => Number.isNaN(t.harga_per_jam) || t.harga_per_jam < 0)) {
      return errorResponse(
        res,
        '4 aturan tarif (weekday/weekend siang & malam) wajib diisi dengan angka valid.',
        400
      );
    }

    const gambarPath = req.file
      ? `/uploads/lapangan/${req.file.filename}`
      : (req.body.gambar || req.body.imageUrl || null);
    const normBuka = normalizeTime(jam_buka) || '07:00:00';
    const normTutup = normalizeTime(jam_tutup) || '23:00:00';
    const normLampu = normalizeTime(jam_mulai_lampu) || '17:00:00';

    await connection.beginTransaction();

    const [insertLap] = await connection.query(
      `INSERT INTO lapangan (nama, jenis_id, gambar, fasilitas, jam_buka, jam_tutup, jam_mulai_lampu, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [nama.trim(), jenis_id, gambarPath, fasilitas || null, normBuka, normTutup, normLampu, status]
    );

    const lapanganId = insertLap.insertId;

    for (const item of tarifEntries) {
      await connection.query(
        'INSERT INTO tarif (lapangan_id, tipe_hari, pakai_lampu, harga_per_jam) VALUES (?, ?, ?, ?)',
        [lapanganId, item.tipe_hari, item.pakai_lampu, item.harga_per_jam]
      );
    }

    await logAudit(
      {
        user_id: req.user.id,
        aksi: 'kelola_lapangan',
        keterangan: `Menambah lapangan baru: ${nama.trim()} (ID ${lapanganId})`
      },
      connection
    );

    await connection.commit();

    return successResponse(
      res,
      'Lapangan dan tarif berhasil ditambahkan.',
      {
        id: lapanganId,
        nama: nama.trim(),
        jenis_id: Number(jenis_id),
        gambar: gambarPath,
        fasilitas: fasilitas || null,
        jam_buka: normBuka,
        jam_tutup: normTutup,
        jam_mulai_lampu: normLampu,
        status,
        tarif: tarifEntries
      },
      201
    );
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('[Transaction Error] Gagal rollback pembuatan lapangan:', rollbackError);
      }
    }
    return next(error);
  } finally {
    if (connection) connection.release();
  }
};

const updateAdminLapangan = async (req, res, next) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const { id } = req.params;
    await connection.beginTransaction();

    const [existingRows] = await connection.query('SELECT * FROM lapangan WHERE id = ? FOR UPDATE', [id]);
    if (existingRows.length === 0) {
      await connection.rollback();
      return errorResponse(res, 'Lapangan tidak ditemukan.', 404);
    }

    const old = existingRows[0];
    const {
      nama,
      jenis_id,
      fasilitas,
      jam_buka,
      jam_tutup,
      jam_mulai_lampu,
      status
    } = req.body;

    const updatedGambar = req.file
      ? `/uploads/lapangan/${req.file.filename}`
      : (req.body.gambar !== undefined ? req.body.gambar : old.gambar);
    const updatedNama = nama ? nama.trim() : old.nama;
    const updatedJenis = jenis_id || old.jenis_id;
    const updatedFasilitas = fasilitas !== undefined ? fasilitas : old.fasilitas;
    const updatedBuka = jam_buka ? normalizeTime(jam_buka) || old.jam_buka : old.jam_buka;
    const updatedTutup = jam_tutup ? normalizeTime(jam_tutup) || old.jam_tutup : old.jam_tutup;
    const updatedLampu = jam_mulai_lampu
      ? normalizeTime(jam_mulai_lampu) || old.jam_mulai_lampu
      : old.jam_mulai_lampu;
    const updatedStatus = status || old.status;

    await connection.query(
      `UPDATE lapangan
       SET nama = ?, jenis_id = ?, gambar = ?, fasilitas = ?, jam_buka = ?, jam_tutup = ?, jam_mulai_lampu = ?, status = ?
       WHERE id = ?`,
      [
        updatedNama,
        updatedJenis,
        updatedGambar,
        updatedFasilitas,
        updatedBuka,
        updatedTutup,
        updatedLampu,
        updatedStatus,
        id
      ]
    );

    const tarifEntries = parseTarifEntries(req.body);
    if (tarifEntries) {
      if (tarifEntries.some((t) => Number.isNaN(t.harga_per_jam) || t.harga_per_jam < 0)) {
        await connection.rollback();
        return errorResponse(res, 'Nilai tarif harus berupa angka non-negatif yang valid.', 400);
      }

      await connection.query('DELETE FROM tarif WHERE lapangan_id = ?', [id]);
      for (const item of tarifEntries) {
        await connection.query(
          'INSERT INTO tarif (lapangan_id, tipe_hari, pakai_lampu, harga_per_jam) VALUES (?, ?, ?, ?)',
          [id, item.tipe_hari, item.pakai_lampu, item.harga_per_jam]
        );
      }
    }

    await logAudit(
      {
        user_id: req.user.id,
        aksi: 'kelola_lapangan',
        keterangan: `Memperbarui lapangan: ${updatedNama} (ID ${id})`
      },
      connection
    );

    await connection.commit();

    return successResponse(res, 'Data lapangan berhasil diperbarui.', {
      id: Number(id),
      nama: updatedNama,
      jenis_id: Number(updatedJenis),
      gambar: updatedGambar,
      fasilitas: updatedFasilitas,
      jam_buka: updatedBuka,
      jam_tutup: updatedTutup,
      jam_mulai_lampu: updatedLampu,
      status: updatedStatus
    });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('[Transaction Error] Gagal rollback pembaruan lapangan:', rollbackError);
      }
    }
    return next(error);
  } finally {
    if (connection) connection.release();
  }
};

const deleteAdminLapangan = async (req, res, next) => {
  let connection;
  try {
    connection = await pool.getConnection();
    const { id } = req.params;
    await connection.beginTransaction();

    const [existing] = await connection.query('SELECT * FROM lapangan WHERE id = ? FOR UPDATE', [id]);
    if (existing.length === 0) {
      await connection.rollback();
      return errorResponse(res, 'Lapangan tidak ditemukan.', 404);
    }

    const [hasBooking] = await connection.query('SELECT id FROM booking WHERE lapangan_id = ? LIMIT 1', [id]);
    if (hasBooking.length > 0) {
      await connection.rollback();
      return errorResponse(
        res,
        'Lapangan memiliki riwayat booking dan tidak dapat dihapus. Ubah status menjadi "nonaktif".',
        400
      );
    }

    await connection.query('DELETE FROM tarif WHERE lapangan_id = ?', [id]);
    await connection.query('DELETE FROM lapangan WHERE id = ?', [id]);

    await logAudit(
      {
        user_id: req.user.id,
        aksi: 'kelola_lapangan',
        keterangan: `Menghapus lapangan: ${existing[0].nama} (ID ${id})`
      },
      connection
    );

    await connection.commit();
    return successResponse(res, 'Lapangan berhasil dihapus.');
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('[Transaction Error] Gagal rollback penghapusan lapangan:', rollbackError);
      }
    }
    return next(error);
  } finally {
    if (connection) connection.release();
  }
};

// ==============================================================================
// 3. KELOLA DATA USER
// ==============================================================================
const getUsers = async (req, res, next) => {
  try {
    const { role, search, status_aktif } = req.query;
    const conditions = [];
    const params = [];

    if (role) {
      conditions.push('role = ?');
      params.push(role);
    }
    if (status_aktif !== undefined && status_aktif !== '') {
      conditions.push('status_aktif = ?');
      params.push(Number(status_aktif));
    }
    if (search) {
      const kw = `%${String(search).trim()}%`;
      conditions.push('(nama LIKE ? OR username LIKE ? OR email LIKE ? OR no_hp LIKE ?)');
      params.push(kw, kw, kw, kw);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await pool.query(
      `SELECT id, nama, username, email, role, no_hp, status_aktif, created_at
       FROM users
       ${whereClause}
       ORDER BY id DESC`,
      params
    );

    const [counts] = await pool.query(
      'SELECT role, COUNT(*) AS count FROM users GROUP BY role'
    );
    const metrics = { total: 0, admin: 0, frontdesk: 0, customer: 0 };
    counts.forEach((c) => {
      const cnt = Number(c.count);
      metrics.total += cnt;
      if (c.role === 'admin') metrics.admin += cnt;
      if (c.role === 'petugas') metrics.frontdesk += cnt;
      if (c.role === 'penyewa') metrics.customer += cnt;
    });

    return successResponse(res, 'Daftar pengguna berhasil diambil.', { users: rows, metrics });
  } catch (error) {
    return next(error);
  }
};

const createUser = async (req, res, next) => {
  try {
    const { nama, username, email, password, role = 'penyewa', no_hp, status_aktif = 1 } = req.body;

    if (!nama || !username || !password || !no_hp) {
      return errorResponse(res, 'nama, username, password, dan no_hp wajib diisi.', 400);
    }

    if (!['penyewa', 'petugas', 'admin'].includes(role)) {
      return errorResponse(res, 'Role harus berupa penyewa, petugas, atau admin.', 400);
    }

    const cleanUsername = String(username).trim();
    const cleanEmail = email ? String(email).trim() : null;

    const [dup] = await pool.query(
      'SELECT id FROM users WHERE username = ? OR (? IS NOT NULL AND email = ?)',
      [cleanUsername, cleanEmail, cleanEmail]
    );
    if (dup.length > 0) {
      return errorResponse(res, 'Username atau email sudah terdaftar.', 409);
    }

    const hashed = await bcrypt.hash(String(password), 10);
    const [result] = await pool.query(
      `INSERT INTO users (nama, username, email, password, role, no_hp, status_aktif)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [nama.trim(), cleanUsername, cleanEmail, hashed, role, String(no_hp).trim(), Number(status_aktif) ? 1 : 0]
    );

    await logAudit({
      user_id: req.user.id,
      aksi: 'kelola_user',
      keterangan: `Admin membuat user baru: ${cleanUsername} (${role})`
    });

    return successResponse(
      res,
      'User berhasil dibuat.',
      {
        id: result.insertId,
        nama: nama.trim(),
        username: cleanUsername,
        email: cleanEmail,
        role,
        no_hp: String(no_hp).trim(),
        status_aktif: Number(status_aktif) ? 1 : 0
      },
      201
    );
  } catch (error) {
    return next(error);
  }
};

const updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [id]);
    if (rows.length === 0) {
      return errorResponse(res, 'User tidak ditemukan.', 404);
    }

    const old = rows[0];
    const { nama, username, email, password, role, no_hp, status_aktif } = req.body;

    if (role && !['penyewa', 'petugas', 'admin'].includes(role)) {
      return errorResponse(res, 'Role tidak valid.', 400);
    }

    const updatedNama = nama ? nama.trim() : old.nama;
    const updatedUsername = username ? username.trim() : old.username;
    const updatedEmail = email !== undefined ? (email ? email.trim() : null) : old.email;
    const updatedRole = role || old.role;
    const updatedPhone = no_hp ? String(no_hp).trim() : old.no_hp;
    const updatedStatus = status_aktif !== undefined ? (Number(status_aktif) ? 1 : 0) : old.status_aktif;
    const updatedPassword = password ? await bcrypt.hash(String(password), 10) : old.password;

    await pool.query(
      `UPDATE users
       SET nama = ?, username = ?, email = ?, password = ?, role = ?, no_hp = ?, status_aktif = ?
       WHERE id = ?`,
      [updatedNama, updatedUsername, updatedEmail, updatedPassword, updatedRole, updatedPhone, updatedStatus, id]
    );

    await logAudit({
      user_id: req.user.id,
      aksi: 'kelola_user',
      keterangan: `Admin memperbarui user ID ${id} (${updatedUsername})`
    });

    return successResponse(res, 'Data user berhasil diperbarui.', {
      id: Number(id),
      nama: updatedNama,
      username: updatedUsername,
      email: updatedEmail,
      role: updatedRole,
      no_hp: updatedPhone,
      status_aktif: updatedStatus
    });
  } catch (error) {
    return next(error);
  }
};

const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (Number(id) === Number(req.user.id)) {
      return errorResponse(res, 'Anda tidak dapat menghapus akun Anda sendiri.', 400);
    }

    const [rows] = await pool.query('SELECT id, username FROM users WHERE id = ?', [id]);
    if (rows.length === 0) {
      return errorResponse(res, 'User tidak ditemukan.', 404);
    }

    const [hasBooking] = await pool.query('SELECT id FROM booking WHERE user_id = ? LIMIT 1', [id]);
    if (hasBooking.length > 0) {
      return errorResponse(
        res,
        'User memiliki riwayat booking dan tidak dapat dihapus. Nonaktifkan status_aktif menjadi 0.',
        400
      );
    }

    await pool.query('DELETE FROM users WHERE id = ?', [id]);

    await logAudit({
      user_id: req.user.id,
      aksi: 'kelola_user',
      keterangan: `Admin menghapus user ${rows[0].username} (ID ${id})`
    });

    return successResponse(res, 'User berhasil dihapus.');
  } catch (error) {
    return next(error);
  }
};

// ==============================================================================
// 4. REKAP PENDAPATAN & EKSPOR CSV
// ==============================================================================
const getRekapPendapatan = async (req, res, next) => {
  try {
    const data = await fetchRekapData(req.query);
    return successResponse(res, 'Rekap pendapatan berhasil diambil.', data);
  } catch (error) {
    return next(error);
  }
};

const eksporRekapPendapatan = async (req, res, next) => {
  try {
    const { start_date, end_date, lapangan_id } = req.query;
    const data = await fetchRekapData({ start_date, end_date, lapangan_id });

    const headers = ['ID Lapangan', 'Nama Lapangan', 'Jenis Lapangan', 'Jumlah Transaksi', 'Total Jam', 'Total Pendapatan (Rp)'];
    const csvRows = [headers.join(',')];

    for (const row of data.per_lapangan) {
      csvRows.push(
        [
          row.lapangan_id,
          `"${String(row.lapangan_nama).replace(/"/g, '""')}"`,
          `"${String(row.jenis_lapangan_nama).replace(/"/g, '""')}"`,
          row.jumlah_transaksi,
          row.total_jam,
          row.total_pendapatan
        ].join(',')
      );
    }

    csvRows.push(
      [
        'TOTAL',
        '"Semua Lapangan"',
        '""',
        data.ringkasan.total_transaksi,
        data.ringkasan.total_jam,
        data.ringkasan.total_pendapatan
      ].join(',')
    );

    await logAudit({
      user_id: req.user.id,
      aksi: 'ekspor',
      keterangan: `Ekspor laporan pendapatan CSV (${start_date || 'awal'} s.d. ${end_date || 'sekarang'})`
    });

    const csvContent = `\uFEFF${csvRows.join('\n')}`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="rekap-pendapatan-arenafit.csv"');
    return res.status(200).send(csvContent);
  } catch (error) {
    return next(error);
  }
};

// ==============================================================================
// 5. AUDIT LOG
// ==============================================================================
const getAuditLog = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 15));
    const offset = (page - 1) * limit;

    const { search, aksi, action, role, sort_by, sort_order } = req.query;
    const conditions = [];
    const params = [];

    const rawAction = aksi || action;
    if (rawAction && rawAction !== 'all') {
      const actionFilter = normalizeAksi(rawAction);
      conditions.push('al.aksi = ?');
      params.push(actionFilter);
    }

    if (role && role !== 'all') {
      conditions.push('u.role = ?');
      params.push(role.toLowerCase());
    }

    if (search) {
      const kw = `%${String(search).trim()}%`;
      conditions.push('(u.nama LIKE ? OR u.username LIKE ? OR b.kode_booking LIKE ? OR al.keterangan LIKE ?)');
      params.push(kw, kw, kw, kw);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sortColumns = {
      waktu: 'al.waktu',
      aksi: 'al.aksi',
      id: 'al.id'
    };
    const orderByCol = sortColumns[sort_by] || 'al.waktu';
    const orderDir = String(sort_order).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const [countRows] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM audit_log al
       LEFT JOIN users u ON al.user_id = u.id
       LEFT JOIN booking b ON al.booking_id = b.id
       ${whereClause}`,
      params
    );

    const totalData = Number(countRows[0].total);
    const totalPages = Math.max(1, Math.ceil(totalData / limit));

    const [rows] = await pool.query(
      `SELECT al.id, al.user_id, al.booking_id, al.aksi, al.keterangan, al.waktu,
              u.nama AS user_nama, u.username AS user_username, u.role AS user_role,
              b.kode_booking
       FROM audit_log al
       LEFT JOIN users u ON al.user_id = u.id
       LEFT JOIN booking b ON al.booking_id = b.id
       ${whereClause}
       ORDER BY ${orderByCol} ${orderDir}
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const [statsRows] = await pool.query(
      `SELECT
         COUNT(*) AS total_all,
         SUM(CASE WHEN DATE(waktu) = CURRENT_DATE() THEN 1 ELSE 0 END) AS total_today,
         SUM(CASE WHEN aksi IN ('booking', 'bayar', 'batal') THEN 1 ELSE 0 END) AS transaction_count,
         SUM(CASE WHEN aksi = 'login' THEN 1 ELSE 0 END) AS login_count
       FROM audit_log`
    );

    return successResponse(res, 'Data audit log berhasil diambil.', {
      logs: rows,
      total_data: totalData,
      total_pages: totalPages,
      metrics: {
        totalToday: Number(statsRows[0].total_today || 0),
        transactionActivities: Number(statsRows[0].transaction_count || 0),
        loginActivities: Number(statsRows[0].login_count || 0)
      },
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

const eksporAuditLog = async (req, res, next) => {
  try {
    const { search, aksi, role } = req.query;
    const conditions = [];
    const params = [];

    if (aksi && aksi !== 'all') {
      const actionFilter = normalizeAksi(aksi);
      conditions.push('al.aksi = ?');
      params.push(actionFilter);
    }

    if (role && role !== 'all') {
      conditions.push('u.role = ?');
      params.push(role.toLowerCase());
    }

    if (search) {
      const kw = `%${String(search).trim()}%`;
      conditions.push('(u.nama LIKE ? OR u.username LIKE ? OR b.kode_booking LIKE ? OR al.keterangan LIKE ?)');
      params.push(kw, kw, kw, kw);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.query(
      `SELECT al.id, al.aksi, al.keterangan, al.waktu,
              COALESCE(u.nama, 'Sistem') AS user_nama,
              COALESCE(u.username, '-') AS user_username,
              COALESCE(u.role, 'sistem') AS user_role,
              b.kode_booking
       FROM audit_log al
       LEFT JOIN users u ON al.user_id = u.id
       LEFT JOIN booking b ON al.booking_id = b.id
       ${whereClause}
       ORDER BY al.waktu DESC
       LIMIT 1000`,
      params
    );

    await logAudit({
      user_id: req.user.id,
      aksi: 'ekspor',
      keterangan: `Admin mengekspor riwayat audit log CSV (${rows.length} baris)`
    });

    const headers = ['ID', 'Waktu (WIB)', 'Pengguna', 'Username', 'Peran', 'Aksi', 'Keterangan', 'Kode Booking'];
    const csvRows = [headers.join(',')];

    for (const r of rows) {
      const d = r.waktu ? new Date(r.waktu).toLocaleString('id-ID') : '-';
      csvRows.push([
        r.id,
        `"${d}"`,
        `"${String(r.user_nama).replace(/"/g, '""')}"`,
        `"${String(r.user_username).replace(/"/g, '""')}"`,
        `"${r.user_role}"`,
        `"${r.aksi}"`,
        `"${String(r.keterangan).replace(/"/g, '""')}"`,
        `"${r.kode_booking || '-'}"`
      ].join(','));
    }

    const csvContent = `\uFEFF${csvRows.join('\n')}`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="audit-log-arenafit.csv"');
    return res.status(200).send(csvContent);
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getJenisLapangan,
  createJenisLapangan,
  updateJenisLapangan,
  deleteJenisLapangan,
  getAdminLapangan,
  createAdminLapangan,
  updateAdminLapangan,
  deleteAdminLapangan,
  getUsers,
  createUser,
  updateUser,
  deleteUser,
  getRekapPendapatan,
  eksporRekapPendapatan,
  getAuditLog,
  eksporAuditLog
};
