const express = require('express');
const router = express.Router();
const eventController = require('../controllers/eventController');
const authMiddleware = require('../middleware/authMiddleware');

// Public route to fetch an event and its registration form
router.get('/public/:slugOrId', eventController.getPublicEvent);

// Protected Admin routes
router.get('/', authMiddleware, eventController.getAllEvents);
router.post('/', authMiddleware, eventController.createEvent);
router.put('/:id', authMiddleware, eventController.updateEvent);
router.delete('/:id', authMiddleware, eventController.deleteEvent);

module.exports = router;
