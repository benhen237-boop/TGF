function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringifyMessage(value) {
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, (key, nestedValue) =>
      /^(?:api[_-]?key|api[_-]?secret|signature|token|access[_-]?token|authorization|password)$/i.test(key)
        ? "[redacted]"
        : nestedValue) || "Cloudinary returned an empty error message.";
  } catch {
    return "Cloudinary returned a non-serializable error message.";
  }
}

function sanitizeMessage(value, secrets) {
  let message = stringifyMessage(value)
    .replace(/https?:\/\/[^\s"'<>]+/gi, "[provider URL]")
    .replace(/\b(api_key|api_secret|signature|token|access_token|authorization)=([^\s&]+)/gi, "$1=[redacted]")
    .replace(/\bBearer\s+\S+/gi, "Bearer [redacted]");
  for (const secret of secrets) {
    if (typeof secret === "string" && secret) message = message.split(secret).join("[redacted]");
  }
  return message.replace(/[\r\n\t]+/g, " ").trim().slice(0, 500) ||
    "Cloudinary returned an unknown error.";
}

export function getCloudinaryErrorDetails(error, secrets = []) {
  const outer = isRecord(error) ? error : null;
  const nested = isRecord(outer?.error) ? outer.error : null;
  const embedded = isRecord(outer?.message) ? outer.message : null;
  const messageSource = nested || embedded || outer;
  const messageValue = nested?.message ?? embedded?.message ??
    outer?.message ?? (typeof error === "string" ? error : undefined);
  const httpCodeValue = nested?.http_code ?? embedded?.http_code ?? outer?.http_code;
  const nameValue = nested?.name ?? embedded?.name ?? outer?.name;
  const codeValue = nested?.code ?? embedded?.code ?? outer?.code ?? httpCodeValue;
  const httpCode = Number(httpCodeValue);
  const safeName = typeof nameValue === "string"
    ? sanitizeMessage(nameValue, secrets).slice(0, 100)
    : "CloudinaryError";
  return {
    name: safeName,
    http_code: Number.isInteger(httpCode) && httpCode >= 100 && httpCode <= 599 ? httpCode : null,
    code: codeValue === undefined || codeValue === null
      ? "unknown"
      : sanitizeMessage(codeValue, secrets).slice(0, 80),
    message: sanitizeMessage(
      messageValue ?? (messageSource ? "Cloudinary returned an unknown error." : error),
      secrets,
    ),
  };
}
