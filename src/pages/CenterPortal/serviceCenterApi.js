const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

async function request(path, { method = "GET", token, body } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("تعذر الاتصال بخادم الباك إند.");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}

function centerPath(centerId, suffix = "") {
  if (!centerId) throw new Error("Service center is not available for this account.");
  return `/centers/${encodeURIComponent(centerId)}${suffix}`;
}

export function getCurrentCenter(token) {
  return request("/centers/current", { token });
}

export function getCenterProfile(token, centerId) {
  return request(centerPath(centerId, "/profile"), { token });
}

export function updateCenterProfile(token, centerId, changes) {
  return request(centerPath(centerId, "/profile"), {
    method: "PUT",
    token,
    body: changes,
  });
}

export function getCenterSettings(token, centerId) {
  return request(centerPath(centerId, "/settings"), { token });
}

export function updateCenterSettings(token, centerId, changes) {
  return request(centerPath(centerId, "/settings"), {
    method: "PATCH",
    token,
    body: changes,
  });
}

export function getCenterBookings(token) {
  return request("/bookings/center", { token });
}

export function updateCenterBookingStatus(token, bookingId, changes) {
  return request(
    `/bookings/center/${encodeURIComponent(bookingId)}/status`,
    { method: "PATCH", token, body: changes },
  );
}

export function createBookingInvoice(token, bookingId, amount, description) {
  return request("/invoices", {
    method: "POST",
    token,
    body: {
      bookingId,
      items: [{ name: description || "Service invoice", price: amount }],
    },
  });
}

export function getBranches(token, centerId) {
  return request(centerPath(centerId, "/branches"), { token });
}

export function createBranch(token, centerId, branch) {
  return request(centerPath(centerId, "/branches"), {
    method: "POST",
    token,
    body: branch,
  });
}

export function updateBranch(token, centerId, branchId, changes) {
  return request(
    centerPath(centerId, `/branches/${encodeURIComponent(branchId)}`),
    { method: "PUT", token, body: changes },
  );
}
