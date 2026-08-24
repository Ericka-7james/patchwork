import { describe, expect, it, vi } from "vitest";

import {
  drawPdfBody,
  drawPdfBullet,
  drawPdfEntryHeading,
  drawPdfHeader,
  drawPdfSectionHeading,
  drawPdfSkill,
  measurePdfBody,
  measurePdfBullet,
  measurePdfEntryHeading,
  measurePdfHeader,
  measurePdfSectionHeading,
  measurePdfSkill,
  normalizePdfText,
  PDF_CONTENT_HEIGHT,
  PDF_CONTENT_WIDTH,
  PDF_MARGIN_BOTTOM,
  PDF_MARGIN_LEFT,
  PDF_MARGIN_RIGHT,
  PDF_MARGIN_TOP,
  PDF_PAGE_BOTTOM,
  PDF_PAGE_HEIGHT,
  PDF_PAGE_WIDTH,
} from "../../../services/resumeDownload/pdfResumePrimitives";

/**
 * Creates a jsPDF-compatible test double.
 *
 * The default text wrapper returns one line. Tests can override the returned
 * lines and text-width calculation when exercising wrapping branches.
 *
 * @param {Object} options PDF behavior overrides.
 * @return {Object} Fake PDF document.
 */
function createPdfMock({ splitLines, textWidth } = {}) {
  return {
    setFont: vi.fn(),

    setFontSize: vi.fn(),

    splitTextToSize: vi.fn((text) => splitLines ?? (text ? [text] : [])),

    text: vi.fn(),

    setLineWidth: vi.fn(),

    line: vi.fn(),

    getTextWidth: vi.fn((text) => textWidth?.(text) ?? String(text).length * 5),
  };
}

describe("pdfResumePrimitives", () => {
  describe("page constants", () => {
    it("uses Letter-sized PDF dimensions and expected margins", () => {
      expect(PDF_PAGE_WIDTH).toBe(612);

      expect(PDF_PAGE_HEIGHT).toBe(792);

      expect(PDF_MARGIN_LEFT).toBe(42);

      expect(PDF_MARGIN_RIGHT).toBe(42);

      expect(PDF_MARGIN_TOP).toBe(38);

      expect(PDF_MARGIN_BOTTOM).toBe(38);

      expect(PDF_CONTENT_WIDTH).toBe(528);

      expect(PDF_PAGE_BOTTOM).toBe(746);

      expect(PDF_CONTENT_HEIGHT).toBe(708);
    });
  });

  describe("normalizePdfText", () => {
    it("normalizes special whitespace and non-breaking hyphens", () => {
      expect(normalizePdfText("Hello\u00a0World\u2011Test")).toBe(
        "Hello World-Test"
      );
    });

    it("collapses repeated whitespace and trims", () => {
      expect(normalizePdfText("  Hello   World  ")).toBe("Hello World");
    });

    it("handles null values", () => {
      expect(normalizePdfText(null)).toBe("");
    });
  });

  describe("headers", () => {
    it("measures an empty header as bottom spacing only", () => {
      const pdf = createPdfMock();

      expect(
        measurePdfHeader({
          pdf,
          name: "",
          contactItems: [],
          scale: 1,
        })
      ).toBe(5);

      expect(pdf.splitTextToSize).not.toHaveBeenCalled();
    });

    it("measures name-only headers", () => {
      const pdf = createPdfMock();

      expect(
        measurePdfHeader({
          pdf,
          name: "Ericka James",
          contactItems: [],
          scale: 1,
        })
      ).toBeCloseTo(22.34);
    });

    it("measures wrapped contact information", () => {
      const pdf = createPdfMock({
        splitLines: [
          "Atlanta, GA • resume@example.com",
          "linkedin.com/in/patchuser",
        ],
      });

      const height = measurePdfHeader({
        pdf,
        name: "",
        contactItems: [
          "Atlanta, GA",
          "resume@example.com",
          "linkedin.com/in/patchuser",
        ],
        scale: 1,
      });

      expect(height).toBeCloseTo(28.44);

      expect(pdf.setFont).toHaveBeenCalledWith("helvetica", "normal");
    });

    it("draws an empty header without writing text", () => {
      const pdf = createPdfMock();

      expect(
        drawPdfHeader({
          pdf,
          name: "",
          contactItems: [],
          y: 38,
          scale: 1,
        })
      ).toBe(43);

      expect(pdf.text).not.toHaveBeenCalled();
    });

    it("draws a centered name", () => {
      const pdf = createPdfMock();

      const nextY = drawPdfHeader({
        pdf,
        name: "  Ericka   James  ",
        contactItems: [],
        y: 38,
        scale: 1,
      });

      expect(pdf.text).toHaveBeenCalledWith("Ericka James", 306, 55, {
        align: "center",
      });

      expect(nextY).toBeGreaterThan(38);
    });

    it("draws multi-line centered contact information", () => {
      const pdf = createPdfMock({
        splitLines: ["Atlanta, GA", "resume@example.com"],
      });

      drawPdfHeader({
        pdf,
        name: "",
        contactItems: ["Atlanta, GA", "resume@example.com"],
        y: 38,
        scale: 1,
      });

      expect(pdf.text).toHaveBeenCalledTimes(2);

      expect(pdf.text).toHaveBeenNthCalledWith(1, "Atlanta, GA", 306, 50.1, {
        align: "center",
      });
    });
  });

  describe("section headings", () => {
    it("measures section heading spacing", () => {
      expect(
        measurePdfSectionHeading({
          scale: 1,
        })
      ).toBe(22.5);
    });

    it("draws uppercase text and a rule", () => {
      const pdf = createPdfMock();

      const nextY = drawPdfSectionHeading({
        pdf,
        text: "Experience",
        y: 50,
        scale: 1,
      });

      expect(pdf.setFont).toHaveBeenCalledWith("helvetica", "bold");

      expect(pdf.text).toHaveBeenCalledWith("EXPERIENCE", 42, 64.5);

      expect(pdf.setLineWidth).toHaveBeenCalledWith(0.55);

      expect(pdf.line).toHaveBeenCalledWith(42, 67.5, 570, 67.5);

      expect(nextY).toBe(72.5);
    });

    it("enforces the minimum rule width at small scales", () => {
      const pdf = createPdfMock();

      drawPdfSectionHeading({
        pdf,
        text: "Skills",
        y: 50,
        scale: 0.5,
      });

      expect(pdf.setLineWidth).toHaveBeenCalledWith(0.4);
    });
  });

  describe("body text", () => {
    it("measures wrapped body lines and custom spacing", () => {
      const pdf = createPdfMock({
        splitLines: ["Line one", "Line two"],
      });

      const height = measurePdfBody({
        pdf,
        text: "Long summary",
        scale: 1,
        size: 10,
        before: 3,
        after: 4,
        lineHeightMultiplier: 1.2,
      });

      expect(height).toBe(31);

      expect(pdf.splitTextToSize).toHaveBeenCalledWith("Long summary", 528);
    });

    it("measures empty body text using only before and after spacing", () => {
      const pdf = createPdfMock();

      expect(
        measurePdfBody({
          pdf,
          text: "",
          scale: 1,
          before: 3,
          after: 4,
        })
      ).toBe(7);

      expect(pdf.splitTextToSize).not.toHaveBeenCalled();
    });

    it("draws wrapped body text and returns its lower boundary", () => {
      const pdf = createPdfMock({
        splitLines: ["Line one", "Line two"],
      });

      const nextY = drawPdfBody({
        pdf,
        text: "Long summary",
        y: 100,
        scale: 1,
        size: 10,
        before: 3,
        after: 4,
        lineHeightMultiplier: 1.2,
      });

      expect(pdf.text).toHaveBeenNthCalledWith(1, "Line one", 42, 113, {
        align: "left",
      });

      expect(pdf.text).toHaveBeenNthCalledWith(2, "Line two", 42, 125, {
        align: "left",
      });

      expect(nextY).toBe(131);
    });
  });

  describe("entry headings", () => {
    it("measures headings without dates or subtitles", () => {
      const pdf = createPdfMock();

      const height = measurePdfEntryHeading({
        pdf,
        item: {
          heading: "JPMorgan Chase",
          dates: "",
          subtitle: "",
        },
        scale: 1,
      });

      expect(height).toBeGreaterThan(0);

      expect(pdf.splitTextToSize).toHaveBeenCalledWith("JPMorgan Chase", 528);
    });

    it("reserves date width when dates exist", () => {
      const pdf = createPdfMock();

      measurePdfEntryHeading({
        pdf,
        item: {
          heading: "JPMorgan Chase",
          dates: "2025 - 2026",
          subtitle: "",
        },
        scale: 1,
      });

      const headingCall = pdf.splitTextToSize.mock.calls[0];

      expect(headingCall[1]).toBeLessThan(PDF_CONTENT_WIDTH);
    });

    it("measures subtitle content", () => {
      const pdf = createPdfMock();

      const withoutSubtitle = measurePdfEntryHeading({
        pdf,
        item: {
          heading: "JPMorgan Chase",
          dates: "2025",
        },
        scale: 1,
      });

      const withSubtitle = measurePdfEntryHeading({
        pdf,
        item: {
          heading: "JPMorgan Chase",
          dates: "2025",
          subtitle: "Software Engineer",
        },
        scale: 1,
      });

      expect(withSubtitle).toBeGreaterThan(withoutSubtitle);
    });

    it("draws heading and right-aligned dates", () => {
      const pdf = createPdfMock();

      drawPdfEntryHeading({
        pdf,
        item: {
          heading: "JPMorgan Chase",
          dates: "2025 - 2026",
        },
        y: 100,
        scale: 1,
      });

      expect(pdf.text).toHaveBeenCalledWith(
        "JPMorgan Chase",
        42,
        expect.any(Number)
      );

      expect(pdf.text).toHaveBeenCalledWith(
        "2025 - 2026",
        570,
        expect.any(Number),
        {
          align: "right",
        }
      );
    });

    it("does not draw a date column when dates are empty", () => {
      const pdf = createPdfMock();

      drawPdfEntryHeading({
        pdf,
        item: {
          heading: "JPMorgan Chase",
          dates: "",
        },
        y: 100,
        scale: 1,
      });

      expect(pdf.text).toHaveBeenCalledTimes(1);
    });

    it("draws multi-line headings", () => {
      const pdf = createPdfMock({
        splitLines: ["Long Company", "Software Engineer"],
      });

      drawPdfEntryHeading({
        pdf,
        item: {
          heading: "Long Company Software Engineer",
          dates: "",
        },
        y: 100,
        scale: 1,
      });

      expect(pdf.text).toHaveBeenCalledTimes(2);
    });

    it("draws subtitle text in italics", () => {
      const pdf = createPdfMock();

      drawPdfEntryHeading({
        pdf,
        item: {
          heading: "JPMorgan Chase",
          dates: "2025",
          subtitle: "Software Engineer",
        },
        y: 100,
        scale: 1,
      });

      expect(pdf.setFont).toHaveBeenCalledWith("times", "italic");
    });
  });

  describe("bullets", () => {
    it("measures wrapped bullet text", () => {
      const pdf = createPdfMock({
        splitLines: ["Built production", "software"],
      });

      expect(
        measurePdfBullet({
          pdf,
          text: "Built production software",
          scale: 1,
        })
      ).toBeCloseTo(23.922);
    });

    it("draws a bullet marker and wrapped lines", () => {
      const pdf = createPdfMock({
        splitLines: ["Built production", "software"],
      });

      const nextY = drawPdfBullet({
        pdf,
        text: "Built production software",
        y: 100,
        scale: 1,
      });

      expect(pdf.text).toHaveBeenCalledWith("•", 45, 110.1);

      expect(pdf.text).toHaveBeenCalledWith("Built production", 56, 110.1);

      expect(pdf.text).toHaveBeenCalledWith("software", 56, expect.any(Number));

      expect(nextY).toBeGreaterThan(100);
    });

    it("handles empty bullet text", () => {
      const pdf = createPdfMock();

      expect(
        measurePdfBullet({
          pdf,
          text: "",
          scale: 1,
        })
      ).toBe(1.5);

      drawPdfBullet({
        pdf,
        text: "",
        y: 100,
        scale: 1,
      });

      expect(pdf.text).toHaveBeenCalledTimes(1);

      expect(pdf.text).toHaveBeenCalledWith("•", 45, 110.1);
    });
  });

  describe("skills", () => {
    it("measures a skill category with values", () => {
      const pdf = createPdfMock();

      expect(
        measurePdfSkill({
          pdf,
          category: "Languages",
          values: ["Java", "Python"],
          scale: 1,
        })
      ).toBeGreaterThan(1);
    });

    it("keeps an empty skill value list on one category line", () => {
      const pdf = createPdfMock();

      const height = measurePdfSkill({
        pdf,
        category: "Languages",
        values: [],
        scale: 1,
      });

      expect(height).toBeCloseTo(12.211);
    });

    it("draws a skill category without values", () => {
      const pdf = createPdfMock();

      drawPdfSkill({
        pdf,
        category: "Languages",
        values: [],
        y: 100,
        scale: 1,
      });

      expect(pdf.text).toHaveBeenCalledTimes(1);

      expect(pdf.text).toHaveBeenCalledWith("Languages:", 42, 110.1);
    });

    it("draws the first skill-value line after the label", () => {
      const pdf = createPdfMock();

      drawPdfSkill({
        pdf,
        category: "Languages",
        values: ["Java", "Python"],
        y: 100,
        scale: 1,
      });

      expect(pdf.text).toHaveBeenCalledWith("Languages:", 42, 110.1);

      expect(pdf.text).toHaveBeenCalledWith(
        "Java, Python",
        expect.any(Number),
        110.1
      );
    });

    it("wraps skill values when the first line becomes too wide", () => {
      const pdf = createPdfMock({
        textWidth: (text) => {
          if (text === "Languages:") {
            return 100;
          }

          if (String(text).includes("Java, Python,")) {
            return 1000;
          }

          return 80;
        },
      });

      drawPdfSkill({
        pdf,
        category: "Languages",
        values: ["Java", "Python", "JavaScript"],
        y: 100,
        scale: 1,
      });

      expect(pdf.text.mock.calls.length).toBeGreaterThan(2);
    });

    it("moves a single oversized skill word onto its own line", () => {
      const pdf = createPdfMock({
        textWidth: (text) => {
          if (text === "Languages:") {
            return 500;
          }

          return 1000;
        },
      });

      const height = measurePdfSkill({
        pdf,
        category: "Languages",
        values: ["ExtraordinarilyLongSkillName"],
        scale: 1,
      });

      expect(height).toBeGreaterThan(1);
    });

    it("uses at least eighty points for first-line skill values", () => {
      const pdf = createPdfMock({
        textWidth: (text) =>
          text === "Extremely Long Skill Category:" ? 1000 : 10,
      });

      expect(() =>
        measurePdfSkill({
          pdf,
          category: "Extremely Long Skill Category",
          values: ["Java"],
          scale: 1,
        })
      ).not.toThrow();
    });
  });
});
