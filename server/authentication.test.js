import assert from "node:assert/strict";
import test from "node:test";
import { evaluateSignIn, signInServerError } from "./authentication.js";
import { hashPassword } from "./account-security.js";

const password = "test-password-not-used-outside-tests";
const passwordHash = hashPassword(password);

function account(role, overrides = {}) {
  return {
    id: `${role}-id`,
    role,
    password_hash: passwordHash,
    is_frozen: false,
    account_status: "active",
    ...overrides,
  };
}

test("approved accounts across roles can sign in", () => {
  for (const role of ["administrator", "teacher", "learner"]) {
    assert.equal(evaluateSignIn(account(role), password).status, 200);
  }
});

test("pending teacher and learner accounts can sign in", () => {
  for (const role of ["teacher", "learner"]) {
    assert.equal(evaluateSignIn(account(role, { account_status: "pending" }), password).status, 200);
  }
});

test("wrong password returns the standard credential message", () => {
  assert.deepEqual(evaluateSignIn(account("teacher"), "wrong-password"), {
    status: 401,
    error: "Incorrect email or password.",
  });
  assert.equal(evaluateSignIn(null, password).status, 401);
});

test("suspended and rejected accounts receive clear forbidden responses", () => {
  assert.equal(evaluateSignIn(account("teacher", { is_frozen: true }), password).status, 403);
  assert.equal(evaluateSignIn(account("learner", { account_status: "rejected" }), password).status, 403);
});

test("a database sign-in failure gets a safe reference response and server detail", () => {
  const databaseError = Object.assign(
    new Error('column "user_id" is in a primary key'),
    { code: "XX000" },
  );
  const failure = signInServerError("ABC12345", databaseError);
  assert.equal(failure.status, 503);
  assert.match(failure.error, /Reference: ABC12345/);
  assert.doesNotMatch(failure.error, /column|user_id|SQL|password/i);
  assert.equal(failure.errorCode, "XX000");
  assert.match(failure.errorMessage, /column "user_id"/);
});
