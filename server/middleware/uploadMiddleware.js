const multer = require('multer');
const path = require('path');

// Use memoryStorage so uploaded images/fonts are saved persistently as Base64 Data URIs in MongoDB
// instead of ephemeral local disk storage (which resets on Render/cloud restarts).
const storage = multer.memoryStorage();

// File filter for images only
const fileFilter = (req, file, cb) => {
  const allowedMime = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/svg+xml',
    'image/gif',
  ];

  if (allowedMime.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only image files (JPG, PNG, WEBP, SVG, GIF) are allowed'), false);
  }
};

// File filter for custom font files (.woff2, .woff, .ttf, .otf)
const fontFileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const allowedExt = ['.woff2', '.woff', '.ttf', '.otf'];
  if (allowedExt.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Only font files (.woff2, .woff, .ttf, .otf) are allowed'), false);
  }
};

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit per image
  fileFilter,
});

upload.fontUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit per font file
  fileFilter: fontFileFilter,
});

module.exports = upload;
