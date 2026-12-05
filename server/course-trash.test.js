import test from "node:test";
import assert from "node:assert/strict";

import {
  assertCourseCanBePurged,
  getCourseTrashImpact,
} from "./course-trash.js";

function fakePool(learnerCount, paymentCount) {
  return {
    async query() {
      return {
        rows: [{
          learner_count: learnerCount,
          payment_count: paymentCount,
        }],
      };
    },
  };
}

test("course trash impact reports retained learner and payment history", async () => {
  const impact = await getCourseTrashImpact(fakePool(12, 7), "course-id");
  assert.deepEqual(impact, { learnerCount: 12, paymentCount: 7 });
});

test("permanent course deletion is blocked when learner or payment history exists", async () => {
  await assert.rejects(
    () => assertCourseCanBePurged(fakePool(3, 2), "course-id"),
    /3 learner record\(s\).*2 payment record\(s\)/,
  );
});

test("permanent course deletion is allowed only when no history exists", async () => {
  const impact = await assertCourseCanBePurged(fakePool(0, 0), "course-id");
  assert.deepEqual(impact, { learnerCount: 0, paymentCount: 0 });
});
