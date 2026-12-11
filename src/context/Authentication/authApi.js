const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3000/api";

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
    throw new Error("Unable to connect to the server. Please try again.");
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(
      data.message || "Something went wrong. Please try again.",
    );
    error.status = response.status;
    throw error;
  }
  return data;
}

export function loginRequest(email, password) {
  return request("/auth/login", { method: "POST", body: { email, password } });
}

export function registerRequest(details) {
  return request("/auth/register", { method: "POST", body: details });
}

export function getCurrentUser(token) {
  return request("/users/me", { token });
}
