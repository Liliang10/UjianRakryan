const express = require('express');
const router = express.Router();
const lapanganController = require('../controllers/lapanganController');
const { optionalAuth } = require('../middlewares/authMiddleware');

router.get('/', optionalAuth, lapanganController.getAllLapangan);
router.get('/:id', optionalAuth, lapanganController.getLapanganById);
router.get('/:id/jadwal', optionalAuth, lapanganController.getJadwalHarian);
router.get('/:id/jadwal-mingguan', optionalAuth, lapanganController.getJadwalMingguan);

module.exports = router;
