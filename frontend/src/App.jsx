import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ProtectedRoute } from "./components/layout/ProtectedRoute";

// Auth Pages
import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";

// Public & Customer Pages
import FieldCatalogPage from "./pages/customer/FieldCatalogPage";
import FieldBookingPage from "./pages/customer/FieldBookingPage";
import BookingHistoryPage from "./pages/customer/BookingHistoryPage";
import BookingReceiptPage from "./pages/customer/BookingReceiptPage";

// Petugas Backoffice Pages
import PetugasDashboardPage from "./pages/petugas/PetugasDashboardPage";
import PetugasJadwalPage from "./pages/petugas/PetugasJadwalPage";

// Admin Backoffice Pages
import AdminLapanganPage from "./pages/admin/AdminLapanganPage";
import AdminPendapatanPage from "./pages/admin/AdminPendapatanPage";
import AdminUsersPage from "./pages/admin/AdminUsersPage";
import AdminAuditLogPage from "./pages/admin/AdminAuditLogPage";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* ==================================================== */}
          {/* 1. Auth & Onboarding Layout (Centered Card)          */}
          {/* ==================================================== */}
          <Route path="/auth/login" element={<LoginPage />} />
          <Route path="/auth/register" element={<RegisterPage />} />

          {/* ==================================================== */}
          {/* 2. Portal Publik & Penyewa (Top Navbar + Footer)      */}
          {/* ==================================================== */}
          {/* Katalog Lapangan (Akses Publik Bebas Tanpa Login) */}
          <Route path="/" element={<FieldCatalogPage />} />
          <Route path="/lapangan" element={<FieldCatalogPage />} />

          {/* Jadwal 7 Hari & Booking Slot (Lihat Publik, Booking Wajib Login) */}
          <Route path="/lapangan/:id/booking" element={<FieldBookingPage />} />

          {/* Riwayat Booking & E-Tiket (Protected: Wajib Login) */}
          <Route
            path="/riwayat-booking"
            element={
              <ProtectedRoute>
                <BookingHistoryPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/booking/:kode/bukti"
            element={
              <ProtectedRoute allowedRoles={["penyewa", "petugas", "frontdesk", "kasir"]}>
                <BookingReceiptPage />
              </ProtectedRoute>
            }
          />

          {/* ==================================================== */}
          {/* 3. Backoffice Petugas (Frontdesk / Kasir)             */}
          {/* ==================================================== */}
          <Route
            path="/petugas"
            element={<Navigate to="/petugas/dashboard" replace />}
          />
          <Route
            path="/petugas/dashboard"
            element={
              <ProtectedRoute allowedRoles={["frontdesk", "kasir", "petugas"]}>
                <PetugasDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/petugas/jadwal"
            element={
              <ProtectedRoute allowedRoles={["frontdesk", "kasir", "petugas"]}>
                <PetugasJadwalPage />
              </ProtectedRoute>
            }
          />

          {/* ==================================================== */}
          {/* 4. Backoffice Super Admin                            */}
          {/* ==================================================== */}
          <Route
            path="/admin"
            element={<Navigate to="/admin/lapangan" replace />}
          />
          <Route
            path="/admin/dashboard"
            element={<Navigate to="/admin/lapangan" replace />}
          />
          <Route
            path="/admin/lapangan"
            element={
              <ProtectedRoute allowedRoles={["admin", "superadmin"]}>
                <AdminLapanganPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/pendapatan"
            element={
              <ProtectedRoute allowedRoles={["admin", "superadmin"]}>
                <AdminPendapatanPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={["admin", "superadmin"]}>
                <AdminUsersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/audit-log"
            element={
              <ProtectedRoute allowedRoles={["admin", "superadmin"]}>
                <AdminAuditLogPage />
              </ProtectedRoute>
            }
          />

          {/* Fallback route */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
