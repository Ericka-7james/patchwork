import { describe, expect, it } from "vitest";

import {
  createFitReport,
  createInitialFitState,
  DENSITY_BALANCED,
  DENSITY_NORMAL,
  DENSITY_ROOMY,
  getAutomaticReduction,
  getMinimumExperienceLimits,
  getOldestVisibleExperienceIndex,
  getTargetDensity,
  selectVisibleExperience,
  selectVisibleProjects,
  selectVisibleSkillEntries,
} from "../../../../components/resume/harvard/harvardResumeFit";

describe("harvardResumeFit", () => {
  it("creates initial fit state from source counts", () => {
    expect(
      createInitialFitState({
        skillCategoryCount: 4,
        projectCount: 2,
        experienceBulletLimits: [5, 4],
      })
    ).toEqual({
      fitLevelIndex: 0,
      skillCategoryLimit: 4,
      projectLimit: 2,
      experienceBulletLimits: [5, 4],
      hiddenExperienceIndexes: [],
      density: DENSITY_NORMAL,
      densityAttempted: false,
      autoFitReason: "",
      pageKeys: [],
      settled: false,
    });
  });

  it("limits minimum bullets to three per experience", () => {
    expect(
      getMinimumExperienceLimits([
        {
          bullets: ["1", "2", "3", "4"],
        },
        {
          bullets: ["1", "2"],
        },
      ])
    ).toEqual([3, 2]);
  });

  it("finds the oldest visible experience", () => {
    const experience = [
      {
        heading: "Newest Company",
        dates: "2026 – Present",
      },
      {
        heading: "Oldest Company",
        dates: "2022 – 2023",
      },
      {
        heading: "Middle Company",
        dates: "2024 – 2025",
      },
    ];

    expect(getOldestVisibleExperienceIndex(experience)).toBe(1);

    expect(getOldestVisibleExperienceIndex(experience, [1])).toBe(2);
  });

  it("does not hide the only remaining experience", () => {
    expect(
      getOldestVisibleExperienceIndex([
        {
          dates: "2025",
        },
      ])
    ).toBe(-1);
  });

  it("selects density from fill ratio", () => {
    expect(getTargetDensity(0.2)).toBe(DENSITY_NORMAL);

    expect(getTargetDensity(0.5)).toBe(DENSITY_BALANCED);

    expect(getTargetDensity(0.6)).toBe(DENSITY_ROOMY);
  });

  it("selects visible skills", () => {
    const skills = [
      ["One", ["1"]],
      ["Two", ["2"]],
      ["Three", ["3"]],
    ];

    expect(selectVisibleSkillEntries(skills, 2)).toEqual(skills.slice(0, 2));
  });

  it("selects visible projects", () => {
    const projects = [
      {
        heading: "Project One",
      },
      {
        heading: "Project Two",
      },
    ];

    expect(selectVisibleProjects(projects, 1)).toEqual([projects[0]]);
  });

  it("applies bullet limits and hidden experience indexes", () => {
    const result = selectVisibleExperience({
      experience: [
        {
          heading: "Company A",

          bullets: ["A1", "A2", "A3"],
        },
        {
          heading: "Company B",

          bullets: ["B1", "B2", "B3"],
        },
      ],

      experienceBulletLimits: [2, 3],

      hiddenExperienceIndexes: [1],
    });

    expect(result).toEqual([
      {
        heading: "Company A",

        bullets: ["A1", "A2"],

        sourceIndex: 0,
      },
    ]);
  });

  it("reduces fit level before removing content", () => {
    const fitState = createInitialFitState({
      skillCategoryCount: 4,
      projectCount: 2,
      experienceBulletLimits: [4],
    });

    const reduction = getAutomaticReduction({
      fitState,
      reason: "overflow",
      allowExperienceHiding: true,

      skillEntries: [
        ["One", ["1"]],
        ["Two", ["2"]],
        ["Three", ["3"]],
        ["Four", ["4"]],
      ],

      projects: [
        {
          heading: "One",
        },
        {
          heading: "Two",
        },
      ],

      experience: [
        {
          heading: "Company",

          bullets: ["1", "2", "3", "4"],
        },
      ],

      minimumExperienceBulletLimits: [3],
    });

    expect(reduction.fitLevelIndex).toBe(1);

    expect(reduction.autoFitReason).toBe("overflow");
  });

  it("creates a report describing removed content", () => {
    const fitState = {
      fitLevelIndex: 2,
      skillCategoryLimit: 3,
      projectLimit: 1,
      experienceBulletLimits: [3],
      hiddenExperienceIndexes: [],
      density: DENSITY_NORMAL,

      densityAttempted: true,
      autoFitReason: "overflow",

      pageKeys: [],
      settled: true,
    };

    const report = createFitReport({
      fits: true,

      pages: [["header"], ["experience-heading"]],

      mode: "two-page-light",

      lastPageFillRatio: 0.4,

      fitLevel: "tight",

      fitState,

      skillEntries: [
        ["One", ["1"]],
        ["Two", ["2"]],
        ["Three", ["3"]],
        ["Four", ["4"]],
      ],

      projects: [
        {
          heading: "Project One",

          dates: "2026",
        },
        {
          heading: "Project Two",

          dates: "2025",
        },
      ],

      experience: [
        {
          heading: "Company",

          dates: "2025",

          bullets: ["One", "Two", "Three", "Four"],
        },
      ],

      initialExperienceBulletLimits: [4],
    });

    expect(report).toMatchObject({
      fits: true,
      pageCount: 2,
      removedSkills: 1,
      removedProjects: 1,
      removedExperienceBullets: 1,
      removedSkillCategories: ["Four"],
    });

    expect(report.reducedExperienceBullets[0].hiddenBullets).toEqual(["Four"]);
  });
});
