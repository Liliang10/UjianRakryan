const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/bookingController');
const { authenticateToken } = require('../middlewares/authMiddleware');
const { authorizeRole } = require('../middlewares/roleMiddleware');

router.use(authenticateToken);

router.post('/', authorizeRole('penyewa'), bookingController.createBooking);
router.get('/saya', authorizeRole('penyewa'), bookingController.getMyBookings);
router.get('/:kode_booking', authorizeRole('penyewa', 'petugas', 'admin'), bookingController.getBookingByKode);
router.patch('/:id/batal', authorizeRole('penyewa'), bookingController.cancelMyBooking);

module.exports = router;
