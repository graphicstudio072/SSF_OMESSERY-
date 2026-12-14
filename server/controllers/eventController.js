const mongoose = require('mongoose');
const Event = require('../models/Event');
const Candidate = require('../models/Candidate');
const FormConfig = require('../models/FormConfig');
const { ensureDefaultForm } = require('./formController');

const slugify = (text) => {
  const base = String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  return base || 'event';
};

// Public: Fetch event details + its assigned or default form config
exports.getPublicEvent = async (req, res) => {
  try {
    const { slugOrId } = req.params;
    const query = mongoose.Types.ObjectId.isValid(slugOrId)
      ? { $or: [{ _id: slugOrId }, { slug: slugOrId.toLowerCase() }] }
      : { slug: slugOrId.toLowerCase() };

    const event = await Event.findOne(query);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found. Please check the registration link.',
      });
    }

    if (!event.active) {
      return res.status(403).json({
        success: false,
        inactive: true,
        event: { _id: event._id, title: event.title, slug: event.slug, active: false },
        message: 'Registration for this event is currently closed.',
      });
    }

    let form = null;
    if (event.formId) {
      form = await FormConfig.findById(event.formId);
    }
    if (!form) {
      form = await ensureDefaultForm();
    }

    return res.status(200).json({
      success: true,
      event,
      form,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to load event details',
      error: error.message,
    });
  }
};

// Admin: List all events with registration counts
exports.getAllEvents = async (req, res) => {
  try {
    const events = await Event.find().sort({ createdAt: -1 }).lean();
    const counts = await Candidate.aggregate([
      { $match: { eventId: { $ne: null } } },
      {
        $group: {
          _id: '$eventId',
          total: { $sum: 1 },
          attended: { $sum: { $cond: ['$attended', 1, 0] } },
        },
      },
    ]);

    const countMap = new Map(counts.map((c) => [String(c._id), c]));
    const enriched = events.map((ev) => {
      const stat = countMap.get(String(ev._id)) || { total: 0, attended: 0 };
      return {
        ...ev,
        registrationsCount: stat.total,
        attendedCount: stat.attended,
      };
    });

    return res.status(200).json({ success: true, events: enriched });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch events',
      error: error.message,
    });
  }
};

// Admin: Create event with unique slug
exports.createEvent = async (req, res) => {
  try {
    const { title, description, eventDate, eventTime, venue, active, formId, slug: customSlug } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Event title is required' });
    }

    let baseSlug = slugify(customSlug || title);
    let uniqueSlug = baseSlug;
    let counter = 1;
    while (await Event.findOne({ slug: uniqueSlug })) {
      uniqueSlug = `${baseSlug}-${counter}`;
      counter += 1;
    }

    const event = new Event({
      title: title.trim(),
      slug: uniqueSlug,
      description: (description || '').trim(),
      eventDate: (eventDate || '').trim(),
      eventTime: (eventTime || '').trim(),
      venue: (venue || '').trim(),
      active: active !== undefined ? Boolean(active) : true,
      formId: formId && mongoose.Types.ObjectId.isValid(formId) ? formId : null,
    });

    await event.save();

    return res.status(201).json({
      success: true,
      message: `Event "${event.title}" created successfully!`,
      event,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to create event',
      error: error.message,
    });
  }
};

// Admin: Update event
exports.updateEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, eventDate, eventTime, venue, active, formId } = req.body;

    const event = await Event.findById(id);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    if (title !== undefined && title.trim()) event.title = title.trim();
    if (description !== undefined) event.description = description.trim();
    if (eventDate !== undefined) event.eventDate = eventDate.trim();
    if (eventTime !== undefined) event.eventTime = eventTime.trim();
    if (venue !== undefined) event.venue = venue.trim();
    if (active !== undefined) event.active = Boolean(active);
    if (formId !== undefined) {
      event.formId = formId && mongoose.Types.ObjectId.isValid(formId) ? formId : null;
    }

    await event.save();

    return res.status(200).json({
      success: true,
      message: 'Event updated successfully!',
      event,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update event',
      error: error.message,
    });
  }
};

// Admin: Delete event
exports.deleteEvent = async (req, res) => {
  try {
    const { id } = req.params;
    const event = await Event.findByIdAndDelete(id);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    return res.status(200).json({
      success: true,
      message: `Event "${event.title}" deleted.`,
      deletedId: id,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to delete event',
      error: error.message,
    });
  }
};
