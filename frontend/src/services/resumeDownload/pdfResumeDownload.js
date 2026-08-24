import { jsPDF } from "jspdf";

import {
  assertResumeLayoutReady,
  sanitizeFilename,
} from "./resumeDownloadUtils";

import {
  createPdfBlockMap,
  drawPdfPage,
  getPdfPageScale,
} from "./pdfResumeLayout";

/**
 * Downloads normalized resume export data as a Letter-sized PDF.
 *
 * Browser-generated page boundaries are preserved. Each page may be scaled
 * slightly when necessary to account for differences between browser layout
 * metrics and jsPDF text wrapping.
 *
 * @param {Object} options Export options.
 * @param {Object} options.exportData Normalized resume export data.
 * @param {string} options.filename Desired filename without extension.
 * @return {Promise<void>}
 * @throws {Error} When resume layout data is not ready.
 */
export async function downloadResumeAsPdf({ exportData, filename = "Resume" }) {
  assertResumeLayoutReady(exportData);

  const safeFilename = sanitizeFilename(filename);

  const pdf = new jsPDF({
    orientation: "portrait",

    unit: "pt",

    format: "letter",

    compress: true,

    putOnlyUsedFonts: true,
  });

  const blockMap = createPdfBlockMap(exportData);

  exportData.pageKeys.forEach((pageKeys, pageIndex) => {
    if (pageIndex > 0) {
      pdf.addPage("letter", "portrait");
    }

    const scale = getPdfPageScale({
      pdf,
      pageKeys,
      blockMap,
    });

    drawPdfPage({
      pdf,
      pageKeys,
      blockMap,
      scale,
    });
  });

  pdf.save(`${safeFilename}.pdf`);
}
