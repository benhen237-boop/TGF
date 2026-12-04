ALTER TABLE tgf_programme_payment_plan_history
  ADD COLUMN IF NOT EXISTS registration_fee BIGINT NOT NULL DEFAULT 0;

UPDATE tgf_programme_payment_plan_history history
SET registration_fee = COALESCE((
  SELECT (item.value->>'amount')::BIGINT
  FROM jsonb_array_elements(history.installments) AS item(value)
  WHERE item.value->>'payment_category' = 'registration'
     OR lower(COALESCE(item.value->>'label', '')) IN
       ('registration fee', 'activation fee', 'activation and programme fee')
  ORDER BY (item.value->>'sequence_number')::INTEGER
  LIMIT 1
), 0)
WHERE history.registration_fee = 0;

CREATE TABLE IF NOT EXISTS tgf_programme_payment_plan_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  programme_id UUID NOT NULL REFERENCES tgf_programmes(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL CHECK (version_number > 0),
  total_fee BIGINT NOT NULL CHECK (total_fee >= 0),
  registration_fee BIGINT NOT NULL CHECK (registration_fee >= 0 AND registration_fee <= total_fee),
  payment_instructions TEXT NOT NULL DEFAULT '' CHECK (length(payment_instructions) <= 2000),
  effective_from TIMESTAMPTZ NOT NULL,
  effective_to TIMESTAMPTZ,
  changed_by UUID REFERENCES tgf_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (programme_id, version_number),
  CHECK (effective_to IS NULL OR effective_to > effective_from)
);

CREATE UNIQUE INDEX IF NOT EXISTS tgf_programme_payment_plan_one_current_version
  ON tgf_programme_payment_plan_versions (programme_id)
  WHERE effective_to IS NULL;

CREATE TABLE IF NOT EXISTS tgf_programme_payment_plan_version_installments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_version_id UUID NOT NULL
    REFERENCES tgf_programme_payment_plan_versions(id) ON DELETE CASCADE,
  sequence_number INTEGER NOT NULL CHECK (sequence_number BETWEEN 1 AND 24),
  label TEXT NOT NULL CHECK (length(trim(label)) BETWEEN 2 AND 120),
  amount BIGINT NOT NULL CHECK (amount > 0),
  payment_category TEXT NOT NULL DEFAULT 'installment'
    CHECK (payment_category IN ('registration', 'installment')),
  due_days_after_enrollment INTEGER
    CHECK (due_days_after_enrollment BETWEEN 0 AND 3650),
  window_start_date DATE,
  window_end_date DATE,
  UNIQUE (plan_version_id, sequence_number),
  CHECK (
    (due_days_after_enrollment IS NOT NULL AND window_start_date IS NULL AND window_end_date IS NULL)
    OR
    (due_days_after_enrollment IS NULL AND window_start_date IS NOT NULL
      AND window_end_date IS NOT NULL AND window_end_date >= window_start_date)
  )
);

CREATE INDEX IF NOT EXISTS tgf_programme_payment_plan_installments_by_version
  ON tgf_programme_payment_plan_version_installments (plan_version_id, sequence_number);

ALTER TABLE tgf_programmes
  ADD COLUMN IF NOT EXISTS current_payment_plan_version_id UUID;

ALTER TABLE tgf_enrollments
  ADD COLUMN IF NOT EXISTS payment_plan_version_id UUID;

WITH history_versions AS (
  SELECT history.*,
         row_number() OVER (
           PARTITION BY history.programme_id
           ORDER BY history.changed_at, history.id
         ) AS version_number,
         lag(history.changed_at) OVER (
           PARTITION BY history.programme_id
           ORDER BY history.changed_at, history.id
         ) AS previous_changed_at
  FROM tgf_programme_payment_plan_history history
  WHERE history.programme_id IS NOT NULL
)
INSERT INTO tgf_programme_payment_plan_versions (
  id, programme_id, version_number, total_fee, registration_fee, payment_instructions,
  effective_from, effective_to, changed_by, created_at
)
SELECT id, programme_id, version_number, total_fee, registration_fee, payment_instructions,
       COALESCE(previous_changed_at, '-infinity'::TIMESTAMPTZ), changed_at, changed_by, changed_at
FROM history_versions
ON CONFLICT (id) DO NOTHING;

INSERT INTO tgf_programme_payment_plan_version_installments (
  plan_version_id, sequence_number, label, amount, payment_category, due_days_after_enrollment
)
SELECT history.id,
       COALESCE((item.value->>'sequence_number')::INTEGER, item.ordinality::INTEGER),
       COALESCE(item.value->>'label', 'Programme payment'),
       (item.value->>'amount')::BIGINT,
       CASE
         WHEN item.value->>'payment_category' = 'registration'
           OR lower(COALESCE(item.value->>'label', '')) IN
             ('registration fee', 'activation fee', 'activation and programme fee')
           THEN 'registration'
         ELSE COALESCE(item.value->>'payment_category', 'installment')
       END,
       COALESCE((item.value->>'due_days_after_enrollment')::INTEGER, 0)
FROM tgf_programme_payment_plan_history history
CROSS JOIN LATERAL jsonb_array_elements(history.installments)
  WITH ORDINALITY AS item(value, ordinality)
JOIN tgf_programme_payment_plan_versions version ON version.id = history.id
ON CONFLICT (plan_version_id, sequence_number) DO NOTHING;

INSERT INTO tgf_programme_payment_plan_versions (
  programme_id, version_number, total_fee, registration_fee, payment_instructions,
  effective_from, changed_by, created_at
)
SELECT programme.id,
       COALESCE(MAX(version.version_number), 0) + 1,
       programme.total_fee,
       programme.registration_fee,
       programme.payment_instructions,
       COALESCE(MAX(version.effective_to), programme.created_at),
       NULL,
       NOW()
FROM tgf_programmes programme
LEFT JOIN tgf_programme_payment_plan_versions version
  ON version.programme_id = programme.id
GROUP BY programme.id
ON CONFLICT (programme_id, version_number) DO NOTHING;

INSERT INTO tgf_programme_payment_plan_version_installments (
  plan_version_id, sequence_number, label, amount, payment_category,
  due_days_after_enrollment
)
SELECT version.id,
       installment.sequence_number,
       installment.label,
       installment.amount,
       installment.payment_category,
       installment.due_days_after_enrollment
FROM tgf_programme_payment_plan_versions version
JOIN tgf_programme_payment_installments installment
  ON installment.programme_id = version.programme_id
WHERE version.effective_to IS NULL
ON CONFLICT (plan_version_id, sequence_number) DO NOTHING;

UPDATE tgf_programmes programme
SET current_payment_plan_version_id = version.id
FROM tgf_programme_payment_plan_versions version
WHERE version.programme_id = programme.id
  AND version.effective_to IS NULL;

WITH enrollment_versions AS (
  SELECT enrollment.id AS enrollment_id,
         (
           SELECT candidate.id
           FROM tgf_programme_payment_plan_versions candidate
           WHERE candidate.programme_id = enrollment.programme_id
             AND candidate.effective_from <= enrollment.enrolled_at
             AND (candidate.effective_to IS NULL OR enrollment.enrolled_at < candidate.effective_to)
           ORDER BY candidate.effective_from DESC, candidate.version_number DESC
           LIMIT 1
         ) AS version_id
  FROM tgf_enrollments enrollment
  WHERE enrollment.payment_plan_version_id IS NULL
)
UPDATE tgf_enrollments enrollment
SET payment_plan_version_id = enrollment_versions.version_id
FROM enrollment_versions
WHERE enrollment.id = enrollment_versions.enrollment_id
  AND enrollment_versions.version_id IS NOT NULL;

ALTER TABLE tgf_programmes
  ADD CONSTRAINT tgf_programmes_current_payment_plan_version_fk
  FOREIGN KEY (current_payment_plan_version_id)
  REFERENCES tgf_programme_payment_plan_versions(id)
  ON DELETE SET NULL;

ALTER TABLE tgf_enrollments
  ADD CONSTRAINT tgf_enrollments_payment_plan_version_fk
  FOREIGN KEY (payment_plan_version_id)
  REFERENCES tgf_programme_payment_plan_versions(id)
  ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS tgf_enrollments_payment_plan_version
  ON tgf_enrollments (payment_plan_version_id);
