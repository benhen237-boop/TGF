import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeMobileMoneyAccount,
  normalizeSalaryPayment,
  validatePaymentDeletionItems,
} from "./payment-feature-validation.js";

const isUuid = (value) => /^[0-9a-f-]{36}$/i.test(value);
const paymentId = "1b359e33-2486-4d18-80c5-55568a5ba0e1";

test("normalizes Cameroon mobile numbers and rejects malformed or duplicate-shaped input", () => {
  const valid = normalizeMobileMoneyAccount({
    providerName: "Orange Money",
    accountHolderName: " TGF Group ",
    phone: "+237 6XX XXX XXX",
  });
  assert.equal(valid.error, "Enter a Cameroon mobile number, for example +237 6XX XXX XXX.");

  const normalized = normalizeMobileMoneyAccount({
    providerName: " Orange Money ",
    accountHolderName: " TGF Group ",
    phone: "+237 699 123 456",
    sortOrder: "2",
  });
  assert.deepEqual(normalized.value, {
    providerName: "Orange Money",
    accountHolderName: "TGF Group",
    phoneE164: "+237699123456",
    isActive: true,
    sortOrder: 2,
  });
  assert.match(normalizeMobileMoneyAccount({
    providerName: "MTN",
    accountHolderName: "TGF",
    phone: "699123456",
  }).error, /Cameroon mobile number/);
});

test("accepts salary amounts with separators and requires a real month format", () => {
  const result = normalizeSalaryPayment({
    teacherId: paymentId,
    amount: "50,000",
    period: "2026-12",
    paymentMethod: "MTN Mobile Money",
  });
  assert.equal(result.value.amount, 50000);
  assert.equal(result.value.periodDate, "2026-12-01");
  assert.equal(normalizeSalaryPayment({
    teacherId: paymentId,
    amount: "10,00x",
    period: "2026-13",
  }).error, "Enter a whole-number salary amount greater than zero.");
});

test("validates bounded, unique payment deletion selections", () => {
  assert.deepEqual(
    validatePaymentDeletionItems([{ id: paymentId, kind: "receipt" }], isUuid).value,
    [{ id: paymentId, kind: "receipt" }],
  );
  assert.equal(
    validatePaymentDeletionItems([paymentId, paymentId], isUuid).error,
    "The selected payment records contain duplicates.",
  );
  assert.match(
    validatePaymentDeletionItems([], isUuid).error,
    /between 1 and 100/,
  );
});
