// Real API layer for the admin dashboard: service catalog, incident reports and
// the platform statistics / center affiliation requests.
// Same base URL and request shape as src/context/Authentication/authApi.js, so the
// admin token from useAuth() works here without any extra setup.
// Backend contract: API-CONTRACT.md (AutoCare-Backend).

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

// A request URL is only ever built from the fixed base above plus the allowlisted
// values below, so a value coming from the page can never change the host or reach
// a path this module does not own.
const ALLOWED_RESOURCES = new Set(["services", "reports"]);
const ALLOWED_ACTIONS = new Set(["status", "resolve"]);
const ALLOWED_REPORT_STATUS = new Set(["", "open", "resolved"]);
const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;

// Admin-only resources. "center-applications" also accepts an approve/reject decision.
const ADMIN_RESOURCES = new Set(["stats", "users", "centers", "center-applications"]);
const ADMIN_DECISIONS = new Set(["approve", "reject"]);

// Free text is stripped to letters, numbers, spaces and punctuation and capped, so it
// cannot smuggle a scheme, a host, a query separator or a path traversal into the URL.
function sanitizeText(value, maxLength = 120) {
  return String(value ?? "")
    .replace(/[^\p{L}\p{N}\s\p{P}]/gu, "")
    .slice(0, maxLength);
}

// Query pairs are encoded one by one, so free text can only ever land inside a single
// parameter value and never become part of the host, the path or another parameter.
function buildQuery(pairs) {
  const parts = [];
  for (const [key, value] of pairs) {
    if (value === "" || value === undefined || value === null) continue;
    parts.push(`${key}=${encodeURIComponent(String(value))}`);
  }
  return parts.join("&");
}

function buildRequestUrl({ resource, id, action, query }) {
  if (!ALLOWED_RESOURCES.has(resource)) {
    throw new Error("Unknown API resource.");
  }

  let url = `${API_BASE_URL}/${resource}`;

  if (id !== undefined && id !== null) {
    const value = String(id);
    if (!OBJECT_ID_PATTERN.test(value)) {
      throw new Error("Invalid id.");
    }
    url += `/${encodeURIComponent(value)}`;
  }

  if (action !== undefined) {
    if (!ALLOWED_ACTIONS.has(action)) {
      throw new Error("Unknown API action.");
    }
    url += `/${encodeURIComponent(action)}`;
  }

  return query ? `${url}?${query}` : url;
}

// Same safety rules as buildRequestUrl, for the /admin/* endpoints.
function buildAdminUrl({ resource, id, decision, query }) {
  if (!ADMIN_RESOURCES.has(resource)) {
    throw new Error("Unknown admin resource.");
  }

  let url = `${API_BASE_URL}/admin/${resource}`;

  if (id !== undefined && id !== null) {
    const value = String(id);
    if (!OBJECT_ID_PATTERN.test(value)) {
      throw new Error("Invalid id.");
    }
    url += `/${encodeURIComponent(value)}`;
  }

  if (decision !== undefined) {
    if (!ADMIN_DECISIONS.has(decision)) {
      throw new Error("Unknown admin decision.");
    }
    if (id === undefined || id === null) {
      throw new Error("A decision needs an application id.");
    }
    url += `/${encodeURIComponent(decision)}`;
  }

  return query ? `${url}?${query}` : url;
}

async function sendRequest(url, { method = "GET", token, body, formData } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined && !formData) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: formData ?? (body === undefined ? undefined : JSON.stringify(body)),
    });
  } catch {
    throw new Error("Could not reach the server. Please try again.");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || "Something went wrong. Please try again.");
    error.status = response.status;
    throw error;
  }
  return data;
}

async function request({ resource, id, action, query, method = "GET", token, body, formData } = {}) {
  const url = buildRequestUrl({ resource, id, action, query });
  return sendRequest(url, { method, token, body, formData });
}

async function adminRequest({ resource, id, decision, query, method = "GET", token, body } = {}) {
  const url = buildAdminUrl({ resource, id, decision, query });
  return sendRequest(url, { method, token, body });
}

// --- view models (what the components below expect) ---

export function toServiceView(service) {
  return {
    id: service._id,
    name: service.name,
    description: service.description,
    category: service.category,
    price: Number(service.price),
    image: service.image || "",
    isActive: Boolean(service.isActive),
    createdAt: service.createdAt,
  };
}

export function toReportView(report) {
  return {
    id: report._id,
    reason: report.reason,
    status: report.status,
    createdAt: report.createdAt,
    resolvedAt: report.resolvedAt,
    resolutionNote: report.resolutionNote || "",
    reportedBy: report.user?.name || "Deleted user",
    reportedByEmail: report.user?.email || "",
    serviceName: report.service?.name || "Deleted service",
    serviceCategory: report.service?.category || "",
    resolvedBy: report.resolvedBy?.name || "",
  };
}

// One pending center application, flattened to the fields the panel shows.
export function toAffiliationRequestView(application) {
  return {
    id: application._id,
    centerName: application.centerName || "Unnamed center",
    contactName: application.applicant?.name || "",
    email: application.applicant?.email || "",
    phone: application.phone || application.applicant?.phone || "",
    createdAt: application.createdAt,
  };
}

export function formatDateTime(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// --- platform statistics + center affiliation requests (admin only) ---

// One call feeds the four KPI cards and the volume chart:
// GET /api/admin/stats -> { stats, monthlyVolume }.
export async function fetchPlatformStats(token) {
  const data = await adminRequest({ resource: "stats", token });
  const stats = data.stats || {};
  return {
    stats: {
      registeredUsers: Number(stats.registeredUsers) || 0,
      activeCenters: Number(stats.activeCenters) || 0,
      fulfilledBookings: Number(stats.fulfilledBookings) || 0,
      openInquiries: Number(stats.openInquiries) || 0,
    },
    monthlyVolume: (data.monthlyVolume || []).map((row) => ({
      key: row.key,
      month: row.month,
      volume: Number(row.volume) || 0,
    })),
  };
}

// Pending center applications, ready for the affiliation panel.
export async function fetchCenterApplications(token) {
  const data = await adminRequest({ resource: "center-applications", token });
  return (data.applications || []).map(toAffiliationRequestView);
}

export async function approveCenterApplication(token, applicationId) {
  const data = await adminRequest({
    resource: "center-applications",
    id: applicationId,
    decision: "approve",
    method: "PATCH",
    token,
  });
  return { id: applicationId, status: "approved", application: data.application };
}

// Declining deletes the request in the backend, so the list and the count drop.
export async function rejectCenterApplication(token, applicationId) {
  const data = await adminRequest({
    resource: "center-applications",
    id: applicationId,
    decision: "reject",
    method: "PATCH",
    token,
  });
  return { id: applicationId, status: "deleted", deleted: Boolean(data.deleted) };
}

// --- services ---

function buildServicePayload(values) {
  const name = values.name.trim();
  const description = values.description.trim();
  const category = values.category.trim();
  const price = Number(values.price);
  const isActive = Boolean(values.isActive);

  if (values.imageFile) {
    const formData = new FormData();
    formData.append("name", name);
    formData.append("description", description);
    formData.append("category", category);
    formData.append("price", String(price));
    formData.append("isActive", String(isActive));
    if (values.removeImage) formData.append("removeImage", "true");
    formData.append("image", values.imageFile);
    return { formData };
  }

  const body = { name, description, category, price, isActive };
  if (values.removeImage) body.removeImage = true;
  return { body };
}

export async function fetchServices(token, { search = "", isActive = "" } = {}) {
  const query = buildQuery([
    ["limit", "100"],
    ["sort", "latest"],
    ["search", sanitizeText(search)],
    ["isActive", isActive === "" ? "" : String(isActive)],
  ]);

  const data = await request({ resource: "services", query, token });
  return {
    services: (data.services || []).map(toServiceView),
    total: data.total ?? 0,
  };
}

// Reads one service straight from the database (GET /api/services/:id), so the
// edit form always starts from the stored record and not from the list snapshot.
export async function fetchService(token, serviceId) {
  const data = await request({ resource: "services", id: serviceId, token });
  return toServiceView(data.service);
}

export async function createService(token, values) {
  const data = await request({
    resource: "services",
    method: "POST",
    token,
    ...buildServicePayload(values),
  });
  return toServiceView(data.service);
}

export async function updateService(token, serviceId, values) {
  const data = await request({
    resource: "services",
    id: serviceId,
    method: "PUT",
    token,
    ...buildServicePayload(values),
  });
  return toServiceView(data.service);
}

export async function setServiceStatus(token, serviceId, isActive) {
  const data = await request({
    resource: "services",
    id: serviceId,
    action: "status",
    method: "PATCH",
    token,
    body: { isActive },
  });
  return toServiceView(data.service);
}

export async function deleteService(token, serviceId) {
  return request({ resource: "services", id: serviceId, method: "DELETE", token });
}

// --- incident reports ---

export async function fetchReports(token, status = "") {
  if (!ALLOWED_REPORT_STATUS.has(status)) {
    throw new Error("Invalid report status.");
  }

  const query = buildQuery([
    ["limit", "100"],
    ["status", status],
  ]);

  const data = await request({ resource: "reports", query, token });
  return {
    reports: (data.reports || []).map(toReportView),
    total: data.total ?? 0,
  };
}

export async function resolveReport(token, reportId, resolutionNote) {
  const body = resolutionNote ? { resolutionNote } : {};
  const data = await request({
    resource: "reports",
    id: reportId,
    action: "resolve",
    method: "PATCH",
    token,
    body,
  });
  return toReportView(data.report);
}
