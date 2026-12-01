import React, { useState, useEffect } from "react";
import { adminService } from "../../services/api";
import { BackofficeLayout } from "../../components/layout/BackofficeLayout";
import {
  Users,
  UserCheck,
  ShieldCheck,
  Plus,
  Search,
  CheckCircle,
  XCircle,
  Phone,
  Mail,
  RotateCcw,
  ToggleLeft,
  ToggleRight,
  Shield,
  HelpCircle
} from "lucide-react";
import { Button, Badge, Skeleton, EmptyState, Modal, InputField } from "../../components/common/UIComponents";

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [metrics, setMetrics] = useState({
    total: 0,
    admin: 0,
    frontdesk: 0,
    customer: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [requestError, setRequestError] = useState("");

  // Filters & Tabs
  const [roleTab, setRoleTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Modals
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [newUser, setNewUser] = useState({
    nama: "",
    email: "",
    no_hp: "",
    role: "petugas",
    password: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    loadUsers();
  }, [roleTab]);

  const loadUsers = async () => {
    setIsLoading(true);
    setRequestError("");
    try {
      const res = await adminService.getUsers({
        role: roleTab !== "all" ? roleTab : undefined,
        search: searchQuery || undefined,
      });

      // Backend mengembalikan { users: [...], metrics: {...} } atau array langsung
      const list = res?.users || res?.data || (Array.isArray(res) ? res : []);
      setUsers(list);

      if (res?.metrics) {
        setMetrics(res.metrics);
      } else if (roleTab === "all") {
        setMetrics({
          total: list.length,
          admin: list.filter((u) => u.role === "admin" || u.role === "superadmin").length,
          frontdesk: list.filter((u) => u.role === "frontdesk" || u.role === "kasir" || u.role === "petugas").length,
          customer: list.filter((u) => u.role === "customer" || u.role === "penyewa").length,
        });
      }
    } catch (err) {
      setUsers([]);
      setMetrics({ total: 0, admin: 0, frontdesk: 0, customer: 0 });
      setRequestError(err.message || "Gagal memuat daftar pengguna.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleStatus = async (user) => {
    const newStatus = Number(user.status_aktif) === 1 ? "nonaktif" : "aktif";
    try {
      await adminService.updateUserStatus(user.id, newStatus);
      await loadUsers();
    } catch (err) {
      alert(err.message || "Gagal mengubah status akun.");
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await adminService.createUser({
        nama: newUser.nama,
        username: newUser.nama.trim().toLowerCase().replace(/\s+/g, "_"),
        email: newUser.email,
        no_hp: newUser.no_hp,
        password: newUser.password,
        role: newUser.role,
        status_aktif: 1,
      });
      setIsAddUserModalOpen(false);
      setNewUser({
        nama: "",
        email: "",
        no_hp: "",
        role: "petugas",
        password: "",
      });
      loadUsers();
    } catch (err) {
      alert(err.message || "Gagal membuat akun.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getRoleBadge = (role) => {
    switch (role?.toLowerCase()) {
      case "admin":
      case "superadmin":
        return <Badge variant="night">Admin</Badge>;
      case "frontdesk":
      case "kasir":
      case "petugas":
        return <Badge variant="info">Petugas Kasir</Badge>;
      default:
        return <Badge variant="neutral">Penyewa</Badge>;
    }
  };

  return (
    <BackofficeLayout roleRequired="admin">
      {/* Header Bar */}
      <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
            SECURITY & ACCESS MANAGEMENT / RBAC
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Manajemen User & Hak Akses</h1>
          <p className="text-xs text-slate-500 mt-1">
            Kendali otorisasi akun terenkripsi, penetapan peran granular, serta matriks privilege operasional arena.
          </p>
        </div>

        <Button
          onClick={() => setIsAddUserModalOpen(true)}
          className="bg-[#22C55E] hover:bg-[#16A34A] text-slate-950 font-bold"
          icon={Plus}
        >
          + Tambah Akun Petugas / Admin
        </Button>
      </div>

      {/* Metric Ringkasan Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">TOTAL AKUN TERDAFTAR</span>
          <div className="text-2xl font-extrabold text-slate-900">{metrics.total}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">ADMINISTRATOR</span>
          <div className="text-2xl font-extrabold text-slate-900">{metrics.admin} <span className="text-xs font-normal text-slate-400">Akses Penuh</span></div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">AKUN PETUGAS</span>
          <div className="text-2xl font-extrabold text-emerald-600">{metrics.frontdesk} <span className="text-xs font-normal text-slate-400">Terdaftar</span></div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">AKUN PENYEWA</span>
          <div className="text-2xl font-extrabold text-slate-900">{metrics.customer} <span className="text-xs font-normal text-slate-400">Terdaftar</span></div>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 bg-white p-3 rounded-2xl border border-slate-200">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {[
            { id: "all", label: "Semua Akun" },
            { id: "customer", label: "Penyewa" },
            { id: "frontdesk", label: "Petugas Kasir" },
            { id: "admin", label: "Admin" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                const mappedRole = tab.id === "customer" ? "penyewa" : tab.id === "frontdesk" ? "petugas" : tab.id;
                setRoleTab(mappedRole);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                (roleTab === tab.id || (tab.id === "customer" && roleTab === "penyewa") || (tab.id === "frontdesk" && roleTab === "petugas"))
                ? "bg-slate-900 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100"
                }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Cari nama, email, username..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadUsers()}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#22C55E]"
          />
        </div>
      </div>

      {/* Users Table */}
      {requestError && (
        <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {requestError}
        </div>
      )}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden mb-8">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">PENGGUNA & USERNAME</th>
                <th className="py-3 px-4">ROLE / HAK AKSES</th>
                <th className="py-3 px-4">KONTAK (EMAIL / WA)</th>
                <th className="py-3 px-4">STATUS KREDENSIAL</th>
                <th className="py-3 px-4">STATUS AKUN</th>
                <th className="py-3 px-4 text-right">AKSI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {isLoading && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    Memuat daftar pengguna...
                  </td>
                </tr>
              )}

              {!isLoading && !requestError && users.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8">
                    <EmptyState
                      title="Belum ada data user"
                      description="Tidak ada pengguna yang sesuai dengan filter role atau pencarian."
                    />
                  </td>
                </tr>
              )}

              {!isLoading &&
                users.map((u) => {
                  const isActive = Number(u.status_aktif) === 1;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs">
                            {u.nama?.charAt(0) || "U"}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">{u.nama}</div>
                            <div className="text-[11px] text-slate-400 font-mono">@{u.username}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">{getRoleBadge(u.role)}</td>
                      <td className="py-3.5 px-4">
                        <div className="text-slate-800">{u.email}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{u.no_hp || "-"}</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-emerald-700">
                        <span className="bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          Hash tersimpan
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        {isActive ? (
                          <Badge variant="success" dot={true}>Aktif</Badge>
                        ) : (
                          <Badge variant="danger" dot={true}>Nonaktif</Badge>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleToggleStatus(u)}
                            className={`p-1.5 rounded-lg border transition-colors ${isActive
                              ? "border-slate-200 hover:bg-rose-50 text-slate-600 hover:text-rose-600"
                              : "border-emerald-200 bg-emerald-50 text-emerald-600"
                              }`}
                            title={isActive ? "Nonaktifkan Akun" : "Aktifkan Akun"}
                          >
                            {isActive ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Matriks RBAC Ringkas (Tabel Checklist Wewenang Modul) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden p-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-slate-900 text-[#22C55E]">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Matriks Hak Akses & Privilege Ringkas</h2>
              <p className="text-xs text-slate-500">
                Hierarki otorisasi tindakan sistem per peran pengguna (Role-Based Access Control / RBAC) terproteksi middleware.
              </p>
            </div>
          </div>
          <Badge variant="info">Auto-enforced via Middleware</Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase">
              <tr>
                <th className="py-3 px-4">MODUL & FUNGSI OPERASIONAL</th>
                <th className="py-3 px-4 text-center">PENYEWA (USER PUBLIK)</th>
                <th className="py-3 px-4 text-center">PETUGAS KASIR (FRONT DESK)</th>
                <th className="py-3 px-4 text-center bg-slate-100">SUPER ADMINISTRATOR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[
                      { module: "Lihat Jadwal & Slot Lapangan Real-Time", customer: true, frontdesk: true, admin: true },
                { module: "Booking Mandiri Online & Upload Bukti Bayar", customer: true, frontdesk: false, admin: true },
                { module: "Input Booking Walk-in & Terima Bayar Kasir (Cash/QRIS)", customer: false, frontdesk: true, admin: true },
                { module: "Konfirmasi Pembayaran Kasir & Cetak Bukti/Struk", customer: false, frontdesk: true, admin: true },
                { module: "Atur Lapangan, Tambah Venue & Penyesuaian Tarif Jam", customer: false, frontdesk: "Hanya Baca", admin: true },
                { module: "Rekap Laporan Pendapatan, Cetak CSV / Excel Laba", customer: false, frontdesk: "Shift Harian", admin: true },
                { module: "Manajemen User & Audit Log", customer: false, frontdesk: false, admin: true },
              ].map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50">
                  <td className="py-3 px-4 font-semibold text-slate-800">{row.module}</td>
                  <td className="py-3 px-4 text-center">
                    {row.customer === true ? (
                      <span className="text-emerald-600 font-bold">✓</span>
                    ) : (
                      <span className="text-slate-300">✕</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-center">
                    {row.frontdesk === true ? (
                      <span className="text-emerald-600 font-bold">✓</span>
                    ) : row.frontdesk === false ? (
                      <span className="text-slate-300">✕</span>
                    ) : (
                      <span className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded text-[11px] font-semibold">{row.frontdesk}</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-center bg-slate-50 font-bold text-emerald-600">✓ Penuh</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Tambah User */}
      <Modal
        isOpen={isAddUserModalOpen}
        onClose={() => setIsAddUserModalOpen(false)}
        title="Tambah Akun Petugas / Administrator"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <InputField
            id="newUserName"
            label="Nama Lengkap"
            placeholder="mis. Hendra Setiawan"
            value={newUser.nama}
            onChange={(e) => setNewUser({ ...newUser, nama: e.target.value })}
            required
          />

          <InputField
            id="newUserEmail"
            label="Alamat Email"
            type="email"
            placeholder="hendra@arenafit.id"
            value={newUser.email}
            onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
            required
          />

          <InputField
            id="newUserPhone"
            label="Nomor WhatsApp"
            placeholder="08xxxxxxxxxx"
            value={newUser.no_hp}
            onChange={(e) => setNewUser({ ...newUser, no_hp: e.target.value })}
            required
          />

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Peran (Role)
            </label>
            <select
              value={newUser.role}
              onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white"
            >
              <option value="petugas">Petugas Operasional / Kasir</option>
              <option value="admin">Super Administrator</option>
            </select>
          </div>

          <InputField
            id="newUserPassword"
            label="Kata Sandi Awal"
            type="password"
            placeholder="Minimal 8 karakter"
            value={newUser.password}
            onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
            required
          />

          <div className="pt-2 flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setIsAddUserModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              className="flex-1 bg-[#22C55E] text-slate-950 font-bold"
              isLoading={isSubmitting}
            >
              Terbitkan Akun
            </Button>
          </div>
        </form>
      </Modal>
    </BackofficeLayout>
  );
}
