import { beforeEach, describe, expect, it, vi } from "vitest";

import { render, screen } from "@testing-library/react";

import { MemoryRouter, Route, Routes } from "react-router-dom";

import ProtectedRoute from "../../components/ProtectedRoute";

const { useAuthMock } = vi.hoisted(() => ({
  useAuthMock: vi.fn(),
}));

vi.mock("../../context/useAuth", () => ({
  useAuth: useAuthMock,
}));

/**
 * Renders ProtectedRoute with protected and public test destinations.
 */
function renderProtectedRoute() {
  render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<h1>Protected dashboard</h1>} />
        </Route>

        <Route path="/login" element={<h1>Login page</h1>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("ProtectedRoute", () => {
  beforeEach(() => {
    useAuthMock.mockReset();
  });

  it("shows a full-screen loading overlay while authentication is loading", () => {
    useAuthMock.mockReturnValue({
      user: null,
      isLoading: true,
    });

    renderProtectedRoute();

    const loadingStatus = screen.getByRole("status");

    expect(loadingStatus).toHaveTextContent(/loading your patchwork account/i);

    expect(loadingStatus).toHaveClass("loading-overlay-fullscreen");

    expect(
      screen.queryByRole("heading", {
        name: /protected dashboard/i,
      })
    ).not.toBeInTheDocument();
  });

  it("keeps showing the loading state until authentication finishes", () => {
    useAuthMock.mockReturnValue({
      user: {
        id: "user-123",
      },
      isLoading: true,
    });

    renderProtectedRoute();

    const loadingStatus = screen.getByRole("status");

    expect(loadingStatus).toHaveTextContent(/loading your patchwork account/i);

    expect(loadingStatus).toHaveClass("loading-overlay-fullscreen");

    expect(
      screen.queryByRole("heading", {
        name: /protected dashboard/i,
      })
    ).not.toBeInTheDocument();
  });

  it("redirects logged-out users to login", async () => {
    useAuthMock.mockReturnValue({
      user: null,
      isLoading: false,
    });

    renderProtectedRoute();

    expect(
      await screen.findByRole("heading", {
        name: /login page/i,
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("heading", {
        name: /protected dashboard/i,
      })
    ).not.toBeInTheDocument();
  });

  it("renders protected content for authenticated users", () => {
    useAuthMock.mockReturnValue({
      user: {
        id: "user-123",
      },
      isLoading: false,
    });

    renderProtectedRoute();

    expect(
      screen.getByRole("heading", {
        name: /protected dashboard/i,
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("heading", {
        name: /login page/i,
      })
    ).not.toBeInTheDocument();

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
