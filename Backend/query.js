const { db } = require('./config/firebase');
async function query() {
    const snap = await db.collection('concerns').where('isDeleted', '==', false).get();
    snap.docs.forEach(d => {
        const c = d.data();
        console.log(`[CONCERN] ID: ${d.id} | Title: ${c.title} | targetRole: "${c.targetRole}" | assignedTo: "${c.assignedTo}" | againstHr: ${c.againstHr}`);
    });
}
query();
