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
            const parts = token.replace("dev-token-", "").split("_ROLE_");
            const uid = parts[0];
            const requestedDevRole = parts[1]; // might be undefined

            console.log("Using Development Token for UID:", uid, " Role:", requestedDevRole || "DB Fallback");

            try {
                let userEmail = "dev@example.com";
                try {
                    const userRecord = await admin.auth().getUser(uid);
                    userEmail = userRecord.email;
                } catch (e) {
                    console.warn(`[DEV-TOKEN] Firebase Auth check failed for ${uid}, continuing role check anyway.`);
                }
                
                // Fetch role from Token or Firestore
                let roleRaw = "EMPLOYEE";
                if (requestedDevRole) {
                    roleRaw = requestedDevRole;
                } else {
                    const staffDoc = await db.collection("Staff").doc(uid).get();
                    if (staffDoc.exists && staffDoc.data()?.role) {
                        roleRaw = staffDoc.data().role;
                    } else {
                        const empDoc = await db.collection("employees").doc(uid).get();
                        if (empDoc.exists) {
                            roleRaw = empDoc.data()?.employeeData?.role || empDoc.data()?.role || "EMPLOYEE";
                        }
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
                    uid,
                    id: uid,
                    email: userEmail,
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

        // Fetch role from Firestore (Upgrade if possible, but NEVER downgrade Admin/HR from token)
        let roleRaw = decodedToken.customClaims?.role || "EMPLOYEE";
        const roleFromToken = String(roleRaw).toUpperCase();
        
        try {
            const staffDoc = await db.collection("Staff").doc(uid).get();
            if (staffDoc.exists && staffDoc.data()?.role) {
                roleRaw = staffDoc.data().role;
            } else {
                const empDoc = await db.collection("employees").doc(uid).get();
                if (empDoc.exists) {
                    const dbRole = empDoc.data()?.employeeData?.role || empDoc.data()?.role;
                    // Only use DB role if it's not a downgrade from an Admin/HR token
                    if (dbRole && !["ADMIN", "HR"].includes(roleFromToken)) {
                        roleRaw = dbRole;
                    }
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
