/**
 * Grievances & Concerns API Layer (Direct Firestore Integration)
 */

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
const CONCERNS_PREFIX = `${API_BASE}/concerns`;

const getHeaders = (token) => ({
    "Content-Type": "application/json",
    "Authorization": `Bearer ${token}`
});

/**
 * GET /api/concerns
 * Fetch filtered concerns based on current user role/uid from Firestore
 */
export const fetchConcerns = async (token) => {
    const res = await fetch(`${CONCERNS_PREFIX}`, {
        headers: getHeaders(token)
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || "Failed to fetch concerns");
    return data.data;
};

/**
 * POST /api/concerns
 * Submit a new concern to Firestore
 */
export const createConcern = async (concernData, token) => {
    const res = await fetch(`${CONCERNS_PREFIX}`, {
        method: "POST",
        headers: getHeaders(token),
        body: JSON.stringify(concernData)
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || "Failed to submit concern");
    return data.data;
};

/**
 * PUT /api/concerns/:id/status
 * Update the status of an existing concern (HR/Admin only)
 */
export const updateStatus = async (id, status, token) => {
    const res = await fetch(`${CONCERNS_PREFIX}/${id}/status`, {
        method: "PUT",
        headers: getHeaders(token),
        body: JSON.stringify({ status })
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || "Failed to update status");
    return data.data;
};

/**
 * PUT /api/concerns/:id/cancel
 * Cancel (Hard delete) a concern (Creator only)
 */
export const cancelConcern = async (id, token) => {
    const res = await fetch(`${CONCERNS_PREFIX}/${id}/cancel`, {
        method: "PUT",
        headers: getHeaders(token)
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || "Failed to cancel concern");
    return data.data;
};
