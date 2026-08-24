/** Shared immutable empty object used for safe default values. */
export const EMPTY_OBJECT = Object.freeze({});

/** Shared immutable empty array used for safe default values. */
export const EMPTY_ARRAY = Object.freeze([]);

/**
 * Matches abbreviated and full English month names.
 *
 * Used as a building block for detecting resume date ranges that appear at the
 * end of headings.
 */
const MONTH_PATTERN =
  "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|" +
  "May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|" +
  "Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";

/** Matches a four-digit year with an optional month prefix. */
const DATE_VALUE_PATTERN = `(?:${MONTH_PATTERN}\\s+)?\\d{4}`;

/**
 * Matches a trailing resume date range.
 *
 * Supported separators include hyphens, en dashes, em dashes, and "to".
 * The ending value may also be "Present" or "Current".
 */
const DATE_RANGE_PATTERN = new RegExp(
  `\\s+(${DATE_VALUE_PATTERN}\\s*(?:–|-|—|to)\\s*` +
    `(?:Present|Current|${DATE_VALUE_PATTERN}))\\s*$`,
  "i"
);

/**
 * Checks whether a value contains usable text.
 *
 * @param {*} value Value to inspect.
 * @return {boolean} Whether the value is a non-empty string.
 */
export function hasText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Converts a possible text value into a trimmed string.
 *
 * @param {*} value Value to clean.
 * @return {string} Trimmed text or an empty string.
 */
export function cleanText(value) {
  return hasText(value) ? value.trim() : "";
}

/**
 * Removes invalid entries from a text array and trims the remaining values.
 *
 * @param {*} values Possible array of text values.
 * @return {string[]} Cleaned text values.
 */
export function cleanTextArray(values) {
  if (!Array.isArray(values)) {
    return [];
  }

  return values.filter(hasText).map((value) => value.trim());
}

/**
 * Separates a trailing date range from a resume heading.
 *
 * For example, "PatchWork — Engineer Jul 2026 – Present" becomes a heading of
 * "PatchWork — Engineer" and dates of "Jul 2026 – Present".
 *
 * @param {*} value Heading value to parse.
 * @return {{heading: string, dates: string}} Parsed heading and date range.
 */
export function splitHeadingDates(value) {
  const heading = cleanText(value);

  if (!heading) {
    return {
      heading: "",
      dates: "",
    };
  }

  const match = heading.match(DATE_RANGE_PATTERN);

  if (!match) {
    return {
      heading,
      dates: "",
    };
  }

  return {
    heading: heading.slice(0, match.index).trim(),
    dates: match[1].trim(),
  };
}

/**
 * Builds the ordered contact values displayed in the resume header.
 *
 * Empty or unsupported values are ignored. Additional contact values supplied
 * through `other` are appended after the standard fields.
 *
 * @param {*} contact Candidate contact data.
 * @return {string[]} Formatted contact values in display order.
 */
export function getContactItems(contact) {
  if (!contact || typeof contact !== "object" || Array.isArray(contact)) {
    return [];
  }

  return [
    contact.location,
    contact.email,
    contact.phone,
    contact.linkedin,
    contact.github,
    contact.website,
    contact.portfolio,
    ...(Array.isArray(contact.other) ? contact.other : []),
  ]
    .filter(hasText)
    .map((item) => item.trim());
}

/**
 * Converts supported education data into the Harvard resume format.
 *
 * String entries are preserved as text. Object entries support several common
 * field names so both current and legacy parsed resume structures can be used.
 *
 * @param {*} education Raw education data.
 * @return {Array<{text: string}>} Normalized education entries.
 */
export function normalizeEducation(education) {
  if (!Array.isArray(education)) {
    return [];
  }

  return education
    .map((item) => {
      if (hasText(item)) {
        return {
          text: item.trim(),
        };
      }

      if (!item || typeof item !== "object") {
        return null;
      }

      const text =
        cleanText(item.heading) ||
        cleanText(item.name) ||
        cleanText(item.school) ||
        cleanText(item.institution) ||
        cleanText(item.degree);

      return text ? { text } : null;
    })
    .filter(Boolean);
}

/**
 * Converts supported experience data into the Harvard resume format.
 *
 * Supports heading-based entries as well as legacy company, employer, role,
 * title, position, date, duration, bullets, and details fields.
 *
 * @param {*} experience Raw experience data.
 * @return {Array<Object>} Normalized experience entries.
 */
export function normalizeExperience(experience) {
  if (!Array.isArray(experience)) {
    return [];
  }

  return experience
    .filter(Boolean)
    .map((item) => {
      if (typeof item === "string") {
        const parsed = splitHeadingDates(item);

        if (!parsed.heading) {
          return null;
        }

        return {
          heading: parsed.heading,
          subtitle: "",
          dates: parsed.dates,
          bullets: [],
          hidden: false,
        };
      }

      const explicitHeading = cleanText(item.heading);

      const company =
        cleanText(item.company) ||
        cleanText(item.employer) ||
        cleanText(item.organization);

      const role =
        cleanText(item.role) ||
        cleanText(item.title) ||
        cleanText(item.position);

      const explicitDates =
        cleanText(item.dates) ||
        cleanText(item.date) ||
        cleanText(item.duration);

      const parsedHeading = splitHeadingDates(explicitHeading);

      const heading =
        parsedHeading.heading || [company, role].filter(Boolean).join(" — ");

      const dates = explicitDates || parsedHeading.dates;

      const directBullets = cleanTextArray(item.bullets);

      const bullets =
        directBullets.length > 0 ? directBullets : cleanTextArray(item.details);

      if (!heading && !dates && bullets.length === 0) {
        return null;
      }

      return {
        heading,
        subtitle: "",
        dates,
        bullets,
        hidden: item.hidden === true,
      };
    })
    .filter(Boolean);
}

/**
 * Converts supported project data into the Harvard resume format.
 *
 * Project objects may use current or legacy heading, description, date, and
 * bullet field names. Projects without an explicit name receive a generated
 * fallback heading.
 *
 * @param {*} projects Raw project data.
 * @return {Array<Object>} Normalized project entries.
 */
export function normalizeProjects(projects) {
  if (!Array.isArray(projects)) {
    return [];
  }

  return projects
    .filter(Boolean)
    .map((item, index) => {
      if (typeof item === "string") {
        const parsed = splitHeadingDates(item);

        if (!parsed.heading) {
          return null;
        }

        return {
          heading: parsed.heading,
          description: "",
          dates: parsed.dates,
          bullets: [],
        };
      }

      const rawHeading =
        cleanText(item.name) ||
        cleanText(item.title) ||
        cleanText(item.heading) ||
        cleanText(item.project_name) ||
        cleanText(item.projectName) ||
        `Project ${index + 1}`;

      const parsedHeading = splitHeadingDates(rawHeading);

      const description =
        cleanText(item.description) ||
        cleanText(item.summary) ||
        cleanText(item.subtitle);

      const dates =
        cleanText(item.dates) ||
        cleanText(item.date) ||
        cleanText(item.duration) ||
        parsedHeading.dates;

      const directBullets = cleanTextArray(item.bullets);

      const bullets =
        directBullets.length > 0 ? directBullets : cleanTextArray(item.details);

      return {
        heading: parsedHeading.heading,
        description,
        dates,
        bullets,
      };
    })
    .filter(Boolean);
}

/**
 * Converts a skills object into ordered category and value pairs.
 *
 * Empty categories, non-array values, and categories without usable skill
 * values are ignored.
 *
 * @param {*} skills Raw skills object.
 * @return {Array<[string, string[]]>} Normalized skill entries.
 */
export function normalizeSkillEntries(skills) {
  if (!skills || typeof skills !== "object" || Array.isArray(skills)) {
    return [];
  }

  return Object.entries(skills)
    .map(([category, values]) => {
      if (!hasText(category) || !Array.isArray(values)) {
        return null;
      }

      const cleanValues = cleanTextArray(values);

      if (cleanValues.length === 0) {
        return null;
      }

      return [category.trim(), cleanValues];
    })
    .filter(Boolean);
}
