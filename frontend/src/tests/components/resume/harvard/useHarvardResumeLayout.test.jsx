import { describe, expect, it } from "vitest";

import { render, screen } from "@testing-library/react";

import { buildHarvardResumeBlocks } from "../../../../components/resume/harvard/buildHarvardResumeBlocks";

const sections = {
  summary: "Summary",
  education: "Education",
  experience: "Experience",
  projects: "Projects",
  skills: "Skills",
  certifications: "Certifications",
};

function renderBlocks(blocks) {
  render(
    <>
      {blocks.map((block) => (
        <div key={block.key}>{block.content}</div>
      ))}
    </>
  );
}

describe("buildHarvardResumeBlocks", () => {
  it("builds the resume header", () => {
    const blocks = buildHarvardResumeBlocks({
      name: "Ericka James",

      contactItems: ["Atlanta, GA", "test@example.com"],

      summary: "",
      education: [],
      experience: [],
      projects: [],
      skills: [],
      certifications: [],
      sections,
    });

    expect(blocks[0].key).toBe("header");

    renderBlocks(blocks);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Ericka James",
      })
    ).toBeInTheDocument();

    expect(screen.getByLabelText(/contact information/i)).toBeInTheDocument();
  });

  it("does not create empty sections", () => {
    const blocks = buildHarvardResumeBlocks({
      name: "",
      contactItems: [],
      summary: "",
      education: [],
      experience: [],
      projects: [],
      skills: [],
      certifications: [],
      sections,
    });

    expect(blocks).toEqual([]);
  });

  it("marks section headings to stay with their next block", () => {
    const blocks = buildHarvardResumeBlocks({
      name: "",
      contactItems: [],
      summary: "",

      education: [
        {
          text: "Spelman College",
        },
      ],

      experience: [],
      projects: [],
      skills: [],
      certifications: [],
      sections,
    });

    const heading = blocks.find((block) => block.key === "education-heading");

    expect(heading.keepWithNext).toBe(true);
  });

  it("groups experience headings and bullets", () => {
    const blocks = buildHarvardResumeBlocks({
      name: "",
      contactItems: [],
      summary: "",
      education: [],

      experience: [
        {
          heading: "PatchWork — Software Engineer",

          subtitle: "",

          dates: "2026 – Present",

          bullets: ["Built resume workflows."],
        },
      ],

      projects: [],
      skills: [],
      certifications: [],
      sections,
    });

    const entryHeading = blocks.find(
      (block) => block.key === "experience-0-heading"
    );

    const bullet = blocks.find(
      (block) => block.key === "experience-0-bullet-0"
    );

    expect(entryHeading.groupKey).toBe("experience-0");

    expect(bullet.groupKey).toBe("experience-0");

    renderBlocks(blocks);

    expect(
      screen.getByText("PatchWork — Software Engineer")
    ).toBeInTheDocument();

    expect(screen.getByText("Built resume workflows.")).toBeInTheDocument();
  });

  it("renders project descriptions and dates", () => {
    const blocks = buildHarvardResumeBlocks({
      name: "",
      contactItems: [],
      summary: "",
      education: [],
      experience: [],

      projects: [
        {
          heading: "PatchWork",

          description: "Resume platform",

          dates: "2026",

          bullets: [],
        },
      ],

      skills: [],
      certifications: [],
      sections,
    });

    renderBlocks(blocks);

    expect(screen.getByText("PatchWork")).toBeInTheDocument();

    expect(screen.getByText("Resume platform")).toBeInTheDocument();

    expect(screen.getByText("2026")).toBeInTheDocument();
  });

  it("renders skills and certifications", () => {
    const blocks = buildHarvardResumeBlocks({
      name: "",
      contactItems: [],
      summary: "",
      education: [],
      experience: [],
      projects: [],

      skills: [["Languages", ["Python", "Java"]]],

      certifications: ["Security+"],

      sections,
    });

    renderBlocks(blocks);

    expect(screen.getByText("Languages:")).toBeInTheDocument();

    expect(screen.getByText("Security+")).toBeInTheDocument();
  });
});
