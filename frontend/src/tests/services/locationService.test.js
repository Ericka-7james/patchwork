import { beforeEach, describe, expect, it, vi } from "vitest";

const { getSessionMock, fetchMock } = vi.hoisted(() => ({
  getSessionMock: vi.fn(),

  fetchMock: vi.fn(),
}));

vi.mock("../../lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: getSessionMock,
    },
  },
}));

import { getCitySuggestions } from "../../services/locationService";

describe("locationService", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    getSessionMock.mockResolvedValue({
      data: {
        session: {
          access_token: "test-access-token",
        },
      },

      error: null,
    });

    fetchMock.mockResolvedValue({
      ok: true,

      json: vi.fn().mockResolvedValue({
        suggestions: ["Atlanta, GA"],
      }),
    });

    vi.stubGlobal("fetch", fetchMock);
  });

  it("returns no suggestions when the query is missing", async () => {
    await expect(getCitySuggestions()).resolves.toEqual([]);

    expect(getSessionMock).not.toHaveBeenCalled();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns no suggestions when the query is too short", async () => {
    await expect(getCitySuggestions("A")).resolves.toEqual([]);

    expect(getSessionMock).not.toHaveBeenCalled();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("trims the query before searching", async () => {
    await getCitySuggestions("  Atlanta  ");

    expect(fetchMock).toHaveBeenCalledOnce();

    const [url] = fetchMock.mock.calls[0];

    expect(url).toContain("query=Atlanta");

    expect(url).not.toContain("%20%20Atlanta");
  });

  it("uses the current Supabase access token", async () => {
    await getCitySuggestions("Atlanta");

    expect(getSessionMock).toHaveBeenCalledOnce();

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/locations/cities?query=Atlanta"),
      {
        headers: {
          Authorization: "Bearer test-access-token",
        },
      }
    );
  });

  it("returns city suggestions from the API", async () => {
    fetchMock.mockResolvedValue({
      ok: true,

      json: vi.fn().mockResolvedValue({
        suggestions: ["Atlanta, GA", "Atlantic City, NJ"],
      }),
    });

    await expect(getCitySuggestions("At")).resolves.toEqual([
      "Atlanta, GA",
      "Atlantic City, NJ",
    ]);
  });

  it("throws the Supabase session error when session lookup fails", async () => {
    getSessionMock.mockResolvedValue({
      data: {
        session: null,
      },

      error: {
        message: "Session lookup failed",
      },
    });

    await expect(getCitySuggestions("Atlanta")).rejects.toThrow(
      "Session lookup failed"
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses the fallback session error when Supabase provides no message", async () => {
    getSessionMock.mockResolvedValue({
      data: {
        session: null,
      },

      error: {},
    });

    await expect(getCitySuggestions("Atlanta")).rejects.toThrow(
      "Unable to verify your session."
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("throws when no authenticated session exists", async () => {
    getSessionMock.mockResolvedValue({
      data: {
        session: null,
      },

      error: null,
    });

    await expect(getCitySuggestions("Atlanta")).rejects.toThrow(
      "You must be signed in."
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("throws when the session has no access token", async () => {
    getSessionMock.mockResolvedValue({
      data: {
        session: {},
      },

      error: null,
    });

    await expect(getCitySuggestions("Atlanta")).rejects.toThrow(
      "You must be signed in."
    );

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns no suggestions when the API response is unsuccessful", async () => {
    fetchMock.mockResolvedValue({
      ok: false,

      json: vi.fn(),
    });

    await expect(getCitySuggestions("Atlanta")).resolves.toEqual([]);
  });

  it("returns no suggestions when the API response is not valid JSON", async () => {
    fetchMock.mockResolvedValue({
      ok: true,

      json: vi.fn().mockRejectedValue(new Error("Invalid JSON")),
    });

    await expect(getCitySuggestions("Atlanta")).resolves.toEqual([]);
  });

  it("returns no suggestions when suggestions are missing", async () => {
    fetchMock.mockResolvedValue({
      ok: true,

      json: vi.fn().mockResolvedValue({}),
    });

    await expect(getCitySuggestions("Atlanta")).resolves.toEqual([]);
  });

  it("returns no suggestions when suggestions are not an array", async () => {
    fetchMock.mockResolvedValue({
      ok: true,

      json: vi.fn().mockResolvedValue({
        suggestions: "Atlanta, GA",
      }),
    });

    await expect(getCitySuggestions("Atlanta")).resolves.toEqual([]);
  });

  it("preserves the suggestions returned by the API", async () => {
    const suggestions = [
      {
        label: "Atlanta, GA",
        value: "Atlanta, GA",
      },
      {
        label: "Athens, GA",
        value: "Athens, GA",
      },
    ];

    fetchMock.mockResolvedValue({
      ok: true,

      json: vi.fn().mockResolvedValue({
        suggestions,
      }),
    });

    await expect(getCitySuggestions("At")).resolves.toEqual(suggestions);
  });
});
