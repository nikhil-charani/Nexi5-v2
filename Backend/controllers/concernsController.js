const { db } = require("../config/firebase");

/**
 * POST /api/concerns
 * Create a new concern with STRICT role-based routing
 */
const createConcern = async (req, res, next) => {
    try {
        const { title, description, category, priority, anonymous, againstHr } = req.body;
        const user = req.user;
        const uid = user.uid;

        if (!title || !description) {
            return res.status(400).json({ success: false, error: "Title and description are required" });
        }

        // Normalize role to lowercase for strict comparison
        const role = (user.role || "").toLowerCase().trim();

        // Convert againstHr to explicit boolean
        const isAgainstHr = againstHr === true || againstHr === "true";

        // STRICT ROUTING LOGIC — DO NOT MODIFY
        let targetRole;
        if (role === "admin") {
            targetRole = "HR";
        } else if (role === "hr") {
            targetRole = "ADMIN";
        } else if (role === "employee" || role === "manager") {
            targetRole = isAgainstHr ? "ADMIN" : "HR";
        } else {
            targetRole = "HR"; // Default to HR for any other role
        }

        console.log(`[CONCERN_CREATE] By:${uid} Role:${role} AgainstHR:${isAgainstHr} => Target:${targetRole}`);

        const concernData = {
            title,
            description,
            category: category || "Other",
            priority: priority || "Medium",
            status: "Open",
            anonymous: Boolean(anonymous),
            againstHr: isAgainstHr,
            submittedBy: anonymous ? "Anonymous" : (user.name || "Employee"),
            submittedById: uid,
            submitterRole: role,
            targetRole: targetRole, // Explicitly saved in uppercase
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            isCancelled: false
        };

        const docRef = await db.collection("concerns").add(concernData);

        return res.status(201).json({
            success: true,
            message: "Concern created successfully",
            data: { id: docRef.id, ...concernData }
        });
    } catch (error) {
        console.error("[createConcern] Error:", error);
        return res.status(500).json({ success: false, error: "Error creating concern" });
    }
};

/**
 * GET /api/concerns
 * Fetch concerns with STRICT server-side RBAC — NO DATA LEAKS
 */
const getConcerns = async (req, res, next) => {
    try {
        const user = req.user;
        const role = (user.role || "").toLowerCase().trim();
        const uid = user.uid;

        const snapshot = await db.collection("concerns").get();
        const allConcerns = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        let filtered = [];

        console.log(`[CONCERN_GET] User:${uid} Role:${role}`);

        if (role === "admin") {
            // ADMIN ONLY sees concerns targeted at ADMIN
            // This is strictly exclusive — creators do NOT see their own non-admin concerns here.
            filtered = allConcerns.filter(c => {
                const target = (c.targetRole || "").toUpperCase().trim();
                return target === "ADMIN";
            });
        } else if (role === "hr") {
            // HR ONLY sees concerns targeted at HR
            filtered = allConcerns.filter(c => {
                const target = (c.targetRole || "").toUpperCase().trim();
                return target === "HR";
            });
        } else {
            // REGULAR EMPLOYEES/MANAGERS only see their OWN submissions
            filtered = allConcerns.filter(c => c.submittedById === uid);
        }

        // Sort newest first
        filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        console.log(`[CONCERN_GET_DONE] Returning ${filtered.length} concerns to ${role}`);

        return res.status(200).json({ success: true, data: filtered });
    } catch (error) {
        console.error("[getConcerns] Error:", error);
        return res.status(500).json({ success: false, error: "Error fetching concerns" });
    }
};

/**
 * PUT /api/concerns/:id/status
 * Update concern status — HR/Admin only
 */
const updateConcernStatus = async (req, res, next) => {
    try {
        const role = (req.user.role || "").toLowerCase().trim();
        const { id } = req.params;
        const { status } = req.body;

        if (role !== "admin" && role !== "hr") {
            return res.status(403).json({ success: false, error: "Forbidden. Only HR or Admin can update status." });
        }

        const validStatuses = ["Open", "In Progress", "Resolved"];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ success: false, error: "Invalid status value" });
        }

        const concernRef = db.collection("concerns").doc(id);
        const doc = await concernRef.get();

        if (!doc.exists) {
            return res.status(404).json({ success: false, error: "Concern not found" });
        }

        await concernRef.update({ status, updatedAt: new Date().toISOString() });

        return res.json({ success: true, message: `Status updated to ${status}` });
    } catch (error) {
        console.error("[updateConcernStatus] Error:", error);
        return res.status(500).json({ success: false, error: "Error updating status" });
    }
};

/**
 * PUT /api/concerns/:id/cancel
 * Hard delete — creator only
 */
const cancelConcern = async (req, res, next) => {
    try {
        const { uid } = req.user;
        const { id } = req.params;

        const concernRef = db.collection("concerns").doc(id);
        const doc = await concernRef.get();

        if (!doc.exists) {
            return res.status(404).json({ success: false, error: "Concern not found" });
        }

        if (doc.data().submittedById !== uid) {
            return res.status(403).json({ success: false, error: "Unauthorized. Only the original creator can cancel this concern." });
        }

        await concernRef.delete();

        return res.json({ success: true, message: "Concern permanently deleted" });
    } catch (error) {
        console.error("[cancelConcern] Error:", error);
        return res.status(500).json({ success: false, error: "Error cancelling concern" });
    }
};

module.exports = { createConcern, getConcerns, updateConcernStatus, cancelConcern };
