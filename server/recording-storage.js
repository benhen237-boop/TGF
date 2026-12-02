import { v2 as cloudinary } from "cloudinary";
import { getCloudinaryErrorDetails } from "./cloudinary-error.js";

const UPLOAD_CHUNK_SIZE_BYTES = 6 * 1024 * 1024;
const RECORDING_ENVIRONMENT_VARIABLES = [
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
];

export class RecordingStorageError extends Error {
  constructor(message, {
    provider = "Cloudinary",
    providerErrorName = "RecordingStorageError",
    providerStatus = null,
    providerMessage = message,
    code = "RECORDING_STORAGE_ERROR",
  } = {}) {
    super(message);
    this.name = "RecordingStorageError";
    this.provider = provider;
    this.providerErrorName = providerErrorName;
    this.providerStatus = providerStatus;
    this.providerMessage = providerMessage;
    this.code = code;
  }
}

function getErrorDetails(error, secrets) {
  return getCloudinaryErrorDetails(error, secrets);
}

export function getRecordingStorageErrorDetails(error) {
  if (error instanceof RecordingStorageError) {
    return {
      provider: error.provider,
      name: error.providerErrorName,
      http_code: error.providerStatus,
      code: error.code,
      message: error.providerMessage,
    };
  }
  const details = getErrorDetails(error, [
    process.env.CLOUDINARY_API_SECRET,
    process.env.CLOUDINARY_API_KEY,
    process.env.DATABASE_URL,
  ]);
  return { provider: "Cloudinary", ...details };
}

export function isLegacyCloudinaryRecordingUrl(recordingUrl, activeCloudName = process.env.CLOUDINARY_CLOUD_NAME) {
  if (typeof recordingUrl !== "string" || !recordingUrl.trim() ||
      typeof activeCloudName !== "string" || !activeCloudName.trim()) {
    return false;
  }
  try {
    const url = new URL(recordingUrl);
    if (url.protocol !== "https:") return false;
    const path = url.pathname.split("/").filter(Boolean);
    const cloudName = url.hostname === "res.cloudinary.com"
      ? path[0]
      : url.hostname === "api.cloudinary.com" && path[0] === "v1_1"
        ? path[1]
        : null;
    return Boolean(cloudName && cloudName.toLowerCase() !== activeCloudName.trim().toLowerCase());
  } catch {
    return false;
  }
}

function normalizeProviderError(error, operation, secrets, statusOverride = null) {
  if (error instanceof RecordingStorageError) return error;
  const details = getErrorDetails(error, secrets);
  const providerStatus = details.http_code ?? statusOverride;
  return new RecordingStorageError(`${operation}: ${details.message}`, {
    provider: "Cloudinary",
    providerErrorName: details.name,
    providerStatus,
    providerMessage: details.message,
    code: details.code,
  });
}

function parseRecordingAsset(asset, expectedPublicId) {
  const format = typeof asset?.format === "string" ? asset.format.toLowerCase() : "";
  if (!asset || typeof asset !== "object" ||
      asset.public_id !== expectedPublicId ||
      asset.resource_type !== "video" ||
      asset.type !== "authenticated" ||
      typeof asset.secure_url !== "string" ||
      typeof asset.bytes !== "number" ||
      asset.bytes <= 0 ||
      (format !== "mp4" && format !== "webm")) {
    return null;
  }
  try {
    if (new URL(asset.secure_url).protocol !== "https:") return null;
  } catch {
    return null;
  }
  return {
    secureUrl: asset.secure_url,
    format,
    bytes: asset.bytes,
  };
}

export function createCloudinaryRecordingStorage({
  client = cloudinary,
  environment = process.env,
  fetchImplementation = fetch,
} = {}) {
  const secrets = [
    environment.CLOUDINARY_API_SECRET,
    environment.CLOUDINARY_API_KEY,
    environment.DATABASE_URL,
  ];

  function getMissingConfiguration() {
    return RECORDING_ENVIRONMENT_VARIABLES.filter((name) =>
      !environment[name]?.trim());
  }

  function getCredentials() {
    const missing = getMissingConfiguration();
    if (missing.length) {
      throw new RecordingStorageError(
        `Recording storage is not configured. Missing: ${missing.join(", ")}.`,
        { providerStatus: 503, code: "RECORDING_STORAGE_NOT_CONFIGURED" },
      );
    }
    client.config({
      cloud_name: environment.CLOUDINARY_CLOUD_NAME,
      api_key: environment.CLOUDINARY_API_KEY,
      api_secret: environment.CLOUDINARY_API_SECRET,
      secure: true,
    });
    return {
      cloudName: environment.CLOUDINARY_CLOUD_NAME,
      apiKey: environment.CLOUDINARY_API_KEY,
      apiSecret: environment.CLOUDINARY_API_SECRET,
    };
  }

  return {
    providerName: "Cloudinary",
    providerId: "cloudinary",
    getMissingConfiguration,

    createUploadTicket(publicId) {
      const { cloudName, apiKey, apiSecret } = getCredentials();
      const timestamp = String(Math.floor(Date.now() / 1000));
      const fields = {
        api_key: apiKey,
        timestamp,
        public_id: publicId,
        overwrite: "true",
        type: "authenticated",
      };
      try {
        const signature = client.utils.api_sign_request(
          {
            public_id: fields.public_id,
            timestamp: fields.timestamp,
            overwrite: fields.overwrite,
            type: fields.type,
          },
          apiSecret,
        );
        fields.signature = signature;
      } catch (error) {
        throw normalizeProviderError(error, "Recording upload authorization failed", secrets);
      }

      return {
        provider: "Cloudinary",
        publicId,
        url: `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/video/upload`,
        method: "POST",
        fileFieldName: "file",
        fields,
        chunkSizeBytes: UPLOAD_CHUNK_SIZE_BYTES,
        headers: {
          "Content-Range": "bytes {start}-{end}/{total}",
          "X-Unique-Upload-Id": "{uploadId}",
        },
        alreadyUploadedStatus: 409,
        response: {
          doneField: "done",
          assetIdField: "public_id",
        },
      };
    },

    async uploadRange(publicId, uploadId, start, end, total, file) {
      const ticket = this.createUploadTicket(publicId);
      const form = new FormData();
      form.append(ticket.fileFieldName, file, file.name || "recording.webm");
      for (const [name, value] of Object.entries(ticket.fields)) form.append(name, value);
      const headers = new Headers({
        "Content-Range": `bytes ${start}-${end}/${total}`,
        "X-Unique-Upload-Id": uploadId,
      });
      let response;
      try {
        response = await fetchImplementation(ticket.url, {
          method: ticket.method,
          headers,
          body: form,
          signal: AbortSignal.timeout(15 * 60 * 1000),
        });
      } catch (error) {
        throw normalizeProviderError(error, "Recording upload failed", secrets);
      }
      let body = {};
      try {
        body = await response.json();
      } catch {
        if (response.ok) {
          throw new RecordingStorageError("The completed video could not be verified.", {
            providerStatus: 502,
            code: "RECORDING_UPLOAD_INVALID_RESPONSE",
          });
        }
      }
      if (!response.ok && response.status !== ticket.alreadyUploadedStatus) {
        const providerError = body && typeof body === "object" && "error" in body
          ? body.error
          : response.statusText || "The video upload failed.";
        throw normalizeProviderError(providerError, "Recording upload failed", secrets, response.status);
      }
      return {
        status: response.status,
        done: body?.[ticket.response.doneField] === true &&
          body?.[ticket.response.assetIdField] === publicId,
      };
    },

    async inspectAsset(publicId) {
      const { apiKey, apiSecret } = getCredentials();
      try {
        await client.api.resource(publicId, {
          resource_type: "video",
          type: "authenticated",
        });
        return { exists: true, providerStatus: 200, message: "Asset found." };
      } catch (error) {
        const normalized = normalizeProviderError(
          error,
          "Recording asset verification failed",
          [apiSecret, apiKey, environment.DATABASE_URL],
        );
        if (normalized.providerStatus === 404) {
          return {
            exists: false,
            providerStatus: 404,
            message: normalized.providerMessage,
          };
        }
        throw normalized;
      }
    },

    async verifyAsset(publicId) {
      const { apiKey, apiSecret } = getCredentials();
      try {
        const asset = await client.api.resource(publicId, {
          resource_type: "video",
          type: "authenticated",
        });
        return parseRecordingAsset(asset, publicId);
      } catch (error) {
        throw normalizeProviderError(
          error,
          "Recording asset verification failed",
          [apiSecret, apiKey, environment.DATABASE_URL],
        );
      }
    },

    async healthCheck() {
      const { apiKey, apiSecret } = getCredentials();
      try {
        return await client.api.ping();
      } catch (error) {
        throw normalizeProviderError(
          error,
          "Cloudinary health check failed",
          [apiSecret, apiKey, environment.DATABASE_URL],
        );
      }
    },

    async getPlaybackResponse(request, publicId, format) {
      const { cloudName, apiKey, apiSecret } = getCredentials();
      const timestamp = String(Math.floor(Date.now() / 1000));
      const parameters = {
        public_id: publicId,
        format,
        type: "authenticated",
        timestamp,
        expires_at: String(Math.floor(Date.now() / 1000) + 60),
      };
      let signature;
      try {
        signature = client.utils.api_sign_request(parameters, apiSecret);
      } catch (error) {
        throw normalizeProviderError(error, "Recording playback signing failed", secrets);
      }
      const query = new URLSearchParams({
        ...parameters,
        api_key: apiKey,
        signature,
      });
      const headers = new Headers();
      const range = request.headers.get("range");
      if (range) headers.set("Range", range);

      let upstream;
      try {
        upstream = await fetchImplementation(
          `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/video/download?${query}`,
          { headers, signal: AbortSignal.timeout(30000), redirect: "follow" },
        );
      } catch (error) {
        throw normalizeProviderError(error, "Recording playback request failed", secrets);
      }
      if (!upstream.ok) {
        let providerError;
        try {
          const body = await upstream.json();
          providerError = body && typeof body === "object" && "error" in body ? body.error : body;
        } catch {
          providerError = upstream.statusText || "Cloudinary rejected the playback request.";
        }
        throw normalizeProviderError(
          providerError,
          "Cloudinary playback failed",
          secrets,
          upstream.status,
        );
      }
      if (!upstream.body) {
        throw new RecordingStorageError("Cloudinary returned no playable video data.", {
          providerStatus: 502,
          code: "CLOUDINARY_EMPTY_PLAYBACK_RESPONSE",
        });
      }
      const responseHeaders = new Headers({
        "Cache-Control": "private, no-store",
        "Content-Type": format === "webm" ? "video/webm" : "video/mp4",
        "X-Content-Type-Options": "nosniff",
      });
      for (const name of ["content-length", "content-range", "accept-ranges"]) {
        const value = upstream.headers.get(name);
        if (value) responseHeaders.set(name, value);
      }
      return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
    },

    async deleteAssets(publicIds) {
      const uniquePublicIds = [...new Set(
        publicIds.filter((publicId) => typeof publicId === "string" && publicId),
      )];
      if (!uniquePublicIds.length) {
        return { deletedPublicIds: [], notFoundPublicIds: [], skippedPublicIds: [] };
      }
      const { apiKey, apiSecret } = getCredentials();
      const deletedPublicIds = [];
      const notFoundPublicIds = [];
      const skippedPublicIds = [];
      for (const publicId of uniquePublicIds) {
        let result;
        try {
          result = await client.uploader.destroy(publicId, {
            resource_type: "video",
            type: "authenticated",
            invalidate: true,
          });
        } catch (error) {
          const normalized = normalizeProviderError(
            error,
            "Recording asset deletion failed",
            [apiSecret, apiKey, environment.DATABASE_URL],
          );
          if (normalized.providerStatus === 404) {
            notFoundPublicIds.push(publicId);
            continue;
          }
          if (normalized.providerStatus === 401) {
            skippedPublicIds.push(publicId);
            continue;
          }
          throw normalized;
        }
        if (result?.result === "ok") {
          deletedPublicIds.push(publicId);
        } else if (result?.result === "not found") {
          notFoundPublicIds.push(publicId);
        } else {
          throw new RecordingStorageError("A recording video could not be permanently deleted.", {
            code: "RECORDING_ASSET_DELETE_FAILED",
          });
        }
      }
      return { deletedPublicIds, notFoundPublicIds, skippedPublicIds };
    },
  };
}

export const recordingStorage = createCloudinaryRecordingStorage();
