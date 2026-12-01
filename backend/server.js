const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const http = require('http');

const config = require('./src/config/env');
const { pool, testDbConnection } = require('./src/config/db');
const { successResponse } = require('./src/utils/response');
const { notFoundHandler, errorHandler } = require('./src/middlewares/errorHandler');
const { optionalAuth } = require('./src/middlewares/authMiddleware');
const lapanganController = require('./src/controllers/lapanganController');

// Route Handlers
const authRoutes = require('./src/routes/authRoutes');
const lapanganRoutes = require('./src/routes/lapanganRoutes');
const bookingRoutes = require('./src/routes/bookingRoutes');
const petugasRoutes = require('./src/routes/petugasRoutes');
const adminRoutes = require('./src/routes/adminRoutes');

const app = express();

// ==============================================================================
// 1. Security & Core Middlewares
// ==============================================================================
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);

app.use(
  cors({
    origin: config.corsOrigin,
    credentials: true
  })
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static folder untuk file upload foto lapangan
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ==============================================================================
// 2. Health-Check Endpoint
// ==============================================================================
app.get('/api/health', async (req, res) => {
  const databaseConnected = await testDbConnection({ quiet: true });
  const data = {
    status: databaseConnected ? 'healthy' : 'unhealthy',
    database: databaseConnected ? 'connected' : 'unavailable',
    timestamp: new Date().toISOString(),
    environment: config.nodeEnv,
    uptimeSeconds: Math.floor(process.uptime())
  };

  if (!databaseConnected) {
    return res.status(503).json({
      success: false,
      message: 'ArenaFit API tidak siap karena database tidak tersedia.',
      data
    });
  }

  return successResponse(res, 'ArenaFit Backend API beroperasi normal', data);
});

// ==============================================================================
// 3. API Routes Registration
// ==============================================================================
app.use('/api/auth', authRoutes);
app.get('/api/jenis-lapangan', optionalAuth, lapanganController.getAllJenisLapangan);
app.use('/api/lapangan', lapanganRoutes);
app.use('/api/booking', bookingRoutes);
app.use('/api/petugas', petugasRoutes);
app.use('/api/admin', adminRoutes);

// ==============================================================================
// 4. Fallback 404 & Global Error Handling
// ==============================================================================
app.use(notFoundHandler);
app.use(errorHandler);

// ==============================================================================
// 5. Server Startup & MySQL Laragon Connection Verification
// ==============================================================================
const PORT = config.port;

const startServer = async () => {
  console.log('----------------------------------------------------');
  console.log(`[Startup] Menginisialisasi ArenaFit Backend di port ${PORT}...`);
  console.log('----------------------------------------------------');

  if (!(await testDbConnection())) {
    throw new Error('Startup dibatalkan karena database tidak dapat dijangkau.');
  }

  return new Promise((resolve, reject) => {
    const server = http.createServer(app);
    server.once('error', reject);
    server.listen(PORT, () => {
      console.log(`[Server] ArenaFit REST API aktif berjalan pada http://localhost:${PORT}`);
      console.log(`[Health] Cek status: http://localhost:${PORT}/api/health`);
      console.log('----------------------------------------------------');
      resolve(server);
    });
  });
};

if (require.main === module) {
  startServer().catch(async (error) => {
    console.error(`[Startup Error] ${error.message}`);
    await pool.end();
    process.exitCode = 1;
  });
}

module.exports = app;
