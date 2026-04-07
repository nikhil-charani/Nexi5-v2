const { admin, db } = require('./config/firebase');

async function createTestAccount() {
    const email = 'test@gmail.com';
    const password = '123456';
    
    try {
        let user;
        try {
            user = await admin.auth().getUserByEmail(email);
            console.log("User exists, updating password...");
            await admin.auth().updateUser(user.uid, { password });
        } catch (e) {
            console.log("Creating new user...");
            user = await admin.auth().createUser({
                email,
                password,
                displayName: 'Test AllRoles',
            });
        }
        
        console.log("Setting Admin custom claims...");
        await admin.auth().setCustomUserClaims(user.uid, { role: "Admin" });

        const uid = user.uid;
        
        console.log("Creating Staff document...");
        await db.collection("Staff").doc(uid).set({
            role: "Admin",
            email: email,
            name: "Test AllRoles",
            uid: uid
        }, { merge: true });

        console.log("Creating employees document...");
        const empId = `EMP-TEST01`;
        await db.collection("employees").doc(uid).set({
            status: "active",
            role: "employee",
            mustChangePassword: false,
            leaveBalance: { casual: 12, sick: 10, annual: 15 },
            employeeData: {
                employeeId: empId,
                uid: uid,
                name: "Test AllRoles",
                firstName: "Test",
                lastName: "AllRoles",
                email: email,
                department: "Testing",
                designation: "Everything",
                status: "Active",
                role: "employee",
                createdAt: new Date().toISOString()
            }
        }, { merge: true });
        
        console.log(`Successfully provisioned ${email} for all roles!`);
    } catch (e) {
        console.error("Error:", e);
    }
    process.exit(0);
}

createTestAccount();
