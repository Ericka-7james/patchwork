import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  assertResumeLayoutReady,
  downloadBlob,
  sanitizeFilename,
} from "../../../services/resumeDownload/resumeDownloadUtils";

describe("resumeDownloadUtils", () => {
  describe("sanitizeFilename", () => {
    it("converts whitespace to hyphens", () => {
      expect(sanitizeFilename("Ericka James Resume")).toBe(
        "Ericka-James-Resume"
      );
    });

    it("removes unsafe filename characters", () => {
      expect(sanitizeFilename('Ericka<>:"/\\|?*James')).toBe("ErickaJames");
    });

    it("collapses repeated hyphens", () => {
      expect(sanitizeFilename("Ericka---James")).toBe("Ericka-James");
    });

    it("removes leading and trailing hyphens", () => {
      expect(sanitizeFilename("---Ericka James---")).toBe("Ericka-James");
    });

    it("uses Resume when the value is empty", () => {
      expect(sanitizeFilename("")).toBe("Resume");

      expect(sanitizeFilename(null)).toBe("Resume");
    });

    it("uses Resume when sanitizing removes the entire value", () => {
      expect(sanitizeFilename('<>:"/\\|?*')).toBe("Resume");
    });
  });

  describe("assertResumeLayoutReady", () => {
    it("accepts export data with page keys", () => {
      expect(() =>
        assertResumeLayoutReady({
          pageKeys: [["header"]],
        })
      ).not.toThrow();
    });

    it("throws when export data is missing", () => {
      expect(() => assertResumeLayoutReady(null)).toThrow(
        "The resume layout is not ready yet."
      );
    });

    it("throws when page keys are missing", () => {
      expect(() => assertResumeLayoutReady({})).toThrow(
        "The resume layout is not ready yet."
      );
    });

    it("throws when page keys are empty", () => {
      expect(() =>
        assertResumeLayoutReady({
          pageKeys: [],
        })
      ).toThrow("The resume layout is not ready yet.");
    });
  });

  describe("downloadBlob", () => {
    let createObjectURLMock;
    let revokeObjectURLMock;
    let clickMock;

    beforeEach(() => {
      vi.useFakeTimers();

      createObjectURLMock = vi.fn().mockReturnValue("blob:test-url");

      revokeObjectURLMock = vi.fn();

      clickMock = vi.fn();

      Object.defineProperty(URL, "createObjectURL", {
        configurable: true,
        value: createObjectURLMock,
      });

      Object.defineProperty(URL, "revokeObjectURL", {
        configurable: true,
        value: revokeObjectURLMock,
      });

      vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
        clickMock
      );
    });

    afterEach(() => {
      vi.restoreAllMocks();
      vi.useRealTimers();
    });

    it("creates and clicks a temporary download link", () => {
      const blob = new Blob(["resume"]);

      downloadBlob(blob, "Resume.docx");

      expect(createObjectURLMock).toHaveBeenCalledWith(blob);

      expect(clickMock).toHaveBeenCalledOnce();

      expect(
        document.querySelector('a[download="Resume.docx"]')
      ).not.toBeInTheDocument();
    });

    it("revokes the object URL after the download begins", () => {
      const blob = new Blob(["resume"]);

      downloadBlob(blob, "Resume.docx");

      expect(revokeObjectURLMock).not.toHaveBeenCalled();

      vi.advanceTimersByTime(1000);

      expect(revokeObjectURLMock).toHaveBeenCalledWith("blob:test-url");
    });
  });
});
