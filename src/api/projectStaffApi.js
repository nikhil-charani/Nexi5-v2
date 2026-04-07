const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

/**
 * Fetch employees who are not yet assigned to a project.
 */
export const getUnassignedEmployees = async (projectId, token) => {
    if (!token) throw new Error("Authentication token is required");
    
    try {
        const res = await fetch(`${API_BASE}/company-projects/unassigned/${projectId}`, {
            headers: { "Authorization": `Bearer ${token}` }
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.error || "Failed to fetch unassigned employees");
        return data.data;
    } catch (err) {
        console.error("[API] getUnassignedEmployees Error:", err);
        throw err;
    }
};

/**
 * Assign multiple employees to a project in one batch.
 */
export const assignEmployeesToProject = async (projectId, employees, token) => {
    if (!token) throw new Error("Authentication token is required");
    if (!employees || employees.length === 0) throw new Error("No employees selected");

    try {
        const res = await fetch(`${API_BASE}/company-projects/assign-multiple/${projectId}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({ employees })
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.error || "Failed to assign staff in batch");
        return data;
    } catch (err) {
        console.error("[API] assignEmployeesToProject Error:", err);
        throw err;
    }
};

/**
 * Remove a single employee assignment from a project.
 */
export const removeStaffFromProject = async (projectId, assignmentId, token) => {
    if (!token) throw new Error("Authentication token is required");
    
    try {
        const res = await fetch(`${API_BASE}/company-projects/remove-assignment/${projectId}/${assignmentId}`, {
            method: "PUT",
            headers: { "Authorization": `Bearer ${token}` }
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.error || "Failed to remove staff assignment");
        return data;
    } catch (err) {
        console.error("[API] removeStaffFromProject Error:", err);
        throw err;
    }
};
