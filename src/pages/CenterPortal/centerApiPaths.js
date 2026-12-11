const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
const CENTER_RESOURCES = new Set(["profile", "settings", "branches"]);

function encodeObjectId(value) {
  if (typeof value !== "string" || !OBJECT_ID_PATTERN.test(value)) {
    throw new Error("Invalid service center or branch id.");
  }
  return encodeURIComponent(value);
}

export function centerResourcePath(centerId, resource) {
  if (!CENTER_RESOURCES.has(resource)) {
    throw new Error("Invalid service center resource.");
  }
  return `/centers/${encodeObjectId(centerId)}/${resource}`;
}

export function branchPath(centerId, branchId) {
  return `${centerResourcePath(centerId, "branches")}/${encodeObjectId(branchId)}`;
}
