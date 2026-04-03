const { db } = require("../config/firebase");

/**
 * Get all announcements (authenticated users only)
 */
const getAnnouncements = async (req, res, next) => {
  try {
    if (!db) return res.status(500).json({ success: false, message: "DB not initialized" });
    const snapshot = await db.collection("announcements").orderBy("createdAt", "desc").get();
    const announcements = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    res.status(200).json({ success: true, data: announcements });
  } catch (error) { next(error); }
};

/**
 * Create a new announcement (Admin/HR Head/Manager can post)
 */
const createAnnouncement = async (req, res, next) => {
  try {
    const { title, content, category, pinned } = req.body;
    const role = (req.user?.role || "").toLowerCase().replace(/[_\s]+/g, " ").trim();

    if (role !== "admin" && role !== "hr head" && role !== "manager") {
      return res.status(403).json({ success: false, message: "Only Admin, HR Head, or Manager can post" });
    }

    const newAnnouncement = {
      title, content, category: category || "General", pinned: !!pinned,
      author: req.user.name || "HR Admin",
      authorId: req.user.uid,
      authorRole: role,
      date: new Date().toISOString().split("T")[0],
      createdAt: new Date().toISOString()
    };
    const docRef = await db.collection("announcements").add(newAnnouncement);
    res.status(201).json({ success: true, data: { id: docRef.id, ...newAnnouncement } });
  } catch (error) { next(error); }
};

/**
 * Delete an announcement (Admin/HR Head or Author can delete)
 */
const deleteAnnouncement = async (req, res, next) => {
  try {
    const role = (req.user?.role || "").toLowerCase().replace(/[_\s]+/g, " ").trim();
    const userId = req.user?.uid;
    const { id } = req.params;
    
    const annDoc = await db.collection("announcements").doc(id).get();
    if (!annDoc.exists) {
      return res.status(404).json({ success: false, message: "Announcement not found" });
    }
    
    const isAuthor = annDoc.data().authorId === userId;
    const isAdmin = role === "admin" || role === "hr head";
    
    if (!isAuthor && !isAdmin) {
      return res.status(403).json({ success: false, message: "Only Admin, HR Head, or Author can delete" });
    }
    
    await db.collection("announcements").doc(id).delete();
    res.status(200).json({ success: true, message: "Deleted successfully" });
  } catch (error) { next(error); }
};

/**
 * Update an announcement (Admin/HR Head or Author can update)
 */
const updateAnnouncement = async (req, res, next) => {
  try {
    const role = (req.user?.role || "").toLowerCase().replace(/[_\s]+/g, " ").trim();
    const userId = req.user?.uid;
    const { id } = req.params;
    const { title, content, category } = req.body;
    
    const annDoc = await db.collection("announcements").doc(id).get();
    if (!annDoc.exists) {
      return res.status(404).json({ success: false, message: "Announcement not found" });
    }
    
    const isAuthor = annDoc.data().authorId === userId;
    const isAdmin = role === "admin" || role === "hr head";
    
    if (!isAuthor && !isAdmin) {
      return res.status(403).json({ success: false, message: "Only Admin, HR Head, or Author can edit" });
    }
    
    const updateData = {
      title: title || annDoc.data().title,
      content: content || annDoc.data().content,
      category: category || annDoc.data().category,
      updatedAt: new Date().toISOString()
    };
    
    await db.collection("announcements").doc(id).update(updateData);
    const updatedDoc = await db.collection("announcements").doc(id).get();
    
    res.status(200).json({ 
      success: true, 
      message: "Updated successfully",
      data: { id: updatedDoc.id, ...updatedDoc.data() }
    });
  } catch (error) { next(error); }
};

module.exports = { getAnnouncements, createAnnouncement, deleteAnnouncement, updateAnnouncement };
