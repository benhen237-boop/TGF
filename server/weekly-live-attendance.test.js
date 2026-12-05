import assert from "node:assert/strict";
import test from "node:test";

import {
  calculateAttendancePercent,
  listWeeklyLiveAttendance,
} from "./weekly-live-attendance.js";

test("weekly percentage uses the exact attended-to-held ratio", () => {
  assert.equal(calculateAttendancePercent(4, 4), 100);
  assert.equal(calculateAttendancePercent(3, 4), 75);
  assert.ok(Math.abs(calculateAttendancePercent(1, 3) - 33.3333333333) < 0.000001);
  assert.equal(calculateAttendancePercent(0, 0), 0);
});

test("does not pass the non-UUID main-admin identity into UUID attendance filters", async () => {
  let queryValues;
  const pool = {
    async query(_sql, values) {
      queryValues = values;
      return { rows: [] };
    },
  };

  await listWeeklyLiveAttendance(pool, { role: "administrator", id: "super-admin" });

  assert.deepEqual(queryValues, ["administrator", null, null]);
});

test("keeps the authenticated user ID for teacher attendance filtering", async () => {
  let queryValues;
  const pool = {
    async query(_sql, values) {
      queryValues = values;
      return { rows: [] };
    },
  };
  const teacherId = "ef82b0c1-8702-4c64-91ce-e596d28c36b1";

  await listWeeklyLiveAttendance(pool, { role: "teacher", id: teacherId });

  assert.deepEqual(queryValues, ["teacher", teacherId, null]);
});

test("limits attendance to the selected programme", async () => {
  let queryValues;
  const pool = {
    async query(_sql, values) {
      queryValues = values;
      return { rows: [] };
    },
  };
  const teacherId = "ef82b0c1-8702-4c64-91ce-e596d28c36b1";
  const programmeId = "86cf61d5-8197-4e98-bcef-4ddf2d85f5f2";

  await listWeeklyLiveAttendance(
    pool,
    { role: "teacher", id: teacherId },
    programmeId,
  );

  assert.deepEqual(queryValues, ["teacher", teacherId, programmeId]);
});
