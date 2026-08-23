import { describe, expect, it } from "vitest";

import {
  cleanText,
  cleanTextArray,
  createInitialFitState,
  DENSITY_BALANCED,
  DENSITY_NORMAL,
  DENSITY_ROOMY,
  getContactItems,
  getExperienceStartYear,
  getMinimumExperienceLimits,
  getOldestVisibleExperienceIndex,
  getTargetDensity,
  hasText,
  normalizeEducation,
  normalizeExperience,
  normalizeProjects,
  normalizeSkillEntries,
  packBlocks,
  splitHeadingDates,
} from "../../../../components/resume/harvard/harvardResumeUtils";

describe("harvardResumeUtils", () => {
  describe("text helpers", () => {
    it("detects usable text", () => {
      expect(hasText("Python")).toBe(true);
      expect(hasText("  Python  ")).toBe(true);

      expect(hasText("")).toBe(false);
      expect(hasText("   ")).toBe(false);
      expect(hasText(null)).toBe(false);
      expect(hasText(undefined)).toBe(false);
      expect(hasText(123)).toBe(false);
    });

    it("cleans individual text values", () => {
      expect(cleanText("  Python  ")).toBe("Python");
      expect(cleanText("")).toBe("");
      expect(cleanText(null)).toBe("");
    });

    it("cleans arrays of text", () => {
      expect(cleanTextArray([" Python ", "", null, " React ", "   "])).toEqual([
        "Python",
        "React",
      ]);

      expect(cleanTextArray(null)).toEqual([]);
    });
  });

  describe("heading date extraction", () => {
    it("separates a trailing month and year date range", () => {
      expect(
        splitHeadingDates(
          "JPMorgan Chase & Co — Software Engineer Feb 2025 – Nov 2025"
        )
      ).toEqual({
        heading: "JPMorgan Chase & Co — Software Engineer",
        dates: "Feb 2025 – Nov 2025",
      });
    });

    it("separates a trailing date range ending in Present", () => {
      expect(
        splitHeadingDates("PatchWork — Founder Aug 2026 – Present")
      ).toEqual({
        heading: "PatchWork — Founder",
        dates: "Aug 2026 – Present",
      });
    });

    it("keeps headings without a trailing date range unchanged", () => {
      expect(splitHeadingDates("PatchWork — Software Engineer")).toEqual({
        heading: "PatchWork — Software Engineer",
        dates: "",
      });
    });

    it("handles empty heading values", () => {
      expect(splitHeadingDates("")).toEqual({
        heading: "",
        dates: "",
      });

      expect(splitHeadingDates(null)).toEqual({
        heading: "",
        dates: "",
      });
    });
  });

  describe("contact normalization", () => {
    it("returns cleaned contact values in resume order", () => {
      expect(
        getContactItems({
          other: [" U.S. Citizen "],
          location: " Atlanta, GA ",
          email: " ericka@example.com ",
          phone: " 555-123-4567 ",
          linkedin: " linkedin.com/in/ericka ",
          github: " github.com/ericka ",
          website: " erickajames.dev ",
          portfolio: " portfolio.erickajames.dev ",
        })
      ).toEqual([
        "Atlanta, GA",
        "ericka@example.com",
        "555-123-4567",
        "linkedin.com/in/ericka",
        "github.com/ericka",
        "erickajames.dev",
        "portfolio.erickajames.dev",
        "U.S. Citizen",
      ]);
    });

    it("handles invalid contact data", () => {
      expect(getContactItems(null)).toEqual([]);

      expect(getContactItems([])).toEqual([]);

      expect(getContactItems("invalid")).toEqual([]);
    });
  });

  describe("education normalization", () => {
    it("supports string education entries", () => {
      expect(
        normalizeEducation([" Spelman College ", "Google Tech Exchange"])
      ).toEqual([
        {
          text: "Spelman College",
        },
        {
          text: "Google Tech Exchange",
        },
      ]);
    });

    it("supports object education entries", () => {
      expect(
        normalizeEducation([
          {
            school: "Spelman College",
          },
          {
            institution: "Google Tech Exchange",
          },
        ])
      ).toEqual([
        {
          text: "Spelman College",
        },
        {
          text: "Google Tech Exchange",
        },
      ]);
    });

    it("removes empty education entries", () => {
      expect(normalizeEducation(["", null, {}, "Spelman College"])).toEqual([
        {
          text: "Spelman College",
        },
      ]);
    });
  });

  describe("experience normalization", () => {
    it("supports heading-based experience", () => {
      expect(
        normalizeExperience([
          {
            heading: "JPMorgan Chase — Software Engineer",
            bullets: [" Built features. "],
          },
        ])
      ).toEqual([
        {
          heading: "JPMorgan Chase — Software Engineer",
          subtitle: "",
          dates: "",
          bullets: ["Built features."],
          hidden: false,
        },
      ]);
    });

    it("extracts dates from heading-based experience", () => {
      expect(
        normalizeExperience([
          {
            heading: "JPMorgan Chase — Software Engineer Feb 2025 – Nov 2025",
            bullets: ["Built production software."],
          },
        ])
      ).toEqual([
        {
          heading: "JPMorgan Chase — Software Engineer",
          subtitle: "",
          dates: "Feb 2025 – Nov 2025",
          bullets: ["Built production software."],
          hidden: false,
        },
      ]);
    });

    it("supports legacy company role and dates fields", () => {
      expect(
        normalizeExperience([
          {
            company: "JPMorgan Chase",
            role: "Software Engineer",
            dates: "2025",
            bullets: ["Built software."],
          },
        ])
      ).toEqual([
        {
          heading: "JPMorgan Chase — Software Engineer",
          subtitle: "Software Engineer",
          dates: "2025",
          bullets: ["Built software."],
          hidden: false,
        },
      ]);
    });

    it("prefers explicit dates over dates parsed from the heading", () => {
      const result = normalizeExperience([
        {
          heading: "Company A — Engineer Jan 2025 – Present",
          dates: "2024 – 2026",
          bullets: [],
        },
      ]);

      expect(result[0].heading).toBe("Company A — Engineer");

      expect(result[0].dates).toBe("2024 – 2026");
    });

    it("preserves hidden experience state", () => {
      expect(
        normalizeExperience([
          {
            heading: "Hidden Company — Engineer",
            bullets: [" Built software. "],
            hidden: true,
          },
        ])
      ).toEqual([
        {
          heading: "Hidden Company — Engineer",
          subtitle: "",
          dates: "",
          bullets: ["Built software."],
          hidden: true,
        },
      ]);
    });

    it("defaults experience without hidden to visible", () => {
      const result = normalizeExperience([
        {
          heading: "Visible Company — Engineer",
          bullets: ["Built software."],
        },
      ]);

      expect(result[0].hidden).toBe(false);
    });

    it("defaults legacy string experience to visible", () => {
      expect(normalizeExperience(["Legacy Company — Engineer"])).toEqual([
        {
          heading: "Legacy Company — Engineer",
          subtitle: "",
          dates: "",
          bullets: [],
          hidden: false,
        },
      ]);
    });

    it("extracts dates from legacy string experience", () => {
      expect(
        normalizeExperience(["Legacy Company — Engineer Jan 2024 – Mar 2025"])
      ).toEqual([
        {
          heading: "Legacy Company — Engineer",
          subtitle: "",
          dates: "Jan 2024 – Mar 2025",
          bullets: [],
          hidden: false,
        },
      ]);
    });

    it("uses details when bullets are unavailable", () => {
      const result = normalizeExperience([
        {
          heading: "Company A",
          details: [" Detail one ", ""],
        },
      ]);

      expect(result[0].bullets).toEqual(["Detail one"]);

      expect(result[0].hidden).toBe(false);
    });

    it("removes completely empty experience entries", () => {
      expect(normalizeExperience([null, {}, ""])).toEqual([]);
    });
  });

  describe("project normalization", () => {
    it("supports project names and bullets", () => {
      expect(
        normalizeProjects([
          {
            name: "PatchWork",
            description: "Resume platform",
            dates: "2026",
            bullets: ["Built parsing."],
          },
        ])
      ).toEqual([
        {
          heading: "PatchWork",
          description: "Resume platform",
          dates: "2026",
          bullets: ["Built parsing."],
        },
      ]);
    });

    it("extracts dates from project headings", () => {
      expect(
        normalizeProjects([
          {
            heading: "PatchWork Aug 2026 – Present",
            bullets: ["Built resume tooling."],
          },
        ])
      ).toEqual([
        {
          heading: "PatchWork",
          description: "",
          dates: "Aug 2026 – Present",
          bullets: ["Built resume tooling."],
        },
      ]);
    });

    it("supports alternate project field names", () => {
      const result = normalizeProjects([
        {
          title: "Jinx",
          summary: "Robotics platform",
          details: ["Built controls."],
        },
      ]);

      expect(result).toEqual([
        {
          heading: "Jinx",
          description: "Robotics platform",
          dates: "",
          bullets: ["Built controls."],
        },
      ]);
    });
  });

  describe("skills normalization", () => {
    it("returns cleaned skill categories", () => {
      expect(
        normalizeSkillEntries({
          Languages: [" Python ", "", "JavaScript"],
          Empty: [],
          Invalid: "React",
        })
      ).toEqual([["Languages", ["Python", "JavaScript"]]]);
    });

    it("rejects invalid skill structures", () => {
      expect(normalizeSkillEntries(["Python"])).toEqual([]);

      expect(normalizeSkillEntries(null)).toEqual([]);
    });
  });

  describe("experience bullet limits", () => {
    it("uses three bullets as the minimum when an experience has more", () => {
      const experience = [
        {
          bullets: ["1", "2", "3", "4"],
        },
        {
          bullets: ["5", "6", "7", "8"],
        },
      ];

      expect(getMinimumExperienceLimits(experience)).toEqual([3, 3]);
    });

    it("keeps every bullet when an experience has fewer than three", () => {
      const experience = [
        {
          bullets: ["1", "2"],
        },
        {
          bullets: ["3"],
        },
        {
          bullets: [],
        },
      ];

      expect(getMinimumExperienceLimits(experience)).toEqual([2, 1, 0]);
    });

    it("uses three bullets per experience instead of a global total", () => {
      const experience = [
        {
          bullets: Array(6).fill("A"),
        },
        {
          bullets: Array(6).fill("B"),
        },
        {
          bullets: Array(5).fill("C"),
        },
      ];

      expect(getMinimumExperienceLimits(experience)).toEqual([3, 3, 3]);
    });
  });

  describe("experience age helpers", () => {
    it("reads the start year from an experience", () => {
      expect(
        getExperienceStartYear({
          heading: "Company A — Engineer",
          dates: "Jun 2022 – Aug 2023",
        })
      ).toBe(2022);
    });

    it("can read a year from the heading when dates are unavailable", () => {
      expect(
        getExperienceStartYear({
          heading: "Company A — Engineer 2021 – 2022",
          dates: "",
        })
      ).toBe(2021);
    });

    it("returns Infinity when no usable year exists", () => {
      expect(
        getExperienceStartYear({
          heading: "Company A — Engineer",
          dates: "",
        })
      ).toBe(Number.POSITIVE_INFINITY);
    });

    it("selects the oldest visible experience", () => {
      const experience = [
        {
          heading: "Current Role",
          dates: "2026 – Present",
        },
        {
          heading: "Middle Role",
          dates: "2024 – 2025",
        },
        {
          heading: "Old Role",
          dates: "2022 – 2023",
        },
      ];

      expect(getOldestVisibleExperienceIndex(experience, [])).toBe(2);
    });

    it("skips experiences already hidden by the layout", () => {
      const experience = [
        {
          heading: "Current Role",
          dates: "2026 – Present",
        },
        {
          heading: "Middle Role",
          dates: "2024 – 2025",
        },
        {
          heading: "Old Role",
          dates: "2022 – 2023",
        },
      ];

      expect(getOldestVisibleExperienceIndex(experience, [2])).toBe(1);
    });

    it("does not hide the final remaining experience", () => {
      const experience = [
        {
          heading: "Only Role",
          dates: "2024 – Present",
        },
      ];

      expect(getOldestVisibleExperienceIndex(experience, [])).toBe(-1);
    });
  });

  describe("density selection", () => {
    it("uses normal density below 50 percent", () => {
      expect(getTargetDensity(0.49)).toBe(DENSITY_NORMAL);
    });

    it("uses balanced density between 50 and 60 percent", () => {
      expect(getTargetDensity(0.5)).toBe(DENSITY_BALANCED);

      expect(getTargetDensity(0.59)).toBe(DENSITY_BALANCED);
    });

    it("uses roomy density at 60 percent or above", () => {
      expect(getTargetDensity(0.6)).toBe(DENSITY_ROOMY);

      expect(getTargetDensity(0.9)).toBe(DENSITY_ROOMY);
    });
  });

  describe("fit state", () => {
    it("creates the initial fit state", () => {
      expect(
        createInitialFitState({
          skillCategoryCount: 5,
          projectCount: 3,
          experienceBulletLimits: [4, 5],
        })
      ).toEqual({
        fitLevelIndex: 0,

        skillCategoryLimit: 5,

        projectLimit: 3,

        experienceBulletLimits: [4, 5],

        hiddenExperienceIndexes: [],

        density: DENSITY_NORMAL,

        densityAttempted: false,

        autoFitReason: "",

        pageKeys: [],

        settled: false,
      });
    });
  });

  describe("pagination", () => {
    it("packs blocks into pages", () => {
      const blocks = [
        {
          key: "a",
        },
        {
          key: "b",
        },
        {
          key: "c",
        },
      ];

      const heights = new Map([
        ["a", 400],
        ["b", 400],
        ["c", 400],
      ]);

      const result = packBlocks(blocks, heights, 800);

      expect(result.pages).toEqual([["a", "b"], ["c"]]);

      expect(result.pageUsedHeights).toEqual([800, 400]);
    });

    it("keeps linked blocks together", () => {
      const blocks = [
        {
          key: "before",
        },
        {
          key: "heading",
          keepWithNext: true,
        },
        {
          key: "first-item",
        },
      ];

      const heights = new Map([
        ["before", 600],
        ["heading", 100],
        ["first-item", 200],
      ]);

      const result = packBlocks(blocks, heights, 800);

      expect(result.pages).toEqual([["before"], ["heading", "first-item"]]);
    });

    it("moves a complete experience group to the next page", () => {
      const blocks = [
        {
          key: "before",
        },
        {
          key: "experience-0-heading",
          groupKey: "experience-0",
        },
        {
          key: "experience-0-bullet-0",
          groupKey: "experience-0",
        },
        {
          key: "experience-0-bullet-1",
          groupKey: "experience-0",
        },
      ];

      const heights = new Map([
        ["before", 600],
        ["experience-0-heading", 100],
        ["experience-0-bullet-0", 100],
        ["experience-0-bullet-1", 100],
      ]);

      const result = packBlocks(blocks, heights, 800);

      expect(result.pages).toEqual([
        ["before"],
        [
          "experience-0-heading",
          "experience-0-bullet-0",
          "experience-0-bullet-1",
        ],
      ]);
    });

    it("allows a group larger than one page to split", () => {
      const blocks = [
        {
          key: "experience-0-heading",
          groupKey: "experience-0",
        },
        {
          key: "experience-0-bullet-0",
          groupKey: "experience-0",
        },
        {
          key: "experience-0-bullet-1",
          groupKey: "experience-0",
        },
      ];

      const heights = new Map([
        ["experience-0-heading", 300],
        ["experience-0-bullet-0", 300],
        ["experience-0-bullet-1", 300],
      ]);

      const result = packBlocks(blocks, heights, 700);

      expect(result.pages.length).toBe(2);
    });

    it("reports oversized individual blocks", () => {
      const result = packBlocks(
        [
          {
            key: "huge",
          },
        ],
        new Map([["huge", 900]]),
        800
      );

      expect(result.hasOversizedBlock).toBe(true);
    });
  });
});
