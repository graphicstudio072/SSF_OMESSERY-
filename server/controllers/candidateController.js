const mongoose = require('mongoose');
const Candidate = require('../models/Candidate');
const Unit = require('../models/Unit');
const Event = require('../models/Event');
const FormConfig = require('../models/FormConfig');
const { ensureDefaultForm } = require('./formController');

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

// Generate unique ticket ID format: SSF-OMY-XXXXXX
const generateTicketId = () => {
  const randomDigits = Math.floor(100000 + Math.random() * 900000);
  return `SSF-OMY-${randomDigits}`;
};

// Extract clean ticket ID from raw scan input (JSON, URL, or plain ID)
const extractTicketId = (raw) => {
  if (!raw) return '';
  const trimmed = String(raw).trim();

  // If JSON string
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed.ticketId) return String(parsed.ticketId).trim().toUpperCase();
    } catch (e) {
      // not valid JSON, continue
    }
  }

  // If URL with ticketId query param or path
  if (trimmed.includes('ticketId=')) {
    const match = trimmed.match(/ticketId=([A-Z0-9_-]+)/i);
    if (match && match[1]) return match[1].toUpperCase();
  }

  // Regex pattern for SSF-OMY-XXXXXX (also supports legacy SSF-PUT-XXXXXX)
  const patternMatch = trimmed.match(/SSF-(?:OMY|PUT)-[A-Z0-9]+/i);
  if (patternMatch) return patternMatch[0].toUpperCase();

  return trimmed.toUpperCase();
};

// Get list of roles (Public)
exports.getRoles = (req, res) => {
  return res.status(200).json({ success: true, roles: ROLES });
};

// Register a candidate (Public route - supports dynamic FormConfig & Event linkage)
exports.registerCandidate = async (req, res) => {
  try {
    const { name, phone, unit, role, eventSlug, eventId, photoUrl, customFields = {} } = req.body;

    // 1. Resolve optional Event
    let event = null;
    if (eventId || eventSlug) {
      const evQuery =
        eventId && mongoose.Types.ObjectId.isValid(eventId)
          ? { _id: eventId }
          : { slug: String(eventSlug).trim().toLowerCase() };

      event = await Event.findOne(evQuery);
      if (!event) {
        return res.status(404).json({
          success: false,
          message: 'Event not found. Please check your registration link.',
        });
      }
      if (!event.active) {
        return res.status(403).json({
          success: false,
          message: 'Registration for this event is currently closed.',
        });
      }
    }

    // 2. Resolve FormConfig (Event-specific or default active form)
    let formConfig = null;
    if (event && event.formId) {
      formConfig = await FormConfig.findById(event.formId);
    }
    if (!formConfig) {
      formConfig = await ensureDefaultForm();
    }

    const fields = formConfig?.fields || [];
    const fieldMap = new Map(fields.map((f) => [f.id, f]));

    const nameField = fieldMap.get('name');
    const phoneField = fieldMap.get('phone');
    const unitField = fieldMap.get('unit');
    const roleField = fieldMap.get('role');

    // 3. Validate enabled & required system fields
    if (!nameField || (nameField.enabled && nameField.required)) {
      if (!name || !String(name).trim()) {
        return res.status(400).json({
          success: false,
          message: `${nameField?.label || 'Full Name'} is required`,
        });
      }
    }

    const cleanedPhone = phone ? String(phone).replace(/\D/g, '') : '';
    if (phoneField && phoneField.enabled) {
      if (phoneField.required && cleanedPhone.length < 10) {
        return res.status(400).json({
          success: false,
          message: `Please enter a valid 10-digit ${phoneField.label || 'mobile number'}`,
        });
      }
      if (cleanedPhone && cleanedPhone.length < 10) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid 10-digit mobile number',
        });
      }
    }

    if (unitField && unitField.enabled && unitField.required) {
      if (!unit || !String(unit).trim()) {
        return res.status(400).json({
          success: false,
          message: `Please select your ${unitField.label || 'SECTOR'}`,
        });
      }
    }

    if (roleField && roleField.enabled && roleField.required) {
      if (!role || !String(role).trim()) {
        return res.status(400).json({
          success: false,
          message: `Please select your ${roleField.label || 'Role'}`,
        });
      }
    }

    // 4. Validate enabled & required custom fields
    const sanitizedCustomFields = {};
    for (const field of fields) {
      if (!field.enabled || field.isSystem) continue;
      const val = customFields ? customFields[field.id] : undefined;
      const isEmpty =
        val === undefined ||
        val === null ||
        (Array.isArray(val) ? val.length === 0 : String(val).trim() === '');

      if (field.required && isEmpty) {
        return res.status(400).json({
          success: false,
          message: `${field.label} is required`,
        });
      }

      if (!isEmpty) {
        if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val).trim())) {
          return res.status(400).json({
            success: false,
            message: `Please enter a valid email for ${field.label}`,
          });
        }
        sanitizedCustomFields[field.id] = Array.isArray(val) ? val : String(val).trim();
      }
    }

    // 4b. Validate MANDATORY personal photo
    if (!photoUrl || typeof photoUrl !== 'string' || !photoUrl.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please upload your photo to continue registration.',
      });
    }

    const trimmedPhoto = photoUrl.trim();
    const isDataImage = /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(trimmedPhoto);
    const isHttpUrl = /^https?:\/\//i.test(trimmedPhoto);
    if (!isDataImage && !isHttpUrl) {
      return res.status(400).json({
        success: false,
        message: 'Invalid photo format. Please upload a JPG, PNG, or WebP image.',
      });
    }
    if (trimmedPhoto.length > 3 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        message: 'Uploaded photo is too large. Please use a smaller image (max 2MB).',
      });
    }
    const sanitizedPhotoUrl = trimmedPhoto;

    // 5. Check duplicate registration by phone within the same event scope
    if (cleanedPhone) {
      const dupQuery = {
        phone: cleanedPhone,
        eventId: event ? event._id : null,
      };
      const existing = await Candidate.findOne(dupQuery);
      if (existing) {
        return res.status(200).json({
          success: true,
          alreadyRegistered: true,
          message: `Candidate already registered with mobile number ${cleanedPhone}. Here is your existing ticket.`,
          candidate: existing,
        });
      }
    }

    // 6. Generate unique ticket ID
    let ticketId = generateTicketId();
    let collision = await Candidate.findOne({ ticketId });
    while (collision) {
      ticketId = generateTicketId();
      collision = await Candidate.findOne({ ticketId });
    }

    const candidate = new Candidate({
      name: name ? String(name).trim() : 'Delegate',
      phone: cleanedPhone,
      unit: unit ? String(unit).trim() : 'General',
      role: role ? String(role).trim() : '',
      ticketId,
      attended: false,
      checkInTime: null,
      photoUrl: sanitizedPhotoUrl,
      eventId: event ? event._id : null,
      eventTitle: event ? event.title : '',
      eventSlug: event ? event.slug : '',
      customFields: sanitizedCustomFields,
    });

    await candidate.save();

    return res.status(201).json({
      success: true,
      alreadyRegistered: false,
      message: 'Registration successful! Your event ticket has been generated.',
      candidate,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to complete registration',
      error: error.message,
    });
  }
};

// Fetch candidate by Ticket ID OR Mobile Number (Public or Admin)
exports.getCandidateByTicket = async (req, res) => {
  try {
    const rawQuery = decodeURIComponent(String(req.params.ticketId || '')).trim();
    if (!rawQuery) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a Ticket ID or Mobile Number.',
      });
    }

    const cleanId = extractTicketId(rawQuery);
    let candidate = await Candidate.findOne({ ticketId: cleanId });

    // If not matched by Ticket ID, check normalized Mobile Number
    if (!candidate) {
      const digitsOnly = rawQuery.replace(/\D/g, '');
      if (digitsOnly.length >= 10) {
        const last10 = digitsOnly.slice(-10);
        candidate = await Candidate.findOne({
          $or: [
            { phone: digitsOnly },
            { phone: last10 },
            { phone: `91${last10}` },
            { phone: { $regex: `${last10}$` } },
          ],
        }).sort({ createdAt: -1 });
      }
    }

    if (!candidate) {
      return res.status(404).json({
        success: false,
        message: `No registration found matching "${rawQuery}". Please check your Ticket ID or 10-digit Mobile Number.`,
      });
    }

    return res.status(200).json({
      success: true,
      candidate,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Error fetching ticket details',
      error: error.message,
    });
  }
};

// Check-In Candidate via QR Scan or Ticket ID (Admin protected)
exports.checkInCandidate = async (req, res) => {
  try {
    const { ticketId } = req.body;

    if (!ticketId) {
      return res.status(400).json({
        success: false,
        message: 'Ticket ID is required for check-in.',
      });
    }

    const cleanId = extractTicketId(ticketId);
    const candidate = await Candidate.findOne({ ticketId: cleanId });

    if (!candidate) {
      return res.status(404).json({
        success: false,
        message: `Invalid Ticket! No candidate found matching ID: ${cleanId}`,
      });
    }

    // Check if already checked in
    if (candidate.attended) {
      const formattedDate = candidate.checkInTime
        ? new Date(candidate.checkInTime).toLocaleString('en-IN', {
            dateStyle: 'medium',
            timeStyle: 'short',
          })
        : 'Earlier';

      return res.status(200).json({
        success: false,
        alreadyAttended: true,
        candidate,
        message: `⚠️ ALREADY CHECKED IN! This ticket was previously verified on ${formattedDate}.`,
      });
    }

    // Mark check-in
    candidate.attended = true;
    candidate.checkInTime = new Date();
    await candidate.save();

    return res.status(200).json({
      success: true,
      alreadyAttended: false,
      candidate,
      message: `✅ Check-In Successful! Welcome, ${candidate.name} (${candidate.unit}).`,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to process check-in',
      error: error.message,
    });
  }
};

// Get all candidates (Admin protected with search and filtering)
exports.getAllCandidates = async (req, res) => {
  try {
    const { unit, attended, search, role, eventId } = req.query;
    const filter = {};

    if (unit && unit !== 'all') filter.unit = unit;
    if (role && role !== 'all') filter.role = role;
    if (attended !== undefined && attended !== 'all') {
      filter.attended = attended === 'true';
    }
    if (eventId === 'default') {
      filter.eventId = null;
    } else if (eventId && eventId !== 'all' && mongoose.Types.ObjectId.isValid(eventId)) {
      filter.eventId = eventId;
    }

    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { name: { $regex: q, $options: 'i' } },
        { phone: { $regex: q, $options: 'i' } },
        { ticketId: { $regex: q, $options: 'i' } },
        { role: { $regex: q, $options: 'i' } },
      ];
    }

    const candidates = await Candidate.find(filter).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: candidates.length,
      candidates,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch candidates',
      error: error.message,
    });
  }
};

// Delete a candidate permanently (Admin protected)
exports.deleteCandidate = async (req, res) => {
  try {
    const { id } = req.params;

    const candidate = await Candidate.findById(id);
    if (!candidate) {
      return res.status(404).json({ success: false, message: 'Candidate not found' });
    }

    await Candidate.findByIdAndDelete(id);

    return res.status(200).json({
      success: true,
      message: `Candidate "${candidate.name}" (${candidate.ticketId}) has been permanently deleted.`,
      deletedId: id,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to delete candidate',
      error: error.message,
    });
  }
};

// Unit-Wise Attendance Report & Stats
exports.getAttendanceStats = async (req, res) => {
  try {
    const units = await Unit.find().sort({ code: 1, name: 1 });
    const allCandidates = await Candidate.find().sort({ name: 1 });

    const totalRegistered = allCandidates.length;
    const totalAttended = allCandidates.filter((c) => c.attended).length;
    const totalPending = totalRegistered - totalAttended;
    const overallPercentage =
      totalRegistered > 0 ? ((totalAttended / totalRegistered) * 100).toFixed(1) : 0;

    // Build breakdown for each unit
    const unitStats = units.map((u) => {
      const unitCandidates = allCandidates.filter((c) => c.unit.toLowerCase() === u.name.toLowerCase());
      const attendedList = unitCandidates.filter((c) => c.attended);
      const pendingList = unitCandidates.filter((c) => !c.attended);
      const percentage =
        unitCandidates.length > 0
          ? ((attendedList.length / unitCandidates.length) * 100).toFixed(1)
          : 0;

      return {
        unitId: u._id,
        unitName: u.name,
        unitCode: u.code,
        total: unitCandidates.length,
        attendedCount: attendedList.length,
        pendingCount: pendingList.length,
        percentage,
        attendees: attendedList,
        absentees: pendingList,
      };
    });

    // Check for candidates with custom unit names not currently in units table
    const knownUnitNames = new Set(units.map((u) => u.name.toLowerCase()));
    const otherCandidates = allCandidates.filter(
      (c) => !knownUnitNames.has(c.unit.toLowerCase())
    );

    if (otherCandidates.length > 0) {
      const otherAttended = otherCandidates.filter((c) => c.attended);
      unitStats.push({
        unitId: 'other',
        unitName: 'Other / Unassigned',
        unitCode: 'OTH',
        total: otherCandidates.length,
        attendedCount: otherAttended.length,
        pendingCount: otherCandidates.length - otherAttended.length,
        percentage: ((otherAttended.length / otherCandidates.length) * 100).toFixed(1),
        attendees: otherAttended,
        absentees: otherCandidates.filter((c) => !c.attended),
      });
    }

    return res.status(200).json({
      success: true,
      stats: {
        totalRegistered,
        totalAttended,
        totalPending,
        overallPercentage,
        unitStats,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to calculate attendance statistics',
      error: error.message,
    });
  }
};

// Toggle Attendance status (Admin only helper)
exports.toggleCandidateAttendance = async (req, res) => {
  try {
    const { id } = req.params;
    const candidate = await Candidate.findById(id);

    if (!candidate) {
      return res.status(404).json({ success: false, message: 'Candidate not found' });
    }

    candidate.attended = !candidate.attended;
    candidate.checkInTime = candidate.attended ? new Date() : null;
    await candidate.save();

    return res.status(200).json({
      success: true,
      message: `Candidate attendance updated to: ${candidate.attended ? 'Attended' : 'Pending'}`,
      candidate,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update attendance status',
      error: error.message,
    });
  }
};

// Update Candidate Details (Admin protected)
exports.updateCandidate = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, phone, unit, role, photoUrl, customFields } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid candidate ID' });
    }

    const candidate = await Candidate.findById(id);
    if (!candidate) {
      return res.status(404).json({ success: false, message: 'Candidate not found' });
    }

    if (name !== undefined) {
      const trimmedName = String(name).trim();
      if (!trimmedName) {
        return res.status(400).json({ success: false, message: 'Candidate name cannot be empty' });
      }
      candidate.name = trimmedName;
    }

    if (phone !== undefined) {
      const cleanedPhone = String(phone).replace(/\D/g, '');
      if (cleanedPhone && cleanedPhone.length < 10) {
        return res.status(400).json({
          success: false,
          message: 'Please enter a valid 10-digit mobile number',
        });
      }
      candidate.phone = cleanedPhone;
    }

    if (unit !== undefined) {
      candidate.unit = String(unit).trim() || 'General';
    }

    if (role !== undefined) {
      candidate.role = String(role).trim();
    }

    if (photoUrl !== undefined) {
      const trimmedPhoto = String(photoUrl || '').trim();
      if (trimmedPhoto) {
        const isDataImage = /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(trimmedPhoto);
        const isHttpUrl = /^https?:\/\//i.test(trimmedPhoto);
        if (!isDataImage && !isHttpUrl) {
          return res.status(400).json({
            success: false,
            message: 'Invalid photo format. Please upload a JPG, PNG, or WebP image.',
          });
        }
        if (trimmedPhoto.length > 3 * 1024 * 1024) {
          return res.status(400).json({
            success: false,
            message: 'Uploaded photo is too large. Please use a smaller image (max 2MB).',
          });
        }
      }
      candidate.photoUrl = trimmedPhoto;
    }

    if (customFields !== undefined && customFields && typeof customFields === 'object' && !Array.isArray(customFields)) {
      const nextCustom = { ...(candidate.customFields || {}) };
      for (const [k, v] of Object.entries(customFields)) {
        if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')) {
          delete nextCustom[k];
        } else {
          nextCustom[k] = Array.isArray(v) ? v : String(v).trim();
        }
      }
      candidate.customFields = nextCustom;
      candidate.markModified('customFields');
    }

    await candidate.save();

    return res.status(200).json({
      success: true,
      message: 'Candidate details updated successfully.',
      candidate,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update candidate details',
      error: error.message,
    });
  }
};
