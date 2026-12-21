const mongoose = require('mongoose');

const DEFAULT_ROLES = [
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

const DEFAULT_FORM_DESIGN = {
  mode: 'standard', // 'standard' | 'visual'
  background: {
    type: 'solid', // 'solid' | 'gradient' | 'image'
    color: '#F8FAF9',
    gradient: 'linear-gradient(135deg, #F8FAF9 0%, #ECFDF5 100%)',
    imageUrl: '',
    imageSize: 'cover',
    imageRepeat: 'no-repeat',
    overlayOpacity: 0,
  },
  cardStyle: {
    maxWidth: 720,
    padding: 28,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderColor: '#D1FAE5',
    labelColor: '#374151',
    inputBg: '#F9FAFB',
    buttonBg: '#065F46',
    buttonText: '#FFFFFF',
    submitLabel: 'Complete Registration & Get Ticket',
  },
  elements: [],
};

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

const visualElementSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    kind: { type: String, required: true, enum: ['image', 'text', 'divider'] },
    placement: { type: String, default: 'flow', enum: ['flow', 'canvas'] },
    side: { type: String, default: 'center', enum: ['left', 'center', 'right', 'top', 'bottom', 'custom'] },
    x: { type: Number, default: 50 },
    y: { type: Number, default: 12 },
    width: { type: Number, default: 220 },
    height: { type: Number, default: 0 },
    zIndex: { type: Number, default: 10 },
    padding: { type: Number, default: 8 },
    opacity: { type: Number, default: 1 },
    // Image fields
    imageUrl: { type: String, default: '' },
    objectFit: { type: String, default: 'contain', enum: ['contain', 'cover'] },
    // Text fields
    text: { type: String, default: '' },
    variant: { type: String, default: 'heading', enum: ['heading', 'subheading', 'body', 'note'] },
    fontSize: { type: Number, default: 24 },
    fontWeight: { type: String, default: '700' },
    color: { type: String, default: '#111827' },
    align: { type: String, default: 'center', enum: ['left', 'center', 'right'] },
    // Divider fields
    thickness: { type: Number, default: 2 },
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
    design: {
      mode: { type: String, default: 'standard', enum: ['standard', 'visual'] },
      background: {
        type: { type: String, default: 'solid', enum: ['solid', 'gradient', 'image'] },
        color: { type: String, default: '#F8FAF9' },
        gradient: { type: String, default: 'linear-gradient(135deg, #F8FAF9 0%, #ECFDF5 100%)' },
        imageUrl: { type: String, default: '' },
        imageSize: { type: String, default: 'cover', enum: ['cover', 'contain', 'auto'] },
        imageRepeat: { type: String, default: 'no-repeat', enum: ['no-repeat', 'repeat'] },
        overlayOpacity: { type: Number, default: 0 },
      },
      cardStyle: {
        maxWidth: { type: Number, default: 720 },
        padding: { type: Number, default: 28 },
        borderRadius: { type: Number, default: 24 },
        backgroundColor: { type: String, default: '#FFFFFF' },
        borderColor: { type: String, default: '#D1FAE5' },
        labelColor: { type: String, default: '#374151' },
        inputBg: { type: String, default: '#F9FAFB' },
        buttonBg: { type: String, default: '#065F46' },
        buttonText: { type: String, default: '#FFFFFF' },
        submitLabel: { type: String, default: 'Complete Registration & Get Ticket' },
      },
      elements: {
        type: [visualElementSchema],
        default: [],
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('FormConfig', formConfigSchema);
module.exports.DEFAULT_FORM_FIELDS = DEFAULT_FORM_FIELDS;
module.exports.DEFAULT_FORM_DESIGN = DEFAULT_FORM_DESIGN;
module.exports.DEFAULT_ROLES = DEFAULT_ROLES;
