const express = require("express");
const router = express.Router();
const { verifyToken } = require("../middleware/auth");
const { 
    createConcern, 
    getConcerns, 
    updateConcernStatus, 
    cancelConcern 
} = require("../controllers/concernsController");

// Create a new concern
router.post("/", verifyToken, createConcern);

// Get filtered concerns for current user/role
router.get("/", verifyToken, getConcerns);

// Update status (HR/Admin only)
router.put("/:id/status", verifyToken, updateConcernStatus);

// Cancel concern (Creator only - Hard Delete)
router.put("/:id/cancel", verifyToken, cancelConcern);

module.exports = router;
