// Data layer for the admin dashboard. Every function returns a Promise, so the
// page never touches fetch directly. All data comes from the real API now.
import {
  approveCenterApplication,
  fetchCenterApplications,
  fetchPlatformStats,
  rejectCenterApplication,
} from "./adminApi";

// Kept as a marker: false means every number on the page comes from the API.
export const IS_MOCK_DATA = false;

// Stats + volume chart come from GET /api/admin/stats, the request list from
// GET /api/admin/center-applications. Both are admin-only endpoints.
export async function fetchAdminDashboard(token) {
  const [platform, affiliationRequests] = await Promise.all([
    fetchPlatformStats(token),
    fetchCenterApplications(token),
  ]);
  return {
    stats: platform.stats,
    monthlyVolume: platform.monthlyVolume,
    affiliationRequests,
  };
}

export function approveCenterRequest(token, requestId) {
  return approveCenterApplication(token, requestId);
}

export function declineCenterRequest(token, requestId) {
  return rejectCenterApplication(token, requestId);
}
