import { supabase } from "../lib/supabase";

/**
 * Columns loaded for the authenticated user's PatchWork profile.
 *
 * Keeping the projection centralized prevents profile-loading code paths from
 * drifting when profile fields are added or removed.
 */
const PROFILE_SELECT = [
  "id",
  "username",
  "first_name",
  "last_name",
  "phone",
  "resume_email",
  "resume_phone",
  "location",
  "linkedin",
  "github",
  "website",
  "portfolio",
  "contact_other",
  "contact_initialized",
].join(", ");

/**
 * Starts Google OAuth authentication.
 *
 * Successful authentication returns users to the PatchWork dashboard.
 *
 * @return {Promise<Object>} Supabase OAuth response data.
 * @throws {Error} When Supabase cannot start the OAuth flow.
 */
export async function signInWithGoogle() {
  const redirectTo = `${window.location.origin}/dashboard`;

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
    },
  });

  if (error) {
    throw new Error(error.message || "Unable to continue with Google.");
  }

  return data;
}

/**
 * Loads the profile belonging to an authenticated user.
 *
 * @param {string} userId Supabase user identifier.
 * @return {Promise<{data: Object|null, error: Object|null}>} Profile result.
 */
export async function getUserProfile(userId) {
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_SELECT)
    .eq("id", userId)
    .single();

  return {
    data: data ?? null,
    error: error ?? null,
  };
}

/**
 * Checks whether an authenticated user currently has a resume record.
 *
 * @param {string} userId Supabase user identifier.
 * @return {Promise<{hasResume: boolean, error: Object|null}>} Resume state.
 */
export async function getUserResumeState(userId) {
  const { data, error } = await supabase
    .from("resumes")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();

  return {
    hasResume: !error && Boolean(data?.id),
    error: error ?? null,
  };
}

/*
export async function connectGmail() {
  const redirectTo = `${window.location.origin}/job-review`;

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",

    options: {
      redirectTo,

      scopes: "https://www.googleapis.com/auth/gmail.readonly",

      queryParams: {
        access_type: "offline",

        prompt: "consent",
      },
    },
  });

  if (error) {
    throw new Error(error.message || "Unable to connect Gmail.");
  }

  return data;
}
*/
