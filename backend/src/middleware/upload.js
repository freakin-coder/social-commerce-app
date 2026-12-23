const multer = require('multer');
const { HttpError } = require('../utils/httpError');
const { IMAGE_TYPES } = require('../services/storage');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 4 },
  fileFilter: (_req, file, cb) => {
    if (!IMAGE_TYPES.includes(file.mimetype)) return cb(new HttpError(400, 'Only JPEG, PNG, GIF, WebP or HEIC images are allowed'));
    cb(null, true);
  },
});

module.exports = upload;
