const mongoose = require('mongoose');

const settingSchema = new mongoose.Schema(
  {
    eventName: {
      type: String,
      default: 'SSF OMESSERY DIVISION SAHITYOTSAV & REPRESENTATIVE MEET 2026',
      trim: true,
    },
    eventSubtitle: {
      type: String,
      default: 'Sunni Students Federation - Omessery Division',
      trim: true,
    },
    eventTheme: {
      type: String,
      default: 'Moral Revolution for Social Reformation',
      trim: true,
    },
    eventDate: {
      type: String,
      default: 'Sunday, 15 December 2026',
      trim: true,
    },
    eventTime: {
      type: String,
      default: '09:00 AM - 05:00 PM',
      trim: true,
    },
    countdownTarget: {
      type: String,
      default: '',
      trim: true,
    },
    closeOnCountdownExpire: {
      type: Boolean,
      default: false,
    },
    posterShuffleInterval: {
      type: Number,
      default: 4,
      min: 2,
      max: 30,
    },
    venue: {
      type: String,
      default: 'Omessery, Kozhikode',
      trim: true,
    },
    sectorName: {
      type: String,
      default: 'SSF OMESSERY DIVISION',
      trim: true,
    },
    logoUrl: {
      type: String,
      default: '',
    },
    logoScale: {
      type: Number,
      default: 1,
      min: 1,
      max: 1.8,
    },
    posterUrl: {
      type: String,
      default: '',
    },
    posters: {
      type: [
        {
          id: { type: String, required: true },
          url: { type: String, required: true },
          caption: { type: String, default: '', trim: true },
          active: { type: Boolean, default: true },
          order: { type: Number, default: 0 },
        },
      ],
      default: [],
    },
    theme: {
      type: String,
      default: 'dark',
      enum: ['white-green', 'emerald', 'forest', 'teal', 'dark', 'purple'],
    },
    headingColor: {
      type: String,
      default: '#111827',
      trim: true,
    },
    heroHeadingImageUrl: {
      type: String,
      default: '',
    },
    heroHeadingConfig: {
      maxWidth: { type: Number, default: 85 },
      verticalPadding: { type: Number, default: 8 },
      align: { type: String, default: 'center', enum: ['left', 'center', 'right'] },
      blendMode: {
        type: String,
        default: 'light-glow',
        enum: ['original', 'crisp-white', 'light-glow', 'subtle-shadow'],
      },
    },
    divisionTitleImageUrl: {
      type: String,
      default: '',
    },
    divisionTitleScale: {
      type: Number,
      default: 100,
    },
    ticketTemplateUrl: {
      type: String,
      default: '',
    },
    ticketTemplateConfig: {
      qr: {
        enabled: { type: Boolean, default: true },
        x: { type: Number, default: 74 },
        y: { type: Number, default: 58 },
        size: { type: Number, default: 22 }, // width % of template
      },
      name: {
        enabled: { type: Boolean, default: true },
        x: { type: Number, default: 8 },
        y: { type: Number, default: 42 },
        fontSize: { type: Number, default: 28 },
        color: { type: String, default: '#111827' },
        align: { type: String, default: 'left', enum: ['left', 'center', 'right'] },
        fontWeight: { type: String, default: '700' },
      },
      ticketId: {
        enabled: { type: Boolean, default: true },
        x: { type: Number, default: 8 },
        y: { type: Number, default: 54 },
        fontSize: { type: Number, default: 20 },
        color: { type: String, default: '#0F5132' },
        align: { type: String, default: 'left', enum: ['left', 'center', 'right'] },
        fontWeight: { type: String, default: '700' },
      },
      unit: {
        enabled: { type: Boolean, default: true },
        x: { type: Number, default: 8 },
        y: { type: Number, default: 65 },
        fontSize: { type: Number, default: 20 },
        color: { type: String, default: '#374151' },
        align: { type: String, default: 'left', enum: ['left', 'center', 'right'] },
        fontWeight: { type: String, default: '600' },
      },
      photo: {
        enabled: { type: Boolean, default: true },
        x: { type: Number, default: 74 },
        y: { type: Number, default: 26 },
        width: { type: Number, default: 20 },
        height: { type: Number, default: 24 },
        shape: { type: String, default: 'rounded', enum: ['square', 'rounded', 'circle'] },
        borderWidth: { type: Number, default: 2 },
        borderColor: { type: String, default: '#FFFFFF' },
      },
    },
    badgeTemplateUrl: {
      type: String,
      default: '',
    },
    badgeTemplatePdfUrl: {
      type: String,
      default: '',
    },
    badgeTemplateType: {
      type: String,
      enum: ['image', 'pdf'],
      default: 'image',
    },
    badgeTemplatePdfPage: {
      type: Number,
      default: 1,
      min: 1,
    },
    badgeTemplatePdfPageCount: {
      type: Number,
      default: 1,
      min: 1,
    },
    badgeTemplateMeta: {
      originalBytes: { type: Number, default: 0 },
      mimeType: { type: String, default: '' },
      fileName: { type: String, default: '' },
    },
    badgeTemplateConfig: {
      photo: {
        enabled: { type: Boolean, default: true },
        x: { type: Number, default: 50 },
        y: { type: Number, default: 32 },
        width: { type: Number, default: 34 },
        height: { type: Number, default: 28 },
        shape: { type: String, default: 'circle', enum: ['square', 'rounded', 'circle'] },
        borderWidth: { type: Number, default: 3 },
        borderColor: { type: String, default: '#FFFFFF' },
      },
      name: {
        enabled: { type: Boolean, default: true },
        x: { type: Number, default: 50 },
        y: { type: Number, default: 62 },
        fontSize: { type: Number, default: 30 },
        color: { type: String, default: '#111827' },
        align: { type: String, default: 'center', enum: ['left', 'center', 'right'] },
        fontWeight: { type: String, default: '800' },
      },
      unit: {
        enabled: { type: Boolean, default: true },
        x: { type: Number, default: 50 },
        y: { type: Number, default: 73 },
        fontSize: { type: Number, default: 20 },
        color: { type: String, default: '#0F5132' },
        align: { type: String, default: 'center', enum: ['left', 'center', 'right'] },
        fontWeight: { type: String, default: '700' },
      },
      sector: {
        enabled: { type: Boolean, default: true },
        x: { type: Number, default: 50 },
        y: { type: Number, default: 82 },
        fontSize: { type: Number, default: 18 },
        color: { type: String, default: '#374151' },
        align: { type: String, default: 'center', enum: ['left', 'center', 'right'] },
        fontWeight: { type: String, default: '600' },
      },
      role: {
        enabled: { type: Boolean, default: true },
        x: { type: Number, default: 50 },
        y: { type: Number, default: 90 },
        fontSize: { type: Number, default: 16 },
        color: { type: String, default: '#0F5132' },
        align: { type: String, default: 'center', enum: ['left', 'center', 'right'] },
        fontWeight: { type: String, default: '700' },
      },
    },
    adminPin: {
      type: String,
      default: '7860',
    },
    contactPhone: {
      type: String,
      default: '+91 97400 00000',
    },
    contactEmail: {
      type: String,
      default: 'ssfomesserydivision@gmail.com',
    },
    whatsappReminderConfig: {
      template: {
        type: String,
        default:
          'Hello {name}, this is a reminder that {eventName} is tomorrow. Your registration is confirmed. Ticket ID: {ticketId}, Time: {time}, Venue: {venue}.',
      },
      includeTicketId: {
        type: Boolean,
        default: true,
      },
      attachTicket: {
        type: Boolean,
        default: false,
      },
      enabledVariables: {
        type: [String],
        default: ['name', 'eventName', 'time', 'venue', 'ticketId', 'sector'],
      },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Setting', settingSchema);
