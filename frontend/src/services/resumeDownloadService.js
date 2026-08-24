import { downloadResumeAsDocx } from "./resumeDownload/docxResumeDownload";

import { downloadResumeAsPdf } from "./resumeDownload/pdfResumeDownload";

import { sanitizeFilename } from "./resumeDownload/resumeDownloadUtils";

/**
 * Creates the base filename used for exported PatchWork resumes.
 *
 * The returned value intentionally excludes a file extension so the same base
 * filename can be reused by PDF, DOCX, and future export formats.
 *
 * @param {string} name Resume owner name.
 * @return {string} Sanitized resume filename without an extension.
 */
export function createResumeFilename(name) {
  return `${sanitizeFilename(name)}-Resume`;
}

export { downloadResumeAsDocx, downloadResumeAsPdf };
