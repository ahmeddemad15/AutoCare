// API layer for the public "Report a problem" flow.
// Same base URL rule as src/context/Authentication/authApi.js, so the token from
// useAuth() works here without any extra setup.
const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

// A report is only ever posted for an id that looks like a Mongo ObjectId, so a
// value coming from the page can never reach a path this module does not own.
const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;

const MIN_REASON = 5;
const MAX_REASON = 1000;

// Active services, used to fill the service picker inside the dialog.
export async function fetchActiveServices() {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/services/active`);
  } catch {
    throw new Error("Could not reach the server. Please try again.");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "Could not load the services. Please try again.");
  }

  return (data.services || []).map((service) => ({
    id: service._id,
    name: service.name,
    category: service.category || "",
  }));
}

// POST /api/reports — the backend keeps the user from the token, so only the
// service id and the reason are sent.
export async function createServiceReport(token, { serviceId, reason }) {
  if (!token) throw new Error("Please sign in first.");
  if (!OBJECT_ID_PATTERN.test(String(serviceId || ""))) {
    throw new Error("Choose the service you had a problem with.");
  }

  const trimmed = String(reason || "").trim();
  if (trimmed.length < MIN_REASON) {
    throw new Error(`Describe the problem in at least ${MIN_REASON} characters.`);
  }
  if (trimmed.length > MAX_REASON) {
    throw new Error(`The description must be under ${MAX_REASON} characters.`);
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/reports`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ service: serviceId, reason: trimmed }),
    });
  } catch {
    throw new Error("Could not reach the server. Please try again.");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "Could not send the report. Please try again.");
  }
  return data.report;
}

export { MIN_REASON, MAX_REASON };
