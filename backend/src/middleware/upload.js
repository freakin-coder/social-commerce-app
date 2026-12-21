const multer = require('multer');
const { HttpError } = require('../utils/httpError');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 4 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) return cb(new HttpError(400, 'Only image uploads are allowed'));
    cb(null, true);
  },
});

module.exports = upload;
