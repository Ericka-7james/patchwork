import { describe, expect, it, vi } from "vitest";

vi.mock("../../services/resumeDownload/pdfResumeDownload", () => ({
  downloadResumeAsPdf: vi.fn(),
}));

vi.mock("../../services/resumeDownload/docxResumeDownload", () => ({
  downloadResumeAsDocx: vi.fn(),
}));

import {
  createResumeFilename,
  downloadResumeAsDocx,
  downloadResumeAsPdf,
} from "../../services/resumeDownloadService";

describe("resumeDownloadService", () => {
  it("creates a sanitized resume filename", () => {
    expect(createResumeFilename("Ericka James")).toBe("Ericka-James-Resume");
  });

  it("falls back to Resume for an empty name", () => {
    expect(createResumeFilename("")).toBe("Resume-Resume");
  });

  it("removes unsafe filename characters", () => {
    expect(createResumeFilename('Ericka<>:"/\\|?* James')).toBe(
      "Ericka-James-Resume"
    );
  });

  it("exposes the PDF download function", () => {
    expect(downloadResumeAsPdf).toEqual(expect.any(Function));
  });

  it("exposes the DOCX download function", () => {
    expect(downloadResumeAsDocx).toEqual(expect.any(Function));
  });
});
