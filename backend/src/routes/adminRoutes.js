const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticateToken } = require('../middlewares/authMiddleware');
const { authorizeRole } = require('../middlewares/roleMiddleware');
const uploadLapangan = require('../middlewares/uploadMiddleware');

router.use(authenticateToken);
router.use(authorizeRole('admin'));

// Kelola Jenis Lapangan
router.get('/jenis-lapangan', adminController.getJenisLapangan);
router.post('/jenis-lapangan', adminController.createJenisLapangan);
router.put('/jenis-lapangan/:id', adminController.updateJenisLapangan);
router.delete('/jenis-lapangan/:id', adminController.deleteJenisLapangan);

// Kelola Lapangan + Upload Gambar + Tarif
router.get('/lapangan', adminController.getAdminLapangan);
router.post('/lapangan', uploadLapangan.single('gambar'), adminController.createAdminLapangan);
router.put('/lapangan/:id', uploadLapangan.single('gambar'), adminController.updateAdminLapangan);
router.delete('/lapangan/:id', adminController.deleteAdminLapangan);

// Kelola Data User
router.get('/users', adminController.getUsers);
router.post('/users', adminController.createUser);
router.put('/users/:id', adminController.updateUser);
router.delete('/users/:id', adminController.deleteUser);

// Rekap Pendapatan & Ekspor CSV
router.get('/rekap-pendapatan', adminController.getRekapPendapatan);
router.get('/rekap-pendapatan/ekspor', adminController.eksporRekapPendapatan);

// Audit Log
router.get('/audit-log', adminController.getAuditLog);
router.get('/audit-log/ekspor', adminController.eksporAuditLog);

module.exports = router;
