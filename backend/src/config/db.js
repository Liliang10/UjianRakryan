const mysql = require('mysql2/promise');
const config = require('./env');

/**
 * Inisialisasi MySQL Connection Pool menggunakan mysql2/promise
 * Dikonfigurasikan khusus untuk MySQL Server lokal pada Laragon.
 */
const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  waitForConnections: config.db.waitForConnections,
  connectionLimit: config.db.connectionLimit,
  queueLimit: config.db.queueLimit,
  timezone: config.db.timezone,
  dateStrings: true // Format tanggal tetap konsisten (YYYY-MM-DD HH:mm:ss)
});

/**
 * Helper fungsi untuk menguji ketersediaan database MySQL saat server startup.
 */
async function testDbConnection({ quiet = false } = {}) {
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.query('SELECT 1');
    if (!quiet) {
      console.log(`[Database] Terhubung ke MySQL Laragon: ${config.db.database}@${config.db.host}:${config.db.port}`);
    }
    return true;
  } catch (error) {
    console.error('[Database Error] Gagal terhubung ke MySQL Laragon:');
    if (error.code === 'ECONNREFUSED') {
      console.error('-> Pastikan service MySQL di Laragon sudah dinyalakan (klik "Start All" pada Laragon).');
    } else if (error.code === 'ER_BAD_DB_ERROR') {
      console.error(`-> Database "${config.db.database}" belum dibuat. Buat database di HeidiSQL / phpMyAdmin Laragon.`);
    } else if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.error('-> Akses ditolak. Periksa username dan password MySQL pada file .env.');
    } else {
      console.error(`-> ${error.message}`);
    }
    return false;
  } finally {
    if (connection) connection.release();
  }
}

module.exports = {
  pool,
  testDbConnection
};
