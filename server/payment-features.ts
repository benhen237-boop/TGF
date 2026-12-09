import type { Pool, PoolClient } from "pg";
import {
  normalizeMobileMoneyAccount,
  normalizeSalaryPayment,
  validatePaymentDeletionItems,
} from "./payment-feature-validation.js";

type PaymentFeatureServices = {
  pool: Pool;
  jsonResponse: (status: number, value: object) => Response;
  isUuid: (value: string) => boolean;
  databaseActorId: (value: string) => string | null;
  destroyPrivateCloudinaryAsset: (publicId: string) => Promise<boolean>;
  safeLogFailure: (operation: string, error: unknown) => void;
  publishCollaborationEvent: (
    pool: Pool,
    recipient: string,
    eventType: string,
    relatedId: string,
  ) => Promise<void>;
};

function isMissingSchema(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("code" in error)) return false;
  const code = String((error as { code?: unknown }).code || "");
  return code === "42P01" || code === "42703";
}

function schemaUnavailable(services: PaymentFeatureServices): Response {
  return services.jsonResponse(503, {
    code: "SCHEMA_UPDATE_REQUIRED",
    error: "The database needs migration 063 before mobile money, teacher salary, and payment deletion are available.",
  });
}

function failureResponse(
  services: PaymentFeatureServices,
  operation: string,
  error: unknown,
  message: string,
): Response {
  if (isMissingSchema(error)) return schemaUnavailable(services);
  services.safeLogFailure(operation, error);
  return services.jsonResponse(503, { error: message });
}

async function notify(
  client: PoolClient,
  recipient: string,
  title: string,
  body: string,
  type: string,
  paymentId: string,
): Promise<void> {
  const isAdministrator = recipient === "administrator";
  await client.query(
    `INSERT INTO tgf_notifications (user_id, target_role, notification_type, title, body, data)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
    [
      isAdministrator ? null : recipient,
      isAdministrator ? "administrator" : null,
      type,
      title.slice(0, 160),
      body.slice(0, 1000),
      JSON.stringify({ salaryPaymentId: paymentId }),
    ],
  );
}

async function publishNotification(
  services: PaymentFeatureServices,
  recipient: string,
  paymentId: string,
  operation: string,
): Promise<void> {
  try {
    await services.publishCollaborationEvent(services.pool, recipient, "notification", paymentId);
  } catch (error) {
    services.safeLogFailure(operation, error);
  }
}

async function publishMobileMoneyChange(services: PaymentFeatureServices): Promise<void> {
  try {
    const learners = await services.pool.query(
      `SELECT id FROM tgf_users
       WHERE role = 'learner' AND account_status = 'active'
         AND is_frozen = FALSE AND deleted_at IS NULL`,
    );
    await Promise.all(learners.rows.map((learner) =>
      services.publishCollaborationEvent(services.pool, learner.id, "mobile-money-updated", "")));
  } catch (error) {
    services.safeLogFailure("Mobile money update notification", error);
  }
}

export async function listPublicMobileMoneyAccounts(
  services: PaymentFeatureServices,
): Promise<Response> {
  try {
    const result = await services.pool.query(
      `SELECT id, provider_name, account_holder_name, phone_e164, sort_order
       FROM tgf_mobile_money_accounts
       WHERE is_active = TRUE
       ORDER BY sort_order, lower(provider_name), created_at`,
    );
    return services.jsonResponse(200, {
      items: result.rows.map((row) => ({
        id: row.id,
        providerName: row.provider_name,
        accountHolderName: row.account_holder_name,
        phone: row.phone_e164,
        sortOrder: row.sort_order,
      })),
    });
  } catch (error) {
    return failureResponse(services, "Public mobile money list", error, "Payment numbers are temporarily unavailable.");
  }
}

export async function listAdminMobileMoneyAccounts(
  services: PaymentFeatureServices,
): Promise<Response> {
  try {
    const result = await services.pool.query(
      `SELECT id, provider_name, account_holder_name, phone_e164, is_active, sort_order
       FROM tgf_mobile_money_accounts
       ORDER BY sort_order, lower(provider_name), created_at`,
    );
    return services.jsonResponse(200, {
      items: result.rows.map((row) => ({
        id: row.id,
        providerName: row.provider_name,
        accountHolderName: row.account_holder_name,
        phone: row.phone_e164,
        isActive: row.is_active,
        sortOrder: row.sort_order,
      })),
    });
  } catch (error) {
    return failureResponse(services, "Admin mobile money list", error, "Payment numbers could not be loaded.");
  }
}

export async function saveMobileMoneyAccount(
  services: PaymentFeatureServices,
  request: Request,
  accountId: string | null,
): Promise<Response> {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return services.jsonResponse(400, { error: "Enter valid payment number details." });
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return services.jsonResponse(400, { error: "Enter valid payment number details." });
  }
  const normalized = normalizeMobileMoneyAccount(input as Record<string, unknown>);
  if (normalized.error) return services.jsonResponse(400, { error: normalized.error });
  if (!("value" in normalized) || !normalized.value) {
    return services.jsonResponse(400, { error: "Enter valid payment number details." });
  }
  const value = normalized.value;
  try {
    const result = accountId
      ? await services.pool.query(
          `UPDATE tgf_mobile_money_accounts
           SET provider_name = $2, account_holder_name = $3, phone_e164 = $4,
               is_active = $5, sort_order = $6, updated_at = NOW()
           WHERE id = $1
           RETURNING id`,
          [
            accountId, value.providerName, value.accountHolderName, value.phoneE164,
            value.isActive, value.sortOrder,
          ],
        )
      : await services.pool.query(
          `INSERT INTO tgf_mobile_money_accounts
             (provider_name, account_holder_name, phone_e164, is_active, sort_order)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id`,
          [
            value.providerName, value.accountHolderName, value.phoneE164,
            value.isActive, value.sortOrder,
          ],
        );
    if (!result.rowCount) return services.jsonResponse(404, { error: "This payment number was not found." });
    await publishMobileMoneyChange(services);
    return services.jsonResponse(accountId ? 200 : 201, { saved: true, id: result.rows[0].id });
  } catch (error) {
    if (isMissingSchema(error)) return schemaUnavailable(services);
    if (error && typeof error === "object" && "code" in error &&
        String((error as { code?: unknown }).code) === "23505") {
      return services.jsonResponse(409, { error: "This mobile money number is already saved." });
    }
    return failureResponse(services, "Mobile money account save", error, "The payment number could not be saved.");
  }
}

export async function deleteMobileMoneyAccount(
  services: PaymentFeatureServices,
  accountId: string,
): Promise<Response> {
  try {
    const result = await services.pool.query(
      "DELETE FROM tgf_mobile_money_accounts WHERE id = $1",
      [accountId],
    );
    if (!result.rowCount) return services.jsonResponse(404, { error: "This payment number was not found." });
    await publishMobileMoneyChange(services);
    return services.jsonResponse(200, { deleted: true });
  } catch (error) {
    return failureResponse(services, "Mobile money account deletion", error, "The payment number could not be deleted.");
  }
}

export async function listAdminTeacherSalaries(
  services: PaymentFeatureServices,
): Promise<Response> {
  try {
    const [teachers, payments] = await Promise.all([
      services.pool.query(
        `SELECT id, full_name, email, account_status, is_frozen
         FROM tgf_users
         WHERE role = 'teacher' AND deleted_at IS NULL
         ORDER BY lower(full_name), lower(email)`,
      ),
      services.pool.query(
        `SELECT payment.id, payment.teacher_id, teacher.full_name AS teacher_name,
                payment.amount::text, payment.period_month::text, payment.note,
                payment.payment_method, payment.payment_reference, payment.status,
                payment.dispute_note, payment.resolved_at, payment.created_at,
                payment.updated_at
         FROM tgf_teacher_salary_payments payment
         JOIN tgf_users teacher ON teacher.id = payment.teacher_id
         WHERE teacher.role = 'teacher'
         ORDER BY payment.period_month DESC, payment.created_at DESC`,
      ),
    ]);
    const lastByTeacher = new Map<string, { amount: number; date: Date | string }>();
    for (const payment of payments.rows) {
      if (!lastByTeacher.has(payment.teacher_id)) {
        lastByTeacher.set(payment.teacher_id, {
          amount: Number(payment.amount),
          date: payment.created_at,
        });
      }
    }
    return services.jsonResponse(200, {
      teachers: teachers.rows.map((teacher) => {
        const latest = lastByTeacher.get(teacher.id);
        return {
          id: teacher.id,
          fullName: teacher.full_name,
          email: teacher.email,
          accountStatus: teacher.account_status,
          isFrozen: teacher.is_frozen,
          lastPaymentAmount: latest?.amount ?? null,
          lastPaymentDate: latest?.date ?? null,
        };
      }),
      payments: payments.rows.map((payment) => ({
        id: payment.id,
        teacherId: payment.teacher_id,
        teacherName: payment.teacher_name,
        amount: Number(payment.amount),
        period: payment.period_month,
        note: payment.note,
        paymentMethod: payment.payment_method,
        paymentReference: payment.payment_reference,
        status: payment.status,
        disputeNote: payment.dispute_note,
        resolvedAt: payment.resolved_at,
        createdAt: payment.created_at,
        updatedAt: payment.updated_at,
      })),
    });
  } catch (error) {
    return failureResponse(services, "Admin teacher salaries", error, "Teacher salary records could not be loaded.");
  }
}

export async function listTeacherSalaryPayments(
  services: PaymentFeatureServices,
  teacherId: string,
): Promise<Response> {
  try {
    const result = await services.pool.query(
      `SELECT id, amount::text, period_month::text, note, payment_method,
              payment_reference, status, dispute_note, resolved_at, created_at
       FROM tgf_teacher_salary_payments
       WHERE teacher_id = $1
       ORDER BY period_month DESC, created_at DESC`,
      [teacherId],
    );
    return services.jsonResponse(200, {
      items: result.rows.map((payment) => ({
        id: payment.id,
        amount: Number(payment.amount),
        period: payment.period_month,
        note: payment.note,
        paymentMethod: payment.payment_method,
        paymentReference: payment.payment_reference,
        status: payment.status,
        disputeNote: payment.dispute_note,
        resolvedAt: payment.resolved_at,
        createdAt: payment.created_at,
      })),
    });
  } catch (error) {
    return failureResponse(services, "Teacher salary list", error, "Salary payments could not be loaded.");
  }
}

export async function createTeacherSalaryPayment(
  services: PaymentFeatureServices,
  request: Request,
  administratorId: string,
): Promise<Response> {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return services.jsonResponse(400, { error: "Enter valid salary payment details." });
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return services.jsonResponse(400, { error: "Enter valid salary payment details." });
  }
  const normalized = normalizeSalaryPayment(input as Record<string, unknown>);
  if (normalized.error) return services.jsonResponse(400, { error: normalized.error });
  if (!("value" in normalized) || !normalized.value) {
    return services.jsonResponse(400, { error: "Enter valid salary payment details." });
  }
  const value = normalized.value;
  if (!services.isUuid(value.teacherId)) {
    return services.jsonResponse(400, { error: "Choose a valid teacher." });
  }
  const allowDuplicate = (input as Record<string, unknown>).allowDuplicate === true;

  const client = await services.pool.connect();
  let paymentId = "";
  try {
    await client.query("BEGIN");
    const teacher = await client.query(
      "SELECT full_name FROM tgf_users WHERE id = $1 AND role = 'teacher' AND deleted_at IS NULL FOR SHARE",
      [value.teacherId],
    );
    if (!teacher.rowCount) {
      await client.query("ROLLBACK");
      return services.jsonResponse(404, { error: "This teacher was not found." });
    }
    const existing = await client.query(
      `SELECT id, amount::text, status, created_at
       FROM tgf_teacher_salary_payments
       WHERE teacher_id = $1 AND period_month = $2
       ORDER BY created_at DESC`,
      [value.teacherId, value.periodDate],
    );
    if (existing.rowCount && !allowDuplicate) {
      await client.query("ROLLBACK");
      return services.jsonResponse(409, {
        duplicate: true,
        existingPayments: existing.rows.map((payment) => ({
          amount: Number(payment.amount),
          status: payment.status,
          createdAt: payment.created_at,
        })),
        error: "A salary payment for this teacher and period already exists. Confirm if you intend to record another payment.",
      });
    }
    const inserted = await client.query(
      `INSERT INTO tgf_teacher_salary_payments
         (teacher_id, amount, period_month, note, payment_method, payment_reference, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      [
        value.teacherId,
        value.amount,
        value.periodDate,
        value.note,
        value.paymentMethod,
        value.paymentReference,
        services.databaseActorId(administratorId),
      ],
    );
    paymentId = inserted.rows[0].id;
    await notify(
      client,
      value.teacherId,
      "Teacher salary payment recorded",
      `A salary payment for XAF ${new Intl.NumberFormat("en-CM").format(value.amount)} is awaiting your confirmation.`,
      "teacher-salary-payment",
      paymentId,
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    return failureResponse(services, "Teacher salary payment creation", error, "The salary payment could not be recorded.");
  } finally {
    client.release();
  }
  await publishNotification(services, value.teacherId, paymentId, "Teacher salary notification");
  return services.jsonResponse(201, { recorded: true, id: paymentId });
}

export async function respondToTeacherSalaryPayment(
  services: PaymentFeatureServices,
  request: Request,
  teacherId: string,
  paymentId: string,
): Promise<Response> {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return services.jsonResponse(400, { error: "Choose whether you received this payment." });
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return services.jsonResponse(400, { error: "Choose whether you received this payment." });
  }
  const action = (input as Record<string, unknown>).action;
  const note = typeof (input as Record<string, unknown>).note === "string"
    ? ((input as Record<string, string>).note || "").trim()
    : "";
  if (action !== "received" && action !== "not_received") {
    return services.jsonResponse(400, { error: "Choose whether you received this payment." });
  }
  if (note.length > 1000) return services.jsonResponse(400, { error: "The note must be 1,000 characters or fewer." });

  const client = await services.pool.connect();
  let updated = false;
  try {
    await client.query("BEGIN");
    const payment = await client.query(
      `SELECT id, teacher_id, amount::text, period_month::text, status
       FROM tgf_teacher_salary_payments
       WHERE id = $1 AND teacher_id = $2
       FOR UPDATE`,
      [paymentId, teacherId],
    );
    if (!payment.rowCount) {
      await client.query("ROLLBACK");
      return services.jsonResponse(404, { error: "This salary payment was not found." });
    }
    if (payment.rows[0].status !== "awaiting_confirmation") {
      await client.query("ROLLBACK");
      return services.jsonResponse(409, { error: "This salary payment has already been confirmed or disputed." });
    }
    await client.query(
      `UPDATE tgf_teacher_salary_payments
       SET status = $2, dispute_note = $3, updated_at = NOW()
       WHERE id = $1`,
      [paymentId, action, action === "not_received" ? note : ""],
    );
    const amount = new Intl.NumberFormat("en-CM").format(Number(payment.rows[0].amount));
    const period = new Intl.DateTimeFormat("en-CM", {
      month: "long",
      year: "numeric",
      timeZone: "Africa/Douala",
    }).format(new Date(`${payment.rows[0].period_month}T12:00:00+01:00`));
    await notify(
      client,
      "administrator",
      action === "received" ? "Teacher confirmed salary payment" : "Teacher disputed salary payment",
      action === "received"
        ? `A teacher confirmed receipt of XAF ${amount} for ${period}.`
        : `A teacher reported not receiving XAF ${amount} for ${period}.`,
      "teacher-salary-response",
      paymentId,
    );
    await client.query("COMMIT");
    updated = true;
  } catch (error) {
    await client.query("ROLLBACK");
    return failureResponse(services, "Teacher salary response", error, "Your salary response could not be saved.");
  } finally {
    client.release();
  }
  if (updated) await publishNotification(services, "administrator", paymentId, "Admin salary response notification");
  return services.jsonResponse(200, { updated: true, status: action });
}

export async function resolveTeacherSalaryDispute(
  services: PaymentFeatureServices,
  administratorId: string,
  paymentId: string,
): Promise<Response> {
  let teacherId = "";
  try {
    const result = await services.pool.query(
      `UPDATE tgf_teacher_salary_payments
       SET resolved_at = NOW(), resolved_by = $2, updated_at = NOW()
       WHERE id = $1 AND status = 'not_received' AND resolved_at IS NULL
       RETURNING id, teacher_id, amount::text, period_month::text`,
      [paymentId, services.databaseActorId(administratorId)],
    );
    if (!result.rowCount) {
      return services.jsonResponse(409, { error: "This dispute is already resolved or is not awaiting resolution." });
    }
    teacherId = result.rows[0].teacher_id;
    try {
      await services.pool.query(
        `INSERT INTO tgf_notifications (user_id, notification_type, title, body, data)
         VALUES ($1, 'teacher-salary-resolved', 'Salary dispute marked resolved',
                 'The administrator marked your salary dispute as resolved.', $2::jsonb)`,
        [teacherId, JSON.stringify({ salaryPaymentId: paymentId })],
      );
      await publishNotification(services, teacherId, paymentId, "Teacher salary resolution notification");
    } catch (error) {
      services.safeLogFailure("Teacher salary resolution notification", error);
    }
    return services.jsonResponse(200, { resolved: true });
  } catch (error) {
    return failureResponse(services, "Teacher salary dispute resolution", error, "The dispute could not be marked resolved.");
  }
}

export async function deleteStudentPayments(
  services: PaymentFeatureServices,
  request: Request,
  administratorId: string,
): Promise<Response> {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return services.jsonResponse(400, { error: "Select payment records to delete." });
  }
  const items = input && typeof input === "object" && !Array.isArray(input)
    ? (input as Record<string, unknown>).items
    : null;
  const validated = validatePaymentDeletionItems(items, services.isUuid);
  if (validated.error) return services.jsonResponse(400, { error: validated.error });
  if (!("value" in validated) || !validated.value) {
    return services.jsonResponse(400, { error: "Select valid payment records to delete." });
  }
  const results: Array<{ id: string; kind: string; status: string; reason?: string }> = [];
  const updatedStudents = new Set<string>();
  for (const item of validated.value) {
    const client = await services.pool.connect();
    try {
      await client.query("BEGIN");
      let kind = item.kind;
      let payment: { cloudinary_public_id?: string } | null = null;
      let found = false;
      if (!kind || kind === "receipt") {
        const receipt = await client.query(
          `SELECT cloudinary_public_id, student_user_id
           FROM tgf_payment_submissions WHERE id = $1 FOR UPDATE`,
          [item.id],
        );
        if (receipt.rowCount) {
          kind = "receipt";
          payment = receipt.rows[0];
          found = true;
        }
      }
      let studentId = payment && "student_user_id" in payment
        ? String(payment.student_user_id)
        : "";
      if (!found && (!kind || kind === "manual")) {
        const manual = await client.query(
          `SELECT manual.id, enrollment.user_id AS student_user_id
           FROM tgf_admin_recorded_payments manual
           JOIN tgf_enrollments enrollment ON enrollment.id = manual.enrollment_id
           WHERE manual.id = $1 FOR UPDATE OF manual`,
          [item.id],
        );
        if (manual.rowCount) {
          kind = "manual";
          found = true;
          studentId = manual.rows[0].student_user_id;
        }
      }
      if (!found) {
        await client.query("ROLLBACK");
        results.push({ id: item.id, kind: item.kind, status: "failed", reason: "This payment record no longer exists." });
        continue;
      }
      if (payment?.cloudinary_public_id &&
          !(await services.destroyPrivateCloudinaryAsset(payment.cloudinary_public_id))) {
        await client.query("ROLLBACK");
        results.push({
          id: item.id,
          kind,
          status: "failed",
          reason: "The receipt file could not be removed from secure storage. Nothing was deleted; try again.",
        });
        continue;
      }
      if (kind === "receipt") {
        await client.query("DELETE FROM tgf_payment_submissions WHERE id = $1", [item.id]);
      } else {
        await client.query("DELETE FROM tgf_admin_recorded_payments WHERE id = $1", [item.id]);
      }
      await client.query(
        `INSERT INTO tgf_payment_deletion_audit (payment_id, payment_kind, actor_user_id)
         VALUES ($1, $2, $3)`,
        [item.id, kind, services.databaseActorId(administratorId)],
      );
      await client.query("COMMIT");
      if (studentId) updatedStudents.add(studentId);
      results.push({ id: item.id, kind, status: "deleted" });
    } catch (error) {
      await client.query("ROLLBACK");
      if (isMissingSchema(error)) {
        return schemaUnavailable(services);
      }
      await Promise.all([...updatedStudents].map((studentId) =>
        services.publishCollaborationEvent(
          services.pool,
          studentId,
          "student-payment-updated",
          "",
        )));
      services.safeLogFailure("Student payment deletion", error);
      results.push({ id: item.id, kind: item.kind, status: "failed", reason: "This payment could not be deleted. Try again." });
    } finally {
      client.release();
    }
  }
  const deletedCount = results.filter((result) => result.status === "deleted").length;
  return services.jsonResponse(200, {
    deletedCount,
    failedCount: results.length - deletedCount,
    items: results,
  });
}
