import assert from "node:assert/strict";
import test from "node:test";
import { getCloudinaryErrorDetails } from "./cloudinary-error.js";

test("normalizes a Cloudinary error whose message contains the provider object", () => {
  assert.deepEqual(getCloudinaryErrorDetails({
    name: "CloudinaryError",
    message: {
      message: "action is disabled for example-cloud",
      http_code: 401,
    },
  }), {
    name: "CloudinaryError",
    http_code: 401,
    code: "401",
    message: "action is disabled for example-cloud",
  });
});

test("serializes structured messages and redacts credentials and signed URLs", () => {
  const details = getCloudinaryErrorDetails({
    name: "CloudinaryError",
    http_code: 401,
    message: {
      reason: "denied",
      api_secret: "credential-value",
      url: "https://api.example.test/video?signature=signed-value",
    },
  }, ["credential-value", "signed-value"]);

  assert.equal(details.name, "CloudinaryError");
  assert.equal(details.http_code, 401);
  assert.match(details.message, /"reason":"denied"/);
  assert.match(details.message, /"api_secret":"\[redacted\]"/);
  assert.doesNotMatch(details.message, /credential-value|signed-value/);
  assert.match(details.message, /\[provider URL\]/);
});
