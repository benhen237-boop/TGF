import assert from "node:assert/strict";
import test from "node:test";
import { settleAdminOverviewQueries } from "./admin-overview.js";

test("overview query failures stay isolated from successful results", async () => {
  const results = await settleAdminOverviewQueries({
    students: async () => ({ count: 12 }),
    programmes: async () => {
      throw new Error("forced query failure");
    },
    locations: async () => ({ count: 4 }),
  });

  assert.deepEqual(results.students, { status: "fulfilled", value: { count: 12 } });
  assert.equal(results.programmes.status, "rejected");
  assert.deepEqual(results.locations, { status: "fulfilled", value: { count: 4 } });
});
