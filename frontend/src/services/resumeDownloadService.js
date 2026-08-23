import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  PageBreak,
  Paragraph,
  TabStopType,
  TextRun,
} from "docx";

import { jsPDF } from "jspdf";

/* -------------------------------------------------------------------------- */
/* Shared                                                                     */
/* -------------------------------------------------------------------------- */

function sanitizeFilename(value) {
  const cleaned = String(value || "Resume")
    .trim()
    .replace(/[<>:"/\\|?*]+/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return cleaned || "Resume";
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  link.style.display = "none";

  document.body.appendChild(link);

  link.click();

  link.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export function createResumeFilename(name) {
  return `${sanitizeFilename(name)}-Resume`;
}

/* -------------------------------------------------------------------------- */
/* PDF                                                                        */
/* -------------------------------------------------------------------------- */

/*
 * Letter paper:
 *
 * 8.5 × 11 inches
 * 72 PDF points per inch
 */
const PDF_PAGE_WIDTH = 612;
const PDF_PAGE_HEIGHT = 792;

const PDF_MARGIN_LEFT = 42;
const PDF_MARGIN_RIGHT = 42;
const PDF_MARGIN_TOP = 38;
const PDF_MARGIN_BOTTOM = 38;

/*
 * A little extra protection at the bottom keeps Acrobat/browser viewers from
 * visually touching the final line to the page edge.
 */
const PDF_BOTTOM_SAFETY = 8;

const PDF_CONTENT_WIDTH = PDF_PAGE_WIDTH - PDF_MARGIN_LEFT - PDF_MARGIN_RIGHT;

const PDF_PAGE_BOTTOM = PDF_PAGE_HEIGHT - PDF_MARGIN_BOTTOM - PDF_BOTTOM_SAFETY;

const PDF_CONTENT_HEIGHT = PDF_PAGE_BOTTOM - PDF_MARGIN_TOP;

/*
 * This is only a last-resort scale floor.
 *
 * Normally a two-page PatchWork resume should stay well above this because the
 * browser layout already fitted the content into two pages.
 */
const PDF_MIN_SCALE = 0.7;

function normalizePdfText(value) {
  return String(value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\u2011/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function setPdfFont(
  pdf,
  { family = "times", style = "normal", size = 10.4 } = {}
) {
  pdf.setFont(family, style);

  pdf.setFontSize(size);
}

function getLineHeight(fontSize, multiplier = 1.12) {
  return fontSize * multiplier;
}

function splitText({
  pdf,
  text,
  width,
  fontSize,
  family = "times",
  style = "normal",
}) {
  const normalized = normalizePdfText(text);

  if (!normalized) {
    return [];
  }

  setPdfFont(pdf, {
    family,
    style,
    size: fontSize,
  });

  return pdf.splitTextToSize(normalized, Math.max(width, 1));
}

function measureWrappedText({
  pdf,
  text,
  width,
  fontSize,
  family = "times",
  style = "normal",
  lineHeightMultiplier = 1.12,
}) {
  const lines = splitText({
    pdf,
    text,
    width,
    fontSize,
    family,
    style,
  });

  return {
    lines,

    lineHeight: getLineHeight(fontSize, lineHeightMultiplier),

    height: lines.length * getLineHeight(fontSize, lineHeightMultiplier),
  };
}

function drawWrappedText({
  pdf,
  text,
  x,
  y,
  width,
  fontSize,
  family = "times",
  style = "normal",
  lineHeightMultiplier = 1.12,
  align = "left",
}) {
  const { lines, lineHeight } = measureWrappedText({
    pdf,
    text,
    width,
    fontSize,
    family,
    style,
    lineHeightMultiplier,
  });

  setPdfFont(pdf, {
    family,
    style,
    size: fontSize,
  });

  lines.forEach((line, index) => {
    pdf.text(line, x, y + index * lineHeight, {
      align,
    });
  });

  return y + lines.length * lineHeight;
}

/* -------------------------------------------------------------------------- */
/* PDF header                                                                 */
/* -------------------------------------------------------------------------- */

function measurePdfHeader({ pdf, name, contactItems, scale }) {
  let height = 0;

  if (name) {
    const fontSize = 17 * scale;

    height += getLineHeight(fontSize, 1.02);
  }

  if (contactItems.length > 0) {
    const fontSize = 8.1 * scale;

    const contact = contactItems.join(" • ");

    const result = measureWrappedText({
      pdf,

      text: contact,

      width: PDF_CONTENT_WIDTH,

      fontSize,

      family: "helvetica",

      lineHeightMultiplier: 1.2,
    });

    height += 4 * scale;

    height += result.height;
  }

  height += 5 * scale;

  return height;
}

function drawPdfHeader({ pdf, name, contactItems, y, scale }) {
  if (name) {
    const fontSize = 17 * scale;

    const lineHeight = getLineHeight(fontSize, 1.02);

    setPdfFont(pdf, {
      family: "times",
      style: "bold",
      size: fontSize,
    });

    pdf.text(normalizePdfText(name), PDF_PAGE_WIDTH / 2, y + fontSize, {
      align: "center",
    });

    y += lineHeight;
  }

  if (contactItems.length > 0) {
    y += 4 * scale;

    const fontSize = 8.1 * scale;

    const contact = contactItems.join(" • ");

    const { lines, lineHeight } = measureWrappedText({
      pdf,

      text: contact,

      width: PDF_CONTENT_WIDTH,

      fontSize,

      family: "helvetica",

      lineHeightMultiplier: 1.2,
    });

    setPdfFont(pdf, {
      family: "helvetica",

      style: "normal",

      size: fontSize,
    });

    lines.forEach((line, index) => {
      pdf.text(line, PDF_PAGE_WIDTH / 2, y + fontSize + index * lineHeight, {
        align: "center",
      });
    });

    y += lines.length * lineHeight;
  }

  return y + 5 * scale;
}

/* -------------------------------------------------------------------------- */
/* PDF section heading                                                        */
/* -------------------------------------------------------------------------- */

function measurePdfSectionHeading({ scale }) {
  /*
   * This intentionally includes:
   *
   * spacing before
   * heading line
   * space before rule
   * rule
   * space after rule
   *
   * The old renderer didn't reserve enough vertical room here, which is why
   * the lines were chewing through section text.
   */
  const before = 6 * scale;

  const fontSize = 8.5 * scale;

  const headingHeight = getLineHeight(fontSize, 1);

  const ruleGap = 3 * scale;

  const after = 5 * scale;

  return before + headingHeight + ruleGap + after;
}

function drawPdfSectionHeading({ pdf, text, y, scale }) {
  y += 6 * scale;

  const fontSize = 8.5 * scale;

  setPdfFont(pdf, {
    family: "helvetica",

    style: "bold",

    size: fontSize,
  });

  /*
   * jsPDF y is a text baseline.
   */
  const baseline = y + fontSize;

  pdf.text(normalizePdfText(text).toUpperCase(), PDF_MARGIN_LEFT, baseline);

  const ruleY = baseline + 3 * scale;

  pdf.setLineWidth(Math.max(0.55 * scale, 0.4));

  pdf.line(PDF_MARGIN_LEFT, ruleY, PDF_PAGE_WIDTH - PDF_MARGIN_RIGHT, ruleY);

  return ruleY + 5 * scale;
}

/* -------------------------------------------------------------------------- */
/* PDF normal body text                                                       */
/* -------------------------------------------------------------------------- */

function measurePdfBody({
  pdf,
  text,
  scale,
  size = 10.3,
  family = "times",
  style = "normal",
  before = 0,
  after = 2,
  lineHeightMultiplier = 1.13,
}) {
  const fontSize = size * scale;

  const result = measureWrappedText({
    pdf,

    text,

    width: PDF_CONTENT_WIDTH,

    fontSize,

    family,

    style,

    lineHeightMultiplier,
  });

  return before * scale + result.height + after * scale;
}

function drawPdfBody({
  pdf,
  text,
  y,
  scale,
  size = 10.3,
  family = "times",
  style = "normal",
  before = 0,
  after = 2,
  lineHeightMultiplier = 1.13,
}) {
  y += before * scale;

  const fontSize = size * scale;

  y = drawWrappedText({
    pdf,

    text,

    x: PDF_MARGIN_LEFT,

    y: y + fontSize,

    width: PDF_CONTENT_WIDTH,

    fontSize,

    family,

    style,

    lineHeightMultiplier,
  });

  /*
   * drawWrappedText starts from a text baseline. Compensate so returned y is
   * the bottom of the text block rather than one extra baseline below it.
   */
  y -= fontSize;

  return y + after * scale;
}

/* -------------------------------------------------------------------------- */
/* PDF entry headings                                                         */
/* -------------------------------------------------------------------------- */

function getEntryMeasurements({ pdf, item, scale }) {
  const headingSize = 10.3 * scale;

  const dateSize = 9.2 * scale;

  const dateWidth = item.dates
    ? Math.min(125 * scale, PDF_CONTENT_WIDTH * 0.3)
    : 0;

  const gap = item.dates ? 12 * scale : 0;

  const headingWidth = PDF_CONTENT_WIDTH - dateWidth - gap;

  const heading = measureWrappedText({
    pdf,

    text: item.heading,

    width: headingWidth,

    fontSize: headingSize,

    style: "bold",

    lineHeightMultiplier: 1.08,
  });

  const dates = measureWrappedText({
    pdf,

    text: item.dates,

    width: dateWidth || PDF_CONTENT_WIDTH,

    fontSize: dateSize,

    lineHeightMultiplier: 1.08,
  });

  return {
    headingSize,
    dateSize,
    dateWidth,
    gap,
    headingWidth,
    heading,
    dates,
  };
}

function measurePdfEntryHeading({ pdf, item, scale }) {
  const measurement = getEntryMeasurements({
    pdf,
    item,
    scale,
  });

  let height = 4 * scale;

  height += Math.max(measurement.heading.height, measurement.dates.height);

  if (item.subtitle) {
    height += measurePdfBody({
      pdf,

      text: item.subtitle,

      scale,

      size: 9.5,

      style: "italic",

      before: 1,

      after: 0,

      lineHeightMultiplier: 1.08,
    });
  }

  height += 2 * scale;

  return height;
}

function drawPdfEntryHeading({ pdf, item, y, scale }) {
  y += 4 * scale;

  const measurement = getEntryMeasurements({
    pdf,
    item,
    scale,
  });

  const headingBaseline = y + measurement.headingSize;

  setPdfFont(pdf, {
    family: "times",

    style: "bold",

    size: measurement.headingSize,
  });

  measurement.heading.lines.forEach((line, index) => {
    pdf.text(
      line,
      PDF_MARGIN_LEFT,
      headingBaseline + index * measurement.heading.lineHeight
    );
  });

  if (measurement.dates.lines.length > 0) {
    setPdfFont(pdf, {
      family: "times",

      style: "normal",

      size: measurement.dateSize,
    });

    const dateX = PDF_PAGE_WIDTH - PDF_MARGIN_RIGHT;

    measurement.dates.lines.forEach((line, index) => {
      pdf.text(
        line,
        dateX,
        y + measurement.dateSize + index * measurement.dates.lineHeight,
        {
          align: "right",
        }
      );
    });
  }

  y += Math.max(measurement.heading.height, measurement.dates.height);

  if (item.subtitle) {
    y = drawPdfBody({
      pdf,

      text: item.subtitle,

      y,

      scale,

      size: 9.5,

      style: "italic",

      before: 1,

      after: 0,

      lineHeightMultiplier: 1.08,
    });
  }

  return y + 2 * scale;
}

/* -------------------------------------------------------------------------- */
/* PDF bullets                                                                */
/* -------------------------------------------------------------------------- */

function getBulletMeasurements({ pdf, text, scale }) {
  const fontSize = 10.1 * scale;

  const indent = 14 * scale;

  const textWidth = PDF_CONTENT_WIDTH - indent;

  const textBlock = measureWrappedText({
    pdf,

    text,

    width: textWidth,

    fontSize,

    family: "times",

    style: "normal",

    lineHeightMultiplier: 1.11,
  });

  return {
    fontSize,
    indent,
    textWidth,
    textBlock,
  };
}

function measurePdfBullet({ pdf, text, scale }) {
  const measurement = getBulletMeasurements({
    pdf,
    text,
    scale,
  });

  return measurement.textBlock.height + 1.5 * scale;
}

function drawPdfBullet({ pdf, text, y, scale }) {
  const measurement = getBulletMeasurements({
    pdf,
    text,
    scale,
  });

  const baseline = y + measurement.fontSize;

  setPdfFont(pdf, {
    family: "times",

    style: "normal",

    size: measurement.fontSize,
  });

  pdf.text("•", PDF_MARGIN_LEFT + 3 * scale, baseline);

  measurement.textBlock.lines.forEach((line, index) => {
    pdf.text(
      line,
      PDF_MARGIN_LEFT + measurement.indent,
      baseline + index * measurement.textBlock.lineHeight
    );
  });

  return y + measurement.textBlock.height + 1.5 * scale;
}

/* -------------------------------------------------------------------------- */
/* PDF skills                                                                 */
/* -------------------------------------------------------------------------- */

function wrapSkillValues({ pdf, values, firstWidth, fullWidth, fontSize }) {
  const words = normalizePdfText(values.join(", ")).split(" ").filter(Boolean);

  const lines = [];

  let currentLine = "";

  let maxWidth = firstWidth;

  setPdfFont(pdf, {
    family: "times",

    style: "normal",

    size: fontSize,
  });

  words.forEach((word) => {
    const candidate = currentLine ? `${currentLine} ${word}` : word;

    if (pdf.getTextWidth(candidate) <= maxWidth) {
      currentLine = candidate;

      return;
    }

    if (currentLine) {
      lines.push(currentLine);

      maxWidth = fullWidth;

      currentLine = word;

      return;
    }

    lines.push(word);

    maxWidth = fullWidth;
  });

  if (currentLine) {
    lines.push(currentLine);
  }

  return lines;
}

function getSkillMeasurements({ pdf, category, values, scale }) {
  const fontSize = 10.1 * scale;

  const lineHeight = getLineHeight(fontSize, 1.11);

  const label = `${category}:`;

  setPdfFont(pdf, {
    family: "times",

    style: "bold",

    size: fontSize,
  });

  const labelWidth = pdf.getTextWidth(label);

  const gap = 4 * scale;

  const firstWidth = Math.max(80, PDF_CONTENT_WIDTH - labelWidth - gap);

  const lines = wrapSkillValues({
    pdf,

    values,

    firstWidth,

    fullWidth: PDF_CONTENT_WIDTH,

    fontSize,
  });

  return {
    fontSize,
    lineHeight,
    label,
    labelWidth,
    gap,
    lines,
  };
}

function measurePdfSkill({ pdf, category, values, scale }) {
  const measurement = getSkillMeasurements({
    pdf,
    category,
    values,
    scale,
  });

  /*
   * Even an empty value list still occupies the category line.
   */
  return (
    Math.max(1, measurement.lines.length) * measurement.lineHeight + 1 * scale
  );
}

function drawPdfSkill({ pdf, category, values, y, scale }) {
  const measurement = getSkillMeasurements({
    pdf,
    category,
    values,
    scale,
  });

  const baseline = y + measurement.fontSize;

  setPdfFont(pdf, {
    family: "times",

    style: "bold",

    size: measurement.fontSize,
  });

  pdf.text(measurement.label, PDF_MARGIN_LEFT, baseline);

  if (measurement.lines.length > 0) {
    setPdfFont(pdf, {
      family: "times",

      style: "normal",

      size: measurement.fontSize,
    });

    pdf.text(
      measurement.lines[0],
      PDF_MARGIN_LEFT + measurement.labelWidth + measurement.gap,
      baseline
    );

    measurement.lines.slice(1).forEach((line, index) => {
      pdf.text(
        line,
        PDF_MARGIN_LEFT,
        baseline + (index + 1) * measurement.lineHeight
      );
    });
  }

  return (
    y +
    Math.max(1, measurement.lines.length) * measurement.lineHeight +
    1 * scale
  );
}

/* -------------------------------------------------------------------------- */
/* PDF block map                                                              */
/* -------------------------------------------------------------------------- */

function createPdfBlockMap(exportData) {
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

/* -------------------------------------------------------------------------- */
/* PDF page fitting                                                           */
/* -------------------------------------------------------------------------- */

function measurePdfPage({ pdf, pageKeys, blockMap, scale }) {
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

function getPdfPageScale({ pdf, pageKeys, blockMap }) {
  const normalHeight = measurePdfPage({
    pdf,
    pageKeys,
    blockMap,
    scale: 1,
  });

  if (normalHeight <= PDF_CONTENT_HEIGHT) {
    return 1;
  }

  /*
   * Binary search because shrinking the font also changes wrapping, so simple
   * proportional scaling is not reliable.
   */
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

  /*
   * If even the normal binary-search floor is too tall, continue lower instead
   * of cutting the page. Clipping is worse than a slightly smaller page.
   */
  const bestHeight = measurePdfPage({
    pdf,
    pageKeys,
    blockMap,
    scale: best,
  });

  if (bestHeight <= PDF_CONTENT_HEIGHT) {
    return best;
  }

  let emergencyScale = PDF_MIN_SCALE;

  while (
    emergencyScale > 0.55 &&
    measurePdfPage({
      pdf,
      pageKeys,
      blockMap,
      scale: emergencyScale,
    }) > PDF_CONTENT_HEIGHT
  ) {
    emergencyScale -= 0.02;
  }

  return Math.max(emergencyScale, 0.55);
}

function drawPdfPage({ pdf, pageKeys, blockMap, scale }) {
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

export async function downloadResumeAsPdf({ exportData, filename = "Resume" }) {
  if (
    !exportData ||
    !Array.isArray(exportData.pageKeys) ||
    exportData.pageKeys.length === 0
  ) {
    throw new Error("The resume layout is not ready yet.");
  }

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

/* -------------------------------------------------------------------------- */
/* DOCX                                                                       */
/* -------------------------------------------------------------------------- */

const DOCX_PAGE_WIDTH = 12240;
const DOCX_PAGE_HEIGHT = 15840;

const DOCX_MARGIN_TOP = 792;
const DOCX_MARGIN_BOTTOM = 792;
const DOCX_MARGIN_LEFT = 835;
const DOCX_MARGIN_RIGHT = 835;

const DOCX_RIGHT_TAB = 10500;

function createSectionHeading(text) {
  return new Paragraph({
    keepNext: true,

    spacing: {
      before: 120,

      after: 35,
    },

    border: {
      bottom: {
        color: "111111",

        size: 6,

        style: BorderStyle.SINGLE,
      },
    },

    children: [
      new TextRun({
        text: String(text || "").toUpperCase(),

        bold: true,

        font: "Arial",

        size: 17,
      }),
    ],
  });
}

function createBodyParagraph(text, options = {}) {
  return new Paragraph({
    keepLines: true,

    spacing: {
      before: options.before ?? 0,

      after: options.after ?? 20,

      line: options.line ?? 240,
    },

    children: [
      new TextRun({
        text: String(text || ""),

        font: "Times New Roman",

        size: options.size ?? 21,

        bold: options.bold ?? false,

        italics: options.italics ?? false,
      }),
    ],
  });
}

function createEntryHeading({ heading, dates }) {
  const children = [];

  if (heading) {
    children.push(
      new TextRun({
        text: heading,

        font: "Times New Roman",

        size: 21,

        bold: true,
      })
    );
  }

  if (dates) {
    children.push(
      new TextRun({
        text: `\t${dates}`,

        font: "Times New Roman",

        size: 19,
      })
    );
  }

  return new Paragraph({
    keepNext: true,

    keepLines: true,

    tabStops: [
      {
        type: TabStopType.RIGHT,

        position: DOCX_RIGHT_TAB,
      },
    ],

    spacing: {
      before: 70,

      after: 10,

      line: 235,
    },

    children,
  });
}

function createBullet(text) {
  return new Paragraph({
    keepLines: true,

    bullet: {
      level: 0,
    },

    spacing: {
      before: 0,

      after: 10,

      line: 235,
    },

    children: [
      new TextRun({
        text,

        font: "Times New Roman",

        size: 21,
      }),
    ],
  });
}

function createHeaderBlocks({ name, contactItems }) {
  const paragraphs = [];

  if (name) {
    paragraphs.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,

        spacing: {
          after: contactItems.length > 0 ? 40 : 80,
        },

        children: [
          new TextRun({
            text: name,

            bold: true,

            font: "Times New Roman",

            size: 34,
          }),
        ],
      })
    );
  }

  if (contactItems.length > 0) {
    paragraphs.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,

        spacing: {
          after: 55,

          line: 205,
        },

        children: [
          new TextRun({
            text: contactItems.join(" • "),

            font: "Arial",

            size: 16,
          }),
        ],
      })
    );
  }

  return paragraphs;
}

function createDocxBlockMap(exportData) {
  const map = new Map();

  const {
    sections,
    name,
    contactItems,
    summary,
    education,
    experience,
    projects,
    skills,
    certifications,
  } = exportData;

  map.set(
    "header",
    createHeaderBlocks({
      name,
      contactItems,
    })
  );

  if (summary) {
    map.set("summary", [
      createSectionHeading(sections.summary),

      createBodyParagraph(summary),
    ]);
  }

  if (education.length > 0) {
    map.set("education-heading", [createSectionHeading(sections.education)]);

    education.forEach((item, index) => {
      map.set(`education-${index}`, [createBodyParagraph(item.text)]);
    });
  }

  if (experience.length > 0) {
    map.set("experience-heading", [createSectionHeading(sections.experience)]);

    experience.forEach((item, index) => {
      const headingParagraphs = [
        createEntryHeading({
          heading: item.heading,

          dates: item.dates,
        }),
      ];

      if (item.subtitle) {
        headingParagraphs.push(
          createBodyParagraph(item.subtitle, {
            italics: true,

            size: 20,

            after: 10,
          })
        );
      }

      map.set(`experience-${index}-heading`, headingParagraphs);

      item.bullets.forEach((bullet, bulletIndex) => {
        map.set(`experience-${index}-bullet-${bulletIndex}`, [
          createBullet(bullet),
        ]);
      });
    });
  }

  if (projects.length > 0) {
    map.set("projects-heading", [createSectionHeading(sections.projects)]);

    projects.forEach((item, index) => {
      const headingParagraphs = [
        createEntryHeading({
          heading: item.heading,

          dates: item.dates,
        }),
      ];

      if (item.description) {
        headingParagraphs.push(
          createBodyParagraph(item.description, {
            italics: true,

            size: 20,

            after: 10,
          })
        );
      }

      map.set(`project-${index}-heading`, headingParagraphs);

      item.bullets.forEach((bullet, bulletIndex) => {
        map.set(`project-${index}-bullet-${bulletIndex}`, [
          createBullet(bullet),
        ]);
      });
    });
  }

  if (skills.length > 0) {
    map.set("skills-heading", [createSectionHeading(sections.skills)]);

    skills.forEach(([category, values], index) => {
      map.set(`skills-${index}`, [
        new Paragraph({
          keepLines: true,

          spacing: {
            after: 15,

            line: 235,
          },

          children: [
            new TextRun({
              text: `${category}: `,

              bold: true,

              font: "Times New Roman",

              size: 21,
            }),

            new TextRun({
              text: values.join(", "),

              font: "Times New Roman",

              size: 21,
            }),
          ],
        }),
      ]);
    });
  }

  if (certifications.length > 0) {
    map.set("certifications-heading", [
      createSectionHeading(sections.certifications),
    ]);

    certifications.forEach((certification, index) => {
      map.set(`certification-${index}`, [createBullet(certification)]);
    });
  }

  return map;
}

function createDocxChildren(exportData) {
  const blockMap = createDocxBlockMap(exportData);

  const children = [];

  exportData.pageKeys.forEach((pageKeys, pageIndex) => {
    if (pageIndex > 0) {
      children.push(
        new Paragraph({
          children: [new PageBreak()],
        })
      );
    }

    pageKeys.forEach((blockKey) => {
      const paragraphs = blockMap.get(blockKey);

      if (!paragraphs) {
        return;
      }

      children.push(...paragraphs);
    });
  });

  return children;
}

export async function downloadResumeAsDocx({
  exportData,
  filename = "Resume",
}) {
  if (
    !exportData ||
    !Array.isArray(exportData.pageKeys) ||
    exportData.pageKeys.length === 0
  ) {
    throw new Error("The resume layout is not ready yet.");
  }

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
