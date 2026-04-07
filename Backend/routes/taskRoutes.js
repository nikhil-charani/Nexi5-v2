const express = require("express");
const router = express.Router();
const { verifyToken } = require("../middleware/auth");
const { getTasks, createTask, updateTaskStatus, deleteTask } = require("../controllers/taskcontroller");

/**
 * All Task routes are protected by role-based filtering logic inside the controller.
 */

// GET all relevant tasks
router.get("/", verifyToken, getTasks);

// POST create a new task
router.post("/", verifyToken, createTask);

// PATCH update task status
router.patch("/:id/status", verifyToken, updateTaskStatus);

// DELETE a task
router.delete("/:id", verifyToken, deleteTask);

module.exports = router;
