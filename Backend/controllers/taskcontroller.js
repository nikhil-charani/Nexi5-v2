const { db } = require("../config/firebase");

/**
 * GET /api/tasks
 * Fetch tasks based on user role.
 */
const getTasks = async (req, res, next) => {
    try {
        const { uid, role } = req.user;
        let query = db.collection("tasks");

        // Role-based filtering
        // Admin, HR, and Manager can see ALL tasks for now to maintain team visibility.
        // Employees can only see tasks assigned to them.
        if (String(role || "").toUpperCase() === "EMPLOYEE") {
            query = query.where("assignedToId", "==", uid);
        }

        // Fetch without orderBy to avoid composite index requirements
        const snapshot = await query.get();
        let tasks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        // Sort in memory instead
        tasks.sort((a, b) => {
            const dateA = new Date(a.createdAt || 0);
            const dateB = new Date(b.createdAt || 0);
            return dateB - dateA;
        });

        return res.json({ success: true, tasks });
    } catch (error) {
        next(error);
    }
};

/**
 * POST /api/tasks
 * Create a new task.
 */
const createTask = async (req, res, next) => {
    try {
        const { title, description, assignedTo, assignedToId, employeeId, priority, dueDate } = req.body;
        const { uid: creatorId } = req.user;

        if (!title || !assignedToId || !dueDate) {
            return res.status(400).json({ success: false, error: "Title, Assignee, and Due Date are required." });
        }

        const taskData = {
            title,
            description: description || "",
            assignedTo: assignedTo || "Unknown",
            assignedToId,
            employeeId: employeeId || "",
            priority: priority || "Medium",
            dueDate,
            status: "Pending",
            creatorId,
            createdAt: new Date().toISOString()
        };

        const docRef = await db.collection("tasks").add(taskData);
        
        // Real-time update (if socket is enabled)
        const io = req.app.get("io");
        if (io) io.emit("task_created", { id: docRef.id, ...taskData });

        return res.status(201).json({ success: true, message: "Task created successfully", taskId: docRef.id });
    } catch (error) {
        next(error);
    }
};

/**
 * PATCH /api/tasks/:id/status
 * Update only the status of a task.
 */
const updateTaskStatus = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        if (!status) return res.status(400).json({ success: false, error: "Status is required." });

        await db.collection("tasks").doc(id).update({
            status,
            updatedAt: new Date().toISOString()
        });

        // Real-time update
        const io = req.app.get("io");
        if (io) io.emit("task_updated", { id, status });

        return res.json({ success: true, message: "Task status updated successfully" });
    } catch (error) {
        next(error);
    }
};

/**
 * DELETE /api/tasks/:id
 * Delete a task.
 */
const deleteTask = async (req, res, next) => {
    try {
        const { id } = req.params;
        
        await db.collection("tasks").doc(id).delete();

        // Real-time update
        const io = req.app.get("io");
        if (io) io.emit("task_deleted", { id });

        return res.json({ success: true, message: "Task deleted successfully" });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getTasks,
    createTask,
    updateTaskStatus,
    deleteTask
};
