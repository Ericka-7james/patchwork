/*
 * Letter paper uses PDF points:
 *
 * 8.5 × 11 inches
 * 72 points per inch
 */
export const PDF_PAGE_WIDTH = 612;
export const PDF_PAGE_HEIGHT = 792;

export const PDF_MARGIN_LEFT = 42;
export const PDF_MARGIN_RIGHT = 42;
export const PDF_MARGIN_TOP = 38;
export const PDF_MARGIN_BOTTOM = 38;

/*
 * Keep a small buffer between the final rendered line and the visible page
 * edge in Acrobat and browser PDF viewers.
 */
const PDF_BOTTOM_SAFETY = 8;

export const PDF_CONTENT_WIDTH =
  PDF_PAGE_WIDTH - PDF_MARGIN_LEFT - PDF_MARGIN_RIGHT;

export const PDF_PAGE_BOTTOM =
  PDF_PAGE_HEIGHT - PDF_MARGIN_BOTTOM - PDF_BOTTOM_SAFETY;

export const PDF_CONTENT_HEIGHT = PDF_PAGE_BOTTOM - PDF_MARGIN_TOP;

/**
 * Normalizes text before it is measured or rendered into a PDF.
 *
 * @param {*} value Source text.
 * @return {string} Normalized PDF-safe text.
 */
export function normalizePdfText(value) {
  return String(value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\u2011/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Applies font configuration to a jsPDF document.
 *
 * @param {Object} pdf jsPDF document.
 * @param {Object} options Font options.
 * @param {string} options.family Font family.
 * @param {string} options.style Font style.
 * @param {number} options.size Font size in points.
 */
function setPdfFont(
  pdf,
  { family = "times", style = "normal", size = 10.4 } = {}
) {
  pdf.setFont(family, style);

  pdf.setFontSize(size);
}

/**
 * Calculates line height from a font size.
 *
 * @param {number} fontSize Font size.
 * @param {number} multiplier Line-height multiplier.
 * @return {number} Line height in PDF points.
 */
function getLineHeight(fontSize, multiplier = 1.12) {
  return fontSize * multiplier;
}

/**
 * Wraps PDF text to the supplied width.
 *
 * @param {Object} options Text options.
 * @return {string[]} Wrapped text lines.
 */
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

/**
 * Measures wrapped PDF text.
 *
 * @param {Object} options Measurement options.
 * @return {{lines: string[], lineHeight: number, height: number}}
 *     Wrapped text measurements.
 */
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

  const lineHeight = getLineHeight(fontSize, lineHeightMultiplier);

  return {
    lines,
    lineHeight,
    height: lines.length * lineHeight,
  };
}

/**
 * Draws wrapped PDF text.
 *
 * @param {Object} options Drawing options.
 * @return {number} Y position immediately after the rendered text.
 */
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

/**
 * Measures the resume header.
 *
 * @param {Object} options Header options.
 * @return {number} Required vertical space.
 */
export function measurePdfHeader({ pdf, name, contactItems, scale }) {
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

/**
 * Draws the resume header.
 *
 * @param {Object} options Header options.
 * @return {number} Y position after the header.
 */
export function drawPdfHeader({ pdf, name, contactItems, y, scale }) {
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

/**
 * Measures a PDF section heading and separator rule.
 *
 * @param {Object} options Heading options.
 * @param {number} options.scale Current page scale.
 * @return {number} Required vertical space.
 */
export function measurePdfSectionHeading({ scale }) {
  const before = 6 * scale;

  const fontSize = 8.5 * scale;

  const headingHeight = getLineHeight(fontSize, 1);

  const ruleGap = 3 * scale;

  const after = 5 * scale;

  return before + headingHeight + ruleGap + after;
}

/**
 * Draws a PDF section heading and separator rule.
 *
 * @param {Object} options Heading options.
 * @return {number} Y position after the heading.
 */
export function drawPdfSectionHeading({ pdf, text, y, scale }) {
  y += 6 * scale;

  const fontSize = 8.5 * scale;

  setPdfFont(pdf, {
    family: "helvetica",
    style: "bold",
    size: fontSize,
  });

  const baseline = y + fontSize;

  pdf.text(normalizePdfText(text).toUpperCase(), PDF_MARGIN_LEFT, baseline);

  const ruleY = baseline + 3 * scale;

  pdf.setLineWidth(Math.max(0.55 * scale, 0.4));

  pdf.line(PDF_MARGIN_LEFT, ruleY, PDF_PAGE_WIDTH - PDF_MARGIN_RIGHT, ruleY);

  return ruleY + 5 * scale;
}

/**
 * Measures a normal body-text block.
 *
 * @param {Object} options Body options.
 * @return {number} Required vertical space.
 */
export function measurePdfBody({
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

/**
 * Draws a normal body-text block.
 *
 * @param {Object} options Body options.
 * @return {number} Y position after the body text.
 */
export function drawPdfBody({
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
   * drawWrappedText begins from a text baseline. Remove the starting font
   * height so the returned position represents the bottom of the rendered
   * block rather than an additional baseline.
   */
  y -= fontSize;

  return y + after * scale;
}

/**
 * Measures the heading, date, and subtitle portions of a resume entry.
 *
 * @param {Object} options Entry options.
 * @return {Object} Entry measurements.
 */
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

/**
 * Measures a resume entry heading.
 *
 * @param {Object} options Entry options.
 * @return {number} Required vertical space.
 */
export function measurePdfEntryHeading({ pdf, item, scale }) {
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

/**
 * Draws a resume entry heading.
 *
 * @param {Object} options Entry options.
 * @return {number} Y position after the entry heading.
 */
export function drawPdfEntryHeading({ pdf, item, y, scale }) {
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

/**
 * Measures bullet text and indentation.
 *
 * @param {Object} options Bullet options.
 * @return {Object} Bullet measurements.
 */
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

/**
 * Measures a PDF bullet.
 *
 * @param {Object} options Bullet options.
 * @return {number} Required vertical space.
 */
export function measurePdfBullet({ pdf, text, scale }) {
  const measurement = getBulletMeasurements({
    pdf,
    text,
    scale,
  });

  return measurement.textBlock.height + 1.5 * scale;
}

/**
 * Draws a PDF bullet.
 *
 * @param {Object} options Bullet options.
 * @return {number} Y position after the bullet.
 */
export function drawPdfBullet({ pdf, text, y, scale }) {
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

/**
 * Wraps skill values while reserving first-line space for the category label.
 *
 * @param {Object} options Skill options.
 * @return {string[]} Wrapped skill-value lines.
 */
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

/**
 * Measures a skill category and its values.
 *
 * @param {Object} options Skill options.
 * @return {Object} Skill measurements.
 */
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

/**
 * Measures one skill category.
 *
 * @param {Object} options Skill options.
 * @return {number} Required vertical space.
 */
export function measurePdfSkill({ pdf, category, values, scale }) {
  const measurement = getSkillMeasurements({
    pdf,
    category,
    values,
    scale,
  });

  return (
    Math.max(1, measurement.lines.length) * measurement.lineHeight + 1 * scale
  );
}

/**
 * Draws one skill category.
 *
 * @param {Object} options Skill options.
 * @return {number} Y position after the skill category.
 */
export function drawPdfSkill({ pdf, category, values, y, scale }) {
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
