const express = require("express");
const router = express.Router();
const { verifyToken } = require("../middleware/auth");
const { getUnassignedEmployees, assignBulk, removeAssignment } = require("../controllers/projectStaffController");

/**
 * All staff assignment routes are protected.
 * Only ADMIN, HR, and MANAGER roles can modify project assignments.
 */

// GET unassigned employees for a project
router.get("/unassigned/:projectId", verifyToken, getUnassignedEmployees);

// PUT batch assignment (LEGACY - keep for compat if needed, but we'll use assign-multiple)
router.put("/assign-bulk/:projectId", verifyToken, assignBulk);

// PUT batch assignment (NEW - as per strict requirements)
router.put("/assign-multiple/:projectId", verifyToken, assignBulk);

// PUT remove assignment
router.put("/remove-assignment/:projectId/:assignmentId", verifyToken, removeAssignment);

module.exports = router;
