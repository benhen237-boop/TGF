import assert from "node:assert/strict";
import test from "node:test";

import {
  calculateAttendancePercent,
} from "./weekly-live-attendance.js";

test("weekly percentage uses the exact attended-to-held ratio", () => {
  assert.equal(calculateAttendancePercent(4, 4), 100);
  assert.equal(calculateAttendancePercent(3, 4), 75);
  assert.ok(Math.abs(calculateAttendancePercent(1, 3) - 33.3333333333) < 0.000001);
  assert.equal(calculateAttendancePercent(0, 0), 0);
});
