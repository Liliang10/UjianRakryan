import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

/**
 * ProtectedRoute: checks authentication & RBAC roles
 * - allowedRoles: array of roles allowed to view this route (e.g., ['frontdesk', 'kasir', 'admin'])
 * - if not authenticated, redirect to /auth/login with returnUrl
 */
export function ProtectedRoute({ children, allowedRoles }) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-[#22C55E] border-t-transparent rounded-full animate-spin" />
          <span className="text-xs text-slate-500 font-medium">Memuat sesi pengguna...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const userRole = user?.role?.toLowerCase();
    const isAllowed = allowedRoles.some((r) => r.toLowerCase() === userRole);

    if (!isAllowed) {
      // If customer tries to access admin or vice versa, redirect appropriately
      if (userRole === "customer" || userRole === "penyewa") {
        return <Navigate to="/riwayat-booking" replace />;
      }
      if (userRole === "frontdesk" || userRole === "kasir" || userRole === "petugas") {
        return <Navigate to="/petugas/dashboard" replace />;
      }
      if (userRole === "admin" || userRole === "superadmin") {
        return <Navigate to="/admin/lapangan" replace />;
      }
      return <Navigate to="/" replace />;
    }
  }

  return children;
}
