const multer = require('multer');

// Use memoryStorage so uploaded images are saved persistently as Base64 Data URIs in MongoDB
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

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit per image
  fileFilter,
});

// Separate middleware for PDF or image template uploads (10MB limit)
const pdfOrImageFilter = (req, file, cb) => {
  const allowed = [
    'application/pdf',
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
  ];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only PDF, JPG, PNG, or WEBP template files are allowed'), false);
  }
};

const uploadPdfOrImage = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit for PDF templates
  fileFilter: pdfOrImageFilter,
});

module.exports = upload;
module.exports.uploadPdfOrImage = uploadPdfOrImage;
