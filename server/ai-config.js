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

export function selectCurriculumProvider({ isVideo, openAiApiKey, geminiApiKey }) {
  if (isVideo) {
    return geminiApiKey ? { name: "gemini", apiKey: geminiApiKey } : null;
  }
  if (openAiApiKey) return { name: "openai", apiKey: openAiApiKey };
  if (geminiApiKey) return { name: "gemini", apiKey: geminiApiKey };
  return null;
}
