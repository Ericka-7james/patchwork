import { useCallback, useEffect, useMemo, useState } from "react";

import { supabase } from "../lib/supabase";

import { getUserProfile, getUserResumeState } from "../services/authService";

import AuthContext from "./AuthContextBase";

/**
 * Provides shared authentication, profile, and resume state.
 *
 * The provider owns the current Supabase session and derives the active user
 * from that session. Profile and resume state are loaded whenever the
 * authenticated user changes.
 *
 * Consumers may explicitly refresh profile or resume state after mutations
 * without reloading the full authentication session.
 *
 * @param {Object} props Component properties.
 * @param {React.ReactNode} props.children Child application content.
 * @return {JSX.Element} Authentication context provider.
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);

  const [profile, setProfile] = useState(null);

  const [hasResume, setHasResume] = useState(false);

  const [isLoading, setIsLoading] = useState(true);

  const [isProfileLoading, setIsProfileLoading] = useState(false);

  const [isResumeStateLoading, setIsResumeStateLoading] = useState(false);

  const user = session?.user ?? null;

  const userId = user?.id ?? null;

  /**
   * Logs a structured Supabase query error.
   *
   * @param {string} message Description of the failed operation.
   * @param {Object} error Supabase error object.
   */
  function logSupabaseError(message, error) {
    console.error(message, {
      message: error?.message,
      code: error?.code,
      details: error?.details,
      hint: error?.hint,
    });
  }

  /*
   * Restore the current Supabase session and subscribe to authentication
   * changes for the lifetime of the provider.
   */
  useEffect(() => {
    let isActive = true;

    async function loadSession() {
      const { data, error } = await supabase.auth.getSession();

      if (!isActive) {
        return;
      }

      if (error) {
        console.error("Unable to load Supabase session:", error);

        setSession(null);
        setProfile(null);
        setHasResume(false);
      } else {
        const currentSession = data.session ?? null;

        setSession(currentSession);

        if (!currentSession?.user) {
          setProfile(null);
          setHasResume(false);
        }
      }

      setIsLoading(false);
    }

    loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isActive) {
        return;
      }

      setSession(nextSession);

      if (!nextSession?.user) {
        setProfile(null);
        setHasResume(false);
        setIsProfileLoading(false);
        setIsResumeStateLoading(false);
      }

      setIsLoading(false);
    });

    return () => {
      isActive = false;

      subscription.unsubscribe();
    };
  }, []);

  /**
   * Reloads the authenticated user's profile.
   *
   * @return {Promise<Object|null>} Latest profile or null when unavailable.
   */
  const refreshProfile = useCallback(async () => {
    if (!userId) {
      setProfile(null);

      return null;
    }

    setIsProfileLoading(true);

    try {
      const { data, error } = await getUserProfile(userId);

      if (error) {
        logSupabaseError("Unable to load user profile:", error);

        setProfile(null);

        return null;
      }

      setProfile(data);

      return data;
    } finally {
      setIsProfileLoading(false);
    }
  }, [userId]);

  /*
   * Load profile data whenever authentication switches to a different user.
   * The active flag prevents stale requests from updating provider state after
   * the user changes or the provider unmounts.
   */
  useEffect(() => {
    if (!userId) {
      return undefined;
    }

    let isActive = true;

    async function loadProfile() {
      setIsProfileLoading(true);

      const { data, error } = await getUserProfile(userId);

      if (!isActive) {
        return;
      }

      if (error) {
        logSupabaseError("Unable to load user profile:", error);

        setProfile(null);
      } else {
        setProfile(data);
      }

      setIsProfileLoading(false);
    }

    loadProfile();

    return () => {
      isActive = false;
    };
  }, [userId]);

  /**
   * Reloads whether the authenticated user has a resume.
   *
   * @return {Promise<boolean>} Whether a resume record exists.
   */
  const refreshResumeState = useCallback(async () => {
    if (!userId) {
      setHasResume(false);

      return false;
    }

    setIsResumeStateLoading(true);

    try {
      const { hasResume: resumeExists, error } =
        await getUserResumeState(userId);

      if (error) {
        logSupabaseError("Unable to refresh user resume state:", error);

        setHasResume(false);

        return false;
      }

      setHasResume(resumeExists);

      return resumeExists;
    } finally {
      setIsResumeStateLoading(false);
    }
  }, [userId]);

  /*
   * Load resume availability whenever the authenticated user changes.
   */
  useEffect(() => {
    if (!userId) {
      return undefined;
    }

    let isActive = true;

    async function loadResumeState() {
      setIsResumeStateLoading(true);

      const { hasResume: resumeExists, error } =
        await getUserResumeState(userId);

      if (!isActive) {
        return;
      }

      if (error) {
        logSupabaseError("Unable to load user resume state:", error);

        setHasResume(false);
      } else {
        setHasResume(resumeExists);
      }

      setIsResumeStateLoading(false);
    }

    loadResumeState();

    return () => {
      isActive = false;
    };
  }, [userId]);

  /**
   * Signs the current user out of Supabase.
   *
   * User-specific state is cleared by the auth-state listener when Supabase
   * emits the signed-out session change.
   *
   * @return {Promise<void>}
   * @throws {Error} When Supabase cannot complete the sign-out request.
   */
  async function signOut() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      throw error;
    }
  }

  /*
   * Memoize exposed context state so consumers only re-render when one of the
   * public authentication values changes.
   */
  const contextValue = useMemo(
    () => ({
      session,
      user,
      profile,
      hasResume,
      isLoading,
      isProfileLoading,
      isResumeStateLoading,
      refreshProfile,
      refreshResumeState,
      signOut,
    }),
    [
      session,
      user,
      profile,
      hasResume,
      isLoading,
      isProfileLoading,
      isResumeStateLoading,
      refreshProfile,
      refreshResumeState,
    ]
  );

  return (
    <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
  );
}
