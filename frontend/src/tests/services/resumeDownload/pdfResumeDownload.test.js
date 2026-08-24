import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  pdfMock,
  jsPdfConstructorMock,
  createPdfBlockMapMock,
  getPdfPageScaleMock,
  drawPdfPageMock,
} = vi.hoisted(() => {
  const pdf = {
    addPage: vi.fn(),
    save: vi.fn(),
  };

  const jsPdfConstructor = vi.fn(function JsPdfConstructor() {
    return pdf;
  });

  return {
    pdfMock: pdf,
    jsPdfConstructorMock: jsPdfConstructor,
    createPdfBlockMapMock: vi.fn(),
    getPdfPageScaleMock: vi.fn(),
    drawPdfPageMock: vi.fn(),
  };
});

vi.mock("jspdf", () => ({
  jsPDF: jsPdfConstructorMock,
}));

vi.mock("../../../services/resumeDownload/pdfResumeLayout", () => ({
  createPdfBlockMap: createPdfBlockMapMock,

  getPdfPageScale: getPdfPageScaleMock,

  drawPdfPage: drawPdfPageMock,
}));

import { downloadResumeAsPdf } from "../../../services/resumeDownload/pdfResumeDownload";

describe("pdfResumeDownload", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    createPdfBlockMapMock.mockReturnValue(new Map());

    getPdfPageScaleMock.mockReturnValue(1);
  });

  it("throws when the resume layout is not ready", async () => {
    await expect(
      downloadResumeAsPdf({
        exportData: null,
      })
    ).rejects.toThrow("The resume layout is not ready yet.");
  });

  it("creates a Letter portrait PDF", async () => {
    await downloadResumeAsPdf({
      exportData: {
        pageKeys: [["header"]],
      },

      filename: "Ericka Resume",
    });

    expect(jsPdfConstructorMock).toHaveBeenCalledWith({
      orientation: "portrait",

      unit: "pt",

      format: "letter",

      compress: true,

      putOnlyUsedFonts: true,
    });
  });

  it("builds and draws each resume page", async () => {
    const exportData = {
      pageKeys: [["header"], ["experience-heading"]],
    };

    await downloadResumeAsPdf({
      exportData,

      filename: "Resume",
    });

    expect(createPdfBlockMapMock).toHaveBeenCalledWith(exportData);

    expect(getPdfPageScaleMock).toHaveBeenCalledTimes(2);

    expect(drawPdfPageMock).toHaveBeenCalledTimes(2);
  });

  it("adds PDF pages after the first page", async () => {
    await downloadResumeAsPdf({
      exportData: {
        pageKeys: [["header"], ["experience-heading"], ["projects-heading"]],
      },
    });

    expect(pdfMock.addPage).toHaveBeenCalledTimes(2);

    expect(pdfMock.addPage).toHaveBeenCalledWith("letter", "portrait");
  });

  it("uses the scale returned by the layout fitter", async () => {
    getPdfPageScaleMock.mockReturnValue(0.82);

    const pageKeys = ["header"];

    await downloadResumeAsPdf({
      exportData: {
        pageKeys: [pageKeys],
      },
    });

    expect(drawPdfPageMock).toHaveBeenCalledWith({
      pdf: pdfMock,

      pageKeys,

      blockMap: expect.any(Map),

      scale: 0.82,
    });
  });

  it("passes each page to the scale calculator", async () => {
    const firstPage = ["header", "summary"];

    const secondPage = ["experience-heading"];

    await downloadResumeAsPdf({
      exportData: {
        pageKeys: [firstPage, secondPage],
      },
    });

    expect(getPdfPageScaleMock).toHaveBeenNthCalledWith(1, {
      pdf: pdfMock,

      pageKeys: firstPage,

      blockMap: expect.any(Map),
    });

    expect(getPdfPageScaleMock).toHaveBeenNthCalledWith(2, {
      pdf: pdfMock,

      pageKeys: secondPage,

      blockMap: expect.any(Map),
    });
  });

  it("saves with a sanitized PDF filename", async () => {
    await downloadResumeAsPdf({
      exportData: {
        pageKeys: [["header"]],
      },

      filename: "Ericka James",
    });

    expect(pdfMock.save).toHaveBeenCalledWith("Ericka-James.pdf");
  });

  it("uses Resume as the default filename", async () => {
    await downloadResumeAsPdf({
      exportData: {
        pageKeys: [["header"]],
      },
    });

    expect(pdfMock.save).toHaveBeenCalledWith("Resume.pdf");
  });
});
