// Real API layer for the admin dashboard: service catalog + incident reports.
// Same base URL and request shape as src/context/Authentication/authApi.js, so the
// admin token from useAuth() works here without any extra setup.
// Backend contract: API-CONTRACT.md (AutoCare-Backend).

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

async function request(path, { method = "GET", token, body, formData } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined && !formData) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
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
  const params = new URLSearchParams({ limit: "100", sort: "latest" });
  if (search) params.set("search", search);
  if (isActive !== "") params.set("isActive", String(isActive));

  const data = await request(`/services?${params.toString()}`, { token });
  return {
    services: (data.services || []).map(toServiceView),
    total: data.total ?? 0,
  };
}

export async function createService(token, values) {
  const data = await request("/services", { method: "POST", token, ...buildServicePayload(values) });
  return toServiceView(data.service);
}

export async function updateService(token, serviceId, values) {
  const data = await request(`/services/${serviceId}`, {
    method: "PUT",
    token,
    ...buildServicePayload(values),
  });
  return toServiceView(data.service);
}

export async function setServiceStatus(token, serviceId, isActive) {
  const data = await request(`/services/${serviceId}/status`, {
    method: "PATCH",
    token,
    body: { isActive },
  });
  return toServiceView(data.service);
}

export async function deleteService(token, serviceId) {
  return request(`/services/${serviceId}`, { method: "DELETE", token });
}

// --- incident reports ---

export async function fetchReports(token, status = "") {
  const params = new URLSearchParams({ limit: "100" });
  if (status) params.set("status", status);

  const data = await request(`/reports?${params.toString()}`, { token });
  return {
    reports: (data.reports || []).map(toReportView),
    total: data.total ?? 0,
  };
}

export async function resolveReport(token, reportId, resolutionNote) {
  const body = resolutionNote ? { resolutionNote } : {};
  const data = await request(`/reports/${reportId}/resolve`, {
    method: "PATCH",
    token,
    body,
  });
  return toReportView(data.report);
}
