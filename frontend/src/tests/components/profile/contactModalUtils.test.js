import { describe, expect, it } from "vitest";

import {
  createContactDraft,
  normalizeLocation,
  normalizeOtherDraft,
  OTHER_ITEM_MAX_LENGTH,
  OTHER_MAX_ITEMS,
  splitOtherItems,
} from "../../../components/profile/contactModalUtils";

describe("contactModalUtils", () => {
  describe("normalizeLocation", () => {
    it("formats city and state values", () => {
      expect(normalizeLocation("  Huntsville AL  ")).toBe("Huntsville, AL");

      expect(normalizeLocation("Atlanta, ga")).toBe("Atlanta, GA");
    });

    it("normalizes repeated whitespace", () => {
      expect(normalizeLocation("  New   York   NY  ")).toBe("New York, NY");
    });

    it("preserves text without a state abbreviation", () => {
      expect(normalizeLocation("  Atlanta  ")).toBe("Atlanta");
    });

    it("returns an empty string for blank text", () => {
      expect(normalizeLocation("   ")).toBe("");
    });
  });

  describe("normalizeOtherDraft", () => {
    it("converts commas into line breaks", () => {
      expect(normalizeOtherDraft("U.S. Citizen,Clearance eligible")).toBe(
        "U.S. Citizen\nClearance eligible"
      );
    });

    it("limits the draft to the configured number of items", () => {
      expect(normalizeOtherDraft("First\nSecond\nThird")).toBe("First\nSecond");

      expect(OTHER_MAX_ITEMS).toBe(2);
    });

    it("limits each item to the maximum length", () => {
      expect(normalizeOtherDraft("a".repeat(60))).toHaveLength(
        OTHER_ITEM_MAX_LENGTH
      );
    });
  });

  describe("splitOtherItems", () => {
    it("trims and removes empty items", () => {
      expect(
        splitOtherItems("  U.S. Citizen  \n\n Clearance eligible ")
      ).toEqual(["U.S. Citizen", "Clearance eligible"]);
    });

    it("supports comma-separated values", () => {
      expect(splitOtherItems("U.S. Citizen,Clearance eligible")).toEqual([
        "U.S. Citizen",
        "Clearance eligible",
      ]);
    });

    it("supports mixed line and comma separators", () => {
      expect(splitOtherItems("First,\nSecond")).toEqual(["First", "Second"]);
    });

    it("limits persisted values to the configured number of items", () => {
      expect(splitOtherItems("First\nSecond\nThird")).toEqual([
        "First",
        "Second",
      ]);
    });

    it("limits persisted items to the maximum length", () => {
      expect(splitOtherItems("a".repeat(60))[0]).toHaveLength(
        OTHER_ITEM_MAX_LENGTH
      );
    });
  });

  describe("createContactDraft", () => {
    it("creates controlled values from contact data", () => {
      expect(
        createContactDraft({
          location: "Atlanta, GA",

          email: "resume@example.com",

          phone: "4045551111",

          linkedin: "linkedin.com/in/patchuser",

          github: "github.com/patchuser",

          website: "patchwork.dev",

          portfolio: "portfolio.patchwork.dev",

          other: ["U.S. Citizen", "Clearance eligible"],
        })
      ).toEqual({
        location: "Atlanta, GA",

        email: "resume@example.com",

        phone: "4045551111",

        linkedin: "linkedin.com/in/patchuser",

        github: "github.com/patchuser",

        website: "patchwork.dev",

        portfolio: "portfolio.patchwork.dev",

        other: "U.S. Citizen\nClearance eligible",
      });
    });

    it("creates empty defaults from missing contact data", () => {
      expect(createContactDraft(null)).toEqual({
        location: "",
        email: "",
        phone: "",
        linkedin: "",
        github: "",
        website: "",
        portfolio: "",
        other: "",
      });
    });

    it("creates empty defaults from an invalid contact value", () => {
      expect(createContactDraft([])).toEqual({
        location: "",
        email: "",
        phone: "",
        linkedin: "",
        github: "",
        website: "",
        portfolio: "",
        other: "",
      });
    });

    it("ignores invalid optional contact values", () => {
      expect(
        createContactDraft({
          other: ["Valid", null, 123, ""],
        }).other
      ).toBe("Valid");
    });

    it("trims and limits optional contact values", () => {
      expect(
        createContactDraft({
          other: ["  U.S. Citizen  ", `  ${"a".repeat(60)}  `, "Third"],
        }).other
      ).toBe(`U.S. Citizen\n${"a".repeat(OTHER_ITEM_MAX_LENGTH)}`);
    });

    it("converts invalid scalar fields into empty controlled values", () => {
      expect(
        createContactDraft({
          location: 123,
          email: null,
          phone: {},
          linkedin: [],
        })
      ).toMatchObject({
        location: "",
        email: "",
        phone: "",
        linkedin: "",
      });
    });
  });
});
