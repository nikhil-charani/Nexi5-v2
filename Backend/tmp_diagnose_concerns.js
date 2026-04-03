const { db } = require("./config/firebase");

async function diagnose() {
    try {
        const snapshot = await db.collection("concerns").get();
        const results = snapshot.docs.map(doc => ({
            id: doc.id,
            title: doc.data().title,
            submittedBy: doc.data().submittedBy,
            submittedById: doc.data().submittedById,
            targetRole: doc.data().targetRole,
            againstHr: doc.data().againstHr,
            status: doc.data().status
        }));
        console.log("Current Concerns in Firestore:");
        console.table(results);
    } catch (error) {
        console.error("Diagnosis failed:", error);
    }
}

diagnose();
