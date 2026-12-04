export const MAX_WEEK_CONTENT_CHARACTERS = 30000;
export const MAX_PUBLISHED_WEEK_CONTENT_CHARACTERS = 12000;

export function buildWeekLessonContent(week) {
  if (!Array.isArray(week?.days) || week.days.length !== 5) return week?.lessonContent || "";
  return week.days.map((day) => [
    `Day ${day.dayNumber} | ${day.title}`,
    `Learning objectives: ${day.learningObjectives}`,
    day.contentOutline,
  ].join("\n")).join("\n\n");
}

export function recommendVideoModuleCount(durationSeconds) {
  if (!Number.isInteger(durationSeconds) || durationSeconds < 1) return null;
  return Math.min(8, Math.max(1, Math.ceil(durationSeconds / 3600)));
}

export function validateGeneratedCurriculum(value, expectedModuleCount, requireDailyLessons = false) {
  if (!Number.isInteger(expectedModuleCount) || expectedModuleCount < 1 || expectedModuleCount > 8) {
    return { error: "Choose a course duration between 1 and 8 modules." };
  }

  if (!value || typeof value !== "object" || Array.isArray(value) ||
      !Array.isArray(value.modules) || value.modules.length !== expectedModuleCount) {
    return { error: `The generated draft must contain exactly ${expectedModuleCount} modules.` };
  }
  if (value.sourceExtractionFallback !== undefined &&
      typeof value.sourceExtractionFallback !== "boolean") {
    return { error: "The generated draft has invalid source extraction status." };
  }
  if (value.sourceContentWarning !== undefined &&
      (typeof value.sourceContentWarning !== "string" ||
       value.sourceContentWarning.trim().length > 300)) {
    return { error: "The generated draft has an invalid source-content warning." };
  }

  const modules = [];
  for (const [moduleIndex, module] of value.modules.entries()) {
    if (!module || typeof module !== "object" || Array.isArray(module) ||
        typeof module.title !== "string" || module.title.trim().length < 2 ||
        module.title.trim().length > 120 ||
        typeof module.description !== "string" || module.description.length > 1000 ||
        typeof module.capstonePrompt !== "string" || module.capstonePrompt.trim().length < 20 ||
        module.capstonePrompt.trim().length > 5000 ||
        !Array.isArray(module.weeks) || module.weeks.length !== 4) {
      return { error: `Module ${moduleIndex + 1} has invalid details or does not contain four weekly blocks.` };
    }

    const weeks = [];
    for (const [weekIndex, week] of module.weeks.entries()) {
      const sourcePageStart = week?.sourcePageStart ?? null;
      const sourcePageEnd = week?.sourcePageEnd ?? null;
      if (!week || typeof week !== "object" || Array.isArray(week) ||
          typeof week.title !== "string" || week.title.trim().length < 2 ||
          week.title.trim().length > 120 ||
          typeof week.description !== "string" || week.description.length > 1200 ||
          typeof week.learningObjectives !== "string" || week.learningObjectives.length > 2000 ||
          typeof week.lessonContent !== "string" || week.lessonContent.trim().length < 20 ||
          week.lessonContent.length > MAX_WEEK_CONTENT_CHARACTERS ||
          (requireDailyLessons && week.days === undefined) ||
          !(
            sourcePageStart === null && sourcePageEnd === null ||
            Number.isInteger(sourcePageStart) && sourcePageStart > 0 &&
            Number.isInteger(sourcePageEnd) && sourcePageEnd >= sourcePageStart
          )) {
        return { error: `Module ${moduleIndex + 1}, week ${weekIndex + 1} has invalid lesson details.` };
      }
      const normalizedWeek = {
        title: week.title.trim(),
        description: week.description.trim(),
        learningObjectives: week.learningObjectives.trim(),
        lessonContent: week.lessonContent.trim(),
        sourcePageStart,
        sourcePageEnd,
      };
      if (week.days !== undefined) {
        if (!Array.isArray(week.days) || week.days.length !== 5) {
          return { error: `Module ${moduleIndex + 1}, week ${weekIndex + 1} must contain five study days.` };
        }
        const days = [];
        for (const [dayIndex, day] of week.days.entries()) {
          const dayPageStart = day?.sourcePageStart ?? null;
          const dayPageEnd = day?.sourcePageEnd ?? null;
          if (!day || typeof day !== "object" || Array.isArray(day) ||
              day.dayNumber !== dayIndex + 1 ||
              typeof day.title !== "string" || day.title.trim().length < 2 ||
              day.title.trim().length > 120 ||
              (typeof day.lessonContent !== "string" &&
                typeof day.contentOutline !== "string") ||
              (requireDailyLessons &&
                (typeof day.learningObjectives !== "string" ||
                 day.learningObjectives.trim().length < 5 ||
                 typeof day.contentOutline !== "string" ||
                 day.contentOutline.trim().length < 20)) ||
              (typeof day.lessonContent === "string" &&
                (day.lessonContent.trim().length < 20 ||
                 day.lessonContent.length > MAX_WEEK_CONTENT_CHARACTERS)) ||
              (typeof day.contentOutline === "string" &&
                (day.contentOutline.trim().length < 20 ||
                 day.contentOutline.length > MAX_WEEK_CONTENT_CHARACTERS)) ||
              !(
                dayPageStart === null && dayPageEnd === null ||
                Number.isInteger(dayPageStart) && dayPageStart > 0 &&
                Number.isInteger(dayPageEnd) && dayPageEnd >= dayPageStart
              )) {
            return { error: `Module ${moduleIndex + 1}, week ${weekIndex + 1}, day ${dayIndex + 1} has invalid lesson details.` };
          }
          days.push({
            dayNumber: day.dayNumber,
            title: day.title.trim(),
            ...(typeof day.learningObjectives === "string"
              ? { learningObjectives: day.learningObjectives.trim() }
              : {}),
            ...(typeof day.contentOutline === "string"
              ? { contentOutline: day.contentOutline.trim() }
              : {}),
            lessonContent: typeof day.lessonContent === "string"
              ? day.lessonContent.trim()
              : `Objectives: ${day.learningObjectives.trim()}\n\n${day.contentOutline.trim()}`,
            sourcePageStart: dayPageStart,
            sourcePageEnd: dayPageEnd,
          });
        }
        normalizedWeek.days = days;
        if (requireDailyLessons &&
            buildWeekLessonContent(normalizedWeek).length > MAX_PUBLISHED_WEEK_CONTENT_CHARACTERS) {
          return { error: `Module ${moduleIndex + 1}, week ${weekIndex + 1} has too much daily lesson content.` };
        }
      }
      weeks.push(normalizedWeek);
    }

    modules.push({
      title: module.title.trim(),
      description: module.description.trim(),
      capstonePrompt: module.capstonePrompt.trim(),
      weeks,
    });
  }

  return {
    curriculum: {
      ...(value.sourceExtractionFallback ? { sourceExtractionFallback: true } : {}),
      ...(value.sourceContentWarning
        ? { sourceContentWarning: value.sourceContentWarning.trim() }
        : {}),
      modules,
    },
  };
}

