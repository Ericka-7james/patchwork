import { Document, Packer } from "docx";

import {
  assertResumeLayoutReady,
  downloadBlob,
  sanitizeFilename,
} from "./resumeDownloadUtils";

import {
  createDocxChildren,
  DOCX_MARGIN_BOTTOM,
  DOCX_MARGIN_LEFT,
  DOCX_MARGIN_RIGHT,
  DOCX_MARGIN_TOP,
  DOCX_PAGE_HEIGHT,
  DOCX_PAGE_WIDTH,
} from "./docxResumeLayout";

/**
 * Downloads normalized resume export data as a DOCX document.
 *
 * Browser page boundaries are represented with explicit DOCX page breaks so
 * the generated document follows the same high-level pagination as the resume
 * preview.
 *
 * @param {Object} options Export options.
 * @param {Object} options.exportData Normalized resume export data.
 * @param {string} options.filename Desired filename without extension.
 * @return {Promise<void>}
 * @throws {Error} When resume layout data is not ready.
 */
export async function downloadResumeAsDocx({
  exportData,
  filename = "Resume",
}) {
  assertResumeLayoutReady(exportData);

  const safeFilename = sanitizeFilename(filename);

  const children = createDocxChildren(exportData);

  const documentFile = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: "Times New Roman",

            size: 21,

            color: "111111",
          },

          paragraph: {
            spacing: {
              line: 235,
              after: 10,
            },
          },
        },
      },
    },

    sections: [
      {
        properties: {
          page: {
            size: {
              width: DOCX_PAGE_WIDTH,

              height: DOCX_PAGE_HEIGHT,
            },

            margin: {
              top: DOCX_MARGIN_TOP,

              bottom: DOCX_MARGIN_BOTTOM,

              left: DOCX_MARGIN_LEFT,

              right: DOCX_MARGIN_RIGHT,
            },
          },
        },

        children,
      },
    ],
  });

  const blob = await Packer.toBlob(documentFile);

  downloadBlob(blob, `${safeFilename}.docx`);
}
