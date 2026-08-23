import { beforeEach, describe, expect, it, vi } from "vitest";

import { render, screen, waitFor } from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import { MemoryRouter, Route, Routes } from "react-router-dom";

import ResumeGenerator from "../../pages/ResumeGenerator";

const { useAuthMock, getResumeByUserIdMock, harvardResumeMock } = vi.hoisted(
  () => ({
    useAuthMock: vi.fn(),

    getResumeByUserIdMock: vi.fn(),

    harvardResumeMock: vi.fn(),
  })
);

vi.mock("../../context/useAuth", () => ({
  useAuth: useAuthMock,
}));

vi.mock("../../services/resumeService", () => ({
  getResumeByUserId: getResumeByUserIdMock,
}));

vi.mock("../../components/resume/HarvardResume", () => ({
  default: (props) => harvardResumeMock(props),
}));

vi.mock("../../content/pages/resumeGeneratorContent", () => ({
  RESUME_GENERATOR_CONTENT: {
    intro: {
      eyebrow: "Resume generator",

      heading: "Build your updated resume",

      description: "Preview your resume using a professional template.",
    },

    template: {
      name: "Harvard Resume",

      description: "A clean Harvard-style resume format.",
    },

    actions: {
      backToProfile: "Back to profile",
    },

    loading: {
      message: "Loading your resume...",
    },

    errors: {
      missingResume: "Your parsed resume could not be found.",

      loadFallback: "Unable to load your resume. Please try again.",

      logoutFallback: "Unable to log out. Please try again.",
    },

    routes: {
      login: "/login",

      profile: "/profile",
    },
  },
}));

function mockAuthenticatedUser(overrides = {}) {
  useAuthMock.mockReturnValue({
    user: {
      id: "user-123",
    },

    profile: {
      first_name: "Ericka",

      location: "Atlanta, GA",

      resume_email: "resume@example.com",

      resume_phone: "4045551111",

      linkedin: "linkedin.com/in/patchuser",

      github: "github.com/patchuser",

      website: "patchwork.dev",

      portfolio: "portfolio.patchwork.dev",

      contact_other: ["U.S. Citizen"],
    },

    hasResume: true,

    signOut: vi.fn(),

    ...overrides,
  });
}

function renderResumeGenerator() {
  render(
    <MemoryRouter initialEntries={["/resume-generator"]}>
      <Routes>
        <Route path="/resume-generator" element={<ResumeGenerator />} />

        <Route path="/profile" element={<h1>Profile destination</h1>} />

        <Route path="/login" element={<h1>Login destination</h1>} />
      </Routes>
    </MemoryRouter>
  );
}

function createResume() {
  return {
    id: "resume-123",

    user_id: "user-123",

    original_filename: "software-resume.pdf",

    parsed_data: {
      contact: {
        name: "Ericka James",

        email: "ericka@example.com",
      },

      skills: ["React", "Python"],

      work_experience: [],

      education: [],
    },
  };
}

describe("ResumeGenerator", () => {
  beforeEach(() => {
    useAuthMock.mockReset();

    getResumeByUserIdMock.mockReset();

    harvardResumeMock.mockReset();

    mockAuthenticatedUser();

    harvardResumeMock.mockImplementation(({ parsedData }) => (
      <div data-testid="harvard-resume">
        {parsedData.contact?.name ?? "No name"}
      </div>
    ));
  });

  it("shows a loading state while the resume is being loaded", () => {
    getResumeByUserIdMock.mockReturnValue(new Promise(() => {}));

    renderResumeGenerator();

    expect(screen.getByRole("status")).toHaveTextContent(
      /loading your resume/i
    );
  });

  it("loads the authenticated user's resume", async () => {
    getResumeByUserIdMock.mockResolvedValue(createResume());

    renderResumeGenerator();

    await waitFor(() => {
      expect(getResumeByUserIdMock).toHaveBeenCalledWith("user-123");
    });

    expect(getResumeByUserIdMock).toHaveBeenCalledOnce();
  });

  it("renders the resume generator workspace", async () => {
    getResumeByUserIdMock.mockResolvedValue(createResume());

    renderResumeGenerator();

    expect(
      await screen.findByRole("heading", {
        level: 1,

        name: /build your updated resume/i,
      })
    ).toBeInTheDocument();

    expect(await screen.findByText(/harvard resume/i)).toBeInTheDocument();

    expect(screen.getByTestId("harvard-resume")).toHaveTextContent(
      "Ericka James"
    );
  });

  it("passes parsed resume data and profile contact to HarvardResume", async () => {
    const resume = createResume();

    getResumeByUserIdMock.mockResolvedValue(resume);

    renderResumeGenerator();

    await screen.findByTestId("harvard-resume");

    const lastCall =
      harvardResumeMock.mock.calls[harvardResumeMock.mock.calls.length - 1];

    expect(lastCall[0].parsedData).toEqual(resume.parsed_data);

    expect(lastCall[0].profileContact).toEqual({
      location: "Atlanta, GA",

      email: "resume@example.com",

      phone: "4045551111",

      linkedin: "linkedin.com/in/patchuser",

      github: "github.com/patchuser",

      website: "patchwork.dev",

      portfolio: "portfolio.patchwork.dev",

      other: ["U.S. Citizen"],
    });

    expect(lastCall[0].onFitChange).toEqual(expect.any(Function));
  });

  it("renders a link back to the profile page", async () => {
    getResumeByUserIdMock.mockResolvedValue(createResume());

    renderResumeGenerator();

    expect(
      await screen.findByRole("link", {
        name: /back to profile/i,
      })
    ).toHaveAttribute("href", "/profile");
  });

  it("navigates back to the profile page", async () => {
    const user = userEvent.setup();

    getResumeByUserIdMock.mockResolvedValue(createResume());

    renderResumeGenerator();

    await user.click(
      await screen.findByRole("link", {
        name: /back to profile/i,
      })
    );

    expect(
      await screen.findByRole("heading", {
        name: /profile destination/i,
      })
    ).toBeInTheDocument();
  });

  it("shows an error when parsed resume data is missing", async () => {
    getResumeByUserIdMock.mockResolvedValue({
      id: "resume-123",

      parsed_data: null,
    });

    renderResumeGenerator();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /parsed resume could not be found/i
    );

    expect(screen.queryByTestId("harvard-resume")).not.toBeInTheDocument();
  });

  it("shows resume loading errors", async () => {
    getResumeByUserIdMock.mockRejectedValue(
      new Error("Resume database unavailable")
    );

    renderResumeGenerator();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /resume database unavailable/i
    );
  });

  it("shows the fallback error when loading fails without a message", async () => {
    getResumeByUserIdMock.mockRejectedValue({});

    renderResumeGenerator();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /unable to load your resume\. please try again/i
    );
  });

  it("shows the exact skill categories hidden by automatic fitting", async () => {
    const user = userEvent.setup();

    getResumeByUserIdMock.mockResolvedValue(createResume());

    harvardResumeMock.mockImplementation(({ parsedData, onFitChange }) => (
      <div>
        <div data-testid="harvard-resume">{parsedData.contact.name}</div>

        <button
          type="button"
          onClick={() =>
            onFitChange({
              fits: true,

              pageCount: 1,

              lastPageFillRatio: 0.9,

              layoutMode: "one-page",

              autoFitReason: "sparse-two-page",

              removedSkillCategories: [
                "Business Tools",
                "Engineering Practices",
              ],

              removedProjectItems: [],

              reducedExperienceBullets: [],

              hiddenExperiences: [],
            })
          }
        >
          Report fit
        </button>
      </div>
    ));

    renderResumeGenerator();

    await user.click(
      await screen.findByRole("button", {
        name: /report fit/i,
      })
    );

    expect(
      screen.getByText(/patchwork tightened this resume to improve page fit/i)
    ).toBeInTheDocument();

    expect(
      screen.getByText(/skill category: business tools/i)
    ).toBeInTheDocument();

    expect(
      screen.getByText(/skill category: engineering practices/i)
    ).toBeInTheDocument();

    expect(
      screen.getByText(/profile information was not deleted/i)
    ).toBeInTheDocument();
  });

  it("shows the exact project hidden by automatic fitting", async () => {
    const user = userEvent.setup();

    getResumeByUserIdMock.mockResolvedValue(createResume());

    harvardResumeMock.mockImplementation(({ onFitChange }) => (
      <button
        type="button"
        onClick={() =>
          onFitChange({
            fits: true,

            pageCount: 1,

            lastPageFillRatio: 0.9,

            layoutMode: "one-page",

            autoFitReason: "sparse-two-page",

            removedSkillCategories: [],

            removedProjectItems: [
              {
                heading: "Early Bloom",

                dates: "2026",
              },
            ],

            reducedExperienceBullets: [],

            hiddenExperiences: [],
          })
        }
      >
        Report fit
      </button>
    ));

    renderResumeGenerator();

    await user.click(
      await screen.findByRole("button", {
        name: /report fit/i,
      })
    );

    expect(screen.getByText(/project: early bloom/i)).toBeInTheDocument();
  });

  it("shows the exact experience whose bullets were reduced", async () => {
    const user = userEvent.setup();

    getResumeByUserIdMock.mockResolvedValue(createResume());

    harvardResumeMock.mockImplementation(({ onFitChange }) => (
      <button
        type="button"
        onClick={() =>
          onFitChange({
            fits: true,

            pageCount: 1,

            lastPageFillRatio: 0.9,

            layoutMode: "one-page",

            autoFitReason: "sparse-two-page",

            removedSkillCategories: [],

            removedProjectItems: [],

            reducedExperienceBullets: [
              {
                heading: "JPMorgan Chase & Co — Software Engineer",

                dates: "Feb 2025 – Nov 2025",

                originalCount: 5,

                visibleCount: 3,

                removedCount: 2,

                hiddenBullets: ["Older bullet one", "Older bullet two"],
              },
            ],

            hiddenExperiences: [],
          })
        }
      >
        Report fit
      </button>
    ));

    renderResumeGenerator();

    await user.click(
      await screen.findByRole("button", {
        name: /report fit/i,
      })
    );

    expect(
      screen.getByText(
        /2 bullets from jpmorgan chase & co — software engineer/i
      )
    ).toBeInTheDocument();
  });

  it("shows the oldest experience hidden to prevent a third page", async () => {
    const user = userEvent.setup();

    getResumeByUserIdMock.mockResolvedValue(createResume());

    harvardResumeMock.mockImplementation(({ onFitChange }) => (
      <button
        type="button"
        onClick={() =>
          onFitChange({
            fits: true,

            pageCount: 2,

            lastPageFillRatio: 0.72,

            layoutMode: "two-page-healthy",

            autoFitReason: "overflow",

            removedSkillCategories: [],

            removedProjectItems: [],

            reducedExperienceBullets: [],

            hiddenExperiences: [
              {
                heading: "Campus Assistant",

                dates: "Aug 2022 – May 2023",
              },
            ],
          })
        }
      >
        Report fit
      </button>
    ));

    renderResumeGenerator();

    await user.click(
      await screen.findByRole("button", {
        name: /report fit/i,
      })
    );

    expect(
      screen.getByText(
        /patchwork shortened this resume to stay within two pages/i
      )
    ).toBeInTheDocument();

    expect(
      screen.getByText(/experience: campus assistant \(aug 2022 – may 2023\)/i)
    ).toBeInTheDocument();

    expect(
      screen.getByText(/starts with the oldest experience/i)
    ).toBeInTheDocument();
  });

  it("recognizes a healthy second page at sixty percent or more", async () => {
    const user = userEvent.setup();

    getResumeByUserIdMock.mockResolvedValue(createResume());

    harvardResumeMock.mockImplementation(({ onFitChange }) => (
      <button
        type="button"
        onClick={() =>
          onFitChange({
            fits: true,

            pageCount: 2,

            lastPageFillRatio: 0.72,

            layoutMode: "two-page-healthy",

            removedSkillCategories: [],

            removedProjectItems: [],

            reducedExperienceBullets: [],

            hiddenExperiences: [],
          })
        }
      >
        Report fit
      </button>
    ));

    renderResumeGenerator();

    await user.click(
      await screen.findByRole("button", {
        name: /report fit/i,
      })
    );

    expect(screen.getByText(/uses the second page well/i)).toBeInTheDocument();

    expect(screen.getByText(/72% full/i)).toBeInTheDocument();
  });

  it("suggests adding content when page two is between fifty and sixty percent full", async () => {
    const user = userEvent.setup();

    getResumeByUserIdMock.mockResolvedValue(createResume());

    harvardResumeMock.mockImplementation(({ onFitChange }) => (
      <button
        type="button"
        onClick={() =>
          onFitChange({
            fits: true,

            pageCount: 2,

            lastPageFillRatio: 0.55,

            layoutMode: "two-page-add-content",

            removedSkillCategories: [],

            removedProjectItems: [],

            reducedExperienceBullets: [],

            hiddenExperiences: [],
          })
        }
      >
        Report fit
      </button>
    ));

    renderResumeGenerator();

    await user.click(
      await screen.findByRole("button", {
        name: /report fit/i,
      })
    );

    expect(
      screen.getByText(/second page has room to grow/i)
    ).toBeInTheDocument();

    expect(screen.getByText(/55% full/i)).toBeInTheDocument();
  });

  it("suggests manual tightening when page two is between twenty-five and fifty percent full", async () => {
    const user = userEvent.setup();

    getResumeByUserIdMock.mockResolvedValue(createResume());

    harvardResumeMock.mockImplementation(({ onFitChange }) => (
      <button
        type="button"
        onClick={() =>
          onFitChange({
            fits: true,

            pageCount: 2,

            lastPageFillRatio: 0.38,

            layoutMode: "two-page-light",

            removedSkillCategories: [],

            removedProjectItems: [],

            reducedExperienceBullets: [],

            hiddenExperiences: [],
          })
        }
      >
        Report fit
      </button>
    ));

    renderResumeGenerator();

    await user.click(
      await screen.findByRole("button", {
        name: /report fit/i,
      })
    );

    expect(
      screen.getByText(/second page is fairly light/i)
    ).toBeInTheDocument();

    expect(screen.getByText(/38% full/i)).toBeInTheDocument();
  });

  it("explains when a sparse second page cannot safely become one page", async () => {
    const user = userEvent.setup();

    getResumeByUserIdMock.mockResolvedValue(createResume());

    harvardResumeMock.mockImplementation(({ onFitChange }) => (
      <button
        type="button"
        onClick={() =>
          onFitChange({
            fits: true,

            pageCount: 2,

            lastPageFillRatio: 0.18,

            layoutMode: "two-page-sparse-required",

            autoFitReason: "sparse-two-page",

            removedSkillCategories: [],

            removedProjectItems: [],

            reducedExperienceBullets: [],

            hiddenExperiences: [],
          })
        }
      >
        Report fit
      </button>
    ));

    renderResumeGenerator();

    await user.click(
      await screen.findByRole("button", {
        name: /report fit/i,
      })
    );

    expect(
      screen.getByText(/tried to tighten this sparse second page/i)
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        /three skill categories, one project, and three bullets per experience/i
      )
    ).toBeInTheDocument();
  });

  it("shows a warning when the generated resume still does not fit", async () => {
    const user = userEvent.setup();

    getResumeByUserIdMock.mockResolvedValue(createResume());

    harvardResumeMock.mockImplementation(({ onFitChange }) => (
      <button
        type="button"
        onClick={() =>
          onFitChange({
            fits: false,

            pageCount: 2,

            lastPageFillRatio: 1,

            layoutMode: "overflow",

            autoFitReason: "overflow",

            removedSkillCategories: [],

            removedProjectItems: [],

            reducedExperienceBullets: [],

            hiddenExperiences: [],
          })
        }
      >
        Report overflow
      </button>
    ));

    renderResumeGenerator();

    await user.click(
      await screen.findByRole("button", {
        name: /report overflow/i,
      })
    );

    const alert = screen.getByRole("alert");

    expect(alert).toHaveTextContent(
      /still cannot safely fit within two pages/i
    );

    expect(alert).toHaveTextContent(
      /preserved the highest-priority resume content/i
    );

    expect(alert).toHaveTextContent(/prevented a third generated page/i);
  });

  it("signs out and redirects to login", async () => {
    const user = userEvent.setup();

    const signOutMock = vi.fn().mockResolvedValue();

    mockAuthenticatedUser({
      signOut: signOutMock,
    });

    getResumeByUserIdMock.mockResolvedValue(createResume());

    renderResumeGenerator();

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

    mockAuthenticatedUser({
      signOut: vi.fn().mockRejectedValue(new Error("Logout failed")),
    });

    getResumeByUserIdMock.mockResolvedValue(createResume());

    renderResumeGenerator();

    await user.click(
      screen.getByRole("button", {
        name: /log out/i,
      })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /logout failed/i
    );
  });

  it("shows the fallback error when logout fails without a message", async () => {
    const user = userEvent.setup();

    mockAuthenticatedUser({
      signOut: vi.fn().mockRejectedValue({}),
    });

    getResumeByUserIdMock.mockResolvedValue(createResume());

    renderResumeGenerator();

    await user.click(
      screen.getByRole("button", {
        name: /log out/i,
      })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /unable to log out\. please try again/i
    );
  });
});
