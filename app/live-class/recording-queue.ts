export interface QueuedRecordingChunk {
  key: string;
  sessionId: string;
  chunkNumber: number;
  elapsedSeconds: number;
  blob: Blob;
}

export interface RecordingQueueSession {
  sessionId: string;
  lastChunkNumber: number;
  lastElapsedSeconds: number;
  startedAt: number;
  finalizePending: boolean;
  totalBytes?: number;
  mimeType?: string;
  uploadId?: string;
  uploadProtocolVersion?: number;
  uploadedBytes?: number;
  uploadConfirmed?: boolean;
  uploadRangeCount?: number;
  signatureDurationMs?: number;
  uploadDurationMs?: number;
  uploadPendingStart?: number | null;
  retryCount?: number;
  nextRetryAt?: number;
  uploadLeaseUntil?: number;
  endClassPending?: boolean;
  cancelClassPending?: boolean;
  classWasLive?: boolean;
}

const DATABASE_NAME = "tgf-live-recording-queue";
const DATABASE_VERSION = 3;
const CHUNKS_STORE = "chunks";
const SESSIONS_STORE = "sessions";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(CHUNKS_STORE)) {
        const chunks = database.createObjectStore(CHUNKS_STORE, { keyPath: "key" });
        chunks.createIndex("sessionId", "sessionId", { unique: false });
      }
      if (!database.objectStoreNames.contains(SESSIONS_STORE)) {
        database.createObjectStore(SESSIONS_STORE, { keyPath: "sessionId" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("The recording queue could not be opened."));
    request.onblocked = () => reject(new Error("The recording queue is blocked by another browser tab."));
  });
}

function chunkKey(sessionId: string, chunkNumber: number): string {
  return `${sessionId}:${String(chunkNumber).padStart(10, "0")}`;
}

export async function ensureRecordingQueueSession(sessionId: string): Promise<RecordingQueueSession> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(SESSIONS_STORE, "readwrite");
      const store = transaction.objectStore(SESSIONS_STORE);
      let session: RecordingQueueSession | undefined;
      const request = store.get(sessionId);
      request.onsuccess = () => {
        session = request.result as RecordingQueueSession | undefined;
        if (!session) {
          session = {
            sessionId,
            lastChunkNumber: 0,
            lastElapsedSeconds: 0,
            startedAt: Date.now(),
            finalizePending: false,
          };
          store.put(session);
        }
      };
      transaction.oncomplete = () => {
        if (session) resolve(session);
        else reject(new Error("The recording queue session could not be initialized."));
      };
      transaction.onerror = () => reject(transaction.error || new Error("The recording queue session could not be initialized."));
      transaction.onabort = () => reject(transaction.error || new Error("The recording queue session was interrupted."));
    });
  } finally {
    database.close();
  }
}

export async function queueRecordingChunk(
  sessionId: string,
  chunkNumber: number,
  elapsedSeconds: number,
  blob: Blob,
): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction([CHUNKS_STORE, SESSIONS_STORE], "readwrite");
      const sessionStore = transaction.objectStore(SESSIONS_STORE);
      const chunkStore = transaction.objectStore(CHUNKS_STORE);
      let failure: Error | DOMException | null = null;
      const key = chunkKey(sessionId, chunkNumber);
      const existingRequest = chunkStore.get(key);
      existingRequest.onerror = () => {
        failure = existingRequest.error;
      };
      existingRequest.onsuccess = () => {
        const isNewChunk = !existingRequest.result;
        const chunkRequest = chunkStore.put({
          key,
          sessionId,
          chunkNumber,
          elapsedSeconds,
          blob,
        } satisfies QueuedRecordingChunk);
        chunkRequest.onerror = () => {
          failure = chunkRequest.error;
        };
        const sessionRequest = sessionStore.get(sessionId);
        sessionRequest.onerror = () => {
          failure = sessionRequest.error;
        };
        sessionRequest.onsuccess = () => {
          const session = sessionRequest.result as RecordingQueueSession | undefined;
          if (!session) {
            failure = new Error("The recording session is missing from local storage.");
            transaction.abort();
            return;
          }
          session.lastChunkNumber = Math.max(session.lastChunkNumber, chunkNumber);
          session.lastElapsedSeconds = Math.max(session.lastElapsedSeconds, elapsedSeconds);
          if (isNewChunk) session.totalBytes = (session.totalBytes || 0) + blob.size;
          const updateRequest = sessionStore.put(session);
          updateRequest.onerror = () => {
            failure = updateRequest.error;
          };
        };
      };
      transaction.oncomplete = () => resolve();
      const rejectWrite = () => {
        failure ||= transaction.error;
        const details = failure ? `${failure.name}: ${failure.message}` : "IndexedDB transaction aborted.";
        reject(new Error(`The recording chunk could not be saved locally (${details}).`));
      };
      transaction.onerror = rejectWrite;
      transaction.onabort = rejectWrite;
    });
  } finally {
    database.close();
  }
}

export async function getQueuedRecordingChunks(sessionId: string): Promise<QueuedRecordingChunk[]> {
  const database = await openDatabase();
  try {
    const chunks = await new Promise<QueuedRecordingChunk[]>((resolve, reject) => {
      const transaction = database.transaction(CHUNKS_STORE, "readonly");
      const request = transaction.objectStore(CHUNKS_STORE).index("sessionId").getAll(sessionId);
      let result: QueuedRecordingChunk[] = [];
      request.onsuccess = () => {
        result = request.result as QueuedRecordingChunk[];
      };
      request.onerror = () => reject(request.error || new Error("The pending recording chunks could not be loaded."));
      transaction.oncomplete = () => resolve(result.sort((left, right) => left.chunkNumber - right.chunkNumber));
      transaction.onerror = () => reject(transaction.error || new Error("The pending recording chunks could not be loaded."));
      transaction.onabort = () => reject(transaction.error || new Error("The pending recording chunks could not be loaded."));
    });
    return chunks;
  } finally {
    database.close();
  }
}

export async function removeQueuedRecordingChunk(key: string): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(CHUNKS_STORE, "readwrite");
      transaction.objectStore(CHUNKS_STORE).delete(key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error("The uploaded recording chunk could not be removed from the local queue."));
      transaction.onabort = () => reject(transaction.error || new Error("The uploaded recording chunk could not be removed from the local queue."));
    });
  } finally {
    database.close();
  }
}

export async function markRecordingQueueFinalizing(sessionId: string): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(SESSIONS_STORE, "readwrite");
      const store = transaction.objectStore(SESSIONS_STORE);
      const request = store.get(sessionId);
      request.onsuccess = () => {
        const session = request.result as RecordingQueueSession | undefined;
        if (!session) {
          transaction.abort();
          return;
        }
        session.finalizePending = true;
        store.put(session);
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error("The recording could not be marked for final upload."));
      transaction.onabort = () => reject(transaction.error || new Error("The recording could not be marked for final upload."));
    });
  } finally {
    database.close();
  }
}

export async function getRecordingQueueSession(sessionId: string): Promise<RecordingQueueSession | null> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(SESSIONS_STORE, "readonly");
      const request = transaction.objectStore(SESSIONS_STORE).get(sessionId);
      request.onsuccess = () => resolve((request.result as RecordingQueueSession | undefined) || null);
      request.onerror = () => reject(request.error || new Error("The recording queue session could not be loaded."));
    });
  } finally {
    database.close();
  }
}

export async function getRecordingQueueSessions(): Promise<RecordingQueueSession[]> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(SESSIONS_STORE, "readonly");
      const request = transaction.objectStore(SESSIONS_STORE).getAll();
      request.onsuccess = () => resolve(request.result as RecordingQueueSession[]);
      request.onerror = () => reject(request.error || new Error("Pending recording sessions could not be loaded."));
    });
  } finally {
    database.close();
  }
}

export async function restoreOrphanedRecordingSessions(): Promise<number> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction([CHUNKS_STORE, SESSIONS_STORE], "readwrite");
      const chunkStore = transaction.objectStore(CHUNKS_STORE);
      const sessionStore = transaction.objectStore(SESSIONS_STORE);
      const sessionKeysRequest = sessionStore.getAllKeys();
      const orphanedSessions = new Map<string, {
        lastChunkNumber: number;
        lastElapsedSeconds: number;
        totalBytes: number;
        mimeType: string;
      }>();
      let restoredSessions = 0;
      sessionKeysRequest.onsuccess = () => {
        const sessionIds = new Set(sessionKeysRequest.result.map(String));
        const cursorRequest = chunkStore.openCursor();
        cursorRequest.onsuccess = () => {
          const cursor = cursorRequest.result;
          if (!cursor) {
            for (const [sessionId, summary] of orphanedSessions) {
              sessionStore.add({
                sessionId,
                ...summary,
                startedAt: Date.now(),
                finalizePending: true,
                endClassPending: true,
                cancelClassPending: false,
                classWasLive: true,
              } satisfies RecordingQueueSession);
              restoredSessions += 1;
            }
            return;
          }
          const chunk = cursor.value as QueuedRecordingChunk;
          if (!sessionIds.has(chunk.sessionId)) {
            const existing = orphanedSessions.get(chunk.sessionId);
            orphanedSessions.set(chunk.sessionId, {
              lastChunkNumber: Math.max(existing?.lastChunkNumber || 0, chunk.chunkNumber),
              lastElapsedSeconds: Math.max(existing?.lastElapsedSeconds || 0, chunk.elapsedSeconds),
              totalBytes: (existing?.totalBytes || 0) + chunk.blob.size,
              mimeType: existing?.mimeType || chunk.blob.type || "video/webm",
            });
          }
          cursor.continue();
        };
      };
      transaction.oncomplete = () => resolve(restoredSessions);
      transaction.onerror = () => reject(transaction.error || new Error("Orphaned recording sessions could not be restored."));
      transaction.onabort = () => reject(transaction.error || new Error("Orphaned recording sessions could not be restored."));
    });
  } finally {
    database.close();
  }
}

export async function updateRecordingQueueSession(
  sessionId: string,
  updates: Partial<Omit<RecordingQueueSession, "sessionId">>,
): Promise<RecordingQueueSession> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(SESSIONS_STORE, "readwrite");
      const store = transaction.objectStore(SESSIONS_STORE);
      let updated: RecordingQueueSession | null = null;
      const request = store.get(sessionId);
      request.onsuccess = () => {
        const session = request.result as RecordingQueueSession | undefined;
        if (!session) {
          transaction.abort();
          return;
        }
        updated = { ...session, ...updates };
        store.put(updated);
      };
      transaction.oncomplete = () => updated
        ? resolve(updated)
        : reject(new Error("The recording queue session could not be updated."));
      transaction.onerror = () => reject(transaction.error || new Error("The recording queue session could not be updated."));
      transaction.onabort = () => reject(transaction.error || new Error("The recording queue session could not be updated."));
    });
  } finally {
    database.close();
  }
}

export async function claimRecordingQueueUpload(sessionId: string, leaseMilliseconds = 900_000): Promise<boolean> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(SESSIONS_STORE, "readwrite");
      const store = transaction.objectStore(SESSIONS_STORE);
      let claimed = false;
      const request = store.get(sessionId);
      request.onsuccess = () => {
        const session = request.result as RecordingQueueSession | undefined;
        if (!session || (session.uploadLeaseUntil || 0) > Date.now()) return;
        session.uploadLeaseUntil = Date.now() + leaseMilliseconds;
        store.put(session);
        claimed = true;
      };
      transaction.oncomplete = () => resolve(claimed);
      transaction.onerror = () => reject(transaction.error || new Error("The recording upload could not be claimed."));
      transaction.onabort = () => reject(transaction.error || new Error("The recording upload could not be claimed."));
    });
  } finally {
    database.close();
  }
}

export async function clearRecordingQueueSession(sessionId: string): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction([CHUNKS_STORE, SESSIONS_STORE], "readwrite");
      const chunkStore = transaction.objectStore(CHUNKS_STORE);
      const cursorRequest = chunkStore.index("sessionId").openKeyCursor(sessionId);
      cursorRequest.onsuccess = () => {
        const cursor = cursorRequest.result;
        if (cursor) {
          chunkStore.delete(cursor.primaryKey);
          cursor.continue();
        }
      };
      transaction.objectStore(SESSIONS_STORE).delete(sessionId);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error("The completed recording queue could not be cleared."));
      transaction.onabort = () => reject(transaction.error || new Error("The completed recording queue could not be cleared."));
    });
  } finally {
    database.close();
  }
}
