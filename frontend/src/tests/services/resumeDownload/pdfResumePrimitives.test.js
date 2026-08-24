import { describe, expect, it, vi } from "vitest";

import {
  createPdfBlockMap,
  drawPdfPage,
  getPdfPageScale,
  measurePdfPage,
} from "../../../services/resumeDownload/pdfResumeLayout";

/**
 * Creates complete export data for PDF layout tests.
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
        subtitle: "Software Engineer",
        dates: "2025 - 2026",
        bullets: ["Built software."],
      },
    ],

    projects: [
      {
        heading: "PatchWork",
        description: "Resume platform",
        dates: "2026",
        bullets: ["Built resume tools."],
      },
    ],

    skills: [["Languages", ["Java", "Python"]]],

    certifications: ["CompTIA Security+"],
  };
}

/**
 * Creates a lightweight PDF double used by block measurements.
 *
 * @return {Object} Fake PDF.
 */
function createPdfMock() {
  return {
    setFont: vi.fn(),
    setFontSize: vi.fn(),

    splitTextToSize: vi.fn((text) => (text ? [text] : [])),

    text: vi.fn(),
    line: vi.fn(),
    setLineWidth: vi.fn(),

    getTextWidth: vi.fn((text) => String(text).length * 4),
  };
}

describe("pdfResumeLayout", () => {
  it("creates block keys matching resume layout keys", () => {
    const map = createPdfBlockMap(createExportData());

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

  it("measures only blocks present in the page keys", () => {
    const blockMap = new Map([
      [
        "one",
        {
          measure: vi.fn().mockReturnValue(20),
        },
      ],
      [
        "two",
        {
          measure: vi.fn().mockReturnValue(30),
        },
      ],
    ]);

    expect(
      measurePdfPage({
        pdf: {},
        pageKeys: ["one", "missing", "two"],
        blockMap,
        scale: 1,
      })
    ).toBe(50);
  });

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

  it("reduces the scale when the page is too tall", () => {
    const blockMap = new Map([
      [
        "block",
        {
          measure: vi.fn(({ scale }) => 900 * scale),
        },
      ],
    ]);

    const scale = getPdfPageScale({
      pdf: {},
      pageKeys: ["block"],
      blockMap,
    });

    expect(scale).toBeLessThan(1);

    expect(scale).toBeGreaterThanOrEqual(0.55);
  });

  it("draws page blocks in page-key order", () => {
    const calls = [];

    const blockMap = new Map([
      [
        "first",
        {
          draw: vi.fn(({ y }) => {
            calls.push("first");

            return y + 10;
          }),
        },
      ],
      [
        "second",
        {
          draw: vi.fn(({ y }) => {
            calls.push("second");

            return y + 20;
          }),
        },
      ],
    ]);

    const finalY = drawPdfPage({
      pdf: {},
      pageKeys: ["first", "missing", "second"],
      blockMap,
      scale: 1,
    });

    expect(calls).toEqual(["first", "second"]);

    expect(finalY).toBe(68);
  });

  it("creates measurable blocks from full export data", () => {
    const pdf = createPdfMock();

    const map = createPdfBlockMap(createExportData());

    const block = map.get("experience-0-heading");

    expect(
      block.measure({
        pdf,
        scale: 1,
      })
    ).toBeGreaterThan(0);
  });
});
