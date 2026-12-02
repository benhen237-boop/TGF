import assert from "node:assert/strict";
import test from "node:test";
import {
  createCloudinaryRecordingStorage,
  getRecordingStorageErrorDetails,
  isLegacyCloudinaryRecordingUrl,
  RecordingStorageError,
} from "./recording-storage.js";

const environment = {
  CLOUDINARY_CLOUD_NAME: "recording-test-cloud",
  CLOUDINARY_API_KEY: "test-api-key",
  CLOUDINARY_API_SECRET: "test-api-secret",
  DATABASE_URL: "postgres://test",
};

test("classifies recordings from a different Cloudinary account without mislabeling other URLs", () => {
  assert.equal(
    isLegacyCloudinaryRecordingUrl(
      "https://res.cloudinary.com/legacy-cloud/video/authenticated/upload/recording.mp4",
      "active-cloud",
    ),
    true,
  );
  assert.equal(
    isLegacyCloudinaryRecordingUrl(
      "https://res.cloudinary.com/active-cloud/video/authenticated/upload/recording.mp4",
      "active-cloud",
    ),
    false,
  );
  assert.equal(isLegacyCloudinaryRecordingUrl("https://media.example/recording.mp4", "active-cloud"), false);
  assert.equal(isLegacyCloudinaryRecordingUrl(null, "active-cloud"), false);
});

function createClient(overrides = {}) {
  return {
    config() {},
    utils: {
      api_sign_request: () => "test-signature",
    },
    api: {
      resource: async () => ({
        public_id: "recordings/session",
        resource_type: "video",
        type: "authenticated",
        secure_url: "https://media.example/recording.mp4",
        bytes: 42,
        format: "mp4",
      }),
      ping: async () => ({ status: "ok" }),
    },
    uploader: {
      destroy: async () => ({ result: "ok" }),
    },
    ...overrides,
  };
}

test("creates a provider-neutral upload ticket without exposing the API secret", () => {
  const signedParameters = [];
  const storage = createCloudinaryRecordingStorage({
    client: createClient({
      utils: {
        api_sign_request: (parameters, secret) => {
          signedParameters.push({ parameters, secret });
          return "test-signature";
        },
      },
    }),
    environment,
  });

  const ticket = storage.createUploadTicket("recordings/session");

  assert.equal(ticket.provider, "Cloudinary");
  assert.equal(ticket.publicId, "recordings/session");
  assert.equal(ticket.chunkSizeBytes, 6 * 1024 * 1024);
  assert.equal(ticket.fields.api_key, "test-api-key");
  assert.equal(ticket.fields.signature, "test-signature");
  assert.equal(ticket.headers["Content-Range"], "bytes {start}-{end}/{total}");
  assert.equal(ticket.alreadyUploadedStatus, 409);
  assert.deepEqual(signedParameters, [{
    parameters: {
      public_id: "recordings/session",
      timestamp: ticket.fields.timestamp,
      overwrite: "true",
      type: "authenticated",
    },
    secret: "test-api-secret",
  }]);
  assert.equal(JSON.stringify(ticket).includes("test-api-secret"), false);
});

test("validates the recording asset and classifies a missing asset", async () => {
  const successStorage = createCloudinaryRecordingStorage({
    client: createClient(),
    environment,
  });
  assert.deepEqual(await successStorage.verifyAsset("recordings/session"), {
    secureUrl: "https://media.example/recording.mp4",
    format: "mp4",
    bytes: 42,
  });
  assert.deepEqual(await successStorage.inspectAsset("recordings/session"), {
    exists: true,
    providerStatus: 200,
    message: "Asset found.",
  });

  const missingStorage = createCloudinaryRecordingStorage({
    client: createClient({
      api: {
        resource: async () => {
          throw { error: { http_code: 404, message: "Resource not found" } };
        },
      },
    }),
    environment,
  });
  assert.deepEqual(await missingStorage.inspectAsset("recordings/session"), {
    exists: false,
    providerStatus: 404,
    message: "Resource not found",
  });
  await assert.rejects(missingStorage.verifyAsset("recordings/session"), (error) => {
    assert.ok(error instanceof RecordingStorageError);
    assert.equal(getRecordingStorageErrorDetails(error).http_code, 404);
    return true;
  });
});

test("forwards playback Range requests and preserves partial-content headers", async () => {
  let upstreamRequest;
  const storage = createCloudinaryRecordingStorage({
    client: createClient(),
    environment,
    fetchImplementation: async (url, options) => {
      upstreamRequest = { url, options };
      return new Response("video bytes", {
        status: 206,
        headers: {
          "accept-ranges": "bytes",
          "content-length": "11",
          "content-range": "bytes 10-20/42",
        },
      });
    },
  });

  const response = await storage.getPlaybackResponse(
    new Request("https://app.example/video", { headers: { Range: "bytes=10-20" } }),
    "recordings/session",
    "mp4",
  );

  assert.equal(upstreamRequest.options.headers.get("Range"), "bytes=10-20");
  assert.equal(new URL(upstreamRequest.url).searchParams.get("api_key"), "test-api-key");
  assert.equal(upstreamRequest.url.includes("test-api-secret"), false);
  assert.equal(response.status, 206);
  assert.equal(response.headers.get("content-type"), "video/mp4");
  assert.equal(response.headers.get("content-range"), "bytes 10-20/42");
  assert.equal(response.headers.get("accept-ranges"), "bytes");
  assert.equal(await response.text(), "video bytes");
});
