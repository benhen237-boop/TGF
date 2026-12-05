export const MAX_WEEK_CONTENT_CHARACTERS = 30000;
export const MAX_PUBLISHED_WEEK_CONTENT_CHARACTERS = 12000;

function usableText(value) {
  return typeof value === "string" &&
    value.trim() &&
    !/\b(?:undefined|null|NaN)\b|\[object Object\]/i.test(value)
    ? value.trim()
    : "";
}

function completeText(value, minimumLength) {
  return typeof value === "string" &&
    value.trim().length >= minimumLength &&
    !/\b(?:undefined|null|NaN)\b|\[object Object\]/i.test(value)
    ? value.trim()
    : "";
}

export function buildWeekLessonContent(week) {
  if (!Array.isArray(week?.days) || week.days.length !== 5) {
    return usableText(week?.lessonContent);
  }
  return week.days.map((day, index) => {
    const dayNumber = Number.isInteger(day?.dayNumber) ? day.dayNumber : index + 1;
    const title = usableText(day?.title) || `Day ${dayNumber}`;
    const objectives = usableText(day?.learningObjectives);
    const outline = usableText(day?.contentOutline) || usableText(day?.lessonContent);
    const pageStart = Number.isInteger(day?.sourcePageStart) ? day.sourcePageStart : null;
    const pageEnd = Number.isInteger(day?.sourcePageEnd) ? day.sourcePageEnd : null;
    const pageLabel = pageStart && pageEnd
      ? pageStart === pageEnd
        ? `Source page ${pageStart}`
        : `Source pages ${pageStart}-${pageEnd}`
      : "";
    const markerTitle = [title, pageLabel].filter(Boolean).join(" · ");
    return [
      `Day ${dayNumber} | ${markerTitle}`,
      ...(objectives ? [`Learning objectives: ${objectives}`] : []),
      ...(outline ? [outline] : []),
    ].join("\n");
  }).join("\n\n");
}

export function validateWeekLessonRepair(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      !Array.isArray(value.days) || value.days.length !== 5) {
    return { error: "The weekly lesson repair must contain five daily lessons." };
  }
  const days = [];
  for (const [index, day] of value.days.entries()) {
    if (!day || typeof day !== "object" || Array.isArray(day) ||
        day.dayNumber !== index + 1) {
      return { error: `Day ${index + 1} has invalid lesson details.` };
    }
    if (!completeText(day.title, 2) ||
        day.title.trim().length > 120) {
      return { error: `Day ${index + 1} has no valid title.` };
    }
    if (!completeText(day.learningObjectives, 5) ||
        day.learningObjectives.trim().length < 5 ||
        day.learningObjectives.trim().length > 2000) {
      return { error: `Day ${index + 1} has no valid learning objectives.` };
    }
    if (!completeText(day.contentOutline, 20) ||
        day.contentOutline.trim().length < 20 ||
        day.contentOutline.trim().length > MAX_WEEK_CONTENT_CHARACTERS) {
      return { error: `Day ${index + 1} has no valid content outline.` };
    }
    days.push({
      dayNumber: index + 1,
      title: day.title.trim(),
      learningObjectives: day.learningObjectives.trim(),
      contentOutline: day.contentOutline.trim(),
    });
  }
  const repair = { days };
  if (buildWeekLessonContent(repair).length > MAX_PUBLISHED_WEEK_CONTENT_CHARACTERS) {
    return { error: "This weekly lesson is too long to publish. Shorten the daily outlines." };
  }
  return { repair };
}

export function mergeWeekLessonRepair(existingLessonContent, generatedRepair) {
  const existingText = String(existingLessonContent || "");
  const markers = [...existingText.matchAll(/^Day ([1-5]) \| ([^\r\n]+)\r?\n/gm)];
  if (markers.length !== 5 ||
      markers.some((marker, index) => Number(marker[1]) !== index + 1) ||
      markers[0].index !== 0 ||
      !Array.isArray(generatedRepair?.days) ||
      generatedRepair.days.length !== 5) {
    return generatedRepair;
  }

  const days = generatedRepair.days.map((day, index) => {
    const marker = markers[index];
    const nextMarker = markers[index + 1];
    const bodyStart = marker.index + marker[0].length;
    const bodyEnd = nextMarker ? nextMarker.index : existingText.length;
    const existingBody = existingText.slice(bodyStart, bodyEnd);
    const existingTitle = marker[2]
      .replace(/\s*[·-]\s*Source pages?\s+\d.*$/i, "")
      .trim();
    const title = /^Day [1-5]$/i.test(existingTitle) ||
      /^Source pages?\s+\d/i.test(existingTitle)
      ? ""
      : completeText(existingTitle, 2);
    const objectivesMatch = existingBody.match(/^\s*Learning objectives:\s*([^\r\n]+)/im);
    const objectives = completeText(objectivesMatch?.[1], 5);
    const outline = completeText(
      existingBody.replace(/^\s*Learning objectives:\s*[^\r\n]*\r?\n?/im, "").trim(),
      20,
    );
    return {
      ...day,
      title: title || day.title,
      learningObjectives: objectives || day.learningObjectives,
      contentOutline: outline || day.contentOutline,
    };
  });
  return { days };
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
          if (requireDailyLessons) {
            if (!completeText(day?.title, 2)) {
              return { error: `Module ${moduleIndex + 1}, Week ${weekIndex + 1}, Day ${dayIndex + 1} has no title.` };
            }
            if (!completeText(day?.learningObjectives, 5)) {
              return { error: `Module ${moduleIndex + 1}, Week ${weekIndex + 1}, Day ${dayIndex + 1} has no objectives.` };
            }
            if (!completeText(day?.contentOutline, 20)) {
              return { error: `Module ${moduleIndex + 1}, Week ${weekIndex + 1}, Day ${dayIndex + 1} has no content outline.` };
            }
          }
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

