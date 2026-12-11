import assert from "node:assert/strict";
import { test } from "node:test";
import {
  branchPath,
  centerResourcePath,
} from "../src/pages/CenterPortal/centerApiPaths.js";

const centerId = "0123456789abcdef01234567";
const branchId = "abcdef0123456789abcdef01";

test("builds center API paths from valid Mongo IDs and fixed resources", () => {
  assert.equal(
    centerResourcePath(centerId, "settings"),
    `/centers/${centerId}/settings`,
  );
  assert.equal(
    branchPath(centerId, branchId),
    `/centers/${centerId}/branches/${branchId}`,
  );
});

test("rejects untrusted IDs and unsupported center resources", () => {
  for (const value of [
    "",
    "../../auth/login",
    `${centerId}/extra`,
    "g".repeat(24),
    null,
    123,
  ]) {
    assert.throws(() => centerResourcePath(value, "settings"));
    assert.throws(() => branchPath(centerId, value));
  }
  assert.throws(() => centerResourcePath(centerId, "../auth/login"));
});
