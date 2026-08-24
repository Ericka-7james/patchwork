import { describe, expect, it } from "vitest";

import {
  createFitReport,
  createInitialFitState,
  DENSITY_BALANCED,
  DENSITY_NORMAL,
  DENSITY_ROOMY,
  FIT_LEVELS,
  getAutomaticReduction,
  getExperienceStartYear,
  getMinimumExperienceLimits,
  getOldestVisibleExperienceIndex,
  getTargetDensity,
  MIN_EXPERIENCE_BULLETS_PER_ENTRY,
  MIN_PROJECTS,
  MIN_SKILL_CATEGORIES,
  ROOMY_FILL_RATIO,
  SECOND_PAGE_MIN_FILL_RATIO,
  SECOND_PAGE_SPARSE_THRESHOLD,
  selectVisibleExperience,
  selectVisibleProjects,
  selectVisibleSkillEntries,
} from "../../../../components/resume/harvard/harvardResumeFit";

/**
 * Creates a complete fit state suitable for reduction tests.
 *
 * @param {Object} overrides Values that should replace fixture defaults.
 * @return {Object} Fit-state fixture.
 */
function createFitState(overrides = {}) {
  return {
    fitLevelIndex: FIT_LEVELS.length - 1,

    skillCategoryLimit: 4,

    projectLimit: 2,

    experienceBulletLimits: [4, 4],

    hiddenExperienceIndexes: [],

    density: DENSITY_NORMAL,

    densityAttempted: false,

    autoFitReason: "",

    pageKeys: [],

    settled: false,

    ...overrides,
  };
}

/**
 * Creates normalized resume content used by reduction tests.
 *
 * @return {Object} Resume content fixture.
 */
function createReductionContent() {
  return {
    skillEntries: [
      ["One", ["1"]],
      ["Two", ["2"]],
      ["Three", ["3"]],
      ["Four", ["4"]],
    ],

    projects: [
      {
        heading: "Project One",
      },
      {
        heading: "Project Two",
      },
    ],

    experience: [
      {
        heading: "Newer Company",

        dates: "2025 – 2026",

        bullets: ["A1", "A2", "A3", "A4"],
      },
      {
        heading: "Older Company",

        dates: "2022 – 2023",

        bullets: ["B1", "B2", "B3", "B4"],
      },
    ],

    minimumExperienceBulletLimits: [3, 3],
  };
}

describe("harvardResumeFit", () => {
  describe("constants", () => {
    it("exports the expected fitting thresholds", () => {
      expect(FIT_LEVELS).toEqual(["normal", "compact", "tight"]);

      expect(MIN_SKILL_CATEGORIES).toBe(3);

      expect(MIN_PROJECTS).toBe(1);

      expect(MIN_EXPERIENCE_BULLETS_PER_ENTRY).toBe(3);

      expect(SECOND_PAGE_SPARSE_THRESHOLD).toBe(0.25);

      expect(SECOND_PAGE_MIN_FILL_RATIO).toBe(0.5);

      expect(ROOMY_FILL_RATIO).toBe(0.6);
    });
  });

  describe("getMinimumExperienceLimits", () => {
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

    it("returns zero for experience entries with no bullets", () => {
      expect(
        getMinimumExperienceLimits([
          {
            bullets: [],
          },
        ])
      ).toEqual([0]);
    });
  });

  describe("getExperienceStartYear", () => {
    it("reads the first year from dates", () => {
      expect(
        getExperienceStartYear({
          dates: "2022 – 2024",
          heading: "Company 2020",
        })
      ).toBe(2022);
    });

    it("falls back to the heading when dates do not contain a year", () => {
      expect(
        getExperienceStartYear({
          dates: "Present",

          heading: "Company 2021",
        })
      ).toBe(2021);
    });

    it("returns infinity when no recognizable year exists", () => {
      expect(
        getExperienceStartYear({
          dates: "Present",

          heading: "Current Company",
        })
      ).toBe(Number.POSITIVE_INFINITY);

      expect(getExperienceStartYear(null)).toBe(Number.POSITIVE_INFINITY);
    });
  });

  describe("getOldestVisibleExperienceIndex", () => {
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

    it("uses the later source index when years match", () => {
      const experience = [
        {
          dates: "2022 – 2023",
        },
        {
          dates: "2022 – 2024",
        },
        {
          dates: "2025 – 2026",
        },
      ];

      expect(getOldestVisibleExperienceIndex(experience)).toBe(1);
    });

    it("treats undated entries as newer than dated entries", () => {
      expect(
        getOldestVisibleExperienceIndex([
          {
            heading: "Undated Company",
          },
          {
            dates: "2021 – 2022",
          },
        ])
      ).toBe(1);
    });

    it("does not hide the only remaining experience", () => {
      expect(
        getOldestVisibleExperienceIndex([
          {
            dates: "2025",
          },
        ])
      ).toBe(-1);

      expect(
        getOldestVisibleExperienceIndex(
          [
            {
              dates: "2025",
            },
            {
              dates: "2024",
            },
          ],
          [1]
        )
      ).toBe(-1);
    });
  });

  describe("getTargetDensity", () => {
    it("selects density from fill ratio", () => {
      expect(getTargetDensity(0.2)).toBe(DENSITY_NORMAL);

      expect(getTargetDensity(0.5)).toBe(DENSITY_BALANCED);

      expect(getTargetDensity(0.6)).toBe(DENSITY_ROOMY);
    });

    it("honors density boundaries", () => {
      expect(getTargetDensity(0.4999)).toBe(DENSITY_NORMAL);

      expect(getTargetDensity(0.5999)).toBe(DENSITY_BALANCED);

      expect(getTargetDensity(1)).toBe(DENSITY_ROOMY);
    });
  });

  describe("createInitialFitState", () => {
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
  });

  describe("visible-content selectors", () => {
    it("selects visible skills", () => {
      const skills = [
        ["One", ["1"]],
        ["Two", ["2"]],
        ["Three", ["3"]],
      ];

      expect(selectVisibleSkillEntries(skills, 2)).toEqual(skills.slice(0, 2));
    });

    it("clamps skill limits below zero", () => {
      expect(selectVisibleSkillEntries([["One", ["1"]]], -10)).toEqual([]);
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

    it("clamps project limits below zero", () => {
      expect(
        selectVisibleProjects(
          [
            {
              heading: "Project",
            },
          ],
          -1
        )
      ).toEqual([]);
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

    it("keeps all bullets when a limit is missing", () => {
      expect(
        selectVisibleExperience({
          experience: [
            {
              heading: "Company",

              bullets: ["One", "Two", "Three"],
            },
          ],

          experienceBulletLimits: [],

          hiddenExperienceIndexes: [],
        })
      ).toEqual([
        {
          heading: "Company",

          bullets: ["One", "Two", "Three"],

          sourceIndex: 0,
        },
      ]);
    });
  });

  describe("getAutomaticReduction", () => {
    it("reduces fit level before removing content", () => {
      const content = createReductionContent();

      const reduction = getAutomaticReduction({
        fitState: createFitState({
          fitLevelIndex: 0,
        }),

        reason: "overflow",

        allowExperienceHiding: true,

        ...content,
      });

      expect(reduction.fitLevelIndex).toBe(1);

      expect(reduction.autoFitReason).toBe("overflow");
    });

    it("preserves an existing automatic-fit reason", () => {
      const content = createReductionContent();

      const reduction = getAutomaticReduction({
        fitState: createFitState({
          fitLevelIndex: 0,

          autoFitReason: "sparse-two-page",
        }),

        reason: "overflow",

        allowExperienceHiding: true,

        ...content,
      });

      expect(reduction.autoFitReason).toBe("sparse-two-page");
    });

    it("reduces excess skill categories after compression is exhausted", () => {
      const content = createReductionContent();

      expect(
        getAutomaticReduction({
          fitState: createFitState({
            skillCategoryLimit: 4,
          }),

          reason: "overflow",

          allowExperienceHiding: true,

          ...content,
        })
      ).toEqual({
        skillCategoryLimit: 3,

        autoFitReason: "overflow",
      });
    });

    it("preserves every skill category when fewer than the minimum exist", () => {
      const content = createReductionContent();

      const skillEntries = [
        ["One", ["1"]],
        ["Two", ["2"]],
      ];

      const reduction = getAutomaticReduction({
        fitState: createFitState({
          skillCategoryLimit: 2,

          projectLimit: 2,
        }),

        reason: "overflow",

        allowExperienceHiding: true,

        ...content,

        skillEntries,
      });

      expect(reduction.projectLimit).toBe(1);
    });

    it("reduces excess projects after skills reach their minimum", () => {
      const content = createReductionContent();

      expect(
        getAutomaticReduction({
          fitState: createFitState({
            skillCategoryLimit: 3,

            projectLimit: 2,
          }),

          reason: "overflow",

          allowExperienceHiding: true,

          ...content,
        })
      ).toEqual({
        projectLimit: 1,

        autoFitReason: "overflow",
      });
    });

    it("handles resumes with no projects", () => {
      const content = createReductionContent();

      const reduction = getAutomaticReduction({
        fitState: createFitState({
          skillCategoryLimit: 3,

          projectLimit: 0,

          experienceBulletLimits: [3, 4],
        }),

        reason: "overflow",

        allowExperienceHiding: true,

        ...content,

        projects: [],
      });

      expect(reduction.experienceBulletLimits).toEqual([3, 3]);
    });

    it("trims the last eligible visible experience first", () => {
      const content = createReductionContent();

      const reduction = getAutomaticReduction({
        fitState: createFitState({
          skillCategoryLimit: 3,

          projectLimit: 1,

          experienceBulletLimits: [4, 4],
        }),

        reason: "overflow",

        allowExperienceHiding: true,

        ...content,
      });

      expect(reduction.experienceBulletLimits).toEqual([4, 3]);
    });

    it("skips hidden experience entries when trimming bullets", () => {
      const content = createReductionContent();

      const reduction = getAutomaticReduction({
        fitState: createFitState({
          skillCategoryLimit: 3,

          projectLimit: 1,

          experienceBulletLimits: [4, 4],

          hiddenExperienceIndexes: [1],
        }),

        reason: "overflow",

        allowExperienceHiding: true,

        ...content,
      });

      expect(reduction.experienceBulletLimits).toEqual([3, 4]);
    });

    it("uses zero when a minimum bullet limit is missing", () => {
      const content = createReductionContent();

      const reduction = getAutomaticReduction({
        fitState: createFitState({
          skillCategoryLimit: 3,

          projectLimit: 1,

          experienceBulletLimits: [0, 1],
        }),

        reason: "overflow",

        allowExperienceHiding: true,

        ...content,

        minimumExperienceBulletLimits: [],
      });

      expect(reduction.experienceBulletLimits).toEqual([0, 0]);
    });

    it("returns null when experience hiding is disabled and no reduction remains", () => {
      const content = createReductionContent();

      expect(
        getAutomaticReduction({
          fitState: createFitState({
            skillCategoryLimit: 3,

            projectLimit: 1,

            experienceBulletLimits: [3, 3],
          }),

          reason: "overflow",

          allowExperienceHiding: false,

          ...content,
        })
      ).toBeNull();
    });

    it("hides the oldest visible experience when other reductions are exhausted", () => {
      const content = createReductionContent();

      expect(
        getAutomaticReduction({
          fitState: createFitState({
            skillCategoryLimit: 3,

            projectLimit: 1,

            experienceBulletLimits: [3, 3],
          }),

          reason: "overflow",

          allowExperienceHiding: true,

          ...content,
        })
      ).toEqual({
        hiddenExperienceIndexes: [1],

        autoFitReason: "overflow",
      });
    });

    it("appends newly hidden experiences to existing hidden indexes", () => {
      const content = createReductionContent();

      const experience = [
        {
          dates: "2026",

          bullets: ["1", "2", "3"],
        },
        {
          dates: "2022",

          bullets: ["1", "2", "3"],
        },
        {
          dates: "2020",

          bullets: ["1", "2", "3"],
        },
      ];

      const reduction = getAutomaticReduction({
        fitState: createFitState({
          skillCategoryLimit: 3,

          projectLimit: 1,

          experienceBulletLimits: [3, 3, 3],

          hiddenExperienceIndexes: [2],
        }),

        reason: "overflow",

        allowExperienceHiding: true,

        ...content,

        experience,

        minimumExperienceBulletLimits: [3, 3, 3],
      });

      expect(reduction.hiddenExperienceIndexes).toEqual([2, 1]);
    });

    it("returns null when only one visible experience remains", () => {
      const content = createReductionContent();

      expect(
        getAutomaticReduction({
          fitState: createFitState({
            skillCategoryLimit: 3,

            projectLimit: 1,

            experienceBulletLimits: [3, 3],

            hiddenExperienceIndexes: [1],
          }),

          reason: "overflow",

          allowExperienceHiding: true,

          ...content,
        })
      ).toBeNull();
    });
  });

  describe("createFitReport", () => {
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

      expect(report.reducedExperienceBullets[0].hiddenBullets).toEqual([
        "Four",
      ]);
    });

    it("reports hidden experiences and ignores missing indexes", () => {
      const report = createFitReport({
        fits: true,

        pages: [["header"]],

        mode: "one-page",

        lastPageFillRatio: 0.8,

        fitLevel: "tight",

        fitState: createFitState({
          skillCategoryLimit: 0,

          projectLimit: 0,

          experienceBulletLimits: [3, 3],

          hiddenExperienceIndexes: [1, 99],

          autoFitReason: "overflow",
        }),

        skillEntries: [],

        projects: [],

        experience: [
          {
            heading: "Current",

            dates: "2025",

            bullets: ["1", "2", "3"],
          },
          {
            heading: "Old",

            dates: "2022",

            bullets: ["1", "2", "3"],
          },
        ],

        initialExperienceBulletLimits: [3, 3],
      });

      expect(report.hiddenExperiences).toEqual([
        {
          heading: "Old",

          dates: "2022",
        },
      ]);

      expect(report.reducedExperienceBullets).toEqual([]);
    });

    it("uses zero when original experience bullet count is missing", () => {
      const report = createFitReport({
        fits: true,

        pages: [],

        mode: "one-page",

        lastPageFillRatio: 0,

        fitLevel: "normal",

        fitState: createFitState({
          skillCategoryLimit: 0,

          projectLimit: 0,

          experienceBulletLimits: [],
        }),

        skillEntries: [],

        projects: [],

        experience: [
          {
            heading: "Company",

            bullets: ["One"],
          },
        ],

        initialExperienceBulletLimits: [],
      });

      expect(report.removedExperienceBullets).toBe(0);

      expect(report.reducedExperienceBullets).toEqual([]);
    });

    it("uses the original bullet count when the visible limit is missing", () => {
      const report = createFitReport({
        fits: true,

        pages: [["header"]],

        mode: "one-page",

        lastPageFillRatio: 1,

        fitLevel: "normal",

        fitState: createFitState({
          skillCategoryLimit: 0,

          projectLimit: 0,

          experienceBulletLimits: [],
        }),

        skillEntries: [],

        projects: [],

        experience: [
          {
            heading: "Company",

            bullets: ["One", "Two"],
          },
        ],

        initialExperienceBulletLimits: [2],
      });

      expect(report.reducedExperienceBullets).toEqual([]);
    });

    it("never reports a negative removed bullet count", () => {
      const report = createFitReport({
        fits: true,

        pages: [["header"]],

        mode: "one-page",

        lastPageFillRatio: 1,

        fitLevel: "normal",

        fitState: createFitState({
          skillCategoryLimit: 0,

          projectLimit: 0,

          experienceBulletLimits: [5],
        }),

        skillEntries: [],

        projects: [],

        experience: [
          {
            heading: "Company",

            bullets: ["One", "Two", "Three", "Four", "Five"],
          },
        ],

        initialExperienceBulletLimits: [3],
      });

      expect(report.removedExperienceBullets).toBe(0);

      expect(report.reducedExperienceBullets).toEqual([]);
    });
  });
});
