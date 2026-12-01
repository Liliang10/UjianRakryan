import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  LayoutDashboard,
  CalendarDays,
  Dumbbell,
  ReceiptText,
  Users,
  ScrollText,
  LogOut,
  Bell,
  Lock,
  ArrowLeft
} from "lucide-react";

export function BackofficeLayout({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();

  const userRole = user?.role?.toLowerCase();
  const isAdmin = userRole === "admin" || userRole === "superadmin";

  // Sesuai Figma Dashboard Petugas & Admin: 6 menu di sidebar Dark Navy (#0F172A)
  const allNavItems = [
    { name: "Dashboard Petugas", path: "/petugas/dashboard", icon: LayoutDashboard, minRole: "petugas" },
    { name: "Jadwal Petugas", path: "/petugas/jadwal", icon: CalendarDays, minRole: "petugas" },
    { name: "Kelola Lapangan & Tarif", path: "/admin/lapangan", icon: Dumbbell, minRole: "admin" },
    { name: "Rekap Pendapatan", path: "/admin/pendapatan", icon: ReceiptText, minRole: "admin" },
    { name: "Manajemen User", path: "/admin/users", icon: Users, minRole: "admin" },
    { name: "Audit Log", path: "/admin/audit-log", icon: ScrollText, minRole: "admin" },
  ];

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] print:bg-white print:block">
      {/* Sidebar - Persistent Dark Navy (#0F172A) persis Figma */}
      <aside className="no-print w-64 bg-[#0F172A] text-slate-300 flex flex-col shrink-0 border-r border-slate-800">
        {/* Brand */}
        <div className="h-16 flex items-center gap-3 px-6 border-b border-slate-800/80">
          <div className="w-8 h-8 rounded-xl bg-[#22C55E]/10 flex items-center justify-center text-[#22C55E] border border-[#22C55E]/20">
            <span className="font-extrabold text-base">⬡</span>
          </div>
          <div>
            <h1 className="font-bold text-white text-base tracking-tight leading-none">
              Arena<span className="text-[#22C55E]">Fit</span>
            </h1>
            <span className="text-[10px] text-slate-400 font-medium">Backoffice Ops</span>
          </div>
        </div>

        {/* Daftar Menu Navigasi Sesuai Role Pengguna (Admin dan Petugas dipisah tegas) */}
        <div className="flex-1 py-6 px-3 space-y-1">
          {allNavItems
            .filter((item) => {
              if (isAdmin) {
                // Admin hanya melihat 4 menu utama admin (master data, rekap, user, audit log)
                return item.minRole === "admin";
              }
              // Petugas hanya melihat 2 menu operasional kasir & jadwal
              return item.minRole === "petugas";
            })
            .map((item) => {
              const isActive = location.pathname === item.path;
              const Icon = item.icon;

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${isActive
                    ? "bg-slate-800 text-white font-semibold shadow-xs"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/50"
                    }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? "text-[#22C55E]" : "text-slate-400"}`} />
                  <span>{item.name}</span>
                  {isActive && (
                    <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
                  )}
                </Link>
              );
            })}
        </div>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-slate-800/80">
          <Link
            to="/lapangan"
            className="flex items-center gap-2 text-xs text-slate-400 hover:text-white mb-4 px-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Ke Portal Pelanggan</span>
          </Link>
          <div className="flex items-center justify-between px-2 pt-2 border-t border-slate-800/60">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
              <span className="text-xs text-slate-400 font-medium">Arena Aktif</span>
            </div>
            <span className="text-[10px] text-slate-400">v2.4</span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 print:block">
        {/* Top App Bar Sesuai Figma */}
        <header className="no-print h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
              Sistem Beroperasi Normal
            </span>
          </div>

          <div className="flex items-center gap-4">
            <button className="text-slate-400 hover:text-slate-600 p-2 rounded-lg hover:bg-slate-100 transition-colors">
              <Bell className="w-4 h-4" />
            </button>
            <div className="h-5 w-[1px] bg-slate-200" />
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs">
                {(user?.nama || user?.name) ? (user.nama || user.name).charAt(0).toUpperCase() : "A"}
              </div>
              <div className="text-left text-xs">
                <p className="font-bold text-slate-800 leading-tight">
                  {user?.nama || user?.name || (isAdmin ? "Administrator" : "Petugas")}
                </p>
                <p className="text-slate-400 font-medium capitalize">
                  {isAdmin ? "Super Administrator" : "Staff Operasional (Duty Shift 1)"}
                </p>
              </div>
              <button
                onClick={logout}
                className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg ml-1"
                title="Keluar Akun"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Content Body */}
        <main className="flex-1 p-8 overflow-y-auto print:p-0 print:overflow-visible">
          {children}
        </main>
      </div>
    </div>
  );
}
