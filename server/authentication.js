import { verifyPassword } from "./account-security.js";

export function evaluateSignIn(user, password) {
  if (!user || !verifyPassword(password, user.password_hash)) {
    return { status: 401, error: "Incorrect email or password." };
  }
  if (user.is_frozen) {
    return { status: 403, error: "This account is suspended. Contact your administrator." };
  }
  if (user.account_status === "rejected") {
    return { status: 403, error: "This account was not approved. Contact your administrator." };
  }
  return { status: 200, user };
}

export function signInServerError(referenceCode, error) {
  const errorCode =
    error && typeof error === "object" && "code" in error
      ? String(error.code || "unexpected")
      : "unexpected";
  const errorMessage =
    error instanceof Error
      ? error.message
          .replace(/\b(password|token|secret|authorization)\b[^,\r\n]*/gi, "[redacted]")
          .slice(0, 500)
      : "Unknown sign-in error.";
  return {
    status: 503,
    error: `We couldn't sign you in right now. Please try again in a moment. (Reference: ${referenceCode})`,
    errorCode,
    errorMessage,
  };
}
