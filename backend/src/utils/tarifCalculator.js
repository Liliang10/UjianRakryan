const { logAudit } = require('./auditHelper');

/**
 * Validasi format tanggal YYYY-MM-DD dan kebenaran tanggal kalender.
 */
const isValidDateString = (dateStr) => {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [year, month, day] = dateStr.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
};

/**
 * Mendapatkan tanggal hari ini dalam zona waktu WIB (YYYY-MM-DD).
 */
const getTodayWIB = () => {
  const now = new Date();
  const wibTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return wibTime.toISOString().slice(0, 10);
};

/**
 * Normalisasi string waktu "HH:MM" atau "HH:MM:SS" menjadi "HH:MM:SS".
 * Mengembalikan null jika tidak valid.
 */
const normalizeTime = (timeStr) => {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;

  const hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  const second = match[3] ? parseInt(match[3], 10) : 0;

  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
    return null;
  }

  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`;
};

/**
 * Mengekstrak jam integer (0-23) dan memeriksa apakah menit & detik = 00.
 */
const parseHour = (timeStr) => {
  const normalized = normalizeTime(timeStr);
  if (!normalized) return null;
  const [h, m, s] = normalized.split(':').map(Number);
  return { hour: h, minute: m, second: s, isWholeHour: m === 0 && s === 0, normalized };
};

/**
 * Menentukan tipe hari ('weekend' untuk Sabtu/Minggu, 'weekday' untuk Senin-Jumat).
 */
const getTipeHari = (tanggalStr) => {
  const [year, month, day] = tanggalStr.split('-').map(Number);
  const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return dayOfWeek === 0 || dayOfWeek === 6 ? 'weekend' : 'weekday';
};

/**
 * Format jam integer menjadi string "HH:00:00".
 */
const formatHourToTime = (hour) => `${String(hour).padStart(2, '0')}:00:00`;

/**
 * Menghitung durasi, tipe_hari, pakai_lampu per jam, dan total_biaya berdasarkan tabel tarif.
 */
const hitungBiayaBooking = ({ tanggal, jamMulai, jamSelesai, jamMulaiLampu, tarifList }) => {
  const startInfo = parseHour(jamMulai);
  const endInfo = parseHour(jamSelesai);
  const lampInfo = parseHour(jamMulaiLampu || '17:00:00');

  if (!startInfo || !endInfo || !lampInfo) {
    const err = new Error('Format jam tidak valid. Gunakan format HH:MM atau HH:MM:SS.');
    err.statusCode = 400;
    throw err;
  }

  if (!startInfo.isWholeHour || !endInfo.isWholeHour) {
    const err = new Error('Jam booking harus berupa jam bulat (contoh: 08:00, 17:00).');
    err.statusCode = 400;
    throw err;
  }

  if (startInfo.hour >= endInfo.hour) {
    const err = new Error('jam_mulai harus lebih awal daripada jam_selesai.');
    err.statusCode = 400;
    throw err;
  }

  const tipeHari = getTipeHari(tanggal);
  let totalBiaya = 0;
  let durasiJam = 0;
  const rincian = [];

  for (let h = startInfo.hour; h < endInfo.hour; h += 1) {
    const pakaiLampu = h >= lampInfo.hour ? 1 : 0;
    const tarifRow = tarifList.find(
      (t) => t.tipe_hari === tipeHari && Number(t.pakai_lampu) === pakaiLampu
    );

    if (!tarifRow) {
      const err = new Error(
        `Tarif untuk tipe hari "${tipeHari}" dan pakai_lampu=${pakaiLampu} belum dikonfigurasi.`
      );
      err.statusCode = 400;
      throw err;
    }

    const hargaPerJam = Number(tarifRow.harga_per_jam);
    totalBiaya += hargaPerJam;
    durasiJam += 1;

    rincian.push({
      jam_mulai: formatHourToTime(h),
      jam_selesai: formatHourToTime(h + 1),
      tipe_hari: tipeHari,
      pakai_lampu: pakaiLampu,
      harga_per_jam: hargaPerJam
    });
  }

  return {
    tipe_hari: tipeHari,
    durasi_jam: durasiJam,
    total_biaya: totalBiaya,
    rincian
  };
};

/**
 * Menghasilkan daftar slot per jam untuk satu tanggal pada lapangan tertentu.
 */
const generateDailySlots = ({ lapangan, tanggal, tarifList, bookings }) => {
  const buka = parseHour(lapangan.jam_buka || '07:00:00');
  const tutup = parseHour(lapangan.jam_tutup || '23:00:00');
  const lampu = parseHour(lapangan.jam_mulai_lampu || '17:00:00');

  const startHour = buka ? buka.hour : 7;
  const endHour = tutup ? tutup.hour : 23;
  const lampHour = lampu ? lampu.hour : 17;
  const tipeHari = getTipeHari(tanggal);

  const slots = [];
  for (let h = startHour; h < endHour; h += 1) {
    const slotStart = formatHourToTime(h);
    const slotEnd = formatHourToTime(h + 1);
    const pakaiLampu = h >= lampHour ? 1 : 0;

    const tarifRow = tarifList.find(
      (t) => t.tipe_hari === tipeHari && Number(t.pakai_lampu) === pakaiLampu
    );

    const isBooked = bookings.some(
      (b) => b.jam_mulai <= slotStart && slotStart < b.jam_selesai
    );

    slots.push({
      jam_mulai: slotStart,
      jam_selesai: slotEnd,
      label: `${String(h).padStart(2, '0')}:00 - ${String(h + 1).padStart(2, '0')}:00`,
      status: isBooked ? 'terisi' : 'kosong',
      tipe_hari: tipeHari,
      pakai_lampu: pakaiLampu,
      harga_per_jam: tarifRow ? Number(tarifRow.harga_per_jam) : 0
    });
  }

  return slots;
};

/**
 * Menghasilkan kode booking unik berformat BK-YYYYMMDD-XXXX.
 */
const generateKodeBooking = () => {
  const datePart = getTodayWIB().replace(/-/g, '');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let randomPart = '';
  for (let i = 0; i < 4; i += 1) {
    randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `BK-${datePart}-${randomPart}`;
};

/**
 * Proses pembuatan booking dalam transaksi MySQL dengan validasi anti-bentrok & kalkulasi tarif otomatis.
 */
const createBookingTransaction = async ({
  pool,
  actorUserId,
  targetUserId,
  dibuatOlehUserId = null,
  lapanganId,
  tanggal,
  jamMulai,
  jamSelesai,
  auditKeteranganPrefix = 'Membuat booking'
}) => {
  if (!isValidDateString(tanggal)) {
    const err = new Error('Format tanggal tidak valid. Gunakan format YYYY-MM-DD.');
    err.statusCode = 400;
    throw err;
  }

  const startInfo = parseHour(jamMulai);
  const endInfo = parseHour(jamSelesai);
  if (!startInfo || !endInfo || !startInfo.isWholeHour || !endInfo.isWholeHour) {
    const err = new Error('Format jam tidak valid. Gunakan jam bulat (contoh: 08:00, 10:00).');
    err.statusCode = 400;
    throw err;
  }

  if (startInfo.normalized >= endInfo.normalized) {
    const err = new Error('jam_mulai harus lebih kecil daripada jam_selesai.');
    err.statusCode = 400;
    throw err;
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // 1. Validasi lapangan harus ada dan berstatus 'aktif'
    const [lapanganRows] = await connection.query(
      'SELECT * FROM lapangan WHERE id = ? FOR UPDATE',
      [lapanganId]
    );
    if (lapanganRows.length === 0) {
      const err = new Error('Lapangan tidak ditemukan.');
      err.statusCode = 404;
      throw err;
    }

    const lapangan = lapanganRows[0];
    if (lapangan.status !== 'aktif') {
      const err = new Error(`Lapangan "${lapangan.nama}" sedang berstatus "${lapangan.status}" dan tidak dapat dibooking.`);
      err.statusCode = 400;
      throw err;
    }

    // 2. Validasi jam operasional lapangan
    if (startInfo.normalized < lapangan.jam_buka || endInfo.normalized > lapangan.jam_tutup) {
      const err = new Error(
        `Jam booking harus berada dalam jam operasional lapangan (${lapangan.jam_buka} - ${lapangan.jam_tutup}).`
      );
      err.statusCode = 400;
      throw err;
    }

    // 3. Validasi Anti-Bentrok menggunakan irisan waktu: (jam_mulai < ? AND jam_selesai > ?)
    const [conflictRows] = await connection.query(
      `SELECT id, kode_booking, jam_mulai, jam_selesai
       FROM booking
       WHERE lapangan_id = ?
         AND tanggal = ?
         AND status NOT IN ('dibatalkan')
         AND (jam_mulai < ? AND jam_selesai > ?)
       FOR UPDATE`,
      [lapanganId, tanggal, endInfo.normalized, startInfo.normalized]
    );

    if (conflictRows.length > 0) {
      const err = new Error('Jadwal bentrok: lapangan sudah dibooking pada tanggal dan jam tersebut');
      err.statusCode = 409;
      throw err;
    }

    // 4. Ambil daftar tarif lapangan dan kalkulasi biaya per jam
    const [tarifRows] = await connection.query(
      'SELECT * FROM tarif WHERE lapangan_id = ?',
      [lapanganId]
    );

    const { tipe_hari, durasi_jam, total_biaya, rincian } = hitungBiayaBooking({
      tanggal,
      jamMulai: startInfo.normalized,
      jamSelesai: endInfo.normalized,
      jamMulaiLampu: lapangan.jam_mulai_lampu,
      tarifList: tarifRows
    });

    // 5. Generate kode_booking unik
    let kodeBooking = generateKodeBooking();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const [existingCode] = await connection.query(
        'SELECT id FROM booking WHERE kode_booking = ?',
        [kodeBooking]
      );
      if (existingCode.length === 0) break;
      kodeBooking = generateKodeBooking();
    }

    // 6. Insert ke tabel booking (status awal wajib 'menunggu_pembayaran')
    const [insertResult] = await connection.query(
      `INSERT INTO booking
        (kode_booking, user_id, dibuat_oleh_user_id, lapangan_id, tanggal, jam_mulai, jam_selesai, durasi_jam, total_biaya, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'menunggu_pembayaran')`,
      [
        kodeBooking,
        targetUserId,
        dibuatOlehUserId,
        lapanganId,
        tanggal,
        startInfo.normalized,
        endInfo.normalized,
        durasi_jam,
        total_biaya
      ]
    );

    const bookingId = insertResult.insertId;

    // 7. Catat ke audit_log
    await logAudit(
      {
        user_id: actorUserId,
        booking_id: bookingId,
        aksi: 'booking',
        keterangan: `${auditKeteranganPrefix} ${kodeBooking} (${lapangan.nama}, ${tanggal} ${startInfo.normalized}-${endInfo.normalized})`
      },
      connection
    );

    await connection.commit();

    return {
      id: bookingId,
      kode_booking: kodeBooking,
      user_id: targetUserId,
      dibuat_oleh_user_id: dibuatOlehUserId,
      lapangan_id: Number(lapanganId),
      lapangan_nama: lapangan.nama,
      tanggal,
      jam_mulai: startInfo.normalized,
      jam_selesai: endInfo.normalized,
      durasi_jam,
      total_biaya,
      tipe_hari,
      status: 'menunggu_pembayaran',
      rincian_tarif: rincian
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

module.exports = {
  isValidDateString,
  getTodayWIB,
  normalizeTime,
  parseHour,
  getTipeHari,
  formatHourToTime,
  hitungBiayaBooking,
  generateDailySlots,
  generateKodeBooking,
  createBookingTransaction
};
