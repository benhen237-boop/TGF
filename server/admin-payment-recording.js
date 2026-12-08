const PENDING_RECEIPT_REJECTION_REASON =
  "Declined when administrator recorded this installment manually.";

export async function resolvePendingReceiptsForManualInstallment(
  client,
  enrollmentId,
  sequenceNumber,
  actorId,
) {
  const pendingReceipts = await client.query(
    `SELECT id
     FROM tgf_payment_submissions
     WHERE enrollment_id = $1 AND installment_sequence_number = $2
       AND status = 'pending'
     FOR UPDATE`,
    [enrollmentId, sequenceNumber],
  );
  const approvedReceipt = await client.query(
    `SELECT 1
     FROM tgf_payment_submissions
     WHERE enrollment_id = $1 AND installment_sequence_number = $2
       AND status = 'approved'
     LIMIT 1`,
    [enrollmentId, sequenceNumber],
  );
  if (approvedReceipt.rowCount) {
    return {
      error: "This installment was verified while the manual payment was being recorded. Refresh and try again.",
      rejectedCount: 0,
    };
  }
  if (!pendingReceipts.rowCount) return { error: null, rejectedCount: 0 };

  await client.query(
    `WITH rejected AS (
       UPDATE tgf_payment_submissions
       SET status = 'rejected', rejection_reason = $3,
           reviewed_at = NOW(), reviewed_by = $4
       WHERE id = ANY($1::uuid[]) AND enrollment_id = $2 AND status = 'pending'
       RETURNING id
     )
     INSERT INTO tgf_payment_review_history
       (payment_submission_id, status, reason, actor_user_id)
     SELECT id, 'rejected', $3, $4
     FROM rejected`,
    [
      pendingReceipts.rows.map((receipt) => receipt.id),
      enrollmentId,
      PENDING_RECEIPT_REJECTION_REASON,
      actorId,
    ],
  );
  return { error: null, rejectedCount: pendingReceipts.rowCount };
}
