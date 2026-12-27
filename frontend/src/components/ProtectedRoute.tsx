import { Navigate } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuthContext } from "../context/useAuthContext";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuthContext();

  // A valid token is enough to render protected content; don't unmount the
  // dashboard while the profile query is still loading/refetching.
  if (loading && !isAuthenticated) {
    return <div>Checking authentication...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
