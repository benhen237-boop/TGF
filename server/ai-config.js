export const OPENAI_CURRICULUM_MODEL = process.env.OPENAI_MODEL || "gpt-4o-mini";
export const GEMINI_CURRICULUM_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

export function getCurriculumProviderConfiguration() {
  return {
    openAiApiKey: process.env.OPENAI_API_KEY || "",
    geminiApiKey: process.env.GEMINI_API_KEY || "",
    openAiModel: OPENAI_CURRICULUM_MODEL,
    geminiModel: GEMINI_CURRICULUM_MODEL,
  };
}

export function getCurriculumProviderCandidates({ isVideo, openAiApiKey, geminiApiKey }) {
  if (isVideo) {
    return geminiApiKey ? [{ name: "gemini", apiKey: geminiApiKey }] : [];
  }
  return [
    ...(openAiApiKey ? [{ name: "openai", apiKey: openAiApiKey }] : []),
    ...(geminiApiKey ? [{ name: "gemini", apiKey: geminiApiKey }] : []),
  ];
}

export function selectCurriculumProvider(configuration) {
  return getCurriculumProviderCandidates(configuration)[0] || null;
}

/**
 * @template T
 * @param {Array<{name: string, apiKey: string}>} providers
 * @param {(provider: {name: string, apiKey: string}) => Promise<T>} generate
 * @returns {Promise<T>}
 */
export async function generateWithCurriculumProviderFallback(providers, generate) {
  if (!providers.length) throw new Error("No curriculum provider is configured.");

  let providerIndex = 0;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await generate(providers[providerIndex]);
    } catch (error) {
      const failureKind = error && typeof error === "object" && "failureKind" in error
        ? String(error.failureKind)
        : "";
      if (providerIndex + 1 < providers.length &&
          (failureKind === "configuration" || attempt === 1)) {
        providerIndex += 1;
        continue;
      }
      if (failureKind === "configuration" || failureKind === "unreadable" || attempt === 3) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
    }
  }
  throw new Error("Curriculum generation did not complete.");
}
