const mongoose = require('mongoose');

/**
 * Persists Baileys WhatsApp auth credentials & Signal keys inside MongoDB
 * so the QR-linked session survives Render restarts / redeploys.
 */
const whatsAppAuthSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    value: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('WhatsAppAuth', whatsAppAuthSchema);
