import test from "node:test";
import assert from "node:assert/strict";
import {
  buildWeekLessonContent,
  recommendVideoModuleCount,
  mergeWeekLessonRepair,
  validateGeneratedCurriculum,
  validateWeekLessonRepair,
} from "./course-curriculum.js";

function validModule() {
  return {
    title: "Foundations",
    description: "Core ideas for the course.",
    capstonePrompt: "Create a practical project that demonstrates the course skills.",
    weeks: Array.from({ length: 4 }, (_, index) => ({
      title: `Week ${index + 1}`,
      description: "Study the key concepts and apply them.",
      learningObjectives: "Explain the concepts and use them in a practical task.",
      lessonContent: "Read this lesson, practise the steps, and check your understanding.",
    })),
  };
}

function validModuleWithDailyLessons(moduleIndex) {
  const module = validModule();
  module.title = `Module ${moduleIndex + 1}`;
  module.weeks = module.weeks.map((week, weekIndex) => ({
    ...week,
    days: Array.from({ length: 5 }, (_, dayIndex) => ({
      dayNumber: dayIndex + 1,
      title: `Day ${dayIndex + 1}`,
      learningObjectives: "Explain the source concepts and apply them in practice.",
      contentOutline: `Module ${moduleIndex + 1}, week ${weekIndex + 1}, day ${dayIndex + 1}: review a source concept, practise it, and complete an applied activity.`,
    })),
  }));
  return module;
}

test("accepts and normalizes a curriculum with the requested module count", () => {
  const result = validateGeneratedCurriculum({
    modules: [{ ...validModule(), title: "  Foundations  " }],
  }, 1);

  assert.equal(result.error, undefined);
  assert.equal(result.curriculum.modules[0].title, "Foundations");
  assert.equal(result.curriculum.modules[0].weeks.length, 4);
});

test("rejects a generated curriculum with the wrong number of modules or weeks", () => {
  assert.match(
    validateGeneratedCurriculum({ modules: [validModule()] }, 2).error,
    /exactly 2 modules/,
  );
  assert.match(
    validateGeneratedCurriculum({
      modules: [{ ...validModule(), weeks: validModule().weeks.slice(0, 3) }],
    }, 1).error,
    /four weekly blocks/,
  );
});

test("validates exact four-week and twenty-day structures at 1, 3, and 8 modules", () => {
  for (const moduleCount of [1, 3, 8]) {
    const result = validateGeneratedCurriculum({
      modules: Array.from({ length: moduleCount }, (_, index) =>
        validModuleWithDailyLessons(index)),
    }, moduleCount, true);

    assert.equal(result.error, undefined);
    assert.equal(result.curriculum.modules.length, moduleCount);
    assert.equal(
      result.curriculum.modules.reduce((total, module) => total + module.weeks.length, 0),
      moduleCount * 4,
    );
    assert.equal(
      result.curriculum.modules.reduce((total, module) =>
        total + module.weeks.reduce((weekTotal, week) => weekTotal + week.days.length, 0), 0),
      moduleCount * 20,
    );
  }
});

test("recommends one module per video hour, capped at eight", () => {
  assert.equal(recommendVideoModuleCount(1), 1);
  assert.equal(recommendVideoModuleCount(3600), 1);
  assert.equal(recommendVideoModuleCount(3601), 2);
  assert.equal(recommendVideoModuleCount(8 * 3600 + 1), 8);
  assert.equal(recommendVideoModuleCount(0), null);
});

test("rejects a block without student-facing lesson content", () => {
  const module = validModule();
  module.weeks[2].lessonContent = "too short";

  assert.match(
    validateGeneratedCurriculum({ modules: [module] }, 1).error,
    /week 3 has invalid lesson details/,
  );
});

test("preserves valid source page ranges and rejects inconsistent ranges", () => {
  const module = validModule();
  module.weeks[0].sourcePageStart = 3;
  module.weeks[0].sourcePageEnd = 5;

  const result = validateGeneratedCurriculum({ modules: [module] }, 1);
  assert.equal(result.curriculum.modules[0].weeks[0].sourcePageStart, 3);
  assert.equal(result.curriculum.modules[0].weeks[0].sourcePageEnd, 5);

  module.weeks[0].sourcePageEnd = 2;
  assert.match(
    validateGeneratedCurriculum({ modules: [module] }, 1).error,
    /week 1 has invalid lesson details/,
  );
});

test("preserves five ordered study days and the source extraction warning", () => {
  const module = validModule();
  module.weeks[0].days = Array.from({ length: 5 }, (_, index) => ({
    dayNumber: index + 1,
    title: `Day ${index + 1}`,
    lessonContent: `Study source page ${index + 1} and complete the daily activity.`,
    sourcePageStart: index + 1,
    sourcePageEnd: index + 1,
  }));
  const result = validateGeneratedCurriculum({
    sourceExtractionFallback: true,
    modules: [module],
  }, 1);

  assert.equal(result.curriculum.sourceExtractionFallback, true);
  assert.equal(result.curriculum.modules[0].weeks[0].days.length, 5);
  assert.equal(result.curriculum.modules[0].weeks[0].days[4].sourcePageStart, 5);

  module.weeks[0].days.pop();
  assert.match(
    validateGeneratedCurriculum({ modules: [module] }, 1).error,
    /must contain five study days/,
  );
});

test("preserves a short-source warning in the validated draft", () => {
  const warning = "The source content is short for 1 module. Review the draft carefully.";
  const result = validateGeneratedCurriculum({
    sourceContentWarning: warning,
    modules: [validModule()],
  }, 1);

  assert.equal(result.curriculum.sourceContentWarning, warning);
});

test("requires complete daily lesson details when generating a course submission", () => {
  const module = validModule();
  for (const [weekIndex, week] of module.weeks.entries()) {
    week.days = Array.from({ length: 5 }, (_, index) => ({
      dayNumber: index + 1,
      title: `Day ${index + 1}`,
      learningObjectives: "Explain and apply the source concepts.",
      contentOutline: `Week ${weekIndex + 1}, day ${index + 1}: review a concept, practise its application, and complete a source-based activity.`,
    }));
  }
  const result = validateGeneratedCurriculum({ modules: [module] }, 1, true);

  assert.equal(result.error, undefined);
  const lessonContent = buildWeekLessonContent(result.curriculum.modules[0].weeks[0]);
  assert.match(lessonContent, /^Day 1 \| Day 1/);
  assert.match(lessonContent, /Learning objectives:/);
  assert.equal((lessonContent.match(/^Day [1-5] \|/gm) || []).length, 5);

  delete module.weeks[0].days[2].contentOutline;
  assert.match(
    validateGeneratedCurriculum({ modules: [module] }, 1, true).error,
    /Day 3 has no content outline/,
  );
});

test("reports the exact missing daily field before draft approval", () => {
  const module = validModuleWithDailyLessons(0);
  delete module.weeks[1].days[2].learningObjectives;

  assert.equal(
    validateGeneratedCurriculum({ modules: [module] }, 1, true).error,
    "Module 1, Week 2, Day 3 has no objectives.",
  );
});

test("omits missing objectives and uses the available lesson outline", () => {
  const week = {
    days: Array.from({ length: 5 }, (_, index) => ({
      dayNumber: index + 1,
      title: `Lesson ${index + 1}`,
      learningObjectives: index === 0 ? "undefined" : "Explain and apply the key ideas.",
      lessonContent: `Study the source material and complete the practical activity for lesson ${index + 1}.`,
    })),
  };
  const lesson = buildWeekLessonContent(week);

  assert.doesNotMatch(lesson, /undefined|null|NaN|\[object Object\]/i);
  assert.doesNotMatch(lesson, /Day 1 \| Day 1/);
  assert.doesNotMatch(lesson, /Learning objectives:\s*\n/);
  assert.match(lesson, /Study the source material/);
});

test("validates a five-day repair before it can be reviewed", () => {
  const repair = {
    days: Array.from({ length: 5 }, (_, index) => ({
      dayNumber: index + 1,
      title: `Inspection practice ${index + 1}`,
      learningObjectives: "Identify the relevant steps and apply them to the task.",
      contentOutline: `Review the source procedure, practise step ${index + 1}, and record the result for instructor feedback.`,
    })),
  };

  assert.equal(validateWeekLessonRepair(repair).error, undefined);
  delete repair.days[3].contentOutline;
  assert.equal(
    validateWeekLessonRepair(repair).error,
    "Day 4 has no valid content outline.",
  );
});

test("keeps complete published daily fields and fills only incomplete ones", () => {
  const generated = {
    days: Array.from({ length: 5 }, (_, index) => ({
      dayNumber: index + 1,
      title: `Generated title ${index + 1}`,
      learningObjectives: "Generated objectives explain the lesson task.",
      contentOutline: `Generated outline ${index + 1} describes the source concepts and applied practice activity.`,
    })),
  };
  const existing = [
    "Day 1 | Equipment safety checks",
    "Learning objectives: Inspect equipment and identify the required safety checks.",
    "Review the inspection sequence, practise identifying damaged parts, and record a safe response.",
    ...Array.from({ length: 4 }, (_, index) => [
      `Day ${index + 2} | Source pages ${index + 2}-${index + 3}`,
      "Learning objectives: undefined",
      "undefined",
    ].join("\n")),
  ].join("\n");
  const merged = mergeWeekLessonRepair(existing, generated);

  assert.equal(merged.days[0].title, "Equipment safety checks");
  assert.equal(merged.days[0].learningObjectives,
    "Inspect equipment and identify the required safety checks.");
  assert.match(merged.days[0].contentOutline, /inspection sequence/);
  assert.equal(merged.days[1].title, "Generated title 2");
});

