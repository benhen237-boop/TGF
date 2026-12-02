const DATABASE_NAME = "tgf-live-recording-queue";
const DATABASE_VERSION = 3;
const CHUNKS_STORE = "chunks";
const SESSIONS_STORE = "sessions";
const SYNC_TAG = "tgf-live-recording-upload";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(CHUNKS_STORE)) {
        const chunks = database.createObjectStore(CHUNKS_STORE, { keyPath: "key" });
        chunks.createIndex("sessionId", "sessionId", { unique: false });
      } else {
        const transaction = request.transaction;
        if (transaction && !transaction.objectStore(CHUNKS_STORE).indexNames.contains("sessionId")) {
          transaction.objectStore(CHUNKS_STORE).createIndex("sessionId", "sessionId", { unique: false });
        }
      }
      if (!database.objectStoreNames.contains(SESSIONS_STORE)) {
        database.createObjectStore(SESSIONS_STORE, { keyPath: "sessionId" });
      }
    };
    request.onerror = () => reject(request.error || new Error("Recording storage is unavailable."));
    request.onsuccess = () => resolve(request.result);
  });
}

async function getSessions() {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction(SESSIONS_STORE, "readonly")
        .objectStore(SESSIONS_STORE).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Pending recordings could not be loaded."));
    });
  } finally {
    database.close();
  }
}

async function getSession(sessionId) {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction(SESSIONS_STORE, "readonly")
        .objectStore(SESSIONS_STORE).get(sessionId);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error("The recording session could not be loaded."));
    });
  } finally {
    database.close();
  }
}

async function updateSession(sessionId, updates) {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(SESSIONS_STORE, "readwrite");
      const store = transaction.objectStore(SESSIONS_STORE);
      let updated = null;
      const request = store.get(sessionId);
      request.onsuccess = () => {
        if (!request.result) {
          transaction.abort();
          return;
        }
        updated = { ...request.result, ...updates };
        store.put(updated);
      };
      transaction.oncomplete = () => resolve(updated);
      transaction.onerror = () => reject(transaction.error || new Error("Recording upload state could not be saved."));
      transaction.onabort = () => reject(transaction.error || new Error("Recording upload state could not be saved."));
    });
  } finally {
    database.close();
  }
}

async function claimSession(sessionId) {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(SESSIONS_STORE, "readwrite");
      const store = transaction.objectStore(SESSIONS_STORE);
      let claimed = false;
      const request = store.get(sessionId);
      request.onsuccess = () => {
        const session = request.result;
        if (!session || (session.uploadLeaseUntil || 0) > Date.now()) return;
        session.uploadLeaseUntil = Date.now() + 900_000;
        store.put(session);
        claimed = true;
      };
      transaction.oncomplete = () => resolve(claimed);
      transaction.onerror = () => reject(transaction.error || new Error("Recording upload could not be claimed."));
      transaction.onabort = () => reject(transaction.error || new Error("Recording upload could not be claimed."));
    });
  } finally {
    database.close();
  }
}

async function getChunks(sessionId) {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction(CHUNKS_STORE, "readonly")
        .objectStore(CHUNKS_STORE).index("sessionId").getAll(sessionId);
      request.onsuccess = () => resolve(request.result.sort((left, right) => left.chunkNumber - right.chunkNumber));
      request.onerror = () => reject(request.error || new Error("Recording chunks could not be loaded."));
    });
  } finally {
    database.close();
  }
}

async function restoreSessionFromChunks(sessionId, chunks) {
  if (!chunks.length) return null;
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(SESSIONS_STORE, "readwrite");
      const store = transaction.objectStore(SESSIONS_STORE);
      let session = null;
      const request = store.get(sessionId);
      request.onsuccess = () => {
        session = request.result || {
          sessionId,
          lastChunkNumber: chunks.reduce((latest, chunk) => Math.max(latest, chunk.chunkNumber), 0),
          lastElapsedSeconds: chunks.reduce((latest, chunk) => Math.max(latest, chunk.elapsedSeconds), 0),
          totalBytes: chunks.reduce((total, chunk) => total + chunk.blob.size, 0),
          startedAt: Date.now(),
          finalizePending: true,
          mimeType: chunks.find((chunk) => chunk.blob.type)?.blob.type || "video/webm",
          endClassPending: true,
          cancelClassPending: false,
          classWasLive: true,
        };
        if (!request.result) store.put(session);
      };
      transaction.oncomplete = () => resolve(session);
      transaction.onerror = () => reject(transaction.error || new Error("The orphaned recording could not be restored."));
      transaction.onabort = () => reject(transaction.error || new Error("The orphaned recording could not be restored."));
    });
  } finally {
    database.close();
  }
}

async function clearSession(sessionId) {
  const database = await openDatabase();
  try {
    await new Promise((resolve, reject) => {
      const transaction = database.transaction([CHUNKS_STORE, SESSIONS_STORE], "readwrite");
      const chunks = transaction.objectStore(CHUNKS_STORE);
      const cursorRequest = chunks.index("sessionId").openKeyCursor(sessionId);
      cursorRequest.onsuccess = () => {
        const cursor = cursorRequest.result;
        if (!cursor) return;
        chunks.delete(cursor.primaryKey);
        cursor.continue();
      };
      transaction.objectStore(SESSIONS_STORE).delete(sessionId);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error("Uploaded recording could not be cleared."));
      transaction.onabort = () => reject(transaction.error || new Error("Uploaded recording could not be cleared."));
    });
  } finally {
    database.close();
  }
}

async function notifyClients(type, sessionId, details = {}) {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const client of windows) client.postMessage({ type, sessionId, ...details });
}

function getRecordingMetrics(session, totalBytes) {
  return {
    totalBytes,
    rangeCount: session.uploadRangeCount || 0,
    signDurationMs: session.signatureDurationMs || 0,
    uploadDurationMs: session.uploadDurationMs || 0,
  };
}

async function completeRecording(sessionId, session, totalBytes) {
  await requestJson(`/api/collaboration/sessions/${encodeURIComponent(sessionId)}/recording-complete`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ metrics: getRecordingMetrics(session, totalBytes) }),
  });
}

async function requestJson(url, init = {}) {
  const response = await fetch(url, {
    credentials: "include",
    cache: "no-store",
    ...init,
  });
  let result = {};
  try {
    result = await response.json();
  } catch {
    if (response.ok) throw new Error("The class service returned an invalid response.");
  }
  if (!response.ok) throw new Error(result.error || `The class request failed (${response.status}).`);
  return result;
}

async function uploadSession(sessionId, force = false) {
  if (!(await claimSession(sessionId))) return;
  try {
    let session = await getSession(sessionId);
    if (!session) return;
    if (!session.finalizePending) return;
    if (!force && (session.nextRetryAt || 0) > Date.now()) return;
    if ((session.uploadId && session.uploadProtocolVersion !== 1) ||
        (session.uploadPendingStart !== null && session.uploadPendingStart !== undefined)) {
      session = await updateSession(sessionId, {
        uploadId: crypto.randomUUID(),
        uploadProtocolVersion: 1,
        uploadedBytes: 0,
        uploadConfirmed: false,
        uploadPendingStart: null,
      });
    }
    const chunks = await getChunks(sessionId);
    const endAction = session.cancelClassPending ? "cancel" : session.endClassPending ? "end" : null;
    if (endAction) {
      if (chunks.length === 0 && session.classWasLive) {
        await requestJson(`/api/collaboration/sessions/${encodeURIComponent(sessionId)}/start`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ recordingAvailable: false }),
        });
      }
      await requestJson(`/api/collaboration/sessions/${encodeURIComponent(sessionId)}/${endAction}`, { method: "POST" });
      session = await updateSession(sessionId, { endClassPending: false, cancelClassPending: false });
      await notifyClients(endAction === "cancel" ? "class-cancelled" : "class-ended", sessionId);
    }
    await notifyClients("recording-uploading", sessionId);
    if (chunks.length === 0) {
      if (session.lastChunkNumber > 0) {
        await completeRecording(sessionId, session, session.totalBytes || 0);
        await clearSession(sessionId);
        await notifyClients("recording-uploaded", sessionId);
        return;
      }
      await clearSession(sessionId);
      return;
    }
    const mimeType = session.mimeType || chunks.find((chunk) => chunk.blob.type)?.blob.type || "video/webm";
    const file = new Blob(chunks.map((chunk) => chunk.blob), { type: mimeType });
    const signStartedAt = performance.now();
    const signature = await requestJson(
      `/api/collaboration/sessions/${encodeURIComponent(sessionId)}/recording-signature`,
      { method: "POST" },
    );
    const signatureDurationMs = Math.round(performance.now() - signStartedAt);
    session = await updateSession(sessionId, {
      signatureDurationMs: (session.signatureDurationMs || 0) + signatureDurationMs,
    });
    if (signature.alreadyFinalized) {
      await completeRecording(sessionId, session, session.totalBytes || 0);
      await clearSession(sessionId);
      await notifyClients("recording-uploaded", sessionId);
      return;
    }
    const upload = signature.upload;
    if (!upload ||
        !upload.url ||
        !upload.publicId ||
        !upload.method ||
        !Number.isInteger(upload.alreadyUploadedStatus) ||
        !Number.isInteger(upload.chunkSizeBytes) ||
        upload.chunkSizeBytes < 5000000 ||
        !upload.fileFieldName ||
        !upload.fields ||
        !upload.headers ||
        !upload.response?.doneField ||
        !upload.response?.assetIdField) {
      throw new Error("Recording storage returned an invalid upload instruction.");
    }
    const uploadId = session.uploadId || crypto.randomUUID();
    let uploadedBytes = Math.min(session.uploadedBytes || 0, file.size);
    let uploadResult = session.uploadConfirmed && uploadedBytes === file.size
      ? {
        [upload.response.assetIdField]: upload.publicId,
        [upload.response.doneField]: true,
      }
      : null;
    session = await updateSession(sessionId, {
      uploadId,
      uploadProtocolVersion: 1,
      uploadedBytes,
      mimeType,
      uploadLeaseUntil: Date.now() + 900_000,
    });
    const chunkSize = upload.chunkSizeBytes;
    await notifyClients("recording-progress", sessionId, { progress: Math.round((uploadedBytes / file.size) * 100) });

    while (uploadedBytes < file.size) {
      const start = uploadedBytes;
      const end = Math.min(start + chunkSize, file.size);
      const filePart = file.slice(start, end, mimeType);
      const form = new FormData();
      form.append(upload.fileFieldName, filePart, mimeType.includes("mp4") ? "recording.mp4" : "recording.webm");
      for (const [name, value] of Object.entries(upload.fields)) form.append(name, value);
      const templateValues = {
        start: String(start),
        end: String(end - 1),
        total: String(end === file.size ? file.size : -1),
        uploadId,
      };
      const headers = Object.fromEntries(
        Object.entries(upload.headers).map(([name, value]) => [
          name,
          value.replace(/\{(start|end|total|uploadId)\}/g, (_match, key) => templateValues[key]),
        ]),
      );
      session = await updateSession(sessionId, {
        uploadPendingStart: start,
        uploadLeaseUntil: Date.now() + 900_000,
      });
      const rangeStartedAt = performance.now();
      const response = await fetch(upload.url, {
        method: upload.method,
        headers,
        body: form,
      });
      if (response.status === upload.alreadyUploadedStatus) {
        await completeRecording(sessionId, session, file.size);
        await clearSession(sessionId);
        await notifyClients("recording-uploaded", sessionId);
        return;
      }
      let result = {};
      try {
        result = await response.json();
      } catch {
        if (response.ok) throw new Error("Recording storage returned an invalid upload response.");
      }
      if (!response.ok) {
        const providerError = result.error &&
            typeof result.error === "object" &&
            "message" in result.error &&
            typeof result.error.message === "string"
          ? result.error.message
          : null;
        const error = new Error(
          typeof providerError === "string" && providerError
            ? providerError
            : `Storage provider rejected the upload (${response.status}).`,
        );
        error.name = "RecordingStorageProviderError";
        throw error;
      }
      uploadResult = result;
      uploadedBytes = end;
      const uploadDurationMs = Math.max(0, Math.round(performance.now() - rangeStartedAt));
      session = await updateSession(sessionId, {
        uploadedBytes,
        uploadConfirmed:
          result[upload.response.doneField] === true &&
          result[upload.response.assetIdField] === upload.publicId,
        uploadPendingStart: null,
        uploadRangeCount: (session.uploadRangeCount || 0) + 1,
        uploadDurationMs: (session.uploadDurationMs || 0) + uploadDurationMs,
        retryCount: 0,
        nextRetryAt: 0,
        uploadLeaseUntil: Date.now() + 900_000,
      });
      const speedBytesPerSecond = uploadDurationMs > 0 ? Math.round((end - start) * 1000 / uploadDurationMs) : 0;
      await notifyClients("recording-progress", sessionId, {
        progress: Math.round((uploadedBytes / file.size) * 100),
        speedBytesPerSecond,
        etaSeconds: speedBytesPerSecond > 0 ? Math.ceil((file.size - uploadedBytes) / speedBytesPerSecond) : null,
      });
    }

    if (!uploadResult ||
        uploadResult[upload.response.doneField] !== true ||
        uploadResult[upload.response.assetIdField] !== upload.publicId) {
      throw new Error("Recording storage did not confirm the completed upload.");
    }
    await notifyClients("recording-processing", sessionId);
    await completeRecording(sessionId, session, file.size);
    await clearSession(sessionId);
    await notifyClients("recording-uploaded", sessionId);
  } catch (error) {
    const session = await getSession(sessionId).catch(() => null);
    const message = error instanceof Error ? error.message : "The recording upload failed.";
    const providerUnavailable = error?.name === "RecordingStorageProviderError";
    let retryAt = 0;
    if (session) {
      const retryCount = (session.retryCount || 0) + 1;
      const delay = Math.min(1000 * (2 ** Math.min(retryCount - 1, 5)), 30_000);
      retryAt = Date.now() + delay;
      await updateSession(sessionId, {
        retryCount,
        nextRetryAt: retryAt,
        uploadLeaseUntil: 0,
      }).catch(() => undefined);
    }
    await notifyClients("recording-upload-failed", sessionId, {
      message,
      providerUnavailable,
      retryAt,
    });
    throw error;
  } finally {
    await updateSession(sessionId, { uploadLeaseUntil: 0 }).catch(() => undefined);
  }
}

self.addEventListener("sync", (event) => {
  if (event.tag !== SYNC_TAG) return;
  event.waitUntil((async () => {
    const sessions = (await getSessions()).sort((left, right) => left.startedAt - right.startedAt);
    for (const session of sessions) {
      if (!session.finalizePending) continue;
      try {
        await uploadSession(session.sessionId);
      } catch (error) {
        console.warn("[live-class-recording] background upload will retry", session.sessionId, error);
      }
    }
  })());
});

self.addEventListener("message", (event) => {
  const message = event.data;
  if (message?.type !== "retry-recording" ||
      typeof message.sessionId !== "string" ||
      message.sessionId.length > 80) return;
  event.waitUntil((async () => {
    let uploadStarted = false;
    try {
      let session = await getSession(message.sessionId);
      if (!session) {
        session = await restoreSessionFromChunks(message.sessionId, await getChunks(message.sessionId));
      }
      if (!session) {
        try {
          await requestJson(
            `/api/collaboration/sessions/${encodeURIComponent(message.sessionId)}/recording-complete`,
            { method: "POST" },
          );
        } catch (error) {
          const detail = error instanceof Error ? error.message : "Server finalization failed.";
          throw new Error(`No local recording chunks are queued in this browser. Server finalization failed: ${detail}`);
        }
        await notifyClients("recording-uploaded", message.sessionId);
        return;
      }
      await updateSession(message.sessionId, { finalizePending: true, nextRetryAt: 0 });
      uploadStarted = true;
      await uploadSession(message.sessionId, true);
    } catch (error) {
      if (!uploadStarted) {
        const detail = error instanceof Error ? error.message : "The recording could not be retried.";
        await notifyClients("recording-upload-failed", message.sessionId, { message: detail, retryAt: 0 });
      }
      console.error("[live-class-recording] manual retry failed", message.sessionId, error);
    }
  })());
});