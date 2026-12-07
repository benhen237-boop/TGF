import assert from "node:assert/strict";
import test from "node:test";
import {
  deletePrivateRecordingAssets,
  isRecordingCleanupCandidate,
  moveRecordingToTrash,
  permanentlyDeleteFailedRecording,
  permanentlyDeleteRecordingFromTrash,
  restoreRecordingFromTrash,
} from "./recording-trash.js";
import { handleCollaborationRequest } from "./collaboration.ts";

const sessionId = "bb77777d-4c1a-4a2d-b0e6-107b686c275d";

function createCollaborationServices(pool, account) {
  return {
    pool,
    scheduleBackgroundTask: () => {},
    getAccountForSession: async () => account,
    hasSameOrigin: () => true,
    jsonResponse: (status, value) => Response.json(value, { status }),
    safeLogFailure: () => {},
  };
}

test("live meeting failures return a friendly reference and log technical details server-side", async () => {
  const originalConsoleError = console.error;
  const logEntries = [];
  const account = {
    id: "super-admin",
    full_name: "Admin",
    email: "admin@example.test",
    role: "administrator",
    is_frozen: false,
    must_change_password: false,
    account_status: "active",
  };
  console.error = (...args) => logEntries.push(args);
  try {
    const services = createCollaborationServices({
      async query() {
        const error = new Error("Database unavailable at postgresql://admin:secret@db.example");
        error.code = "ECONNREFUSED";
        throw error;
      },
    }, account);
    const response = await handleCollaborationRequest(
      new Request(`https://example.test/api/collaboration/live-sessions/${sessionId}/join`, {
        method: "POST",
      }),
      services,
    );
    const body = await response.json();

    assert.equal(response.status, 503);
    assert.match(body.referenceCode, /^[A-F0-9]{8}$/);
    assert.match(body.error, /^We couldn't open this meeting\. Please try again in a moment\./);
    assert.match(body.error, new RegExp(`\\(Reference: ${body.referenceCode}\\)`));
    assert.doesNotMatch(body.error, /database|storage|migration/i);
    assert.doesNotMatch(body.error, /Database unavailable|secret|db\.example/);
    assert.match(logEntries[0][0], new RegExp(body.referenceCode));
    assert.match(logEntries[0][1].message, /Database unavailable/);
    assert.match(logEntries[0][1].message, /\[REDACTED\]@db\.example/);
    assert.match(logEntries[0][1].stack, /Error: Database unavailable/);
  } finally {
    console.error = originalConsoleError;
  }
});

test("admin moves a failed recording without touching its video to Trash", async () => {
  const statements = [];
  const account = {
    id: "super-admin",
    full_name: "Admin",
    email: "admin@example.test",
    role: "administrator",
    is_frozen: false,
    must_change_password: false,
    account_status: "active",
  };
  const pool = {
    async query(sql, values) {
      statements.push(sql);
      if (sql.includes("SET recording_deleted_at = NOW()")) {
        assert.equal(values[1], null);
        return { rows: [{ id: sessionId, recording_status: "failed" }], rowCount: 1 };
      }
      if (sql.includes("SELECT teacher_id, programme_id")) {
        return { rows: [{ teacher_id: "teacher-id", programme_id: "programme-id" }] };
      }
      if (sql.includes("SELECT user_id") && sql.includes("tgf_enrollments")) return { rows: [] };
      if (sql.includes("SELECT pg_notify")) return { rows: [] };
      throw new Error(`Unexpected pool query: ${sql}`);
    },
  };

  const response = await handleCollaborationRequest(
    new Request(`https://example.test/api/collaboration/recordings/${sessionId}`, { method: "DELETE" }),
    createCollaborationServices(pool, account),
  );
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.movedToTrash, true);
  assert.equal(result.message, "Entry moved to Trash.");
  assert.equal(statements.some((sql) => sql.includes("DELETE FROM tgf_live_recordings")), false);
  assert.equal(statements.some((sql) => sql.includes("SELECT part.cloudinary_public_id")), false);
});

test("a stale failure report cannot overwrite a completed recording", async () => {
  const statements = [];
  const account = {
    id: "teacher-id",
    full_name: "Tutor",
    email: "teacher@example.test",
    role: "teacher",
    is_frozen: false,
    must_change_password: false,
    account_status: "active",
  };
  const pool = {
    async query(sql) {
      statements.push(sql);
      if (sql.includes("SELECT session_kind, teacher_id, host_user_id")) {
        return {
          rows: [{
            session_kind: "course",
            teacher_id: account.id,
            host_user_id: null,
            teacher_is_assigned: true,
            ended_at: new Date(),
            recording_status: "uploading",
            recording_provider: "",
          }],
        };
      }
      if (sql.includes("SET recording_status = 'failed'")) {
        return { rows: [], rowCount: 0 };
      }
      throw new Error(`Unexpected pool query: ${sql}`);
    },
  };

  const response = await handleCollaborationRequest(
    new Request(`https://example.test/api/collaboration/sessions/${sessionId}/recording-failed`, {
      method: "POST",
    }),
    createCollaborationServices(pool, account),
  );

  assert.equal(response.status, 409);
  assert.match(statements.find((sql) => sql.includes("SET recording_status = 'failed'")), /recording_status <> 'ready'/);
  assert.equal(statements.some((sql) => sql.includes("INSERT INTO tgf_notifications")), false);
});

test("flags ready recordings with confirmed missing playback and storage", () => {
  assert.equal(isRecordingCleanupCandidate({
    ended: true,
    recordingStatus: "ready",
    inTrash: false,
    purgeStarted: false,
    legacyUnavailable: false,
    unidentifiedAsset: false,
    assetExists: false,
    videoRouteWorks: false,
    videoRouteStatus: 404,
  }), true);
  assert.equal(isRecordingCleanupCandidate({
    ended: true,
    recordingStatus: "ready",
    inTrash: false,
    purgeStarted: false,
    legacyUnavailable: false,
    unidentifiedAsset: false,
    assetExists: null,
    videoRouteWorks: false,
    videoRouteStatus: 404,
  }), false);
});

test("includes failed entries in cleanup even without a finished class video", () => {
  assert.equal(isRecordingCleanupCandidate({
    ended: false,
    recordingStatus: "failed",
    inTrash: false,
    purgeStarted: true,
    legacyUnavailable: false,
    unidentifiedAsset: false,
    assetExists: null,
    videoRouteWorks: false,
    videoRouteStatus: 404,
  }), true);
  assert.equal(isRecordingCleanupCandidate({
    ended: false,
    recordingStatus: "failed",
    inTrash: false,
    purgeStarted: false,
    legacyUnavailable: false,
    unidentifiedAsset: true,
    assetExists: null,
    videoRouteWorks: false,
    videoRouteStatus: 404,
  }), false);
});

test("allows failed recordings without a finished class to move to Trash", async () => {
  let statement = "";
  const result = await moveRecordingToTrash({
    async query(sql) {
      statement = sql;
      return { rows: [{ id: sessionId, recording_status: "failed" }] };
    },
  }, sessionId, "admin-id");

  assert.equal(result.id, sessionId);
  assert.match(statement, /session\.ended_at IS NOT NULL OR session\.recording_status = 'failed'/);
  assert.match(statement, /session\.recording_purge_started_at IS NULL OR session\.recording_status = 'failed'/);
  assert.match(statement, /session\.recording_status <> 'recording'/);
});

test("passes unique recording assets to the configured storage provider", async () => {
  const deleted = [];
  await deletePrivateRecordingAssets(
    ["legacy-video", "part-one", "part-one", "missing-part"],
    {
      deleteAssets: async (publicIds) => deleted.push(...publicIds),
    },
  );

  assert.deepEqual(deleted, [
    "legacy-video",
    "part-one",
    "missing-part",
  ]);
});

test("permanent deletion removes video metadata but preserves the class session", async () => {
  const statements = [];
  const deletedAssets = [];
  const client = {
    async query(sql) {
      statements.push(sql);
      if (sql.includes("SELECT session.id")) {
        return {
          rows: [{
            id: sessionId,
            recording_status: "ready",
            recording_url: "",
            cloudinary_public_id: "",
            title: "Software Engineering · Nov 24, 2026",
          }],
        };
      }
      if (sql.includes("SELECT part.cloudinary_public_id")) {
        return {
          rows: [
            { cloudinary_public_id: "part-one", secure_url: "https://media/one" },
            { cloudinary_public_id: "part-two", secure_url: "https://media/two" },
          ],
        };
      }
      return { rows: [] };
    },
    release() {},
  };

  const result = await permanentlyDeleteRecordingFromTrash(
    { connect: async () => client },
    sessionId,
    async (publicIds) => deletedAssets.push(...publicIds),
  );

  assert.deepEqual(deletedAssets, ["part-one", "part-two"]);
  assert.equal(result.title, "Software Engineering · Nov 24, 2026");
  assert.ok(statements.some((sql) => sql.includes("DELETE FROM tgf_live_recordings")));
  assert.ok(statements.some((sql) => sql.includes("recording_deleted_at = NULL")));
  assert.ok(!statements.some((sql) => /^\s*DELETE FROM tgf_live_sessions/i.test(sql)));
});

test("supports move to Trash, restore, re-trash, and permanent deletion", async () => {
  const state = {
    inTrash: false,
    purgeStarted: false,
    recordingRow: true,
    assetExists: true,
    hiddenFromAdmin: false,
  };
  const pool = {
    async query(sql) {
      if (sql.includes("SET recording_deleted_at = NOW()")) {
        state.inTrash = true;
        return { rows: [{ id: sessionId }] };
      }
      if (sql.includes("SET recording_deleted_at = NULL")) {
        state.inTrash = false;
        return { rows: [{ id: sessionId }] };
      }
      throw new Error(`Unexpected pool query: ${sql}`);
    },
    async connect() {
      return {
        async query(sql) {
          if (sql.includes("SELECT session.id, session.recording_status")) {
            return {
              rows: state.inTrash
                ? [{
                  id: sessionId,
                  recording_status: "ready",
                  recording_url: "",
                  cloudinary_public_id: "recording-video",
                  title: "Software Engineering · Nov 24, 2026",
                }]
                : [],
            };
          }
          if (sql.includes("SELECT part.cloudinary_public_id")) return { rows: [] };
          if (sql.includes("recording_purge_started_at = COALESCE")) {
            state.purgeStarted = true;
            return { rows: [] };
          }
          if (sql.includes("recording_purge_started_at IS NOT NULL")) {
            return { rows: state.inTrash && state.purgeStarted ? [{ id: sessionId }] : [] };
          }
          if (sql.includes("DELETE FROM tgf_live_recordings")) {
            state.recordingRow = false;
            return { rows: [] };
          }
          if (sql.includes("recording_hidden_from_admin_at = COALESCE")) {
            state.inTrash = false;
            state.purgeStarted = false;
            state.hiddenFromAdmin = true;
            return { rows: [] };
          }
          return { rows: [] };
        },
        release() {},
      };
    },
  };

  assert.ok(await moveRecordingToTrash(pool, sessionId, "admin-id"));
  assert.equal(state.inTrash, true);
  assert.ok(await restoreRecordingFromTrash(pool, sessionId));
  assert.equal(state.inTrash, false);
  assert.ok(await moveRecordingToTrash(pool, sessionId, "admin-id"));

  await permanentlyDeleteRecordingFromTrash(
    pool,
    sessionId,
    async (publicIds) => {
      state.assetExists = false;
      return { deletedPublicIds: publicIds, notFoundPublicIds: [], skippedPublicIds: [] };
    },
  );

  assert.equal(state.assetExists, false);
  assert.equal(state.recordingRow, false);
  assert.equal(state.inTrash, false);
  assert.equal(state.hiddenFromAdmin, true);
});

test("permanently deletes failed recording assets from both dashboards", async () => {
  const statements = [];
  const deletedAssets = [];
  const pool = {
    async connect() {
      return {
        async query(sql) {
          statements.push(sql);
          if (sql.includes("SELECT session.id, session.recording_status")) {
            return {
              rows: [{
                id: sessionId,
                recording_status: "failed",
                recording_url: "",
                cloudinary_public_id: "legacy-video",
                teacher_id: "teacher-id",
                title: "Software Engineering · Nov 24, 2026",
              }],
            };
          }
          if (sql.includes("SELECT part.cloudinary_public_id")) {
            return {
              rows: [{ cloudinary_public_id: "partial-video", secure_url: "" }],
            };
          }
          if (sql.includes("SELECT id") && sql.includes("recording_purge_started_at IS NOT NULL")) {
            return { rows: [{ id: sessionId }] };
          }
          return { rows: [] };
        },
        release() {},
      };
    },
  };

  const result = await permanentlyDeleteFailedRecording(
    pool,
    sessionId,
    async (publicIds) => deletedAssets.push(...publicIds),
  );

  assert.deepEqual(deletedAssets, ["legacy-video", "partial-video"]);
  assert.deepEqual(result, {
    id: sessionId,
    title: "Software Engineering · Nov 24, 2026",
    teacherId: "teacher-id",
    deletedPublicIds: ["legacy-video", "partial-video"],
    notFoundPublicIds: [],
    skippedPublicIds: [],
    skippedLegacyPublicIds: [],
    providerRejectedPublicIds: [],
    unidentifiedAssetCount: 0,
  });
  assert.ok(statements.some((sql) => sql.includes("DELETE FROM tgf_live_recordings")));
  assert.ok(statements.some((sql) => sql.includes("recording_hidden_from_admin_at")));
  assert.ok(statements.some((sql) => sql.includes("recording_hidden_from_teacher_at")));
  assert.ok(!statements.some((sql) => /^\s*DELETE FROM tgf_live_sessions/i.test(sql)));
});

test("checks the expected recording asset when a failed entry has no saved asset ID", async () => {
  let deletedAssets = [];
  const client = {
    async query(sql) {
      if (sql.includes("SELECT session.id, session.recording_status")) {
        return {
          rows: [{
            id: sessionId,
            recording_status: "failed",
            recording_url: "",
            cloudinary_public_id: "",
            teacher_id: "teacher-id",
            title: "Software Engineering · Nov 24, 2026",
          }],
        };
      }
      if (sql.includes("SELECT part.cloudinary_public_id")) return { rows: [] };
      if (sql.includes("recording_purge_started_at IS NOT NULL")) {
        return { rows: [{ id: sessionId }] };
      }
      return { rows: [] };
    },
    release() {},
  };

  await permanentlyDeleteFailedRecording(
    { connect: async () => client },
    sessionId,
    async (publicIds) => {
      deletedAssets = publicIds;
      return { deletedPublicIds: publicIds, notFoundPublicIds: [], skippedPublicIds: [] };
    },
  );

  assert.deepEqual(deletedAssets, [`tgfvp/recordings/${sessionId}`]);
});

test("keeps failed permanent deletions in Trash and prevents restore", async () => {
  const statements = [];
  const client = {
    async query(sql) {
      statements.push(sql);
      if (sql.includes("SELECT session.id")) {
        return {
          rows: [{
            id: sessionId,
            recording_status: "ready",
            recording_url: "https://media/legacy",
            cloudinary_public_id: "legacy-video",
            title: "Software Engineering · Nov 24, 2026",
          }],
        };
      }
      return { rows: [] };
    },
    release() {},
  };

  await assert.rejects(
    permanentlyDeleteRecordingFromTrash(
      { connect: async () => client },
      sessionId,
      async () => {
        throw new Error("storage unavailable");
      },
    ),
    /storage unavailable/,
  );
  assert.ok(statements.includes("COMMIT"));
  assert.ok(statements.some((sql) => sql.includes("recording_purge_started_at = COALESCE")));
  assert.ok(!statements.includes("ROLLBACK"));
  assert.ok(!statements.some((sql) => sql.includes("DELETE FROM tgf_live_recordings")));
});

test("keeps recording metadata when storage deletion is skipped", async () => {
  const statements = [];
  const client = {
    async query(sql) {
      statements.push(sql);
      if (sql.includes("SELECT session.id")) {
        return {
          rows: [{
            id: sessionId,
            recording_status: "ready",
            recording_url: "https://media/recording",
            cloudinary_public_id: "recording-video",
            title: "Software Engineering · Nov 24, 2026",
          }],
        };
      }
      return { rows: [] };
    },
    release() {},
  };

  await assert.rejects(
    permanentlyDeleteRecordingFromTrash(
      { connect: async () => client },
      sessionId,
      async (publicIds) => ({
        deletedPublicIds: [],
        notFoundPublicIds: [],
        skippedPublicIds: publicIds,
      }),
    ),
    /could not all be verified and deleted/,
  );
  assert.ok(!statements.some((sql) => sql.includes("DELETE FROM tgf_live_recordings")));
});

test("restore is refused after the 30-day retention window", async () => {
  let query = "";
  const restored = await restoreRecordingFromTrash({
    async query(sql) {
      query = sql;
      return { rows: [] };
    },
  }, sessionId);

  assert.equal(restored, null);
  assert.match(query, /recording_deleted_at > NOW\(\) - INTERVAL '30 days'/);
  assert.match(query, /recording_purge_started_at IS NULL/);
});
