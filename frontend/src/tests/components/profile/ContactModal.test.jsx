import { beforeEach, describe, expect, it, vi } from "vitest";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import userEvent from "@testing-library/user-event";

import ContactModal from "../../../components/profile/ContactModal";

const { getCitySuggestionsMock } = vi.hoisted(() => ({
  getCitySuggestionsMock: vi.fn(),
}));

vi.mock("../../../services/locationService", () => ({
  getCitySuggestions: getCitySuggestionsMock,
}));

function createContact(overrides = {}) {
  return {
    location: "Atlanta, GA",
    email: "resume@example.com",
    phone: "4045551111",
    linkedin: "linkedin.com/in/patchuser",
    github: "github.com/patchuser",
    website: "patchwork.dev",
    portfolio: "portfolio.patchwork.dev",
    other: ["U.S. Citizen", "Eligible for clearance"],
    ...overrides,
  };
}

describe("ContactModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    getCitySuggestionsMock.mockResolvedValue([]);
  });

  it("renders existing contact information", () => {
    render(
      <ContactModal
        contact={createContact()}
        onClose={vi.fn()}
        onApply={vi.fn()}
      />
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();

    expect(screen.getByLabelText(/city and state/i)).toHaveValue("Atlanta, GA");

    expect(screen.getByLabelText(/email/i)).toHaveValue("resume@example.com");

    expect(screen.getByLabelText(/phone/i)).toHaveValue("4045551111");

    expect(screen.getByLabelText(/linkedin/i)).toHaveValue(
      "linkedin.com/in/patchuser"
    );

    expect(screen.getByLabelText(/github/i)).toHaveValue(
      "github.com/patchuser"
    );

    expect(screen.getByLabelText(/website/i)).toHaveValue("patchwork.dev");

    expect(screen.getByLabelText(/portfolio/i)).toHaveValue(
      "portfolio.patchwork.dev"
    );

    expect(screen.getByLabelText(/other contact information/i)).toHaveValue(
      "U.S. Citizen\nEligible for clearance"
    );
  });

  it("submits trimmed and normalized contact information", async () => {
    const user = userEvent.setup();

    const onApply = vi.fn().mockResolvedValue();

    render(
      <ContactModal
        contact={createContact({
          location: "",
          email: "",
          other: [],
        })}
        onClose={vi.fn()}
        onApply={onApply}
      />
    );

    await user.type(
      screen.getByLabelText(/city and state/i),
      "  Huntsville AL  "
    );

    await user.type(screen.getByLabelText(/email/i), "  new@example.com  ");

    await user.type(
      screen.getByLabelText(/other contact information/i),
      "  U.S. Citizen  \n  Clearance eligible  "
    );

    await user.click(
      screen.getByRole("button", {
        name: /save contact/i,
      })
    );

    await waitFor(() => {
      expect(onApply).toHaveBeenCalledOnce();
    });

    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({
        location: "Huntsville, AL",
        email: "new@example.com",
        other: ["U.S. Citizen", "Clearance eligible"],
      })
    );
  });

  it("shows city suggestions while typing", async () => {
    const user = userEvent.setup();

    getCitySuggestionsMock.mockResolvedValue([
      "Atlanta, GA",
      "Atlantic City, NJ",
    ]);

    render(
      <ContactModal
        contact={createContact({
          location: "",
        })}
        onClose={vi.fn()}
        onApply={vi.fn()}
      />
    );

    const locationInput = screen.getByLabelText(/city and state/i);

    await user.type(locationInput, "Atl");

    await waitFor(
      () => {
        expect(getCitySuggestionsMock).toHaveBeenCalledWith("Atl");
      },
      {
        timeout: 1000,
      }
    );

    expect(
      await screen.findByRole("option", {
        name: /atlanta, ga/i,
      })
    ).toBeInTheDocument();
  });

  it("uses a selected city suggestion", async () => {
    const user = userEvent.setup();

    getCitySuggestionsMock.mockResolvedValue(["Atlanta, GA"]);

    render(
      <ContactModal
        contact={createContact({
          location: "",
        })}
        onClose={vi.fn()}
        onApply={vi.fn()}
      />
    );

    const locationInput = screen.getByLabelText(/city and state/i);

    await user.type(locationInput, "Atl");

    const suggestion = await screen.findByRole("option", {
      name: /atlanta, ga/i,
    });

    fireEvent.mouseDown(suggestion);

    expect(locationInput).toHaveValue("Atlanta, GA");
  });

  it("uses Enter to separate other contact items", async () => {
    const user = userEvent.setup();

    render(
      <ContactModal
        contact={createContact({
          other: [],
        })}
        onClose={vi.fn()}
        onApply={vi.fn()}
      />
    );

    const otherField = screen.getByLabelText(/other contact information/i);

    await user.type(otherField, "First item\nSecond item");

    expect(otherField).toHaveValue("First item\nSecond item");

    expect(screen.getByText(/2 of 2/i)).toBeInTheDocument();
  });

  it("uses a comma to separate other contact items", async () => {
    const user = userEvent.setup();

    render(
      <ContactModal
        contact={createContact({
          other: [],
        })}
        onClose={vi.fn()}
        onApply={vi.fn()}
      />
    );

    const otherField = screen.getByLabelText(/other contact information/i);

    await user.type(otherField, "U.S. Citizen,Clearance eligible");

    expect(otherField).toHaveValue("U.S. Citizen\nClearance eligible");
  });

  it("limits pasted other contact information to two items", () => {
    render(
      <ContactModal
        contact={createContact({
          other: [],
        })}
        onClose={vi.fn()}
        onApply={vi.fn()}
      />
    );

    const otherField = screen.getByLabelText(/other contact information/i);

    fireEvent.change(otherField, {
      target: {
        name: "other",
        value: "First item\nSecond item\nThird item",
      },
    });

    expect(otherField).toHaveValue("First item\nSecond item");

    expect(screen.getByText(/2 of 2/i)).toBeInTheDocument();
  });

  it("prevents creating a third other-contact line", async () => {
    const user = userEvent.setup();

    render(
      <ContactModal
        contact={createContact({
          other: [],
        })}
        onClose={vi.fn()}
        onApply={vi.fn()}
      />
    );

    const otherField = screen.getByLabelText(/other contact information/i);

    await user.type(otherField, "First item\nSecond item");

    fireEvent.keyDown(otherField, {
      key: "Enter",
      code: "Enter",
    });

    expect(otherField).toHaveValue("First item\nSecond item");
  });

  it("limits each other contact item to 50 characters", async () => {
    const user = userEvent.setup();

    render(
      <ContactModal
        contact={createContact({
          other: [],
        })}
        onClose={vi.fn()}
        onApply={vi.fn()}
      />
    );

    const otherField = screen.getByLabelText(/other contact information/i);

    await user.type(otherField, "a".repeat(60));

    expect(otherField.value).toHaveLength(50);

    expect(screen.getByText("50/50")).toBeInTheDocument();
  });

  it("shows a live character count for the current item", async () => {
    const user = userEvent.setup();

    render(
      <ContactModal
        contact={createContact({
          other: [],
        })}
        onClose={vi.fn()}
        onApply={vi.fn()}
      />
    );

    const otherField = screen.getByLabelText(/other contact information/i);

    await user.type(otherField, "Citizen");

    expect(screen.getByText("7/50")).toBeInTheDocument();
  });

  it("closes when Cancel is clicked", async () => {
    const user = userEvent.setup();

    const onClose = vi.fn();

    render(
      <ContactModal
        contact={createContact()}
        onClose={onClose}
        onApply={vi.fn()}
      />
    );

    await user.click(
      screen.getByRole("button", {
        name: /cancel/i,
      })
    );

    expect(onClose).toHaveBeenCalledOnce();
  });

  it("closes when the close button is clicked", async () => {
    const user = userEvent.setup();

    const onClose = vi.fn();

    render(
      <ContactModal
        contact={createContact()}
        onClose={onClose}
        onApply={vi.fn()}
      />
    );

    await user.click(
      screen.getByRole("button", {
        name: /close contact editor/i,
      })
    );

    expect(onClose).toHaveBeenCalledOnce();
  });

  it("closes when Escape is pressed", () => {
    const onClose = vi.fn();

    render(
      <ContactModal
        contact={createContact()}
        onClose={onClose}
        onApply={vi.fn()}
      />
    );

    fireEvent.keyDown(window, {
      key: "Escape",
    });

    expect(onClose).toHaveBeenCalledOnce();
  });

  it("closes when the overlay is clicked", () => {
    const onClose = vi.fn();

    const { container } = render(
      <ContactModal
        contact={createContact()}
        onClose={onClose}
        onApply={vi.fn()}
      />
    );

    const overlay = container.querySelector(".contact-modal-overlay");

    fireEvent.mouseDown(overlay);

    expect(onClose).toHaveBeenCalledOnce();
  });

  it("does not close when the modal itself is clicked", () => {
    const onClose = vi.fn();

    const { container } = render(
      <ContactModal
        contact={createContact()}
        onClose={onClose}
        onApply={vi.fn()}
      />
    );

    const modal = container.querySelector(".contact-modal");

    fireEvent.mouseDown(modal);

    expect(onClose).not.toHaveBeenCalled();
  });

  it("handles missing contact information", () => {
    render(<ContactModal contact={null} onClose={vi.fn()} onApply={vi.fn()} />);

    expect(screen.getByLabelText(/city and state/i)).toHaveValue("");

    expect(screen.getByLabelText(/email/i)).toHaveValue("");

    expect(screen.getByLabelText(/other contact information/i)).toHaveValue("");

    expect(screen.getByText("0/50")).toBeInTheDocument();
  });
});
