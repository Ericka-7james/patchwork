import { Navigate, Outlet } from "react-router-dom";

import LoadingOverlay from "./common/LoadingOverlay";

import { COMPONENT_CONTENT } from "../content/common/componentContent";

import { useAuth } from "../context/useAuth";

/**
 * Protects authenticated application routes.
 *
 * Authentication state is resolved before protected content is rendered.
 * While authentication is loading, the shared full-screen loading indicator
 * is displayed. Logged-out users are redirected to login, while authenticated
 * users continue to the nested protected route.
 *
 * @return {JSX.Element} Loading state, login redirect, or protected content.
 */
function ProtectedRoute() {
  const { user, isLoading } = useAuth();

  const { loadingMessage, loginRoute } = COMPONENT_CONTENT.protectedRoute;

  /*
   * Wait for Supabase session restoration before deciding whether access is
   * allowed. This prevents temporary redirects while authentication
   * initializes.
   */
  if (isLoading) {
    return (
      <LoadingOverlay isLoading delay={0} message={loadingMessage} fullScreen />
    );
  }

  /*
   * Replace the protected history entry so logged-out users do not immediately
   * return to the inaccessible route through browser navigation.
   */
  if (!user) {
    return <Navigate to={loginRoute} replace />;
  }

  return <Outlet />;
}

export default ProtectedRoute;
