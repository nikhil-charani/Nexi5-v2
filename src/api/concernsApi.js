/**
 * Grievances & Concerns API Layer
 * Uses fetch to stay consistent with the existing codebase.
 */

const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";
const CONCERNS_PREFIX = `${API_BASE}/concerns`;

const getAuthHeaders = (token) => ({
  "Content-Type": "application/json",
  "Authorization": `Bearer ${token}`
});

export const submitConcern = async (concernData, token) => {
  const res = await fetch(`${CONCERNS_PREFIX}/submit`, {
    method: "POST",
    headers: getAuthHeaders(token),
    body: JSON.stringify(concernData)
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Failed to submit concern");
  return data;
};

export const getMyConcerns = async (token) => {
  const res = await fetch(`${CONCERNS_PREFIX}/my-concerns`, {
    headers: getAuthHeaders(token)
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Failed to fetch concerns");
  return data;
};

export const getInboxConcerns = async (token) => {
  const res = await fetch(`${CONCERNS_PREFIX}/inbox`, {
    headers: getAuthHeaders(token)
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Failed to fetch inbox");
  return data;
};

export const updateConcernStatus = async (id, status, token, notes = "") => {
  const res = await fetch(`${CONCERNS_PREFIX}/${id}/update-status`, {
    method: "PUT",
    headers: getAuthHeaders(token),
    body: JSON.stringify({ status, notes })
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Failed to update status");
  return data;
};

export const cancelConcern = async (id, token) => {
  const res = await fetch(`${CONCERNS_PREFIX}/${id}/cancel`, {
    method: "DELETE",
    headers: getAuthHeaders(token)
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Failed to cancel concern");
  return data;
};

export const getConcernStats = async (token) => {
  const res = await fetch(`${CONCERNS_PREFIX}/stats`, {
    headers: getAuthHeaders(token)
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || "Failed to fetch stats");
  return data;
};
