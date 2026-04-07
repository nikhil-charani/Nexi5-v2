const { admin, db } = require('./config/firebase');

async function fix() {
    const email = 'lokeshk.charani@gmail.com';
    try {
        const user = await admin.auth().getUserByEmail(email);
        console.log("Current Claims:", user.customClaims);
        
        await admin.auth().setCustomUserClaims(user.uid, { role: "Admin" });
        console.log("Successfully updated custom claims to Admin.");

        await db.collection("Staff").doc(user.uid).set({
            role: "Admin"
        }, { merge: true });
        console.log("Updated Staff document.");
    } catch(e) {
        console.error("Error:", e.message);
    }
    process.exit();
}
fix();
