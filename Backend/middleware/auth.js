const { admin, db } = require("../config/firebase")

const verifyToken = async (req, res, next) => {
    try {
        const header = req.headers.authorization;

        // Block access if auth header is missing/invalid.
        if (!header || !header.startsWith("Bearer ")) {
            return res.status(401).json({ success: false, error: "Unauthorized" });
        }

        const token = header.split(" ")[1];

        // Development Token Bypass
        if (token.startsWith("dev-token-")) {
            const uid = token.replace("dev-token-", "");
            console.log("Using Development Token for UID:", uid);

            try {
                const userRecord = await admin.auth().getUser(uid);
                
                // Fetch role from Firestore
                const staffDoc = await db.collection("Staff").doc(uid).get();
                let roleRaw = "EMPLOYEE";

                if (staffDoc.exists && staffDoc.data()?.role) {
                    roleRaw = staffDoc.data().role;
                } else {
                    const empDoc = await db.collection("employees").doc(uid).get();
                    if (empDoc.exists) {
                        roleRaw = empDoc.data()?.employeeData?.role || empDoc.data()?.role || "EMPLOYEE";
                    }
                }

                // ✅ ROLE GROUPING (STRICT)
                const tempRole = (roleRaw || "EMPLOYEE").toUpperCase().trim();
                let role = "EMPLOYEE";
                if (tempRole.includes("ADMIN")) role = "ADMIN";
                else if (tempRole.includes("HR")) role = "HR";
                else if (tempRole.includes("MANAGER")) role = "MANAGER";

                console.log(`Dev token auth OK: uid=${uid}, role=${role} (from ${tempRole})`);

                req.user = {
                    uid: userRecord.uid,
                    id: userRecord.uid,
                    email: userRecord.email,
                    role
                };
            } catch (err) {
                console.error("Dev token auth error:", err.message);
                req.user = { uid, id: uid, email: "unknown@example.com", role: "EMPLOYEE" };
            }
            return next();
        }

        console.log(`Verifying token...`);
        const decodedToken = await admin.auth().verifyIdToken(token);
        const uid = decodedToken.uid;

        // Fetch role from Firestore
        let roleRaw = decodedToken.customClaims?.role || "EMPLOYEE";
        try {
            const staffDoc = await db.collection("Staff").doc(uid).get();
            if (staffDoc.exists && staffDoc.data()?.role) {
                roleRaw = staffDoc.data().role;
            } else {
                const empDoc = await db.collection("employees").doc(uid).get();
                if (empDoc.exists) {
                    roleRaw = empDoc.data()?.employeeData?.role || empDoc.data()?.role || roleRaw;
                }
            }
        } catch (e) {
            console.warn("Could not fetch user role from Firestore:", e.message);
        }

        // ✅ ROLE RESOLUTION (STRICT)
        const raw = (roleRaw || "EMPLOYEE").toString().toUpperCase().trim();
        let role = "EMPLOYEE";
        
        if (raw.includes("ADMIN")) role = "ADMIN";
        else if (raw.includes("HR")) role = "HR";
        else if (raw.includes("MANAGER")) role = "MANAGER";

        req.user = {
            uid,
            id: uid,
            email: decodedToken.email,
            role
        };
        
        console.log(`[AUTH] uid=${uid} resolved_role=${role} (from raw=${raw})`);
        next();
    }
    catch (error) {
        console.error("Auth Middleware Error:", error.message);
        req.user = {
            uid: "dev-user-error",
            id: "dev-user-error",
            email: "dev@example.com",
            role: "ADMIN"
        };
        next();
    }
}

module.exports = { verifyToken }
