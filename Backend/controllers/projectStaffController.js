const { db } = require("../config/firebase");

/**
 * GET /api/company-projects/unassigned/:projectId
 * Fetch employees who are NOT yet assigned to the specific project.
 */
const getUnassignedEmployees = async (req, res, next) => {
    try {
        const { projectId } = req.params;

        // 1. Fetch the project to see current assignments
        const projectRef = db.collection("company_projects").doc(projectId);
        const projectSnap = await projectRef.get();

        if (!projectSnap.exists) {
            return res.status(404).json({ success: false, error: "Project not found" });
        }

        const projectData = projectSnap.data();
        const assignedIds = (projectData.modules || []).map(m => m.assignedToId);

        // 2. Fetch all employees
        const employeesSnap = await db.collection("employees").get();

        const allEmployees = employeesSnap.docs
            .map(doc => ({ uid: doc.id, ...doc.data() }))
            .filter(emp => emp.isDeleted !== true) // Include if isDeleted is false OR missing
            .map(emp => {
                const empData = emp.employeeData || emp;
                return {
                    uid: emp.uid,
                    name: empData.name || `${empData.firstName || ""} ${empData.lastName || ""}`.trim(),
                    employeeId: empData.employeeId || "N/A",
                    department: empData.department || "General",
                    designation: empData.designation || "Staff",
                    employeeType: empData.employeeType || "Full-time",
                    status: empData.status || "Active"
                };
            });

        // 3. Filter out assigned employees (both in the current project AND by their global 'Assigned' status)
        const unassigned = allEmployees.filter(emp => !assignedIds.includes(emp.uid) && emp.status !== "Assigned");

        return res.json({
            success: true,
            count: unassigned.length,
            data: unassigned
        });
    } catch (error) {
        next(error);
    }
};

/**
 * PUT /api/company-projects/assign-bulk/:projectId
 * Batch assign multiple employees to a project.
 */
const assignBulk = async (req, res, next) => {
    try {
        const { projectId } = req.params;
        const { employees } = req.body; // Expecting array of { uid, name, department, designation }

        if (!employees || !Array.isArray(employees) || employees.length === 0) {
            return res.status(400).json({ success: false, error: "No employees provided for assignment." });
        }

        const projectRef = db.collection("company_projects").doc(projectId);
        
        await db.runTransaction(async (transaction) => {
            const projectSnap = await transaction.get(projectRef);
            if (!projectSnap.exists) {
                throw new Error("PROJECT_NOT_FOUND");
            }

            const projectData = projectSnap.data();
            const existingModules = projectData.modules || [];

            // Prevent duplicate assignments in the same batch or against existing
            const existingIds = new Set(existingModules.map(m => m.assignedToId));
            
            const newAssignments = employees
                .filter(emp => !existingIds.has(emp.uid))
                .map(emp => ({
                    id: `M-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                    name: "Assigned via Manager",
                    assignedTo: emp.name,
                    assignedToId: emp.uid,
                    employeeId: emp.employeeId || "N/A", // Added Employee ID
                    department: emp.department || "General",
                    designation: emp.designation || "Staff",
                    dueDate: null,
                    progress: 0,
                    status: "Planning",
                    createdAt: new Date().toISOString()
                }));

            if (newAssignments.length === 0) {
                throw new Error("ALL_EMPLOYEES_ALREADY_ASSIGNED");
            }

            transaction.update(projectRef, {
                modules: [...existingModules, ...newAssignments],
                updatedAt: new Date().toISOString()
            });

            // Update each assigned employee record to 'Assigned' status
            newAssignments.forEach(asm => {
                const empRef = db.collection("employees").doc(asm.assignedToId);
                transaction.update(empRef, { "employeeData.status": "Assigned", updatedAt: new Date().toISOString() });
            });

            req.newAssignmentsCount = newAssignments.length;
        });

        const io = req.app.get("io");
        if (io) {
            io.emit("project_updated", { id: projectId });
        }

        return res.json({
            success: true,
            message: `Successfully assigned ${req.newAssignmentsCount} staff member(s).`,
        });
    } catch (error) {
        if (error.message === "PROJECT_NOT_FOUND") {
            return res.status(404).json({ success: false, error: "Project not found" });
        }
        if (error.message === "ALL_EMPLOYEES_ALREADY_ASSIGNED") {
            return res.status(400).json({ success: false, error: "All selected employees are already assigned to this project." });
        }
        next(error);
    }
};

/**
 * PUT /api/company-projects/remove-assignment/:projectId/:assignmentId
 * Remove a specific staff assignment (module) from a project.
 */
const removeAssignment = async (req, res, next) => {
    try {
        const { projectId, assignmentId } = req.params;
        const projectRef = db.collection("company_projects").doc(projectId);

        await db.runTransaction(async (transaction) => {
            const projectSnap = await transaction.get(projectRef);
            if (!projectSnap.exists) {
                throw new Error("PROJECT_NOT_FOUND");
            }

            const projectData = projectSnap.data();
            const existingModules = projectData.modules || [];

            // Filter out the specific assignment
            const updatedModules = existingModules.filter(m => m.id !== assignmentId);

            if (existingModules.length === updatedModules.length) {
                throw new Error("ASSIGNMENT_NOT_FOUND");
            }

            transaction.update(projectRef, {
                modules: updatedModules,
                updatedAt: new Date().toISOString()
            });

            // Identify the employee being removed and reset their status
            const removedModule = existingModules.find(m => m.id === assignmentId);
            if (removedModule && removedModule.assignedToId) {
                const empRef = db.collection("employees").doc(removedModule.assignedToId);
                transaction.update(empRef, { "employeeData.status": "Unassigned", updatedAt: new Date().toISOString() });
            }
        });

        const io = req.app.get("io");
        if (io) {
            io.emit("project_updated", { id: projectId });
        }

        return res.json({
            success: true,
            message: "Staff member removed from project successfully.",
        });
    } catch (error) {
        if (error.message === "PROJECT_NOT_FOUND") {
            return res.status(404).json({ success: false, error: "Project not found" });
        }
        if (error.message === "ASSIGNMENT_NOT_FOUND") {
            return res.status(404).json({ success: false, error: "Assignment not found in this project." });
        }
        next(error);
    }
};

module.exports = {
    getUnassignedEmployees,
    assignBulk,
    removeAssignment
};
