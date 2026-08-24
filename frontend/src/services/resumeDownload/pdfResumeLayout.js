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
  PDF_CONTENT_HEIGHT,
  PDF_MARGIN_TOP,
} from "./pdfResumePrimitives";

/*
 * This is a normal lower bound, not an absolute one. If a page still cannot
 * fit, the emergency fitting path may continue to 0.55 rather than clip
 * content.
 */
const PDF_MIN_SCALE = 0.7;

const PDF_EMERGENCY_MIN_SCALE = 0.55;

/**
 * Creates the PDF render block map for a normalized resume export.
 *
 * Block keys intentionally match the keys produced by the browser resume
 * layout so PDF pagination follows the same page boundaries.
 *
 * @param {Object} exportData Resume export data.
 * @return {Map<string, Object>} Renderable PDF block map.
 */
export function createPdfBlockMap(exportData) {
  const map = new Map();

  const {
    name,
    contactItems,
    summary,
    education,
    experience,
    projects,
    skills,
    certifications,
    sections,
  } = exportData;

  if (name || contactItems.length > 0) {
    map.set("header", {
      measure: ({ pdf, scale }) =>
        measurePdfHeader({
          pdf,
          name,
          contactItems,
          scale,
        }),

      draw: ({ pdf, y, scale }) =>
        drawPdfHeader({
          pdf,
          name,
          contactItems,
          y,
          scale,
        }),
    });
  }

  if (summary) {
    map.set("summary", {
      measure: ({ pdf, scale }) =>
        measurePdfSectionHeading({
          scale,
        }) +
        measurePdfBody({
          pdf,
          text: summary,
          scale,
          before: 1,
          after: 2,
        }),

      draw: ({ pdf, y, scale }) => {
        let nextY = drawPdfSectionHeading({
          pdf,
          text: sections.summary,
          y,
          scale,
        });

        nextY = drawPdfBody({
          pdf,
          text: summary,
          y: nextY,
          scale,
          before: 1,
          after: 2,
        });

        return nextY;
      },
    });
  }

  if (education.length > 0) {
    map.set("education-heading", {
      measure: ({ scale }) =>
        measurePdfSectionHeading({
          scale,
        }),

      draw: ({ pdf, y, scale }) =>
        drawPdfSectionHeading({
          pdf,
          text: sections.education,
          y,
          scale,
        }),
    });

    education.forEach((item, index) => {
      map.set(`education-${index}`, {
        measure: ({ pdf, scale }) =>
          measurePdfBody({
            pdf,
            text: item.text,
            scale,
            after: 2,
          }),

        draw: ({ pdf, y, scale }) =>
          drawPdfBody({
            pdf,
            text: item.text,
            y,
            scale,
            after: 2,
          }),
      });
    });
  }

  if (experience.length > 0) {
    map.set("experience-heading", {
      measure: ({ scale }) =>
        measurePdfSectionHeading({
          scale,
        }),

      draw: ({ pdf, y, scale }) =>
        drawPdfSectionHeading({
          pdf,
          text: sections.experience,
          y,
          scale,
        }),
    });

    experience.forEach((item, index) => {
      map.set(`experience-${index}-heading`, {
        measure: ({ pdf, scale }) =>
          measurePdfEntryHeading({
            pdf,
            item,
            scale,
          }),

        draw: ({ pdf, y, scale }) =>
          drawPdfEntryHeading({
            pdf,
            item,
            y,
            scale,
          }),
      });

      item.bullets.forEach((bullet, bulletIndex) => {
        map.set(`experience-${index}-bullet-${bulletIndex}`, {
          measure: ({ pdf, scale }) =>
            measurePdfBullet({
              pdf,
              text: bullet,
              scale,
            }),

          draw: ({ pdf, y, scale }) =>
            drawPdfBullet({
              pdf,
              text: bullet,
              y,
              scale,
            }),
        });
      });
    });
  }

  if (projects.length > 0) {
    map.set("projects-heading", {
      measure: ({ scale }) =>
        measurePdfSectionHeading({
          scale,
        }),

      draw: ({ pdf, y, scale }) =>
        drawPdfSectionHeading({
          pdf,
          text: sections.projects,
          y,
          scale,
        }),
    });

    projects.forEach((item, index) => {
      const projectHeading = {
        heading: item.heading,

        subtitle: item.description,

        dates: item.dates,
      };

      map.set(`project-${index}-heading`, {
        measure: ({ pdf, scale }) =>
          measurePdfEntryHeading({
            pdf,
            item: projectHeading,
            scale,
          }),

        draw: ({ pdf, y, scale }) =>
          drawPdfEntryHeading({
            pdf,
            item: projectHeading,
            y,
            scale,
          }),
      });

      item.bullets.forEach((bullet, bulletIndex) => {
        map.set(`project-${index}-bullet-${bulletIndex}`, {
          measure: ({ pdf, scale }) =>
            measurePdfBullet({
              pdf,
              text: bullet,
              scale,
            }),

          draw: ({ pdf, y, scale }) =>
            drawPdfBullet({
              pdf,
              text: bullet,
              y,
              scale,
            }),
        });
      });
    });
  }

  if (skills.length > 0) {
    map.set("skills-heading", {
      measure: ({ scale }) =>
        measurePdfSectionHeading({
          scale,
        }),

      draw: ({ pdf, y, scale }) =>
        drawPdfSectionHeading({
          pdf,
          text: sections.skills,
          y,
          scale,
        }),
    });

    skills.forEach(([category, values], index) => {
      map.set(`skills-${index}`, {
        measure: ({ pdf, scale }) =>
          measurePdfSkill({
            pdf,
            category,
            values,
            scale,
          }),

        draw: ({ pdf, y, scale }) =>
          drawPdfSkill({
            pdf,
            category,
            values,
            y,
            scale,
          }),
      });
    });
  }

  if (certifications.length > 0) {
    map.set("certifications-heading", {
      measure: ({ scale }) =>
        measurePdfSectionHeading({
          scale,
        }),

      draw: ({ pdf, y, scale }) =>
        drawPdfSectionHeading({
          pdf,
          text: sections.certifications,
          y,
          scale,
        }),
    });

    certifications.forEach((certification, index) => {
      map.set(`certification-${index}`, {
        measure: ({ pdf, scale }) =>
          measurePdfBullet({
            pdf,
            text: certification,
            scale,
          }),

        draw: ({ pdf, y, scale }) =>
          drawPdfBullet({
            pdf,
            text: certification,
            y,
            scale,
          }),
      });
    });
  }

  return map;
}

/**
 * Measures all blocks assigned to one PDF page.
 *
 * @param {Object} options Page measurement options.
 * @return {number} Total rendered height.
 */
export function measurePdfPage({ pdf, pageKeys, blockMap, scale }) {
  let height = 0;

  pageKeys.forEach((blockKey) => {
    const block = blockMap.get(blockKey);

    if (!block) {
      return;
    }

    height += block.measure({
      pdf,
      scale,
    });
  });

  return height;
}

/**
 * Calculates the largest scale that keeps one browser-defined page within the
 * physical PDF content area.
 *
 * A binary search is required because font scaling changes line wrapping, so
 * page height is not perfectly proportional to font size.
 *
 * @param {Object} options Page fitting options.
 * @return {number} PDF page scale.
 */
export function getPdfPageScale({ pdf, pageKeys, blockMap }) {
  const normalHeight = measurePdfPage({
    pdf,
    pageKeys,
    blockMap,
    scale: 1,
  });

  if (normalHeight <= PDF_CONTENT_HEIGHT) {
    return 1;
  }

  let low = PDF_MIN_SCALE;

  let high = 1;

  let best = PDF_MIN_SCALE;

  for (let attempt = 0; attempt < 16; attempt += 1) {
    const candidate = (low + high) / 2;

    const candidateHeight = measurePdfPage({
      pdf,
      pageKeys,
      blockMap,
      scale: candidate,
    });

    if (candidateHeight <= PDF_CONTENT_HEIGHT) {
      best = candidate;

      low = candidate;
    } else {
      high = candidate;
    }
  }

  const bestHeight = measurePdfPage({
    pdf,
    pageKeys,
    blockMap,
    scale: best,
  });

  if (bestHeight <= PDF_CONTENT_HEIGHT) {
    return best;
  }

  /*
   * Avoid clipping content even when the normal scale floor is insufficient.
   */
  let emergencyScale = PDF_MIN_SCALE;

  while (
    emergencyScale > PDF_EMERGENCY_MIN_SCALE &&
    measurePdfPage({
      pdf,
      pageKeys,
      blockMap,
      scale: emergencyScale,
    }) > PDF_CONTENT_HEIGHT
  ) {
    emergencyScale -= 0.02;
  }

  return Math.max(emergencyScale, PDF_EMERGENCY_MIN_SCALE);
}

/**
 * Draws the blocks assigned to one PDF page.
 *
 * @param {Object} options Page drawing options.
 * @return {number} Final Y position.
 */
export function drawPdfPage({ pdf, pageKeys, blockMap, scale }) {
  let y = PDF_MARGIN_TOP;

  pageKeys.forEach((blockKey) => {
    const block = blockMap.get(blockKey);

    if (!block) {
      return;
    }

    y = block.draw({
      pdf,
      y,
      scale,
    });
  });

  return y;
}
