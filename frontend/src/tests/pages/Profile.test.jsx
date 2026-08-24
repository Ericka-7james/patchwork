import { beforeEach, describe, expect, it, vi } from "vitest";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { MemoryRouter, Route, Routes } from "react-router-dom";

import Profile from "../../pages/Profile";

const {
  useAuthMock,
  getResumeByUserIdMock,
  updateResumeExperienceMock,
  updateProfileContactMock,
  experienceModalMock,
  contactModalMock,
} = vi.hoisted(() => ({
  useAuthMock: vi.fn(),

  getResumeByUserIdMock: vi.fn(),

  updateResumeExperienceMock: vi.fn(),

  updateProfileContactMock: vi.fn(),

  experienceModalMock: vi.fn(),

  contactModalMock: vi.fn(),
}));

vi.mock("../../context/useAuth", () => ({
  useAuth: useAuthMock,
}));

vi.mock("../../services/resumeService", () => ({
  getResumeByUserId: getResumeByUserIdMock,

  updateResumeExperience: updateResumeExperienceMock,

  updateProfileContact: updateProfileContactMock,
}));

vi.mock("../../components/profile/ExperienceModal", () => ({
  default: (props) => experienceModalMock(props),
}));

vi.mock("../../components/profile/ContactModal", () => ({
  default: (props) => contactModalMock(props),
}));

/**
 * Creates a parsed resume fixture for Profile tests.
 *
 * @param {Object} overrides Resume overrides.
 * @return {Object} Resume fixture.
 */
function createResume(overrides = {}) {
  return {
    id: "resume-123",

    user_id: "user-123",

    original_filename: "Ericka_James_Resume.pdf",

    status: "parsed",

    parsed_data: {
      skills: {
        Languages: ["Java", "Python", "C++"],

        "Web and APIs": ["React", "FastAPI", "REST APIs"],

        "Business Tools": ["Microsoft Excel", "Google Workspace"],

        "Cloud and DevOps": ["AWS", "Terraform", "Docker"],

        "Data and Analysis": ["Data Validation", "Reporting"],
      },

      education: ["Spelman College — B.S. Computer Science, 2025"],

      experience: [
        {
          heading:
            "The Mattress & Appliance Spot — Web Developer & Automation Engineer, Part-Time Jul 2026 – Present",

          bullets: [
            "Built an automated inventory workflow.",
            "Connected internal product data to the company website.",
          ],
        },

        {
          heading:
            "Gwinnett County Public Schools — Substitute Teacher Apr 2026 – June 2026",

          bullets: ["Supported classroom instruction."],
        },

        {
          heading: "JPMorgan Chase — Software Engineer Feb 2025 – Nov 2025",

          bullets: ["Delivered production software features."],
        },

        {
          heading: "Example Company — Software Engineer",

          bullets: ["Built internal tools."],
        },
      ],

      projects: [
        {
          heading: "DefenderFirewall",

          description: "A modular Windows-focused defensive toolkit.",

          dates: "2026",

          bullets: [
            "Built monitoring and scanning utilities.",
            "Added event-driven automation.",
          ],
        },

        {
          title: "Jinx",

          description: "A compact robotics platform.",

          bullets: ["Integrated sensors and motor control."],
        },

        {
          name: "PatchWork",

          description: "A resume improvement platform.",

          bullets: ["Built with React, FastAPI, and Supabase."],
        },

        {
          project_name: "Inventory Automation",

          bullets: ["Automated product updates."],
        },

        {
          projectName: "Embedded Systems Lab",

          bullets: ["Built Arduino prototypes."],
        },
      ],

      certifications: ["CompTIA Tech+", "AWS Cloud Practitioner"],
    },

    ...overrides,
  };
}

/**
 * Configures the authenticated-user context.
 *
 * @param {Object} overrides Auth context overrides.
 */
function mockAuthenticatedUser(overrides = {}) {
  useAuthMock.mockReturnValue({
    user: {
      id: "user-123",
    },

    profile: {
      first_name: "Ericka",
    },

    signOut: vi.fn(),

    refreshProfile: vi.fn(),

    ...overrides,
  });
}

/**
 * Creates a controllable matchMedia mock.
 *
 * @param {Object} options Viewport options.
 * @return {Object} Media query helpers.
 */
function mockMatchMedia({ matches = false } = {}) {
  const listeners = new Set();

  const mediaQuery = {
    matches,

    media: "(max-width: 600px)",

    onchange: null,

    addEventListener: vi.fn((eventName, callback) => {
      if (eventName === "change") {
        listeners.add(callback);
      }
    }),

    removeEventListener: vi.fn((eventName, callback) => {
      if (eventName === "change") {
        listeners.delete(callback);
      }
    }),

    dispatchEvent: vi.fn(),
  };

  window.matchMedia = vi.fn().mockReturnValue(mediaQuery);

  return {
    mediaQuery,

    setMatches(nextMatches) {
      mediaQuery.matches = nextMatches;

      listeners.forEach((listener) => {
        listener({
          matches: nextMatches,

          media: mediaQuery.media,
        });
      });
    },
  };
}

/**
 * Renders Profile with relevant application routes.
 */
function renderProfile() {
  render(
    <MemoryRouter initialEntries={["/profile"]}>
      <Routes>
        <Route path="/profile" element={<Profile />} />

        <Route path="/login" element={<h1>Login destination</h1>} />

        <Route
          path="/reset-password"
          element={<h1>Reset password destination</h1>}
        />
      </Routes>
    </MemoryRouter>
  );
}

/**
 * Loads Profile using common authenticated test defaults.
 *
 * @param {Object} options Load options.
 * @return {Promise<Object>} Loaded resume.
 */
async function loadProfilePage({
  resume = createResume(),
  mobile = false,
} = {}) {
  mockMatchMedia({
    matches: mobile,
  });

  mockAuthenticatedUser();

  getResumeByUserIdMock.mockResolvedValue(resume);

  renderProfile();

  expect(screen.getByText(/loading your resume profile/i)).toBeInTheDocument();

  await screen.findByText(resume.original_filename);

  return resume;
}

describe("Profile", () => {
  beforeEach(() => {
    useAuthMock.mockReset();

    getResumeByUserIdMock.mockReset();

    updateResumeExperienceMock.mockReset();

    updateProfileContactMock.mockReset();

    experienceModalMock.mockReset();

    contactModalMock.mockReset();

    experienceModalMock.mockImplementation(
      ({ experience, onClose, onApply }) => (
        <div data-testid="experience-modal">
          <span>{experience.heading}</span>

          <button type="button" onClick={onClose}>
            Close experience modal
          </button>

          <button
            type="button"
            onClick={() =>
              onApply({
                ...experience,

                heading: "Updated Experience",

                bullets: ["Updated bullet"],
              })
            }
          >
            Apply experience
          </button>
        </div>
      )
    );

    contactModalMock.mockImplementation(({ contact, onClose, onApply }) => (
      <div data-testid="contact-modal">
        <span>{contact.email || "No email"}</span>

        <button type="button" onClick={onClose}>
          Close contact modal
        </button>

        <button
          type="button"
          onClick={() =>
            onApply({
              location: "Atlanta, GA",

              email: "updated@example.com",

              phone: "4045552222",

              linkedin: "",

              github: "",

              website: "",

              portfolio: "",

              other: [],
            })
          }
        >
          Apply contact
        </button>
      </div>
    ));

    mockMatchMedia();
  });

  it("loads the authenticated user's existing resume", async () => {
    await loadProfilePage();

    expect(getResumeByUserIdMock).toHaveBeenCalledOnce();

    expect(getResumeByUserIdMock).toHaveBeenCalledWith("user-123");

    expect(
      screen.getByRole("heading", {
        level: 1,

        name: /your resume at a glance/i,
      })
    ).toBeInTheDocument();

    expect(screen.getByText("Ericka_James_Resume.pdf")).toBeInTheDocument();
  });

  it("does not request a resume without an authenticated user id", () => {
    mockAuthenticatedUser({
      user: null,
    });

    renderProfile();

    expect(getResumeByUserIdMock).not.toHaveBeenCalled();
  });

  it("renders skills, education, work experience, projects, and certifications", async () => {
    await loadProfilePage();

    expect(screen.getByText("Languages")).toBeInTheDocument();

    expect(screen.getByText("Web and APIs")).toBeInTheDocument();

    expect(
      screen.getByText("Spelman College — B.S. Computer Science, 2025")
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        /the mattress & appliance spot — web developer & automation engineer/i
      )
    ).toBeInTheDocument();

    expect(
      screen.getByText(/gwinnett county public schools — substitute teacher/i)
    ).toBeInTheDocument();

    expect(screen.getByText("DefenderFirewall")).toBeInTheDocument();

    expect(screen.getByText("Jinx")).toBeInTheDocument();

    expect(screen.getByText("PatchWork")).toBeInTheDocument();

    expect(screen.getByText("CompTIA Tech+")).toBeInTheDocument();

    expect(screen.getByText("AWS Cloud Practitioner")).toBeInTheDocument();
  });

  it("renders certifications beneath the skills section", async () => {
    await loadProfilePage();

    expect(
      screen.getByText("Certifications", {
        selector: "summary span",
      })
    ).toBeInTheDocument();

    expect(screen.getByText("CompTIA Tech+")).toBeInTheDocument();

    expect(screen.getByText("AWS Cloud Practitioner")).toBeInTheDocument();
  });

  it("renders the reset password account action", async () => {
    await loadProfilePage();

    expect(
      screen.getByRole("heading", {
        level: 2,

        name: /reset your password/i,
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("link", {
        name: /reset password/i,
      })
    ).toHaveAttribute("href", "/reset-password");
  });

  it("navigates to the reset password page", async () => {
    const user = userEvent.setup();

    await loadProfilePage();

    await user.click(
      screen.getByRole("link", {
        name: /reset password/i,
      })
    );

    expect(
      await screen.findByRole("heading", {
        name: /reset password destination/i,
      })
    ).toBeInTheDocument();
  });

  it("starts the first three skill categories expanded on desktop", async () => {
    await loadProfilePage({
      mobile: false,
    });

    expect(
      screen.getByRole("button", {
        name: /^languages/i,
      })
    ).toHaveAttribute("aria-expanded", "true");

    expect(
      screen.getByRole("button", {
        name: /^web and apis/i,
      })
    ).toHaveAttribute("aria-expanded", "true");

    expect(
      screen.getByRole("button", {
        name: /^business tools/i,
      })
    ).toHaveAttribute("aria-expanded", "true");

    expect(
      screen.getByRole("button", {
        name: /^cloud and devops/i,
      })
    ).toHaveAttribute("aria-expanded", "false");

    expect(screen.getByText("Java")).toBeInTheDocument();

    expect(screen.getByText("React")).toBeInTheDocument();

    expect(screen.getByText("Microsoft Excel")).toBeInTheDocument();
  });

  it("starts all nested skill categories collapsed on mobile", async () => {
    await loadProfilePage({
      mobile: true,
    });

    expect(
      screen.getByRole("button", {
        name: /^languages/i,
      })
    ).toHaveAttribute("aria-expanded", "false");

    expect(
      screen.getByRole("button", {
        name: /^web and apis/i,
      })
    ).toHaveAttribute("aria-expanded", "false");

    expect(
      screen.getByRole("button", {
        name: /^business tools/i,
      })
    ).toHaveAttribute("aria-expanded", "false");

    expect(screen.queryByText("Java")).not.toBeInTheDocument();

    expect(screen.queryByText("React")).not.toBeInTheDocument();
  });

  it("allows a collapsed skill category to be opened", async () => {
    const user = userEvent.setup();

    await loadProfilePage({
      mobile: true,
    });

    const languagesButton = screen.getByRole("button", {
      name: /^languages/i,
    });

    await user.click(languagesButton);

    expect(languagesButton).toHaveAttribute("aria-expanded", "true");

    expect(screen.getByText("Java")).toBeInTheDocument();

    expect(screen.getByText("Python")).toBeInTheDocument();
  });

  it("collapses an already-open skill category", async () => {
    const user = userEvent.setup();

    await loadProfilePage();

    const languagesButton = screen.getByRole("button", {
      name: /^languages/i,
    });

    await user.click(languagesButton);

    expect(languagesButton).toHaveAttribute("aria-expanded", "false");

    expect(screen.queryByText("Java")).not.toBeInTheDocument();
  });

  it("keeps no more than three skill categories expanded at once", async () => {
    const user = userEvent.setup();

    await loadProfilePage({
      mobile: false,
    });

    const languagesButton = screen.getByRole("button", {
      name: /^languages/i,
    });

    const webButton = screen.getByRole("button", {
      name: /^web and apis/i,
    });

    const businessButton = screen.getByRole("button", {
      name: /^business tools/i,
    });

    const cloudButton = screen.getByRole("button", {
      name: /^cloud and devops/i,
    });

    await user.click(cloudButton);

    expect(languagesButton).toHaveAttribute("aria-expanded", "false");

    expect(webButton).toHaveAttribute("aria-expanded", "true");

    expect(businessButton).toHaveAttribute("aria-expanded", "true");

    expect(cloudButton).toHaveAttribute("aria-expanded", "true");

    expect(screen.queryByText("Java")).not.toBeInTheDocument();

    expect(screen.getByText("AWS")).toBeInTheDocument();
  });

  it("starts every work experience entry collapsed", async () => {
    await loadProfilePage();

    expect(
      screen.getByRole("button", {
        name: /the mattress & appliance spot/i,
      })
    ).toHaveAttribute("aria-expanded", "false");

    expect(
      screen.getByRole("button", {
        name: /gwinnett county public schools/i,
      })
    ).toHaveAttribute("aria-expanded", "false");

    expect(
      screen.getByRole("button", {
        name: /jpmorgan chase/i,
      })
    ).toHaveAttribute("aria-expanded", "false");

    expect(
      screen.queryByText(/built an automated inventory workflow/i)
    ).not.toBeInTheDocument();
  });

  it("expands an individual work experience entry", async () => {
    const user = userEvent.setup();

    await loadProfilePage();

    const mattressButton = screen.getByRole("button", {
      name: /the mattress & appliance spot/i,
    });

    await user.click(mattressButton);

    expect(mattressButton).toHaveAttribute("aria-expanded", "true");

    expect(
      screen.getByText(/built an automated inventory workflow/i)
    ).toBeInTheDocument();
  });

  it("collapses an already-open experience", async () => {
    const user = userEvent.setup();

    await loadProfilePage();

    const mattressButton = screen.getByRole("button", {
      name: /the mattress & appliance spot/i,
    });

    await user.click(mattressButton);

    await user.click(mattressButton);

    expect(mattressButton).toHaveAttribute("aria-expanded", "false");
  });

  it("keeps no more than three work experience entries expanded at once", async () => {
    const user = userEvent.setup();

    await loadProfilePage();

    const mattressButton = screen.getByRole("button", {
      name: /the mattress & appliance spot/i,
    });

    const schoolButton = screen.getByRole("button", {
      name: /gwinnett county public schools/i,
    });

    const jpmorganButton = screen.getByRole("button", {
      name: /jpmorgan chase/i,
    });

    const exampleButton = screen.getByRole("button", {
      name: /example company/i,
    });

    await user.click(mattressButton);

    await user.click(schoolButton);

    await user.click(jpmorganButton);

    await user.click(exampleButton);

    expect(mattressButton).toHaveAttribute("aria-expanded", "false");

    expect(schoolButton).toHaveAttribute("aria-expanded", "true");

    expect(jpmorganButton).toHaveAttribute("aria-expanded", "true");

    expect(exampleButton).toHaveAttribute("aria-expanded", "true");
  });

  it("shows hidden status for hidden experiences", async () => {
    const resume = createResume();

    resume.parsed_data.experience[0] = {
      ...resume.parsed_data.experience[0],

      hidden: true,
    };

    await loadProfilePage({
      resume,
    });

    expect(screen.getByText(/hidden from resume/i)).toBeInTheDocument();
  });

  it("opens the experience modal for the selected experience", async () => {
    const user = userEvent.setup();

    await loadProfilePage();

    await user.click(
      screen.getByRole("button", {
        name: /the mattress & appliance spot/i,
      })
    );

    await user.click(
      screen.getByRole("button", {
        name: /more options for the mattress & appliance spot/i,
      })
    );

    expect(screen.getByTestId("experience-modal")).toBeInTheDocument();

    expect(experienceModalMock).toHaveBeenCalledWith(
      expect.objectContaining({
        experience: expect.objectContaining({
          heading: expect.stringContaining("The Mattress & Appliance Spot"),
        }),

        onApply: expect.any(Function),

        onClose: expect.any(Function),
      })
    );
  });

  it("closes the experience modal", async () => {
    const user = userEvent.setup();

    await loadProfilePage();

    await user.click(
      screen.getByRole("button", {
        name: /the mattress & appliance spot/i,
      })
    );

    await user.click(
      screen.getByRole("button", {
        name: /more options for the mattress & appliance spot/i,
      })
    );

    await user.click(
      screen.getByRole("button", {
        name: /close experience modal/i,
      })
    );

    expect(screen.queryByTestId("experience-modal")).not.toBeInTheDocument();
  });

  it("applies experience changes and updates the rendered resume", async () => {
    const user = userEvent.setup();

    const resume = createResume();

    const nextParsedData = {
      ...resume.parsed_data,

      experience: [
        {
          heading: "Updated Experience",

          bullets: ["Updated bullet"],
        },

        ...resume.parsed_data.experience.slice(1),
      ],
    };

    updateResumeExperienceMock.mockResolvedValue({
      parsed_data: nextParsedData,
    });

    await loadProfilePage({
      resume,
    });

    await user.click(
      screen.getByRole("button", {
        name: /the mattress & appliance spot/i,
      })
    );

    await user.click(
      screen.getByRole("button", {
        name: /more options for the mattress & appliance spot/i,
      })
    );

    await user.click(
      screen.getByRole("button", {
        name: /apply experience/i,
      })
    );

    await waitFor(() => {
      expect(updateResumeExperienceMock).toHaveBeenCalledWith({
        resumeId: "resume-123",

        experienceIndex: 0,

        experience: {
          ...resume.parsed_data.experience[0],

          heading: "Updated Experience",

          bullets: ["Updated bullet"],
        },
      });
    });

    expect(await screen.findByText("Updated Experience")).toBeInTheDocument();

    expect(screen.queryByTestId("experience-modal")).not.toBeInTheDocument();
  });

  it("shows an experience save error", async () => {
    const user = userEvent.setup();

    updateResumeExperienceMock.mockRejectedValue(
      new Error("Experience update failed")
    );

    await loadProfilePage();

    await user.click(
      screen.getByRole("button", {
        name: /the mattress & appliance spot/i,
      })
    );

    await user.click(
      screen.getByRole("button", {
        name: /more options for the mattress & appliance spot/i,
      })
    );

    await user.click(
      screen.getByRole("button", {
        name: /apply experience/i,
      })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /experience update failed/i
    );
  });

  it("shows the fallback experience save error", async () => {
    const user = userEvent.setup();

    updateResumeExperienceMock.mockRejectedValue({});

    await loadProfilePage();

    await user.click(
      screen.getByRole("button", {
        name: /the mattress & appliance spot/i,
      })
    );

    await user.click(
      screen.getByRole("button", {
        name: /more options for the mattress & appliance spot/i,
      })
    );

    await user.click(
      screen.getByRole("button", {
        name: /apply experience/i,
      })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /unable to save experience changes/i
    );
  });

  it("renders actual project names from supported project title fields", async () => {
    await loadProfilePage();

    expect(screen.getByText("DefenderFirewall")).toBeInTheDocument();

    expect(screen.getByText("Jinx")).toBeInTheDocument();

    expect(screen.getByText("PatchWork")).toBeInTheDocument();

    expect(screen.getByText("Inventory Automation")).toBeInTheDocument();

    expect(screen.getByText("Embedded Systems Lab")).toBeInTheDocument();
  });

  it("falls back to a numbered project title when no project name exists", async () => {
    await loadProfilePage({
      resume: createResume({
        parsed_data: {
          skills: {},
          education: [],
          experience: [],
          certifications: [],

          projects: [
            {
              description: "A project without a parsed title.",

              bullets: ["Built something useful."],
            },
          ],
        },
      }),
    });

    expect(screen.getByText("Project 1")).toBeInTheDocument();
  });

  it("supports string projects and blank string fallbacks", async () => {
    await loadProfilePage({
      resume: createResume({
        parsed_data: {
          skills: {},
          education: [],
          experience: [],
          certifications: [],

          projects: ["String Project", "   "],
        },
      }),
    });

    expect(screen.getByText("String Project")).toBeInTheDocument();

    expect(screen.getByText("Project 2")).toBeInTheDocument();
  });

  it("supports project summary, subtitle, date, duration, and details fallbacks", async () => {
    const user = userEvent.setup();

    await loadProfilePage({
      resume: createResume({
        parsed_data: {
          skills: {},
          education: [],
          experience: [],
          certifications: [],

          projects: [
            {
              title: "Summary Project",

              summary: "Summary fallback description.",

              date: "2025",

              details: ["Detail fallback bullet."],
            },

            {
              title: "Subtitle Project",

              subtitle: "Subtitle fallback description.",

              duration: "2024 - 2025",
            },
          ],
        },
      }),
    });

    await user.click(
      screen.getByRole("button", {
        name: /summary project/i,
      })
    );

    expect(
      screen.getByText(/summary fallback description/i)
    ).toBeInTheDocument();

    expect(screen.getByText(/detail fallback bullet/i)).toBeInTheDocument();

    expect(screen.getByText("2025")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", {
        name: /subtitle project/i,
      })
    );

    expect(
      screen.getByText(/subtitle fallback description/i)
    ).toBeInTheDocument();

    expect(screen.getByText("2024 - 2025")).toBeInTheDocument();
  });

  it("expands an individual project", async () => {
    const user = userEvent.setup();

    await loadProfilePage();

    const defenderButton = screen.getByRole("button", {
      name: /defenderfirewall/i,
    });

    await user.click(defenderButton);

    expect(defenderButton).toHaveAttribute("aria-expanded", "true");

    expect(
      screen.getByText(/a modular windows-focused defensive toolkit/i)
    ).toBeInTheDocument();

    expect(
      screen.getByText(/built monitoring and scanning utilities/i)
    ).toBeInTheDocument();
  });

  it("collapses an already-open project", async () => {
    const user = userEvent.setup();

    await loadProfilePage();

    const defenderButton = screen.getByRole("button", {
      name: /defenderfirewall/i,
    });

    await user.click(defenderButton);

    await user.click(defenderButton);

    expect(defenderButton).toHaveAttribute("aria-expanded", "false");
  });

  it("keeps no more than three projects expanded at once", async () => {
    const user = userEvent.setup();

    await loadProfilePage();

    const defenderButton = screen.getByRole("button", {
      name: /defenderfirewall/i,
    });

    const jinxButton = screen.getByRole("button", {
      name: /^jinx/i,
    });

    const patchWorkButton = screen.getByRole("button", {
      name: /^patchwork/i,
    });

    const inventoryButton = screen.getByRole("button", {
      name: /inventory automation/i,
    });

    await user.click(defenderButton);

    await user.click(jinxButton);

    await user.click(patchWorkButton);

    await user.click(inventoryButton);

    expect(defenderButton).toHaveAttribute("aria-expanded", "false");

    expect(jinxButton).toHaveAttribute("aria-expanded", "true");

    expect(patchWorkButton).toHaveAttribute("aria-expanded", "true");

    expect(inventoryButton).toHaveAttribute("aria-expanded", "true");
  });

  it("renders contact information and limits the preview to three items", async () => {
    mockAuthenticatedUser({
      profile: {
        first_name: "Ericka",

        location: "Atlanta, GA",

        resume_email: "resume@example.com",

        resume_phone: "4045551111",

        linkedin: "linkedin.com/in/patchuser",

        github: "github.com/patchuser",

        contact_other: ["U.S. Citizen"],
      },
    });

    getResumeByUserIdMock.mockResolvedValue(createResume());

    renderProfile();

    await screen.findByText("Ericka_James_Resume.pdf");

    expect(screen.getByText("Atlanta, GA")).toBeInTheDocument();

    expect(screen.getByText("resume@example.com")).toBeInTheDocument();

    expect(screen.getByText("4045551111")).toBeInTheDocument();

    expect(screen.getByText(/\+ 3 more/i)).toBeInTheDocument();
  });

  it("shows the empty contact message when profile contact is unavailable", async () => {
    mockAuthenticatedUser({
      profile: {
        first_name: "Ericka",
      },
    });

    getResumeByUserIdMock.mockResolvedValue(createResume());

    renderProfile();

    await screen.findByText("Ericka_James_Resume.pdf");

    expect(
      screen.getByText(/no contact information was found/i)
    ).toBeInTheDocument();
  });

  it("opens the contact modal with profile contact information", async () => {
    const user = userEvent.setup();

    mockAuthenticatedUser({
      profile: {
        first_name: "Ericka",

        resume_email: "resume@example.com",

        resume_phone: "4045551111",

        location: "Atlanta, GA",

        address: "123 Main Street",

        linkedin: "linkedin.com/in/patchuser",

        github: "github.com/patchuser",

        website: "patchwork.dev",

        portfolio: "portfolio.dev",

        contact_other: ["U.S. Citizen"],
      },
    });

    getResumeByUserIdMock.mockResolvedValue(createResume());

    renderProfile();

    await screen.findByText("Ericka_James_Resume.pdf");

    await user.click(
      screen.getByRole("button", {
        name: /modify/i,
      })
    );

    expect(screen.getByTestId("contact-modal")).toBeInTheDocument();

    expect(contactModalMock).toHaveBeenCalledWith(
      expect.objectContaining({
        contact: {
          email: "resume@example.com",

          phone: "4045551111",

          location: "Atlanta, GA",

          address: "123 Main Street",

          linkedin: "linkedin.com/in/patchuser",

          github: "github.com/patchuser",

          website: "patchwork.dev",

          portfolio: "portfolio.dev",

          other: ["U.S. Citizen"],
        },

        onApply: expect.any(Function),

        onClose: expect.any(Function),
      })
    );
  });

  it("closes the contact modal", async () => {
    const user = userEvent.setup();

    await loadProfilePage();

    await user.click(
      screen.getByRole("button", {
        name: /modify/i,
      })
    );

    await user.click(
      screen.getByRole("button", {
        name: /close contact modal/i,
      })
    );

    expect(screen.queryByTestId("contact-modal")).not.toBeInTheDocument();
  });

  it("updates contact information and refreshes the profile", async () => {
    const user = userEvent.setup();

    const refreshProfileMock = vi.fn().mockResolvedValue();

    mockAuthenticatedUser({
      refreshProfile: refreshProfileMock,
    });

    getResumeByUserIdMock.mockResolvedValue(createResume());

    updateProfileContactMock.mockResolvedValue(undefined);

    renderProfile();

    await screen.findByText("Ericka_James_Resume.pdf");

    await user.click(
      screen.getByRole("button", {
        name: /modify/i,
      })
    );

    await user.click(
      screen.getByRole("button", {
        name: /apply contact/i,
      })
    );

    await waitFor(() => {
      expect(updateProfileContactMock).toHaveBeenCalledWith({
        location: "Atlanta, GA",

        email: "updated@example.com",

        phone: "4045552222",

        linkedin: "",

        github: "",

        website: "",

        portfolio: "",

        other: [],
      });
    });

    expect(refreshProfileMock).toHaveBeenCalledOnce();

    await waitFor(() => {
      expect(screen.queryByTestId("contact-modal")).not.toBeInTheDocument();
    });
  });

  it("shows a contact save error", async () => {
    const user = userEvent.setup();

    updateProfileContactMock.mockRejectedValue(
      new Error("Contact update failed")
    );

    await loadProfilePage();

    await user.click(
      screen.getByRole("button", {
        name: /modify/i,
      })
    );

    await user.click(
      screen.getByRole("button", {
        name: /apply contact/i,
      })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /contact update failed/i
    );
  });

  it("shows the fallback contact save error", async () => {
    const user = userEvent.setup();

    updateProfileContactMock.mockRejectedValue({});

    await loadProfilePage();

    await user.click(
      screen.getByRole("button", {
        name: /modify/i,
      })
    );

    await user.click(
      screen.getByRole("button", {
        name: /apply contact/i,
      })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /unable to save contact information/i
    );
  });

  it("renders empty messages when parsed sections are missing", async () => {
    await loadProfilePage({
      resume: createResume({
        parsed_data: {
          skills: {},
          education: [],
          experience: [],
          projects: [],
          certifications: [],
        },
      }),
    });

    expect(
      screen.getByText(/no skills were found in this resume/i)
    ).toBeInTheDocument();

    expect(
      screen.getByText(/no education details were found in this resume/i)
    ).toBeInTheDocument();

    expect(
      screen.getByText(/no work experience was found in this resume/i)
    ).toBeInTheDocument();

    expect(
      screen.getByText(/no projects were found in your uploaded resume/i)
    ).toBeInTheDocument();

    expect(
      screen.getByText(/no certifications were found in your uploaded resume/i)
    ).toBeInTheDocument();
  });

  it("shows the service error when the resume cannot be loaded", async () => {
    mockMatchMedia();

    mockAuthenticatedUser();

    getResumeByUserIdMock.mockRejectedValue(new Error("Resume lookup failed"));

    renderProfile();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /resume lookup failed/i
    );
  });

  it("shows the fallback error when loading fails without a message", async () => {
    mockMatchMedia();

    mockAuthenticatedUser();

    getResumeByUserIdMock.mockRejectedValue({});

    renderProfile();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /unable to load your resume\. please try again/i
    );
  });

  it("signs out and redirects to login", async () => {
    const user = userEvent.setup();

    const signOutMock = vi.fn().mockResolvedValue();

    mockMatchMedia();

    mockAuthenticatedUser({
      signOut: signOutMock,
    });

    getResumeByUserIdMock.mockResolvedValue(createResume());

    renderProfile();

    await screen.findByText("Ericka_James_Resume.pdf");

    await user.click(
      screen.getByRole("button", {
        name: /log out/i,
      })
    );

    expect(signOutMock).toHaveBeenCalledOnce();

    expect(
      await screen.findByRole("heading", {
        name: /login destination/i,
      })
    ).toBeInTheDocument();
  });

  it("shows an error when logout fails", async () => {
    const user = userEvent.setup();

    mockMatchMedia();

    mockAuthenticatedUser({
      signOut: vi.fn().mockRejectedValue(new Error("Logout failed")),
    });

    getResumeByUserIdMock.mockResolvedValue(createResume());

    renderProfile();

    await screen.findByText("Ericka_James_Resume.pdf");

    await user.click(
      screen.getByRole("button", {
        name: /log out/i,
      })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /logout failed/i
    );
  });

  it("shows the fallback logout error when logout fails without a message", async () => {
    const user = userEvent.setup();

    mockAuthenticatedUser({
      signOut: vi.fn().mockRejectedValue({}),
    });

    getResumeByUserIdMock.mockResolvedValue(createResume());

    renderProfile();

    await screen.findByText("Ericka_James_Resume.pdf");

    await user.click(
      screen.getByRole("button", {
        name: /log out/i,
      })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /unable to log out/i
    );
  });

  it("updates section state when the viewport crosses the mobile breakpoint", async () => {
    const { setMatches } = mockMatchMedia({
      matches: false,
    });

    mockAuthenticatedUser();

    getResumeByUserIdMock.mockResolvedValue(createResume());

    renderProfile();

    await screen.findByText("Ericka_James_Resume.pdf");

    expect(
      screen.getByRole("button", {
        name: /^languages/i,
      })
    ).toHaveAttribute("aria-expanded", "true");

    fireEvent(window, new Event("resize"));

    setMatches(true);

    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: /^languages/i,
        })
      ).toHaveAttribute("aria-expanded", "false");
    });

    expect(
      screen.getByRole("button", {
        name: /the mattress & appliance spot/i,
      })
    ).toHaveAttribute("aria-expanded", "false");

    expect(
      screen.getByRole("button", {
        name: /defenderfirewall/i,
      })
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("restores desktop skill defaults when the viewport changes from mobile to desktop", async () => {
    const { setMatches } = mockMatchMedia({
      matches: true,
    });

    mockAuthenticatedUser();

    getResumeByUserIdMock.mockResolvedValue(createResume());

    renderProfile();

    await screen.findByText("Ericka_James_Resume.pdf");

    expect(
      screen.getByRole("button", {
        name: /^languages/i,
      })
    ).toHaveAttribute("aria-expanded", "false");

    setMatches(false);

    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: /^languages/i,
        })
      ).toHaveAttribute("aria-expanded", "true");
    });

    expect(
      screen.getByRole("button", {
        name: /^web and apis/i,
      })
    ).toHaveAttribute("aria-expanded", "true");

    expect(
      screen.getByRole("button", {
        name: /^business tools/i,
      })
    ).toHaveAttribute("aria-expanded", "true");
  });
});
