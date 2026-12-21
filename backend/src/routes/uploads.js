const express = require('express');
const { requireAuth } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { uploadImage } = require('../services/storage');
const { HttpError } = require('../utils/httpError');

const router = express.Router();

// POST /api/uploads  (multipart/form-data, field "images", up to 4 files)
router.post('/', requireAuth, upload.array('images', 4), async (req, res) => {
  if (!req.files?.length) throw new HttpError(400, 'No images uploaded (use field name "images")');
  const items = await Promise.all(req.files.map(uploadImage));
  res.status(201).json({ items });
});

module.exports = router;
