import test from "node:test";
import assert from "node:assert/strict";
import { resolvePendingReceiptsForManualInstallment } from "./admin-payment-recording.js";

test("manual installment recording rejects matching pending receipts with a history entry", async () => {
  const statements = [];
  const client = {
    async query(sql, values) {
      statements.push({ sql, values });
      if (sql.startsWith("SELECT id")) {
        return { rows: [{ id: "receipt-one" }, { id: "receipt-two" }], rowCount: 2 };
      }
      if (sql.startsWith("SELECT 1")) return { rows: [], rowCount: 0 };
      return { rows: [], rowCount: 2 };
    },
  };

  const result = await resolvePendingReceiptsForManualInstallment(
    client,
    "enrollment-id",
    1,
    "administrator-id",
  );

  assert.deepEqual(result, { error: null, rejectedCount: 2 });
  const rejection = statements.find(({ sql }) => sql.includes("INSERT INTO tgf_payment_review_history"));
  assert.ok(rejection);
  assert.deepEqual(rejection.values[0], ["receipt-one", "receipt-two"]);
  assert.equal(rejection.values[1], "enrollment-id");
  assert.equal(rejection.values[3], "administrator-id");
});

test("manual installment recording stops if the receipt was approved concurrently", async () => {
  let updateAttempted = false;
  const client = {
    async query(sql) {
      if (sql.startsWith("SELECT id")) return { rows: [], rowCount: 0 };
      if (sql.startsWith("SELECT 1")) return { rows: [{ "?column?": 1 }], rowCount: 1 };
      updateAttempted = true;
      return { rows: [], rowCount: 0 };
    },
  };

  const result = await resolvePendingReceiptsForManualInstallment(
    client,
    "enrollment-id",
    1,
    "administrator-id",
  );

  assert.match(result.error, /verified while the manual payment was being recorded/);
  assert.equal(updateAttempted, false);
});

test("manual installment recording leaves unrelated installments unaffected when there are no matching receipts", async () => {
  const client = {
    async query(sql) {
      if (sql.startsWith("SELECT id")) return { rows: [], rowCount: 0 };
      return { rows: [], rowCount: 0 };
    },
  };

  const result = await resolvePendingReceiptsForManualInstallment(
    client,
    "enrollment-id",
    2,
    "administrator-id",
  );

  assert.deepEqual(result, { error: null, rejectedCount: 0 });
});
