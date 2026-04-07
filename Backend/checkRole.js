const { admin, db } = require('./config/firebase');

async function checkUser(email) {
    try {
        const user = await admin.auth().getUserByEmail(email);
        console.log("Auth User Custom Claims:", user.customClaims);

        const staffDoc = await db.collection("Staff").doc(user.uid).get();
        if (staffDoc.exists) {
            console.log("Staff Doc:", JSON.stringify(staffDoc.data(), null, 2));
        }

        const empDoc = await db.collection("employees").doc(user.uid).get();
        if (empDoc.exists) {
            console.log("Employee Doc:", JSON.stringify(empDoc.data(), null, 2));
        }
    } catch(e) {
        console.error("Error:", e.message);
    }
    process.exit();
}

checkUser('lokeshk.charani@gmail.com');
