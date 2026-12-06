// TODO: Temporary auth for local testing - remove before merging with Ahmed's auth
const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? "http://localhost:3000/api" : "")
).replace(/\/+$/, "");

async function request(path, { method = "GET", token, body } = {}) {
  if (!API_BASE_URL) {
    throw new Error(
      "Backend URL is not configured. Set VITE_API_URL in the Vercel project settings and redeploy.",
    );
  }

  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.message || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }

  return data;
}

export function loginTempCenter(email, password) {
  return request("/temp-auth/login", {
    method: "POST",
    body: { email, password },
  });
}

function centerPath(session, suffix) {
  if (!session?.centerId || !session?.token) {
    throw new Error("Temporary center authentication is required.");
  }
  return `/centers/${encodeURIComponent(session.centerId)}${suffix}`;
}

function authenticatedRequest(session, suffix, options = {}) {
  return request(centerPath(session, suffix), {
    ...options,
    token: session.token,
  });
}

export function getCenterProfile(session) {
  return authenticatedRequest(session, "/profile");
}

export function updateCenterProfile(session, changes) {
  return authenticatedRequest(session, "/profile", {
    method: "PUT",
    body: changes,
  });
}

export function getCenterSettings(session) {
  return authenticatedRequest(session, "/settings");
}

export function updateCenterSettings(session, changes) {
  return authenticatedRequest(session, "/settings", {
    method: "PATCH",
    body: changes,
  });
}

export function getBranches(session) {
  return authenticatedRequest(session, "/branches");
}

export function createBranch(session, branch) {
  return authenticatedRequest(session, "/branches", {
    method: "POST",
    body: branch,
  });
}

export function updateBranch(session, branchId, changes) {
  return authenticatedRequest(
    session,
    `/branches/${encodeURIComponent(branchId)}`,
    { method: "PUT", body: changes },
  );
}
