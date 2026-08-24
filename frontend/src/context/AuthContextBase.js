import { createContext } from "react";

/**
 * Shared authentication context instance.
 *
 * Keeping the context definition separate from AuthProvider allows hooks and
 * provider code to import the same context without mixing React component and
 * non-component exports in one module.
 */
const AuthContext = createContext(null);

export default AuthContext;
