import { describe, expect, it } from "vitest";

import { packBlocks } from "../../../../components/resume/harvard/harvardResumePagination";

function createHeights(values) {
  return new Map(Object.entries(values));
}

describe("packBlocks", () => {
  it("packs blocks onto one page when they fit", () => {
    const blocks = [
      {
        key: "header",
      },
      {
        key: "summary",
      },
    ];

    const result = packBlocks(
      blocks,
      createHeights({
        header: 200,
        summary: 200,
      }),
      500
    );

    expect(result.pages).toEqual([["header", "summary"]]);

    expect(result.pageUsedHeights).toEqual([400]);
  });

  it("creates another page when content exceeds available height", () => {
    const result = packBlocks(
      [
        {
          key: "header",
        },
        {
          key: "summary",
        },
      ],
      createHeights({
        header: 300,
        summary: 300,
      }),
      500
    );

    expect(result.pages).toEqual([["header"], ["summary"]]);
  });

  it("keeps a fitting group together", () => {
    const result = packBlocks(
      [
        {
          key: "header",
        },
        {
          key: "experience-0-heading",

          groupKey: "experience-0",
        },
        {
          key: "experience-0-bullet-0",

          groupKey: "experience-0",
        },
      ],
      createHeights({
        header: 350,

        "experience-0-heading": 100,

        "experience-0-bullet-0": 150,
      }),
      500
    );

    expect(result.pages).toEqual([
      ["header"],

      ["experience-0-heading", "experience-0-bullet-0"],
    ]);
  });

  it("allows an oversized group to split", () => {
    const result = packBlocks(
      [
        {
          key: "experience-0-heading",

          groupKey: "experience-0",

          keepWithNext: true,
        },
        {
          key: "experience-0-bullet-0",

          groupKey: "experience-0",
        },
        {
          key: "experience-0-bullet-1",

          groupKey: "experience-0",
        },
      ],
      createHeights({
        "experience-0-heading": 200,

        "experience-0-bullet-0": 300,

        "experience-0-bullet-1": 300,
      }),
      500
    );

    expect(result.pages.length).toBeGreaterThan(1);
  });

  it("keeps a heading with the next block when possible", () => {
    const result = packBlocks(
      [
        {
          key: "header",
        },
        {
          key: "skills-heading",

          keepWithNext: true,
        },
        {
          key: "skills-0",
        },
      ],
      createHeights({
        header: 400,

        "skills-heading": 100,

        "skills-0": 150,
      }),
      500
    );

    expect(result.pages).toEqual([["header"], ["skills-heading", "skills-0"]]);
  });

  it("reports oversized individual blocks", () => {
    const result = packBlocks(
      [
        {
          key: "header",
        },
      ],
      createHeights({
        header: 900,
      }),
      500
    );

    expect(result.hasOversizedBlock).toBe(true);
  });

  it("does not create empty pages", () => {
    const result = packBlocks([], new Map(), 500);

    expect(result.pages).toEqual([]);

    expect(result.pageUsedHeights).toEqual([]);
  });
});
