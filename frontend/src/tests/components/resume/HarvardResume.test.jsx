import { describe, expect, it, vi } from "vitest";

import { render, screen, within } from "@testing-library/react";

import HarvardResume from "../../../components/resume/HarvardResume";

vi.mock("../../../content/pages/resumeGeneratorContent", () => ({
  RESUME_GENERATOR_CONTENT: {
    document: {
      sections: {
        summary: "Summary",
        education: "Education",
        experience: "Experience",
        projects: "Projects",
        skills: "Skills",
        certifications: "Certifications",
      },
    },
  },
}));

function createParsedData(overrides = {}) {
  return {
    name: "Ericka James",

    contact: {
      other: ["U.S. Citizen"],

      location: "Atlanta, GA",

      email: "ericka@example.com",

      linkedin: "linkedin.com/in/erickajames",

      phone: "555-123-4567",
    },

    summary:
      "Software engineer focused on building reliable and practical products.",

    education: [
      "Spelman College — B.S. Computer Science",
      "Google Tech Exchange",
    ],

    experience: [
      {
        heading: "JPMorgan Chase & Co — Software Engineer Feb 2025 – Nov 2025",

        bullets: [
          "Built production software.",
          "Collaborated across engineering teams.",
        ],
      },
    ],

    projects: [
      {
        name: "PatchWork",

        description: "Resume improvement platform",

        dates: "2026",

        bullets: [
          "Built resume parsing workflows.",
          "Created responsive resume templates.",
        ],
      },
    ],

    skills: {
      Languages: ["Python", "JavaScript", "C++"],

      Frameworks: ["React", "FastAPI"],
    },

    certifications: ["AWS Cloud Practitioner"],

    ...overrides,
  };
}

function getPageOne() {
  return screen.getByRole("region", {
    name: /resume page 1/i,
  });
}

describe("HarvardResume", () => {
  it("renders the Harvard resume document", () => {
    render(<HarvardResume parsedData={createParsedData()} />);

    expect(
      screen.getByRole("article", {
        name: /harvard-style resume/i,
      })
    ).toBeInTheDocument();

    expect(getPageOne()).toBeInTheDocument();
  });

  it("renders candidate information", () => {
    render(<HarvardResume parsedData={createParsedData()} />);

    const pageOne = getPageOne();

    expect(
      within(pageOne).getByRole("heading", {
        level: 1,
        name: "Ericka James",
      })
    ).toBeInTheDocument();

    const contact = within(pageOne).getByLabelText(/contact information/i);

    expect(within(contact).getByText("Atlanta, GA")).toBeInTheDocument();

    expect(within(contact).getByText("ericka@example.com")).toBeInTheDocument();

    expect(within(contact).getByText("U.S. Citizen")).toBeInTheDocument();
  });

  it("prefers profile contact over parsed resume contact", () => {
    render(
      <HarvardResume
        parsedData={createParsedData()}

        profileContact={{
          location: "Huntsville, AL",

          email: "profile@example.com",

          phone: "2565551212",

          linkedin: "",
          github: "",
          website: "",
          portfolio: "",
          other: [],
        }}
      />
    );

    const contact = within(getPageOne()).getByLabelText(/contact information/i);

    expect(within(contact).getByText("Huntsville, AL")).toBeInTheDocument();

    expect(
      within(contact).getByText("profile@example.com")
    ).toBeInTheDocument();

    expect(
      within(contact).queryByText("ericka@example.com")
    ).not.toBeInTheDocument();
  });

  it("does not render user-hidden experience", () => {
    render(
      <HarvardResume
        parsedData={createParsedData({
          experience: [
            {
              heading: "Visible Company — Software Engineer",

              bullets: ["Visible bullet."],

              hidden: false,
            },
            {
              heading: "Hidden Company — Software Engineer",

              bullets: ["Hidden bullet."],

              hidden: true,
            },
          ],
        })}
      />
    );

    const pageOne = getPageOne();

    expect(
      within(pageOne).getByText("Visible Company — Software Engineer")
    ).toBeInTheDocument();

    expect(
      within(pageOne).queryByText("Hidden Company — Software Engineer")
    ).not.toBeInTheDocument();
  });

  it("renders experience, project, skill, education, and certification content", () => {
    render(<HarvardResume parsedData={createParsedData()} />);

    const pageOne = getPageOne();

    expect(
      within(pageOne).getByText("JPMorgan Chase & Co — Software Engineer")
    ).toBeInTheDocument();

    expect(within(pageOne).getByText("PatchWork")).toBeInTheDocument();

    expect(within(pageOne).getByText("Languages:")).toBeInTheDocument();

    expect(
      within(pageOne).getByText("Spelman College — B.S. Computer Science")
    ).toBeInTheDocument();

    expect(
      within(pageOne).getByText("AWS Cloud Practitioner")
    ).toBeInTheDocument();
  });

  it("handles missing parsed data", () => {
    render(<HarvardResume />);

    expect(
      screen.getByRole("article", {
        name: /harvard-style resume/i,
      })
    ).toBeInTheDocument();

    expect(getPageOne()).toBeInTheDocument();
  });

  it("uses the supplied export id", () => {
    render(
      <HarvardResume
        exportId="resume-for-pdf"

        parsedData={createParsedData()}
      />
    );

    expect(
      screen.getByRole("article", {
        name: /harvard-style resume/i,
      })
    ).toHaveAttribute("id", "resume-for-pdf");
  });

  it("starts with normal fit and density", () => {
    render(<HarvardResume parsedData={createParsedData()} />);

    expect(
      screen.getByRole("article", {
        name: /harvard-style resume/i,
      })
    ).toHaveAttribute("data-fit", "normal");

    expect(
      screen.getByRole("article", {
        name: /harvard-style resume/i,
      })
    ).toHaveAttribute("data-density", "normal");
  });
});
