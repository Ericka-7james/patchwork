import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  drawPdfBodyMock,
  drawPdfBulletMock,
  drawPdfEntryHeadingMock,
  drawPdfHeaderMock,
  drawPdfSectionHeadingMock,
  drawPdfSkillMock,

  measurePdfBodyMock,
  measurePdfBulletMock,
  measurePdfEntryHeadingMock,
  measurePdfHeaderMock,
  measurePdfSectionHeadingMock,
  measurePdfSkillMock,
} = vi.hoisted(() => ({
  drawPdfBodyMock: vi.fn(),
  drawPdfBulletMock: vi.fn(),
  drawPdfEntryHeadingMock: vi.fn(),
  drawPdfHeaderMock: vi.fn(),
  drawPdfSectionHeadingMock: vi.fn(),
  drawPdfSkillMock: vi.fn(),

  measurePdfBodyMock: vi.fn(),
  measurePdfBulletMock: vi.fn(),
  measurePdfEntryHeadingMock: vi.fn(),
  measurePdfHeaderMock: vi.fn(),
  measurePdfSectionHeadingMock: vi.fn(),
  measurePdfSkillMock: vi.fn(),
}));

vi.mock("../../../services/resumeDownload/pdfResumePrimitives", () => ({
  drawPdfBody: drawPdfBodyMock,
  drawPdfBullet: drawPdfBulletMock,
  drawPdfEntryHeading: drawPdfEntryHeadingMock,
  drawPdfHeader: drawPdfHeaderMock,
  drawPdfSectionHeading: drawPdfSectionHeadingMock,
  drawPdfSkill: drawPdfSkillMock,

  measurePdfBody: measurePdfBodyMock,
  measurePdfBullet: measurePdfBulletMock,
  measurePdfEntryHeading: measurePdfEntryHeadingMock,
  measurePdfHeader: measurePdfHeaderMock,
  measurePdfSectionHeading: measurePdfSectionHeadingMock,
  measurePdfSkill: measurePdfSkillMock,

  PDF_CONTENT_HEIGHT: 708,
  PDF_MARGIN_TOP: 38,
}));

import {
  createPdfBlockMap,
  drawPdfPage,
  getPdfPageScale,
  measurePdfPage,
} from "../../../services/resumeDownload/pdfResumeLayout";

/**
 * Creates complete export data for PDF layout tests.
 *
 * @param {Object} overrides Values that should replace fixture defaults.
 * @return {Object} Resume export fixture.
 */
function createExportData(overrides = {}) {
  return {
    sections: {
      summary: "Summary",
      education: "Education",
      experience: "Experience",
      projects: "Projects",
      skills: "Skills",
      certifications: "Certifications",
    },

    name: "Ericka James",

    contactItems: ["Atlanta, GA", "test@example.com"],

    summary: "Software engineer.",

    education: [
      {
        text: "Spelman College",
      },
    ],

    experience: [
      {
        heading: "JPMorgan Chase",
        subtitle: "Software Engineer",
        dates: "2025 - 2026",
        bullets: ["Built software.", "Added tests."],
      },
    ],

    projects: [
      {
        heading: "PatchWork",
        description: "Resume platform",
        dates: "2026",
        bullets: ["Built resume tools.", "Added PDF export."],
      },
    ],

    skills: [["Languages", ["Java", "Python"]]],

    certifications: ["CompTIA Security+"],

    ...overrides,
  };
}

/**
 * Invokes a block's measure and draw callbacks.
 *
 * @param {Map<string, Object>} map PDF block map.
 * @param {string} key Block key.
 * @param {Object} pdf PDF test double.
 * @param {number} y Starting Y position.
 * @param {number} scale Page scale.
 * @return {{measured: number, drawn: number}} Callback results.
 */
function executeBlock({ map, key, pdf = {}, y = 100, scale = 0.9 }) {
  const block = map.get(key);

  expect(block).toBeDefined();

  return {
    measured: block.measure({
      pdf,
      scale,
    }),

    drawn: block.draw({
      pdf,
      y,
      scale,
    }),
  };
}

describe("pdfResumeLayout", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    measurePdfHeaderMock.mockReturnValue(10);

    measurePdfSectionHeadingMock.mockReturnValue(5);

    measurePdfBodyMock.mockReturnValue(20);

    measurePdfEntryHeadingMock.mockReturnValue(25);

    measurePdfBulletMock.mockReturnValue(15);

    measurePdfSkillMock.mockReturnValue(12);

    drawPdfHeaderMock.mockReturnValue(110);

    drawPdfSectionHeadingMock.mockReturnValue(120);

    drawPdfBodyMock.mockReturnValue(130);

    drawPdfEntryHeadingMock.mockReturnValue(140);

    drawPdfBulletMock.mockReturnValue(150);

    drawPdfSkillMock.mockReturnValue(160);
  });

  describe("createPdfBlockMap", () => {
    it("creates every supported resume block", () => {
      const map = createPdfBlockMap(createExportData());

      expect(Array.from(map.keys())).toEqual([
        "header",
        "summary",
        "education-heading",
        "education-0",
        "experience-heading",
        "experience-0-heading",
        "experience-0-bullet-0",
        "experience-0-bullet-1",
        "projects-heading",
        "project-0-heading",
        "project-0-bullet-0",
        "project-0-bullet-1",
        "skills-heading",
        "skills-0",
        "certifications-heading",
        "certification-0",
      ]);
    });

    it("omits the header when name and contact information are empty", () => {
      const map = createPdfBlockMap(
        createExportData({
          name: "",
          contactItems: [],
        })
      );

      expect(map.has("header")).toBe(false);
    });

    it("creates a header when only the name exists", () => {
      const map = createPdfBlockMap(
        createExportData({
          contactItems: [],
        })
      );

      expect(map.has("header")).toBe(true);
    });

    it("creates a header when only contact information exists", () => {
      const map = createPdfBlockMap(
        createExportData({
          name: "",
        })
      );

      expect(map.has("header")).toBe(true);
    });

    it("omits the summary when it is empty", () => {
      const map = createPdfBlockMap(
        createExportData({
          summary: "",
        })
      );

      expect(map.has("summary")).toBe(false);
    });

    it("omits empty collection sections", () => {
      const map = createPdfBlockMap(
        createExportData({
          education: [],
          experience: [],
          projects: [],
          skills: [],
          certifications: [],
        })
      );

      expect(map.has("education-heading")).toBe(false);

      expect(map.has("experience-heading")).toBe(false);

      expect(map.has("projects-heading")).toBe(false);

      expect(map.has("skills-heading")).toBe(false);

      expect(map.has("certifications-heading")).toBe(false);
    });

    it("measures and draws the header block", () => {
      const exportData = createExportData();

      const map = createPdfBlockMap(exportData);

      const result = executeBlock({
        map,
        key: "header",
      });

      expect(result).toEqual({
        measured: 10,
        drawn: 110,
      });

      expect(measurePdfHeaderMock).toHaveBeenCalledWith({
        pdf: {},
        name: exportData.name,
        contactItems: exportData.contactItems,
        scale: 0.9,
      });

      expect(drawPdfHeaderMock).toHaveBeenCalledWith({
        pdf: {},
        name: exportData.name,
        contactItems: exportData.contactItems,
        y: 100,
        scale: 0.9,
      });
    });

    it("measures and draws the summary block", () => {
      const exportData = createExportData();

      const map = createPdfBlockMap(exportData);

      const result = executeBlock({
        map,
        key: "summary",
      });

      expect(result).toEqual({
        measured: 25,
        drawn: 130,
      });

      expect(measurePdfSectionHeadingMock).toHaveBeenCalledWith({
        scale: 0.9,
      });

      expect(measurePdfBodyMock).toHaveBeenCalledWith({
        pdf: {},
        text: exportData.summary,
        scale: 0.9,
        before: 1,
        after: 2,
      });

      expect(drawPdfSectionHeadingMock).toHaveBeenCalledWith({
        pdf: {},
        text: exportData.sections.summary,
        y: 100,
        scale: 0.9,
      });

      expect(drawPdfBodyMock).toHaveBeenCalledWith({
        pdf: {},
        text: exportData.summary,
        y: 120,
        scale: 0.9,
        before: 1,
        after: 2,
      });
    });

    it("measures and draws education blocks", () => {
      const exportData = createExportData();

      const map = createPdfBlockMap(exportData);

      executeBlock({
        map,
        key: "education-heading",
      });

      executeBlock({
        map,
        key: "education-0",
      });

      expect(drawPdfSectionHeadingMock).toHaveBeenCalledWith({
        pdf: {},
        text: exportData.sections.education,
        y: 100,
        scale: 0.9,
      });

      expect(measurePdfBodyMock).toHaveBeenCalledWith({
        pdf: {},
        text: "Spelman College",
        scale: 0.9,
        after: 2,
      });

      expect(drawPdfBodyMock).toHaveBeenCalledWith({
        pdf: {},
        text: "Spelman College",
        y: 100,
        scale: 0.9,
        after: 2,
      });
    });

    it("measures and draws experience heading and bullet blocks", () => {
      const exportData = createExportData();

      const item = exportData.experience[0];

      const map = createPdfBlockMap(exportData);

      executeBlock({
        map,
        key: "experience-heading",
      });

      executeBlock({
        map,
        key: "experience-0-heading",
      });

      executeBlock({
        map,
        key: "experience-0-bullet-0",
      });

      expect(drawPdfSectionHeadingMock).toHaveBeenCalledWith({
        pdf: {},
        text: exportData.sections.experience,
        y: 100,
        scale: 0.9,
      });

      expect(measurePdfEntryHeadingMock).toHaveBeenCalledWith({
        pdf: {},
        item,
        scale: 0.9,
      });

      expect(drawPdfEntryHeadingMock).toHaveBeenCalledWith({
        pdf: {},
        item,
        y: 100,
        scale: 0.9,
      });

      expect(measurePdfBulletMock).toHaveBeenCalledWith({
        pdf: {},
        text: "Built software.",
        scale: 0.9,
      });

      expect(drawPdfBulletMock).toHaveBeenCalledWith({
        pdf: {},
        text: "Built software.",
        y: 100,
        scale: 0.9,
      });
    });

    it("converts project descriptions into entry subtitles", () => {
      const exportData = createExportData();

      const map = createPdfBlockMap(exportData);

      executeBlock({
        map,
        key: "projects-heading",
      });

      executeBlock({
        map,
        key: "project-0-heading",
      });

      executeBlock({
        map,
        key: "project-0-bullet-0",
      });

      const expectedItem = {
        heading: "PatchWork",

        subtitle: "Resume platform",

        dates: "2026",
      };

      expect(measurePdfEntryHeadingMock).toHaveBeenCalledWith({
        pdf: {},
        item: expectedItem,
        scale: 0.9,
      });

      expect(drawPdfEntryHeadingMock).toHaveBeenCalledWith({
        pdf: {},
        item: expectedItem,
        y: 100,
        scale: 0.9,
      });

      expect(measurePdfBulletMock).toHaveBeenCalledWith({
        pdf: {},
        text: "Built resume tools.",
        scale: 0.9,
      });
    });

    it("measures and draws skill blocks", () => {
      const exportData = createExportData();

      const map = createPdfBlockMap(exportData);

      executeBlock({
        map,
        key: "skills-heading",
      });

      executeBlock({
        map,
        key: "skills-0",
      });

      expect(drawPdfSectionHeadingMock).toHaveBeenCalledWith({
        pdf: {},
        text: exportData.sections.skills,
        y: 100,
        scale: 0.9,
      });

      expect(measurePdfSkillMock).toHaveBeenCalledWith({
        pdf: {},
        category: "Languages",
        values: ["Java", "Python"],
        scale: 0.9,
      });

      expect(drawPdfSkillMock).toHaveBeenCalledWith({
        pdf: {},
        category: "Languages",
        values: ["Java", "Python"],
        y: 100,
        scale: 0.9,
      });
    });

    it("measures and draws certification blocks as bullets", () => {
      const exportData = createExportData();

      const map = createPdfBlockMap(exportData);

      executeBlock({
        map,
        key: "certifications-heading",
      });

      executeBlock({
        map,
        key: "certification-0",
      });

      expect(drawPdfSectionHeadingMock).toHaveBeenCalledWith({
        pdf: {},
        text: exportData.sections.certifications,
        y: 100,
        scale: 0.9,
      });

      expect(measurePdfBulletMock).toHaveBeenCalledWith({
        pdf: {},
        text: "CompTIA Security+",
        scale: 0.9,
      });

      expect(drawPdfBulletMock).toHaveBeenCalledWith({
        pdf: {},
        text: "CompTIA Security+",
        y: 100,
        scale: 0.9,
      });
    });
  });

  describe("measurePdfPage", () => {
    it("adds measurements from existing page blocks", () => {
      const firstMeasure = vi.fn().mockReturnValue(20);

      const secondMeasure = vi.fn().mockReturnValue(30);

      const blockMap = new Map([
        [
          "one",
          {
            measure: firstMeasure,
          },
        ],

        [
          "two",
          {
            measure: secondMeasure,
          },
        ],
      ]);

      expect(
        measurePdfPage({
          pdf: {
            id: "pdf",
          },

          pageKeys: ["one", "two"],

          blockMap,

          scale: 0.8,
        })
      ).toBe(50);

      expect(firstMeasure).toHaveBeenCalledWith({
        pdf: {
          id: "pdf",
        },

        scale: 0.8,
      });

      expect(secondMeasure).toHaveBeenCalledWith({
        pdf: {
          id: "pdf",
        },

        scale: 0.8,
      });
    });

    it("ignores missing page blocks", () => {
      const blockMap = new Map([
        [
          "one",
          {
            measure: vi.fn().mockReturnValue(20),
          },
        ],
      ]);

      expect(
        measurePdfPage({
          pdf: {},
          pageKeys: ["missing", "one"],
          blockMap,
          scale: 1,
        })
      ).toBe(20);
    });

    it("returns zero for an empty page", () => {
      expect(
        measurePdfPage({
          pdf: {},
          pageKeys: [],
          blockMap: new Map(),
          scale: 1,
        })
      ).toBe(0);
    });
  });

  describe("getPdfPageScale", () => {
    it("returns scale 1 when the page already fits", () => {
      const blockMap = new Map([
        [
          "block",
          {
            measure: vi.fn().mockReturnValue(100),
          },
        ],
      ]);

      expect(
        getPdfPageScale({
          pdf: {},
          pageKeys: ["block"],
          blockMap,
        })
      ).toBe(1);
    });

    it("uses binary search to find a reduced fitting scale", () => {
      const measure = vi.fn(({ scale }) => 900 * scale);

      const blockMap = new Map([
        [
          "block",
          {
            measure,
          },
        ],
      ]);

      const scale = getPdfPageScale({
        pdf: {},
        pageKeys: ["block"],
        blockMap,
      });

      expect(scale).toBeLessThan(1);

      expect(scale).toBeGreaterThan(0.7);

      expect(900 * scale).toBeLessThanOrEqual(708);

      expect(measure.mock.calls.length).toBeGreaterThan(2);
    });

    it("takes the binary-search high branch when a candidate remains too tall", () => {
      const scales = [];

      const blockMap = new Map([
        [
          "block",
          {
            measure: vi.fn(({ scale }) => {
              scales.push(scale);

              return 1000 * scale;
            }),
          },
        ],
      ]);

      const result = getPdfPageScale({
        pdf: {},
        pageKeys: ["block"],
        blockMap,
      });

      expect(result).toBeGreaterThanOrEqual(0.7);

      expect(scales.some((scale) => scale > 0.7 && scale < 1)).toBe(true);
    });

    it("uses emergency scaling when the normal scale floor cannot fit", () => {
      const blockMap = new Map([
        [
          "block",
          {
            measure: vi.fn(({ scale }) => 1200 * scale),
          },
        ],
      ]);

      const scale = getPdfPageScale({
        pdf: {},
        pageKeys: ["block"],
        blockMap,
      });

      expect(scale).toBeLessThan(0.7);

      expect(scale).toBeGreaterThanOrEqual(0.55);
    });

    it("stops emergency scaling at the minimum floor", () => {
      const blockMap = new Map([
        [
          "block",
          {
            measure: vi.fn().mockReturnValue(5000),
          },
        ],
      ]);

      expect(
        getPdfPageScale({
          pdf: {},
          pageKeys: ["block"],
          blockMap,
        })
      ).toBe(0.55);
    });
  });

  describe("drawPdfPage", () => {
    it("draws page blocks in page-key order", () => {
      const calls = [];

      const firstDraw = vi.fn(({ y }) => {
        calls.push("first");

        return y + 10;
      });

      const secondDraw = vi.fn(({ y }) => {
        calls.push("second");

        return y + 20;
      });

      const blockMap = new Map([
        [
          "first",
          {
            draw: firstDraw,
          },
        ],

        [
          "second",
          {
            draw: secondDraw,
          },
        ],
      ]);

      const pdf = {
        id: "pdf",
      };

      const finalY = drawPdfPage({
        pdf,

        pageKeys: ["first", "second"],

        blockMap,

        scale: 0.8,
      });

      expect(calls).toEqual(["first", "second"]);

      expect(firstDraw).toHaveBeenCalledWith({
        pdf,
        y: 38,
        scale: 0.8,
      });

      expect(secondDraw).toHaveBeenCalledWith({
        pdf,
        y: 48,
        scale: 0.8,
      });

      expect(finalY).toBe(68);
    });

    it("ignores missing page blocks", () => {
      const draw = vi.fn(({ y }) => y + 10);

      const blockMap = new Map([
        [
          "existing",
          {
            draw,
          },
        ],
      ]);

      const finalY = drawPdfPage({
        pdf: {},
        pageKeys: ["missing", "existing"],
        blockMap,
        scale: 1,
      });

      expect(draw).toHaveBeenCalledOnce();

      expect(finalY).toBe(48);
    });

    it("returns the top margin when the page has no blocks", () => {
      expect(
        drawPdfPage({
          pdf: {},
          pageKeys: [],
          blockMap: new Map(),
          scale: 1,
        })
      ).toBe(38);
    });
  });
});
