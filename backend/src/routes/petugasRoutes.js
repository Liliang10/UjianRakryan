const express = require('express');
const router = express.Router();
const petugasController = require('../controllers/petugasController');
const { authenticateToken } = require('../middlewares/authMiddleware');
const { authorizeRole } = require('../middlewares/roleMiddleware');

router.use(authenticateToken);
router.use(authorizeRole('petugas'));

router.get('/booking', petugasController.getAllBookings);
router.post('/booking', petugasController.createWalkinBooking);
router.patch('/booking/:id/konfirmasi-bayar', petugasController.konfirmasiBayar);
router.patch('/booking/:id/batal', petugasController.batalBooking);
router.patch('/booking/:id/selesai', petugasController.selesaiBooking);

module.exports = router;
