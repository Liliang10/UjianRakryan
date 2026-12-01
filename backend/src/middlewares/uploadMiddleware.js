const path = require('path');
const fs = require('fs');
const multer = require('multer');

// Pastikan direktori uploads/lapangan tersedia
const uploadDir = path.join(__dirname, '../../uploads/lapangan');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `lapangan-${uniqueSuffix}${ext}`);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedMime = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (allowedMime.includes(file.mimetype)) {
    cb(null, true);
  } else {
    const err = new Error('Format file tidak didukung! Hanya diperbolehkan JPG, PNG, atau WEBP.');
    err.statusCode = 400;
    cb(err, false);
  }
};

const uploadLapangan = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter
});

module.exports = uploadLapangan;
