const MAX_RECORDING_TITLE_LENGTH = 100;

export function validateRecordingTitle(value) {
  if (typeof value !== "string") {
    return { error: "Enter a recording title." };
  }
  const title = value.trim();
  if (!title) return { error: "Enter a recording title." };
  if (title.length > MAX_RECORDING_TITLE_LENGTH) {
    return { error: "Recording titles must be 100 characters or fewer." };
  }
  if (/[\u0000-\u001f\u007f]/.test(title)) {
    return { error: "Recording titles cannot contain control characters." };
  }
  return { title };
}
