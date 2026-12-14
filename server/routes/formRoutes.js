const express = require('express');
const router = express.Router();
const formController = require('../controllers/formController');
const authMiddleware = require('../middleware/authMiddleware');

// Public route to fetch active registration form schema
router.get('/active', formController.getActiveForm);

// Protected Admin routes
router.get('/', authMiddleware, formController.getAllForms);
router.post('/', authMiddleware, formController.createForm);
router.put('/:id', authMiddleware, formController.updateForm);
router.delete('/:id', authMiddleware, formController.deleteForm);

module.exports = router;
