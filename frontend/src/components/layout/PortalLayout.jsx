import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { 
  Dumbbell, 
  Calendar, 
  History, 
  User, 
  LogOut, 
  LayoutDashboard,
  ShieldCheck,
  ChevronRight,
  Menu,
  X
} from "lucide-react";
import { Button } from "../common/UIComponents";

export function TopNav() {
  const { user, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const isActive = (path) => location.pathname === path;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-950 flex items-center justify-center text-[#22C55E]">
              <span className="font-extrabold text-lg">⬡</span>
            </div>
            <span className="font-extrabold text-xl tracking-tight text-slate-900">
              Arena<span className="text-[#22C55E]">Fit</span>
            </span>
          </Link>

          {/* Navigation links */}
          <nav className="hidden md:flex items-center gap-1">
            <Link
              to="/lapangan"
              className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-colors ${
                isActive("/lapangan") || isActive("/")
                  ? "text-slate-900 bg-slate-100 font-semibold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
              }`}
            >
              Cari Lapangan
            </Link>

            {/* Riwayat booking is visible to all, but clicking it prompts login if guest */}
            <Link
              to="/riwayat-booking"
              className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-colors ${
                isActive("/riwayat-booking")
                  ? "text-slate-900 bg-slate-100 font-semibold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
              }`}
            >
              Riwayat Booking
            </Link>

            {/* Conditional backoffice link if user is petugas or admin */}
            {isAuthenticated && (user?.role === "frontdesk" || user?.role === "kasir" || user?.role === "petugas") && (
              <Link
                to="/petugas/dashboard"
                className="px-3.5 py-2 text-sm font-medium text-emerald-600 hover:bg-emerald-50 rounded-lg flex items-center gap-1.5"
              >
                <LayoutDashboard className="w-4 h-4" />
                Portal Petugas
              </Link>
            )}

            {isAuthenticated && (user?.role === "admin" || user?.role === "superadmin") && (
              <Link
                to="/admin/lapangan"
                className="px-3.5 py-2 text-sm font-medium text-indigo-600 hover:bg-indigo-50 rounded-lg flex items-center gap-1.5"
              >
                <ShieldCheck className="w-4 h-4" />
                Backoffice Admin
              </Link>
            )}
          </nav>

          {/* Right Action buttons */}
          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated ? (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 pl-3 border-l border-slate-200">
                  <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-700 font-bold text-xs border border-slate-200">
                    {(user?.nama || user?.name) ? (user.nama || user.name).charAt(0).toUpperCase() : "U"}
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-bold text-slate-800 leading-tight">{user?.nama || user?.name || "Pengguna"}</p>
                    <p className="text-[10px] text-slate-500 capitalize">{user?.role || "Penyewa"}</p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={logout}
                  className="text-slate-500 hover:text-rose-600 p-2"
                  title="Keluar"
                >
                  <LogOut className="w-4 h-4" />
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link to="/auth/login">
                  <Button variant="outline" size="sm">
                    Masuk
                  </Button>
                </Link>
                <Link to="/auth/register">
                  <Button size="sm">
                    Daftar Sekarang
                  </Button>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile menu hamburger */}
          <div className="md:hidden flex items-center">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-2">
          <Link
            to="/lapangan"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 text-sm font-semibold text-slate-800 rounded-lg hover:bg-slate-100"
          >
            Cari Lapangan
          </Link>
          <Link
            to="/riwayat-booking"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 text-sm font-semibold text-slate-800 rounded-lg hover:bg-slate-100"
          >
            Riwayat Booking
          </Link>
          {isAuthenticated ? (
            <div className="pt-4 border-t border-slate-100">
              <div className="flex items-center justify-between mb-3 px-3">
                <span className="text-sm font-bold text-slate-800">{user?.nama || user?.name}</span>
                <span className="text-xs text-slate-500 capitalize">{user?.role}</span>
              </div>
              {(user?.role === "frontdesk" || user?.role === "kasir" || user?.role === "petugas") && (
                <Link
                  to="/petugas/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 mb-2 text-sm font-semibold text-emerald-600 bg-emerald-50 rounded-lg"
                >
                  Portal Petugas
                </Link>
              )}
              {(user?.role === "admin" || user?.role === "superadmin") && (
                <Link
                  to="/admin/lapangan"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 mb-2 text-sm font-semibold text-indigo-600 bg-indigo-50 rounded-lg"
                >
                  Backoffice Admin
                </Link>
              )}
              <Button
                variant="outline"
                className="w-full text-rose-600 border-rose-200"
                onClick={() => {
                  logout();
                  setMobileMenuOpen(false);
                }}
              >
                Keluar
              </Button>
            </div>
          ) : (
            <div className="pt-4 border-t border-slate-100 flex flex-col gap-2">
              <Link to="/auth/login" onClick={() => setMobileMenuOpen(false)}>
                <Button variant="outline" className="w-full">
                  Masuk
                </Button>
              </Link>
              <Link to="/auth/register" onClick={() => setMobileMenuOpen(false)}>
                <Button className="w-full">
                  Daftar Sekarang
                </Button>
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="bg-white border-t border-slate-200 mt-auto py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <span className="font-bold text-slate-800">ArenaFit</span>
          <span>© {new Date().getFullYear()} ArenaFit Sports Platform. Seluruh hak cipta dilindungi.</span>
        </div>
        <div className="flex items-center gap-6 font-medium">
          <a href="#" className="hover:text-slate-900 transition-colors">Ketentuan Sewa</a>
          <a href="#" className="hover:text-slate-900 transition-colors">Bantuan & FAQ</a>
          <a href="#" className="hover:text-slate-900 transition-colors">Kontak Petugas</a>
        </div>
      </div>
    </footer>
  );
}
