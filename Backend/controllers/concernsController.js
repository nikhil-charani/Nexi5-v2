const { db } = require('../config/firebase');

const VALID_CATEGORIES = [
  'Team Issues',
  'Harassment',
  'Policy Violation',
  'Work Environment',
  'Compensation',
  'Other'
];

const STATUS_ORDER = {
  'open': 0,
  'in_progress': 1,
  'resolved': 2
};

/**
 * Submit a new concern.
 * Auto-routes based on submitterRole and againstHr flag.
 * Uses targetRole for internal routing.
 */
const submitConcern = async (req, res, next) => {
  try {
    const { uid, role, name } = req.user;
    console.log(`[DEBUG] Submission attempt by ${uid} (${role}):`, req.body);
    
    const { 
      category, 
      title, 
      description, 
      againstHr = false, 
      isAnonymous = false 
    } = req.body;

    // 1. Validation
    if (!category || !title || !description) {
      return res.status(400).json({ success: false, error: "Category, Title, and Description are required" });
    }

    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({ success: false, error: "Invalid category" });
    }

    // 2. Auto-Routing Logic (Hardened)
    const userRole = String(role || "").toLowerCase();
    const targetRole = (againstHr || userRole.includes("hr")) ? "admin" : "hr";

    // 3. Duplicate Check via Transaction (24-hour window)
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const concernId = `CON-${Date.now()}`;
    const concernRef = db.collection('concerns').doc(concernId);

    await db.runTransaction(async (t) => {
      const duplicateQuery = db.collection('concerns')
        .where('submittedBy', '==', uid)
        .where('category', '==', category)
        .where('isDeleted', '==', false)
        .limit(5);

      const duplicateDocs = await t.get(duplicateQuery);
      
      const isDuplicate = duplicateDocs.docs.some(doc => {
        const data = doc.data();
        const createdAt = data.createdAt?.toDate ? data.createdAt.toDate() : new Date(data.createdAt);
        return createdAt >= twentyFourHoursAgo;
      });

      if (isDuplicate) {
        throw new Error("DUPLICATE_SUBMISSION");
      }

      const newConcern = {
        id: concernId,
        submittedBy: uid,
        submitterName: name || "Unknown User",
        submitterRole: role || "Employee",
        submitterDepartment: req.user.department || "General",
        category,
        title,
        description,
        againstHr,
        isAnonymous,
        targetRole, // Renamed from assignedTo
        status: "open",
        isDeleted: false,
        createdAt: new Date(),
        updatedAt: new Date(),
        resolvedAt: null,
        resolvedBy: null,
        resolutionNotes: ""
      };

      t.set(concernRef, newConcern);
      req.savedConcern = newConcern; 
    });

    const io = req.app.get("io");
    if (io) {
      io.emit('concern-created', { concern: req.savedConcern });
    }

    res.status(201).json({
      success: true,
      message: "Concern submitted successfully",
      data: req.savedConcern
    });

  } catch (error) {
    if (error.message === "DUPLICATE_SUBMISSION") {
      return res.status(400).json({ success: false, error: "You already submitted a concern in this category within the last 24 hours" });
    }
    next(error);
  }
};

/**
 * Get concerns submitted by current user.
 */
const getMyConcerns = async (req, res, next) => {
  try {
    const { uid } = req.user;
    const snapshot = await db.collection('concerns')
      .where('submittedBy', '==', uid)
      .where('isDeleted', '==', false)
      .get();

    const data = snapshot.docs
      .map(doc => ({ id: doc.id, ...doc.data() }))
      .sort((a, b) => {
        const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt);
        const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt);
        return dateB - dateA;
      });

    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

/**
 * Get inbox concerns based on user role and targetRole.
 * Hardened RBAC: Admin only sees Admin-targeted or Against-HR concerns.
 * HR only sees HR-targeted non-escalated concerns.
 * IMPORTANT: isOwner is NOT used here — that is handled by getMyConcerns.
 * The Inbox is a pure role-based view to prevent cross-department data leaks.
 */
const getInboxConcerns = async (req, res, next) => {
  try {
    if (!req.user) {
      console.error("[CRITICAL] getInboxConcerns: req.user is missing");
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }

    const userRole = String(req.user.role || "").toLowerCase().trim();
    const isAdmin = userRole === "admin" || userRole.includes("admin");
    const isHr = userRole.includes("hr");
    
    console.log(`\n--- [getInboxConcerns] START ---`);
    console.log(`User: ${req.user.email} (uid: ${req.user.uid})`);
    console.log(`Role: '${req.user.role}' -> lowered/trimmed: '${userRole}'`);
    console.log(`Flags -> isAdmin: ${isAdmin}, isHr: ${isHr}`);

    // 1. Initial Broad Query - fetch all active concerns
    const snapshot = await db.collection('concerns')
      .where('isDeleted', '==', false)
      .get();
    
    const data = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
    console.log(`Fetched ${data.length} total active concerns from DB.`);

    // 2. Strict Role-Based Filtering (NO isOwner fallback here)
    let filtered = data.filter(c => {
      // Normalize fields defensively
      const tRole = String(c.targetRole || c.assignedTo || "").toLowerCase().trim();
      const isAgainstHr = c.againstHr === true || String(c.againstHr).toLowerCase() === 'true';
      
      console.log(`  Evaluating Concern [${c.id}]: title="${c.title}" tRole="${tRole}" againstHr=${c.againstHr} (parsed=${isAgainstHr})`);

      if (isAdmin) {
        // Admin sees: concerns targeted at Admin (tRole === 'admin') OR any concern flagged Against HR
        // Admin MUST NOT see standard HR-targeted concerns (tRole === 'hr' && !isAgainstHr)
        const match = tRole === 'admin' || isAgainstHr;
        console.log(`  -> isAdmin path: match=${match}`);
        return match;
      } 
      
      if (isHr) {
        // HR ONLY sees concerns specifically targeted at HR and NOT flagged Against HR
        // HR must NOT see escalated (Against HR) concerns
        const match = tRole === 'hr' && !isAgainstHr;
        console.log(`  -> isHr path: match=${match}`);
        return match;
      }

      console.log(`  -> Neither Admin nor HR path hit. Skipping.`);
      // Employees & Managers: inbox not applicable, return empty (getMyConcerns handles their view)
      return false;
    });

    console.log(`Result: Returning ${filtered.length} concerns for Inbox.`);
    console.log(`--- [getInboxConcerns] END ---\n`);

    res.json({ success: true, data: filtered });
  } catch (error) {
    console.error(`[ERROR] getInboxConcerns failed:`, error);
    res.status(500).json({ success: false, error: "Internal Server Error", details: error.message });
  }
};

/**
 * Get Admin Inbox concerns exclusively.
 * Hardened Admin RBAC: Only admin-targeted or against-HR concerns.
 * Completely isolates Admin fetches from HR logic.
 */
const getAdminInboxConcerns = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, error: "Unauthorized" });
    }

    const userRole = String(req.user.role || "").toLowerCase().trim();
    const isAdmin = userRole === "admin" || userRole.includes("admin");

    console.log(`[DEBUG ADMIN INBOX] Evaluated user role: ${req.user.role} -> ${userRole} | isAdmin: ${isAdmin}`);

    if (!isAdmin) {
      // Soft-fail instead of a hard 403 HTTP code to prevent browser console spam.
      // This allows Frontend Perspective Swap testing to occur cleanly.
      return res.json({ success: true, data: [] });
    }

    const snapshot = await db.collection('concerns')
      .where('isDeleted', '==', false)
      .get();
    
    const data = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));

    let filtered = data.filter(c => {
      const tRole = String(c.targetRole || c.assignedTo || "").toLowerCase().trim();
      const isAgainstHr = c.againstHr === true || String(c.againstHr).toLowerCase() === 'true';
      return tRole.includes('admin') || isAgainstHr;
    });

    res.json({ success: true, data: filtered });
  } catch (error) {
    console.error(`[ERROR] getAdminInboxConcerns failed:`, error);
    res.status(500).json({ success: false, error: "Internal Server Error", details: error.message });
  }
};

/**
 * Update concern status.
 */
const updateConcernStatus = async (req, res, next) => {
  try {
    const { role, uid } = req.user;
    const { id } = req.params;
    const { status, notes } = req.body;

    const userRole = String(role || "").toLowerCase();
    if (!userRole.includes("hr") && userRole !== "admin") {
      return res.status(403).json({ success: false, error: "Unauthorized" });
    }

    const concernRef = db.collection('concerns').doc(id);
    const doc = await concernRef.get();

    if (!doc.exists) {
      return res.status(404).json({ success: false, error: "Not found" });
    }

    const currentConcern = doc.data();
    if (STATUS_ORDER[status] <= STATUS_ORDER[currentConcern.status]) {
      return res.status(400).json({ success: false, error: "Invalid status transition" });
    }

    const updateData = {
      status,
      updatedAt: new Date()
    };

    if (notes) {
      updateData.resolutionNotes = notes;
    }

    if (status === "resolved") {
      updateData.resolvedAt = new Date();
      updateData.resolvedBy = uid;
    }

    await concernRef.update(updateData);

    const io = req.app.get("io");
    if (io) {
      io.emit('concern-updated', { id, status, notes, updatedAt: updateData.updatedAt });
    }

    res.json({ success: true, message: "Status updated" });
  } catch (error) {
    next(error);
  }
};

/**
 * Soft delete by creator.
 */
const cancelConcern = async (req, res, next) => {
  try {
    const { uid } = req.user;
    const { id } = req.params;

    const concernRef = db.collection('concerns').doc(id);
    const doc = await concernRef.get();

    if (!doc.exists) return res.status(404).json({ success: false, error: "Not found" });

    const concern = doc.data();
    if (concern.submittedBy !== uid) return res.status(403).json({ success: false, error: "Unauthorized" });
    if (concern.status !== "open") return res.status(400).json({ success: false, error: "Cannot cancel" });

    await concernRef.delete();

    const io = req.app.get("io");
    if (io) io.emit('concern-cancelled', { id });

    res.json({ success: true, message: "Cancelled" });
  } catch (error) {
    next(error);
  }
};

/**
 * Get summary stats.
 * Stats reflect exactly what each role can see in their Inbox.
 * Admin stats: only admin-targeted + against-HR concerns.
 * HR stats: only hr-targeted non-escalated concerns.
 * Employee stats: only their own submissions.
 */
const getStats = async (req, res, next) => {
  try {
    if (!req.user) {
       console.error("[CRITICAL] getStats: req.user is missing");
       return res.status(401).json({ success: false, error: "Missing authentication" });
    }
    const userRole = String(req.user.role || "").toLowerCase();
    const isAdmin = userRole === "admin";
    const isHr = userRole.includes("hr");
    const uid = req.user.uid;

    // Fetch all active concerns (we filter in JS for role-specific stats)
    const snapshot = await db.collection('concerns').where('isDeleted', '==', false).get();
    const data = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));

    const stats = { open: 0, in_progress: 0, resolved: 0 };

    data.forEach(c => {
      // Normalize fields defensively
      const tRole = String(c.targetRole || c.assignedTo || "").toLowerCase().trim();
      const isAgainstHr = c.againstHr === true || String(c.againstHr).toLowerCase() === 'true';
      const isOwner = c.submittedBy === uid;

      let isVisible = false;

      if (isAdmin) {
        // Admin stats MUST mirror inbox: only admin-targeted or against-HR
        // No isOwner fallback — own submissions counted separately in "My Submissions"
        isVisible = tRole.includes('admin') || isAgainstHr;
      } else if (isHr) {
        // HR stats: only HR-targeted non-escalated concerns
        isVisible = tRole.includes('hr') && !isAgainstHr;
      } else {
        // Everyone else (Employee, Manager): only their own
        isVisible = isOwner;
      }

      if (!isVisible) return;
      
      const s = String(c.status || "open").toLowerCase();
      if (s === 'open') stats.open++;
      else if (s === 'in_progress' || s === 'under review' || s === 'under_review') stats.in_progress++;
      else if (s === 'resolved') stats.resolved++;
      else stats.open++; // default unknown statuses to open
    });

    res.json({
      success: true,
      data: {
        ...stats,
        total: stats.open + stats.in_progress + stats.resolved
      }
    });
  } catch (error) {
    console.error(`[ERROR] getStats failed:`, error);
    res.status(500).json({ success: false, error: "Internal Server Error", details: error.message });
  }
};

module.exports = {
  submitConcern,
  getMyConcerns,
  getInboxConcerns,
  getAdminInboxConcerns,
  updateConcernStatus,
  cancelConcern,
  getStats
};
