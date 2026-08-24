/** Maximum number of optional resume contact details. */
export const OTHER_MAX_ITEMS = 2;

/** Maximum characters allowed in each optional contact detail. */
export const OTHER_ITEM_MAX_LENGTH = 50;

/**
 * Normalizes a city and state value for resume display.
 *
 * Values ending in a two-letter state abbreviation are formatted as
 * "City, ST". Other values are returned with surrounding and repeated
 * whitespace removed.
 *
 * @param {string} value Location value to normalize.
 * @return {string} Normalized location.
 */
export function normalizeLocation(value) {
  const cleaned = value.trim().replace(/\s+/g, " ");

  if (!cleaned) {
    return "";
  }

  const match = cleaned.match(/^(.+?)(?:\s*,\s*|\s+)([A-Za-z]{2})$/);

  if (!match) {
    return cleaned;
  }

  return `${match[1].trim()}, ${match[2].toUpperCase()}`;
}

/**
 * Normalizes editable optional-contact text.
 *
 * Commas are converted to line breaks, no more than the supported number of
 * items are retained, and each item is limited to the maximum length.
 *
 * @param {string} value Current textarea value.
 * @return {string} Normalized textarea draft.
 */
export function normalizeOtherDraft(value) {
  return value
    .replace(/,/g, "\n")
    .split("\n")
    .slice(0, OTHER_MAX_ITEMS)
    .map((item) => item.slice(0, OTHER_ITEM_MAX_LENGTH))
    .join("\n");
}

/**
 * Converts optional-contact draft text into persisted resume values.
 *
 * @param {string} value Optional-contact textarea value.
 * @return {string[]} Cleaned optional contact values.
 */
export function splitOtherItems(value) {
  return value
    .split(/[\n,]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, OTHER_MAX_ITEMS)
    .map((item) => item.slice(0, OTHER_ITEM_MAX_LENGTH));
}

/**
 * Creates an editable contact draft from persisted contact information.
 *
 * Invalid or missing values are converted into safe empty defaults so all
 * form fields remain controlled.
 *
 * @param {*} contact Persisted contact information.
 * @return {Object} Editable contact draft.
 */
export function createContactDraft(contact) {
  const source =
    contact && typeof contact === "object" && !Array.isArray(contact)
      ? contact
      : {};

  return {
    location: typeof source.location === "string" ? source.location : "",

    email: typeof source.email === "string" ? source.email : "",

    phone: typeof source.phone === "string" ? source.phone : "",

    linkedin: typeof source.linkedin === "string" ? source.linkedin : "",

    github: typeof source.github === "string" ? source.github : "",

    website: typeof source.website === "string" ? source.website : "",

    portfolio: typeof source.portfolio === "string" ? source.portfolio : "",

    other: Array.isArray(source.other)
      ? source.other
          .filter((item) => typeof item === "string")
          .map((item) => item.trim())
          .filter(Boolean)
          .slice(0, OTHER_MAX_ITEMS)
          .map((item) => item.slice(0, OTHER_ITEM_MAX_LENGTH))
          .join("\n")
      : "",
  };
}
