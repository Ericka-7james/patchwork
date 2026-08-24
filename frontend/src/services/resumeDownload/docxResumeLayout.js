import {
  AlignmentType,
  BorderStyle,
  PageBreak,
  Paragraph,
  TabStopType,
  TextRun,
} from "docx";

export const DOCX_PAGE_WIDTH = 12240;

export const DOCX_PAGE_HEIGHT = 15840;

export const DOCX_MARGIN_TOP = 792;

export const DOCX_MARGIN_BOTTOM = 792;

export const DOCX_MARGIN_LEFT = 835;

export const DOCX_MARGIN_RIGHT = 835;

const DOCX_RIGHT_TAB = 10500;

/**
 * Creates a styled DOCX section heading.
 *
 * @param {string} text Heading text.
 * @return {Paragraph} DOCX paragraph.
 */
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

/**
 * Creates a normal DOCX body paragraph.
 *
 * @param {string} text Paragraph text.
 * @param {Object} options Paragraph styling options.
 * @return {Paragraph} DOCX paragraph.
 */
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

/**
 * Creates a DOCX entry heading with an optional right-aligned date.
 *
 * @param {Object} item Entry heading data.
 * @return {Paragraph} DOCX paragraph.
 */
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

/**
 * Creates a resume bullet paragraph.
 *
 * @param {string} text Bullet text.
 * @return {Paragraph} DOCX paragraph.
 */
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

/**
 * Creates DOCX header paragraphs.
 *
 * @param {Object} options Header data.
 * @return {Paragraph[]} Header paragraphs.
 */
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

/**
 * Creates a DOCX block map matching the browser resume block keys.
 *
 * @param {Object} exportData Resume export data.
 * @return {Map<string, Paragraph[]>} DOCX block map.
 */
export function createDocxBlockMap(exportData) {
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

/**
 * Converts resume page keys into ordered DOCX paragraphs and explicit page
 * breaks.
 *
 * @param {Object} exportData Resume export data.
 * @return {Paragraph[]} DOCX document children.
 */
export function createDocxChildren(exportData) {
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
