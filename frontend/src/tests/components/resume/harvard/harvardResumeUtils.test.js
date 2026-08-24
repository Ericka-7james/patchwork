import { describe, expect, it } from "vitest";

import {
  cleanText,
  cleanTextArray,
  getContactItems,
  normalizeEducation,
  normalizeExperience,
  normalizeProjects,
  normalizeSkillEntries,
  splitHeadingDates,
} from "../../../../components/resume/harvard/harvardResumeUtils";

describe("harvardResumeUtils", () => {
  describe("cleanText", () => {
    it("trims valid strings", () => {
      expect(cleanText("  PatchWork  ")).toBe("PatchWork");
    });

    it("returns an empty string for invalid values", () => {
      expect(cleanText(null)).toBe("");
      expect(cleanText(123)).toBe("");
      expect(cleanText("   ")).toBe("");
    });
  });

  describe("cleanTextArray", () => {
    it("removes invalid values and trims strings", () => {
      expect(cleanTextArray([" Python ", "", null, " Java "])).toEqual([
        "Python",
        "Java",
      ]);
    });

    it("returns an empty array for non-arrays", () => {
      expect(cleanTextArray("Python")).toEqual([]);
    });
  });

  describe("splitHeadingDates", () => {
    it("extracts a trailing date range", () => {
      expect(
        splitHeadingDates("PatchWork — Engineer Jul 2026 – Present")
      ).toEqual({
        heading: "PatchWork — Engineer",

        dates: "Jul 2026 – Present",
      });
    });

    it("preserves headings without dates", () => {
      expect(splitHeadingDates("PatchWork — Engineer")).toEqual({
        heading: "PatchWork — Engineer",

        dates: "",
      });
    });
  });

  describe("getContactItems", () => {
    it("returns supported contact values in display order", () => {
      expect(
        getContactItems({
          location: "Atlanta, GA",
          email: "test@example.com",
          phone: "555-1234",
          linkedin: "linkedin.com/test",
          other: ["U.S. Citizen"],
        })
      ).toEqual([
        "Atlanta, GA",
        "test@example.com",
        "555-1234",
        "linkedin.com/test",
        "U.S. Citizen",
      ]);
    });

    it("ignores invalid contact values", () => {
      expect(getContactItems(null)).toEqual([]);

      expect(getContactItems([])).toEqual([]);
    });
  });

  describe("normalizeEducation", () => {
    it("normalizes string education entries", () => {
      expect(normalizeEducation([" Spelman College ", "", null])).toEqual([
        {
          text: "Spelman College",
        },
      ]);
    });

    it("supports education objects", () => {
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
  });

  describe("normalizeExperience", () => {
    it("supports heading-based experience data", () => {
      expect(
        normalizeExperience([
          {
            heading: "PatchWork — Software Engineer Jul 2026 – Present",

            bullets: [" Built features. "],
          },
        ])
      ).toEqual([
        {
          heading: "PatchWork — Software Engineer",

          subtitle: "",

          dates: "Jul 2026 – Present",

          bullets: ["Built features."],

          hidden: false,
        },
      ]);
    });

    it("supports legacy company, role, and dates fields", () => {
      expect(
        normalizeExperience([
          {
            company: "JPMorgan Chase",

            role: "Software Engineer",

            dates: "2025",

            bullets: ["Built production software."],
          },
        ])
      ).toEqual([
        {
          heading: "JPMorgan Chase — Software Engineer",

          subtitle: "",

          dates: "2025",

          bullets: ["Built production software."],

          hidden: false,
        },
      ]);
    });

    it("does not duplicate legacy roles in the subtitle", () => {
      const [experience] = normalizeExperience([
        {
          company: "JPMorgan Chase",

          role: "Software Engineer",
        },
      ]);

      expect(experience.heading).toBe("JPMorgan Chase — Software Engineer");

      expect(experience.subtitle).toBe("");
    });

    it("preserves hidden state", () => {
      const [experience] = normalizeExperience([
        {
          heading: "Hidden Experience",

          hidden: true,
        },
      ]);

      expect(experience.hidden).toBe(true);
    });
  });

  describe("normalizeProjects", () => {
    it("supports common project fields", () => {
      expect(
        normalizeProjects([
          {
            name: "PatchWork",
            description: "Resume platform",
            dates: "2026",
            bullets: ["Built workflows."],
          },
        ])
      ).toEqual([
        {
          heading: "PatchWork",

          description: "Resume platform",

          dates: "2026",

          bullets: ["Built workflows."],
        },
      ]);
    });

    it("falls back to details for bullets", () => {
      const [project] = normalizeProjects([
        {
          title: "Project One",

          details: ["Detail one"],
        },
      ]);

      expect(project.bullets).toEqual(["Detail one"]);
    });
  });

  describe("normalizeSkillEntries", () => {
    it("cleans categories and values", () => {
      expect(
        normalizeSkillEntries({
          " Languages ": [" Python ", "", null, " Java "],

          Empty: [],

          Invalid: "React",
        })
      ).toEqual([["Languages", ["Python", "Java"]]]);
    });
  });
});
