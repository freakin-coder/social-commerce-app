const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const env = require('../config/env');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');
let cloudinary;

if (env.useCloudinary) {
  cloudinary = require('cloudinary').v2;
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
}

const EXT = { 'image/jpeg': '.jpg', 'image/jpg': '.jpg', 'image/png': '.png', 'image/gif': '.gif', 'image/webp': '.webp', 'image/heic': '.heic', 'image/heif': '.heif' };

// Upload an in-memory image (multer file). Uses Cloudinary when configured,
// otherwise stores on local disk and returns a server-relative URL (/uploads/...).
async function uploadImage(file) {
  if (cloudinary) {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream({ folder: env.cloudinary.folder, resource_type: 'image' }, (err, res) =>
        err ? reject(err) : resolve(res)
      );
      stream.end(file.buffer);
    });
    return { url: result.secure_url, publicId: result.public_id };
  }
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${EXT[file.mimetype]}`;
  await fs.writeFile(path.join(UPLOAD_DIR, name), file.buffer);
  return { url: `/uploads/${name}`, publicId: `local:${name}` };
}

async function deleteImage(publicId) {
  if (!publicId) return;
  try {
    if (publicId.startsWith('local:')) {
      await fs.unlink(path.join(UPLOAD_DIR, path.basename(publicId.slice(6))));
    } else if (cloudinary) {
      await cloudinary.uploader.destroy(publicId);
    }
  } catch {
    // best effort
  }
}

// Delete stored images that no post, product or avatar references anymore.
// Image ids are client-supplied, so never delete one another document still uses.
async function releaseImages(images = []) {
  const { Post, Product, User } = require('../models');
  for (const img of images) {
    if (!img?.publicId) continue;
    const used = await Promise.all([
      Post.exists({ 'images.publicId': img.publicId }),
      Product.exists({ 'images.publicId': img.publicId }),
      img.url ? User.exists({ avatarUrl: img.url }) : null,
    ]);
    if (!used.some(Boolean)) await deleteImage(img.publicId);
  }
}

module.exports = { uploadImage, deleteImage, releaseImages, UPLOAD_DIR, IMAGE_TYPES: Object.keys(EXT) };
