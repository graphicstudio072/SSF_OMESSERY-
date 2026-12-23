const mongoose = require('mongoose');

const DIVISION_EXTRA_ROLES = [
  'Executive',
  'Health & fitness',
  'HSS',
  'Campus',
  'Da-wa',
  'കലാലയം',
];

const ROLES = [
  'President',
  'General Secretary',
  'Executive Secretary',
  'Executive',
  'Health & fitness',
  'HSS',
  'Campus',
  'Da-wa',
  'കലാലയം',
  'QD',
  'GD',
  "Let's Smile",
  'Wefi',
  'Smart Core',
  'Public Relation',
  'Secretariat Member',
];

const candidateSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Candidate full name is required'],
      trim: true,
    },
    phone: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    unit: {
      type: String,
      default: 'General',
      trim: true,
      index: true,
    },
    role: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    ticketId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    attended: {
      type: Boolean,
      default: false,
      index: true,
    },
    checkInTime: {
      type: Date,
      default: null,
    },
    photoUrl: {
      type: String,
      default: '',
    },
    // Event linkage (null for main/default portal registrations)
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      default: null,
      index: true,
    },
    eventTitle: {
      type: String,
      default: '',
      trim: true,
    },
    eventSlug: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },
    // Dynamic custom form field values keyed by field id
    customFields: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    // Automated 24-hour WhatsApp reminder tracking
    reminderStatus: {
      type: String,
      enum: ['pending', 'sending', 'sent', 'failed'],
      default: 'pending',
      index: true,
    },
    reminderSent: {
      type: Boolean,
      default: false,
      index: true,
    },
    reminderSentAt: {
      type: Date,
      default: null,
    },
    reminderAttempts: {
      type: Number,
      default: 0,
    },
    reminderLastError: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Candidate', candidateSchema);
module.exports.ROLES = ROLES;
module.exports.DIVISION_EXTRA_ROLES = DIVISION_EXTRA_ROLES;
