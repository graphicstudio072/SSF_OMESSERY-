const mongoose = require('mongoose');

const DEFAULT_ROLES = [
  'President',
  'General Secretary',
  'Executive Secretary',
  'QD',
  'GD',
  "Let's Smile",
  'Wefi',
  'Smart Core',
  'Public Relation',
  'Secretariat Member',
];

const DEFAULT_FORM_FIELDS = [
  {
    id: 'name',
    label: 'Full Name',
    type: 'text',
    placeholder: 'e.g. Mohammed Fayis',
    required: true,
    enabled: true,
    options: [],
    isSystem: true,
  },
  {
    id: 'phone',
    label: 'Mobile Number',
    type: 'phone',
    placeholder: '10-digit mobile number',
    required: true,
    enabled: true,
    options: [],
    isSystem: true,
  },
  {
    id: 'unit',
    label: 'SECTOR',
    type: 'sector',
    placeholder: 'Select your SECTOR',
    required: true,
    enabled: true,
    options: [],
    isSystem: true,
  },
  {
    id: 'role',
    label: 'Role',
    type: 'select',
    placeholder: '— Select Your Role —',
    required: true,
    enabled: true,
    options: DEFAULT_ROLES,
    isSystem: true,
  },
];

const formFieldSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    type: {
      type: String,
      required: true,
      enum: [
        'text',
        'number',
        'email',
        'phone',
        'select',
        'radio',
        'checkbox',
        'date',
        'textarea',
        'sector',
      ],
    },
    placeholder: { type: String, default: '', trim: true },
    required: { type: Boolean, default: false },
    enabled: { type: Boolean, default: true },
    options: { type: [String], default: [] },
    isSystem: { type: Boolean, default: false },
  },
  { _id: false }
);

const formConfigSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      default: 'Default Registration Form',
    },
    isDefault: {
      type: Boolean,
      default: false,
      index: true,
    },
    fields: {
      type: [formFieldSchema],
      default: DEFAULT_FORM_FIELDS,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('FormConfig', formConfigSchema);
module.exports.DEFAULT_FORM_FIELDS = DEFAULT_FORM_FIELDS;
module.exports.DEFAULT_ROLES = DEFAULT_ROLES;
