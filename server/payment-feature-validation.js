export function normalizeMobileMoneyAccount(input) {
  const providerName = typeof input.providerName === "string" ? input.providerName.trim() : "";
  const accountHolderName = typeof input.accountHolderName === "string"
    ? input.accountHolderName.trim()
    : "";
  const phone = typeof input.phone === "string" ? input.phone.trim() : "";
  const phoneE164 = phone.replace(/[\s()-]/g, "");
  const isActive = input.isActive === undefined ? true : input.isActive;
  const sortOrder = input.sortOrder === undefined ? 0 : Number(input.sortOrder);

  if (providerName.length < 2 || providerName.length > 80) {
    return { error: "Enter a mobile money provider name between 2 and 80 characters." };
  }
  if (accountHolderName.length < 2 || accountHolderName.length > 120) {
    return { error: "Enter an account holder name between 2 and 120 characters." };
  }
  if (!/^\+2376\d{8}$/.test(phoneE164)) {
    return { error: "Enter a Cameroon mobile number, for example +237 6XX XXX XXX." };
  }
  if (typeof isActive !== "boolean") {
    return { error: "Choose whether this payment number is active." };
  }
  if (!Number.isSafeInteger(sortOrder) || sortOrder < 0 || sortOrder > 10000) {
    return { error: "Enter a display order from 0 to 10,000." };
  }
  return { value: { providerName, accountHolderName, phoneE164, isActive, sortOrder } };
}

export function normalizeSalaryPayment(input) {
  const teacherId = typeof input.teacherId === "string" ? input.teacherId.trim() : "";
  const amountText = typeof input.amount === "string" || typeof input.amount === "number"
    ? String(input.amount).trim()
    : "";
  const amountDigits = amountText.replace(/[,\s]/g, "");
  const amount = /^\d+$/.test(amountDigits) ? Number(amountDigits) : NaN;
  const period = typeof input.period === "string" ? input.period.trim() : "";
  const periodDate = /^\d{4}-(0[1-9]|1[0-2])$/.test(period) ? `${period}-01` : "";
  const note = typeof input.note === "string" ? input.note.trim() : "";
  const paymentMethod = typeof input.paymentMethod === "string"
    ? input.paymentMethod.trim()
    : "";
  const paymentReference = typeof input.paymentReference === "string"
    ? input.paymentReference.trim()
    : "";

  if (!teacherId) return { error: "Choose a teacher." };
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return { error: "Enter a whole-number salary amount greater than zero." };
  }
  if (!periodDate) return { error: "Choose a valid salary month." };
  if (note.length > 1000) return { error: "The note must be 1,000 characters or fewer." };
  if (paymentMethod.length > 80) {
    return { error: "The payment method must be 80 characters or fewer." };
  }
  if (paymentReference.length > 250) {
    return { error: "The payment reference must be 250 characters or fewer." };
  }
  return {
    value: { teacherId, amount, periodDate, note, paymentMethod, paymentReference },
  };
}

export function validatePaymentDeletionItems(items, isUuid) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 100) {
    return { error: "Select between 1 and 100 payment records to delete." };
  }
  const seen = new Set();
  const normalized = [];
  for (const item of items) {
    const id = typeof item === "string" ? item : item?.id;
    const kind = typeof item === "string" ? "" : item?.kind;
    if (!isUuid(id) || (kind && kind !== "receipt" && kind !== "manual")) {
      return { error: "One or more selected payment records are invalid." };
    }
    const key = `${id}:${kind}`;
    if (seen.has(key)) return { error: "The selected payment records contain duplicates." };
    seen.add(key);
    normalized.push({ id, kind });
  }
  return { value: normalized };
}
