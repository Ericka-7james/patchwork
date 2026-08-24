import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;

const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/**
 * Shared Supabase browser client.
 *
 * The client uses the public project URL and publishable key supplied through
 * Vite environment variables. Application modules should reuse this instance
 * instead of creating additional Supabase clients.
 */
export const supabase = createClient(supabaseUrl, supabasePublishableKey);
