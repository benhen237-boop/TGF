const technicalErrorPattern =
  /\b(?:postgres(?:ql)?|sql(?:state)?|column|relation|constraint|schema|query|database|cloudinary|stripe|paypal|openai|gemini|anthropic|claude|cohere|mistral|groq|perplexity|huggingface|mysql|redis|supabase|firebase|vercel|aws|azure|s3|neon|resend|twilio|sendgrid|paddle|flutterwave|paystack|razorpay|square|braintree|adyen|backblaze|minio|wasabi|cloudflare|gcs|undefined|null|invalid id|invalid uuid)\b|syntax error|violates .*constraint|could not connect|connection (?:terminated|refused|failed)|fetch failed|invalid input syntax|duplicate key|does not exist|permission denied|current transaction is aborted|not-null constraint|api key|unauthorized/i;

const signInReferencePattern =
  /^We couldn't sign you in right now\. Please try again in a moment\. \(Reference: [A-Z0-9]+\)$/;

const safeOperationalMessages = new Set([
  "We couldn't load your session. Please try again.",
  "We couldn't load the overview. Try again.",
]);

export function sanitizeApiError(status, message) {
  if (typeof message !== "string" || !message) return message;
  const isKnownSafeServerMessage =
    signInReferencePattern.test(message) || safeOperationalMessages.has(message);
  if ((status >= 500 && !isKnownSafeServerMessage) || technicalErrorPattern.test(message)) {
    return "We couldn't complete your request. Please try again.";
  }
  return message;
}
