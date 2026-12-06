import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeApiError } from "./api-errors.js";

test("database and provider errors are never returned to clients", () => {
  for (const message of [
    'column "user_id" is in a primary key',
    "Cloudinary upload failed",
    "invalid input syntax for type uuid",
  ]) {
    assert.equal(
      sanitizeApiError(400, message),
      "We couldn't complete your request. Please try again.",
    );
  }
});

test("server failures are generic while approved sign-in references remain visible", () => {
  assert.equal(
    sanitizeApiError(503, "internal exception text"),
    "We couldn't complete your request. Please try again.",
  );
  assert.equal(
    sanitizeApiError(
      503,
      "We couldn't sign you in right now. Please try again in a moment. (Reference: ABC12345)",
    ),
    "We couldn't sign you in right now. Please try again in a moment. (Reference: ABC12345)",
  );
});

test("friendly client errors remain specific", () => {
  assert.equal(sanitizeApiError(401, "Incorrect email or password."), "Incorrect email or password.");
});
