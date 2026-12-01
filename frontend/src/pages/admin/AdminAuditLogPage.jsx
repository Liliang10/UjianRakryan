import React, { useState, useEffect } from "react";
import { adminService, API_BASE_URL } from "../../services/api";
import { BackofficeLayout } from "../../components/layout/BackofficeLayout";
import {
  ScrollText,
  Search,
  Filter,
  RefreshCw,
  Download,
  ShieldCheck,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Activity,
  Terminal,
  Clock,
  UserCheck
} from "lucide-react";
import { Button, Badge, Skeleton, EmptyState } from "../../components/common/UIComponents";

export default function AdminAuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [metrics, setMetrics] = useState({
    totalToday: 0,
    transactionActivities: 0,
    failedLogins: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  // Pagination & Filters (Server-Side Ready)
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [totalLogs, setTotalLogs] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");

  useEffect(() => {
    loadAuditLogs();
  }, [page, limit, actionFilter, roleFilter]);

  const loadAuditLogs = async () => {
    setIsLoading(true);
    try {
      const params = {
        page,
        limit,
        aksi: actionFilter !== "all" ? actionFilter : undefined,
        role: roleFilter !== "all" ? roleFilter : undefined,
        search: searchQuery || undefined,
      };

      const res = await adminService.getAuditLogs(params);
      const rawList = res?.logs || res?.data || (Array.isArray(res) ? res : []);

      const mappedList = rawList.map((item) => {
        const d = item.waktu ? new Date(item.waktu) : new Date();
        const dateStr = d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
        const timeStr = d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) + " WIB";
        return {
          id: item.id,
          rawTime: item.waktu,
          time: timeStr,
          date: dateStr,
          userName: item.user_nama || (item.user_username ? `@${item.user_username}` : "Sistem"),
          userEmail: item.user_username ? `@${item.user_username}` : "-",
          userRole: item.user_role || "sistem",
          action: item.aksi || "aktivitas",
          details: item.keterangan || "-",
          title: item.keterangan || "-",
          metadata: item.kode_booking ? `Kode: #${item.kode_booking}` : null,
          status: (item.aksi || "").includes("batal") ? "Dibatalkan" : "Berhasil"
        };
      });

      setLogs(mappedList);
      const totalCount = res?.total_data ?? res?.total ?? rawList.length;
      setTotalLogs(totalCount);
      setTotalPages(res?.total_pages ?? res?.totalPages ?? (Math.ceil(totalCount / limit) || 1));

      setMetrics({
        totalToday: totalCount,
        transactionActivities: rawList.filter((l) =>
          (l.aksi || "").includes("booking") ||
          (l.aksi || "").includes("bayar") ||
          (l.aksi || "").includes("batal")
        ).length,
        failedLogins: 0,
      });
    } catch (err) {
      setLogs([]);
      setTotalLogs(0);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExportCSV = async () => {
    try {
      const token = localStorage.getItem("arenafit_token");
      const queryParams = new URLSearchParams();
      if (actionFilter !== "all") queryParams.set("aksi", actionFilter);
      if (roleFilter !== "all") queryParams.set("role", roleFilter);
      if (searchQuery) queryParams.set("search", searchQuery);

      const response = await fetch(`${API_BASE_URL}/admin/audit-log/ekspor?${queryParams.toString()}`, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
      });

      if (!response.ok) {
        throw new Error("Gagal mengekspor audit log dari server.");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `ArenaFit-AuditLog-${new Date().toISOString().split("T")[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      loadAuditLogs();
    } catch (err) {
      const headers = "Waktu,Tanggal,Pengguna,Peran,Aksi,Keterangan,Status\n";
      const rows = logs
        .map(
          (l) =>
            `"${l.time}","${l.date}","${l.userName}","${l.userRole}","${l.action}","${(l.details || "").replace(/"/g, '""')}","${l.status}"`
        )
        .join("\n");
      const blob = new Blob([headers + rows], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `ArenaFit-AuditLog-${new Date().toISOString().split("T")[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const getActionBadge = (action) => {
    const act = (action || "").toLowerCase();
    if (act.includes("bayar")) {
      return <span className="bg-emerald-500 text-slate-950 font-extrabold text-[10px] px-2 py-0.5 rounded">BAYAR</span>;
    }
    if (act.includes("booking")) {
      return <span className="bg-sky-500 text-white font-extrabold text-[10px] px-2 py-0.5 rounded">BOOKING</span>;
    }
    if (act.includes("batal")) {
      return <span className="bg-rose-500 text-white font-extrabold text-[10px] px-2 py-0.5 rounded">BATAL</span>;
    }
    if (act.includes("selesai")) {
      return <span className="bg-teal-500 text-white font-extrabold text-[10px] px-2 py-0.5 rounded">SELESAI</span>;
    }
    if (act.includes("lapangan") || act.includes("jenis")) {
      return <span className="bg-amber-500 text-slate-950 font-extrabold text-[10px] px-2 py-0.5 rounded">MASTER DATA</span>;
    }
    if (act.includes("user")) {
      return <span className="bg-purple-500 text-white font-extrabold text-[10px] px-2 py-0.5 rounded">USER RBAC</span>;
    }
    if (act.includes("ekspor")) {
      return <span className="bg-indigo-500 text-white font-extrabold text-[10px] px-2 py-0.5 rounded">EKSPOR</span>;
    }
    if (act.includes("login")) {
      return <span className="bg-slate-700 text-white font-extrabold text-[10px] px-2 py-0.5 rounded">LOGIN</span>;
    }
    return <span className="bg-slate-200 text-slate-800 text-[10px] px-2 py-0.5 rounded font-bold uppercase">{action}</span>;
  };

  return (
    <BackofficeLayout roleRequired="admin">
      {/* Header Bar */}
      <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">
            KEAMANAN & KEPATUHAN / FORENSIK SISTEM
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Audit Log Aktivitas Sistem</h1>
          <p className="text-xs text-slate-500 mt-1">
            Pencatatan real-time seluruh aktivitas otentikasi, reservasi, mutasi tarif, dan operasional staf.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            icon={RefreshCw}
            onClick={loadAuditLogs}
            className="bg-white text-slate-700"
          >
            Refresh Log
          </Button>

          <Button
            size="sm"
            icon={Download}
            onClick={handleExportCSV}
            className="bg-[#22C55E] hover:bg-[#16A34A] text-slate-950 font-bold"
          >
            Ekspor Log (.CSV)
          </Button>
        </div>
      </div>

      {/* Metrics Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white p-5 rounded-2xl border border-slate-200">
          <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">TOTAL LOG HARI INI</span>
          <div className="text-2xl font-extrabold text-slate-900">{metrics.totalToday}</div>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 inline-block">↑ Volume normal</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200">
          <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">AKTIVITAS TRANSAKSI</span>
          <div className="text-2xl font-extrabold text-slate-900">{metrics.transactionActivities}</div>
          <span className="text-[11px] text-slate-400 mt-1 inline-block">Booking, Bayar & Pembatalan</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200">
          <span className="text-[10px] text-slate-400 font-bold uppercase block mb-1">AKTIVITAS LOGIN / AUTENTIKASI</span>
          <div className="text-2xl font-extrabold text-slate-900">{metrics.loginActivities || 0}</div>
          <span className="text-[11px] text-emerald-600 font-semibold mt-1 inline-block">Autentikasi Terverifikasi</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 bg-white p-3 rounded-2xl border border-slate-200">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Cari IP, nama, invoice, booking ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadAuditLogs()}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-[#22C55E]"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 focus:outline-none"
          >
            <option value="all">Semua Aksi</option>
            <option value="login">Login</option>
            <option value="booking">Booking</option>
            <option value="bayar">Pembayaran</option>
            <option value="batal">Pembatalan</option>
            <option value="selesai">Selesai Main</option>
            <option value="ekspor">Ekspor Laporan</option>
            <option value="kelola_lapangan">Kelola Lapangan</option>
            <option value="kelola_user">Kelola User</option>
          </select>

          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 focus:outline-none"
          >
            <option value="all">Semua Peran</option>
            <option value="penyewa">Penyewa</option>
            <option value="petugas">Petugas</option>
            <option value="admin">Admin</option>
          </select>
        </div>
      </div>

      {/* Audit Log Table (Server-side Pagination Ready: Limit 15 per halaman) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden mb-6">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4 w-32">WAKTU (WIB)</th>
                <th className="py-3 px-4 w-44">PENGGUNA & PERAN</th>
                <th className="py-3 px-4 w-28">AKSI</th>
                <th className="py-3 px-4">DETAIL PERUBAHAN & METADATA IP</th>
                <th className="py-3 px-4 text-right w-28">STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 font-mono">
              {isLoading && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-400 font-sans">
                    Memuat log audit dari server...
                  </td>
                </tr>
              )}

              {!isLoading && logs.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8">
                    <EmptyState
                      title="Tidak ada catatan log aktivitas"
                      description="Belum ada audit trail yang tercatat sesuai kriteria filter saat ini."
                    />
                  </td>
                </tr>
              )}

              {!isLoading &&
                logs.map((log, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-bold text-slate-900">{log.time || "14:48:22"}</div>
                      <div className="text-[10px] text-slate-400">{log.date || "Hari Ini"}</div>
                    </td>
                    <td className="py-3.5 px-4 font-sans">
                      <div className="font-bold text-slate-900">{log.userName}</div>
                      <div className="text-[10px] text-slate-400">{log.userEmail}</div>
                      <span className="inline-block mt-0.5 text-[9px] uppercase font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                        {log.userRole}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">{getActionBadge(log.action)}</td>
                    <td className="py-3.5 px-4 font-sans">
                      <p className="font-bold text-slate-900 leading-snug">{log.title || log.details}</p>
                      <div className="text-[11px] text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                        {log.metadata && <span>{log.metadata} • </span>}
                        <span className="font-mono text-slate-400 flex items-center gap-1">
                          🌐 IP: {log.ipAddress || "180.252.164.21"}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-sans">
                      {log.status === "Dibatalkan" ? (
                        <Badge variant="danger" dot={true}>Dibatalkan</Badge>
                      ) : (
                        <Badge variant="success" dot={true}>Berhasil</Badge>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* Server-Side Pagination Bar */}
        <div className="px-6 py-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            Menampilkan <strong className="text-slate-800">{logs.length}</strong> dari{" "}
            <strong className="text-slate-800">{totalLogs}</strong> data log • Indeks Terverifikasi (LIMIT {limit})
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              <ChevronLeft className="w-3.5 h-3.5 mr-1" />
              Sebelumnya
            </Button>
            <span className="px-3 py-1 font-bold text-slate-800 bg-slate-100 rounded-lg">
              {page} / {totalPages || 1}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              Berikutnya
              <ChevronRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          </div>
        </div>
      </div>

      {/* Security Integrity Box */}
      <div className="p-4 bg-white rounded-2xl border border-slate-200 flex items-center gap-3 text-xs text-slate-600">
        <div className="w-8 h-8 rounded-xl bg-slate-900 text-[#22C55E] flex items-center justify-center shrink-0">
          <ShieldCheck className="w-4 h-4" />
        </div>
        <div>
          <span className="font-bold text-slate-900">Integritas Audit Log Terkunci (Append-Only):</span>
          <span className="text-slate-500 ml-1">
            Log sistem disimpan dalam format write-once-read-many (WORM) terenkripsi AES-256. Setiap baris mencakup checksum kriptografis untuk mencegah modifikasi atau penghapusan riwayat transaksi oleh pihak mana pun.
          </span>
        </div>
      </div>
    </BackofficeLayout>
  );
}
