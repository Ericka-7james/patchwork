import { supabase } from "../lib/supabase";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? "http://localhost:8000" : "");

async function getAccessToken() {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error) {
    throw new Error(error.message || "Unable to verify your session.");
  }

  const accessToken = session?.access_token;

  if (!accessToken) {
    throw new Error("You must be signed in.");
  }

  return accessToken;
}

export async function getCitySuggestions(query) {
  const cleanedQuery = query?.trim() ?? "";

  if (cleanedQuery.length < 2) {
    return [];
  }

  const accessToken = await getAccessToken();

  const params = new URLSearchParams({
    query: cleanedQuery,
  });

  const response = await fetch(
    `${API_BASE_URL}/api/locations/cities?${params.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!response.ok) {
    return [];
  }

  let result;

  try {
    result = await response.json();
  } catch {
    return [];
  }

  return Array.isArray(result?.suggestions) ? result.suggestions : [];
}
