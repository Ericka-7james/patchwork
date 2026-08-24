import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  getSessionMock,
  fromMock,
  fetchMock,
  selectMock,
  eqMock,
  orderMock,
  updateMock,
  singleMock,
} = vi.hoisted(() => ({
  getSessionMock: vi.fn(),

  fromMock: vi.fn(),

  fetchMock: vi.fn(),

  selectMock: vi.fn(),

  eqMock: vi.fn(),

  orderMock: vi.fn(),

  updateMock: vi.fn(),

  singleMock: vi.fn(),
}));

vi.mock("../../lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: getSessionMock,
    },

    from: fromMock,
  },
}));

import {
  getGoogleProviderToken,
  getJobApplications,
  syncJobApplications,
  updateJobApplicationStatus,
} from "../../services/jobReviewService";

const JOB_APPLICATION_FIELDS =
  "id, user_id, company, role, status, status_source, applied_at, last_email_at, gmail_thread_id, gmail_message_id, notes, created_at, updated_at";

/**
 * Configures a successful authenticated Supabase session.
 *
 * @param {Object} overrides Session overrides.
 */
function mockSession(overrides = {}) {
  getSessionMock.mockResolvedValue({
    data: {
      session: {
        access_token: "supabase-access-token",

        provider_token: "google-provider-token",

        ...overrides,
      },
    },

    error: null,
  });
}

/**
 * Configures the query chain used by getJobApplications.
 *
 * @param {Object} result Final Supabase query result.
 */
function mockJobApplicationsQuery(result) {
  orderMock.mockResolvedValue(result);

  eqMock.mockReturnValue({
    order: orderMock,
  });

  selectMock.mockReturnValue({
    eq: eqMock,
  });

  fromMock.mockReturnValue({
    select: selectMock,
  });
}

/**
 * Configures the mutation chain used by updateJobApplicationStatus.
 *
 * @param {Object} result Final Supabase mutation result.
 */
function mockJobApplicationUpdate(result) {
  singleMock.mockResolvedValue(result);

  selectMock.mockReturnValue({
    single: singleMock,
  });

  eqMock.mockReturnValue({
    select: selectMock,
  });

  updateMock.mockReturnValue({
    eq: eqMock,
  });

  fromMock.mockReturnValue({
    update: updateMock,
  });
}

describe("jobReviewService", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockSession();

    fetchMock.mockResolvedValue({
      ok: true,

      json: vi.fn().mockResolvedValue({
        synced: 4,
      }),
    });

    vi.stubGlobal("fetch", fetchMock);
  });

  describe("getGoogleProviderToken", () => {
    it("returns the Google provider token", async () => {
      await expect(getGoogleProviderToken()).resolves.toBe(
        "google-provider-token"
      );

      expect(getSessionMock).toHaveBeenCalledOnce();
    });

    it("returns null when no provider token exists", async () => {
      mockSession({
        provider_token: undefined,
      });

      await expect(getGoogleProviderToken()).resolves.toBeNull();
    });

    it("returns null when no session exists", async () => {
      getSessionMock.mockResolvedValue({
        data: {
          session: null,
        },

        error: null,
      });

      await expect(getGoogleProviderToken()).resolves.toBeNull();
    });

    it("throws the Google connection error returned by Supabase", async () => {
      getSessionMock.mockResolvedValue({
        data: {
          session: null,
        },

        error: {
          message: "Google session failed",
        },
      });

      await expect(getGoogleProviderToken()).rejects.toThrow(
        "Google session failed"
      );
    });

    it("uses the fallback Google connection error when Supabase provides no message", async () => {
      getSessionMock.mockResolvedValue({
        data: {
          session: null,
        },

        error: {},
      });

      await expect(getGoogleProviderToken()).rejects.toThrow(
        "Unable to load your Google connection."
      );
    });
  });

  describe("syncJobApplications", () => {
    it("syncs job applications using Supabase and Google access tokens", async () => {
      await expect(syncJobApplications()).resolves.toEqual({
        synced: 4,
      });

      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/api/job-review/sync"),
        {
          method: "POST",

          headers: {
            Authorization: "Bearer supabase-access-token",

            "X-Google-Access-Token": "google-provider-token",
          },
        }
      );
    });

    it("throws when Supabase session lookup fails", async () => {
      getSessionMock.mockResolvedValue({
        data: {
          session: null,
        },

        error: {
          message: "Session lookup failed",
        },
      });

      await expect(syncJobApplications()).rejects.toThrow(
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

      await expect(syncJobApplications()).rejects.toThrow(
        "Unable to verify your session."
      );

      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("throws when no Supabase access token exists", async () => {
      mockSession({
        access_token: undefined,
      });

      await expect(syncJobApplications()).rejects.toThrow(
        "You must be signed in to use Job Review."
      );

      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("throws when Gmail is not connected", async () => {
      getSessionMock
        .mockResolvedValueOnce({
          data: {
            session: {
              access_token: "supabase-access-token",
            },
          },

          error: null,
        })
        .mockResolvedValueOnce({
          data: {
            session: {
              provider_token: null,
            },
          },

          error: null,
        });

      await expect(syncJobApplications()).rejects.toThrow(
        "Connect Gmail before syncing job applications."
      );

      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("throws the API detail when syncing fails", async () => {
      fetchMock.mockResolvedValue({
        ok: false,

        json: vi.fn().mockResolvedValue({
          detail: "Gmail token expired",
        }),
      });

      await expect(syncJobApplications()).rejects.toThrow(
        "Gmail token expired"
      );
    });

    it("uses the fallback sync error when the API provides no detail", async () => {
      fetchMock.mockResolvedValue({
        ok: false,

        json: vi.fn().mockResolvedValue({}),
      });

      await expect(syncJobApplications()).rejects.toThrow(
        "Unable to sync job applications."
      );
    });

    it("uses the fallback sync error when the API response is not valid JSON", async () => {
      fetchMock.mockResolvedValue({
        ok: false,

        json: vi.fn().mockRejectedValue(new Error("Invalid JSON")),
      });

      await expect(syncJobApplications()).rejects.toThrow(
        "Unable to sync job applications."
      );
    });

    it("returns null when a successful sync response contains invalid JSON", async () => {
      fetchMock.mockResolvedValue({
        ok: true,

        json: vi.fn().mockRejectedValue(new Error("Invalid JSON")),
      });

      await expect(syncJobApplications()).resolves.toBeNull();
    });
  });

  describe("getJobApplications", () => {
    it("throws when the user id is missing", async () => {
      await expect(getJobApplications()).rejects.toThrow(
        "You must be signed in to view Job Review."
      );

      expect(fromMock).not.toHaveBeenCalled();
    });

    it("loads the user's job applications", async () => {
      const jobs = [
        {
          id: "job-1",

          company: "Cox Automotive",

          role: "Software Engineer I",

          status: "interview",
        },
      ];

      mockJobApplicationsQuery({
        data: jobs,

        error: null,
      });

      await expect(getJobApplications("user-123")).resolves.toEqual(jobs);

      expect(fromMock).toHaveBeenCalledWith("job_applications");

      expect(selectMock).toHaveBeenCalledWith(JOB_APPLICATION_FIELDS);

      expect(eqMock).toHaveBeenCalledWith("user_id", "user-123");

      expect(orderMock).toHaveBeenCalledWith("last_email_at", {
        ascending: false,

        nullsFirst: false,
      });
    });

    it("returns an empty list when Supabase returns null data", async () => {
      mockJobApplicationsQuery({
        data: null,

        error: null,
      });

      await expect(getJobApplications("user-123")).resolves.toEqual([]);
    });

    it("throws Supabase job loading errors", async () => {
      mockJobApplicationsQuery({
        data: null,

        error: {
          message: "Job query failed",
        },
      });

      await expect(getJobApplications("user-123")).rejects.toThrow(
        "Job query failed"
      );
    });

    it("uses the fallback loading error when Supabase provides no message", async () => {
      mockJobApplicationsQuery({
        data: null,

        error: {},
      });

      await expect(getJobApplications("user-123")).rejects.toThrow(
        "Unable to load job applications."
      );
    });
  });

  describe("updateJobApplicationStatus", () => {
    it("throws when job information is missing", async () => {
      await expect(
        updateJobApplicationStatus({
          jobId: "",
          status: "interview",
        })
      ).rejects.toThrow("Job application information is missing.");

      expect(fromMock).not.toHaveBeenCalled();
    });

    it("updates a job status manually", async () => {
      const updatedJob = {
        id: "job-123",

        status: "interview",

        status_source: "manual",
      };

      mockJobApplicationUpdate({
        data: updatedJob,

        error: null,
      });

      const before = Date.now();

      const result = await updateJobApplicationStatus({
        jobId: "job-123",

        status: "interview",
      });

      const after = Date.now();

      expect(result).toEqual(updatedJob);

      expect(fromMock).toHaveBeenCalledWith("job_applications");

      expect(updateMock).toHaveBeenCalledOnce();

      const updatePayload = updateMock.mock.calls[0][0];

      expect(updatePayload).toMatchObject({
        status: "interview",

        status_source: "manual",
      });

      const updatedAt = new Date(updatePayload.updated_at).getTime();

      expect(updatedAt).toBeGreaterThanOrEqual(before);

      expect(updatedAt).toBeLessThanOrEqual(after);

      expect(eqMock).toHaveBeenCalledWith("id", "job-123");

      expect(selectMock).toHaveBeenCalledWith(JOB_APPLICATION_FIELDS);

      expect(singleMock).toHaveBeenCalledOnce();
    });

    it("throws Supabase status update errors", async () => {
      mockJobApplicationUpdate({
        data: null,

        error: {
          message: "Status update failed",
        },
      });

      await expect(
        updateJobApplicationStatus({
          jobId: "job-123",

          status: "rejected",
        })
      ).rejects.toThrow("Status update failed");
    });

    it("uses the fallback update error when Supabase provides no message", async () => {
      mockJobApplicationUpdate({
        data: null,

        error: {},
      });

      await expect(
        updateJobApplicationStatus({
          jobId: "job-123",

          status: "rejected",
        })
      ).rejects.toThrow("Unable to update job status.");
    });
  });
});
