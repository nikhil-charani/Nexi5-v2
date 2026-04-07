const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

/**
 * Fetch all tasks relevant to the user.
 */
export const getTasks = async (token) => {
    if (!token) throw new Error("Authentication token is required");
    
    try {
        const res = await fetch(`${API_BASE}/tasks`, {
            headers: { "Authorization": `Bearer ${token}` }
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.error || "Failed to fetch tasks");
        return data.tasks;
    } catch (err) {
        console.error("[API] getTasks Error:", err);
        throw err;
    }
};

/**
 * Create a new task.
 */
export const createTask = async (taskData, token) => {
    if (!token) throw new Error("Authentication token is required");
    
    try {
        const res = await fetch(`${API_BASE}/tasks`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify(taskData)
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.error || "Failed to create task");
        return data;
    } catch (err) {
        console.error("[API] createTask Error:", err);
        throw err;
    }
};

/**
 * Update the status of a task (e.g., Pending -> In Progress).
 */
export const updateTaskStatus = async (taskId, status, token) => {
    if (!token) throw new Error("Authentication token is required");
    
    try {
        const res = await fetch(`${API_BASE}/tasks/${taskId}/status`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({ status })
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.error || "Failed to update task status");
        return data;
    } catch (err) {
        console.error("[API] updateTaskStatus Error:", err);
        throw err;
    }
};

/**
 * Delete a task.
 */
export const deleteTask = async (taskId, token) => {
    if (!token) throw new Error("Authentication token is required");
    
    try {
        const res = await fetch(`${API_BASE}/tasks/${taskId}`, {
            method: "DELETE",
            headers: { "Authorization": `Bearer ${token}` }
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.error || "Failed to delete task");
        return data;
    } catch (err) {
        console.error("[API] deleteTask Error:", err);
        throw err;
    }
};
