import {
  isLegacyCloudinaryRecordingUrl,
  recordingStorage,
} from "./recording-storage.js";

const EXPIRED_RECORDING_BATCH_SIZE = 50;
const UUID_PATTERN = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function isRecordingCleanupCandidate({
  ended,
  recordingStatus,
  inTrash,
  purgeStarted,
  legacyUnavailable,
  unidentifiedAsset,
  assetExists,
  videoRouteWorks,
  videoRouteStatus,
}) {
  const missingVideo = videoRouteWorks !== true && videoRouteStatus === 404;
  const failedWithoutUnknownAssets = recordingStatus === "failed" && !unidentifiedAsset;
  return Boolean(
    !inTrash &&
    (failedWithoutUnknownAssets ||
      (!purgeStarted && ended && recordingStatus === "ready" &&
        (legacyUnavailable || missingVideo) &&
        !unidentifiedAsset &&
        assetExists === false)),
  );
}

export async function moveRecordingToTrash(pool, sessionId, administratorId) {
  const deletedBy = typeof administratorId === "string" && UUID_PATTERN.test(administratorId)
    ? administratorId
    : null;
  const result = await pool.query(
    `UPDATE tgf_live_sessions session
     SET recording_deleted_at = NOW(), recording_deleted_by = $2,
         recording_purge_started_at = CASE
           WHEN session.recording_status = 'failed' THEN NULL
           ELSE session.recording_purge_started_at
         END,
         updated_at = NOW()
     WHERE session.id = $1 AND session.recording_deleted_at IS NULL
       AND (session.recording_purge_started_at IS NULL OR session.recording_status = 'failed')
       AND (session.ended_at IS NOT NULL OR session.recording_status = 'failed')
       AND session.recording_status <> 'recording'
     RETURNING session.id, session.recording_status`,
    [sessionId, deletedBy],
  );
  return result.rows[0] || null;
}

export async function restoreRecordingFromTrash(pool, sessionId) {
  const result = await pool.query(
    `UPDATE tgf_live_sessions
     SET recording_deleted_at = NULL, recording_deleted_by = NULL, updated_at = NOW()
     WHERE id = $1 AND recording_deleted_at IS NOT NULL
       AND recording_purge_started_at IS NULL
       AND recording_deleted_at > NOW() - INTERVAL '30 days'
     RETURNING id`,
    [sessionId],
  );
  return result.rows[0] || null;
}

export async function deletePrivateRecordingAssets(
  publicIds,
  {
    deleteAssets = (ids) => recordingStorage.deleteAssets(ids),
    legacyPublicIds = [],
  } = {},
) {
  const uniquePublicIds = [...new Set(publicIds.filter((publicId) => typeof publicId === "string" && publicId))];
  const legacyIds = new Set(legacyPublicIds);
  const skippedLegacyPublicIds = uniquePublicIds.filter((publicId) => legacyIds.has(publicId));
  const activePublicIds = uniquePublicIds.filter((publicId) => !legacyIds.has(publicId));
  const providerResult = activePublicIds.length
    ? await deleteAssets(activePublicIds)
    : null;
  const providerRejectedPublicIds = providerResult?.skippedPublicIds || [];
  return {
    deletedPublicIds: providerResult?.deletedPublicIds || activePublicIds,
    notFoundPublicIds: providerResult?.notFoundPublicIds || [],
    skippedPublicIds: [...skippedLegacyPublicIds, ...providerRejectedPublicIds],
    skippedLegacyPublicIds,
    providerRejectedPublicIds,
  };
}

async function removeRecordingRowsAndMetadata(client, sessionId) {
  await client.query(
    `DELETE FROM tgf_notifications
     WHERE notification_type = 'recording-ready'
       AND data ->> 'liveSessionId' = $1`,
    [sessionId],
  );
  await client.query("DELETE FROM tgf_live_recording_jobs WHERE session_id = $1", [sessionId]);
  await client.query("DELETE FROM tgf_live_recording_distributions WHERE session_id = $1", [sessionId]);
  await client.query("DELETE FROM tgf_live_recording_notification_emails WHERE session_id = $1", [sessionId]);
  await client.query("DELETE FROM tgf_live_recording_notification_jobs WHERE session_id = $1", [sessionId]);
  await client.query("DELETE FROM tgf_live_recording_upload_metrics WHERE session_id = $1", [sessionId]);
  await client.query("DELETE FROM tgf_live_recordings WHERE session_id = $1", [sessionId]);
  await client.query(
    `UPDATE tgf_live_sessions
     SET recording_status = 'failed', recording_url = '', cloudinary_public_id = '',
         recording_title = '',
         recording_error = '',
         recording_hidden_from_admin_at = COALESCE(recording_hidden_from_admin_at, NOW()),
         recording_hidden_from_teacher_at = COALESCE(recording_hidden_from_teacher_at, NOW()),
         recording_deleted_at = NULL, recording_deleted_by = NULL,
         recording_purge_started_at = NULL, updated_at = NOW()
     WHERE id = $1`,
    [sessionId],
  );
}

function collectRecordingAssets(recordingUrl, publicId, parts) {
  const assets = [];
  if (publicId) assets.push({ publicId, secureUrl: recordingUrl || "" });
  for (const part of parts) {
    if (part.cloudinary_public_id) {
      assets.push({
        publicId: part.cloudinary_public_id,
        secureUrl: part.secure_url || "",
      });
    }
  }
  const unique = new Map(assets.map((asset) => [asset.publicId, asset]));
  const values = [...unique.values()];
  return {
    publicIds: values.map((asset) => asset.publicId),
    unidentifiedAssetCount: Number(Boolean(recordingUrl && !publicId)) +
      parts.filter((part) => part.secure_url && !part.cloudinary_public_id).length,
    legacyPublicIds: values
      .filter((asset) => isLegacyCloudinaryRecordingUrl(asset.secureUrl))
      .map((asset) => asset.publicId),
  };
}

export async function permanentlyDeleteRecordingFromTrash(
  pool,
  sessionId,
  deleteAssets = deletePrivateRecordingAssets,
) {
  const client = await pool.connect();
  let transactionOpen = false;
  let session;
  let publicIds;
  let legacyPublicIds;
  let unidentifiedAssetCount;
  try {
    await client.query("BEGIN");
    transactionOpen = true;
    const sessionResult = await client.query(
      `SELECT session.id, session.recording_status, session.recording_url,
              session.cloudinary_public_id, session.recording_purge_started_at,
              programme.title || ' · ' || to_char(session.class_date, 'Mon DD, YYYY') AS title
       FROM tgf_live_sessions session
       JOIN tgf_programmes programme ON programme.id = session.programme_id
       WHERE session.id = $1 AND session.recording_deleted_at IS NOT NULL
       FOR UPDATE OF session`,
      [sessionId],
    );
    session = sessionResult.rows[0];
    if (!session) {
      await client.query("COMMIT");
      transactionOpen = false;
      return null;
    }

    const partsResult = await client.query(
      `SELECT part.cloudinary_public_id, part.secure_url
       FROM tgf_live_recordings recording
       JOIN tgf_live_recording_parts part ON part.recording_id = recording.id
       WHERE recording.session_id = $1`,
      [sessionId],
    );
    const assets = collectRecordingAssets(
      session.recording_url,
      session.cloudinary_public_id,
      partsResult.rows,
    );
    publicIds = assets.publicIds;
    if (!publicIds.length) publicIds.push(`tgfvp/recordings/${sessionId}`);
    legacyPublicIds = assets.legacyPublicIds;
    unidentifiedAssetCount = assets.unidentifiedAssetCount;

    await client.query(
      `UPDATE tgf_live_sessions
       SET recording_purge_started_at = COALESCE(recording_purge_started_at, NOW())
       WHERE id = $1`,
      [sessionId],
    );
    await client.query("COMMIT");
    transactionOpen = false;
  } catch (error) {
    if (transactionOpen) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  const assetResult = await deletePrivateRecordingAssets(publicIds, {
    deleteAssets,
    legacyPublicIds,
  });
  if (assetResult.skippedPublicIds.length || unidentifiedAssetCount) {
    throw new Error("Recording files could not all be verified and deleted. The database entry remains in Trash.");
  }

  const finalizeClient = await pool.connect();
  transactionOpen = false;
  try {
    await finalizeClient.query("BEGIN");
    transactionOpen = true;
    const current = await finalizeClient.query(
      `SELECT session.id
       FROM tgf_live_sessions session
       WHERE session.id = $1 AND session.recording_deleted_at IS NOT NULL
         AND session.recording_purge_started_at IS NOT NULL
       FOR UPDATE OF session`,
      [sessionId],
    );
    if (!current.rows[0]) {
      await finalizeClient.query("COMMIT");
      transactionOpen = false;
      return null;
    }

    await removeRecordingRowsAndMetadata(finalizeClient, sessionId);
    await finalizeClient.query("COMMIT");
    transactionOpen = false;
    return {
      id: session.id,
      title: session.title,
      deletedPublicIds: assetResult.deletedPublicIds,
      notFoundPublicIds: assetResult.notFoundPublicIds,
      skippedPublicIds: assetResult.skippedPublicIds,
      skippedLegacyPublicIds: assetResult.skippedLegacyPublicIds,
      providerRejectedPublicIds: assetResult.providerRejectedPublicIds,
      unidentifiedAssetCount,
    };
  } catch (error) {
    if (transactionOpen) await finalizeClient.query("ROLLBACK");
    throw error;
  } finally {
    finalizeClient.release();
  }
}

export async function permanentlyDeleteFailedRecording(
  pool,
  sessionId,
  deleteAssets = deletePrivateRecordingAssets,
) {
  const client = await pool.connect();
  let session;
  let publicIds;
  let legacyPublicIds;
  let unidentifiedAssetCount;
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `SELECT session.id, session.recording_status, session.recording_url,
              session.cloudinary_public_id, session.teacher_id,
              programme.title || ' · ' || to_char(session.class_date, 'Mon DD, YYYY') AS title
       FROM tgf_live_sessions session
       JOIN tgf_programmes programme ON programme.id = session.programme_id
       WHERE session.id = $1 AND session.recording_status = 'failed'
       FOR UPDATE OF session`,
      [sessionId],
    );
    session = result.rows[0];
    if (!session) {
      await client.query("COMMIT");
      return null;
    }

    const partsResult = await client.query(
      `SELECT part.cloudinary_public_id, part.secure_url
       FROM tgf_live_recordings recording
       JOIN tgf_live_recording_parts part ON part.recording_id = recording.id
       WHERE recording.session_id = $1`,
      [sessionId],
    );
    const assets = collectRecordingAssets(
      session.recording_url,
      session.cloudinary_public_id,
      partsResult.rows,
    );
    publicIds = assets.publicIds;
    if (!publicIds.length) publicIds.push(`tgfvp/recordings/${sessionId}`);
    legacyPublicIds = assets.legacyPublicIds;
    unidentifiedAssetCount = assets.unidentifiedAssetCount;
    await client.query(
      `UPDATE tgf_live_sessions
       SET recording_purge_started_at = COALESCE(recording_purge_started_at, NOW())
       WHERE id = $1`,
      [sessionId],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  const assetResult = await deletePrivateRecordingAssets(publicIds, {
    deleteAssets,
    legacyPublicIds,
  });
  if (assetResult.skippedPublicIds.length || unidentifiedAssetCount) {
    throw new Error("Recording files could not all be verified and deleted. The database entry was kept.");
  }

  const finalizeClient = await pool.connect();
  try {
    await finalizeClient.query("BEGIN");
    const current = await finalizeClient.query(
      `SELECT id
       FROM tgf_live_sessions
       WHERE id = $1 AND recording_status = 'failed'
         AND recording_purge_started_at IS NOT NULL
       FOR UPDATE`,
      [sessionId],
    );
    if (!current.rows[0]) {
      await finalizeClient.query("COMMIT");
      return null;
    }
    await removeRecordingRowsAndMetadata(finalizeClient, sessionId);
    await finalizeClient.query("COMMIT");
    return {
      id: session.id,
      title: session.title,
      teacherId: session.teacher_id,
      deletedPublicIds: assetResult.deletedPublicIds,
      notFoundPublicIds: assetResult.notFoundPublicIds,
      skippedPublicIds: assetResult.skippedPublicIds,
      skippedLegacyPublicIds: assetResult.skippedLegacyPublicIds,
      providerRejectedPublicIds: assetResult.providerRejectedPublicIds,
      unidentifiedAssetCount,
    };
  } catch (error) {
    await finalizeClient.query("ROLLBACK");
    throw error;
  } finally {
    finalizeClient.release();
  }
}

export async function purgeExpiredRecordingTrash(pool) {
  const expired = await pool.query(
    `SELECT id
     FROM tgf_live_sessions
    WHERE recording_deleted_at IS NOT NULL
      AND (
        recording_purge_started_at IS NOT NULL
        OR recording_deleted_at <= NOW() - INTERVAL '30 days'
      )
     ORDER BY COALESCE(recording_purge_started_at, recording_deleted_at)
     LIMIT $1`,
    [EXPIRED_RECORDING_BATCH_SIZE],
  );
  let purged = 0;
  let failed = 0;
  for (const row of expired.rows) {
    try {
      if (await permanentlyDeleteRecordingFromTrash(pool, row.id)) purged += 1;
    } catch {
      failed += 1;
    }
  }
  return { purged, failed };
}
