const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth');
const {
  submitConcern,
  getMyConcerns,
  getInboxConcerns,
  getAdminInboxConcerns,
  updateConcernStatus,
  cancelConcern,
  getStats
} = require('../controllers/concernsController');

// All routes protected with verifyToken
router.post('/submit', verifyToken, submitConcern);
router.get('/my-concerns', verifyToken, getMyConcerns);
router.get('/inbox', verifyToken, getInboxConcerns);
router.get('/admin-inbox', verifyToken, getAdminInboxConcerns);
router.put('/:id/update-status', verifyToken, updateConcernStatus);
router.delete('/:id/cancel', verifyToken, cancelConcern);
router.get('/stats', verifyToken, getStats);

module.exports = router;
