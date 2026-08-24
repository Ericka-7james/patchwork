import { beforeEach, describe, expect, it, vi } from "vitest";

const { ParagraphMock, TextRunMock, PageBreakMock } = vi.hoisted(() => ({
  ParagraphMock: vi.fn(function Paragraph(options) {
    this.options = options;
  }),

  TextRunMock: vi.fn(function TextRun(options) {
    this.options = options;
  }),

  PageBreakMock: vi.fn(function PageBreak() {
    this.type = "page-break";
  }),
}));

vi.mock("docx", () => ({
  AlignmentType: {
    CENTER: "center",
  },

  BorderStyle: {
    SINGLE: "single",
  },

  PageBreak: PageBreakMock,

  Paragraph: ParagraphMock,

  TabStopType: {
    RIGHT: "right",
  },

  TextRun: TextRunMock,
}));

import {
  createDocxBlockMap,
  createDocxChildren,
  DOCX_MARGIN_BOTTOM,
  DOCX_MARGIN_LEFT,
  DOCX_MARGIN_RIGHT,
  DOCX_MARGIN_TOP,
  DOCX_PAGE_HEIGHT,
  DOCX_PAGE_WIDTH,
} from "../../../services/resumeDownload/docxResumeLayout";

/**
 * Creates complete DOCX export data.
 *
 * @return {Object} Resume export fixture.
 */
function createExportData() {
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
        dates: "2025 - 2026",
        subtitle: "Software Engineer",
        bullets: ["Built software."],
      },
    ],

    projects: [
      {
        heading: "PatchWork",
        dates: "2026",
        description: "Resume platform",
        bullets: ["Built resume tools."],
      },
    ],

    skills: [["Languages", ["Java", "Python"]]],

    certifications: ["CompTIA Security+"],

    pageKeys: [
      ["header", "summary"],

      ["experience-heading", "experience-0-heading"],
    ],
  };
}

describe("docxResumeLayout", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses Letter-sized DOCX dimensions", () => {
    expect(DOCX_PAGE_WIDTH).toBe(12240);

    expect(DOCX_PAGE_HEIGHT).toBe(15840);

    expect(DOCX_MARGIN_TOP).toBe(792);

    expect(DOCX_MARGIN_BOTTOM).toBe(792);

    expect(DOCX_MARGIN_LEFT).toBe(835);

    expect(DOCX_MARGIN_RIGHT).toBe(835);
  });

  it("creates block keys matching browser layout keys", () => {
    const map = createDocxBlockMap(createExportData());

    expect(map.has("header")).toBe(true);

    expect(map.has("summary")).toBe(true);

    expect(map.has("education-heading")).toBe(true);

    expect(map.has("education-0")).toBe(true);

    expect(map.has("experience-0-heading")).toBe(true);

    expect(map.has("experience-0-bullet-0")).toBe(true);

    expect(map.has("project-0-heading")).toBe(true);

    expect(map.has("skills-0")).toBe(true);

    expect(map.has("certification-0")).toBe(true);
  });

  it("creates header paragraphs for name and contact information", () => {
    const map = createDocxBlockMap(createExportData());

    expect(map.get("header")).toHaveLength(2);
  });

  it("adds subtitle content to experience headings", () => {
    const map = createDocxBlockMap(createExportData());

    expect(map.get("experience-0-heading")).toHaveLength(2);
  });

  it("adds description content to project headings", () => {
    const map = createDocxBlockMap(createExportData());

    expect(map.get("project-0-heading")).toHaveLength(2);
  });

  it("creates explicit page breaks between browser pages", () => {
    const children = createDocxChildren(createExportData());

    expect(PageBreakMock).toHaveBeenCalledOnce();

    expect(children.length).toBeGreaterThan(0);
  });

  it("ignores page keys that do not exist in the block map", () => {
    const exportData = createExportData();

    exportData.pageKeys = [["header", "missing-block"]];

    expect(() => createDocxChildren(exportData)).not.toThrow();
  });
});
