import { useContext } from "react";

import AuthContext from "./AuthContextBase";

/**
 * Returns the shared PatchWork authentication context.
 *
 * Consumers must be rendered beneath AuthProvider so authentication, profile,
 * and resume state are available.
 *
 * @return {Object} Current authentication state and actions.
 * @throws {Error} When called outside AuthProvider.
 */
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }

  return context;
}
