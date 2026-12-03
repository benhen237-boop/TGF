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
